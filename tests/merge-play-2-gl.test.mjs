// MERGE_PLAY_2 — the GL worker: the grade (amendment 4.1), the owner's battle decisions (portrait tokens by default, the
// grid only round the legal moves with the # switch, side colours from the campaign's look, the three paintings that added
// things kept out), the two layout lines of amendment 1 (an office is a house with a sign, a way out a signpost; a bridge
// where the way crosses the water), the quiet hotspots (amendment 5) and the map's painting layer over the (b) render
// (amendment 6). Synthetic records and pictures only; no browser, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_GRADE_STRENGTH, gradeActive, gradePixels, gradeRgb, gradeTargets, hsvToRgb, meanSatVal, rgbToHsv, withGrade } from "../src/lib/live2d/engine/grade.ts";
import { GRADE_GLSL } from "../src/lib/live2d-gl/grade-gl.ts";
import { DEFAULT_SIDE_COLORS, engineBattleState, sideRgb, THEMES, withSideColors } from "../src/lib/live2d/engine/battle-state.ts";
import { defaultEconomy } from "../src/lib/live2d/battle/contracts.ts";
import { FRAGMENT as BATTLE_FRAGMENT } from "../src/lib/live2d-gl/battle-shader.ts";
import { FIGURE2_GLSL } from "../src/lib/live2d-gl/figures-2x.ts";
import { SCENE_FRAGMENT, scenePasses } from "../src/lib/live2d-gl/scene-shader.ts";
import { MAP_PAINT_FRAGMENT, REGION_FRAGMENT } from "../src/lib/live2d-gl/region-shader.ts";
import { MAP_FADE_MS, riverCourse } from "../src/lib/live2d-gl/region-renderer.ts";
import { BUILDING_THING, MAP_THINGS, markThing, markThingWords, SIGNPOST_THING, thingBoxesGlsl, tickToCentre } from "../src/lib/live2d-gl/region-things.ts";
import { crossingSpot, engineRegionState, pathCrossing, routeBend, townLayout, townRiverCourse, townRiverY, withRegionPainting } from "../src/lib/live2d/engine/region-state.ts";
import { placeIsBuilding, placeKindOf } from "../src/lib/live2d/engine/scene-state.ts";
import { GREYWATER_IDS, greywaterPlacements, greywaterPrep, greywaterSnapshot } from "../src/lib/ui/preview/greywater-fixture.ts";
import { COAST_IDS, coastPlacements, coastPrep, coastSnapshot } from "../src/lib/ui/preview/coast-fixture.ts";

const read = (file) => readFileSync(file, "utf8");
const town = (anchorId, language = "en") => engineRegionState({ snapshot: greywaterSnapshot(language), placements: greywaterPlacements(), prep: greywaterPrep(language), scale: "town", anchorId, language });

// ---- amendment 4.1: the grade ----

/** A synthetic over-saturated, bright picture: random hues at saturation 0.75–1 and value 0.7–1 (a seeded generator). */
function picture(width, height, { sat: [s0, s1], val: [v0, v1] }, seed = 7) {
  let x = seed;
  const rnd = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const [r, g, b] = hsvToRgb(rnd(), s0 + (s1 - s0) * rnd(), v0 + (v1 - v0) * rnd());
    out.set([Math.round(r * 255), Math.round(g * 255), Math.round(b * 255), 255], i * 4);
  }
  return out;
}
const REFERENCE = { saturation: 0.136, value: 0.443 }; // the Greywater style picture's means (preview-look.ts)

