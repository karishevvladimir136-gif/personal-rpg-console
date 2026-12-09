// MERGE_PLAY_2B Part 2 (EFFECTS_1 amendment 2, on the grid): the rulers, the hover «(x, y) · name», the move line with
// its compass, a cell by its address in the box, the grid always on (the # switch only its weight), the dotted range
// radius, «fit», the region's hover, and the initiative card from the rules' record.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { compassOf, moveLine, cellAddressOf, addressIntent, cellSteps } from "../src/lib/live2d/engine/cell-address.ts";
import { acceptIntent } from "../src/lib/live2d/engine/bridge.ts";
import { initiativeEntries, initiativeModifierOf, initiativeShowKey, signedModifier } from "../src/components/play-surface/initiative-cards.ts";
import { FRAGMENT } from "../src/lib/live2d-gl/battle-shader.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const asTs = (base) => [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")].find((file) => existsSync(file)) ?? null;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) { const file = asTs(path.join(SRC, specifier.slice(2))); if (file) return next(pathToFileURL(file).href, context); }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
      const file = asTs(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
      if (file) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");

test("the move line says how far and which way: «Bren moves 4 cells north-east to (7, 3)»", () => {
  assert.equal(moveLine("Bren", { x: 3, y: 7 }, { x: 7, y: 3 }, "en"), "Bren moves 4 cells north-east to (7, 3)");
  assert.equal(moveLine("Bren", { x: 3, y: 3 }, { x: 4, y: 3 }, "en"), "Bren moves 1 cell east to (4, 3)");
  assert.equal(moveLine("Брен", { x: 3, y: 7 }, { x: 7, y: 3 }, "ru"), "Брен проходит 4 клетки на северо-восток до (7, 3)");
  assert.equal(moveLine("Брен", { x: 0, y: 0 }, { x: 0, y: 5 }, "ru"), "Брен проходит 5 клеток на юг до (0, 5)");
  assert.equal(moveLine("Брен", { x: 0, y: 0 }, { x: 1, y: 0 }, "ru"), "Брен проходит 1 клетку на восток до (1, 0)");
  // y grows down the map: a step up is north; a diagonal step is one cell, as the combat tool counts
  assert.deepEqual([[0, -1], [1, 0], [0, 1], [-1, 0], [-1, -1], [1, 1], [3, -1], [2, -1]].map(([dx, dy]) => compassOf(dx, dy, "en")),
    ["north", "east", "south", "west", "north-west", "south-east", "east", "north-east"], "eight ways, each 45° wide");
  assert.equal(compassOf(0, 0, "en"), null);
  assert.equal(cellSteps({ x: 1, y: 1 }, { x: 4, y: 3 }), 3);
  // the combat tool writes it as the party's move line in the ribbon
  assert.match(read("src/lib/gameplay/dm-loop/execute.ts"), /const player = moveLine\(entity\.name, from, \{ x: x!, y: y! \}, l === "ru" \? "ru" : "en"\);/);
});

test("a cell by its address: «go to (7, 3)» typed in the box is the legal move to that cell, in the state's own words", () => {
  for (const text of ["go to (7, 3)", "Go to (7,3).", "move to 7, 3", "(7, 3)", "7,3", "I move to cell (7, 3)", "иду в (7, 3)", "в клетку 7; 3", "к (7, 3)"])
    assert.deepEqual(cellAddressOf(text), { x: 7, y: 3 }, text);
  for (const text of ["attack the goblin at (7, 3)", "go to the well", "I go to (7, 3) and draw my sword", "(7, 3, 4)"]) assert.equal(cellAddressOf(text), null, text);
  const state = { kind: "battle-map", key: "k1", reach: [{ x: 7, y: 3, feet: 20, intent: "I move to cell (7, 3), 20 ft." }, { x: 2, y: 2, feet: 5, intent: "I approach the cart, 5 ft." }] };
  assert.equal(acceptIntent(state, { key: "k1", text: "go to (7, 3)" }), "I move to cell (7, 3), 20 ft.");
  assert.equal(acceptIntent(state, { key: "k1", text: "go to (2, 2)" }), "I approach the cart, 5 ft.", "a feature's cell keeps its own words");
  assert.equal(acceptIntent(state, { key: "k1", text: "go to (9, 9)" }), null, "a cell the hero cannot reach is not a legal intent");
  assert.equal(acceptIntent(state, { key: "old", text: "go to (7, 3)" }), null, "only the state on screen");
  assert.equal(acceptIntent(state, { key: "k1", text: "I move to cell (7, 3), 20 ft." }), "I move to cell (7, 3), 20 ft.", "the state's own words, as before");
  assert.equal(addressIntent([], "go to (7, 3)"), null);
  // the surface and the preview mark the cell the box names
  assert.match(read("src/components/play-surface/play-surface.tsx"), /addressIntent\(battle\.reach, draftText\)\?\.cell/);
  assert.match(read("src/components/live2d/engine/gl-battle-map.tsx"), /data-marked=\{markedKey\}/);
});

test("the grid stays, always, in battle (quiet lines; # only their weight); the range radius dotted while aiming; «fit»", () => {
  const main = FRAGMENT.slice(FRAGMENT.indexOf("void main()"));
  assert.match(main, /if \(fine\.x < line \* \(uGridAll == 1 \? 1\.6 : 1\.0\) \|\| fine\.y < line \* \(uGridAll == 1 \? 1\.6 : 1\.0\)\) c \*= uGridAll == 1 \? 0\.7 : 0\.88;/);
  assert.doesNotMatch(main, /if \(uGridAll == 1 && \(fine\.x < line/, "MERGE_PLAY_2 step 2's «grid only round the legal moves» is gone");
  assert.match(main, /float n = max\(12\.0, floor\(uAim\.z \* 6\.2832 \* 3\.0\)\);/, "about three dots a cell along the circle");
  assert.match(main, /if \(dd < line \* 2\.2\) c = mix\(c, BRONZE \* 1\.25, 0\.9\);/);
  const screen = read("src/components/live2d/engine/gl-battle-screen.tsx");
  assert.match(screen, /if \(!hero \|\| active === "move"\) return null;/, "the ring stands for the whole of attack or cast mode");
  // the zoom: wheel about the cursor, drag to pan, the buttons; «fit» always in its place
  const zoom = read("src/components/live2d/engine/zoom-controls.tsx");
  assert.match(zoom, /data-testid="zoom-fit"[^>]*disabled=\{zoom <= 1\.001\} onClick=\{panZoom\.reset\}/);
  assert.match(read("src/components/live2d/engine/use-pan-zoom.ts"), /apply\(zoomAbout\(viewRef\.current, viewRef\.current\.zoom \* Math\.exp\(-event\.deltaY \* 0\.0015\), at\)\)/);
});

test("rulers in the map's margin, every cell, the canvas inside the margin (never over the painting); the hover «(x, y) · name»", () => {
  const map = read("src/components/live2d/engine/gl-battle-map.tsx");
  assert.match(map, /export const RULER_PX = 18;/);
  assert.match(map, /const ruler = bare \? 0 : RULER_PX;/, "the corner card has none");
  assert.match(map, /<div ref=\{field\} className=\{s\.field\} style=\{\{ left: ruler, top: ruler \}\}>\s*<canvas/, "the canvas starts after the margin");
  assert.match(map, /Array\.from\(\{ length: cols \}, \(_, x\) =>/, "a number for every column");
  assert.match(map, /Array\.from\(\{ length: rows \}, \(_, y\) =>/, "and every row");
  assert.match(map, /layout\.ox \/ layout\.dpr \+ ruler, layout\.oy \/ layout\.dpr \+ ruler/, "the checks' grid box still measures from the map's corner");
  const screen = read("src/components/live2d/engine/gl-battle-screen.tsx");
  assert.match(screen, /data-testid="hover-cell" data-cell=\{`\$\{hover\.x\},\$\{hover\.y\}`\}>\(\{hover\.x\}, \{hover\.y\}\)\{hover\.name && <> · <span data-testid="hover-name">\{hover\.name\}<\/span><\/>\}/);
  // the region and the town: the mark's name only
  assert.match(read("src/components/live2d/engine/gl-region.tsx"), /data-testid="map-hover" data-mark=\{tip\.locationId\}/);
});

test("the initiative card: one per combatant in order, d20 and modifier and «= total» from the record, never a number it lacks", () => {
  const fighters = [
    { participantId: "p2", entityId: "e2", name: "Wolf", side: "foe", initiative: 15, turnOrder: 2 },
    { participantId: "p1", entityId: "e1", name: "Bren Hollow", side: "party", initiative: 18, turnOrder: 1 },
    { participantId: "p3", entityId: null, name: "Bandit", side: "foe", initiative: 9, turnOrder: 3 },
    { participantId: "p4", entityId: "e4", name: "Rhylla", side: "party", initiative: null, turnOrder: 4 },
  ];
  const sheets = { e1: { attributes: { Dexterity: 14 } }, e2: { attributes: { dex: 12 } }, e4: { attributes: { dexterity: 18 } } };
  const rows = initiativeEntries({ fighters, heroId: "e1", modifierOf: (id) => initiativeModifierOf(sheets[id]), portraitOf: (id) => (id === "e1" ? "/p/bren.png" : null),
    checks: [{ actorId: "e2", reason: "Initiative", kept: 13, modifier: 2, total: 15 }] });
  assert.deepEqual(rows.map((row) => [row.order, row.name, row.side, row.die, row.modifier, row.total]), [
    [1, "Bren Hollow", "party", 16, 2, 18],   // the sheet's Dexterity 14: +2, so the die was 16
    [2, "Wolf", "foe", 13, 2, 15],            // the recorded initiative roll wins over the sheet (+1)
    [3, "Bandit", "foe", null, null, 9],      // no sheet, no roll: the total only
    [4, "Rhylla", "party", null, 4, null],    // no total on record: no number invented
  ]);
  assert.equal(rows[0].hero, true);
  assert.equal(rows[0].portrait, "/p/bren.png");
  assert.equal(rows[1].initials, "WO");
  assert.equal(initiativeModifierOf({ initiative: 5, attributes: { dexterity: 8 } }), 5, "an explicit initiative bonus wins");
  assert.equal(initiativeModifierOf({ attributes: { "Ловкость": 9 } }), -1);
  assert.equal(initiativeModifierOf({ attributes: [] }), null);
  assert.equal(signedModifier(-1), "−1");
  assert.equal(signedModifier(0), "+0");
  // shown once, on the turn whose record opened the fight
  assert.equal(initiativeShowKey(true, "f1", "t9"), "f1:t9");
  assert.equal(initiativeShowKey(false, "f1", "t10"), null);
  const card = read("src/components/play-surface/initiative-card.tsx");
  assert.match(card, /<DieFace sides=\{20\} value=\{row\.die\} size=\{34\} \/>/);
  assert.match(card, /\{row\.total === null \? "—" : `= \$\{row\.total\}`\}/);
  const css = read("src/components/play-surface/surface-cards.module.css");
  assert.match(css, /\.initiative\[data-reduced="1"\] \.initDie \{ animation: none; \}/, "reduced motion: no dice animation");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.initDie \{ animation: none; \} \}/);
  // in the ribbon, once, on the fight's opening turn; folded, the turn-order row stays along the picture's top
  const surface = read("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /const fightStarted = signals\.fightStarted;/);
  assert.match(surface, /const initiativeKey = fightStarted && encounterId && topId \? `\$\{encounterId\}:\$\{topId\}` : null;/, "initiativeShowKey's rule");
  // (CHECK_TURN_1 puts the asked check's card between them; LEVELING_1 the Level up card after it)
  assert.match(surface, /lead=\{<>\{initiativeCard\}(\{askCard\})?(\{levelCard\})?\{turnChoice\.chips\}<\/>\}/, "the initiative card leads the ribbon (Part 3 puts the choice chips after it)");
  assert.match(read("src/components/live2d/engine/gl-battle-screen.tsx"), /data-testid="turn-order"/);
});

test("the live fight's initiative card is the record's: the ford's totals, the dice from the sheets' Dexterity", async () => {
  const { liveFightStates } = await import("../src/components/live2d/engine/gl-battle-live.ts");
  const [first, second] = liveFightStates("en", 100_000);
  assert.deepEqual(first.initiative.map((row) => [row.order, row.side, row.total, row.modifier, row.die]),
    [[1, "party", 17, 2, 15], [2, "foe", 15, 1, 14], [3, "party", 12, 3, 9], [4, "foe", 9, 2, 7], [5, "foe", 6, 0, 6]]);
  assert.equal(second.initiative, undefined, "once, on the turn the fight opened");
});
