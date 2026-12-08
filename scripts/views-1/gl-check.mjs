#!/usr/bin/env node
// VIEWS_1 Part 2 item 5: the GL check the owner's machine runs on its real GPU (`npm run gl:check`).
//
// After VIEWS_1 a painted place shows its painting as a still <img>: the composed scene program is not linked there.
// The GL that remains — the sketch (scene (b), before the painting lands), the Map tab and the fight's top-down (the
// battle program), the fight's room view (the room program) and the region/town map (the region program) — is linked
// here, one program at a time, each in its own canvas, exactly as the app links it (the renderers of src/lib/live2d-gl
// with the hotfix's link guard: KHR_parallel_shader_compile, the 10 s give-up after which the page shows its fallback
// frame). For each program: the backend the browser drew with, the link time, whether the 10 s fallback would have
// shown, and a pixel read-back of the first drawn frame (how much of it is drawn, how many colours) — a blank or
// one-colour frame is a failure.
//
// No app server, no database, no key: the renderer modules are served to the browser straight from src/ (TypeScript
// transpiled on the fly); the states are the app's synthetic preview states. Nothing leaves the machine.
//
//   npm run gl:check                       Edge on Windows (the D3D11 backend the owner's browser uses), else Chrome/Chromium
//   npm run gl:check -- --angle=vulkan     the same with ANGLE over Vulkan (or d3d11, gl, swiftshader)
//   npm run gl:check -- --cap=300          wait up to 300 s for one program's link (default 180)
//   npm run gl:check -- --only=battle,region   some programs only
//   npm run gl:check -- --out=docs/runs/gl-check.json
// Playwright: the project's own, else PLAYWRIGHT_MODULE, else `npm i --no-save playwright-core` once (it uses the
// browser already installed; nothing is downloaded). BROWSER_PATH picks a browser executable by hand.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { arch, cpus, platform, release } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(ROOT, "src");
const arg = (name, fallback) => { const row = process.argv.find((value) => value.startsWith(`--${name}=`)); return row ? row.slice(name.length + 3) : fallback; };
const CAP_S = Math.max(15, Number(arg("cap", "180")) || 180);
const ANGLE = arg("angle", "");
const ONLY = arg("only", "") ? new Set(arg("only", "").split(",")) : null;
const OUT = arg("out", "");
const HEADED = process.argv.includes("--headed");

// ---- the states, built in Node with the app's own builders (the «@/» alias and extensionless imports resolved to src) ----
registerHooks({
  resolve(specifier, context, next) {
    const local = specifier.startsWith("@/") ? path.join(SRC, specifier.slice(2))
      : (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) ? path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier) : null;
    if (local && !/\.(ts|tsx|mjs|js|json)$/.test(local)) for (const end of [".ts", ".tsx", "/index.ts"]) if (existsSync(local + end)) return next(pathToFileURL(local + end).href, context);
    if (local && specifier.startsWith("@/")) return next(pathToFileURL(local).href, context);
    return next(specifier, context);
  },
});
const { sceneGlStates } = await import(pathToFileURL(path.join(SRC, "components/live2d/engine/scene-states.ts")).href);
const { regionGlStates } = await import(pathToFileURL(path.join(SRC, "components/live2d/engine/region-states.ts")).href);
const { innSequence, INN_PROJECTION } = await import(pathToFileURL(path.join(SRC, "components/live2d/engine/gl-battle-inn.ts")).href);
const { placeTopDown } = await import(pathToFileURL(path.join(SRC, "lib/live2d-gl/place-top-down.ts")).href);

const sketch = { ...sceneGlStates("en")[0].state, picture: null };
const inn = innSequence("en");
const step = inn[inn.length - 1];
const battle = { ...step.battle, painting: null };
const place = placeTopDown({ scene: sketch, language: "en" }).state;
const region = { ...regionGlStates("en")[0].state, painting: null };
const PROGRAMS = [
  { name: "battle", what: "the fight's top-down (battle program)", kind: "battle", state: battle },
  { name: "place-map", what: "the Map tab: the place from above (battle program, its own canvas)", kind: "battle", state: place },
  { name: "room", what: "the fight's room view (room program)", kind: "room", people: step.people, effects: step.effects, projection: INN_PROJECTION },
  { name: "region", what: "the Town / Region tab's map (region program)", kind: "region", state: region },
  { name: "sketch", what: "the scene's sketch before the painting lands (composed scene program, scene (b))", kind: "scene", state: sketch },
].filter((row) => !ONLY || ONLY.has(row.name));

