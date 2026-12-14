// FIGHT_FEEL_1: the pure parts — the contour from the stat block, the morale save and how a break goes, the budget
// against the band (the seam LEVELING_1 fills), the options, the layer lines, the tool's new words, the fight's note.
import test from "node:test";
import assert from "node:assert/strict";
import { foeBlock, scoresFromText, parseCr, xpForCr, hpRowFloor, traitsFromText, rangedFromText } from "../src/lib/fight/stat-block.ts";
import { contourOf, contourLine, rolesReport, wantFromWords } from "../src/lib/fight/contour.ts";
import { moraleResponse, rollMorale } from "../src/lib/fight/morale.ts";
import { budgetOf, checkBudget, DEADLY_FACTOR, fightBand } from "../src/lib/fight/band.ts";
import { fightOptions, FIGHT_OPTION_VALUES } from "../src/lib/fight/options.ts";
import { FIGHT_LINES_EN, FIGHT_LINES_RU } from "../src/lib/fight/layer.ts";
import { newFightState, parseFightState, serializeFightState, PRIVATE_NOTE_MAX } from "../src/lib/fight/state.ts";
import { suggestTarget } from "../src/lib/fight/targets.ts";
import { parseDmOptions, parseDmOptionsPatch } from "../src/lib/gameplay/dm-loop/options.ts";
import { dmLoopTools } from "../src/lib/gameplay/dm-loop/tools.ts";
import { parseField } from "../src/lib/live2d/battle/contracts.ts";
import { conditionWord } from "../src/lib/live2d/battle/words.ts";

const block = (scores, extra = {}) => foeBlock({ name: extra.name ?? "a foe", row: { scores, ...extra } });

test("the contour follows Ammann's pattern from the scores; INT sets the plan, WIS the sense; traits add their tactic", () => {
  const ogre = contourOf(block([19, 8, 16, 5, 7, 7], { traits: [] }));
  assert.deepEqual([ogre.kind, ogre.plan, ogre.sense, ogre.role], ["brute", "instinct", "reckless", "brute"]);
  const hobgoblin = contourOf(block([13, 12, 12, 10, 10, 9], { kind: "hobgoblin", traits: ["Martial Advantage"] }));
  assert.deepEqual([hobgoblin.kind, hobgoblin.plan, hobgoblin.disciplined], ["brute", "backup", true], "STR 13 over DEX 12: the melee line");
  assert.ok(hobgoblin.tactics.some((t) => /Martial Advantage/.test(t)));
  const wolf = contourOf(block([12, 15, 12, 3, 12, 6], { traits: ["Pack Tactics"] }));
  assert.deepEqual([wolf.kind, wolf.plan, wolf.sense, wolf.smartTargets], ["skirmisher", "instinct", "careful", false]);
  const goblin = contourOf(block([8, 14, 10, 10, 8, 8], { traits: ["Nimble Escape"], name: "a goblin" }));
  assert.deepEqual([goblin.kind, goblin.want, goblin.scavenger, goblin.smartTargets], ["sniper", "purse", true, true], "Ammann: «the greedy goblin will first rifle the body»");
  const mage = contourOf(block([9, 14, 11, 17, 12, 11], { traits: ["Spellcasting"] }));
  assert.deepEqual([mage.kind, mage.plan, mage.role], ["caster", "adapts", "controller"]);
  const zombie = contourOf(block([13, 6, 16, 3, 6, 5], { kind: "zombie", traits: ["Undead Fortitude"] }));
  assert.deepEqual([zombie.kind, zombie.never, zombie.want], ["mindless", "mindless", "kill"]);
  const cultist = contourOf(block([11, 12, 10, 10, 11, 10], { kind: "cultist" }));
  assert.equal(cultist.never, "fanatic");
  // the DM's overrules: tactic, want, breaking point
  const kept = contourOf(block([8, 14, 10, 10, 8, 8], { tactic: "holds the bridge to the last", want: "guard", breaks: "never while the chief lives" }));
  assert.deepEqual([kept.overruled, kept.want, kept.wantFrom], ["holds the bridge to the last", "guard", "dm"]);
  // the Character Model's wants name the want when the DM did not
  assert.equal(contourOf(block([10, 10, 10, 10, 10, 10]), ["wants the heir alive for the ransom"]).want, "capture");
  assert.equal(wantFromWords(["хочет забрать кошелёк и уйти"]), "purse");
});

