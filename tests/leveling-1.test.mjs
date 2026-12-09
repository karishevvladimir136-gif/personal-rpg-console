// LEVELING_1 (docs/stages/LEVELING_1.md on claude/handoff): the pure rules — the published tables (2024 DMG / SRD 5.2 XP
// budget, XP by CR, the advancement ladder, the 2014 DMG's monster stats by CR), milestones that decide and XP that shows,
// the pace, the budget check (reported; refused only deadly beyond the factor; deliberate passes), the homebrew strays,
// the bands (own, locked on the first visit of a range), the player's projection and the card's line. Synthetic only.
import test from "node:test";
import assert from "node:assert/strict";
import { BUDGET_PER_CHARACTER, CRS, HIT_DIE, STATS_BY_CR, XP_BY_CR, XP_FOR_LEVEL, crName, xpOfCr } from "../src/lib/leveling/tables.ts";
import { DEFAULT_CAP, DEFAULT_DEADLY_FACTOR, emptyRecord, isLevelingKey, parseRecord, pushAward, serializeRecord } from "../src/lib/leveling/record.ts";
import { awardCap, paceTurns, paceWord, schedule } from "../src/lib/leveling/pace.ts";
import { levelAtXp, lootOwedLevel, progressOf, readLevelProgress, xpFor } from "../src/lib/leveling/progress.ts";
import { budgetFor, checkFight, fightLine, rate, refusalOf, strayLines } from "../src/lib/leveling/budget.ts";
import { bandAt, bandLevel, bandLine, lockOnVisit, relationOf } from "../src/lib/leveling/bands.ts";
import { levelUpLine, parseLevelUpLine, picksValid, publicLeveling } from "../src/lib/leveling/public.ts";
import { barRatio, levelingOf } from "../src/lib/leveling/view.ts";
import { LEVEL_TOOL } from "../src/lib/leveling/tool-schema.ts";

// ---- the published numbers ----

test("the tables: the advancement ladder, XP by CR and the 2024 budget per character as published (SRD 5.2 pp. 23, 202, 253)", () => {
  assert.deepEqual(XP_FOR_LEVEL.slice(1, 6), [0, 300, 900, 2700, 6500]);
  assert.equal(XP_FOR_LEVEL[11], 85000);
  assert.equal(XP_FOR_LEVEL[20], 355000);
  assert.deepEqual(BUDGET_PER_CHARACTER[1], [50, 75, 100]);
  assert.deepEqual(BUDGET_PER_CHARACTER[5], [500, 750, 1100], "D&D Beyond's worked example: 750 XP for one level-5 character at Moderate");
  assert.deepEqual(BUDGET_PER_CHARACTER[20], [6400, 13200, 22000]);
  assert.equal(xpOfCr("1/4"), 50, "the skeleton");
  assert.equal(xpOfCr(5), 1800, "the wraith");
  assert.equal(XP_BY_CR["30"], 155000);
  assert.equal(CRS.length, 34);
  assert.equal(crName("¼"), "1/4");
  assert.equal(crName(0.5), "1/2");
  assert.equal(crName("CR 5"), "5");
  assert.equal(crName("31"), null);
  assert.equal(crName("lots"), null);
  const row = STATS_BY_CR.find((r) => r.cr === "5");
  assert.deepEqual({ ac: row.ac, hp: row.hp, attack: row.attack, dpr: row.dpr }, { ac: 15, hp: [131, 145], attack: 6, dpr: [33, 38] }, "the 2014 DMG's row (the 2024 DMG has none)");
  assert.equal(HIT_DIE.fighter, 10);
  assert.equal(HIT_DIE.wizard, 6);
});

