// MERGE_PLAY_2 surface worker (amendments 5, 7, 9; contract 4): the play surface's pure parts — the layout slider's
// positions and the per-campaign preferences, the big-reply rule, the cards read from a turn's public record (roll,
// the DM's line, damage, record changes), the dice drawn per size, the turn toast's condition, the names the narration
// pulses and the speech lines by the figures. Synthetic records only; no browser, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LAYOUT_SPLIT, SURFACE_LAYOUTS, layoutColumns, parseLayout, parseWorldStylePrefs, DEFAULT_GRADE_STRENGTH, DEFAULT_BIG_REPLY_WORDS } from "../src/lib/ui/world-style-prefs.ts";
import { isBigReply, turnSignals, wordCount, pulseKeysOf, speechLinesOf, shortLine, placeOnPicture, turnToastOf, topTurnId, historyTurns } from "../src/components/play-surface/ribbon-model.ts";
import { turnCards, rollCardOf, damageCardOf, damageInLine, lineAfter, bonusLine, sumLine, changeToneOf, verdictOf } from "../src/components/play-surface/turn-cards.ts";
import { DIE_SIDES, dieGlyph, parseDiceFormula, pointsAttr } from "../src/components/play-surface/dice-glyphs.ts";

// ---- the layout slider and the preferences (contract 4) ----

test("the layout slider: 2D 70/30, hybrid 50/50, classic 0/100; remembered per campaign, the old «Text only» as classic", () => {
  // VIEWS_1 Part 5 added the fourth position, «Story» (the three others stay as they were)
  assert.deepEqual(SURFACE_LAYOUTS, ["2d", "hybrid", "classic", "story"]);
  assert.deepEqual(LAYOUT_SPLIT["2d"], { picture: 70, ribbon: 30 });
  assert.deepEqual(LAYOUT_SPLIT.hybrid, { picture: 50, ribbon: 50 });
  assert.deepEqual(LAYOUT_SPLIT.classic, { picture: 0, ribbon: 100 });
  for (const layout of SURFACE_LAYOUTS) assert.equal(LAYOUT_SPLIT[layout].picture + LAYOUT_SPLIT[layout].ribbon, 100);
  assert.equal(layoutColumns("2d"), "minmax(0, 70fr) minmax(320px, 30fr)");
  assert.equal(layoutColumns("hybrid"), "minmax(0, 50fr) minmax(320px, 50fr)");
  assert.equal(layoutColumns("classic"), "minmax(0, 1fr)");
  assert.equal(parseLayout(null), "2d", "the default is the 2D position (the walk-through runs in it)");
  assert.equal(parseLayout("hybrid"), "hybrid");
  assert.equal(parseLayout("bogus"), "2d");
  assert.equal(parseLayout(null, "1"), "classic", "the device's old «Text only» switch reads as classic");
  assert.equal(parseLayout("2d", "1"), "2d", "a campaign's own position wins over the old switch");
});

test("world-style preferences: grade strength 0–1 (default 0.6), show-all off, N = 180; malformed input falls back", () => {
  assert.deepEqual(parseWorldStylePrefs(null), { gradeStrength: DEFAULT_GRADE_STRENGTH, showAllHotspots: false, bigReplyWords: DEFAULT_BIG_REPLY_WORDS });
  assert.equal(DEFAULT_GRADE_STRENGTH, 0.6);
  assert.equal(DEFAULT_BIG_REPLY_WORDS, 180);
  assert.deepEqual(parseWorldStylePrefs(JSON.stringify({ gradeStrength: 0.25, showAllHotspots: true, bigReplyWords: 90 })), { gradeStrength: 0.25, showAllHotspots: true, bigReplyWords: 90 });
  assert.equal(parseWorldStylePrefs(JSON.stringify({ gradeStrength: 7 })).gradeStrength, 1, "clamped to 1");
  assert.equal(parseWorldStylePrefs(JSON.stringify({ gradeStrength: -1 })).gradeStrength, 0, "clamped to 0");
  assert.equal(parseWorldStylePrefs(JSON.stringify({ gradeStrength: "high" })).gradeStrength, 0.6);
  assert.equal(parseWorldStylePrefs("{not json").showAllHotspots, false);
  assert.equal(parseWorldStylePrefs(JSON.stringify({ showAllHotspots: "yes" })).showAllHotspots, false, "only a real true turns it on");
  assert.equal(parseWorldStylePrefs(JSON.stringify({ bigReplyWords: 0 })).bigReplyWords, 0, "0 switches the big reply off");
});

