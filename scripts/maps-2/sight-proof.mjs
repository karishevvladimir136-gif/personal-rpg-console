// MAPS_2 Part 3 (SCENE_THINGS): the proof on the real DM. FIX_PLAY_1's turn 7 as the fixture — a synthetic river port of
// the 1840s (scripts/eval/fix-play-1-language.mjs, this file's copy of its scene: the yard, the clerk, the canal warden,
// the rod's fireball that tore a hole in the fog) on disposable PGlite (tests/dm-loop-fixture.mjs), the scene laid by
// free scripted turns; then the player's lines played by the campaign's own DM model:
//   t7     «i wait» — the boat must appear in finish_turn inSight with a bearing, and the turn stop on the figure at the
//          stern looking at the hero and the question (FIX_PLAY_1 amendment 16 and MERGE_ROUND_1 item 12 in force);
//   leave  the next turn on the same campaign, where a thing leaves: the list drops it.
// Each record goes to <out>/<id>.json: the narration, the public turn's inSight, finish_turn's receipt (kept and dropped
// entries), the choice, the pin, the turn's own cost line. Nothing from the owner's campaign.
//
// Money: the paying process is started with the door preload (scripts/engine/merge-play-2-door.mjs: OpenRouter pinned to
// Anthropic, `allow_fallbacks: false`, the ledger, the guard) and ANTHROPIC_PROVIDER=openrouter; the key is the process's
// own environment, read by the app's door by name, never here. `--dry` plays the scripted stand-in (no network, $0).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/maps-2/sight-proof.mjs [--out <dir>] [--turns t7,leave] [--tag b] [--dry]
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runCampaignTurn, resumeCampaignTurn } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { checkRollsTold } from "../../src/lib/gameplay/dm-loop/roll-check.ts";
import { anthropicApiKey } from "../../src/lib/server/anthropic-endpoint.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out") ?? "docs/runs/maps-2/sight";
const turns = (flag("--turns") ?? "t7,leave").split(",");
const tag = flag("--tag");
const dry = args.includes("--dry");
const appRollCheck = (input) => checkRollsTold(anthropicApiKey(), input);
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();

// ---- the synthetic campaign: FIX_PLAY_1's river port of the 1840s (nothing from any published adventure or the owner's game) ----
const EXAMPLE = {
  world: { title: "Ironmouth Basin", premise: "A river port in the 1840s where the canals meet the tidal river: warehouses, locks, steam cranes, gas lamps and fog. Magic is rare and runs through brass and engines. Ordinary fantasy rules (fifth edition)." },
  name: "Aldous Wren",
  description: "A wizard of the fifth level (Intelligence 18) in a soot-stained greatcoat and brass goggles. I carry the Kiln Rod: a brass rod with a pressure gauge that holds one fireball a day. I know arcana, investigation and old scripts. I am frail in a brawl.",
  caps: ["wizard of the fifth level", "arcana", "investigation"],
  limits: ["frail in a brawl"],
  item: "Kiln Rod",
  adventure: "Crates are going missing from the Basin Carrying Company's yard at night, and the yard ledger does not add up. Open choices; no fixed explanation.",
  location: "Number Four Yard",
  situation: "Dusk in Number Four Yard on the Ironmouth Basin: fog off the canal, gas lamps coming on, a stack of crates by the water. Mr Silas Fenn, the yard clerk, keeps the yard ledger.",
  npc: "Silas Fenn",
  narration: "Fog comes off the canal into Number Four Yard. Mr Silas Fenn, the yard clerk, keeps one hand flat on the ledger and the other on a lantern. Three crates are missing from his count. You can ask him about it, look at the stack by the water, or go down to the quay.",
};
const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const heroSheet = (hero) => ({ name: "upsert_character", arguments: { ref: hero, reason: "the wizard's own sheet", sheet: { level: 5, armorClass: 12,
  saves: ["Intelligence +7", "Wisdom +4"], skills: ["Arcana +7", "Investigation +7", "History +7", "Perception +4"], attacks: ["Dagger +5, 1d4+2 piercing"],
  spells: [{ name: "Fire Bolt", level: 0, known: true, prepared: true }, { name: "Mage Hand", level: 0, known: true, prepared: true },
    { name: "Shield", level: 1, known: true, prepared: true }, { name: "Misty Step", level: 2, known: true, prepared: true }] } } });
const rodUse = (hero) => ({ name: "resource", arguments: { actorRef: hero, resource: "kiln_rod_fireball", set: 1, max: 1, label: "Kiln Rod fireball (daily)", reason: "the rod holds one fireball a day" } });
const bess = { name: "upsert_character", arguments: { localKey: "bess", name: "Bess Coldwater", kind: "companion", party: true, present: true,
  description: "The Basin's canal warden: keeps the locks and the towpath, knows every boat and boatman on the reach. Oilskin coat, a lock key on a cord.",
  relation: { group: "ally", note: "walks the yard with Aldous; the missing crates are on her water" }, hp: 22, maxHp: 22,
  gear: [{ name: "Lock key", kind: "tool", equipped: true, properties: "opens the Basin's lock gates" }, { name: "Boathook", kind: "weapon", equipped: true, properties: "1d6+2 piercing, reach" }] } };
