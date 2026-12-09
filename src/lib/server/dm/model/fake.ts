// A DM model that never contacts a provider: the sandbox plays on it when the
// owner has no API keys at hand (docs/SANDBOX.md). It narrates from the
// player's last message and ends the turn with one finish_turn call, so the
// real dm-loop-v1 path (tools, receipts, commit) runs end to end. Only the
// development server honours RPG_DM_FAKE_MODEL=1; production ignores it.
import { randomUUID } from "node:crypto";
import type { DmModel, DmModelEvent, DmModelRequest, DmToolCall } from "./contracts.ts";

const OPENERS = [
  "The room holds its breath for a moment.",
  "Wind moves through the rafters.",
  "Somewhere a door closes.",
  "The light shifts; the moment settles.",
];

function lastPlayerText(request: DmModelRequest) {
  for (let index = request.messages.length - 1; index >= 0; index--) {
    const message = request.messages[index];
    if (message.role === "user") return message.text.trim();
  }
  return "";
}

// FIX_PLAY_1 Part 4: «[stand-in: untold roll by <name or ID>]» in the player's words makes the stand-in roll a
// Perception check for that character and then leave its outcome untold, through the refusal and the ask — the
// sandbox's way to show the interface line under the card (the headless Game-screen check). Nothing else changes.
const UNTOLD_ROLL = /\[stand-in: untold roll by ([^\]]{1,80})\]/i;

function untoldRollActor(request: DmModelRequest) {
  for (const message of request.messages) {
    const match = message.role === "user" ? UNTOLD_ROLL.exec(message.text) : null;
    if (match) return match[1].trim();
  }
  return null;
}

export function fakeDmModelEnabled(environment: NodeJS.ProcessEnv = process.env) {
  return environment.NODE_ENV !== "production" && environment.RPG_DM_FAKE_MODEL === "1";
}

export function createFakeDmModel(selection: { providerId: string; modelId: string }): DmModel {
  let calls = 0, streams = 0;
  async function* stream(request: DmModelRequest): AsyncGenerator<DmModelEvent> {
    const said = lastPlayerText(request).replace(/\s+/g, " ").slice(0, 160);
    const opener = OPENERS[streams++ % OPENERS.length];
    const hasFinish = request.toolset?.tools.some((tool) => tool.name === "finish_turn") ?? false;
    const actor = hasFinish && request.toolset?.tools.some((tool) => tool.name === "roll") ? untoldRollActor(request) : null;
    // The untold roll: the player's message gets a line and the roll; every later request (the roll's result, the
    // refused finish_turn, the loop's ask for the outcome) only finishes, with no text after the card.
    const rollNow = actor !== null && request.messages.at(-1)?.role === "user" && UNTOLD_ROLL.test(said);
    // MERGE_ROUND_3 decision 11: an out-of-game question (or Teach DM) asks for its own JSON answer; the stand-in gave the
    // digest's, so every such question failed «validation» on the sandbox.
    const outOfGame = !hasFinish && request.system.some((block) => block.text.includes("out-of-game question or feedback from the player"));
    const text = outOfGame
      ? JSON.stringify({ narration: `(Out of game) ${said ? `You asked: «${said}». ` : ""}The sandbox game master is a stand-in: it notes the question and changes nothing.`, guidanceProposal: null, teachingCandidate: null })
      : !hasFinish
      ? `{"recap":"Sandbox digest: the session was played on the stand-in game master.","title":"Sandbox session","notebook":"","plans":[]}`
      : actor !== null ? (rollNow ? `${opener} You look the place over for anything out of order.` : "")
      : `${opener} ${said ? `You said: «${said}». ` : ""}The world answers plainly — this is the sandbox game master, a stand-in that keeps the loop turning without a model. What do you do next?`;
    for (let at = 0; at < text.length; at += 24) yield { type: "text_delta", text: text.slice(at, at + 24) };
    const call = (name: string, args: Record<string, unknown>): DmToolCall => ({ id: `fake_${++calls}_${randomUUID().slice(0, 8)}`, name, arguments: JSON.stringify(args) });
    const toolCalls = !hasFinish ? []
      : rollNow ? [call("roll", { formula: "1d20", reason: "Perception: anything out of order", actorRef: actor, visibility: "player", difficulty: "normal", kind: "skill" })]
      : [call("finish_turn", { sceneKinds: ["conversation"], spotlight: [], playerMoment: false, nextTension: "calm" })];
    for (const call of toolCalls) yield { type: "tool_call", ...call };
    yield { type: "usage", usage: { inputTokens: 0, outputTokens: Math.ceil(text.length / 4), cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0 } };
    yield { type: "stop", reason: toolCalls.length ? "tool_use" : "end", providerReason: "fake", native: { providerId: selection.providerId as DmModel["providerId"], modelId: selection.modelId, items: [] } };
  }
  return { providerId: selection.providerId as DmModel["providerId"], modelId: selection.modelId, stream };
}