// ---- the big reply ----

test("a big reply: a scene change, a fight's start, or more than N words; N = 0 switches it off", () => {
  assert.equal(wordCount("The hostess wipes the bar — twice, slowly."), 7);
  assert.equal(wordCount("Хозяйка вытирает стойку."), 3);
  const long = Array.from({ length: 181 }, () => "word").join(" ");
  assert.equal(isBigReply({ words: wordCount(long), threshold: 180 }), true);
  assert.equal(isBigReply({ words: 180, threshold: 180 }), false, "exactly N stays picture-first");
  assert.equal(isBigReply({ words: 12, threshold: 180, sceneChanged: true }), true);
  assert.equal(isBigReply({ words: 12, threshold: 180, fightStarted: true }), true);
  assert.equal(isBigReply({ words: 999, threshold: 0, sceneChanged: true }), false, "N = 0: the ribbon alone stands");
  assert.deepEqual(turnSignals([{ tool: "move_party", summary: "" }]), { sceneChanged: true, fightStarted: false });
  assert.deepEqual(turnSignals([{ tool: "combat", action: "start" }]), { sceneChanged: false, fightStarted: true });
  assert.deepEqual(turnSignals([{ name: "combat", action: "attack" }, { name: "item" }]), { sceneChanged: false, fightStarted: false }, "the live stream's rows (name) read the same");
  assert.deepEqual(turnSignals(null), { sceneChanged: false, fightStarted: false });
});

// ---- the cards from a turn's record ----

const HERO = "hero-bren";
const check = (over) => ({ id: "c1", kind: "attack", actorId: HERO, actorName: "Bren Hollow", dice: [2], kept: 2, modifier: 8, total: 10, success: false, dc: 13,
  advantage: "normal", interactive: false, canReroll: false, rollNumber: 1, reason: "Melee attack",
  addends: [{ source: "Strength", value: 5, kind: "sheet" }, { source: "Proficiency", value: 3, kind: "sheet" }], ...over });
const turn = (over) => ({ id: "t1", status: "committed", narration: "", checks: [], changes: [], ...over });

test("the roll card is the record drawn: portrait initials, the check's name, the bonuses, the target, the die, the sum, the verdict", () => {
  const card = rollCardOf(check({}), HERO);
  assert.equal(card.kind, "roll");
  assert.equal(card.initials, "BH");
  assert.equal(card.title, "Melee attack");
  assert.equal(bonusLine(card.bonuses), "+5 Strength · +3 Proficiency");
  assert.deepEqual(card.target, { label: "AC", value: 13 });
  assert.deepEqual(card.die, { sides: 20, value: 2, other: null });
  assert.equal(card.sumLine, "2 + 8 = 10");
  assert.equal(card.verdict, "miss");
  assert.equal(card.hero, true);
  const skill = rollCardOf(check({ kind: "skill", reason: "Stealth", success: true, dc: null, kept: 15, modifier: -1, total: 14, addends: [{ source: "Dexterity", value: -1, kind: "sheet" }] }), HERO);
  assert.equal(skill.target, null, "a hidden DC shows no corner");
  assert.equal(skill.sumLine, "15 − 1 = 14");
  assert.equal(skill.verdict, "success");
  assert.equal(bonusLine(skill.bonuses), "−1 Dexterity");
  assert.deepEqual(rollCardOf(check({ kind: "save", success: false, natural: null, dc: 12 }), HERO).target, { label: "DC", value: 12 });
  assert.equal(verdictOf({ kind: "attack", success: true, natural: "crit" }), "critical");
  assert.equal(verdictOf({ kind: "skill", success: false, natural: "fumble" }), "failure", "a natural 1 keeps its word; its colour is its own");
  const advantage = rollCardOf(check({ dice: [7, 16], kept: 16, total: 24, advantage: "advantage", success: true }), HERO);
  assert.deepEqual(advantage.die, { sides: 20, value: 16, other: 7 });
  assert.equal(sumLine([7], 0, 7), "7 = 7");
});

