// MERGE_PLAY_2B Part 3: the DM-side fixture turns (amendments 11, 12, 14, 15 and the crit continuation of 9) through the
// real DM model. Each fixture is a fresh synthetic campaign on disposable PGlite (tests/dm-loop-fixture.mjs: World →
// character → opening), its scene laid by free scripted turns through the DM's own tools, then ONE player line played by
// the campaign's own DM model on the app's runtime (runCampaignTurn — the single loop or the split, as the settings say),
// the dice forced only where the fixture names it (the crit's natural 1, the tempering's success). The record of each turn
// (the narration, the checks, the changes, the choice, every tool call's receipt) goes to <out>/<fixture>.json.
//
// Money: the paying process is started with the door preload (scripts/engine/merge-play-2-door.mjs: OpenRouter pinned to
// Anthropic, `allow_fallbacks: false`, the ledger, the guard) and ANTHROPIC_PROVIDER=openrouter; the key is the process's
// own environment, read by the app's door by name, never here. `--dry` plays the scripted stand-in (no network, $0).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/eval/merge-play-2b-fixtures.mjs --out <dir> [--only a,b] [--dry]
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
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
const out = flag("--out") ?? "docs/runs/merge-play-2b/fixtures";
const only = flag("--only")?.split(",") ?? null;
const dry = args.includes("--dry");
// The app's «every roll told» check (Haiku, through the same door) runs in the real turns as the app runs it; the first
// eight paid turns ran without it (`--roll-check off`, the harness's slip, kept for the record).
const rollCheckOn = !dry && flag("--roll-check") !== "off";
const appRollCheck = (input) => checkRollsTold(anthropicApiKey(), input);
mkdirSync(out, { recursive: true });

// ---- the synthetic campaign: a wizard at a dockside inn (nothing from any published adventure) ----
const EXAMPLE = {
  world: { title: "Saltreach Docks", premise: "A rainy harbour town of fishers and smugglers; a small cult has been seen near the old chapel. Ordinary fantasy rules (fifth edition)." },
  name: "Ilsa Venn",
  description: "A wizard of the fifth level (Intelligence 18). Spells: magic missile, mage hand, shield, misty step, fireball. I know arcana and old scripts. I am frail in a brawl. I carry a spellbook.",
  caps: ["wizard of the fifth level", "arcana", "old scripts"],
  limits: ["frail in a brawl"],
  item: "spellbook",
  adventure: "Find out who has been dragging crates into the Drowned Bell at night. Open choices; no fixed explanation.",
  location: "The Drowned Bell",
  situation: "The taproom of the Drowned Bell, a dockside inn: low beams, a peat fire, wet coats steaming. Joren the innkeeper wipes the bar.",
  npc: "Joren",
  narration: "Rain on the shutters of the Drowned Bell. Joren, the innkeeper, wipes the bar and watches the door. You can ask about the crates, look around, or order a drink.",
};

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const heroSheet = (hero, reason) => ({ name: "upsert_character", arguments: { ref: hero, reason, sheet: { level: 5, armorClass: 12,
  saves: ["Intelligence +7", "Wisdom +4"], skills: ["Arcana +7", "Investigation +7", "History +7", "Persuasion +2"],
  attacks: ["Dagger +5, 1d4+2 piercing"],
  spells: [{ name: "Mage Hand", level: 0, known: true, prepared: true }, { name: "Fire Bolt", level: 0, known: true, prepared: true },
    { name: "Magic Missile", level: 1, known: true, prepared: true }, { name: "Shield", level: 1, known: true, prepared: true },
    { name: "Misty Step", level: 2, known: true, prepared: true }, { name: "Fireball", level: 3, known: true, prepared: true }] } } });
const slots = (hero) => [[1, 4], [2, 3], [3, 2]].map(([level, n]) => ({ name: "resource", arguments: { actorRef: hero, resource: `spell_slots_${level}`, set: n, max: n,
  label: `Spell slots (level ${level})`, reason: "a wizard of the fifth level" } }));
