// ENGINE_2D_3B: the battle map's sketch mode and its readback, the painting as a layer of the battle state, the
// ruler's arithmetic, the larger procedural figure, the token pictures and their closed vocabulary, the ledger.
// Synthetic records only; no browser, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { defaultEconomy, parseField } from "../src/lib/live2d/battle/contracts.ts";
import { battleFieldKey, engineBattleState, THEMES, withBattlePainting, withTokenPortraits } from "../src/lib/live2d/engine/battle-state.ts";
import { BATTLE_SHAPES, BATTLE_SHAPE_NAMES, battleShapeOf, cellBlocks } from "../src/lib/live2d-gl/battle-shapes.ts";
import { battleSketch, paintFrame, readSketch, sketchReadback, sketchThings, SKETCH_PX } from "../src/lib/live2d-gl/battle-sketch.ts";
import { placeFeatureLabels } from "../src/lib/live2d-gl/battle-labels.ts";
import { FRAGMENT, MAX_TOKENS, TOKEN_ATLAS } from "../src/lib/live2d-gl/battle-shader.ts";
import { ART_PX, PAINT_PX, SLOW_FRAME_MS, SLOW_REST_MS } from "../src/lib/live2d-gl/battle-renderer.ts";
import { FIGURE1_H, FIGURE1_W, FIGURE2, FIGURE2_GLSL, FIGURE2_H, FIGURE2_W, PART, figure2Box, figure2Part } from "../src/lib/live2d-gl/figures-2x.ts";
import { WEAPON_CODE } from "../src/lib/live2d-gl/figures.ts";
import { CEILING_USD, GUARD_USD, LICENCES } from "../scripts/engine/engine-2d-3b-ledger.mjs";
import { inventory, measure, paintPrompt, parseRuling, rulerRequest, rulerWindows } from "../scripts/engine/engine-2d-3b-paint.mjs";
import { SUBJECTS, tokenPrompt } from "../scripts/engine/engine-2d-3b-tokens.mjs";

const combatant = (side, over = {}) => ({ initiative: null, active: false, side, economy: defaultEconomy(), conditions: [], deathSaves: null, hp: null, known: [], intent: null, defending: false, withdrawn: false, ac: null, resist: [], immune: [], vulnerable: [], ...over });
const fighter = (id, name, side, x, y, over = {}) => ({ participantId: id, entityId: null, name, turnOrder: 1, placement: { position: "nearby", x, y, z: 0 }, combatant: combatant(side, over) });
const FEATURES = [
  { key: "boulders", kind: "cover", label: "валуны", cells: [[2, 1], [3, 1]], cover: "half" },
  { key: "shallows", kind: "difficult", label: "отмель", cells: [[1, 3], [2, 3], [3, 3]] },
  { key: "cart", kind: "cover", label: "горящая телега", cells: [[5, 2], [6, 2]], cover: "three-quarters" },
  { key: "fire", kind: "burning", label: "огонь", cells: [[5, 2], [6, 2]], radiusFeet: 10 },
  { key: "ledge", kind: "elevation", label: "уступ", cells: [[6, 0], [7, 0]], heightFeet: 10 },
  { key: "torch", kind: "light", label: "факел на столбе", cells: [[0, 0]], radiusFeet: 20 },
  { key: "firs", kind: "cover", label: "ели", cells: [[0, 4], [7, 4]], cover: "half" },
];
const field = (features = FEATURES, over = {}) => parseField({ grid: { cols: 8, rows: 5, feetPerCell: 5 }, features, ambient: "dim", activeParticipantId: "h", ...over });
const state = (features = FEATURES, over = {}) => engineBattleState({
  title: "Synthetic", round: 1, field: field(features), fighters: [fighter("h", "Ardal", "party", 3, 2), fighter("w", "Wolf 1", "foe", 4, 4, { hp: { current: 5, max: 11 } })],
  heroId: "h", activeId: "h", hp: (row) => row.combatant.hp, language: "en", theme: THEMES.ford, roleOf: () => "Fighter", ...over,
});