test("a DEX foe with low CON: a bow named — 40 ft; no attack known — hit and run; melee only — the ambusher", () => {
  assert.match(contourOf(block([10, 16, 10, 11, 13, 9], { kind: "crossbowman" })).tactics[0], /^keeps 40 ft, never closer, never past 80/);
  assert.match(contourOf(block([13, 15, 10, 7, 10, 6], { kind: "ghoul" })).tactics[0], /^hit and run: strikes from hiding — from 40 ft if it has a bow/);
  assert.match(contourOf(foeBlock({ name: "a ghast", row: { scores: [16, 17, 10, 11, 10, 8] }, statblockText: "Claws. Melee Weapon Attack: +5 to hit, reach 5 ft." })).tactics[0], /^ambusher: strikes from hiding/);
  assert.equal(rangedFromText("Bite. Melee Weapon Attack"), false);
  assert.equal(rangedFromText(""), null);
});

test("the line: one for a group of identical foes, the tags, the want, the targets, the breaking point — and in Russian", () => {
  const goblin = block([8, 14, 10, 10, 8, 8], { traits: ["Nimble Escape"], kind: "goblin", name: "Goblin 1" });
  const line = contourLine(["Goblin 1", "Goblin 2", "Goblin 3"], goblin, contourOf(goblin), "en");
  assert.match(line, /^Goblin ×3 \[sniper \/ ambusher · a plan and a backup · goes when badly hurt\]: /);
  assert.match(line, /Want: wants the purse — takes it and goes\. Targets: the caster, the wounded, the light-bearer, the one who hurt it\. Breaks: .*WIS save DC 10; at 1–2 HP flees, at 3–4 withdraws and stalks, caught surrenders; after a kill with no one else in sight it loots the body instead of pursuing\.$/);
  const ru = contourLine(["Гоблин"], goblin, contourOf(goblin), "ru");
  assert.match(ru, /^Гоблин \[/);
  assert.match(ru, /Хочет: /);
  assert.doesNotMatch(ru, /keeps|Want|Targets/);
  assert.equal(contourLine(["The Foreman", "Pit Hand"], goblin, contourOf(goblin), "en").startsWith("The Foreman, Pit Hand ["), true);
});

test("roles: three or more alike are reported (never refused); two roles are not", () => {
  assert.equal(rolesReport([{ name: "a", role: "artillery", boss: false }, { name: "b", role: "artillery", boss: false }, { name: "c", role: "artillery", boss: false }], "en").identical, true);
  assert.equal(rolesReport([{ name: "a", role: "brute", boss: false }, { name: "b", role: "artillery", boss: false }, { name: "c", role: "artillery", boss: false }], "en").line, null);
  assert.equal(rolesReport([{ name: "a", role: "brute", boss: false }, { name: "b", role: "brute", boss: false }], "en").line, null, "two foes: no report");
});

test("morale: DC 10, 15 disciplined; the mindless and the fanatic never roll; a 20 holds, a 1 breaks; how a break goes", () => {
  const goblinBlock = block([8, 14, 10, 10, 8, 8], { name: "a goblin" });
  const goblin = contourOf(goblinBlock);
  const roll = (d, situation = { hp: 7, max: 7, caught: false, callAvailable: false }, b = goblinBlock, c = goblin) => rollMorale({ block: b, contour: c, event: "heavy", round: 1, d20: () => d, situation });
  assert.deepEqual([roll(11).broke, roll(10).broke, roll(20).broke, roll(1).broke], [false, true, false, true], "WIS 8: 11 − 1 = 10 holds, 10 − 1 = 9 breaks");
  const soldierBlock = block([13, 12, 12, 10, 10, 9], { kind: "soldier" });
  assert.equal(roll(14, undefined, soldierBlock, contourOf(soldierBlock)).dc, 15);
  const zombieBlock = block([13, 6, 16, 3, 6, 5], { kind: "zombie" });
  assert.equal(roll(1, undefined, zombieBlock, contourOf(zombieBlock)), null);
  // Ammann's goblins: 1–2 HP flee, 3–4 withdraw and stalk, caught — surrender
  assert.equal(moraleResponse(goblin, { hp: 2, max: 7, caught: false, callAvailable: false }), "flee");
  assert.equal(moraleResponse(goblin, { hp: 4, max: 7, caught: false, callAvailable: false }), "withdraw");
  assert.equal(moraleResponse(goblin, { hp: 4, max: 7, caught: true, callAvailable: false }), "surrender");
  assert.equal(moraleResponse(goblin, { hp: 7, max: 7, caught: false, callAvailable: false }), "hide");
  const guard = contourOf(block([13, 12, 12, 10, 11, 10], { want: "guard" }));
  assert.equal(moraleResponse(guard, { hp: 7, max: 11, caught: false, callAvailable: true }), "call");
  const brute = contourOf(block([17, 10, 15, 7, 9, 8]));
  assert.equal(moraleResponse(brute, { hp: 6, max: 30, caught: false, callAvailable: false }), "flee");
});

test("the budget: the 2024 DMG's rows, the default by kind, deadly beyond the factor, the boss never Low; the band is the seam", () => {
  const band = fightBand({ party: [{ name: "Rowan", character_sheet: { level: 3 } }, { name: "Tam", character_sheet: { level: 3 } }], settlement: false });
  assert.deepEqual([band.level, band.source, band.restDanger], [3, "party", 0], "until LEVELING_1: the party's level; the wild's chance is the place band's");
  assert.deepEqual(budgetOf(band), { low: 300, moderate: 450, high: 800 });
  assert.equal(fightBand({ party: [], settlement: true }).restDanger, 0);
  assert.equal(fightBand({ party: [], onDungeonLevel: true }).restDanger, 2);
  const road = checkBudget(band, [{ name: "a", xp: null, cr: 0.25 }, { name: "b", xp: null, cr: 0.25 }], "road");
  assert.deepEqual([road.xp, road.difficulty, road.aimed, road.deadly], [100, "low", "moderate", false]);
  assert.equal(checkBudget(band, [{ name: "boss", xp: null, cr: 0.5 }], "boss").bossTooLow, true);
  const troll = checkBudget(band, [{ name: "troll", xp: null, cr: 5 }], "set-piece");
  assert.deepEqual([troll.xp, troll.difficulty, troll.deadly, DEADLY_FACTOR], [1800, "above high", true, 1.5]);
  assert.equal(checkBudget(band, [{ name: "x", xp: null, cr: null }], "road").counted, 0, "unknown CR: not measured, never refused");
  assert.match(checkBudget(band, [{ name: "a", xp: null, cr: 1 }], "road", "ru").line, /^бюджет: 200 XP против 2 персонажей/);
  assert.deepEqual([xpForCr(0.25), xpForCr(2), hpRowFloor(2), parseCr("1/8"), parseCr("ПО 3")], [50, 450, 86, 0.125, null]);
});

test("the stat block's homes: the hp row first, the sheet's attributes, the stats, the private text", () => {
  assert.deepEqual(scoresFromText("STR 15 (+2) DEX 12 (+1) CON 14 (+2) INT 8 (−1) WIS 10 (+0) CHA 9 (−1)"), { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 9 });
  assert.deepEqual(scoresFromText("СИЛ 15 ЛОВ 12 ТЕЛ 14 ИНТ 8 МДР 10 ХАР 9"), { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 9 });
  const fromText = foeBlock({ name: "a bandit captain", statblockText: "Bandit Captain, CR 2 (450 XP). STR 15 DEX 16 CON 14 INT 14 WIS 11 CHA 14. Multiattack. Parry. Light crossbow." });
  assert.deepEqual([fromText.cr, fromText.xp, fromText.ranged, fromText.traits.includes("Parry")], [2, 450, true, true]);
  assert.deepEqual(traitsFromText("Pack Tactics. The wolf has advantage…"), ["Pack Tactics"]);
});

test("targets: the smart pick the caster, the wounded, the light; the simple the nearest; the hungry finish the fallen", () => {
  const field = parseField({ grid: { cols: 12, rows: 8 } });
  const at = (x, y) => ({ x, y, z: 0, position: null });
  const party = [
    { id: "h", name: "Rowan", placement: at(2, 2), hp: 20, max: 24, down: false, caster: false, light: false },
    { id: "w", name: "Ilsa", placement: at(6, 2), hp: 8, max: 18, down: false, caster: true, light: false },
    { id: "t", name: "Tam", placement: at(3, 3), hp: 0, max: 20, down: true, caster: false, light: true },
  ];
  const smart = contourOf(block([10, 14, 10, 12, 12, 10]));
  assert.equal(suggestTarget({ foe: { placement: at(3, 2) }, contour: smart, party, field, hitBy: null }).name, "Ilsa");
  const simple = contourOf(block([15, 10, 14, 5, 8, 6]));
  assert.equal(suggestTarget({ foe: { placement: at(3, 2) }, contour: simple, party, field, hitBy: null }).name, "Rowan");
  const ghoul = contourOf(block([13, 15, 10, 7, 10, 6], { want: "feed" }));
  assert.deepEqual(Object.values(suggestTarget({ foe: { placement: at(4, 4) }, contour: ghoul, party, field, hitBy: null })).slice(0, 3), ["t", "Tam", "finish"]);
});

test("the options: Saves and the killing-blow ask by default; the settings save accepts the fight switches, nothing else", () => {
  assert.deepEqual(fightOptions({}), { mode: "saves", killingBlow: true, partyInstantDeath: false });
  assert.deepEqual(fightOptions({ fightMode: "heroic", killingBlow: false }), { mode: "heroic", killingBlow: false, partyInstantDeath: false });
  assert.deepEqual(parseDmOptionsPatch({ fightMode: "heroic", killingBlow: false }), { fightMode: "heroic", killingBlow: false });
  assert.throws(() => parseDmOptionsPatch({ fightMode: "brutal" }), /options\.fightMode is not allowed/);
  assert.equal(parseDmOptions({}).fightMode, undefined, "absent until the owner sets it");
  assert.deepEqual(FIGHT_OPTION_VALUES.fightMode, ["saves", "heroic"]);
  assert.equal(conditionWord("broken", "ru"), "дрогнул");
});

test("the layer lines and the tool's new words: short, both languages, the overrule named", () => {
  const words = (text) => text.split(/\s+/u).length;
  assert.ok(words(FIGHT_LINES_EN) <= 75, `${words(FIGHT_LINES_EN)} words`);
  assert.ok(words(FIGHT_LINES_RU) <= 75, `${words(FIGHT_LINES_RU)} words`);
  for (const line of [FIGHT_LINES_EN]) {
    assert.match(line, /play to win what they want/);
    assert.match(line, /To overrule a line, say so in combat plan/);
    assert.match(line, /A death is a scene: end the turn there/);
    assert.match(line, /Never plan the party's way out/);
  }
  const combat = dmLoopTools.find((tool) => tool.name === "combat");
  assert.ok(combat.parameters.properties.action.enum.includes("telegraph") && combat.parameters.properties.action.enum.includes("plan"));
  for (const key of ["fightKind", "objective", "plan", "clocks", "reinforcements", "deliberate", "rolesKept", "step", "stepStatus", "villainAction", "objectiveStatus", "call", "moraleRefs", "tactic", "breaks"])
    assert.ok(combat.parameters.properties[key], key);
  for (const key of ["scores", "traits", "cr", "villainActions", "tactic", "want", "breaks"]) assert.ok(combat.parameters.properties.hp.items.properties[key], `hp.${key}`);
  assert.match(combat.description, / Fight\. start: fightKind/);
});

test("the fight's note: round-trips, and stays under the private note's size", () => {
  const state = newFightState({ encounterId: "e", op: "o", round: 1, kind: "road" });
  state.plan = [{ text: "x".repeat(200), status: "open", reason: null }];
  for (let i = 0; i < 20; i++) state.foes.push({ id: `f${i}`, name: `Foe ${i}`, block: block([10, 10, 10, 10, 10, 10], { traits: ["Pack Tactics", "Nimble Escape"], tactic: "t".repeat(200) }), modelWords: ["w".repeat(120)],
    hitBy: null, took: 0, down: false, broken: null, telegraph: null, morale: [], vaAnnounced: [], vaUsed: [], looted: [] });
  const text = serializeFightState(state);
  assert.ok(text.length <= PRIVATE_NOTE_MAX, `${text.length}`);
  const back = parseFightState(text);
  assert.equal(back.encounterId, "e");
  assert.equal(back.foes.length, 20, "slimmed, not dropped");
  state.foes.forEach((foe, i) => { foe.down = i % 2 === 0; foe.block.villainActions = ["a".repeat(200), "b".repeat(200), "c".repeat(200)]; foe.name = "N".repeat(80); foe.block.tactic = "t".repeat(240); foe.block.breaks = "b".repeat(200); foe.looted = ["l".repeat(80)]; });
  const tight = serializeFightState(state);
  assert.ok(tight.length <= PRIVATE_NOTE_MAX && parseFightState(tight) !== null, "always valid JSON within the bound");
  assert.equal(parseFightState("not json"), null);
});
