// SHADER_DIET_2: the composed scene and its sketch are drawn in passes (scene-shader.ts scenePasses, chained by
// passes.ts) — no program carries the whole place, every pass is small by the proxy, and the chain hands each pixel's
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
  assert.deepEqual(STATE_SAMPLERS.map(([name, { value }]) => [name, value]), [["uIn0", STATE_UNIT], ["uIn1", STATE_UNIT + 1], ["uIn2", STATE_UNIT + 2], ["uIn3", STATE_UNIT + 3], ["uBase0", STATE_UNIT + 4], ["uBase1", STATE_UNIT + 5]]);
  assert.ok(STATE_UNIT + STATE_SAMPLERS.length <= 16, "within every WebGL2's 16 units");
});

test("SHADER_DIET_2: the renderer and gl-check chain the passes the same way (passes.ts)", () => {
  const renderer = read("src/lib/live2d-gl/scene-renderer.ts"), check = read("scripts/gl-check.mjs");
  assert.match(renderer, /const PASSES = scenePasses\(\), PLAN = chainPlan\(PASSES\);/);
  assert.match(renderer, /linkPasses\(gl, SCENE_VERTEX, PASSES\.map\(\(row\) => row\.fragment\)\)/);
  assert.match(check, /import \{ chainPlan, STATE_SAMPLERS, STATE_TEXTURES, STATE_UNIT \} from "\.\.\/src\/lib\/live2d-gl\/passes\.ts";/);
});