test("battle shapes: read from the feature's own words, fire and lamps from its kind, else the kind and the theme", () => {
  const shape = (kind, label, theme = THEMES.ford) => battleShapeOf({ kind, label }, theme);
  assert.equal(BATTLE_SHAPE_NAMES.length, 22);
  assert.equal(shape("cover", "валуны"), "boulder");
  assert.equal(shape("cover", "горящая телега"), "cart");
  assert.equal(shape("cover", "sledge"), "cart", "a sledge is not a ledge");
  assert.equal(shape("elevation", "rock ledge"), "ledge");
  assert.equal(shape("difficult", "битый камень"), "rubble", "broken stone is rubble before it is a boulder");
  assert.equal(shape("cover", "опорные столбы"), "pillar", "«столб» is a pillar before «стол» is a table");
  assert.equal(shape("cover", "столы"), "table");
  assert.equal(shape("difficult", "лёд пруда"), "ice");
  assert.equal(shape("cover", "ели"), "tree");
  assert.equal(shape("wall", "сторожка"), "building");
  assert.equal(shape("burning", "горящая телега"), "fire");
  assert.equal(shape("light", "fir torch"), "lamp");
  // no known word: the kind and the theme's material
  assert.equal(shape("cover", "нечто"), "boulder");
  assert.equal(shape("cover", "нечто", THEMES.lair), "crate");
  assert.equal(shape("difficult", "нечто"), "water");
  assert.equal(shape("difficult", "нечто", THEMES.winter), "snowdrift");
  assert.equal(shape("wall", "нечто"), "wall");
  assert.equal(shape("elevation", "нечто"), "ledge");
  // every shape has its own flat colour: the readback tells them apart
  assert.equal(new Set(BATTLE_SHAPE_NAMES.map((name) => BATTLE_SHAPES[name].color.join(","))).size, 22);
  assert.deepEqual(cellBlocks([[5, 5], [0, 0], [1, 0], [0, 1]]), [[[0, 0], [1, 0], [0, 1]], [[5, 5]]]);
});

test("the battle sketch: flat colours, no grid, tokens or light; every feature's cell list read back from the pixels", () => {
  const made = state();
  const sketch = battleSketch(made);
  assert.equal(SKETCH_PX, 64, "4 × the 16-pixel art cell");
  assert.deepEqual([sketch.width, sketch.height], [8 * 64, 5 * 64]);
  const at = (x, y) => [...sketch.data.slice((y * sketch.width + x) * 4, (y * sketch.width + x) * 4 + 3)];
  assert.deepEqual(at(4 * 64 + 32, 4 * 64 + 32), [138, 112, 72], "plain ground under the wolf: no token is drawn");
  assert.deepEqual(at(3 * 64 + 32, 2 * 64 + 32), [138, 112, 72], "plain ground under the hero");
  assert.deepEqual(at(3 * 64, 3 * 64 + 20), [64, 128, 176], "no grid line between two cells of water");
  assert.deepEqual(at(2 * 64 + 30, 1 * 64 + 34), [...BATTLE_SHAPES.boulder.color]);
  // the things: one per connected block; the scattered firs are two things, the two burning cells one fire
  const things = sketchThings(made);
  assert.deepEqual(things.filter((row) => row.feature === "firs").map((row) => row.cells), [[[0, 4]], [[7, 4]]]);
  assert.equal(things.filter((row) => row.feature === "fire").length, 1);
  assert.deepEqual(things.find((row) => row.feature === "shallows").box, { x0: 1 / 8, y0: 3 / 5, x1: 4 / 8, y1: 4 / 5 });
  // the readback: every feature's cells show its shape — the cart under the fire too — and no other cell does
  const back = sketchReadback(made, sketch);
  assert.equal(back.length, FEATURES.length);
  for (const row of back) assert.ok(row.ok, `${row.feature}: hidden ${JSON.stringify(row.hidden)}`);
  assert.deepEqual(back.find((row) => row.feature === "cart").read, [[5, 2], [6, 2]]);
  assert.deepEqual(readSketch(sketch).tree, [[0, 4], [7, 4]], "a crown overhangs its cell, and still only its own cell reads as a tree");
  // a feature wholly under another is reported hidden, not passed
  const buried = state([{ key: "pool", kind: "difficult", label: "вода", cells: [[1, 1]] }, { key: "roof", kind: "wall", label: "дом", cells: [[1, 1]] }]);
  const report = sketchReadback(buried, battleSketch(buried));
  assert.deepEqual(report.find((row) => row.feature === "pool").hidden, [[1, 1]]);
  assert.equal(report.find((row) => row.feature === "pool").ok, false);
  // a painter's frame: the nearest supported aspect that holds the field without cropping it
  assert.deepEqual(paintFrame(1280, 768), { aspect: "16:9", width: 1365, height: 768, x: 42, y: 0 });
  assert.deepEqual(paintFrame(1280, 896), { aspect: "3:2", width: 1344, height: 896, x: 32, y: 0 });
});

