// HOTFIX (MERGE_PLAY_2B): the shader link never holds up the page. On Windows (ANGLE over D3D11) the composed scene
// shader's link ran for many minutes and a synchronous LINK_STATUS read froze the page; it threw out of an idle callback
// and left the place lifecycle stuck. The guard (link-guard.ts) links through KHR_parallel_shader_compile, asks only
// COMPLETION_STATUS_KHR until the link is done, gives up after 10 s (the view's fallback frame; a late link is still
// used), and never deletes a program still compiling. A fake GL here, with a clock the test moves; no browser, no GPU.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { heldLinks, LINK_GIVE_UP_MS, startLink, sweepHeld, whenLinked } from "../src/lib/live2d-gl/link-guard.ts";
import { createSceneRenderer } from "../src/lib/live2d-gl/scene-renderer.ts";
import { scenePasses } from "../src/lib/live2d-gl/scene-shader.ts";
import { engineSceneState, placeRoleOf } from "../src/lib/live2d/engine/scene-state.ts";
import { COAST_IDS, coastPois, coastRegionMap, coastSheet, coastSnapshot } from "../src/lib/ui/preview/coast-fixture.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");
const COMPLETION = 0x91b1, LINK_STATUS = 0x8b82;

/** A fake WebGL2 context whose links end `linkMs` after linkProgram (on the test's clock). Every call that would wait on
 * an unfinished link in a real browser (LINK_STATUS, the info log, a location, useProgram, deleteProgram) is logged as
 * "WAITS …" when made too early. `big(source)`: which fragments take `linkMs` (the rest end at once). */
function fakeGl({ clock, linkMs = Infinity, linkOk = true, parallel = true, big = () => true }) {
  const log = [];
  let lost = false, made = 0;
  const done = (program) => program.linkAt !== null && clock.t - program.linkAt >= program.takes;
  const touch = (what, program) => log.push(done(program) ? what : `WAITS ${what}`);
  const proxy = new Proxy({
    log, lose: () => { lost = true; },
    VERTEX_SHADER: 0x8b31, FRAGMENT_SHADER: 0x8b30, LINK_STATUS, COMPILE_STATUS: 0x8b81,
    getExtension: (name) => (parallel && name === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: COMPLETION } : null),
    createShader: (type) => ({ type, source: "" }),
    shaderSource: (shader, source) => { shader.source = source; },
    getShaderParameter: () => true,
    getShaderInfoLog: () => "ERROR: 0:12: 'drawProp' : too complex",
    createProgram: () => ({ id: ++made, sources: [], linkAt: null, takes: 0, deleted: false }),
    attachShader: (program, shader) => { program.sources.push(shader.source); },
    linkProgram: (program) => { log.push("linkProgram"); program.linkAt = clock.t; program.takes = program.sources.some(big) ? linkMs : 0; },
    getProgramParameter: (program, pname) => {
      if (pname === COMPLETION) return lost ? null : done(program);
      if (pname === LINK_STATUS) { touch("LINK_STATUS", program); return linkOk || !program.sources.some(big); }
      return null;
    },
    getProgramInfoLog: (program) => { touch("getProgramInfoLog", program); return linkOk ? "" : "error X3511: unable to unroll loop"; },
    getUniformLocation: (program, name) => { touch("getUniformLocation", program); return { name }; },
    useProgram: (program) => { if (program) touch("useProgram", program); },
    deleteProgram: (program) => { touch("deleteProgram", program); program.deleted = true; },
    isContextLost: () => lost,
    getParameter: () => "WebGL 2.0 (fake)",
  }, { get: (target, key) => (key in target ? target[key] : typeof key === "string" && /^[A-Z0-9_]+$/.test(key) ? 0 : () => ({})) });
  return proxy;
}
const waits = (gl) => gl.log.filter((row) => row.startsWith("WAITS"));
const clockAt = (t = 0) => { const clock = { t }; return { clock, now: () => clock.t }; };
let n = 0;
const fragment = (name) => `#version 300 es\n// ${name} ${++n}\nvoid main() {}\n`;
const VERTEX = "#version 300 es\nin vec2 aPos;\nvoid main() {}\n";

test("a link that ends inside the give-up is linked; nothing that would wait is asked before it ends", () => {
  const { clock, now } = clockAt();
  const gl = fakeGl({ clock, linkMs: 3000 });
  const link = startLink(gl, VERTEX, fragment("quick"), now);
  assert.equal(link.poll().state, "linking");
  for (const t of [50, 1000, 2500]) { clock.t = t; assert.equal(link.poll().state, "linking", `at ${t} ms`); }
  clock.t = 3000;
  const result = link.poll();
  assert.equal(result.state, "linked");
  assert.ok(result.program);
  assert.deepEqual(waits(gl), [], "no call that waits on the compile");
  assert.equal(gl.log.filter((row) => row === "LINK_STATUS").length, 1, "LINK_STATUS read once, after the compile ended");
  link.release();
  assert.equal(heldLinks(), 0, "a finished program is deleted at once");
  assert.equal(gl.log.at(-1), "deleteProgram");
});