const bessSpeech = (hero) => ({ name: "note_character", arguments: { actorRef: "bess", speech: { register: "canal warden; terse and dry; working words of the water; never jokes about the job",
  sentenceLength: "short", tics: [{ phrase: "turns the lock key on its cord", frequency: "sometimes" }], neverSays: ["sir"], address: [{ actorRef: hero, form: "ты" }] } } });
const fennSpeech = (hero, npc) => ({ name: "note_character", arguments: { actorRef: npc, speech: { register: "yard clerk; careful and formal; anxious for his place; counts things aloud",
  sentenceLength: "mixed", tics: [{ phrase: "taps the ledger's spine", frequency: "sometimes" }], neverSays: ["a guess passed off as a count"], address: [{ actorRef: hero, form: "вы" }] } } });
/** FIX_PLAY_1's chain up to turn 7, as scripted turns (the same words and records). */
const STEPS = [
  (c) => ({ text: "Bess comes down to the yard with me.", rounds: [{ text: "Bess Coldwater comes in off the towpath and stands at your shoulder, lock key swinging on its cord.", toolCalls: [
    heroSheet(c.hero), rodUse(c.hero), bess, { name: "upsert_character", arguments: { ref: c.npc, present: true, reason: "the clerk is in the yard" } },
    bessSpeech(c.hero), fennSpeech(c.hero, c.npc), finish({ sceneKinds: ["quiet"] })] }] }),
  () => ({ text: "I ask Mr Fenn what exactly is missing.", rounds: [{ text: "Mr Fenn turns the ledger toward you. \"Three crates from the water-side row, Mr Wren. They were in my count at six o'clock and they are not there now.\" He holds out the lantern and the ledger. \"Take both, if you will look. I want the book back on its nail by the office door.\" The stack stands at the edge of the quay, a tarpaulin over it, and the rope on the tarpaulin is tied with a knot he says he has never seen in this yard.", toolCalls: [finish({ sceneKinds: ["conversation"] })] }] }),
  (c) => ({ text: "I take the lantern and the ledger and go down to the stack to look at the knot and the gap.", dice: [7], rounds: [
    { text: "You take the lantern and the ledger from Mr Fenn and walk down to the stack. Bess stays a step behind, where she can watch the water. You hold the lantern low and look along the gap.", toolCalls: [
      { name: "roll", arguments: { formula: "1d20+7", kind: "skill", reason: "Investigation: the gap and the knot", actorRef: c.hero, visibility: "player", dc: 10 } }] },
    // FIX_PLAY_1's game turn 1 told nothing after the card; since FIX_PLAY_1's own refusal the loop asks for the outcome, so
    // here the stand-in tells it (the next step says what the gap held; turn 7's question does not depend on it)
    { text: "The lantern light runs plainly along the gap and the knot.", toolCalls: [finish()] }] }),
  () => ({ text: "What do I find?", rounds: [{ text: "Three crates are gone from the water-side row: three clean squares in the grime where they stood. Drag marks run from the squares to the lip of the quay and stop there; none go toward the gate. On the quay stones there is a pale scrape at the height of a boat's gunwale. One of the crates left behind carries a chalked mark, \"O.H.P.\", that is not in Mr Fenn's ledger. Bess looks at the knot on the tarpaulin and says, \"That's a lighterman's hitch.\"", toolCalls: [finish()] }] }),
  () => ({ text: "I walk down to the quay with Bess.", rounds: [{ text: "The quay is slick with fog. The notice bell on the Basin office rings the half hour. Mr Fenn has followed you down with his lantern, and two lightermen are coiling rope at the far bollard; they stop to watch you.", toolCalls: [finish({ sceneKinds: ["exploration"] })] }] }),
  (c) => ({ text: "I loose the Kiln Rod's fireball over the canal to burn a hole in the fog.", rounds: [{ text: "You raise the Kiln Rod and loose its fireball out over the canal. The needle in the gauge drops back to nothing. The fire tears a hole forty feet wide in the fog, and for two heartbeats you can see the reach of the canal, black and still, up toward the first lock. Then the edges of the hole begin to drift.", toolCalls: [
    { name: "resource", arguments: { actorRef: c.hero, resource: "kiln_rod_fireball", delta: -1, reason: "the rod's daily fireball, loosed over the canal" } },
    { name: "note_world", arguments: { kind: "fact", key: "plan_lighter_slips_out", operation: "set", actorRef: "world",
      value: "The three crates are on a flat, unlit lighter moored two hundred feet up the reach, two men aboard. When the fog opens, the man at the stern sees the hero on the quay; they cast off toward the first lock.",
      dueInMinutes: 1, consequence: "The lighter reaches the first lock and is gone north with the crates.", warning: "A flat black shape on the water up the reach, two figures, one looking down the canal at the quay." } },
    finish({ sceneKinds: ["exploration"], nextTension: "tense" })] }] }),
];
/** The player's lines played by the real DM, in order on one campaign (the stand-in's answers under --dry). */
const PLAYED = [
  { id: "t7", input: "i wait", stand: { text: "You wait. In the last clear stretch of the hole, two hundred feet up the reach, a flat unlit lighter rides low; two figures on it, the one at the stern turned toward the quay, toward you. What do you do?",
    toolCalls: [finish({ inSight: [{ name: "a flat unlit lighter", kind: "boat", bearing: "n 200", moving: false }, { name: "the figure at the stern", kind: "person", bearing: "n 200", moving: false }] })] } },
  { id: "leave", input: "I keep still and watch what they do.", stand: { text: "A pole knocks on wood. The lighter slides off the bank and the fog closes over it; you hear the pole for a while, going up toward the first lock, then nothing.",
    toolCalls: [finish({ inSight: [] })] } },
];

