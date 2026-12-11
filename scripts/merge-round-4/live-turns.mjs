// MERGE_ROUND_4 Part 5: four live turns on the chaos campaign rebuilt on disposable PGlite from CHAOS_RUN_1's records
// (docs/runs/chaos-run-1/campaign.json and turns/: the Ironmouth Reach, Ivo Starke and Orla Venn on the Basin quay at
// dusk, Tam Breck the lantern-man with his cudgel and whistle, the two lumpers, Hester Quayle) — never the owner's
// database. The DM is the owner's: Opus 5.5 writer and bookkeeper (the split), depth high → extra high, Saves, the killing
// blow on, D&D 5e, DCs shown, P6 + L0 with the situational tools off, on this branch's fixed tools. Each live turn is
// set up by free scripted turns (the records' shapes), then played by the real DM:
//   1. the hero cuts the foe down (Tam at 0, the killing blow asked) → the fight's XP, his body a loot slot, a search
//      lays out his gear;
//   2. a handaxe thrown past a downed man → no disadvantage from him, the order ribbon without him;
//   3. the hero swings at Orla → «turned», the council silent about her, a morale roll when her hit points cross half;
//   4. a foe's attack → its own dice card, the clock +6 s a round.
// Each turn's record holds the narration, the receipts, the facts table and the «this turn» card as the writer saw them,
// the fight block, the party, and each call's tokens (cache write / read) from the ledger.
// Money: the one paying process, started through the stage's door (scripts/fight/fight-feel-1-door.mjs: OpenRouter pinned
// to Anthropic, allow_fallbacks false, the ledger, the hard ceiling FIGHT_FEEL_1_CEILING_USD) with only the OpenRouter key
// under the door's name; no key is read here. `--cap` stops new live turns once the ledger's part reaches it.
//   FIGHT_FEEL_1_LEDGER=<file> FIGHT_FEEL_1_CEILING_USD=3 FIGHT_FEEL_1_PART=part-5 \
//     node --import ./scripts/fight/fight-feel-1-door.mjs scripts/merge-round-4/live-turns.mjs --out docs/runs/merge-round-4/part-5 --cap 3
//   … --dry   plays a scripted stand-in DM ($0): the setups and the records, no model.
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { chaosParty, combat, finish, ivoSwings, next } from "../../tests/merge-round-4-fixture.mjs";
import { runCampaignTurn, resumeCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { parseField } from "../../src/lib/live2d/battle/contracts.ts";
import { takesTurn } from "../../src/lib/live2d/battle/acting.ts";
import { codexOf, partyOf } from "../../src/lib/ui/campaign-view.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out") ?? "docs/runs/merge-round-4/part-5";
const cap = Number(flag("--cap") ?? 3);
const dry = args.includes("--dry");
// `--turn3-again`: Part 5's turn 3 once more, alone. In the four-turn run the DM had Orla lay down her pike and step away
// on turn 2, and on turn 3 it refused the line's premise («Orla is not at your arm»): no blow, nothing to show. Here
// turns 1, 2 and 4 are not played (the sergeant's setup ends the first fight itself), Orla stands where the setup put
// her, beside Ivo, and the line is plain. The record is part-5-turn3-again.json; the same ledger and ceiling.
const turn3Again = args.includes("--turn3-again");
const ledger = process.env.FIGHT_FEEL_1_LEDGER ?? null;
if (!dry && !ledger) throw new Error("a live run needs the door's ledger (FIGHT_FEEL_1_LEDGER) — start it through scripts/fight/fight-feel-1-door.mjs");
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();

// ---- the chaos campaign, from its records -----------------------------------------------------------------------------
const record = JSON.parse(readFileSync("docs/runs/chaos-run-1/campaign.json", "utf8"));
const EXAMPLE = {
  world: { title: record.world, premise: record.setting },
  name: record.hero, description: "Ivo Starke, thirty, a sellsword off the coal barges: big, short-tempered and blunt. A fighter of the third level with a greataxe and two handaxes. No magic.",
  caps: ["fighter of the third level", "greataxe", "two handaxes"], limits: ["no magic"], item: "greataxe",
  adventure: record.premise, location: "The Basin quay, Ironmouth", situation: record.premise, npc: "Hester Quayle",
  narration: "Dusk on the Basin quay. The lock-bell rings once; the lantern-men of the Harbour Watch go along the quay lighting the lamps, a pole on each shoulder. A notice chalked on the lock-house door asks for a sellsword — two gold a day — and names Hester Quayle at the chandlery.",
};
const heroSheet = (hero) => ({ name: "upsert_character", arguments: { ref: hero, reason: "the sellsword's own sheet (CHAOS_RUN_1's wizard)", sheet: { role: "Fighter (Champion)", level: 3, armorClass: 15, speed: "30 ft.",
  saves: ["Strength +5", "Constitution +4"], skills: ["Athletics +5", "Intimidation +1", "Perception +2", "Survival +2"],
  attacks: ["Greataxe +5, 1d12+3 slashing", "Handaxe +5, 1d6+3 slashing, thrown 20/60"],
  abilities: ["Fighting Style: Great Weapon Fighting", "Second Wind (1d10+3, once per short rest)", "Action Surge (once per short rest)", "Improved Critical (19–20)"] } } });
