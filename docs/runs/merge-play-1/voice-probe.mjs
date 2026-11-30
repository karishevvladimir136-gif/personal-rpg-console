// MERGE_PLAY_1 step 4 probe (scratchpad only, never in the repo): rebuild the DM request of one sandbox turn from the
// app's own turn snapshot, on the stand-in model, and report whether the English voice layer and reminder are in it.
// Usage (from the repo root): node --experimental-transform-types <this> <repo> <base> <campaignId> <turnNo>
// No provider is contacted: the model is the app's own stand-in (fake.ts).
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const [repo, base, campaignId, turnArg] = process.argv.slice(2);
const turnNo = Number(turnArg ?? 1);
const at = (p) => pathToFileURL(join(repo, p)).href;
await import(at("scripts/eval/real-replay/lib/models.mjs")); // registers nothing lasting; loads the TS graph like the replay
const { snapshotListOf, snapshotPayloadOf } = await import(at("scripts/eval/real-replay/lib/snapshots.mjs"));
const { voiceVariant } = await import(at("scripts/eval/real-replay/lib/voice.mjs"));
const { runCampaignTurn, resumeCampaignTurn } = await import(at("src/lib/gameplay/dm-loop/two-pass/index.ts"));
const { DM_LOOP_DEFAULT_LIMITS } = await import(at("src/lib/gameplay/dm-loop/limits.ts"));
const { DEFAULT_DEPTH_RANGE } = await import(at("src/lib/gameplay/dm-loop/depth.ts"));
const { createSnapshotTurnStore, noMemory, seededRandom, snapshotInput } = await import(at("src/lib/gameplay/replay/memory-store.ts"));
const { createFakeDmModel } = await import(at("src/lib/server/dm/model/fake.ts"));
const V = await import(at("src/lib/gameplay/dm-loop/voice.ts"));

const listUrl = `${base}/api/campaigns/${encodeURIComponent(campaignId)}/snapshots`;
const list = snapshotListOf(await (await fetch(listUrl)).json());
const summary = list.find((row) => row.turnNo === turnNo);
if (!summary) throw new Error(`no snapshot for turn ${turnNo} (have ${list.map((r) => r.turnNo).join(",")})`);
const payload = snapshotPayloadOf(await (await fetch(`${listUrl}?operationId=${encodeURIComponent(summary.operationId)}`)).json());

async function play(voice) {
  const crafted = voiceVariant(payload, voice);
  const store = createSnapshotTurnStore(crafted);
  const input = snapshotInput(crafted);
  const requests = [], started = [];
  const fake = createFakeDmModel({ providerId: "anthropic", modelId: "claude-opus-5-5" });
  const model = { ...fake, stream: (request) => { requests.push(request); return fake.stream(request); } };
  const deps = { store, memory: noMemory, summaries: { summarize: async () => { throw new Error("probe: no summaries"); } },
    model: () => model, bookkeeperModel: () => null, split: null,
    pin: async () => ({ providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", limits: crafted.settings?.limits ?? DM_LOOP_DEFAULT_LIMITS,
      depth: crafted.settings?.depth ?? DEFAULT_DEPTH_RANGE, boostNext: false }),
    random: seededRandom(input.operationId),
    observe: (o) => { if (o.type === "request_started") started.push({ requestBytes: o.requestBytes, cachedPrefixBytes: o.cachedPrefixBytes }); } };
  let result = await runCampaignTurn(input, deps);
  for (let i = 0; result.status === "awaiting_confirmation" && i < 4; i++)
    result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: input.campaignId, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, deps);
  const first = requests[0];
  const system = first.system.map((b) => b.text).join("\n\n");
  const messages = first.messages.map((m) => (typeof m.text === "string" ? m.text : JSON.stringify(m))).join("\n\n");
  const all = `${system}\n\n${messages}`;
  const lastUser = [...first.messages].reverse().find((m) => m.role === "user")?.text ?? "";
  const lastBlock = first.system.at(-1)?.text ?? "";
  return { voice, status: result.status, language: payload.source.snapshot.settings.values.language ?? null, ...started[0],
    layerEn: all.includes(V.VOICE_LAYER_EN), reminderEn: all.includes(V.VOICE_REMINDER_EN),
    layerRu: all.includes(V.VOICE_LAYER_RU), reminderRu: all.includes(V.VOICE_REMINDER_RU),
    layerInSystemBlock: first.system.findIndex((b) => b.text.includes(V.VOICE_LAYER_EN)),
    systemBlocks: first.system.length,
    reminderClosesLastBlock: lastBlock.trimEnd().endsWith(V.VOICE_REMINDER_EN) || lastUser.trimEnd().endsWith(V.VOICE_REMINDER_EN),
    input: input.input };
}
const out = { campaignId, turnNo, operationId: summary.operationId, live: await play("live"), off: await play("off") };
console.log(JSON.stringify(out, null, 2));