test("the record: private key, defaults, a round trip, the award log keeps 24", () => {
  assert.ok(isLevelingKey("lv_state"));
  assert.ok(!isLevelingKey("loot_state"));
  const record = emptyRecord();
  assert.equal(record.cap, DEFAULT_CAP);
  assert.equal(record.deadlyFactor, DEFAULT_DEADLY_FACTOR);
  for (let i = 0; i < 30; i++) pushAward(record, { turn: i, xp: 10, kind: "award", why: `w${i}` });
  assert.equal(record.awards.length, 24);
  assert.equal(record.awards[0].why, "w6");
  assert.deepEqual(parseRecord(JSON.parse(serializeRecord(record))), record);
  assert.deepEqual(parseRecord({ junk: true }), emptyRecord(), "a broken record reads as a fresh one");
});

// ---- the pace ----

test("the pace: a session or so for each of the first two levels, then two to four sessions; level 12 around turn 940", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 10, 11, 19].map(paceTurns), [30, 40, 70, 80, 100, 100, 120, 120]);
  const plan = schedule(12);
  assert.equal(plan[2], 30);
  assert.equal(plan[3], 70);
  assert.equal(plan[5], 220);
  assert.equal(plan[12], 940);
  for (let level = 1; level <= 4; level++) assert.ok(paceTurns(level) >= 30 && paceTurns(level) <= 100, "first tier: a level every 60–100 turns once past the first two");
  assert.deepEqual(paceWord(3, 30), { due: 70, state: "early" });
  assert.equal(paceWord(3, 70).state, "on time");
  assert.equal(paceWord(3, 150).state, "overdue");
  assert.equal(awardCap(1), 25);
  assert.equal(awardCap(5), 250);
});

// ---- milestones decide, XP shows ----

const quests = [];
const at = (record, level, turn = 10, q = quests) => progressOf(record, { level, quests: q, turn, on: true, heroId: "h", heroName: "Ardal" });

test("XP fills the bar but stops one short of a planned beat; the beat gives the level; without a beat the XP does", () => {
  const record = emptyRecord();
  record.beats = [{ key: "stope", title: "The black stope", level: 2, questId: null, placeId: null, reachedTurn: null }];
  record.xp = 450;
  let p = at(record, 1);
  assert.equal(p.earned, 1, "a planned beat holds level 2");
  assert.equal(p.xp, 299, "the bar shows one short");
  assert.equal(p.mode, "beat");
  record.beats[0].reachedTurn = 12;
  p = at(record, 1);
  assert.equal(p.earned, 2, "the beat reached gives it");
  assert.equal(p.level, 1, "the sheet still holds 1 until the card is pressed");
  assert.equal(p.mode, "xp", "no beat planned for 3: the XP gives it");
  assert.equal(p.xp, 450);
  assert.equal(p.next, 900);
  assert.equal(p.fractionalLevel, 2.25);
  // a beat completed through its quest
  const quest = emptyRecord();
  quest.beats = [{ key: "q", title: "Close the contract", level: 3, questId: "q1", placeId: null, reachedTurn: null }];
  assert.equal(at(quest, 2, 10, [{ id: "q1", status: "active" }]).earned, 2);
  assert.equal(at(quest, 2, 10, [{ id: "q1", status: "complete" }]).earned, 3);
});

test("a planned beat far overdue lets the XP give the level; the cap stops both; the owner's sheet level stands", () => {
  const record = emptyRecord();
  record.beats = [{ key: "late", title: "Late", level: 2, questId: null, placeId: null, reachedTurn: null }];
  record.xp = 350;
  assert.equal(at(record, 1, 50).earned, 1, "late but not twice the pace");
  assert.equal(at(record, 1, 61).earned, 2, "past twice the pace (2 × 30): the XP gives it");
  const capped = { ...emptyRecord(), cap: 3, xp: 50000 };
  const p = at(capped, 3);
  assert.equal(p.earned, 3);
  assert.equal(p.next, null);
  assert.equal(p.mode, "cap");
  assert.equal(p.fraction, 1);
  assert.equal(at(emptyRecord(), 6).earned, 6, "the owner set level 6 in the sheet: it stands");
  assert.equal(at(emptyRecord(), 6).xp, xpFor(6));
  assert.equal(levelAtXp(899), 2);
  assert.equal(levelAtXp(900), 3);
});

