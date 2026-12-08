// SHADER_DIET_2: the composed scene and its sketch are drawn in passes (scene-shader.ts scenePasses, chained by
// passes.ts), and so are the battle, the room and the region/town (Part 2) — no program carries the whole view, every pass is small by the proxy, and the chain hands each pixel's
// state on exactly. No browser, no GPU: the shaders' text, the proxy and the plan. The pixels are gl-check's readback
// (the container's run: the stored hashes; the owner's: the PNG sheet).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BUDGET_TOKENS, CALIBRATION, CALIBRATION_CHECKS, expandedSize, FIT, loadPrograms, proxyEstimate, proxySeconds, proxyText, tableNests } from "../scripts/gl-check.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
/** The pass budget in proxy tokens: 2 s on the owner's D3D11 table is ~5.9k (gl-check's fit); the passes keep a margin. */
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

// Part 2: the proxy recalibrated on the owner's D3D11 table
test("SHADER_DIET_2 Part 2: the fit — the battle's, the region's and the town's rows, each within 1.5× of the GPU", () => {
  assert.deepEqual(CALIBRATION.map((row) => row.tokens), [60428, 12987, 125483, 12676, 125483, 12676]);
  for (const row of CALIBRATION) {
    const ratio = proxySeconds(row.tokens) / row.seconds;
    assert.ok(ratio > 1 / 1.5 && ratio < 1.5, `${row.name}: ${proxySeconds(row.tokens).toFixed(2)} s for ${row.seconds} s`);
  }
  assert.ok(FIT.k > 0.8 && FIT.k < 0.95, `k ${FIT.k}`);
  assert.equal(FIT.from, 12676);
  assert.ok(PASS_TOKENS < BUDGET_TOKENS);
  // below the fit's range the estimate is an upper bound: the table's small programs took less
  for (const row of CALIBRATION_CHECKS.filter((check) => check.kind === "below the fit")) {
    assert.ok(row.tokens < FIT.from && proxySeconds(row.tokens) >= row.seconds, row.name);
  }
  // a lower bound the fit must not exceed is no contradiction; the scene's 28.9k said ~8 s where it took > 120 s
  for (const row of CALIBRATION_CHECKS.filter((check) => check.kind === "not modelled")) assert.ok(proxySeconds(row.tokens) / row.seconds < 1 / 1.5, `${row.name}: the size alone cannot say it`);
  assert.equal(proxyText({ tokens: 4600, d3d11: proxySeconds(4600), below: true, notModelled: null }), `4.6k tok (≤${proxySeconds(4600).toFixed(1)} s)`);
  assert.equal(proxyText({ tokens: 28873, d3d11: null, below: false, notModelled: "x" }), "28.9k tok (not modelled)");
});

test("SHADER_DIET_2 Part 2: «not modelled» — a loop over a table nesting a loop around more than a 2 s program", () => {
  const program = (outer, inner, body) => `uniform vec4 uT[16];\n#define ROLL 0\nfloat big(float x) { ${"x = x * 1.01 + 0.5; ".repeat(body)}return x; }\nvoid main() { float s = 0.0; for (int i = 0; i < ${outer}; i++) { for (int k = 0; k < ${inner}; k++) s += big(uT[i].x + float(k)); } gl_FragColor = vec4(s); }`;
  const heavy = program("16", "6 + ROLL", 900), light = program("16", "6 + ROLL", 300), rolled = program("16 + ROLL", "6 + ROLL", 900), short = program("16", "6", 900);
  assert.ok(expandedSize(heavy).total > 0);
  assert.equal(tableNests(heavy).length, 1, "16 × a rolled loop round ~9k tokens");
  assert.ok(tableNests(heavy)[0].tokens >= BUDGET_TOKENS);
  assert.deepEqual(tableNests(light), [], "the nested body under 2 s");
  assert.deepEqual(tableNests(rolled), [], "the table's own loop rolled (N + ROLL): FXC cannot unroll it");
  assert.deepEqual(tableNests(short), [], "a short constant inner loop is the proxy's own unrolling (counted)");
  assert.match(proxyEstimate(heavy).notModelled, /a loop over a table nests/);
  assert.equal(proxyEstimate(heavy).d3d11, null);
  assert.equal(proxyEstimate("void main() { for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { if (j > i) break; } }").notModelled, "a break in a nested loop");
});