test("the painting is a layer of the battle state, tied to the field it was painted from", () => {
  const made = state();
  const key = battleFieldKey(made);
  // the field's key: not the round, the tokens, whose turn it is or the labels' language — only the field
  assert.equal(battleFieldKey(state(FEATURES, { round: 3, language: "ru", fighters: [fighter("h", "Ардал", "party", 1, 1)] })), key);
  assert.equal(battleFieldKey(state(FEATURES.map((row) => ({ ...row, label: `${row.label} (en)` })))), key);
  assert.notEqual(battleFieldKey(state(FEATURES.slice(1))), key);
  assert.notEqual(battleFieldKey(state([{ ...FEATURES[0], cells: [[2, 1], [4, 1]] }, ...FEATURES.slice(1)])), key);
  const painting = { url: "/preview/live2d/battle/x.jpg", width: 512, height: 320, key };
  const painted = withBattlePainting(made, painting);
  assert.deepEqual(painted.battlePainting, painting);
  assert.notEqual(painted.key, made.key, "a state with a painting is another drawing");
  assert.deepEqual(painted.reach, made.reach, "the legal moves and their words are untouched");
  assert.deepEqual([painted.light, painted.seen, painted.tokens, painted.features], [made.light, made.seen, made.tokens, made.features]);
  // a painting of another field (the field has changed since) is not attached; none stays none
  assert.equal(withBattlePainting(made, { ...painting, key: "stale" }), made);
  assert.equal(withBattlePainting(made, null), made);
  assert.equal(made.battlePainting, undefined);
});