test("a link still compiling at 10 s is slow; released, it is held — never deleted — until its compile ends", () => {
  const { clock, now } = clockAt();
  const gl = fakeGl({ clock, linkMs: 25 * 60_000 }); // the scene shader on D3D11: still compiling after 25 minutes
  const link = startLink(gl, VERTEX, fragment("scene-b"), now);
  clock.t = LINK_GIVE_UP_MS - 200;
  assert.equal(link.poll().state, "linking");
  clock.t = LINK_GIVE_UP_MS;
  assert.equal(link.poll().state, "slow", "the view shows its fallback from here");
  link.release();
  try {
    assert.equal(heldLinks(), 1);
    assert.ok(!gl.log.includes("deleteProgram") && !gl.log.includes("WAITS deleteProgram"), "not deleted while it compiles (that waits on D3D11)");
    clock.t = 60_000; sweepHeld();
    assert.equal(heldLinks(), 1, "still compiling: still held");
  } finally {
    clock.t = 25 * 60_000; sweepHeld();
  }
  assert.equal(heldLinks(), 0, "its compile ended: read, deleted and let go");
  assert.deepEqual(waits(gl), []);
  assert.ok(gl.log.includes("deleteProgram"));
});

test("while a shader's link is slow a second link of it waits without linking; the first links late and is used; then the second begins", () => {
  const { clock, now } = clockAt();
  const source = fragment("region");
  const first = fakeGl({ clock, linkMs: 45_000 }); // the region map on D3D11: ~40-47 s
  const a = startLink(first, VERTEX, source, now);
  clock.t = LINK_GIVE_UP_MS;
  assert.equal(a.poll().state, "slow");
  const second = fakeGl({ clock, linkMs: 5 }); // the same shader again (the browser may have kept the first's result)
  const b = startLink(second, VERTEX, source, now);
  assert.equal(b.poll().state, "linking", "it waits behind the first's compile, its own 10 s running");
  assert.ok(!second.log.includes("linkProgram"), "no second long compile is queued behind the first");
  clock.t = 2 * LINK_GIVE_UP_MS;
  assert.equal(b.poll().state, "slow", "its own give-up: its view shows the fallback");
  assert.ok(!second.log.includes("linkProgram"));
  clock.t = 30_000;
  assert.equal(a.poll().state, "slow");
  assert.equal(b.poll().state, "slow");
  clock.t = 45_000;
  assert.equal(a.poll().state, "linked", "a program that links late is still used");
  clock.t = 46_500;
  assert.equal(b.poll().state, "slow", "begun now that the first has ended");
  assert.ok(second.log.includes("linkProgram"));
  clock.t = 48_000;
  assert.equal(b.poll().state, "linked");
  assert.deepEqual([...waits(first), ...waits(second)], []);
  a.release(); b.release();
  assert.equal(heldLinks(), 0);
});

test("a view mounted again while its program still compiles (React's double mount, a quick switch back) waits behind that compile", () => {
  const { clock, now } = clockAt();
  const source = fragment("battle");
  const first = fakeGl({ clock, linkMs: 40_000 });
  startLink(first, VERTEX, source, now).release(); // unmounted at once: let go unfinished, held
  assert.equal(heldLinks(), 1);
  const second = fakeGl({ clock, linkMs: 5 });
  const b = startLink(second, VERTEX, source, now);
  try {
    clock.t = 5000;
    assert.equal(b.poll().state, "linking", "no fallback before its own 10 s");
    clock.t = LINK_GIVE_UP_MS;
    assert.equal(b.poll().state, "slow");
    assert.ok(!second.log.includes("linkProgram"), "the compile is not started twice");
    clock.t = 40_000; sweepHeld();
    assert.equal(heldLinks(), 0, "the first's compile ended: deleted, the shader free");
    clock.t = 41_000;
    b.poll();
    assert.ok(second.log.includes("linkProgram"));
    clock.t = 42_500;
    assert.equal(b.poll().state, "linked");
  } finally {
    clock.t = 1e9; sweepHeld(); b.release();
  }
  assert.deepEqual([...waits(first), ...waits(second)], []);
  assert.equal(heldLinks(), 0);
});

test("a link that fails says why (the driver's log) and throws nothing; a lost context fails instead of staying slow", () => {
  const { clock, now } = clockAt();
  const gl = fakeGl({ clock, linkMs: 200, linkOk: false });
  const link = startLink(gl, VERTEX, fragment("broken"), now);
  clock.t = 200;
  const result = link.poll();
  assert.equal(result.state, "failed");
  assert.match(result.reason, /X3511/);
  assert.deepEqual(waits(gl), []);
  link.release();
  const lostGl = fakeGl({ clock, linkMs: Infinity });
  const lost = startLink(lostGl, VERTEX, fragment("lost"), now);
  lostGl.lose();
  clock.t += 1000;
  assert.deepEqual(lost.poll(), { state: "failed", reason: "the WebGL context was lost" });
  lost.release();
  assert.equal(heldLinks(), 0);
});