test("the grade: a synthetic over-saturated picture lands within 0.10 of the reference — at strength 1, and at the default 0.6 from 0.15 off", () => {
  const w = 64, h = 48;
  const loud = picture(w, h, { sat: [0.75, 1], val: [0.7, 1] });
  const before = meanSatVal(loud, w, h);
  assert.ok(before.saturation - REFERENCE.saturation > 0.6 && before.value - REFERENCE.value > 0.35, `over-saturated and bright: ${JSON.stringify(before)}`);
  // strength 1: the whole gap is closed (8-bit rounding aside)
  const full = meanSatVal(gradePixels(loud, w, h, { ...REFERENCE, strength: 1 }), w, h);
  assert.ok(Math.abs(full.saturation - REFERENCE.saturation) <= 0.10 && Math.abs(full.value - REFERENCE.value) <= 0.10, JSON.stringify(full));
  assert.ok(Math.abs(full.saturation - REFERENCE.saturation) <= 0.01 && Math.abs(full.value - REFERENCE.value) <= 0.01, `exact on the mean: ${JSON.stringify(full)}`);
  // the default 0.6 closes 60 % of the gap: a picture 0.15 above the reference in both ends 0.06 away
  assert.equal(DEFAULT_GRADE_STRENGTH, 0.6);
  const mild = picture(w, h, { sat: [0.19, 0.39], val: [0.49, 0.69] }, 11);
  const mildBefore = meanSatVal(mild, w, h);
  const graded = meanSatVal(gradePixels(mild, w, h, { ...REFERENCE, strength: DEFAULT_GRADE_STRENGTH }), w, h);
  for (const channel of ["saturation", "value"]) {
    const gap = mildBefore[channel] - REFERENCE[channel];
    assert.ok(gap > 0.1 && gap < 0.2, `${channel} starts ${gap.toFixed(3)} off`);
    assert.ok(Math.abs(graded[channel] - REFERENCE[channel]) <= 0.10, `${channel} after 0.6: ${graded[channel].toFixed(3)}`);
    assert.ok(Math.abs(graded[channel] - (mildBefore[channel] - 0.6 * gap)) <= 0.01, `${channel}: 60 % of the gap closed`);
  }
});

test("the grade: hue kept, grey stays grey, a dull picture is pulled up; no grade, strength 0 or no measure — untouched; deterministic", () => {
  const mean = { saturation: 0.6, value: 0.7 };
  const grade = { ...REFERENCE, strength: 1 };
  const [r, g, b] = gradeRgb([0.9, 0.3, 0.2], mean, grade);
  assert.ok(Math.abs(rgbToHsv(r, g, b).h - rgbToHsv(0.9, 0.3, 0.2).h) < 1e-9, "the hue is untouched");
  const grey = gradeRgb([0.5, 0.5, 0.5], { saturation: 0.05, value: 0.5 }, { saturation: 0.4, value: 0.5, strength: 1 });
  assert.ok(Math.abs(grey[0] - grey[1]) < 1e-9 && Math.abs(grey[1] - grey[2]) < 1e-9, "a grey pixel is never given a hue");
  const w = 32, h = 32, dull = picture(w, h, { sat: [0.0, 0.1], val: [0.1, 0.3] }, 3);
  const lifted = meanSatVal(gradePixels(dull, w, h, { saturation: 0.15, value: 0.5, strength: 1 }), w, h);
  assert.ok(lifted.value <= 0.5 + 1e-9 && 0.5 - lifted.value <= 0.05, `the value is lifted to just under the mean: ${lifted.value}`);
  // the pull-up curve keeps black black and white white (no fog, no clipping)
  assert.deepEqual(gradeRgb([0, 0, 0], { saturation: 0.1, value: 0.2 }, { saturation: 0.1, value: 0.6, strength: 1 }), [0, 0, 0]);
  assert.deepEqual(gradeRgb([1, 1, 1], { saturation: 0.1, value: 0.2 }, { saturation: 0.1, value: 0.6, strength: 1 }), [1, 1, 1]);
  assert.ok(Math.abs(lifted.saturation - 0.15) <= 0.10, `the saturation follows: ${lifted.saturation}`);
  assert.deepEqual(gradeRgb([0.2, 0.4, 0.6], mean, null), [0.2, 0.4, 0.6]);
  assert.ok(!gradeActive({ ...REFERENCE, strength: 0 }) && !gradeActive(null) && gradeActive({ ...REFERENCE, strength: 0.6 }));
  assert.deepEqual(gradeTargets(mean, { ...REFERENCE, strength: 0 }), mean);
  assert.deepEqual(gradePixels(dull, w, h, grade), gradePixels(dull, w, h, grade), "the same picture, the same grade");
});