test("a hit's damage is its own card after the DM's line, read from the record (never rolled again)", () => {
  const narration = "Bren steps in under the guard. The blade bites deep into the wolf's shoulder and it yelps. Then silence.";
  const at = narration.indexOf("The blade");
  const cards = turnCards(turn({
    narration,
    checks: [check({ dice: [17], kept: 17, total: 25, success: true, bundledDamage: true })],
    changes: [{ tool: "roll", ok: true, summary: "Melee attack: 25 — success · damage 9", at }],
  }), { heroId: HERO });
  assert.deepEqual(cards.map((row) => row.kind), ["roll", "line", "damage"]);
  assert.equal(cards[1].text, "The blade bites deep into the wolf's shoulder and it yelps.");
  assert.equal(cards[2].total, 9);
  assert.deepEqual(cards[2].faces, [], "the record names only the total today: no faces invented");
  assert.equal(cards[2].sumLine, null);
  // A miss has no damage card.
  const miss = turnCards(turn({ checks: [check({})], changes: [{ tool: "roll", ok: true, summary: "Melee attack: 10 — failure" }] }), { heroId: HERO });
  assert.deepEqual(miss.map((row) => row.kind), ["roll"]);
  // A fight's attack line (combat attack) names the damage too.
  const fight = turnCards(turn({ checks: [check({ reason: "Attack: Wolf", dice: [20], kept: 20, total: 28, success: true, natural: "crit" })],
    changes: [{ tool: "combat", ok: true, summary: "Bren Hollow → Wolf: 28 vs AC 13 · hit, crit!, 14 damage" }] }), { heroId: HERO });
  assert.deepEqual(fight.map((row) => row.kind), ["roll", "damage"]);
  assert.equal(fight[0].verdict, "critical");
  assert.deepEqual([fight[1].total, fight[1].critical], [14, true]);
  assert.deepEqual(damageInLine("Атака посохом: 17 — получилось · урон 9 (крит, кости вдвойне)"), { total: 9, critical: true });
  assert.deepEqual(damageInLine("Bren → Wolf: 17 vs AC 13 · hit, 7 slashing damage"), { total: 7, critical: false });
  assert.equal(damageInLine("Melee attack: 10 — failure"), null);
});

test("the damage card draws the record's dice when it carries them: a row of faces in their own shape", () => {
  const twoD6 = damageCardOf(check({ success: true, damage: { formula: "2d6+3", dice: [4, 2], modifier: 3, total: 9 } }), null);
  assert.deepEqual(twoD6.faces, [{ sides: 6, value: 4 }, { sides: 6, value: 2 }]);
  assert.equal(twoD6.sumLine, "4 + 2 + 3 = 9");
  const oneD8 = damageCardOf(check({ success: true, damage: { formula: "1к8+3", total: 9 } }), null);
  assert.deepEqual(oneD8.faces, [{ sides: 8, value: 6 }], "one die and its modifier: the face is the total less the modifier");
  assert.equal(oneD8.sumLine, "6 + 3 = 9");
  const crit = damageCardOf(check({ success: true, damage: { formula: "1d8+3", total: 15, critical: true } }), null);
  assert.deepEqual(crit.faces, [{ sides: 8, value: null }, { sides: 8, value: null }], "a crit's doubled dice, their split unknown");
  assert.equal(damageCardOf(check({ success: true }), "Melee attack: 25 — success"), null, "no damage on record, no card");
});

