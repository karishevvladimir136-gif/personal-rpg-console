// TOWN_SEED_1 Part 4: the proof — one real-DM opening on the river-port fixture, then one turn that names the lighthouse.
// A synthetic campaign on disposable PGlite (tests/universal-bootstrap-fixture.mjs; nothing from the owner's game):
//   1. the hero is made from the fixture's own creation (not under test); the opening is proposed by the campaign's DM
//      (Claude Opus 5.5 through the app's bootstrap provider, as src/lib/server/adventure-bootstrap.ts asks it) and
//      committed with the app's seed hook: the town seed of its place (Haiku, requestTownSeed) written in the same
//      transaction;
//   2. the records after the opening → <out>/records-opening.json (the snapshot the Town tab reads: the places, the
//      settlement's theme and districts, the party's place) — the headless check and the painter read it;
//   3. one turn on the DM loop (dm-loop-v1, Opus 5.5) whose player line asks about the seeded lighthouse by name; the
//      records after it → <out>/records-turn.json; the lighthouse lights as «named» when the narration names it.
// <out>/proof.json keeps the opening, the seed's places, the turn's narration and its calls, the statuses before and after.
//
// Money (≤ $0.5): the paying process is started with the door preload (scripts/engine/merge-play-2-door.mjs: OpenRouter
// pinned to Anthropic, `allow_fallbacks: false`, a ledger line a call, the guard) and ANTHROPIC_PROVIDER=openrouter; the
// key is the process's own environment, read by the app's door by name, never here. `--dry` plays stand-ins ($0).
//   MERGE_PLAY_2_LEDGER=<file> MERGE_PLAY_2_GUARD_USD=0.45 ANTHROPIC_PROVIDER=openrouter \
//     node --import ./scripts/engine/merge-play-2-door.mjs scripts/town-seed-1/proof.mjs --out docs/runs/town-seed-1/proof [--dry]
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { setup } from "../../tests/universal-bootstrap-fixture.mjs";
import { attachLoop } from "../../tests/dm-loop-fixture.mjs";
import { createBootstrapService } from "../../src/lib/adventures/bootstrap-service.ts";
import { resolveExecutionProfile } from "../../src/lib/model-runtime/registry.ts";
import { runCampaignTurn, resumeCampaignTurn } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { checkRollsTold } from "../../src/lib/gameplay/dm-loop/roll-check.ts";
import { openingSeedRequest, openingTownSeed, parseTownSeed, townOf } from "../../src/lib/gameplay/dm-loop/town-seed.ts";
import { placeKnowledge } from "../../src/lib/gameplay/dm-loop/town-detail.ts";
import { requestTownSeed } from "../../src/lib/gameplay/dm-loop/town-seed-model.ts";
import { anthropicApiKey } from "../../src/lib/server/anthropic-endpoint.ts";
import { greywaterSnapshot } from "../../src/lib/ui/preview/greywater-fixture.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
const { createBootstrapProvider } = await import("../../src/lib/server/adventure-bootstrap-provider.ts");
const { executionProviderOptions } = await import("../../src/lib/server/model-runtime/profiles.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out") ?? "docs/runs/town-seed-1/proof";
const dry = args.includes("--dry");
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();
const OPUS = { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" };
const usage = { model: "fixture", inputTokens: 0, outputTokens: 0, latencyMs: 0 };

// ---- the synthetic river port (the shape of the stage's fixture; nothing from any published adventure or the owner's game) ----
const EXAMPLE = {
  world: { title: "The Ironmouth Reach", premise: "A coal-and-canal river port where the Iron river meets the estuary in the 1840s: barges and lighters, a walled canal basin with a lock, company coal yards, a railway viaduct, and a lighthouse on Gull Rock at the river's mouth. No magic. Ordinary fantasy rules (fifth edition)." },
  name: "Wren",
  description: "A barge-hand looking for steady work. I know boats, knots and tides. I cannot read well. I carry a boathook.",
  caps: ["boats", "tides"], limits: ["cannot read well"], item: "boathook",
  adventure: "Wren comes to Number Four Yard on the Ironmouth canal basin looking for a place on a barge crew. Open choices; no hidden explanation.",
  location: "Number Four Yard",
  situation: "Dusk in Number Four Yard: the yard foreman chalks the day's barge crews on a board by the gate.",
  npc: "Yard foreman",
  narration: "Coal dust hangs over Number Four Yard. The foreman chalks the day's crews on the board by the gate.",
};
// the stand-ins for --dry: the opening and the seed as the fixture has them
const DRY_SEED = { settlement: { name: "Ironmouth Basin", is: "new", line: "A coal-and-canal port where the Iron river meets the estuary.", theme: "river_port", size: "medium",
  districts: [{ key: "q", name: "The Quays", side: "riverside" }, { key: "y", name: "Yard Row", side: "west" }, { key: "m", name: "Market Ward", side: "centre" }] },
current: { district: "y", kind: "yard" },
places: ["The Combine Office:office:y", "The Canal Basin:basin:q", "Gull Rock Lighthouse:lighthouse:q", "The Iron Bridge:bridge:m", "The Lamp and Anchor:inn:m", "Coal Market:market:m"]
  .map((row) => { const [name, kind, district] = row.split(":"); return { name, line: "", district, kind, near: "", basis: "landmark" }; }) };

const record = { commit, dry, model: dry ? "stand-in" : `${OPUS.modelId} (${OPUS.reasoning})`, door: dry ? null : "OpenRouter pinned to Anthropic (merge-play-2-door.mjs)", steps: [] };
const step = (name, data) => { record.steps.push({ name, at: new Date().toISOString(), ...data }); console.log(JSON.stringify({ step: name, ...data }).slice(0, 1500)); };
const save = () => writeFileSync(path.join(out, "proof.json"), `${JSON.stringify(record, null, 1)}\n`);

const f = await setup(EXAMPLE, "en", Infinity);
try {
  await f.create();
  const profile = resolveExecutionProfile({ task: "world.compose", profileId: randomUUID(), globalDefault: OPUS });
  const seedAsked = [];
  f.service = createBootstrapService(f.rpc,
    async (ticket) => (ticket.kind === "creation" || dry ? { output: ticket.kind === "creation" ? f.creation : f.opening, usage: { ...usage, model: ticket.profile.modelId } }
      : createBootstrapProvider({ ...executionProviderOptions(ticket.profile, "world.compose") })(ticket)),
    async () => profile, undefined, undefined,
    // the app's seed hook (adventure-bootstrap.ts), the answer kept for the record
    async ({ draftId, review, context }) => {
      const request = openingSeedRequest(review, context);
      if (!request) return null;
      const answer = dry ? { seed: parseTownSeed(JSON.stringify(DRY_SEED), request.known).seed, costUsdMicros: 0, inputTokens: 0, outputTokens: 0, error: null }
        : await requestTownSeed(anthropicApiKey(), request, { timeoutMs: 25_000 });
      seedAsked.push({ current: request.current.name, error: answer.error, costUsdMicros: answer.costUsdMicros, inputTokens: answer.inputTokens, outputTokens: answer.outputTokens, seed: answer.seed });
      return answer.seed ? openingTownSeed(answer.seed, draftId) : null;
    });
  const draft = await f.proposeOpening();
  step("opening proposed", { location: draft.proposal.location, situation: draft.proposal.situation, narration: draft.proposal.narration, actors: draft.proposal.actors?.map((row) => row.name) });
  await f.service.perform(f.openingCommit);
  const after = await readRecords(f);
  writeFileSync(path.join(out, "records-opening.json"), `${JSON.stringify(after, null, 1)}\n`);
  const seeded = after.snapshot.locations.filter((row) => placeKnowledge(row) === "heard_of" || placeKnowledge(row) === "named");
  const settlement = after.snapshot.locations.find((row) => townOf(row)?.theme);
  step("opening committed with its seed", { seedCall: seedAsked.map(({ seed: _seed, ...rest }) => rest), settlement: settlement ? { name: settlement.name, town: townOf(settlement) } : null,
    current: after.snapshot.locations.find((row) => row.id === after.snapshot.publicState.current_location_id)?.name ?? null,
    places: after.snapshot.locations.map((row) => ({ name: row.name, status: row.status, knowledge: placeKnowledge(row), kind: townOf(row)?.kind ?? null, district: townOf(row)?.district ?? null, basis: townOf(row)?.basis ?? null })),
    heardOf: seeded.length });
  save();
  if (seeded.length < 6 || seeded.length > 10) throw new Error(`the seed wrote ${seeded.length} places`);

  // ---- one turn that names the lighthouse ----
  const lighthouse = after.snapshot.locations.find((row) => townOf(row)?.kind === "lighthouse") ?? after.snapshot.locations.find((row) => /lighthouse|light\b/i.test(row.name));
  if (!lighthouse) throw new Error("the seed wrote no lighthouse");
  const c = await attachLoop(f);
  const current = await c.settings.read();
  await c.settings.save({ expectedRevision: current.revision, runtime: "dm-loop-v1", dmTurn: OPUS, split: null });
  const line = `I look past the cranes toward ${lighthouse.name} and ask the foreman whether the lights there mean anything for the crews tonight.`;
  const stand = createScriptedDmModel([{ text: `The foreman squints toward ${lighthouse.name}. "Lit means the tide's with us," he says.`, toolCalls: [
    { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } }] }]);
  const rollCheck = dry ? async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null }) : (input) => checkRollsTold(anthropicApiKey(), input);
  const turnSeeds = [];
  const depsOf = async () => c.deps(stand, { model: (pin) => (dry ? stand : createDmModel(pin)), rollCheck,
    townSeed: async (request) => { const answer = dry ? { seed: null, error: "dry", costUsdMicros: 0 } : await requestTownSeed(anthropicApiKey(), request); turnSeeds.push({ current: request.current.name, error: answer.error, costUsdMicros: answer.costUsdMicros }); return answer; } });
  const input = await c.input(line);
  let result = await runCampaignTurn(input, await depsOf());
  const statuses = [result.status];
  for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++) {
    result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf());
    statuses.push(result.status);
  }
  const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId });
  const row = await c.row(input.operationId);
  const dm = row.checkpoint?.dmLoop ?? {};
  const turned = await readRecords(f);
  writeFileSync(path.join(out, "records-turn.json"), `${JSON.stringify(turned, null, 1)}\n`);
  const lit = turned.snapshot.locations.find((row) => row.id === lighthouse.id);
  step("the turn naming the lighthouse", { input: line, statuses, status: shown.status, narration: shown.narration ?? "", pin: dm.pin ? { providerId: dm.pin.providerId, modelId: dm.pin.modelId, effort: dm.pin.effort } : null,
    calls: (dm.receipts ?? []).map((receipt) => ({ name: receipt.call.name, ok: receipt.result?.ok ?? null, reason: receipt.result?.ok === false ? receipt.result.reason : undefined })),
    turnSeeds, lighthouse: { name: lighthouse.name, before: placeKnowledge(lighthouse), after: placeKnowledge(lit), status: lit.status },
    namedInNarration: String(shown.narration ?? "").includes(lighthouse.name), errors: c.errors.slice(-3), failure: shown.failure ?? null });
  record.pass = { seeded: seeded.length, lighthouseNamed: placeKnowledge(lit) === "named", committed: shown.status === "committed" || result.status === "committed" };
  save();
} catch (error) {
  record.error = String(error?.stack ?? error).slice(0, 2000);
  save();
  console.error(record.error);
  process.exitCode = 1;
} finally {
  await f.db.close();
}

/** The records the Town tab reads (a CampaignSnapshot with this campaign's places and the party's place; the rest of the
 * snapshot is the preview's Greywater shell, which the Town tab's map does not read). */
async function readRecords(fx) {
  const base = greywaterSnapshot("en");
  const rows = await fx.query("select * from public.rpg_locations where campaign_id=$1 order by name", [fx.cid]);
  const locations = rows.map((row) => ({ ...row, detail: typeof row.detail === "string" ? JSON.parse(row.detail) : row.detail }));
  const state = await fx.one("select current_location_id from public.rpg_public_state where campaign_id=$1", [fx.cid]);
  return { hero: EXAMPLE.name, snapshot: { ...base, campaign: { ...base.campaign, id: fx.cid, title: `Synthetic ${EXAMPLE.name}` }, locations,
    publicState: { ...base.publicState, campaign_id: fx.cid, current_location_id: state.current_location_id, summary: "" } } };
}
