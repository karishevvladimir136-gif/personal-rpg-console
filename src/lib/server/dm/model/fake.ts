// A DM model that never contacts a provider: the sandbox plays on it when the
// owner has no API keys at hand (docs/SANDBOX.md). It narrates from the
// player's last message and ends the turn with one finish_turn call, so the
// real dm-loop-v1 path (tools, receipts, commit) runs end to end. Only the
// development server honours RPG_DM_FAKE_MODEL=1; production ignores it.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DmModel, DmModelEvent, DmModelRequest, DmToolCall } from "./contracts.ts";
import { parseTownSeed, type TownSeedAnswer, type TownSeedRequest } from "../../../gameplay/dm-loop/town-seed.ts";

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

// FIX_FROM_FLAGS_1: «[stand-in: script {"text": "...", "calls": [{"name": "...", "arguments": {...}}]}]» at the end of the
// player's words makes the stand-in tell that text and make those tool calls (the ones the request offers) in its first
// round, then finish — the sandbox's way to give a synthetic campaign quests, places, a dungeon level and rolls through
// the real loop and its validation, with no model. A refused call is the loop's answer, as for any DM. Dev server only.
// «[stand-in: script @name]» reads the same JSON from <RPG_STAND_IN_SCRIPTS or .sandbox/stand-in>/<name>.json, so the
// player's line on screen stays short.
const SCRIPT = /\[stand-in: script (\{[\s\S]*\}|@[a-z0-9_-]{1,60})\]\s*$/;
type StandInScript = { text: string | null; calls: { name: string; arguments: Record<string, unknown> }[] };

export function standInScriptOf(words: string): StandInScript | null {
  const match = SCRIPT.exec(words);
  if (!match) return null;
  try {
    const source = match[1].startsWith("@")
      ? readFileSync(path.join(process.env.RPG_STAND_IN_SCRIPTS || path.join(process.cwd(), ".sandbox", "stand-in"), `${match[1].slice(1)}.json`), "utf8")
      : match[1];
    const parsed = JSON.parse(source) as { text?: unknown; calls?: unknown };
    const calls = Array.isArray(parsed.calls)
      ? parsed.calls.filter((row): row is { name: string; arguments: Record<string, unknown> } => !!row && typeof row === "object" && typeof (row as { name?: unknown }).name === "string")
        .map((row) => ({ name: row.name, arguments: row.arguments && typeof row.arguments === "object" ? row.arguments : {} }))
      : [];
    return { text: typeof parsed.text === "string" ? parsed.text : null, calls };
  } catch {
    return null;
  }
}

export function fakeDmModelEnabled(environment: NodeJS.ProcessEnv = process.env) {
  return environment.NODE_ENV !== "production" && environment.RPG_DM_FAKE_MODEL === "1";
}

export function createFakeDmModel(selection: { providerId: string; modelId: string }): DmModel {
  let calls = 0, streams = 0;
  async function* stream(request: DmModelRequest): AsyncGenerator<DmModelEvent> {
    const words = lastPlayerText(request);
    const script = standInScriptOf(words);
    const said = words.replace(SCRIPT, "").replace(/\s+/g, " ").trim().slice(0, 160);
    const opener = OPENERS[streams++ % OPENERS.length];
    const hasFinish = request.toolset?.tools.some((tool) => tool.name === "finish_turn") ?? false;
    const actor = hasFinish && request.toolset?.tools.some((tool) => tool.name === "roll") ? untoldRollActor(request) : null;
    // The untold roll: the player's message gets a line and the roll; every later request (the roll's result, the
    // refused finish_turn, the loop's ask for the outcome) only finishes, with no text after the card.
    const rollNow = actor !== null && request.messages.at(-1)?.role === "user" && UNTOLD_ROLL.test(said);
    // MERGE_ROUND_3 decision 11: an out-of-game question (or Teach DM) asks for its own JSON answer; the stand-in gave the
    // digest's, so every such question failed «validation» on the sandbox.
    const outOfGame = !hasFinish && request.system.some((block) => block.text.includes("out-of-game question or feedback from the player"));
    const offered = new Set(request.toolset?.tools.map((tool) => tool.name) ?? []);
    const firstRound = request.messages.at(-1)?.role === "user";
    if (script && !outOfGame && offered.size > 0) {
      const told = firstRound && hasFinish ? script.text ?? `${opener} ${said}`.trim() : "";
      for (let at = 0; at < told.length; at += 24) yield { type: "text_delta", text: told.slice(at, at + 24) };
      const scripted = firstRound ? script.calls.filter((row) => offered.has(row.name) && row.name !== "finish_turn").map((row) => ({ id: `fake_${++calls}_${randomUUID().slice(0, 8)}`, name: row.name, arguments: JSON.stringify(row.arguments) })) : [];
      const finishArgs = script.calls.find((row) => row.name === "finish_turn")?.arguments ?? { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, nextTension: "calm" };
      const all = [...scripted, ...(hasFinish ? [{ id: `fake_${++calls}_${randomUUID().slice(0, 8)}`, name: "finish_turn", arguments: JSON.stringify(finishArgs) }] : [])];
      for (const row of all) yield { type: "tool_call", ...row };
      yield { type: "usage", usage: { inputTokens: 0, outputTokens: Math.ceil(told.length / 4), cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0 } };
      yield { type: "stop", reason: all.length ? "tool_use" : "end", providerReason: "fake", native: { providerId: selection.providerId as DmModel["providerId"], modelId: selection.modelId, items: [] } };
      return;
    }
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

// FIX_FROM_FLAGS_1: the stand-in's town seed — with no model on the sandbox, a settlement is seeded from
// <RPG_STAND_IN_SCRIPTS or .sandbox/stand-in>/town-seed.json when that file exists (the seed's JSON, as the cheap model
// would answer); the app's own parser reads it and the turn writes it as it writes a real seed. No file: no seed, as before.
export async function standInTownSeed(request: TownSeedRequest): Promise<TownSeedAnswer> {
  let raw: string;
  try {
    raw = readFileSync(path.join(process.env.RPG_STAND_IN_SCRIPTS || path.join(process.cwd(), ".sandbox", "stand-in"), "town-seed.json"), "utf8");
  } catch {
    return { seed: null, costUsdMicros: 0, inputTokens: 0, outputTokens: 0, error: "not_configured" };
  }
  const parsed = parseTownSeed(raw, request.known);
  return { seed: parsed.seed, costUsdMicros: 0, inputTokens: 0, outputTokens: 0, error: parsed.readable ? null : "unreadable" };
}