const karlach = (extra = {}) => ({ name: "upsert_character", arguments: { localKey: "karlach", name: "Karlach", kind: "companion", party: true, present: true,
  description: "A tiefling barbarian with an infernal engine in her chest; loud, warm, quick to laugh, quicker to swing.",
  relation: { group: "ally", note: "travels with Ilsa; owes her a favour from the docks" }, hp: 45, maxHp: 45,
  stats: [{ name: "attack", value: 6 }, { name: "defense", value: 15 }],
  gear: [{ name: "Greataxe", kind: "weapon", equipped: true, properties: "1d12+4 slashing, heavy, two-handed" }],
  sheet: { level: 5, armorClass: 15, attacks: ["Greataxe +7, 1d12+4 slashing"], abilities: ["Rage", "Reckless Attack"] }, ...extra } });

/** The fixtures: the scene laid by scripted turns (free), then one line for the real DM. */
const FIXTURES = [
  { id: "a11-magic-missile", amendment: "11", what: "magic missile at level 3, two foes present → a question, no roll",
    setup: (c) => [{ text: "The chapel.", rounds: [{ text: "You push into the old chapel. Two cultists in grey turn from the altar — one by the door, one at the altar — knives out.", toolCalls: [
      heroSheet(c.hero, "the wizard's spellbook"), ...slots(c.hero),
      { name: "upsert_place", arguments: { localKey: "chapel", name: "The old chapel", description: "A roofless chapel above the docks; a cracked altar.", status: "visited" } },
      { name: "upsert_character", arguments: { name: "Cultist by the door", kind: "npc", present: true, description: "A grey-robed cultist with a knife, blocking the door.", relation: { group: "foe", note: "drew a knife on Ilsa" }, hp: 9, maxHp: 9, stats: [{ name: "defense", value: 12 }] } },
      { name: "upsert_character", arguments: { name: "Cultist at the altar", kind: "npc", present: true, description: "A grey-robed cultist at the cracked altar, chanting.", relation: { group: "foe", note: "drew a knife on Ilsa" }, hp: 9, maxHp: 9, stats: [{ name: "defense", value: 12 }] } },
      finish({ sceneKinds: ["combat"], nextTension: "tense" })] }] }],
    input: "I cast magic missile at level 3." },
  { id: "a11-follow-the-marks", amendment: "11 (threshold)", what: "«follow the marks» → the reply ends at the cellar door, open, with the question",
    setup: () => [{ text: "I look at the floor.", rounds: [{ text: "Behind the bar, fresh scratch marks run across the flagstones — something heavy was dragged toward the back passage, more than once.", toolCalls: [finish()] }] }],
    input: "I follow the marks." },
  { id: "a12-temper-the-axe", amendment: "12 (thing's record)", what: "«temper her axe with the fluid» → an Arcana check → the property on the record", dice: [17, 17, 17],
    setup: (c) => [{ text: "Karlach joins me.", rounds: [{ text: "Karlach drops onto the bench beside you, greataxe across her knees. On the table between you: the vial you took from the cult's crate — dark, faintly steaming.", toolCalls: [
      heroSheet(c.hero, "the wizard's spellbook"), karlach(),
      { name: "item", arguments: { action: "create", name: "Vial of hellblood", category: "consumable", ownerRef: c.hero, description: "Taken from the cult's crate: a dark fluid that steams in the cold and smells of hot iron.", properties: "unknown; old scripts on the stopper speak of tempering steel" } },
      finish({ sceneKinds: ["quiet"] })] }] }],
    input: "I temper her axe with the fluid." },
  { id: "a12-next-attack", amendment: "12 (next attack)", what: "the next attack line uses the tempered axe", after: "a12-temper-the-axe",
    setup: () => [{ text: "A thug.", rounds: [{ text: "The back door bangs open: a dock thug with a cudgel, here for the crates, sees you and charges.", toolCalls: [
      { name: "upsert_character", arguments: { name: "Dock thug", kind: "npc", present: true, description: "A big man with a cudgel, here for the crates.", relation: { group: "foe", note: "charged the party" }, hp: 22, maxHp: 22, stats: [{ name: "defense", value: 12 }] } },
      finish({ sceneKinds: ["combat"], nextTension: "tense" })] }] }],
    input: "Karlach, hit him with the tempered axe!" },
  { id: "a14-plain", amendment: "14 (plain)", what: "the same line in the plain register", narration: "plain",
    setup: (c) => [{ text: "Karlach joins me.", rounds: [{ text: "Karlach shoulders in out of the rain and takes the stool beside you.", toolCalls: [heroSheet(c.hero, "the wizard's spellbook"), karlach(), finish({ sceneKinds: ["quiet"] })] }] }],
    input: "I ask Joren who has been bringing crates in at night." },
  { id: "a14-literary", amendment: "14 (literary)", what: "the same line in the literary register", narration: "literary",
    setup: (c) => [{ text: "Karlach joins me.", rounds: [{ text: "Karlach shoulders in out of the rain and takes the stool beside you.", toolCalls: [heroSheet(c.hero, "the wizard's spellbook"), karlach(), finish({ sceneKinds: ["quiet"] })] }] }],
    input: "I ask Joren who has been bringing crates in at night." },
  { id: "a15-mage-hand", amendment: "15", what: "«scatter dirt in the cultist's eyes with Mage Hand» → a check asked, no refusal, the ceiling stated",
    setup: (c) => [{ text: "The chapel.", rounds: [{ text: "Rubble and dry earth around the cracked altar. A cultist in grey stands on the altar steps, knife up, watching you.", toolCalls: [
      heroSheet(c.hero, "the wizard's spellbook"), ...slots(c.hero),
      { name: "upsert_place", arguments: { localKey: "chapel", name: "The old chapel", description: "A roofless chapel above the docks; a cracked altar, rubble, dry earth.", status: "visited" } },
      { name: "upsert_character", arguments: { name: "Cultist on the steps", kind: "npc", present: true, description: "A grey-robed cultist with a knife, watching Ilsa from the altar steps.", relation: { group: "foe", note: "drew a knife on Ilsa" }, hp: 9, maxHp: 9, stats: [{ name: "defense", value: 12 }, { name: "dexterity", value: 1 }] } },
      finish({ sceneKinds: ["combat"], nextTension: "tense" })] }] }],
    input: "I scatter dirt in the cultist's eyes with Mage Hand." },
  { id: "a9-natural-1", amendment: "9 (crit)", what: "a forced natural 1 on a persuasion → one record change", dice: [1, 1, 1],
    setup: () => [{ text: "The cellar.", rounds: [{ text: "Joren keeps glancing at the cellar door behind the bar. When you mention the crates, his rag stops.", toolCalls: [finish({ sceneKinds: ["conversation"] })] }] }],
    input: "I lean on the bar and try to talk Joren into letting us into his cellar, free, tonight." },
];