test("the grade in the renderer: the painting layers only — scene (a), the battle painting, the map's painting — never the sketch, (b), hotspots or figures", () => {
  assert.match(GRADE_GLSL, /vec3 gradePainting\(vec3 c\)/);
  assert.match(GRADE_GLSL, /float g = min\(4\.0, gradeOdds\(to\) \/ max\(1e-6, gradeOdds\(from\)\)\);/, "the shader's cap is the helper's MAX_GAIN");
  assert.match(GRADE_GLSL, /return \(g \* x\) \/ \(1\.0 \+ \(g - 1\.0\) \* x\);/, "the same odds curve");
  // scene: once, on the painting's texture, inside the (a) program only
  assert.equal((SCENE_FRAGMENT.match(/gradePainting\(/g) ?? []).length, 2, "defined once, called once");
  assert.match(SCENE_FRAGMENT, /vec3 base = gradePainting\(texture\(uPicture, p\)\.rgb\);/);
  assert.ok(SCENE_FRAGMENT.includes(GRADE_GLSL), "the grade is compiled into (a)");
  assert.ok(scenePasses().every((pass) => !pass.fragment.includes("gradePainting")), "and into none of (b)'s passes (SHADER_DIET_2)");
  // battle: the painting, before the light; the figures and token pictures are drawn after it, ungraded
  assert.match(BATTLE_FRAGMENT, /c = gradePainting\(texture\(uPaint, g \/ vec2\(uGrid\)\)\.rgb\);/);
  assert.ok(BATTLE_FRAGMENT.indexOf("gradePainting(texture(uPaint") < BATTLE_FRAGMENT.indexOf("figure2Color(q, side"));
  // the map: the painting over the (b) render; the art (b) and the records layer are not graded
  assert.match(MAP_PAINT_FRAGMENT, /mix\(texture\(uArt, up\)\.rgb, gradePainting\(texture\(uPaint, p\)\.rgb\), uFade\)/);
  assert.ok(!REGION_FRAGMENT.includes("gradePainting"), "the (b) map and the sketch are never graded");
  // the renderers measure the painting once on load
  for (const file of ["src/lib/live2d-gl/scene-renderer.ts", "src/lib/live2d-gl/battle-renderer.ts", "src/lib/live2d-gl/region-renderer.ts"]) {
    const source = read(file);
    assert.match(source, /measurePicture\(image\)/, `${file} measures the painting when it loads`);
    assert.match(source, /setGradeUniforms\(/, `${file} sets the grade`);
  }
});

test("withGrade: any engine state carries the grade and is re-keyed; null takes it off", () => {
  const state = town(GREYWATER_IDS.reach);
  const graded = withGrade(state, { ...REFERENCE, strength: 0.6 });
  assert.deepEqual(graded.grade, { ...REFERENCE, strength: 0.6 });
  assert.notEqual(graded.key, state.key);
  const off = withGrade(graded, null);
  assert.equal(off.grade, undefined);
  assert.equal(off.key, state.key, "the same body, the same key");
});

// ---- the owner's battle decisions (stage step 2) ----

const combatant = (side, over = {}) => ({ initiative: null, active: false, side, economy: defaultEconomy(), conditions: [], deathSaves: null, hp: null, known: [], intent: null, defending: false, withdrawn: false, ac: null, resist: [], immune: [], vulnerable: [], ...over });
const smallFight = () => engineBattleState({
  title: "t", round: 1, language: "en", theme: THEMES.ford, heroId: "a", activeId: "a", hp: () => null,
  field: { grid: { cols: 6, rows: 4, feetPerCell: 5 }, locationId: null, ambient: "bright", activeParticipantId: "a", turnInRound: 0, opening: null, rules: true, pendingReaction: null, log: [], features: [] },
  fighters: [{ participantId: "a", entityId: null, name: "Ardal", turnOrder: 1, placement: { position: "nearby", x: 1, y: 1, z: 0 }, combatant: combatant("party", { active: true }) },
    { participantId: "b", entityId: null, name: "Wolf", turnOrder: 2, placement: { position: "far", x: 4, y: 2, z: 0 }, combatant: combatant("foe") }],
});

test("decision 3 — side colours from the campaign's look: the figures' cloth, the token rims and the marks; absent — verdigris and rust", () => {
  assert.deepEqual(sideRgb(null, "party").map((v) => Math.round(v * 100) / 100), [0.2, 0.55, 0.52]);
  assert.deepEqual(sideRgb(null, "foe").map((v) => Math.round(v * 100) / 100), [0.7, 0.22, 0.16]);
  assert.deepEqual(sideRgb({ party: "#4f7a8c", foe: "fff" }, "party"), [0x4f / 255, 0x7a / 255, 0x8c / 255]);
  assert.deepEqual(sideRgb({ party: "#4f7a8c", foe: "fff" }, "foe"), [1, 1, 1], "#rgb and a missing # read");
  assert.deepEqual(sideRgb({ party: "not a colour", foe: "#000" }, "party"), sideRgb(null, "party"), "an unreadable colour falls back");
  const state = smallFight();
  const coloured = withSideColors(state, { party: "#4f7a8c", foe: "#a8643a" });
  assert.deepEqual(coloured.sideColors, { party: "#4f7a8c", foe: "#a8643a" });
  assert.notEqual(coloured.key, state.key, "the colours are part of what is drawn");
  assert.equal(withSideColors(coloured, null).key, state.key);
  assert.equal(DEFAULT_SIDE_COLORS.party, "#338c85");
  // the shader takes them from uniforms: the procedural cloth and the pictured token's rim
  assert.match(FIGURE2_GLSL, /uniform vec3 uSideParty, uSideFoe;/);
  assert.match(FIGURE2_GLSL, /vec3 body = side == 0 \? uSideParty : \(side == 1 \? uSideFoe : vec3\(0\.56, 0\.50, 0\.40\)\);/);
  assert.match(BATTLE_FRAGMENT, /else if \(pictured && side != 2 && r >= 0\.82 && r < 1\.12\) c = \(side == 0 \? uSideParty : uSideFoe\) \* 1\.1;/);
  const renderer = read("src/lib/live2d-gl/battle-renderer.ts");
  // SHADER_DIET_2: the battle's uniforms go to each of its passes through one table (put)
  assert.match(renderer, /put\("uSideParty", "3fv", sideRgb\(state\.sideColors, "party"\)\)/);
  assert.match(read("src/components/live2d/engine/gl-battle-map.tsx"), /inset 0 -2px 0 \$\{\(state\.sideColors \?\? DEFAULT_SIDE_COLORS\)\[row\.side\]\}/, "the marks' edge in the side colour");
});

test("decisions 1, 2, 4 — token pictures by default, the whole grid only by the # switch, the paintings that added things never drawn", () => {
  // 1: the preview's default figure way is the token pictures; the renderer keeps the procedural figure where none loads
  const page = read("src/app/preview/live2d/gl/page.tsx");
  assert.match(page, /const figures = query\.figures === "procedural" \? "procedural" : "tokens";/);
  assert.match(read("src/lib/live2d-gl/battle-renderer.ts"), /row\.portrait && portraitOf\(row\.portrait\.url\)\.state === "ready"/, "only a loaded picture replaces the figure");
  // 2: superseded by MERGE_PLAY_2B (EFFECTS_1 amendment 2, «клетки точно оставляем»): the grid stays, always, in battle —
  // quiet lines; the # button (the only setGrid caller) only changes their weight
  assert.match(BATTLE_FRAGMENT, /if \(fine\.x < line \* \(uGridAll == 1 \? 1\.6 : 1\.0\) \|\| fine\.y < line \* \(uGridAll == 1 \? 1\.6 : 1\.0\)\) c \*= uGridAll == 1 \? 0\.7 : 0\.88;/);
  const map = read("src/components/live2d/engine/gl-battle-map.tsx");
  assert.match(map, /const \[gridAll, setGridAll\] = useState\(false\);/);
  assert.equal((map.match(/setGridAll\(/g) ?? []).length, 1, "one way to change it: the button");
  assert.match(map, /data-testid="grid-toggle"[^>]*onClick=\{\(\) => setGridAll\(\(value\) => !value\)\}>#<\/button>/);
  // MERGE_PLAY_2B: the surface's fight is EFFECTS_1's two views, whose top-down view is the same battle map (and its # switch)
  assert.match(read("src/components/play-surface/play-surface.tsx"), /<GlBattleViews battle=\{battle\}/, "the play surface hosts the two views");
  assert.match(read("src/components/live2d/engine/gl-battle-screen.tsx"), /<GlBattleMap /, "whose top-down view is the same battle map (and its # switch)");
  // 4: ford, lair and inn were not accepted; their fields draw tiles whichever painter is asked for
  const paintings = JSON.parse(read("public/preview/live2d/battle/paintings.json"));
  assert.deepEqual(Object.entries(paintings).filter(([, row]) => row.accepted === false).map(([fight]) => fight).sort(), ["ford", "inn", "lair"]);
  const states = read("src/components/live2d/engine/gl-battle-states.ts");
  assert.match(states, /if \(!row \|\| row\.accepted === false\) return null;/);
  const check = read("scripts/engine/engine-2d-3b-check.mjs");
  assert.match(check, /refused: \{ path: "gl\?look=painting&figures=procedural", first: "ford-1", next: "inn-1", look: "tiles" \}/, "the headless check proves it");
});

// ---- amendment 1: two layout lines ----

test("a1 (i): a building of some trade is a house with a sign whatever noun comes with it; a kind that is a building keeps its own", () => {
  for (const role of ["mine office", "counting house", "harbourmaster's house", "smokehouse", "net shop", "шахтная контора", "salt warehouse"]) assert.ok(placeIsBuilding(role), role);
  for (const role of ["mine mouth", "baron's hall", "manor house", "lighthouse", "river-quay inn", "stone bridge", "temple", "alehouse", "", null]) assert.ok(!placeIsBuilding(role), String(role));
  assert.equal(placeKindOf("mine office"), "other", "its place kind is unchanged (scene themes, sounds)");
  const greywater = town(GREYWATER_IDS.village);
  const office = greywater.marks.find((row) => row.name === "the Mine Office");
  assert.equal(office.thing, "building");
  assert.equal(markThing(office), BUILDING_THING);
  assert.match(markThingWords(office), /house with a sign/);
  assert.doesNotMatch(markThingWords(office), /headframe|spoil/);
  // the way out towards the mine is a signpost, never a second headframe
  const way = greywater.marks.find((row) => row.name === "Greywater Mine");
  assert.ok(way.way && way.placeKind === "mine");
  assert.equal(markThing(way), SIGNPOST_THING);
  assert.equal(SIGNPOST_THING, MAP_THINGS.road);
  for (const mark of greywater.marks.filter((row) => row.way)) assert.equal(markThing(mark).code, 2, `${mark.name}: a signpost`);
  // the kinds keep their own things
  const reach = town(GREYWATER_IDS.reach);
  assert.equal(markThing(reach.marks.find((row) => row.name === "Vell Hall")), MAP_THINGS.hall);
  assert.equal(markThing(reach.marks.find((row) => row.name === "the Counting House")), BUILDING_THING);
  // the shader draws it, and its box is in the tick table
  assert.match(REGION_FRAGMENT, /if \(t == 21\) \{ \/\/ MERGE_PLAY_2 a1: a house with a sign/);
  assert.ok(REGION_FRAGMENT.includes(thingBoxesGlsl()) && thingBoxesGlsl().includes("vec2(10.0, 7.0)") && thingBoxesGlsl().startsWith("const vec2 THING_BOX[22]"));
  assert.deepEqual(tickToCentre({ x: 100, y: 50 }, office), { x: 112, y: 59 }, "the read-back knows the house's box");
  assert.match(read("src/lib/live2d-gl/region-renderer.ts"), /markThing\(row\)\.code/);
});

test("a1 (ii): Vell's Reach — the Old Bridge stands on the river where the street crosses it, and the street runs on over the far bank", () => {
  const reach = town(GREYWATER_IDS.reach);
  const bridge = reach.marks.find((row) => row.name === "the Old Bridge");
  assert.equal(bridge.crossing, true);
  const course = townRiverCourse(GREYWATER_IDS.reach);
  assert.deepEqual(riverCourse(reach), course, "the renderer draws the very course the layout crosses");
  const onRiver = pathCrossing([{ x: bridge.x, y: bridge.y - 0.05 }, { x: bridge.x, y: bridge.y + 0.05 }], course);
  assert.ok(onRiver && Math.abs(onRiver.y - bridge.y) < 0.003, `on the water: ${JSON.stringify(bridge)} vs ${JSON.stringify(onRiver)}`);
  assert.ok(Math.abs(bridge.y - townRiverY(GREYWATER_IDS.reach)) < 0.03);
  // only the bridge crosses; the inn by the quay and the temple by the river are not crossings
  assert.deepEqual(reach.marks.filter((row) => row.crossing).map((row) => row.name), ["the Old Bridge"]);
  // the shader: a crossing's street continues past it; its thing sits on the water, not lifted
  assert.match(REGION_FRAGMENT, /if \(\(int\(uMark\[i\]\.w \+ 0\.5\) & 8\) != 0 && length\(m - centre\) > 1\.0\) street = min\(street, segDist\(ap, m, m \+ normalize\(m - centre\) \* 400\.0\)\);/);
  assert.match(REGION_FRAGMENT, /vec2\(0\.0, \(flags & 8\) != 0 \? 0\.0 : 4\.0\)/);
  assert.match(read("src/lib/live2d-gl/region-renderer.ts"), /\(row\.crossing \? 8 : 0\)/);
});

test("a1 (ii): a way out across the river takes the crossing onto its road; a ford or a ferry too; on a coast the ferry keeps the shore", () => {
  const words = (text) => new Set(text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
  const seed = "crossing-town";
  const south = { locationId: "far", name: "the Southern Downs", x: 0.62, y: 0.91 }; // a way out below the river
  for (const role of ["stone bridge", "ford", "ferry"]) {
    const layout = townLayout([{ locationId: "c", words: words(role), where: words("at the river"), head: role.split(" ").pop() }], [south], seed, "river");
    const at = layout.get("c");
    const road = Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = 1 - t, c = routeBend({ x: 0.5, y: 0.5 }, south); return { x: u * u * 0.5 + 2 * u * t * c.x + t * t * south.x, y: u * u * 0.5 + 2 * u * t * c.y + t * t * south.y }; });
    const hit = pathCrossing(road, townRiverCourse(seed));
    assert.deepEqual(at, hit, `${role}: where the road to the Southern Downs crosses the water`);
    assert.deepEqual(crossingSpot([south], [0, Math.PI / 2], seed), hit);
  }
  // no way out crosses: the most downward street, else straight down from the square — always on the water
  const alone = townLayout([{ locationId: "b", words: words("old bridge"), where: words(""), head: "bridge" }], [{ locationId: "n", name: "North", x: 0.6, y: 0.09 }], seed, "river").get("b");
  assert.ok(Math.abs(alone.y - (pathCrossing([{ x: alone.x, y: 0.5 }, { x: alone.x, y: 1 }], townRiverCourse(seed))?.y ?? -1)) < 0.003, JSON.stringify(alone));
  // a coast town: no river to cross — the ferry sits on the shore (ENGINE_2D_3C's rim rule), no crossing flag
  const gullhaven = engineRegionState({ snapshot: coastSnapshot("en"), placements: coastPlacements(), prep: coastPrep("en"), scale: "town", anchorId: COAST_IDS.gullhaven, language: "en" });
  assert.ok(gullhaven.marks.every((row) => !row.crossing));
});

// ---- amendment 6: the (b) render first, the painting fades in over it ----

test("a6: the map's painting is an optional state field, faded in over the (b) render (1 s; reduced motion cut), never in the sketch", () => {
  const state = town(GREYWATER_IDS.reach);
  assert.equal(state.painting, undefined, "a map without a painting: the (b) render alone");
  const painted = withRegionPainting(state, { url: "/api/place/picture?id=x", width: 1280, height: 768 });
  assert.deepEqual(painted.painting, { url: "/api/place/picture?id=x", width: 1280, height: 768 });
  assert.notEqual(painted.key, state.key);
  assert.equal(withRegionPainting(painted, null).key, state.key);
  assert.equal(MAP_FADE_MS, 1000);
  const renderer = read("src/lib/live2d-gl/region-renderer.ts");
  assert.match(renderer, /const paint = !options\.sketch \? link\(MAP_PAINT_FRAGMENT\) : null;/, "the sketch never draws a painting");
  assert.match(renderer, /reduced \? 1 : Math\.min\(1, \(performance\.now\(\) - painting\.at\) \/ MAP_FADE_MS\)/);
  assert.match(read("src/components/live2d/engine/gl-region.tsx"), /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(read("src/components/live2d/engine/gl-region.tsx"), /sketch: true/, "the player's map is the (b) render");
  // over the painting the records it cannot carry stay drawn: the party and the active place's ring
  assert.match(REGION_FRAGMENT, /if \(uLayer == 1\) \{/);
  assert.match(MAP_PAINT_FRAGMENT, /outColor = vec4\(mix\(c, o\.rgb, o\.a\), 1\.0\);/);
});

// ---- amendment 5: quiet hotspots ----

test("a5: at rest a hotspot is a 4-px dot in the accent at 60 % (none while typing); ring and name on hover, hold and focus; pulse once; show all", () => {
  assert.match(SCENE_FRAGMENT, /if \(hot == 0\) continue; \/\/ MERGE_PLAY_2 a5/);
  const renderer = read("src/lib/live2d-gl/scene-renderer.ts");
  assert.match(renderer, /key === hover \|\| key === picked \? 2 : showAll \? 1 : 0/);
  const scene = read("src/components/live2d/engine/gl-scene.tsx");
  for (const prop of ["showAllHotspots = false", "pulse", "quietFocus = false", "accent = DEFAULT_ACCENT"]) assert.ok(scene.includes(prop), prop);
  assert.match(scene, /const DEFAULT_ACCENT = "#c8a25a";/);
  assert.match(scene, /!showAllHotspots && !quietFocus && picks\.filter/, "dots only at rest, and none while the text box has focus");
  assert.match(scene, /const active = hover \?\? focus \?\? held;/, "hover, keyboard focus and a held finger ring a hotspot");
  assert.match(scene, /const labels = size && showAllHotspots \? placeLabels\(/, "the names at rest only with «show all»");
  assert.match(scene, /<button key=\{row\.key\} type="button" className=\{s\.key\} data-hotspot=\{row\.key\}/, "every hotspot is reachable by Tab");
  assert.match(scene, /onFocus=\{\(\) => setFocus\(row\.key\)\}/);
  assert.match(scene, /if \(hold\.current\?\.fired\) \{ hold\.current = null; return; \}/, "the release after a hold is no pick");
  const css = read("src/components/live2d/engine/gl-battle-map.module.css");
  // FIX_FROM_FLAGS_1 Part 2 (flag 1a) replaced the 4-px accent dot: at rest a hotspot is the thumbnail's small gold ring
  assert.match(css, /\.dot \{ position: absolute; width: var\(--pin, 12px\); height: var\(--pin, 12px\);[^}]*border: 2px solid #f3d98f; border-radius: 50%;/);
  assert.match(css, /\.pulse \{[^}]*animation: hotspot-pulse 1\.4s ease-out 1;/, "one pulse");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.pulse \{ animation-name: hotspot-pulse-still;/);
  assert.match(css, /\.key \{[^}]*pointer-events: none;/, "the pointer still reaches the canvas");
  // the battle grid and the map marks are not changed by it
  assert.doesNotMatch(read("src/components/live2d/engine/gl-battle-map.tsx"), /showAllHotspots|quietFocus/);
  assert.doesNotMatch(read("src/components/live2d/engine/gl-region.tsx"), /showAllHotspots|quietFocus/);
});