test("without KHR_parallel_shader_compile the link is today's synchronous one", () => {
  const { clock, now } = clockAt();
  const gl = fakeGl({ clock, linkMs: 0, parallel: false });
  const link = startLink(gl, VERTEX, fragment("no-extension"), now);
  assert.equal(link.poll().state, "linked", "settled before the first poll");
  assert.deepEqual(gl.log, ["linkProgram", "LINK_STATUS"]);
});

test("a one-shot sketch waits for its link, and gives up (null sketch) when it is slow or failed", async () => {
  const pause = async () => {};
  const states = (list) => { let i = 0; return () => list[Math.min(i++, list.length - 1)]; };
  assert.equal(await whenLinked(states(["linking", "linking", "linked"]), pause), true);
  assert.equal(await whenLinked(states(["linking", "slow"]), pause), false);
  assert.equal(await whenLinked(states(["failed"]), pause), false);
});

// The scene renderer on the fake context: while its (b) program links nothing touches that program, nothing is drawn,
// and its status says so; released unfinished, the program is held, not deleted.
const coastScene = () => engineSceneState({ snapshot: coastSnapshot("en"), locationId: COAST_IDS.gullhaven, sheet: coastSheet("gullhaven", "en"), pois: coastPois("gullhaven", "en"),
  role: placeRoleOf({ regionMaps: [coastRegionMap("en")] }, COAST_IDS.gullhaven), language: "en" });
const canvasOf = (gl) => ({ width: 300, height: 150, getContext: () => gl });
const rect = { width: 320, height: 192, dpr: 1, x: 0, y: 0, w: 320, h: 192 };
// SHADER_DIET_2: (b) is a chain of passes, each linked through the guard; the chain is linked when every pass is
const composedSources = new Set(scenePasses().map((pass) => pass.fragment));

test("the scene renderer draws once its (b) program has linked", () => {
  const clock = { t: 0 };
  const gl = fakeGl({ clock, linkMs: 0, big: (source) => composedSources.has(source) });
  const renderer = createSceneRenderer(canvasOf(gl), { sketch: true, preserve: true });
  const scene = coastScene();
  renderer.setScene(scene, "b");
  renderer.setRect(rect);
  assert.equal(renderer.status(), "linked");
  assert.equal(renderer.frame(0), scene.key);
  assert.deepEqual(waits(gl), []);
  renderer.destroy();
  assert.equal(heldLinks(), 0);
});

test("while the scene's (b) program compiles the renderer draws nothing, never touches it, and holds it when destroyed", () => {
  const clock = { t: 0 };
  const gl = fakeGl({ clock, linkMs: Infinity, big: (source) => composedSources.has(source) });
  const renderer = createSceneRenderer(canvasOf(gl), { sketch: true, preserve: true });
  renderer.setScene(coastScene(), "b");
  renderer.setRect(rect);
  try {
    assert.equal(renderer.frame(0), null, "no frame while it links");
    assert.equal(renderer.status(), "linking");
    assert.deepEqual(waits(gl), [], "no LINK_STATUS, location, useProgram or delete on the unfinished program");
    renderer.destroy();
    assert.equal(heldLinks(), composedSources.size, "released unfinished: every pass held by the guard");
    assert.deepEqual(waits(gl), []);
  } finally {
    clock.t = Infinity; // the compile ends (in the fake) and the sweep lets the program go
    sweepHeld();
  }
  assert.equal(heldLinks(), 0);
  assert.deepEqual(waits(gl), []);
});

test("the place lifecycle never stays stuck: each idle step ends in done(), and the sketches wait for their link", () => {
  const lifecycle = read("src/components/play-surface/use-place-lifecycle.ts");
  const idles = lifecycle.split("idle(() => void (async () => {").slice(1);
  assert.equal(idles.length, 2, "the place sketch and the map sketch");
  for (const body of idles) assert.match(body.split("\n  }, [")[0], /\}\)\(\)\.catch\(\(\) => stamp\([^)]*\)\)\.finally\(done\)\);/);
  assert.equal((lifecycle.match(/await drawSketch\(/g) ?? []).length, 2);
  assert.equal((lifecycle.match(/await drawMapSketch\(/g) ?? []).length, 1);
  assert.equal((lifecycle.match(/await whenLinked\(renderer\.status\)/g) ?? []).length, 2);
  // the big programs go through the guard; none is linked and read synchronously any more
  for (const [file, big] of [["scene-renderer.ts", "linkPasses(gl, SCENE_VERTEX, PASSES.map((row) => row.fragment))"], ["region-renderer.ts", "linkPasses(gl, SCENE_VERTEX, PASSES.map((row) => row.fragment))"],
    ["battle-renderer.ts", "linkPasses(gl, VERTEX, PASSES.map((row) => row.fragment))"], ["effects-room.ts", "linkPasses(gl, VERTEX, PASSES.map((row) => row.fragment))"]]) {
    const source = read(`src/lib/live2d-gl/${file}`);
    assert.ok(source.includes(big), `${file} links its big program through the guard`);
    assert.ok(!/deleteProgram\(program\)/.test(source), `${file} never deletes its big program itself`);
  }
  assert.ok(!read("src/lib/live2d-gl/effects-room.ts").includes("LINK_STATUS"));
});
