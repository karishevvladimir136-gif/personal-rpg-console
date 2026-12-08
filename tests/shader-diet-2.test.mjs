// SHADER_DIET_2: the composed scene and its sketch are drawn in passes (scene-shader.ts scenePasses, chained by
// passes.ts), and so are the battle, the room and the region/town (Part 2) — no program carries the whole view, every pass is small by the proxy, and the chain hands each pixel's
// state on exactly. No browser, no GPU: the shaders' text, the proxy and the plan. The pixels are gl-check's readback
// (the container's run: the stored hashes; the owner's: the PNG sheet).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandedSize } from "../scripts/gl-check.mjs";
import { FEATURE_SHAPES } from "../src/lib/live2d/contracts.ts";
import { SHAPE_FAMILIES, drawShapeGlsl } from "../src/lib/live2d-gl/shapes-glsl.ts";
import { SCENE_FRAGMENT, scenePasses } from "../src/lib/live2d-gl/scene-shader.ts";
import { chainPlan, STATE_SAMPLERS, STATE_TEXTURES, STATE_UNIT } from "../src/lib/live2d-gl/passes.ts";
import { battlePasses, FRAGMENT as BATTLE_FRAGMENT } from "../src/lib/live2d-gl/battle-shader.ts";
import { roomPasses } from "../src/lib/live2d-gl/effects-room.ts";
import { regionPasses, thingGlsl, THING_FAMILIES } from "../src/lib/live2d-gl/region-shader.ts";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const passes = scenePasses();
const tokens = (fragment) => expandedSize(fragment).total;
/** The pass budget in proxy tokens: 2 s on the owner's D3D11 table is ~6k (gl-check's fit); the passes keep a margin. */
const PASS_TOKENS = 5500;

test("SHADER_DIET_2: the scene is a chain — ground, base, the things, the figures, the light", () => {
  assert.deepEqual(passes.map((pass) => pass.id), ["ground", "base", "props-openings", "props-objects", ...SHAPE_FAMILIES.map((_, i) => `props-${i + 1}`), "figures", "light"]);
  assert.equal(passes.filter((pass) => pass.kind === "out").length, 1);
  assert.equal(passes.at(-1).kind, "out");
  assert.deepEqual(passes.filter((pass) => pass.keep).map((pass) => pass.id), ["base"]);
  for (const pass of passes) assert.ok(pass.fragment.startsWith("#version 300 es\n"), pass.id);
  // (a) is still one small program, with none of (b)'s drawing
  for (const name of ["drawProp", "drawShape", "composedBase", "figureColor"]) assert.ok(!SCENE_FRAGMENT.includes(name), name);
});

test("SHADER_DIET_2: every pass is under the budget by the proxy; none carries drawShape for every family", () => {
  for (const pass of passes) assert.ok(tokens(pass.fragment) < PASS_TOKENS, `${pass.id}: ${tokens(pass.fragment)} tokens`);
  const all = drawShapeGlsl(null);
  for (const pass of passes) assert.ok(!pass.fragment.includes(all), `${pass.id} carries every shape`);
});