test("THE LOOT_1 SEAM: lootOwedLevel is the fractional level on the XP ladder, the earned level before the card is pressed; null when leveling is off", () => {
  const record = { ...emptyRecord(), xp: 600 };
  const source = (rulesLabel, sheetLevel, state = record) => ({
    snapshot: { settings: { values: { rulesSystem: { id: "world-logic-v1", label: rulesLabel } } }, quests: [],
      entities: [{ id: "h", kind: "player", name: "Ardal", character_sheet: sheetLevel === null ? { role: "Fighter" } : { role: "Fighter", level: sheetLevel } }] },
    runtime: { configuration: { controlledEntityIds: ["h"] }, turns: [] },
    privateState: { fact: { lv_state: serializeRecord(state) } },
  });
  assert.equal(lootOwedLevel(source("D&D 5e", 1)), 2.5, "600 XP: level 2 earned (card waiting), halfway to 3");
  assert.equal(readLevelProgress(source("D&D 5e", 1)).level, 1);
  assert.equal(lootOwedLevel(source("World logic", 1)), null, "not 5e");
  assert.equal(lootOwedLevel(source("D&D 5e", null)), null, "no level on the sheet");
  assert.equal(lootOwedLevel(source("D&D 5e", 4, emptyRecord())), 4, "no XP yet: the sheet's level, at its floor");
});

// ---- the budget ----

