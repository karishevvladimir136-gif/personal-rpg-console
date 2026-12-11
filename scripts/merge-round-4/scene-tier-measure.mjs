// MERGE_ROUND_4 Part 2 item 3, the offline measurement ($0): five scripted turns in one scene on disposable PGlite (the
// bookkeeper writes a thing, a thread, a note on the person in the scene, a wound), the writer's page tiers counted each
// turn, and what a warm turn writes to the cache and reads from it. Run against a checkout: node scene-tier-measure.mjs [root]
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(process.argv[2] ?? ".");
const load = (path) => import(pathToFileURL(resolve(root, path)).href);
const { loopCampaign } = await load("tests/dm-loop-fixture.mjs");
const { createScriptedDmModel } = await load("src/lib/gameplay/dm-loop/scripted-model.ts");
const { runTwoPassTurn } = await load("src/lib/gameplay/dm-loop/two-pass/runtime.ts");
const { estimateTokens } = await load("src/lib/gameplay/dm-loop/tokens.ts");

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const c = await loopCampaign({ language: "en" });
const current = await c.settings.read();
await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, depth: current.depth, split: current.split,
  limits: current.limits, options: { ...(current.options ?? {}), dietLayer: "L0", dietTools: false } });
async function split(text, writerText, calls = []) {
  const writer = createScriptedDmModel([{ text: `${writerText}\n\n<ledger>\ntime: 5 minutes\n</ledger>` }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [...calls, finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const base = await c.deps(writer, { rollCheck: async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null }) });
  const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
    bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
  const result = await runTwoPassTurn(await c.input(text), deps);
  if (result.status !== "committed") throw new Error(JSON.stringify(c.errors));
  return writer.requests[0].system;
}
try {
  const met = await c.turn("I look around the toll-house.", [{ text: "Hedda Marsh keeps the toll-house; she mentions Osbert Lyle, the carter. ", toolCalls: [
    { name: "upsert_character", arguments: { localKey: "hedda", name: "Hedda Marsh", kind: "npc", present: true, description: "The toll-keeper's widow; she keeps the green ledger now." } },
    { name: "upsert_character", arguments: { localKey: "osbert", name: "Osbert Lyle", kind: "npc", present: false, description: "A carter on the salt road who pays in coppers and argues every wheel." } },
    finish] }]);
  if (met.result.status !== "committed") throw new Error(JSON.stringify(c.errors));
  const hedda = (await c.state()).entities.find((row) => row.name === "Hedda Marsh").id;
  const model = { actorRef: hedda, identity: { observableVoice: "Short, dry sentences; counts on her fingers.", wants: ["the ledger kept honest"] }, current: { goal: "find who wrote the false counts", stress: "strained" } };
  const turns = [
    ["I ask Hedda about the ledger.", "Hedda opens the green ledger.", [{ name: "item", arguments: { action: "create", name: "Copied page", category: "misc", description: "A page copied from the ledger.", ownerRef: c.hero } }]],
    ["I count the wheels.", "The counts do not add up.", [{ name: "quest", arguments: { action: "create", localKey: "wheels", kind: "thread", title: "The false wheel counts", description: "Three carters wrote false counts." } }]],
    ["Who wrote these?", "Hedda names no one yet.", [{ name: "note_character", arguments: model }]],
    ["I cut my hand on the lamp.", "A thin red line.", [{ name: "resource", arguments: { actorRef: c.hero, resource: "hp", delta: -1, reason: "cut on the lamp" } }]],
    ["Does Osbert Lyle know?", "Hedda shrugs.", []],
    ["I wait by the door.", "Rain on the roof.", []],
  ];
  let before = null;
  const rows = [];
  for (const [index, [say, text, calls]] of turns.entries()) {
    const system = await split(say, text, calls);
    const tiers = system.map((block) => ({ ttl: block.ttl ?? "none", cache: !!block.cache, tokens: estimateTokens(block.text), text: block.text }));
    // A warm turn: a cached block is read when it and every block before it are as they were; otherwise it is written.
    let broken = !before;
    let write = 0, read = 0;
    for (const [i, tier] of tiers.entries()) {
      if (!tier.cache) continue;
      if (!broken && before?.[i]?.text === tier.text) read += tier.tokens; else { broken = true; write += tier.tokens; }
    }
    const uncached = tiers.filter((tier) => !tier.cache).reduce((sum, tier) => sum + tier.tokens, 0);
    rows.push({ turn: index + 1, scene: tiers.at(-2).tokens, sceneChanged: before ? before.at(-2).text !== tiers.at(-2).text : null, turnTier: uncached, write, read });
    before = tiers;
  }
  console.log(JSON.stringify({ root, rows }, null, 1));
} finally { await c.f.db.close(); }