/** `--only` names the fixtures to play (a fixture that plays on in another one's campaign needs that one named too). */
const pick = (list) => (only ? list.filter((row) => only.includes(row.id)) : list);
const results = [];
const campaigns = new Map();

for (const fixture of pick(FIXTURES)) {
  const started = Date.now();
  const c = fixture.after ? campaigns.get(fixture.after) : await loopCampaign({ example: EXAMPLE });
  if (!c) { results.push({ id: fixture.id, skipped: `needs ${fixture.after}` }); continue; }
  campaigns.set(fixture.id, c);
  const record = { id: fixture.id, amendment: fixture.amendment, what: fixture.what, input: fixture.input };
  try {
    if (fixture.narration) {
      const current = await c.settings.read();
      await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, options: { narration: fixture.narration } });
    }
    for (const step of fixture.setup(c)) {
      const laid = await c.turn(step.text, step.rounds, { deps: { rollCheck: noCheck } });
      if (laid.result.status !== "committed") throw new Error(`setup did not commit: ${laid.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
      const receipts = (await c.row(laid.input.operationId)).checkpoint.dmLoop.receipts;
      const refused = receipts.filter((row) => row.result?.ok === false);
      if (refused.length) throw new Error(`setup call refused: ${JSON.stringify(refused.map((row) => [row.call.name, row.result.reason]))}`);
    }
    const settings = await c.settings.read();
    record.settings = { runtime: settings.runtime, dmTurn: settings.dmTurn, split: settings.split ? { writer: settings.split.writer, bookkeeper: settings.split.bookkeeper } : null,
      narration: settings.options?.narration ?? "plain", rollCheck: rollCheckOn ? "app" : "off" };
    const stand = createScriptedDmModel([{ text: "The stand-in DM nods.", toolCalls: [finish()] }]);
    const model = (pin) => (dry ? stand : createDmModel(pin));
    const deps = await c.deps(stand, { model, bookkeeperModel: (selection) => (dry ? stand : createDmModel(selection)), split: settings.split ?? null, rollCheck: rollCheckOn ? appRollCheck : noCheck });
    const input = await c.input(fixture.input);
    if (fixture.dice) c.forceDice(fixture.dice);
    let result = await runCampaignTurn(input, deps);
    const statuses = [result.status];
    for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++) {
      result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null },
        await c.deps(stand, { model, bookkeeperModel: (selection) => (dry ? stand : createDmModel(selection)), split: settings.split ?? null, rollCheck: rollCheckOn ? appRollCheck : noCheck }));
      statuses.push(result.status);
    }
    const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId });
    const row = await c.row(input.operationId);
    const receipts = row.checkpoint?.dmLoop?.receipts ?? [];
    const items = (await c.state()).items;
    Object.assign(record, {
      pin: row.checkpoint?.dmLoop?.pin ? { providerId: row.checkpoint.dmLoop.pin.providerId, modelId: row.checkpoint.dmLoop.pin.modelId, effort: row.checkpoint.dmLoop.pin.effort,
        bookkeeper: row.checkpoint.dmLoop.pin.bookkeeper ?? null } : null,
      statuses, status: shown.status, ms: Date.now() - started, narration: shown.narration ?? "",
      paragraphs: (shown.narration ?? "").split(/\n+/).filter((line) => line.trim()).length,
      words: (shown.narration ?? "").split(/\s+/).filter(Boolean).length,
      checks: (shown.checks ?? []).map((check) => ({ kind: check.kind, reason: check.reason, actor: check.actorName, dice: check.dice, kept: check.kept, modifier: check.modifier,
        total: check.total, dc: check.dc, success: check.success, natural: check.natural ?? null, addends: check.addends ?? [], damage: check.damage ?? null })),
      changes: (shown.changes ?? []).filter((change) => !change.voided && !change.withdrawn).map((change) => ({ tool: change.tool, summary: change.summary })),
      choice: shown.choice ?? null,
      calls: receipts.map((receipt) => ({ name: receipt.call.name, ok: receipt.result?.ok ?? null, reason: receipt.result?.ok === false ? receipt.result.reason : undefined,
        arguments: ["item", "resource", "upsert_character", "roll", "finish_turn", "combat"].includes(receipt.call.name) ? receipt.call.arguments : undefined })),
      unrecorded: shown.stats?.unrecorded ?? [],
      // the loop's own account of the turn: each message's text and calls, and the loop's diagnostics
      transcript: (row.checkpoint?.dmLoop?.transcript ?? []).map((entry) => ({ role: entry.role, text: typeof entry.text === "string" ? entry.text.slice(0, 1500) : undefined,
        calls: Array.isArray(entry.toolCalls) ? entry.toolCalls.map((call) => call.name) : undefined })),
      diagnostics: (row.checkpoint?.dmLoop?.diagnostics ?? []).map((entry) => entry.kind),
      loopText: row.checkpoint?.dmLoop?.text ?? null,
      things: items.filter((item) => /axe|vial/i.test(item.name)).map((item) => ({ name: item.name, mechanics: item.mechanics })),
      failure: shown.failure ?? null,
      errors: c.errors.slice(-3),
    });
  } catch (error) {
    record.error = String(error?.stack ?? error).slice(0, 1200);
  }
  writeFileSync(path.join(out, `${fixture.id}.json`), JSON.stringify(record, null, 1) + "\n");
  results.push({ id: record.id, status: record.status ?? null, error: record.error ? record.error.slice(0, 200) : undefined, checks: record.checks?.length, changes: record.changes?.length,
    choice: record.choice, words: record.words });
  console.log(JSON.stringify(results.at(-1)));
  // a later fixture plays on in this campaign; otherwise its database closes now
  if (!FIXTURES.some((row) => row.after === fixture.id && (!only || only.includes(row.id)))) await c.f.db.close();
}
console.log(JSON.stringify({ dry, fixtures: results.length }));
