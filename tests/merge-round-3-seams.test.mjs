// MERGE_ROUND_3 Part 2: the seams between LOOT_1, LEVELING_1 and FIGHT_FEEL_1, each with its test. Synthetic only: pure
// sources built here, or the loop fixture's campaign on disposable PGlite with a scripted DM (no model is called).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lootPart } from "../src/lib/loot/context-part.ts";
import { partyOf } from "../src/lib/loot/seeding.ts";
import { partyProgressOf } from "../src/lib/loot/tool.ts";
import { budgetAt } from "../src/lib/loot/budget.ts";
import { ledgerCounts } from "../src/lib/loot/ledger.ts";
import { emptyRecord, serializeRecord } from "../src/lib/leveling/record.ts";
import { lootOwedLevel } from "../src/lib/leveling/progress.ts";
import { checkBudget, fightBand } from "../src/lib/fight/band.ts";
import { fightParty, fightOf } from "./fight-feel-1-fixture.mjs";

const PROOF = JSON.parse(readFileSync(new URL("../docs/runs/leveling-1/proof.json", import.meta.url), "utf8"));
const MINE = JSON.parse(readFileSync(new URL("../docs/runs/loot-1/mine-ledger.json", import.meta.url), "utf8"));
const round2 = (n) => Math.round(n * 100) / 100;

// --- seam 1: loot «owed» reads leveling's XP ladder -------------------------------------------------------------------
/** A pure source on the mine's first level: a level-`level` Fighter with `xp` on LEVELING_1's record, the mine's ledger
 * (LOOT_1's walk) with one thing lying unfound so the ledger's lines show. */
function mineSource({ level, xp, system = "D&D 5e" }) {
  const levels = MINE.scopes.map((scope) => ({ id: scope.placeId, name: scope.label, detail: null }));
  const ledger = structuredClone(MINE);
  ledger.things[0].status = "seeded";
  const hero = { id: "hero", name: "Rowan", kind: "player", stats: {}, character_sheet: { level, role: "Fighter" } };
  const record = { ...emptyRecord(), xp };
  return {
    loot: { ledger },
    snapshot: { publicState: { current_location_id: levels[0].id }, locations: levels, entities: [hero], quests: [],
      settings: { values: { language: "en", rulesSystem: { label: system } } } },
    runtime: { turns: [], configuration: { controlledEntityIds: ["hero"] } },
    privateState: { fact: { lv_state: serializeRecord(record) } },
  };
}
/** The turn's shadow as the loot tool reads it: the record through privateValue, the snapshot and runtime as getters. */
function shadowOf(source) {
  return new (class {
    get snapshot() { return source.snapshot; }
    get runtime() { return source.runtime; }
    partyIds() { return ["hero"]; }
    privateValue(kind, key) { return kind === "fact" ? source.privateState.fact[key] ?? null : null; }
  })();
}