const c = await loopCampaign({ example: EXAMPLE });
const results = [];
try {
  for (const make of STEPS) {
    const step = make(c);
    if (step.dice) c.forceDice(step.dice);
    const laid = await c.turn(step.text, step.rounds, { deps: { rollCheck: noCheck } });
    if (laid.result.status !== "committed") {
      const receipts = (await c.row(laid.input.operationId))?.checkpoint?.dmLoop?.receipts ?? [];
      throw new Error(`setup «${step.text}» did not commit: ${laid.result.status} ${JSON.stringify(laid.result.failure)} ${JSON.stringify(receipts.map((row) => [row.call.name, row.result?.ok, row.result?.reason]))} ${JSON.stringify(c.errors.slice(-2))}`);
    }
  }
  const settings = await c.settings.read();
  for (const turn of PLAYED) {
    if (!turns.includes(turn.id)) continue;
    const started = Date.now();
    const stand = createScriptedDmModel([turn.stand]);
    const model = (pin) => (dry ? stand : createDmModel(pin));
    const depsOf = async () => c.deps(stand, { model, bookkeeperModel: (selection) => (dry ? stand : createDmModel(selection)), split: settings.split ?? null,
      rollCheck: dry ? noCheck : appRollCheck });
    const input = await c.input(turn.input, "game", null, []);
    let result = await runCampaignTurn(input, await depsOf());
    const statuses = [result.status];
    for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++) {
      result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf());
      statuses.push(result.status);
    }
    const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId });
    const row = await c.row(input.operationId);
    const dm = row.checkpoint?.dmLoop ?? {};
    const finishReceipt = (dm.receipts ?? []).filter((receipt) => receipt.call.name === "finish_turn").at(-1) ?? null;
    const narration = shown.narration ?? "";
    const record = {
      id: turn.id, input: turn.input, commit, dry, at: new Date().toISOString(), statuses, status: shown.status, ms: Date.now() - started,
      pin: dm.pin ? { providerId: dm.pin.providerId, modelId: dm.pin.modelId, effort: dm.pin.effort } : null,
      settings: { runtime: settings.runtime, split: settings.split ? { writer: settings.split.writer, bookkeeper: settings.split.bookkeeper } : null },
      narration, endsOn: narration.split(/\n+/).filter((line) => line.trim()).at(-1) ?? "",
      inSight: shown.inSight ?? null,
      finishTurn: finishReceipt ? { ok: finishReceipt.result?.ok ?? null, inSight: finishReceipt.result?.value?.inSight ?? null, inSightDropped: finishReceipt.result?.value?.inSightDropped ?? null,
        arguments: finishReceipt.call.arguments?.inSight ?? null } : null,
      choice: shown.choice ?? null, outOfGame: shown.outOfGame ?? null,
      calls: (dm.receipts ?? []).map((receipt) => ({ name: receipt.call.name, ok: receipt.result?.ok ?? null, reason: receipt.result?.ok === false ? receipt.result.reason : undefined })),
      stats: shown.stats ? { requests: shown.stats.requests, costUsd: shown.stats.costUsd, latencyMs: shown.stats.latencyMs, effort: shown.stats.effort } : null,
      diagnostics: (dm.diagnostics ?? []).map((row) => ({ kind: row.kind, ...(row.reason ? { reason: String(row.reason).slice(0, 200) } : {}) })),
      failure: shown.failure ?? null, errors: c.errors.slice(-3),
    };
    const file = `${turn.id}${tag ? `-${tag}` : ""}${dry ? "-dry" : ""}.json`;
    writeFileSync(path.join(out, file), JSON.stringify(record, null, 1) + "\n");
    results.push({ id: turn.id, file, status: record.status, inSight: (record.inSight ?? []).map((thing) => `${thing.name} [${thing.kind}]`), costUsd: record.stats?.costUsd ?? null });
    console.log(JSON.stringify(results.at(-1)));
    if (record.status !== "committed") break;
  }
} finally {
  await c.f.db.close();
}
console.log(JSON.stringify({ dry, turns: results.length }));