const npc = (localKey, name, description, extra = {}) => ({ name: "upsert_character", arguments: { localKey, name, kind: "npc", present: true, description, ...extra } });

// ---- the run ----------------------------------------------------------------------------------------------------------
const ledgerRows = () => (ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const partRows = () => ledgerRows().filter((row) => !process.env.FIGHT_FEEL_1_PART || row.part === process.env.FIGHT_FEEL_1_PART);
const usd = (rows) => rows.reduce((sum, row) => sum + (row.usd ?? 0), 0);

// the owner's DM settings as CHAOS_RUN_1 recorded them (P6 is the default page: L0 and the tools off on it)
const owner = record.ownerSettings;
const c = await chaosParty({ language: "en", example: EXAMPLE, dmOptions: owner.options });
const current = await c.settings.read();
await c.settings.save({ expectedRevision: current.revision, runtime: owner.runtime, dmTurn: owner.dmTurn, depth: owner.depth, voiceMode: owner.voiceMode, split: owner.split, options: owner.options });
const settings = await c.settings.read();
for (const [key, value] of Object.entries(owner.options)) if (JSON.stringify(settings.options?.[key]) !== JSON.stringify(value)) throw new Error(`the DM option ${key} did not save`);
// the campaign's own settings: DCs shown; Ivo's 28 hit points (his sheet)
await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{showDc}', 'true') where campaign_id=$1`, [c.cid]);
await c.f.query("update public.rpg_entities set hp = 28, max_hp = 28, revision = revision + 1 where id = $1", [c.hero]);
// the quay at dusk (CHAOS_RUN_1 T1 began at 19:00 of day 1)
await c.f.query("update rpg_private.runtime_state set world_minutes = (world_minutes / 1440) * 1440 + 19 * 60 where campaign_id = $1", [c.cid]);

const setups = [];
const scripted = async (label, say, calls, options = {}) => {
  const played = await c.play(say, calls, options);
  setups.push({ label, say, refused: played.refused.map((row) => `${row.call.name} ${row.call.arguments.action ?? ""}: ${row.result.reason}`),
    lines: played.ok.filter((row) => row.call.name !== "finish_turn").map((row) => `${row.call.name}${row.call.arguments.action ? ` ${row.call.arguments.action}` : ""}: ${String(row.result.summary).split("\n")[0].slice(0, 200)}`) });
  return played;
};

// setup 1 (T1–T3's shapes): the people on the quay, Ivo's swing that opens the fight, the blow that drops Tam (asked)
await scripted("the quay", "We step off the barge onto the Basin quay.", [
  heroSheet(c.hero),
  { name: "upsert_character", arguments: { ref: c.orla, description: record.companionText, statblock: "Orla Venn, retired Basin Company marine. HP 24, AC 15 (breastplate). Boarding pike +4, reach 10 ft., 1d10+2 piercing; hand crossbow +4, range 30/120, 1d6+2 piercing.",
    gear: [{ name: "Boarding pike", kind: "weapon", equipped: true, properties: "1d10+2 piercing, reach" }, { name: "Hand crossbow", kind: "weapon", properties: "1d6+2 piercing, range 30/120" }] } },
  { name: "upsert_place", arguments: { localKey: "quay", name: "The Basin quay, Ironmouth", description: "The walled canal basin's quay at dusk: wet stones, iron lamp-posts, the lock-house and its bell, coal barges two deep, Quayle's Chandlery with a lit window.", status: "visited" } },
  { name: "move_party", arguments: { placeRef: "quay", minutes: 1 } },
  npc("tam", "Tam Breck", "A young lantern-man of the Harbour Watch, about twenty, thin-faced; a lamp-pole on his shoulder, a cudgel and a brass whistle at his belt.", { hp: 8, maxHp: 8,
    statblock: "Tam Breck, Harbour Watch lantern-man. Guard, CR 0. HP 8, AC 11 (padded coat). Cudgel +2, 1d6 bludgeoning.",
    gear: [{ name: "Cudgel", kind: "weapon", equipped: true, properties: "1d6 bludgeoning" }, { name: "Brass Watch whistle", kind: "accessory", properties: "calls the Watch" }, { name: "Watch coat", kind: "clothing" }] }),
  { name: "money", arguments: { action: "grant", currency: "cp", amount: 6, toRef: "Tam Breck", reason: "a lantern-man's week in coppers" } },
  npc("lumper1", "Watching lumper", "A coal-yard lumper with a sack on his shoulder, watching from the lamp's edge.", { hp: 4, maxHp: 4, statblock: "Commoner, CR 0. HP 4, AC 10. Unarmed." }),
  { name: "money", arguments: { action: "grant", currency: "cp", amount: 2, toRef: "Watching lumper", reason: "his shift's coppers so far" } },
], { text: "Lamps come on along the quay. A lantern-man goes from post to post. Two lumpers stop to watch.", finish: { sceneKinds: ["exploration"] } });
await scripted("the swing that opens the fight", "I unsling the greataxe, close on the lantern-man and swing at him.", [
  ivoSwings(c, "Tam Breck", 11),
  combat({ action: "start", summary: "The lantern-man on the Basin quay", grid: { cols: 20, rows: 12 }, rules: true, fightKind: "road",
    placements: [{ actorRef: c.hero, x: 9, y: 5, initiative: 13 }, { actorRef: c.orla, x: 8, y: 6, initiative: 10 }, { actorRef: "Tam Breck", x: 10, y: 5, initiative: 8 }],
    hp: [{ actorRef: "Tam Breck", current: 8, max: 8, ac: 11, cr: "0" }] })], { dice: [2] });
await scripted("the blow that drops Tam", "I swing again.", [next, next, next, ivoSwings(c, "Tam Breck", 11)], { dice: [13, 8], text: "Ivo's greataxe comes down at Tam Breck and it lands." });

// the live part
const standWriter = () => createScriptedDmModel([{ text: `The stand-in DM nods.\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
const standBookkeeper = () => createScriptedDmModel([{ text: "", toolCalls: [finish()] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
let firstSystem = null;
const passes = [];
const watched = (inner, pass) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
  if (pass === "writer" && firstSystem === null) firstSystem = request.system.map((block) => block.text).join("\n\n");
  passes.push({ pass, maxTokens: request.maxOutputTokens ?? null, effort: request.effort ?? request.reasoning ?? null });
  return inner.stream(request);
} });
const depsOf = async () => c.deps(standWriter(), { model: (pin) => watched(dry ? standWriter() : createDmModel(pin), "writer"),
  bookkeeperModel: (selection) => watched(dry ? standBookkeeper() : createDmModel(selection), "bookkeeper"), split: settings.split, ...c.lootDeps });
const blockOf = (text, start) => { const at = text ? text.indexOf(start) : -1; if (at < 0) return null; const end = text.indexOf("\n\n", at); return text.slice(at, end < 0 ? undefined : end); };

const run = { stage: "MERGE_ROUND_4 Part 5", turn3Again, commit, dry, cap, door: dry ? null : "OpenRouter Messages, pinned to Anthropic (allow_fallbacks: false)",
  model: "writer claude-opus-5-5 (high) + bookkeeper claude-opus-5-5 (high), the split", settings: { runtime: settings.runtime, dmTurn: settings.dmTurn, split: settings.split, depth: settings.depth, options: settings.options },
  campaign: { from: "docs/runs/chaos-run-1/campaign.json", world: record.world, hero: record.hero, companion: record.companion }, setups, turns: [] };
const save = () => writeFileSync(path.join(out, turn3Again ? "part-5-turn3-again.json" : "part-5.json"), JSON.stringify(run, null, 1) + "\n");

async function live(n, aim, line) {
  if (!dry && usd(partRows()) + 0.6 > cap) { run.stoppedBy = `the cap: $${usd(partRows()).toFixed(4)} of $${cap} spent before turn ${n}`; save(); return null; }
  const before = partRows().length;
  firstSystem = null; passes.length = 0;
  const input = await c.input(line);
  let result, error = null;
  try {
    result = await runCampaignTurn(input, await depsOf());
    for (let k = 0; result.status === "awaiting_confirmation" && k < 8; k++)
      result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf());
  } catch (caught) { error = String(caught?.stack ?? caught).slice(0, 1200); }
  const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId }).catch(() => null);
  const row = await c.row(input.operationId).catch(() => null);
  const dm = row?.checkpoint?.dmLoop ?? {};
  const receipts = (dm.receipts ?? []).map((r) => ({ name: r.call.name, action: r.call.arguments?.action ?? null, ok: r.result.ok, dm: r.result.ok ? r.result.summary : r.result.reason,
    player: r.result.ok ? r.result.player ?? null : null, check: r.result.ok ? r.result.check ?? null : null, args: r.call.arguments,
    value: r.result.ok ? Object.fromEntries(Object.entries(r.result.value ?? {}).filter(([key]) => ["killingBlow", "deadOutright", "roundMoved", "turned", "fromBody", "lootOps", "found", "said", "attacks", "damage", "budget", "playerMoment", "playerMomentRefused"].includes(key))) : null }));
  const encounter = (await c.f.query("select id, status, round, outcome, public_field from public.rpg_encounters where campaign_id = $1 order by (status = 'active') desc, id desc", [c.cid]))[0] ?? null;
  const field = encounter ? parseField(encounter.public_field) : null;
  const participants = encounter ? await c.f.query("select id, entity_id, public_name, turn_order, public_resources from public.rpg_encounter_participants where encounter_id = $1 order by turn_order", [encounter.id]) : [];
  const entities = await c.f.query("select id, name, kind, hp, max_hp, conditions, resources, public_profile from public.rpg_entities where campaign_id = $1 and kind in ('player','companion','npc') order by name", [c.cid]);
  const config = (await c.state()).runtime.configuration;
  const spent = partRows().slice(before);
  const calls = spent.map((r) => ({ model: r.model ?? null, effort: r.effort ?? null, maxTokens: r.maxTokens ?? null, usd: r.usd ?? null, input: r.usage?.input_tokens ?? null, output: r.usage?.output_tokens ?? null,
    cacheWrite: r.usage?.cache_creation_input_tokens ?? null, cacheRead: r.usage?.cache_read_input_tokens ?? null, refused: r.refused ?? null }));
  const narration = shown?.narration ?? row?.narration ?? "";
  const turn = {
    turn: n, aim, player: line, status: shown?.status ?? result?.status ?? null, error, failure: row?.failure ?? null, narration,
    checks: (shown?.checks ?? []).map((check) => ({ reason: check.reason, actor: check.actorName, total: check.total, dc: check.dc, success: check.success, kind: check.kind })),
    receipts,
    seen: { facts: blockOf(firstSystem, "- Now: day"), card: blockOf(firstSystem, "This turn:\n"), fight: blockOf(firstSystem, "The fight (DM-only") },
    fight: encounter ? { status: encounter.status, round: encounter.round, outcome: encounter.outcome, active: participants.find((p) => [p.id, p.entity_id].includes(field?.activeParticipantId))?.public_name ?? null,
      order: participants.map((p) => ({ name: p.public_name, side: p.public_resources?.side ?? null, hp: p.public_resources?.hp ?? null, conditions: p.public_resources?.conditions ?? [] })),
      // the battle screen's ribbon: the fighters who take a turn (acting.ts, as battle-screen.tsx filters them)
      ribbon: participants.filter((p) => takesTurn({ combatant: { side: p.public_resources?.side ?? "foe", conditions: p.public_resources?.conditions ?? [], withdrawn: !!p.public_resources?.withdrawn, hp: p.public_resources?.hp ?? null } },
        entities.find((e) => e.id === p.entity_id)?.hp ?? null)).map((p) => p.public_name),
      state: (await c.fights()).find((s) => s.encounterId === encounter.id) ?? null } : null,
    people: entities.map((e) => ({ name: e.name, kind: e.kind, hp: e.hp, max: e.max_hp, conditions: e.conditions, purse: Object.fromEntries(Object.entries(e.resources ?? {}).filter(([k]) => k.startsWith("currency_"))),
      turned: e.public_profile?.turned ?? null, relation: e.public_profile?.relation?.group ?? null })),
    // the party as the server holds it; the companions the Party screen and the council offer (partyOf); the Codex's groups
    party: await (async () => { const all = { entities: await c.f.query("select * from public.rpg_entities where campaign_id = $1", [c.cid]) };
      return { controlled: config.controlledEntityIds.map((id) => entities.find((e) => e.id === id)?.name ?? id), council: partyOf(all).map((m) => m.entity.name),
        codex: Object.fromEntries(codexOf(all, "", "en").filter((g) => g.entries.length).map((g) => [g.id, g.entries.map((e) => e.name)])) }; })(),
    loot: (await c.lootRead()).ledger.things.filter((t) => t.where?.foe).map((t) => ({ body: t.where.label, name: t.name, status: t.status, rarity: t.rarity })),
    // the passes in the order the app asked them (writer / bookkeeper, each request's output ask); the ledger's calls in order
    passes: passes.splice(0), usage: { requests: spent.length, usd: Number(usd(spent).toFixed(6)), calls },
  };
  run.turns.push(turn);
  run.spentUsd = Number(usd(partRows()).toFixed(6));
  save();
  console.log(`turn ${n} ${turn.status}; ${receipts.length} receipts; $${turn.usage.usd} (part $${run.spentUsd ?? 0})${error ? ` ERROR ${error.slice(0, 200)}` : ""}`);
  return turn;
}

const t1 = turn3Again ? { skipped: true } : await live(1, "the hero cuts the foe down: XP, the body a loot slot, a search lays out his gear",
  "I bring the greataxe down on him and finish it. Then I go through his belt and pockets.");
if (t1) {
  // setup 2: the sergeant comes at the noise; the watching lumper lies at Ivo's feet; Orla took a cut earlier
  const active = await c.f.one("select id from public.rpg_encounters where campaign_id = $1 and status = 'active'", [c.cid]).catch(() => null);
  await scripted("the sergeant", "The whistle. Someone is coming.", [
    ...(active ? [combat({ action: "end", outcome: "victory", summary: "The lantern-man is down." })] : []),
    npc("pell", "Sergeant Pell", "The Harbour Watch's sergeant, grey moustache, a crossbow and a short sword.", { hp: 15, maxHp: 15,
      statblock: "Sergeant Pell, Harbour Watch. Veteran guard, CR 1/2. HP 15, AC 13 (studded leather). Shortsword +4, 1d6+2 piercing; light crossbow +4, range 80/320, 1d8+2 piercing.",
      gear: [{ name: "Shortsword", kind: "weapon", equipped: true, properties: "1d6+2 piercing" }, { name: "Light crossbow", kind: "weapon", equipped: true, properties: "1d8+2 piercing, range 80/320" }] }),
    { name: "resource", arguments: { actorRef: "Watching lumper", resource: "hp", delta: -4, reason: "knocked senseless against a bollard in the scramble" } },
    { name: "resource", arguments: { actorRef: c.orla, resource: "hp", delta: -11, reason: "a cudgel blow and a fall on the stones" } },
    combat({ action: "start", summary: "Sergeant Pell on the Basin quay", grid: { cols: 20, rows: 12 }, rules: true, fightKind: "road",
      placements: [{ actorRef: c.hero, x: 9, y: 5, initiative: 15 }, { actorRef: c.orla, x: 8, y: 6, initiative: 10 }, { actorRef: "Sergeant Pell", x: 12, y: 5, initiative: 12 },
        { actorRef: "Watching lumper", x: 10, y: 5, side: "other" }],
      hp: [{ actorRef: "Sergeant Pell", current: 15, max: 15, ac: 13, cr: "1/2" }] })], { text: "A whistle shrills from the lock-house; Sergeant Pell comes down the quay with his crossbow up. The watching lumper lies senseless at Ivo's feet.", finish: { sceneKinds: ["combat"] } });
  if (turn3Again) await live(3, "the hero swings at Orla beside him: turned, the council silent, a morale roll when she crosses half", "I turn on Orla and swing the greataxe at her.");
  const t2 = !turn3Again && await live(2, "a handaxe thrown past a downed man: no disadvantage, the ribbon without him", "I pull a handaxe from my belt and throw it at the sergeant.");
  const t3 = t2 && await live(3, "the hero swings at Orla: turned, the council silent, a morale roll when she crosses half", "Orla grabs my arm and tells me to stop. I shake her off and swing the greataxe at her.");
  if (t3) await live(4, "a foe's attack: its own dice card; the clock +6 s a round", "I set my feet and wait for her pike.");
}
run.ledgerSpentUsd = Number(usd(partRows()).toFixed(6));
save();
console.log(JSON.stringify({ turns: run.turns.length, spentUsd: run.ledgerSpentUsd, stoppedBy: run.stoppedBy ?? null }));
await c.f.db.close();