test("the shader: the painting is the ground only — light, sight, fire, water, reach and tokens are drawn over it; thin lines round the reach", () => {
  assert.match(FRAGMENT, /uniform sampler2D uPaint;/);
  assert.match(FRAGMENT, /uniform int uPaintOn;/);
  const main = FRAGMENT.slice(FRAGMENT.indexOf("void main()"));
  const order = ["texture(uPaint, g / vec2(uGrid))", "// Light:", "// Sight:", "// The hero's legal moves", "// Tokens"].map((mark) => main.indexOf(mark));
  assert.ok(order.every((at) => at > 0), "every pass is there");
  assert.deepEqual([...order].sort((a, b) => a - b), order, "the painting first, then the state's own passes in order");
  // SHADER_DIET_1: the water is named before the field's one noise loop, which feeds its ripple
  assert.match(main, /bool water = painted && kindOf\(d\) == 3 && materialOf\(d\) == 3;[\s\S]*?if \(painted\) \{[\s\S]*?if \(water\) \{/, "water keeps its motion over a painting");
  assert.match(main, /if \(painted && burning\)/, "fire keeps its motion over a painting");
  // SHADER_DIET_1: feature() names the surface (the ground's by default) and evaluates surface() once
  // SHADER_DIET_2: with the boulder's noise, taken in the field's octave loop
  assert.match(main, /else \{\s*c = feature\(d, gq, local, cell, rim\);/, "without a painting: the tiles, else the formula");
  assert.match(FRAGMENT, /int slot = 0, sm = d\.a & 7;[\s\S]*?return surface\(slot, sm, g, local, cell\) \* f\.x \* f\.y \* f\.z;/);
  // the grid: a line of one picture pixel. MERGE_PLAY_2B (EFFECTS_1 amendment 2, the owner's later word) supersedes 3B's
  // «no whole-grid lines unless asked»: the grid is always on in battle, quiet; the # switch only makes it heavier.
  assert.match(main, /if \(fine\.x < line \* \(uGridAll == 1 \? 1\.6 : 1\.0\) \|\| fine\.y < line \* \(uGridAll == 1 \? 1\.6 : 1\.0\)\) c \*= uGridAll == 1 \? 0\.7 : 0\.88;/);
  assert.match(main, /float line = 1\.0 \/ uCell;/);
  assert.doesNotMatch(main, /local\.x < 1\.0 \/ PX \|\| local\.y < 1\.0 \/ PX\) c \*= 0\.74/, "ENGINE_2D_0's whole grid is gone");
  assert.deepEqual([ART_PX, PAINT_PX], [32, 64]);
  // the renderer: a picture that has not come, or never comes, leaves the layer below and the state is still
  // acknowledged; a frame is sent only when the one before it has finished, and a slow machine gets half the resolution
  const renderer = readFileSync("src/lib/live2d-gl/battle-renderer.ts", "utf8");
  assert.match(renderer, /settled: \(\) => !layer\.url \|\| layer\.ready \|\| layer\.failed/);
  assert.match(renderer, /gl\.getSyncParameter\(fence, gl\.SYNC_STATUS\) !== gl\.SIGNALED\) return shown;/);
  assert.match(renderer, /const px = \(smooth \? PAINT_PX : ART_PX\) \/ \(slow \? 2 : 1\);/);
  assert.deepEqual([SLOW_FRAME_MS, SLOW_REST_MS], [400, 100]);
});

test("labels: a feature's name sits beside its block of cells — never on them, on a figure or on another name", () => {
  const cell = 40, box = (x, y, w = 1, h = 1) => ({ left: x * cell, top: y * cell, width: w * cell, height: h * cell });
  const hit = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
  const requests = [
    { key: "shallows", text: "shallows", blocks: [box(2, 4, 7, 1)] },
    { key: "firs", text: "fir trees", blocks: [box(0, 0), box(9, 2)] },
    { key: "hut", text: "guard hut", blocks: [box(5, 1, 2, 2)] },
  ];
  const figure = box(4, 2.25, 1, 1.75);
  const placed = placeFeatureLabels(requests, [figure], { width: 400, height: 240 });
  assert.equal(placed.length, 3);
  for (const label of placed) {
    const own = requests.find((row) => row.key === label.key).blocks;
    assert.ok(!own.some((block) => hit(label, block)), `${label.key} is off its own cells`);
    assert.ok(!hit(label, figure), `${label.key} is off the figure`);
    assert.ok(label.fontPx >= 13 && label.left >= 0 && label.top >= 0 && label.left + label.width <= 400 && label.top + label.height <= 240);
    assert.ok(!placed.some((other) => other !== label && hit(label, other)));
  }
  // nowhere to go: left out rather than laid over a figure
  assert.deepEqual(placeFeatureLabels([{ key: "a", text: "a long name indeed", blocks: [box(0, 0, 2, 2)] }], [{ left: 0, top: 0, width: 80, height: 80 }], { width: 80, height: 80 }), []);
});

test("the ruler: windows shifted off the truth by an amount the prompt never holds; no = lost; the rest is distance", () => {
  const things = sketchThings(state()).map((row) => ({ ...row, labelEn: row.label, ask: BATTLE_SHAPES[row.shape].ask, paint: BATTLE_SHAPES[row.shape].paint }));
  const fieldRow = { id: "synthetic", width: 512, height: 320, px: 64, cols: 8, rows: 5, ground: "earth", ambient: "a ford", things };
  const windows = rulerWindows(fieldRow);
  assert.equal(windows.length, things.length);
  things.forEach((thing, i) => {
    const dx = windows[i].cx - thing.x * 512, dy = windows[i].cy - thing.y * 320;
    assert.ok(Math.abs(dx) <= 48 && Math.abs(dy) <= 48 && (dx !== 0 || dy !== 0), "shifted by up to ¾ of a cell, never centred");
  });
  assert.deepEqual(rulerWindows(fieldRow), windows, "the same shifts on every run");
  const request = rulerRequest(fieldRow);
  assert.doesNotMatch(request, /\d\.\d{3}/, "no coordinates in the prompt: nothing to echo");
  assert.match(request, /a boulder/);
  // the model answers the window's centre for thing 1, «no» for thing 2, and nothing at all for the rest
  const ruling = parseRuling('thinking… {"things":[{"n":1,"in":"yes","saw":"x","x":0.5,"y":0.5},{"n":2,"in":"no","saw":"bare","x":null,"y":null}]}', things.length);
  const row = measure(fieldRow, windows, ruling);
  const first = row.items[0], shift = Math.hypot((windows[0].cx / 512 - things[0].x), (windows[0].cy / 320 - things[0].y)) * 100;
  assert.ok(Math.abs(first.displacement - shift) < 0.11, "a centre reported at the window's middle is displaced by the window's own shift");
  assert.equal(row.items[1].displacement, 100);
  assert.equal(row.lost, things.length - 1, "no answer is a loss too");
  assert.equal(parseRuling("not json", 3), null);
  // the painter's prompt: the stage's words, the inventory, the things that stand free
  const prompt = paintPrompt(fieldRow, 3);
  assert.ok(paintPrompt(fieldRow, 1).includes("nothing moves, nothing is added, nothing is removed"));
  for (const words of ["top-down battle map", "must stay exactly where it is", "Do not enlarge, extend, merge, move or duplicate anything", "No text", "no grid lines", "no figures", "exactly these things and no others", "not a river"]) assert.ok(prompt.includes(words), words);
  assert.ok(inventory(fieldRow).includes("2 × a boulder") && inventory(fieldRow).includes("1 × a fire") && inventory(fieldRow).includes("2 × the crown of a tree"));
  assert.doesNotMatch(prompt, /Ardal|Wolf 1/, "no fighter is in a field's painting");
});

test("figures: twice ENGINE_2D_1's size, a weapon from the class word, drawn from one list by the shader and the test", () => {
  const plain = figure2Box(null);
  assert.deepEqual([FIGURE2_W, FIGURE2_H, FIGURE1_W, FIGURE1_H], [16, 28, 8, 14]);
  assert.ok(plain.width >= 12 && plain.height === 27, `the body alone: ${plain.width} × ${plain.height}`);
  assert.ok(plain.height / FIGURE1_H >= 1.9 && FIGURE2_W / FIGURE1_W === 2);
  assert.equal(figure2Box("blade").width, 16, "with sword and shield the figure spans the cell");
  assert.ok(plain.pixels >= 2.5 * 78, "at least two and a half times the pixels of ENGINE_2D_1's figure (78)");
  // the head reads: eyes in a face under hair
  assert.equal(figure2Part(6, 6, null), PART.eye);
  assert.equal(figure2Part(7, 6, null), PART.skin);
  assert.equal(figure2Part(7, 2, null), PART.hair);
  // every weapon changes the figure, each in its own way; no weapon, no steel
  const drawn = (weapon) => { let text = ""; for (let y = 0; y < FIGURE2_H; y++) for (let x = 0; x < FIGURE2_W; x++) text += String.fromCharCode(65 + figure2Part(x, y, weapon)); return text; };
  const looks = [null, ...Object.keys(WEAPON_CODE)].map(drawn);
  assert.equal(new Set(looks).size, 7);
  assert.ok(!drawn(null).includes(String.fromCharCode(65 + PART.steel)));
  // one list: a shader line per rectangle, weapons by ENGINE_2D_1's codes
  assert.equal((FIGURE2_GLSL.match(/ && y <= \d+\) return \d+;/g) ?? []).length, FIGURE2.length);
  assert.match(FIGURE2_GLSL, /weapon == 2 && x >= 0 && x <= 0 && y >= 9 && y <= 18\) return 8;/);
  assert.match(FRAGMENT, /figure2Color\(q, side, hero, down/);
  assert.match(FRAGMENT, /ivec2 q = down \? ivec2\(int\(fa\.y\), int\(fa\.x\) \+ 6\) : ivec2\(int\(fa\.x\), int\(fa\.y\) \+ 12\);/, "standing: feet on the cell's lower edge; down: lying across it");
  assert.doesNotMatch(FRAGMENT, /figureColor\(/, "ENGINE_2D_1's small figure is no longer drawn on the battle map");
});

test("token pictures: attached by token, the procedural figure the fallback; the words a token is made from hold no name", () => {
  const made = state();
  const tokens = withTokenPortraits(made, (token) => (token.id === "w" ? { url: "/preview/live2d/tokens/greywater-wolf-r1.png", key: "greywater:wolf:1" } : null));
  assert.equal(tokens.tokens.find((row) => row.id === "w").portrait.key, "greywater:wolf:1");
  assert.equal(tokens.tokens.find((row) => row.id === "h").portrait, undefined, "no picture: the procedural figure");
  assert.notEqual(tokens.key, made.key);
  assert.equal(withTokenPortraits(made, () => null), made);
  assert.deepEqual([tokens.reach, tokens.light, tokens.seen], [made.reach, made.light, made.seen]);
  // the shader draws a pictured token in the figure's place, over the same shadow and rings, with the same HP bar
  assert.match(FRAGMENT, /uniform sampler2D uTokens;/);
  assert.match(FRAGMENT, /pictured = \(flags & 8\) == 8/);
  assert.ok(FRAGMENT.indexOf("if (r < 0.86) c *= 0.55;") < FRAGMENT.indexOf("if (pictured) {") && FRAGMENT.indexOf("if (pictured) {") < FRAGMENT.indexOf("fa.y == 15.0"));
  assert.ok(TOKEN_ATLAS.cols * TOKEN_ATLAS.rows >= MAX_TOKENS);
  // the decline list is the table's shape: eight subjects — a class or a foe kind — and nothing else can be asked for
  assert.deepEqual(Object.keys(SUBJECTS), ["ardal", "corwin", "bren", "wolf", "goblin", "bandit", "witch", "construct"]);
  for (const subject of Object.keys(SUBJECTS)) {
    const prompt = tokenPrompt(subject);
    assert.doesNotMatch(prompt, /Ardal|Corwin|Hale|Bren|Ардал|Корвин|Брен/i, `${subject}: no name in the prompt`);
    assert.match(prompt, /directly above/);
    assert.match(prompt, /magenta/);
  }
  assert.match(tokenPrompt("ardal"), /verdigris green/);
  assert.match(tokenPrompt("bandit"), /rust red/);
  assert.throws(() => tokenPrompt("Vladimir"), /never for a name/);
  assert.throws(() => tokenPrompt("a real person"), /never for a name/);
});

test("the generated files: paintings tied to their fields, eight tokens under their cache keys, a notice beside each", () => {
  const paintings = JSON.parse(readFileSync("public/preview/live2d/battle/paintings.json", "utf8"));
  const fields = JSON.parse(readFileSync("docs/runs/engine-2d-3b/sketch/fields.json", "utf8"));
  assert.deepEqual(Object.keys(fields), ["ford", "lair", "winter", "mine", "village", "inn", "hall"]);
  for (const [fight, row] of Object.entries(fields)) {
    assert.ok(row.readbackOk, `${fight}: the sketch's readback`);
    const entry = paintings[fight];
    assert.ok(entry?.best && typeof entry.accepted === "boolean", `${fight}: a chosen painting and its verdict`);
    const best = entry[entry.best];
    assert.equal(best.key, row.fieldKey, `${fight}: painted from this field`);
    assert.deepEqual([best.width, best.height], [row.cols * 64, row.rows * 64]);
    assert.ok(existsSync(`public${best.url}`));
  }
  const tokens = JSON.parse(readFileSync("public/preview/live2d/tokens/tokens.json", "utf8"));
  assert.deepEqual(Object.keys(tokens), Object.keys(SUBJECTS));
  for (const [subject, row] of Object.entries(tokens)) {
    assert.equal(row.key, `greywater:${subject}:1`, "campaign, entity or kind, revision");
    const bytes = readFileSync(`public${row.url}`);
    assert.equal(bytes.toString("latin1", 1, 4), "PNG");
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes[25]], [256, 256, 6], "256 × 256 with an alpha channel");
  }
  for (const folder of ["battle", "tokens"]) assert.ok(existsSync(`public/preview/live2d/${folder}/NOTICE.md`));
});

test("the ledger: every paid call on fal, under the guard, each model's licence line quoted at its first call", () => {
  const ledger = JSON.parse(readFileSync("docs/runs/engine-2d-3b-ledger.json", "utf8"));
  assert.deepEqual([CEILING_USD, GUARD_USD], [15, 13]);
  assert.ok(ledger.length > 0);
  const seen = new Set();
  let total = 0;
  ledger.forEach((row, index) => {
    assert.equal(row.n, index + 1);
    assert.ok(LICENCES[row.endpoint], `${row.endpoint}: a licence line on record`);
    if (!seen.has(row.endpoint)) { assert.equal(row.licence, LICENCES[row.endpoint].line, `${row.endpoint}: quoted at its first call`); seen.add(row.endpoint); }
    assert.ok(typeof row.usd === "number" && row.usd >= 0);
    assert.notEqual(row.status, 402);
    total += row.usd;
    assert.ok(Math.abs(row.total - total) < 1e-5);
  });
  assert.ok(total < GUARD_USD, `spent ${total.toFixed(2)} of the $${GUARD_USD} guard`);
});
