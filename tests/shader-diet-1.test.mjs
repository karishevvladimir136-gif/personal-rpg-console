// SHADER_DIET_1: the GL programs stay small enough for Direct3D 11 (ANGLE → HLSL → FXC inlines every call and unrolls
// short constant loops, so the size it compiles is gl-check's proxy), keep their loops as loops (ROLL), never break out
// of a loop nested in another (ANGLE then asks FXC for its slowest optimisation), and draw each big function from one
// place. No browser, no GPU: the shaders' text and the proxy. The pixels are gl-check's readback (a browser run).
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUDGET_TOKENS, callSites, expandedSize, loadPrograms, nestedBreaks, proxySeconds } from "../scripts/gl-check.mjs";
import { FIGURE2_GLSL } from "../src/lib/live2d-gl/figures-2x.ts";
import { figure2Rolled, NOISE } from "../src/lib/live2d-gl/glsl.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const programs = Object.fromEntries((await loadPrograms(ROOT)).map((program) => [program.id, program]));
// SHADER_DIET_2: a view drawn in passes is its passes' programs; its size, its largest
const fragments = (id) => (programs[id].passes ? programs[id].passes.map((pass) => pass.fragment) : [programs[id].fragment]);
const size = (id) => Math.max(...fragments(id).map((fragment) => expandedSize(fragment).total));

test("SHADER_DIET_1: the battle, the region, the town and the small passes are under the 2 s budget by the proxy", () => {
  // SHADER_DIET_2: recalibrated on the owner's D3D11 table — 2 s is ~5.9k tokens (it was 14.9k on the hotfix's fit)
  assert.ok(BUDGET_TOKENS > 5500 && BUDGET_TOKENS < 6500, `the budget moved: ${BUDGET_TOKENS}`);
  for (const id of ["battle", "region", "town", "painting", "map-paint", "blit"]) {
    assert.ok(size(id) < BUDGET_TOKENS, `${id}: ${size(id)} tokens (~${proxySeconds(size(id)).toFixed(1)} s) — over ${BUDGET_TOKENS}`);
  }
});

test("SHADER_DIET_1: the composed scene and the room cannot grow back (over the budget: «Needs the owner»)", () => {
  // the hotfix: the scene 1 931 062 tokens (it never linked on D3D11), the room 45 334. The scene needs passes (the
  // renderer's work); the room's own fragment is in effects-room.ts, outside this stage (docs/runs/shader-diet-1-room.patch).
  assert.ok(size("scene") < 32000, `scene: ${size("scene")}`);
  assert.equal(size("sketch"), size("scene"), "the sketch is the composed program with uSketch 1");
  assert.ok(size("room") < 24000, `room: ${size("room")}`);
});

test("SHADER_DIET_1: no break inside a nested loop (the room's is its own file's, fixed by the patch)", () => {
  for (const id of ["scene", "battle", "region", "painting", "map-paint", "blit"]) for (const fragment of fragments(id)) assert.deepEqual(nestedBreaks(fragment), [], id);
  assert.deepEqual(nestedBreaks("void main() { for (int i = 0; i < 4; i++) { if (i > 2) break; } }"), []);
  assert.equal(nestedBreaks("void main() { for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { if (j > i) break; } }").length, 1);
});

test("SHADER_DIET_1: short loops stay loops — ROLL is a uniform's opaque zero where the program declares it", () => {
  assert.match(NOISE, /#ifndef ROLL\n#define ROLL 0\n#endif/);
  assert.match(NOISE, /for \(int i = 0; i < 3 \+ ROLL; i\+\+\)/, "fbm's octaves");
  const defined = { scene: "min(uPropCount, 0)", battle: "min(uTokCount, 0)", region: "min(uTaps, 0)" };
  for (const [id, zero] of Object.entries(defined)) for (const source of fragments(id)) {
    assert.ok(source.includes(`#define ROLL ${zero}`), `${id} defines ROLL`);
    assert.ok(source.indexOf(`#define ROLL ${zero}`) < source.indexOf("#ifndef ROLL"), `${id}: before NOISE`);
  }
  // a literal bound of six or fewer would be unrolled again: ROLL keeps the size where it is (the region's largest pass)
  const largest = fragments("region").reduce((a, b) => (expandedSize(b).total > expandedSize(a).total ? b : a));
  assert.ok(expandedSize(largest.replaceAll("+ ROLL", "")).total > 2 * size("region"));
});

test("SHADER_DIET_1: each big function is drawn from one place", () => {
  // SHADER_DIET_2: the battle and the region are passes too — in each pass a big function is drawn from one place at most,
  // and some pass draws it (the region's marks pass reads the things passes' list instead of calling thingOrEdge)
  const once = (id, name) => {
    for (const source of fragments(id)) assert.ok(callSites(source, name) <= 1, `${id} ${name}`);
    assert.ok(fragments(id).some((source) => callSites(source, name) === 1), `${id} ${name} is drawn`);
  };
  const region = fragments("region").join("\n");
  // SHADER_DIET_2: the scene's passes — each draws its big functions from one place; the material once in the whole chain
  // for the base (its ground pass) and once for the things (the figures pass resolves them)
  for (const scene of fragments("scene")) for (const name of ["drawProp", "drawShape", "flamesAt", "figureColor", "material"]) assert.ok(callSites(scene, name) <= 1, `scene ${name}`);
  assert.equal(fragments("scene").reduce((sum, scene) => sum + callSites(scene, "material"), 0), 2, "the base's material and the things'");
  for (const name of ["fxBurst", "fxProjectile", "figure2Color", "figure2Part", "surface", "material"]) once("battle", name);
  for (const name of ["thing", "thingOrEdge", "icon", "house", "partyOver", "figureColor", "land"]) once("region", name);
  assert.ok(!/landSketch|shoreAt/.test(region), "the sketch's land and the shore share the map's noise");
});

test("SHADER_DIET_1: figure2Rolled — the 2× figure's outline in one loop, the same parts", () => {
  const rolled = figure2Rolled(FIGURE2_GLSL);
  assert.equal(callSites(rolled + "\nvoid main() {}", "figure2Part"), 1);
  assert.match(rolled, /for \(int k = 0; k < 5 \+ ROLL; k\+\+\)/);
  assert.equal(callSites(FIGURE2_GLSL + "\nvoid main() {}", "figure2Part"), 5, "figures-2x.ts itself is unchanged");
  assert.throws(() => figure2Rolled("vec4 figure2Color() { return vec4(0.0); }"), /figure2Rolled/);
});

test("SHADER_DIET_1: the region's houses are a table of twenty, tested in one loop", () => {
  const region = fragments("region").join("\n");
  assert.match(region, /const vec4 HOUSE\[20\] = vec4\[20\]\(/);
  assert.match(region, /const vec4 HOUSE_B\[20\] = vec4\[20\]\(/);
  assert.match(region, /for \(int n = 0; n < 9 \+ ROLL; n\+\+\) \{\n    if \(n >= run\.y \|\| h > 0\) continue;/);
  for (const code of [1, 3, 4, 6, 7, 17, 18, 21]) assert.ok(region.includes(`t == ${code} ? ivec2(`), `thing ${code} has its houses`);
});