test("record changes become cards: gained, lost, hurt, healed; anything else stays words; a waiting die is not revealed", () => {
  assert.equal(changeToneOf({ tool: "item", summary: "Получено: Верёвка ×2" }), "gained");
  assert.equal(changeToneOf({ tool: "item", summary: "Lost: Lantern — dropped in the river" }), "lost");
  assert.equal(changeToneOf({ tool: "money", summary: "+12 sp ← Marta" }), "gained");
  assert.equal(changeToneOf({ tool: "money", summary: "−3 gp → Marta" }), "lost");
  assert.equal(changeToneOf({ tool: "resource", summary: "HP: 12 → 5 of 14 (the wolf's bite)" }), "hurt");
  assert.equal(changeToneOf({ tool: "resource", summary: "Хиты: 5 → 9 из 14" }), "healed");
  assert.equal(changeToneOf({ tool: "combat", summary: "Wolf: −9 (3/12)" }), "hurt");
  assert.equal(changeToneOf({ tool: "quest", summary: "Quest: The Ferryman's debt" }), null);
  assert.equal(changeToneOf({ tool: "item", summary: "Equipped: Shield (off hand)" }), null);
  const cards = turnCards(turn({ changes: [{ tool: "item", ok: true, summary: "Gained: Rope" }, { tool: "quest", ok: true, summary: "Quest: X" }, { tool: "item", ok: true, summary: "Lost: Torch", voided: true }] }), { heroId: HERO });
  // MERGE_PLAY_2B amendment 12 supersedes «anything else stays words»: every record change is a card in the changes card
  // (a journal line too, toned «changed»); the voided line is still gone.
  assert.deepEqual(cards.map((row) => [row.kind, row.tone, row.text]), [["change", "gained", "Gained: Rope"], ["change", "changed", "Quest: X"]]);
  const waiting = turnCards(turn({ status: "awaiting_confirmation", checks: [check({ interactive: true })] }), { heroId: HERO });
  assert.deepEqual(waiting, [], "the player's own die is theirs to reveal in the ribbon");
  const withdrawn = turnCards(turn({ checks: [check({ withdrawn: { by: "owner", reason: null } })] }), { heroId: HERO });
  assert.deepEqual(withdrawn, []);
  assert.equal(lineAfter("A. B c d.", 99), null);
  assert.equal(lineAfter("He swings. The axe misses by a hair! Then", 11), "The axe misses by a hair!");
});

// ---- the dice per size ----

test("each die is drawn in its own shape: d4 triangle, d6 square, d8 and d10 four-pointed but different, d12 decagon, d20 hexagon", () => {
  const vertices = Object.fromEntries(DIE_SIDES.map((sides) => [sides, dieGlyph(sides).outline.length]));
  assert.deepEqual(vertices, { 4: 3, 6: 4, 8: 4, 10: 4, 12: 10, 20: 6 });
  const shapes = DIE_SIDES.map((sides) => `${pointsAttr(dieGlyph(sides).outline)}|${dieGlyph(sides).facets.map(pointsAttr).join("/")}`);
  assert.equal(new Set(shapes).size, DIE_SIDES.length, "no two sizes share a drawing");
  for (const sides of DIE_SIDES) {
    const glyph = dieGlyph(sides);
    assert.equal(glyph.sides, sides);
    for (const [x, y] of [...glyph.outline, ...glyph.facets.flat()]) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, `d${sides} stays in its box`);
    assert.ok(glyph.label.size >= 13, "the number is never under 13 px of its box");
  }
  assert.equal(dieGlyph(100).sides, 10, "a d100 is drawn as a d10");
  assert.equal(dieGlyph(7), null);
  assert.equal(dieGlyph(null), null);
  assert.deepEqual(parseDiceFormula("2d6+3"), { count: 2, sides: 6, modifier: 3 });
  assert.deepEqual(parseDiceFormula("1к8 − 1"), { count: 1, sides: 8, modifier: -1 });
  assert.deepEqual(parseDiceFormula("d20"), { count: 1, sides: 20, modifier: 0 });
  assert.equal(parseDiceFormula("a sword"), null);
});

// ---- the turn toast ----

test("the turn toast: when the initiative reaches a character the player controls, once per turn", () => {
  const base = { encounterId: "enc1", round: 2, controlledIds: [HERO] };
  assert.deepEqual(turnToastOf({ ...base, active: { participantId: "p1", entityId: HERO, name: "Bren Hollow" } }), { key: "enc1:2:p1", name: "Bren" });
  assert.equal(turnToastOf({ ...base, active: { participantId: "p2", entityId: "wolf", name: "Wolf" } }), null, "a foe's turn: no toast");
  assert.equal(turnToastOf({ ...base, active: { participantId: "p3", entityId: null, name: "Bandit" } }), null);
  assert.equal(turnToastOf({ ...base, active: null }), null);
  assert.equal(turnToastOf({ ...base, encounterId: null, active: { participantId: "p1", entityId: HERO, name: "Bren" } }), null, "no fight, no toast");
  assert.notEqual(turnToastOf({ ...base, active: { participantId: "p1", entityId: HERO, name: "Bren" } }).key,
    turnToastOf({ ...base, round: 3, active: { participantId: "p1", entityId: HERO, name: "Bren" } }).key, "the next round is a new toast");
});

// ---- names, lines, places ----