// ---- the browser ----
const playwright = await (async () => {
  for (const spec of [process.env.PLAYWRIGHT_MODULE && pathToFileURL(path.join(process.env.PLAYWRIGHT_MODULE, "index.mjs")).href, "playwright", "playwright-core"].filter(Boolean)) {
    try { return await import(spec); } catch { /* the next */ }
  }
  console.error("Playwright is not installed here. Run once:  npm i --no-save playwright-core   (it uses the browser already on this machine)");
  process.exit(2);
})();
const chromium = playwright.chromium ?? playwright.default?.chromium;
const args = ["--ignore-gpu-blocklist", "--enable-gpu", "--enable-unsafe-swiftshader", ...(ANGLE ? [`--use-angle=${ANGLE}`] : [])];
async function launch() {
  if (process.env.BROWSER_PATH) return chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: !HEADED, args });
  const tries = platform() === "win32" ? ["msedge", "chrome", null] : [null, "chrome", "msedge"];
  let last;
  for (const channel of tries) {
    try { return await chromium.launch({ ...(channel ? { channel } : {}), headless: !HEADED, args }); } catch (error) { last = error; }
  }
  throw last;
}
const browser = await launch();
const ts = (await import("typescript")).default;
const ORIGIN = "http://gl-check.local";
const MIME = "text/javascript; charset=utf-8";
const served = new Map();
function module(file) {
  if (served.has(file)) return served.get(file);
  const source = readFileSync(file, "utf8");
  let out = ts.transpileModule(source, { fileName: file, compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  // the app's alias and its extensionless imports, as URLs under /src
  out = out.replace(/(from\s+|import\s*\(\s*)(["'])@\/([^"']+)\2/g, (_, lead, q, rest) => `${lead}${q}/src/${rest}${q}`);
  served.set(file, out);
  return out;
}
const HARNESS = `<!doctype html><meta charset="utf-8"><title>gl-check</title><body style="margin:0;background:#222">
<script type="module">
import { createSceneRenderer, sceneRect, sceneModel } from "/src/lib/live2d-gl/scene-renderer.ts";
import { createBattleRenderer } from "/src/lib/live2d-gl/battle-renderer.ts";
import { gridLayout } from "/src/lib/live2d-gl/layout.ts";
import { createRegionRenderer, regionRect } from "/src/lib/live2d-gl/region-renderer.ts";
import { createRoomRenderer } from "/src/lib/live2d-gl/effects-room.ts";
import { LINK_GIVE_UP_MS } from "/src/lib/live2d-gl/link-guard.ts";
const W = 640, H = 400;
function backend() {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return { webgl2: false };
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return { webgl2: true, renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: info ? gl.getParameter(info.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), parallelCompile: !!gl.getExtension("KHR_parallel_shader_compile"),
    version: gl.getParameter(gl.VERSION) };
}
// the frame just drawn, read back in the same task (the drawing buffer is still there): how much of it is drawn and how varied
function readBack(canvas) {
  const gl = canvas.getContext("webgl2");
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let drawn = 0, sum = [0, 0, 0]; const colours = new Set();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] > 8 && (px[i] + px[i + 1] + px[i + 2]) > 12) drawn++;
    sum[0] += px[i]; sum[1] += px[i + 1]; sum[2] += px[i + 2];
    if ((i / 4) % 7 === 0) colours.add((px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | (px[i + 2] >> 4));
  }
  const n = w * h;
  return { width: w, height: h, drawnShare: +(drawn / n).toFixed(3), colours: colours.size, mean: sum.map((v) => Math.round(v / n)) };
}
window.backend = backend;
window.check = async (spec, capMs) => {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:" + W + "px;height:" + H + "px;display:block";
  document.body.replaceChildren(canvas);
  canvas.width = W; canvas.height = H;
  let r, draw;
  const t0 = performance.now();
  if (spec.kind === "scene") {
    r = createSceneRenderer(canvas, { preserve: true });
    r.setScene(spec.state, "b"); r.setRect(sceneRect(spec.state, "b", sceneModel(spec.state, "b").composed, W, H, 1));
    draw = (t) => r.frame(t);
  } else if (spec.kind === "battle") {
    r = createBattleRenderer(canvas);
    r.setState(spec.state); r.setLayout(gridLayout(W, H, 1, spec.state.grid.cols, spec.state.grid.rows)); r.setReduced(true);
    draw = (t) => r.frame(t);
  } else if (spec.kind === "region") {
    r = createRegionRenderer(canvas, { preserve: true });
    r.setState(spec.state); r.setRect(regionRect(W, H, 1)); r.setReducedMotion(true);
    draw = (t) => r.frame(t);
  } else {
    r = createRoomRenderer(canvas, null);
    r.setReduced(true); r.setEffectClock(0); r.setPeople(spec.people, spec.effects, spec.projection, W / H);
    r.setRect({ width: W, height: H, x: 0, y: 0, w: W, h: H });
    draw = (t) => { const out = r.frame(t, true); return out.figures > 0 ? "room" : null; };
  }
  if (!r) return { ok: false, error: "the renderer could not start (no WebGL2)" };
  const created = performance.now() - t0;
  let status = r.status(), slowAt = null, linkedAt = null, drawnAt = null, frames = 0, pixels = null;
  while (performance.now() - t0 < capMs) {
    await new Promise((done) => requestAnimationFrame(done));
    const now = performance.now() - t0;
    status = r.status();
    if (status === "slow" && slowAt === null) slowAt = now;
    if (status === "failed") break;
    if (status !== "linked") continue;
    if (linkedAt === null) linkedAt = now;
    const key = draw(now / 1000);
    frames++;
    if (key) { drawnAt = performance.now() - t0; pixels = readBack(canvas); break; }
    if (frames > 600) break;
  }
  const result = { status, createdMs: Math.round(created), linkMs: linkedAt === null ? null : Math.round(linkedAt), fallbackShown: slowAt !== null || linkedAt === null || linkedAt > LINK_GIVE_UP_MS,
    firstFrameMs: drawnAt === null ? null : Math.round(drawnAt), pixels };
  // a program still compiling is never deleted (the hotfix: on D3D11 that waits for the whole compile)
  if (status === "linked" || status === "failed") r.destroy();
  return result;
};
window.ready = true;
</script>`;

const rows = [];
const started = new Date().toISOString();
let backend = null;
for (const program of PROGRAMS) {
  // each program in a page of its own (a link still compiling past the cap stays in its page, never waits for the next)
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error.message ?? error).slice(0, 300)));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text().slice(0, 300)); });
  await page.route(`${ORIGIN}/**`, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/" || url.pathname === "/index.html") return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: HARNESS });
    if (url.pathname.startsWith("/src/")) {
      let file = path.join(ROOT, decodeURIComponent(url.pathname));
      if (!/\.(ts|tsx)$/.test(file)) file = [".ts", ".tsx", "/index.ts"].map((end) => file + end).find((name) => existsSync(name)) ?? file;
      if (!file.startsWith(SRC) || !existsSync(file)) return route.fulfill({ status: 404, body: "not found" });
      return route.fulfill({ status: 200, contentType: MIME, body: module(file) });
    }
    return route.fulfill({ status: 404, body: "not found" });
  });
  await page.goto(`${ORIGIN}/index.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 60_000 });
  backend ??= await page.evaluate(() => window.backend());
  process.stdout.write(`${program.name.padEnd(10)} ${program.what} … `);
  const result = await page.evaluate(([spec, cap]) => window.check(spec, cap), [program, CAP_S * 1000]).catch((error) => ({ status: "error", error: String(error.message ?? error).slice(0, 300) }));
  // the room view is a transparent layer over the scene (its figures and effects only): drawn where the people stand
  const least = program.kind === "room" ? 0.01 : 0.5;
  const ok = result.status === "linked" && !!result.pixels && result.pixels.drawnShare >= least && result.pixels.colours >= 6;
  rows.push({ program: program.name, what: program.what, ok, ...result, errors: errors.slice(0, 5) });
  console.log(ok ? "PASS" : "FAIL", JSON.stringify({ created: result.createdMs, link: result.linkMs === null ? `> ${CAP_S} s (still compiling)` : `${(result.linkMs / 1000).toFixed(2)} s`,
    fallback10s: result.fallbackShown, firstFrame: result.firstFrameMs, pixels: result.pixels, status: result.status, ...(errors.length ? { errors: errors.slice(0, 2) } : {}) }));
  // a link past the cap is left to finish in its page: closing it could wait on the compile
  if (result.status === "linked" || result.status === "failed") await page.close().catch(() => {});
}
const report = { at: started, machine: { platform: platform(), release: release(), arch: arch(), cpu: cpus()[0]?.model ?? null },
  browser: `${browser.browserType?.().name?.() ?? "chromium"} ${browser.version()}`, angle: ANGLE || "default", backend, capSeconds: CAP_S, giveUpSeconds: 10, programs: rows,
  ok: rows.every((row) => row.ok) };
console.log(`\nbackend: ${backend?.renderer ?? "no WebGL2"} · parallel compile: ${backend?.parallelCompile ? "yes" : "no"} · ${report.ok ? "all programs PASS" : "some programs FAIL"}`);
if (/swiftshader/i.test(backend?.renderer ?? "")) console.log("note: SwiftShader is software drawing — its numbers are not a real GPU's.");
const out = OUT || path.join(ROOT, "docs", "runs", `gl-check-${new Date().toISOString().slice(0, 10)}.json`);
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
console.log(`written: ${path.relative(ROOT, out)}`);
await browser.close().catch(() => {});
process.exit(report.ok ? 0 : 1);
