// ENGINE_2D_0: the headless check, the same for the three renderers.
//   node scripts/engine/check-engine-preview.mjs <base-url> <godot|summer|gl> <out-dir>
// The scene loads (the renderer acks the state it drew), a state update redraws
// (another round, another key acked), a click on a legal cell yields the intent in
// the action box, word for word. Measures cold and warm load (to the first drawn
// frame) and the bytes on the wire; screenshots at 2x for the report, one phone.
// Writes <out-dir>/<renderer>-check.json. Synthetic preview only; nothing is sent.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// Playwright as installed on the machine (not a project dependency).
const { chromium } = createRequire(import.meta.url)("playwright");

const [base = "http://127.0.0.1:3107", renderer = "godot", outDir = "docs/runs/engine-2d-0"] = process.argv.slice(2);
const url = (state) => renderer === "gl" ? `${base}/preview/live2d/gl?state=${state}` : `${base}/preview/live2d/engine?renderer=${renderer}&state=${state}`;
mkdirSync(outDir, { recursive: true });
const result = { renderer, base, at: new Date().toISOString(), steps: [], errors: [] };
const step = (name, ok, detail = {}) => { result.steps.push({ name, ok, ...detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}`, JSON.stringify(detail)); };

const browser = await chromium.launch({ args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan"] });
result.browser = `chromium ${browser.version()}`;

async function drawnOf(page, timeout = 90_000) {
  await page.waitForFunction(() => { const m = document.querySelector("main[data-state-key]"); return m && m.dataset.drawnKey && m.dataset.drawnKey === m.dataset.stateKey; }, null, { timeout });
  return page.evaluate(() => { const m = document.querySelector("main[data-state-key]"); return { key: m.dataset.stateKey, firstDrawMs: Number(m.dataset.firstDrawMs) || null, ready: m.dataset.ready }; });
}
function wire(page) {
  const rows = [];
  page.on("requestfinished", async (request) => {
    try { const sizes = await request.sizes(); const response = await request.response(); rows.push({ url: request.url(), status: response?.status() ?? 0, bytes: sizes.responseBodySize + sizes.responseHeadersSize, encoding: (await response?.allHeaders())?.["content-encoding"] ?? "" }); } catch { /* ignore */ }
  });
  return rows;
}
const sum = (rows) => rows.reduce((total, row) => total + Math.max(0, row.bytes), 0);
const big = (rows) => rows.filter((row) => row.bytes > 50_000).map((row) => ({ path: new URL(row.url).pathname, status: row.status, bytes: row.bytes, encoding: row.encoding }));

// Cold: a fresh context, empty cache. Then warm: the same context, reloaded.
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();
page.on("console", (message) => { if (message.type() === "error") result.errors.push(message.text().slice(0, 300)); });
page.on("pageerror", (error) => result.errors.push(String(error).slice(0, 300)));
// Anything the page or the engine asks of a host other than our server.
result.offsite = [];
const own = new URL(base).host;
context.on("request", (request) => { try { const u = new URL(request.url()); if (/^https?:|^wss?:/.test(u.protocol) && u.host !== own) result.offsite.push(`${request.method()} ${u.host}${u.pathname}`); } catch { /* data:, blob: */ } });
const coldRows = wire(page);
let t0 = Date.now();
await page.goto(url("ford-1"), { waitUntil: "domcontentloaded" });
// An engine in an iframe: the moment its loader removes the status overlay (the engine has started).
if (renderer !== "gl") {
  const started = (async () => {
    const handle = await page.waitForSelector("iframe", { timeout: 30_000 });
    const frame = await handle.contentFrame();
    await frame.waitForFunction(() => document.readyState !== "loading" && !document.getElementById("status"), null, { timeout: 90_000 });
    return Date.now() - t0;
  })();
  result.engineStart = { cold: await started.catch((error) => String(error).slice(0, 120)) };
}
try {
  const first = await drawnOf(page);
  result.cold = { toFirstDrawMs: Date.now() - t0, pageFirstDrawMs: first.firstDrawMs, bytes: sum(coldRows), requests: coldRows.length, large: big(coldRows) };
  step("loads and draws the state it was sent", true, { key: first.key, engine: first.ready, ms: result.cold.toFirstDrawMs });
} catch (error) {
  step("loads and draws the state it was sent", false, { error: String(error).slice(0, 200) });
}
result.gpu = await page.evaluate(() => ({ webgpu: "gpu" in navigator, webgl2: !!document.createElement("canvas").getContext("webgl2"), dpr: devicePixelRatio, ua: navigator.userAgent }));
if (result.gpu.webgpu) result.gpu.adapter = await page.evaluate(async () => { try { const a = await navigator.gpu.requestAdapter(); return a ? "adapter" : "no adapter"; } catch (e) { return String(e).slice(0, 120); } });
await page.screenshot({ path: path.join(outDir, `${renderer}-ford-1.png`) });

// A state update redraws: another round goes in, its key comes back.
const before = await page.evaluate(() => document.querySelector("main[data-state-key]").dataset.drawnKey);
await page.click('button[data-state="lair-2"]');
try {
  const after = await drawnOf(page, 30_000);
  step("a state update redraws", after.key !== before, { from: before, to: after.key });
} catch (error) { step("a state update redraws", false, { error: String(error).slice(0, 200) }); }
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, `${renderer}-lair-2.png`) });

// A click on a legal cell yields the intent, word for word.
const geometry = await page.evaluate(() => {
  const stage = document.querySelector("[data-reach]"); const r = stage.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, cols: Number(stage.dataset.cols), rows: Number(stage.dataset.rows), reach: JSON.parse(stage.dataset.reach), dpr: devicePixelRatio };
});
if (!geometry.reach.length) step("a click on a legal cell yields the intent", false, { error: "no legal moves in lair-2" });
else {
  // The renderers centre the grid: cell = floor(min(W/cols, H/rows)) in device pixels.
  const W = geometry.width * geometry.dpr, H = geometry.height * geometry.dpr;
  const cellPx = Math.floor(Math.min(W / geometry.cols, H / geometry.rows));
  const ox = Math.floor((W - geometry.cols * cellPx) / 2), oy = Math.floor((H - geometry.rows * cellPx) / 2);
  const [x, y, expected] = geometry.reach.find(([, , text]) => /клетку|cell/.test(text)) ?? geometry.reach[0];
  const px = geometry.left + (ox + (x + 0.5) * cellPx) / geometry.dpr, py = geometry.top + (oy + (y + 0.5) * cellPx) / geometry.dpr;
  await page.mouse.move(px, py);
  await page.waitForTimeout(150);
  await page.mouse.click(px, py);
  try {
    await page.waitForFunction(() => document.querySelector('[data-testid="action-box"]').value.length > 0, null, { timeout: 10_000 });
    const got = await page.$eval('[data-testid="action-box"]', (el) => el.value);
    step("a click on a legal cell yields the intent", got === expected, { cell: [x, y], expected, got });
  } catch (error) { step("a click on a legal cell yields the intent", false, { cell: [x, y], expected, error: String(error).slice(0, 200) }); }
  await page.screenshot({ path: path.join(outDir, `${renderer}-lair-2-intent.png`) });
}

// A click on a cell that is not a legal move writes nothing.
await page.fill('[data-testid="action-box"]', "");
{
  const W = geometry.width * geometry.dpr, H = geometry.height * geometry.dpr;
  const cellPx = Math.floor(Math.min(W / geometry.cols, H / geometry.rows));
  const ox = Math.floor((W - geometry.cols * cellPx) / 2), oy = Math.floor((H - geometry.rows * cellPx) / 2);
  const legal = new Set(geometry.reach.map(([x, y]) => `${x},${y}`));
  let cell = null;
  for (let yy = geometry.rows - 1; yy >= 0 && !cell; yy--) for (let xx = geometry.cols - 1; xx >= 0 && !cell; xx--) if (!legal.has(`${xx},${yy}`)) cell = [xx, yy];
  await page.mouse.click(geometry.left + (ox + (cell[0] + 0.5) * cellPx) / geometry.dpr, geometry.top + (oy + (cell[1] + 0.5) * cellPx) / geometry.dpr);
  await page.waitForTimeout(500);
  const got = await page.$eval('[data-testid="action-box"]', (el) => el.value);
  step("a click on an illegal cell writes nothing", got === "", { cell, got });
}

// Warm: the same context reloads (HTTP cache, 304s).
const warmRows = wire(page);
t0 = Date.now();
await page.reload({ waitUntil: "domcontentloaded" });
if (renderer !== "gl") {
  try {
    const frame = await (await page.waitForSelector("iframe", { timeout: 30_000 })).contentFrame();
    await frame.waitForFunction(() => document.readyState !== "loading" && !document.getElementById("status"), null, { timeout: 90_000 });
    result.engineStart.warm = Date.now() - t0;
  } catch (error) { result.engineStart.warm = String(error).slice(0, 120); }
}
try { await drawnOf(page); result.warm = { toFirstDrawMs: Date.now() - t0, bytes: sum(warmRows), requests: warmRows.length, large: big(warmRows) }; }
catch (error) { result.warm = { error: String(error).slice(0, 200) }; }
await context.close();

// Phone, 390 px wide.
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const small = await phone.newPage();
await small.goto(url("lair-2"), { waitUntil: "domcontentloaded" });
try { await drawnOf(small); } catch { /* the screenshot shows what loaded */ }
await small.waitForTimeout(300);
await small.screenshot({ path: path.join(outDir, `${renderer}-phone.png`) });
await phone.close();
await browser.close();

result.pass = result.steps.length === 4 && result.steps.every((row) => row.ok);
writeFileSync(path.join(outDir, `${renderer}-check.json`), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ pass: result.pass, cold: result.cold && { ms: result.cold.toFirstDrawMs, bytes: result.cold.bytes }, warm: result.warm && { ms: result.warm.toFirstDrawMs, bytes: result.warm.bytes }, engineStart: result.engineStart, gpu: result.gpu, errors: result.errors.slice(0, 5), offsite: result.offsite }, null, 1));
process.exit(result.pass ? 0 : 1);