test("SHADER_DIET_2 Part 2: every program and pass of the working tree is modelled, and under 2 s by the proxy", async () => {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  for (const program of await loadPrograms(ROOT)) for (const pass of program.passes ?? [{ id: program.id, fragment: program.fragment }]) {
    const estimate = proxyEstimate(pass.fragment);
    assert.equal(estimate.notModelled, null, `${program.id} ${pass.id}`);
    assert.ok(estimate.d3d11 < 2, `${program.id} ${pass.id}: ${estimate.d3d11.toFixed(2)} s`);
  }
});

test("SHADER_DIET_2 Part 2: the owner's measured sources — the scene and the room «not modelled», the rest by the fit", async (t) => {
  // the two commits the owner's table measured (the hotfix and SHADER_DIET_1); skipped where the history is not here
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const expected = { f528635e: { battle: 60428, room: null, region: 125483 }, "4de588d6": { scene: null, battle: 12987, room: null, region: 12676, town: 12676, painting: 2327 } };
  for (const [ref, rows] of Object.entries(expected)) {
    let archive;
    try { archive = execFileSync("git", ["archive", "--format=tar", ref, "src/lib"], { cwd: ROOT, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { t.skip(`${ref} is not in this clone`); return; }
    const folder = mkdtempSync(path.join(tmpdir(), "shader-diet-2-"));
    execFileSync("tar", ["-x", "-C", folder], { input: archive });
    const programs = Object.fromEntries((await loadPrograms(folder)).map((program) => [program.id, program]));
    for (const [id, tokens] of Object.entries(rows)) {
      const estimate = proxyEstimate(programs[id].fragment);
      if (tokens === null) assert.ok(estimate.notModelled, `${ref} ${id}`);
      else { assert.equal(estimate.notModelled, null, `${ref} ${id}`); assert.equal(estimate.tokens, tokens, `${ref} ${id}`); }
    }
  }
});

// Part 3: gl-check --png — the contact sheet and the count of pixels over 8/255
test("SHADER_DIET_2 Part 3: the diff mask counts pixels with a channel off by more than 8/255; the sheet lays out the cells", async () => {
  const { contactSheet, diffImages, DIFF_LIMIT, programSheet } = await import("../scripts/gl-check.mjs");
  assert.equal(DIFF_LIMIT, 8);
  const img = (w, h, f) => ({ w, h, rgba: Buffer.from(Array.from({ length: w * h }, (_, i) => f(i)).flat()) });
  const a = img(4, 2, () => [100, 100, 100, 255]);
  const b = img(4, 2, (i) => (i === 0 ? [109, 100, 100, 255] : i === 1 ? [104, 100, 100, 255] : i === 2 ? [100, 100, 100, 246] : [100, 100, 100, 255]));
  const d = diffImages(a, b);
  assert.deepEqual([d.over, d.changed, d.max, d.pixels], [2, 3, 9, 8], "9 and 9 (alpha) over 8; 4 within; five equal");
  assert.deepEqual([...d.rgba.subarray(0, 4)], [255, 40, 40, 255], "red over the limit");
  assert.deepEqual([...d.rgba.subarray(4, 8)], [255, 190, 60, 255], "amber within it");
  assert.deepEqual([...d.rgba.subarray(12, 16)], [25, 25, 25, 255], "the after dimmed where equal");
  assert.equal(diffImages(a, img(2, 2, () => [0, 0, 0, 0])), null, "another size: no diff");
  // the sheet: rows top-down, each image flipped from the readback's bottom-up
  const up = img(1, 2, (i) => (i === 0 ? [1, 2, 3, 255] : [4, 5, 6, 255])); // bottom row first
  const sheet = contactSheet([[{ ...up, bar: "after" }]], { gap: 1, bar: 1 });
  assert.deepEqual([sheet.w, sheet.h], [3, 5]);
  const px = (x, y) => [...sheet.rgba.subarray((y * sheet.w + x) * 4, (y * sheet.w + x) * 4 + 4)];
  assert.deepEqual(px(1, 1), [70, 180, 100, 255], "the after's green bar");
  assert.deepEqual(px(1, 2), [4, 5, 6, 255], "the image's top row first");
  assert.deepEqual(px(1, 3), [1, 2, 3, 255]);
  // a program: the frames compared, the passes shown (compared only where both runs have them)
  const enc = (image) => ({ w: image.w, h: image.h, rgba: image.rgba.toString("base64") });
  const { counts } = programSheet({ frames: [enc(a)], passes: {} }, { frames: [enc(b)], passes: { ground: [enc(a)] } });
  assert.equal(counts.frames.over, 2);
  assert.deepEqual(counts.passes, { ground: null });
});