test("the narration's named things pulse once; the people's lines go by their figures", () => {
  const hotspots = [{ key: "h-hostess", label: "Marta" }, { key: "h-barrel", label: "the broken barrel" }, { key: "h-well", label: "the old well" }, { key: "h-door", label: "the cellar door" }];
  assert.deepEqual(pulseKeysOf("Marta glances at the barrels by the door.", hotspots), ["h-hostess", "h-barrel", "h-door"]);
  assert.deepEqual(pulseKeysOf("Марте не до тебя.", [{ key: "m", label: "Марта" }]), ["m"], "a declined Russian name still matches");
  assert.deepEqual(pulseKeysOf("The theatre is closed.", [{ key: "t", label: "the" }]), [], "an article alone names nothing");
  const people = [
    { key: "marta", name: "Marta", side: "other", x: 0.3, y: 0.6 },
    { key: "bren", name: "Bren", side: "party", x: 0.5, y: 0.7 },
    { key: "ghost", name: "Oskar", side: "other", x: null, y: null },
  ];
  const narration = "Marta wipes the bar and looks you over. “Two coins for the room, and not a copper less, traveller from the south road,” she says.\n“Fine,” Bren says.\nOskar mutters, “Not tonight.”";
  const lines = speechLinesOf(narration, people);
  assert.deepEqual(lines.map((row) => row.key), ["marta"], "the party's own and an off-picture person's lines get no speech line");
  assert.equal(lines[0].full, "Two coins for the room, and not a copper less, traveller from the south road");
  assert.ok(lines[0].short.length <= 64 && lines[0].short.endsWith("…"));
  assert.deepEqual([lines[0].x, lines[0].y], [0.3, 0.6]);
  const ru = speechLinesOf("Марта вытерла стойку.\n— Чего тебе? — спросила она.", [{ key: "marta", name: "Марта", side: "other", x: 0.2, y: 0.5 }]);
  assert.equal(ru[0]?.full, "Чего тебе?", "a reply on its own line belongs to the person the paragraph before names");
  assert.equal(shortLine("short words"), "short words");
  assert.deepEqual(placeOnPicture({ x: 0.5, y: 0.5 }, { width: 1600, height: 900 }, 16 / 9), { left: 800, top: 450 });
  assert.deepEqual(placeOnPicture({ x: 0, y: 0 }, { width: 1000, height: 900 }, 16 / 9), { left: 0, top: 169 }, "letterboxed: the picture's top edge sits lower");
});

test("the ribbon: the turn in flight on top, the saved story turns newest first under it", () => {
  const turns = [
    { id: "a", status: "committed", mode: "game" }, { id: "b", status: "committed", mode: "ooc" },
    { id: "c", status: "committed", mode: "companion" }, { id: "d", status: "generating", mode: "game" },
  ];
  assert.equal(topTurnId(turns, null), "d");
  assert.deepEqual(historyTurns(turns, "d").map((row) => row.id), ["c", "a"], "out-of-game turns stay out of the story");
  assert.equal(topTurnId(turns.slice(0, 3), null), "c");
  assert.equal(topTurnId(turns.slice(0, 3), "just-sent"), "just-sent", "a turn just sent tops the ribbon before its record arrives");
  assert.deepEqual(historyTurns(turns.slice(0, 3), "just-sent").map((row) => row.id), ["c", "a"]);
});

// ---- the surface keeps its checks' hooks ----

test("the surface keeps TWO_HANDS_1's test ids and adds the layout, the ribbon, the cards and the toast", () => {
  const source = ["play-surface.tsx", "ribbon.tsx", "surface-cards.tsx"].map((file) => readFileSync(new URL(`../src/components/play-surface/${file}`, import.meta.url), "utf8")).join("\n");
  for (const hook of ['data-testid="play-surface"', '"surface-toggle"', 'data-testid="action-row"', "data-verb=", "data-exit=", "data-view-tab=", "drawer-${drawer}", "data-walk=", "data-walk-share=", "data-walk-to=",
    "data-layout=", 'data-testid="ribbon"', 'data-testid="turn-cards"', 'data-testid="turn-toast"', 'data-testid="layout-slider"', 'data-testid="page-flip"', 'data-testid="ribbon-clock"'])
    assert.ok(source.includes(hook), `${hook} is on the surface`);
});