test("the budget: band level × party size; low / moderate / high / deadly; no multiplier for the foes' number", () => {
  assert.deepEqual(budgetFor(1, 2), { level: 1, size: 2, low: 100, moderate: 150, high: 200 });
  assert.equal(rate(100, budgetFor(1, 2)), "low");
  assert.equal(rate(150, budgetFor(1, 2)), "moderate");
  assert.equal(rate(200, budgetFor(1, 2)), "high");
  assert.equal(rate(201, budgetFor(1, 2)), "deadly");
  const two = checkFight({ foes: [{ id: "a", name: "Scavenger", cr: "1/8" }, { id: "b", name: "Scavenger", cr: "1/8" }], bandLevel: 1, partyLevel: 1, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(two.xp, 50, "25 + 25, never multiplied");
  assert.equal(two.rating, "low");
  assert.match(fightLine(two), /^Budget: 50 XP against the band's level 1 for 2 \(low 100 \/ moderate 150 \/ high 200\): low\.$/);
});

test("refused only when deadly beyond the band's High × the factor, and never when deliberate; the party's own level is named when it differs", () => {
  const foes = (cr, n = 1) => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, name: "Ogre", cr }));
  const deadly = checkFight({ foes: foes("1", 1), bandLevel: 1, partyLevel: 1, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(deadly.xp, 200);
  assert.equal(deadly.rating, "high", "exactly the High");
  const past = checkFight({ foes: foes("1", 1).concat([{ id: "x", name: "Rat", cr: "0" }]), bandLevel: 1, partyLevel: 1, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(past.rating, "deadly");
  assert.equal(past.refused, false, "deadly but within ×1.5: reported, not refused");
  const beyond = checkFight({ foes: foes("2", 1), bandLevel: 1, partyLevel: 1, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(beyond.xp, 450);
  assert.equal(beyond.refused, true);
  assert.match(refusalOf(beyond, 1.5).reason, /×2\.25, past the owner's ×1\.5/);
  assert.match(refusalOf(beyond, 1.5).hint, /deliberate: true/);
  const chosen = checkFight({ foes: foes("2", 1), bandLevel: 1, partyLevel: 1, partySize: 2, deadlyFactor: 1.5, deliberate: true });
  assert.equal(chosen.refused, false);
  assert.match(fightLine(chosen), /deadly \(×2\.25 the High\), deliberate\./);
  const loose = checkFight({ foes: foes("2", 1), bandLevel: 1, partyLevel: 1, partySize: 2, deadlyFactor: 3, deliberate: false });
  assert.equal(loose.refused, false, "the owner's factor decides");
  const outgrown = checkFight({ foes: foes("1/8", 2), bandLevel: 1, partyLevel: 4, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(outgrown.party.rating, "low");
  assert.match(fightLine(outgrown), /Against the party's own level 4: low\./);
  const unrated = checkFight({ foes: [{ id: "a", name: "Shade", cr: null }], bandLevel: 1, partyLevel: 1, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(unrated.refused, false);
  assert.match(fightLine(unrated), /Budget not checked: no challenge rating given/);
});

test("a homebrew foe's numbers are checked against its CR's row: reported where two rows off, never refused", () => {
  assert.deepEqual(strayLines("Lurker", "2", { hp: 22, ac: 13, attack: 3, dpr: 6 }), [
    "Lurker: HP 22 is CR 1/8's (CR 2: 86–100)",
    "Lurker: 6 damage a round is CR 1/2's (CR 2: 15–20)",
  ]);
  assert.deepEqual(strayLines("Brute", "1", { hp: 80, ac: 13, attack: 3, dpr: 12 }), [], "within a row's slack");
  const check = checkFight({ foes: [{ id: "l", name: "Lurker", cr: "2", homebrew: true, hp: 22, ac: 13, attack: 3, dpr: 6 }], bandLevel: 2, partyLevel: 2, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(check.strays.length, 2);
  assert.equal(check.refused, false);
  assert.match(fightLine(check), /Homebrew strays from its CR \(kept — say so if it is meant\)/);
  const stock = checkFight({ foes: [{ id: "l", name: "Lurker", cr: "2", hp: 22 }], bandLevel: 2, partyLevel: 2, partySize: 2, deadlyFactor: 1.5, deliberate: false });
  assert.equal(stock.strays.length, 0, "only homebrew foes are checked");
});

// ---- the bands ----

const PLACES = [{ id: "mine", name: "The mine" }, { id: "l1", name: "Level 1", detail: { parentId: "mine" } }, { id: "cave", name: "A nameless cave" }];

test("bands: a place's own (or its parent's); a range locks on the first visit at the party's level then, and stays", () => {
  const record = emptyRecord();
  record.bands.mine = { min: 2, max: 2, word: "", locked: 2 };
  record.bands.cave = { min: 2, max: 5, word: "", locked: null };
  assert.equal(bandAt(record, PLACES, "l1").placeId, "mine", "a room of the mine is the mine's");
  assert.equal(bandAt(record, PLACES, "town"), null);
  assert.equal(bandLevel(record.bands.cave, 1), 2, "kept within the range");
  assert.equal(bandLevel(record.bands.cave, 4), 4);
  assert.equal(lockOnVisit(record, PLACES, "cave", 3), "cave");
  assert.equal(record.bands.cave.locked, 3);
  assert.equal(lockOnVisit(record, PLACES, "cave", 5), null, "locked once");
  assert.equal(bandLevel(record.bands.cave, 5), 3, "the same place at a higher level stays 3");
  assert.equal(relationOf(3, 5), "below");
  assert.match(bandLine("A nameless cave", record.bands.cave, 5), /band 2–5 \(locked 3\); easy for this party now — say so in the fiction/);
  assert.match(bandLine("The deep", { min: 5, max: 5, word: "the old workings", locked: 5 }, 1), /band 5 — «the old workings»; deadly for this party — foreshadow it/);
});

// ---- the player's side ----

test("the projection carries the bar and the card, never a beat, a band or the plan; the card's line round-trips", () => {
  const record = emptyRecord();
  record.xp = 320;
  record.beats = [{ key: "stope", title: "SECRET beat", level: 2, questId: null, placeId: null, reachedTurn: 5 }];
  record.bands.mine = { min: 2, max: 2, word: "SECRET band", locked: 2 };
  record.offer = { level: 2, features: ["Action Surge (one use)"], choices: [{ label: "Fighting Style", options: ["Defense", "Dueling"] }], hitDie: null };
  pushAward(record, { turn: 5, xp: 20, kind: "beat", why: "The black stope" });
  const p = at(record, 1);
  const view = publicLeveling(p, record, { hitDie: 10, con: 2 });
  assert.equal(view.v, 1);
  assert.equal(view.earned, 2);
  assert.deepEqual(view.card, { level: 2, hitDie: 10, con: 2, features: ["Action Surge (one use)"], choices: [{ label: "Fighting Style", options: ["Defense", "Dueling"] }] });
  assert.doesNotMatch(JSON.stringify(view), /SECRET|beats|bands/);
  assert.equal(publicLeveling({ ...p, on: false }, record, null), null);
  const line = levelUpLine(2, [{ label: "Fighting Style", option: "Defense" }], "en");
  assert.equal(line, "⬆ Level up: 2 · Fighting Style: Defense");
  assert.deepEqual(parseLevelUpLine(line), { level: 2, picks: [{ label: "Fighting Style", option: "Defense" }] });
  assert.deepEqual(parseLevelUpLine(levelUpLine(3, [], "ru")), { level: 3, picks: [] });
  assert.equal(parseLevelUpLine("I level up my sword"), null);
  assert.ok(picksValid(view.card, [{ label: "Fighting Style", option: "Defense" }]));
  assert.ok(!picksValid(view.card, [{ label: "Fighting Style", option: "Archery" }]));
  assert.ok(!picksValid(view.card, []));
});

test("the screen: the newest saved turn's bar; the card's turn on its way is «taking»", () => {
  const T = (id, minutes, extra = {}) => ({ id, status: "committed", input: "a line", created_at: new Date(Date.UTC(2026, 11, 9, 12, minutes)).toISOString(), ...extra });
  const bar = (xp, card = null) => ({ v: 1, heroId: "h", heroName: "Ardal", level: 1, earned: card ? 2 : 1, xp, floor: 0, next: 300, cap: 12, card, recent: [] });
  const card = { level: 2, hitDie: 10, con: 2, features: [], choices: [] };
  assert.equal(levelingOf([]), null);
  const turns = [T("t1", 1, { leveling: bar(100) }), T("t2", 2, { leveling: bar(299, card) })];
  assert.equal(levelingOf(turns).turnId, "t2");
  assert.equal(levelingOf(turns).taking, false);
  assert.equal(levelingOf([...turns, T("t3", 3, { status: "running", input: "⬆ Level up: 2" })]).taking, true);
  assert.equal(levelingOf([...turns, T("t3", 3, { status: "running", input: "I wait." })]).taking, false);
  assert.equal(barRatio({ xp: 150, floor: 0, next: 300 }), 0.5);
  assert.equal(barRatio({ xp: 900, floor: 900, next: null }), 1);
});

test("the tool's schema: six actions; take is the card's", () => {
  assert.equal(LEVEL_TOOL.name, "level");
  assert.deepEqual(LEVEL_TOOL.parameters.properties.action.enum, ["award", "beat", "reach", "offer", "band", "take"]);
  assert.match(LEVEL_TOOL.description, /take/);
});

test("a beat reached through its closed quest is settled: marked, the XP lifted to its floor, so the XP after it counts", async () => {
  const { settleQuestBeats } = await import("../src/lib/leveling/progress.ts");
  const record = { ...emptyRecord(), xp: 535 };
  record.beats = [{ key: "clear", title: "The mine cleared", level: 3, questId: "q", placeId: null, reachedTurn: null }];
  assert.equal(settleQuestBeats(record, [{ id: "q", status: "active" }], 20), false);
  assert.equal(settleQuestBeats(record, [{ id: "q", status: "complete" }], 24), true);
  assert.equal(record.beats[0].reachedTurn, 24);
  assert.equal(record.xp, 900);
  assert.deepEqual(record.awards.at(-1), { turn: 24, xp: 365, kind: "beat", why: "The mine cleared" });
  assert.equal(settleQuestBeats(record, [{ id: "q", status: "complete" }], 25), false, "once");
  record.xp += 12;
  assert.equal(at(record, 3).xp, 912, "the fight after it counts");
});