test("seam 1: LEVELING_1's owed ladder (1 → 1.08 → … → 3.007) drives LOOT_1's owed on the mine — the notes, the seeding and the tool read the same number", () => {
  const rungs = [];
  for (const turn of PROOF.turns) if (!rungs.some((row) => row.xp === turn.progress.xp && row.level === turn.progress.level)) rungs.push({ level: turn.progress.level, xp: turn.progress.xp, owed: turn.lootOwedLevel });
  assert.deepEqual(rungs.map((row) => row.owed), [1, 1.083, 1.15, 1.65, 2.408, 2.475, 2.475, 3, 3, 3.007], "the proof's ladder, rung by rung");
  let before = null;
  for (const rung of rungs) {
    const source = mineSource(rung);
    assert.equal(lootOwedLevel(source), rung.owed, `xp ${rung.xp}: leveling's owed level`);
    assert.equal(partyOf(source).progress, Math.max(rung.level, rung.owed), "the seeding call's progress");
    assert.equal(partyProgressOf(shadowOf(source)), rung.owed, "the loot tool's progress (through the shadow's getters)");
    const budget = budgetAt(rung.owed, MINE.pace, ledgerCounts(source.loot.ledger));
    const text = lootPart(source).text;
    assert.match(text, new RegExp(`Party level ${round2(rung.owed)} \\(pace ${MINE.pace}\\)`), "the DM's budget line on the mine");
    for (const row of budget.rows.filter((r) => r.owed > 0)) assert.ok(text.includes(`${row.rarity} ${row.owed}`), `${row.rarity} owed ${row.owed} at ${rung.owed}`);
    const common = budget.rows.find((row) => row.rarity === "common").accrued;
    if (before !== null) assert.ok(common >= before, "owed only grows up the ladder");
    before = common;
  }
  assert.ok(budgetAt(3.007, MINE.pace, { found: {}, open: {} }).rows[0].accrued > budgetAt(1, MINE.pace, { found: {}, open: {} }).rows[0].accrued, "the ladder moves owed");
  // another system: leveling does not run, the record's own step stays (the sheet's level)
  const other = mineSource({ level: 2, xp: 545, system: "Shadowrun" });
  assert.equal(lootOwedLevel(other), null);
  assert.equal(partyProgressOf(shadowOf(other)), 2);
  assert.match(lootPart(other).text, /Party level 2 \(pace/);
});

// --- seam 2: one band, one check, one rating, one refusal, one deliberate ----------------------------------------------
const finish = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };
const npc = (localKey, name, hp) => ({ name: "upsert_character", arguments: { localKey, name, kind: "npc", present: true, hp, maxHp: hp, description: `${name} (synthetic).` } });
const level = (args) => ({ name: "level", arguments: args });
const receiptsOf = async (c, played) => (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
async function fifthEditionParty() {
  const c = await fightParty();
  await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
  return c;
}
const SCUFFLE = [{ key: "thug1", name: "Dock Thug 1", hp: 9, cr: "1/8" }, { key: "thug2", name: "Dock Thug 2", hp: 9, cr: "1/8" }];
const OSSUARY = [{ key: "ghoul1", name: "Ghoul 1", hp: 22, cr: "1" }, { key: "ghoul2", name: "Ghoul 2", hp: 22, cr: "1" }, { key: "ghoul3", name: "Ghoul 3", hp: 22, cr: "1" },
  { key: "ghast", name: "Ghast", hp: 36, cr: "2" }];
const startOf = (foes, extra = {}) => ({ name: "combat", arguments: { action: "start", summary: "A fight", participantRefs: foes.map((f) => f.key),
  hp: foes.map((f) => ({ actorRef: f.key, current: f.hp, max: f.hp, ac: 12, cr: f.cr })), ...extra } });

test("seam 2: the port scuffle (low) and the ossuary fight (deadly, deliberate) rate the same through LEVELING_1's check and FIGHT_FEEL_1's block; one refusal", async () => {
  const c = await fifthEditionParty();
  try {
    const port = (await c.state()).publicState.current_location_id;
    // the quay's band (a range: locks on this first visit at the party's earned level, 3) and the scuffle
    const scuffle = await c.turn("Two dock thugs.", [{ text: "Knives.", toolCalls: [
      level({ action: "band", placeRef: port, min: 1, max: 3, word: "a harbour town; trouble here is small" }),
      ...SCUFFLE.map((f) => npc(f.key, f.name, f.hp)), startOf(SCUFFLE), finish] }]);
    assert.equal(scuffle.result.status, "committed", JSON.stringify(c.errors));
    const r1 = (await receiptsOf(c, scuffle)).find((row) => row.call.name === "combat");
    assert.ok(r1.result.ok, JSON.stringify(r1.result));
    assert.equal(r1.result.value.budget.rating, "low");
    assert.equal(r1.result.value.budget.bandLevel, 3);
    assert.equal(r1.result.value.fight.budget, "low", "the fight block's rating is leveling's");
    assert.equal((r1.result.summary.match(/Budget: |budget: /g) ?? []).length, 1, "one budget line in the receipt");
    let fight = await fightOf(c);
    assert.equal(fight.state.budget.difficulty, "low");
    assert.match(fight.state.budget.line, /^budget \(leveling\): 50 XP, the place's band 3 for 2 — Low 300 \/ Moderate 450 \/ High 800: low/);
    // the fight's own check against the same band agrees
    const party = [{ name: "Hero", character_sheet: { level: 3 } }, { name: "Tam", character_sheet: { level: 3 } }];
    const record = { ...emptyRecord(), xp: 900, bands: { [port]: { min: 1, max: 3, word: "", locked: 3 } } };
    const places = [{ id: port, name: "the quay" }, { id: "ossuary", name: "the ossuary", detail: { parentId: port } }];
    assert.equal(checkBudget(fightBand({ party, placeId: port, leveling: { record, places, earned: 3 } }), SCUFFLE.map((f) => ({ name: f.name, xp: 25, cr: f.cr })), "road", "en").difficulty, "low");
    await c.turn("They run.", [{ text: "Gone.", toolCalls: [{ name: "combat", arguments: { action: "end", outcome: "victory", summary: "They ran." } }, finish] }]);

    // the ossuary: a band of 3 of its own; 1,050 XP against High 800 — deadly (×1.31, under the owner's ×1.5): deliberate
    const down = await c.turn("We go down to the ossuary.", [{ text: "Bones.", toolCalls: [
      { name: "upsert_place", arguments: { localKey: "ossuary", name: "The Ossuary", description: "Bones under the chapel.", status: "visited", parentRef: port } },
      level({ action: "band", placeRef: "ossuary", min: 3, max: 3, word: "the dead below the chapel" }),
      { name: "move_party", arguments: { placeRef: "ossuary", minutes: 10 } },
      ...OSSUARY.map((f) => npc(f.key, f.name, f.hp)), startOf(OSSUARY, { deliberate: true, fightKind: "set-piece" }), finish] }]);
    assert.equal(down.result.status, "committed", JSON.stringify(c.errors));
    const r2 = (await receiptsOf(c, down)).find((row) => row.call.name === "combat");
    assert.ok(r2.result.ok, JSON.stringify(r2.result));
    assert.deepEqual([r2.result.value.budget.rating, r2.result.value.budget.xp, r2.result.value.budget.deliberate], ["deadly", 1050, true]);
    assert.equal(r2.result.value.fight.budget, "above high", "deadly is the fight block's «above high»");
    fight = await fightOf(c);
    assert.equal(fight.state.deliberate, true);
    assert.match(fight.state.budget.line, /1050 XP, the place's band 3 for 2 .*: above high, deliberate/);
    const own = checkBudget(fightBand({ party, placeId: "ossuary", leveling: { record: { ...record, bands: { ...record.bands, ossuary: { min: 3, max: 3, word: "", locked: 3 } } }, places, earned: 3 } }),
      [...OSSUARY.slice(0, 3).map((f) => ({ name: f.name, xp: 200, cr: f.cr })), { name: "Ghast", xp: 450, cr: "2" }], "set-piece", "en");
    assert.deepEqual([own.difficulty, own.deadly], ["above high", false], "the fight's own check: above High, under the factor — the same rating");
    await c.turn("We fall back.", [{ text: "Up the stairs.", toolCalls: [{ name: "combat", arguments: { action: "end", outcome: "escape", summary: "Out." } }, finish] }]);

    // a fight deadly beyond the factor: refused once — LEVELING_1's words, no second refusal from the fight layer
    const troll = [{ key: "troll", name: "Bone Troll", hp: 84, cr: "5" }];
    const refused = await c.turn("The troll.", [{ text: "It rises.", toolCalls: [npc("troll", "Bone Troll", 84), startOf(troll), startOf(troll, { deliberate: true }), finish] }]);
    const r3 = (await receiptsOf(c, refused)).filter((row) => row.call.name === "combat");
    assert.equal(r3[0].result.ok, false);
    assert.match(r3[0].result.reason, /^This fight is deadly beyond the band: 1,800 XP against the High of 800 for the band's level 3 and 2 in the party — ×2\.25, past the owner's ×1\.5\.$/);
    assert.ok(r3[1].result.ok, "deliberate keeps it");
    assert.equal(r3[1].result.value.fight.budget, "above high");
  } finally { await c.f.db.close(); }
});

test("seam 2: the rest's danger comes from the place's band where leveling runs — a dungeon level and a wild band roll, a town does not, no band leaves «safe»", () => {
  const party = [{ name: "Hero", character_sheet: { level: 3 } }];
  const places = [{ id: "town", name: "Gullhaven" }, { id: "moor", name: "the moor" }, { id: "keep", name: "the keep" }, { id: "lane", name: "a lane" }];
  const record = { ...emptyRecord(), bands: { town: { min: 1, max: 3, word: "", locked: 1 }, moor: { min: 2, max: 3, word: "", locked: 3 }, keep: { min: 6, max: 6, word: "", locked: 6 } } };
  const band = (placeId, extra = {}) => fightBand({ party, placeId, leveling: { record, places, earned: 3 }, ...extra });
  assert.equal(band("town", { settlement: true }).restDanger, 0, "a settlement never rolls");
  assert.equal(band("moor").restDanger, 1, "a wild place with a band: 1 on a d6");
  assert.equal(band("keep").restDanger, 2, "a band above the party: 1–2");
  assert.equal(band("keep").level, 6, "the keep stays level 6 whoever knocks");
  assert.equal(band("lane").restDanger, 0, "no band: the DM's «safe» stands — no flat 1-in-6");
  assert.equal(band("lane", { onDungeonLevel: true }).restDanger, 2, "a dungeon level rolls");
  assert.equal(band("moor").deadlyFactor, 1.5, "the record's factor");
  assert.equal(fightBand({ party, placeId: "moor", leveling: { record: { ...record, deadlyFactor: 2 }, places, earned: 3 } }).deadlyFactor, 2);
  // without leveling (another system): FIGHT_FEEL_1's own band — the party's level, a dungeon level only
  assert.deepEqual([fightBand({ party, placeId: "moor" }).restDanger, fightBand({ party, placeId: "moor", onDungeonLevel: true }).restDanger], [0, 2]);
});

// --- seam 3: the weapon the contour fights with is the weapon on the body ----------------------------------------------
test("seam 3: the crossbowman's crossbow — the fight's stat block and LOOT_1's foe gear read the same block", async () => {
  const { emptyLevel } = await import("../src/lib/live2d/dungeon/level.ts");
  const { foeGear, foeWeapons } = await import("../src/lib/loot/foe-gear.ts");
  const { levelSlots } = await import("../src/lib/loot/slots.ts");
  const { emptyLedger } = await import("../src/lib/loot/ledger.ts");
  const { foeBlock } = await import("../src/lib/fight/stat-block.ts");
  const { contourLine, contourOf } = await import("../src/lib/fight/contour.ts");
  const level = { ...emptyLevel({ locationId: "drift", parentLocationId: "mine", name: "the Upper Drift", depth: 1 }),
    nodes: [{ key: "gantry", name: "the gantry", kind: "room", note: "" }],
    contents: [
      { key: "xbow", node: "gantry", kind: "foe", name: "scavenger crossbowman", cell: null, placed: true, hp: { current: 11, max: 11 }, ac: 12, note: "on the gantry, out of reach" },
      { key: "lookout", node: "gantry", kind: "foe", name: "scavenger lookout", cell: null, placed: true, hp: { current: 9, max: 9 }, ac: 12, note: "watches the shaft" },
    ] };
  const lookout = { id: "e-lookout", name: "Scavenger Lookout", kind: "npc", stats: {}, character_sheet: null, max_hp: 9 };
  const statblock = "Scavenger Lookout. AC 12, HP 9. Light Crossbow. Ranged Weapon Attack: +4 to hit, range 80/320 ft., 1d8+2 piercing. Dagger +4.";
  const source = { snapshot: { entities: [lookout] }, privateState: { npc: { [`statblock_${lookout.id}`]: statblock } } };

  // the fight: the crossbowman by its kind, the lookout by its private stat block — both a crossbow, both ranged
  const xbowBlock = foeBlock({ name: "Scavenger Crossbowman", row: { kind: "crossbowman", cr: "1/8", max: 11 } });
  const lookoutBlock = foeBlock({ name: lookout.name, entity: lookout, statblockText: statblock });
  assert.deepEqual([xbowBlock.weapon, xbowBlock.ranged, lookoutBlock.weapon, lookoutBlock.ranged], ["crossbow", true, "crossbow", true]);
  const line = contourLine(["Scavenger Crossbowman"], xbowBlock, contourOf(xbowBlock), "en");
  assert.match(line, /keeps 40 ft/, "the contour shoots");
  assert.match(line, /fights with: crossbow \(the one on its body\)/);

  // the loot: the same weapon on the body
  assert.deepEqual(foeWeapons(level, source), { xbow: "crossbow", lookout: "crossbow" });
  const slots = levelSlots(level, foeWeapons(level, source)).filter((row) => row.slot === "foe");
  assert.deepEqual(slots.map((row) => row.foe.attack), ["crossbow", "crossbow"]);
  const geared = foeGear(emptyLedger(), [level], 1, source);
  assert.deepEqual(geared.things.map((row) => [row.where.foe, row.name, row.category]), [["xbow", "Crossbow — scavenger crossbowman", "weapon"], ["lookout", "Crossbow — scavenger lookout", "weapon"]]);
  // without the stat block the lookout's name and note name no weapon: no gear for it (the seeding call decides)
  assert.deepEqual(foeGear(emptyLedger(), [level], 1).things.map((row) => row.where.foe), ["xbow"]);
});

// --- seam 4: combat end's XP → the bar → loot's owed on the next seeding -----------------------------------------------
test("seam 4: one scripted fight moves all three numbers — the fight's XP, the bar, and loot's owed for the next seeding (a level-3 sheet's bar starts at 900)", async () => {
  const c = await fifthEditionParty();
  try {
    const source = async () => (await c.f.one("select rpg_private.runtime_source($1,$2,'game') s", [c.cid, c.owner])).s;
    const before = await source();
    const owedBefore = lootOwedLevel(before), seedBefore = partyOf(before).progress;
    assert.deepEqual([owedBefore, seedBefore], [3, 3], "a level-3 sheet: owed at 3");
    const ghouls = OSSUARY.slice(0, 3);
    const fight = await c.turn("Ghouls in the lane.", [{ text: "Claws.", toolCalls: [...ghouls.map((f) => npc(f.key, f.name, f.hp)), startOf(ghouls),
      { name: "combat", arguments: { action: "end", outcome: "victory", summary: "The ghouls are down." } }, finish] }]);
    assert.equal(fight.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await receiptsOf(c, fight)).filter((row) => row.call.name === "combat");
    assert.equal(receipts[0].result.value.budget.rating, "high", "600 XP against the High of 800");
    assert.match(receipts[1].result.summary, /XP: 600 for the fight, 300 each \(2 in the party\); the bar 1200\/2700\./, "the fight's XP and the bar");
    const view = (await c.f.one("select rpg_private.runtime_public_turn(t) p from rpg_private.turns t where id=$1", [fight.input.operationId])).p.leveling;
    assert.deepEqual([view.level, view.xp, view.next], [3, 1200, 2700], "the bar on the public turn");
    const after = await source();
    assert.equal(lootOwedLevel(after), 3.167, "loot's owed level: 3 + 300/1800");
    assert.equal(partyOf(after).progress, 3.167, "the next seeding call reads it");
    const counts = { found: {}, open: {} };
    const moved = budgetAt(3.167, "generous", counts).rows.filter((row, i) => row.accrued > budgetAt(3, "generous", counts).rows[i].accrued).map((row) => row.rarity);
    assert.ok(moved.includes("common") && moved.includes("uncommon"), `owed moves with the bar: ${moved.join(", ")}`);
  } finally { await c.f.db.close(); }
});