test("SHADER_DIET_2: every shape code is drawn by exactly one family; the own drawing is split by type", () => {
  const codes = SHAPE_FAMILIES.flat();
  assert.equal(new Set(codes).size, codes.length, "no code in two families");
  assert.deepEqual([...codes].sort((a, b) => a - b), FEATURE_SHAPES.map((_, i) => i + 1));
  SHAPE_FAMILIES.forEach((family, i) => {
    const source = passes.find((pass) => pass.id === `props-${i + 1}`).fragment;
    const drawing = source.slice(source.indexOf("vec4 drawShape("), source.indexOf("vec4 drawProp("));
    for (const code of codes) assert.equal(new RegExp(`shape == ${code}\\b`).test(drawing), family.includes(code), `family ${i + 1}, code ${code}`);
  });
  // the last family takes any code no other names
  assert.match(passes.find((pass) => pass.id === `props-${SHAPE_FAMILIES.length}`).fragment, /&& !\(shape == /);
  const openings = passes.find((pass) => pass.id === "props-openings").fragment, objects = passes.find((pass) => pass.id === "props-objects").fragment;
  assert.ok(openings.includes("if (type == 0) {") && !openings.includes("if (type == 4) {") && !openings.includes("flamesAt("));
  assert.ok(objects.includes("if (type == 4) {") && !objects.includes("if (type == 0) {"));
});

test("SHADER_DIET_2: the things' passes — one loop (props × taps), no material: the figures pass resolves it once", () => {
  for (const pass of passes.filter((row) => row.group === "things")) {
    const main = pass.fragment.slice(pass.fragment.indexOf("void main() {"));
    assert.equal((main.match(/for \(/g) ?? []).length, 1, `${pass.id}: one loop in main`);
    assert.match(main, /for \(int j = 0; j < 96 \+ ROLL; j\+\+\) \{\n    int i = j \/ 6, k = j - i \* 6;/);
    assert.ok(!pass.fragment.includes("vec3 material("), `${pass.id}: no material`);
    assert.match(main, /if \(uChain == 1\) \{ s0 = stateAt\(uIn0\); s1 = stateAt\(uIn1\); s2 = stateAt\(uIn2\); s3 = stateAt\(uIn3\); \}/);
  }
  const figures = passes.find((pass) => pass.id === "figures").fragment;
  assert.match(figures, /col = material\(pm, lg\.xy, lg\.zw, pc\) \* pk\.x \* pk\.y \* pk\.z;/, "the same expression, in the same order");
  // the material's cell travels as «the pixel's cell» or a plank's: the only cells a drawing names
  const named = [...passes.map((pass) => pass.fragment).join("\n").matchAll(/tCell = ([^;]+);/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(named)].sort(), ["cell", "ivec2(int(plank), 0)"]);
});

test("SHADER_DIET_2: the chain's plan — three state sets, the base kept, the things add to one another", () => {
  const plan = chainPlan(passes);
  const at = (id) => plan[passes.findIndex((pass) => pass.id === id)];
  assert.deepEqual(at("ground"), { target: 1, input: null, base: null, chain: 0 });
  assert.deepEqual(at("base"), { target: 0, input: 1, base: null, chain: 0 });
  assert.deepEqual(at("props-openings"), { target: 1, input: 0, base: 0, chain: 0 });
  assert.deepEqual(at("props-objects"), { target: 2, input: 1, base: 0, chain: 1 });
  assert.deepEqual(at("props-1"), { target: 1, input: 2, base: 0, chain: 1 });
  assert.equal(at("figures").chain, 0);
  assert.equal(at("light").target, null);
  for (const step of plan) assert.notEqual(step.target, step.input, "a pass never draws into what it reads");
  for (const step of plan) if (step.target !== null) assert.ok(step.base === null || step.target !== step.base);
  assert.equal(STATE_TEXTURES, 4);
  assert.deepEqual(STATE_SAMPLERS.map(([name, { value }]) => [name, value]), ["uIn0", "uIn1", "uIn2", "uIn3", "uBase0", "uBase1", "uBase2", "uBase3"].map((name, i) => [name, STATE_UNIT + i]));
  assert.ok(STATE_UNIT + STATE_SAMPLERS.length <= 16, "within every WebGL2's 16 units");
});

test("SHADER_DIET_2: the renderer and gl-check chain the passes the same way (passes.ts)", () => {
  const renderer = read("src/lib/live2d-gl/scene-renderer.ts"), check = read("scripts/gl-check.mjs");
  assert.match(renderer, /const PASSES = scenePasses\(\), PLAN = chainPlan\(PASSES\);/);
  assert.match(renderer, /linkPasses\(gl, SCENE_VERTEX, PASSES\.map\(\(row\) => row\.fragment\)\)/);
  assert.match(check, /import \{ chainPlan, STATE_SAMPLERS, STATE_TEXTURES, STATE_UNIT \} from "\.\.\/src\/lib\/live2d-gl\/passes\.ts";/);
});

// Part 2: the battle, the room and the region in passes — the same chain (passes.ts), each pass under the budget
const views = { battle: battlePasses(), room: roomPasses(), region: regionPasses() };

test("SHADER_DIET_2 Part 2: the battle, the room and the region are chains of small passes", () => {
  assert.deepEqual(views.battle.map((pass) => pass.id), ["ground", "light", "tokens", "effects"]);
  assert.deepEqual(views.room.map((pass) => pass.id), ["effects-a", "effects-b", "figures"]);
  assert.deepEqual(views.region.map((pass) => pass.id), ["land", ...THING_FAMILIES.map((_, i) => `things-${i + 1}`), "marks"]);
  assert.deepEqual(views.room.filter((pass) => pass.keep).map((pass) => pass.id), ["effects-a"]);
  assert.deepEqual(views.region.filter((pass) => pass.keep).map((pass) => pass.id), ["land"]);
  for (const [view, list] of Object.entries(views)) {
    assert.deepEqual(list.map((pass) => pass.kind === "out"), list.map((_, i) => i === list.length - 1), `${view}: the last pass draws the picture`);
    for (const pass of list) {
      assert.ok(pass.fragment.startsWith("#version 300 es\n"), `${view} ${pass.id}`);
      assert.ok(tokens(pass.fragment) < PASS_TOKENS, `${view} ${pass.id}: ${tokens(pass.fragment)} tokens`);
    }
    for (const step of chainPlan(list)) assert.notEqual(step.target, step.input, `${view}: a pass never draws into what it reads`);
  }
  // the battle's light pass hands the light on as bits (floatBitsToUint: exact), not a rounded colour
  assert.match(views.battle.find((pass) => pass.id === "light").fragment, /floatBitsToUint\(L\)/);
  assert.ok(BATTLE_FRAGMENT.includes(views.battle[0].fragment), "the exported text is the passes'");
});

test("SHADER_DIET_2 Part 2: the region's things — every code drawn by one things pass; all families are the whole thing()", () => {
  const codes = THING_FAMILIES.flat();
  assert.equal(new Set(codes).size, codes.length, "no code in two families");
  const all = thingGlsl(null), blocks = [...all.matchAll(/^  if \(t == (\d+)\) \{/gm)].map((m) => Number(m[1]));
  for (const code of blocks) assert.equal(THING_FAMILIES.filter((family) => family.includes(code)).length, 1, `code ${code}`);
  THING_FAMILIES.forEach((family) => {
    const own = thingGlsl(family);
    for (const code of blocks) assert.equal(own.includes(`  if (t == ${code}) {`), family.includes(code), `family ${family}: ${code}`);
  });
  assert.equal(thingGlsl(blocks), all, "every code's block kept: the original function");
  // the last family's test is «none of the others» (a code no family names is drawn once, by it)
  assert.match(views.region.find((pass) => pass.id === `things-${THING_FAMILIES.length}`).fragment, /!\(kind == 0 \|\| /);
  // the marks pass reads the list (the first three places' things, in the places' order) and calls no thing drawing
  const marks = views.region.at(-1).fragment;
  assert.ok(!/thingOrEdge\(kind/.test(marks.slice(marks.indexOf("void main() {"))), "marks: no thing drawn again");
});

test("SHADER_DIET_2 Part 2: the renderers chain their passes through passes.ts", () => {
  for (const [file, make, vertex] of [["battle-renderer.ts", "battlePasses", "VERTEX"], ["effects-room.ts", "roomPasses", "VERTEX"], ["region-renderer.ts", "regionPasses", "SCENE_VERTEX"]]) {
    const source = read(`src/lib/live2d-gl/${file}`);
    assert.ok(source.includes(`const PASSES = ${make}(), PLAN = chainPlan(PASSES);`), file);
    assert.ok(source.includes(`linkPasses(gl, ${vertex}, PASSES.map((row) => row.fragment))`), file);
    assert.ok(source.includes("stateTargets(gl"), `${file}: its state textures`);
  }
});

test("SHADER_DIET_2 Part 2: the named cuts — one noise in one octave loop (the burst with lightning, the field with the boulder, the land with the water)", () => {
  const body = (source, head) => { const at = source.indexOf(head); assert.ok(at >= 0, head); return source.slice(at, source.indexOf("\n}\n", at)); };
  const count = (text, re) => (text.match(re) ?? []).length;
  const effects = views.battle.find((pass) => pass.id === "effects").fragment;
  const burst = body(effects, "vec4 fxBurst(");
  assert.equal(count(burst, /\bnoise\(/g), 1, "fxBurst: one noise");
  assert.equal(count(burst, /\bfbm\(/g), 0, "fxBurst: no fbm of its own");
  assert.match(burst, /for \(int i = 0; i < 6 \+ ROLL; i\+\+\) \{/);
  const ground = views.battle.find((pass) => pass.id === "ground").fragment;
  assert.equal(count(body(ground, "vec3 feature("), /\bnoise\(/g), 0, "feature: the boulder's noise comes from the ground pass");
  const groundMain = ground.slice(ground.indexOf("void main() {"));
  assert.equal(count(groundMain, /\bnoise\(/g), 1, "the ground pass: one noise");
  assert.equal(count(groundMain, /\bfbm\(/g), 0);
  assert.match(groundMain, /for \(int i = 0; i < 10 \+ ROLL; i\+\+\) \{/);
  const landPass = views.region[0].fragment, land = body(landPass, "vec3 land(");
  assert.equal(count(land, /\bnoise\(/g), 1, "land: one noise");
  assert.equal(count(land, /\bfbm\(/g), 0);
  assert.match(land, /for \(int i = 0; i < 32 \+ ROLL; i\+\+\) \{/);
  const landMain = landPass.slice(landPass.indexOf("void main() {"));
  assert.equal(count(landMain, /\b(noise|fbm)\(/g), 0, "the land pass's water noise is the land's loop's");
});
