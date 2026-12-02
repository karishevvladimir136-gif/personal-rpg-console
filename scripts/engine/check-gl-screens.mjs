// ENGINE_2D_1 Part 6: the headless checks of ENGINE_2D_0 extended to our renderer's
// new screens — the scene (a, b), the region map with its town scale — and the battle
// map's phone behaviour (Part 5).
//   node scripts/engine/check-gl-screens.mjs <base-url> <scene-a|scene-b|region|battle|scene-painted|battle-tiles|scene-3c> <out-dir> [cold-runs]
// Desktop: the state goes in and its key comes back drawn; another state redraws; a
// click on a hotspot puts its exact words in the action box; a click elsewhere writes
// nothing; (region) a settlement's map opens from its mark and the breadcrumb leads
// back. Phone 390 px: every label ≥ 13 px and off every token; a two-finger pinch
// zooms; a tap still picks when zoomed; a one-finger drag pans and writes nothing.
// Cold loads (fresh context, empty cache) to the first drawn state, and one warm reload.
// Writes <out-dir>/<route>-check.json. Synthetic preview only; nothing is sent.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", route = "scene-a", outDir = "docs/runs/engine-2d-1", coldRuns = "3"] = process.argv.slice(2);
const ROUTES = {
  "scene-a": { path: "scene-gl?variant=a", first: "inn-night-clear", next: "mine-day-rain" },
  "scene-b": { path: "scene-gl?variant=b", first: "inn-night-clear", next: "mine-day-rain" },
  region: { path: "region-gl", first: "region", next: "region-road" },
  battle: { path: "gl", first: "ford-1", next: "lair-2" },
  // ENGINE_2D_2: scene (a) over the paintings made from the sketches; the battle map drawn with the tile library
  "scene-painted": { path: "scene-gl?variant=a&set=painted&model=nano", first: "inn-night-clear", next: "mine-day-rain" },
  "battle-tiles": { path: "gl?tiles=1", first: "ford-1", next: "lair-2" },
  // ENGINE_2D_3C: scene (a) over every candidate painting, hotspots placed by the ruler, lost things drawn by (b) on top
  "scene-3c": { path: "scene-gl?variant=a&set=3c", first: "inn-A-gpt", next: "hall-B-nano" },
};
const spec = ROUTES[route];
if (!spec) throw new Error(`unknown route ${route}`);
const url = (state) => `${base}/preview/live2d/${spec.path}${spec.path.includes("?") ? "&" : "?"}state=${state}`;
mkdirSync(outDir, { recursive: true });
const result = { route, base, at: new Date().toISOString(), steps: [], errors: [], cold: [], offsite: [] };
const step = (name, ok, detail = {}) => { result.steps.push({ name, ok, ...detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}`, JSON.stringify(detail).slice(0, 300)); };
const browser = await chromium.launch();
result.browser = `chromium ${browser.version()}`;
const own = new URL(base).host;

async function drawn(page, timeout = 120_000) {
  await page.waitForFunction(() => { const m = document.querySelector("main[data-state-key]"); return m && m.dataset.drawnKey && m.dataset.drawnKey === m.dataset.stateKey; }, null, { timeout });
  return page.evaluate(() => document.querySelector("main[data-state-key]").dataset.stateKey);
}
const stage = (page) => page.evaluate(() => {
  const wrap = document.querySelector("[data-picks]"); const r = wrap.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, picks: JSON.parse(wrap.dataset.picks || "[]"), tokens: JSON.parse(wrap.dataset.tokens || "[]") };
});
const action = (page) => page.$eval('[data-testid="action-box"]', (el) => el.value);
// Cleared without focusing it: focusing scrolls the page (smoothly), and the stage would move under the next click.
const clearAction = (page) => page.evaluate(() => {
  const box = document.querySelector('[data-testid="action-box"]');
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(box, "");
  box.dispatchEvent(new Event("input", { bubbles: true }));
});
const wire = (page) => { const rows = []; page.on("requestfinished", async (request) => { try { const sizes = await request.sizes(); rows.push(sizes.responseBodySize + sizes.responseHeadersSize); } catch { /* ignore */ } }); return rows; };
const watch = (context, page) => {
  page.on("pageerror", (error) => result.errors.push(String(error).slice(0, 300)));
  page.on("console", (message) => { if (message.type() === "error") result.errors.push(message.text().slice(0, 300)); });
  context.on("request", (request) => { try { const u = new URL(request.url()); if (/^https?:|^wss?:/.test(u.protocol) && u.host !== own) result.offsite.push(`${request.method()} ${u.host}${u.pathname}`); } catch { /* data:, blob: */ } });
};
/** A point of the stage that is no hotspot: the cell / spot farthest from every pick. */
function emptyPoint(s) {
  let best = null;
  for (let y = 0.1; y < 0.95; y += 0.05) for (let x = 0.05; x < 0.8; x += 0.05) {
    const px = x * s.width, py = y * s.height;
    const d = Math.min(...s.picks.map(([a, b]) => Math.hypot(a - px, b - py)), Infinity);
    if (!best || d > best.d) best = { x: px, y: py, d };
  }
  return best;
}

// Cold loads: a fresh context each, empty cache — navigation to the renderer's ack of the state it drew.
for (let run = 0; run < Number(coldRuns); run++) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  watch(context, page);
  const rows = wire(page);
  const t0 = Date.now();
  await page.goto(url(spec.first), { waitUntil: "domcontentloaded" });
  try { await drawn(page); result.cold.push({ toFirstDrawMs: Date.now() - t0, bytes: rows.reduce((a, b) => a + Math.max(0, b), 0), requests: rows.length }); }
  catch (error) { result.cold.push({ error: String(error).slice(0, 160) }); }
  await context.close();
}
console.log("cold", JSON.stringify(result.cold));

// Desktop.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  watch(context, page);
  await page.goto(url(spec.first), { waitUntil: "domcontentloaded" });
  try { const key = await drawn(page); step("loads and draws the state it was sent", true, { key }); } catch (error) { step("loads and draws the state it was sent", false, { error: String(error).slice(0, 200) }); }
  const before = await page.evaluate(() => document.querySelector("main[data-state-key]").dataset.drawnKey);
  await page.$eval(`button[data-state="${spec.next}"]`, (button) => button.click());
  try { const key = await drawn(page, 60_000); step("a state update redraws", key !== before, { from: before, to: key }); } catch (error) { step("a state update redraws", false, { error: String(error).slice(0, 200) }); }
  await page.waitForTimeout(300);
  await clearAction(page);
  let s = await stage(page);
  if (!s.picks.length) step("a click on a hotspot yields its intent", false, { error: "nothing clickable" });
  else {
    const [x, y, expected] = s.picks[Math.floor(s.picks.length / 2)];
    await page.mouse.move(s.left + x, s.top + y); await page.waitForTimeout(120);
    await page.mouse.click(s.left + x, s.top + y);
    try { await page.waitForFunction(() => document.querySelector('[data-testid="action-box"]').value.length > 0, null, { timeout: 10_000 }); } catch { /* checked below */ }
    const got = await action(page);
    step("a click on a hotspot yields its intent", got === expected, { at: [x, y], expected, got });
    await page.screenshot({ path: path.join(outDir, `check-${route}-intent.jpg`), type: "jpeg", quality: 82 });
  }
  await clearAction(page);
  s = await stage(page);
  const empty = emptyPoint(s);
  await page.mouse.click(s.left + empty.x, s.top + empty.y);
  await page.waitForTimeout(500);
  step("a click elsewhere writes nothing", (await action(page)) === "", { at: [Math.round(empty.x), Math.round(empty.y)], got: await action(page) });
  if (route === "region") {
    // Amendment 1: a settlement's map opens from its mark; the breadcrumb leads back.
    await page.$eval('button[data-state="region"]', (button) => button.click());
    await drawn(page);
    s = await stage(page);
    const target = s.picks.find(([, , text]) => /Greywater|Грейуотер\./.test(text) && !/Mine|шахт/.test(text));
    await page.mouse.click(s.left + target[0], s.top + target[1]);
    let opened = false, back = false, town = null;
    try {
      await page.waitForSelector("button[data-open]", { timeout: 5000 });
      await page.click("button[data-open]");
      town = await drawn(page, 60_000);
      opened = await page.evaluate(() => document.querySelectorAll("[data-crumb]").length === 1 && document.querySelector('button[data-state="town-greywater"]').getAttribute("aria-pressed") === "true");
      await page.screenshot({ path: path.join(outDir, "check-region-town-opened.jpg"), type: "jpeg", quality: 82 });
      await page.click('[data-crumb="region"]');
      await drawn(page, 60_000);
      back = await page.evaluate(() => document.querySelector('button[data-state="region"]').getAttribute("aria-pressed") === "true");
    } catch (error) { result.errors.push(String(error).slice(0, 200)); }
    step("a settlement's map opens from its mark; the breadcrumb leads back", opened && back, { intent: await action(page), town, opened, back });
  }
  // Warm: the same context reloads.
  const rows = wire(page);
  const t0 = Date.now();
  await page.reload({ waitUntil: "domcontentloaded" });
  try { await drawn(page); result.warm = { toFirstDrawMs: Date.now() - t0, bytes: rows.reduce((a, b) => a + Math.max(0, b), 0), requests: rows.length }; } catch (error) { result.warm = { error: String(error).slice(0, 160) }; }
  await context.close();
}

// Phone, 390 px (Part 5).
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  watch(context, page);
  await page.goto(url(spec.first), { waitUntil: "domcontentloaded" });
  await drawn(page);
  await page.waitForTimeout(300);
  const labelCheck = () => page.evaluate(() => {
    const wrap = document.querySelector("[data-picks]"); const w = wrap.getBoundingClientRect();
    const tokens = JSON.parse(wrap.dataset.tokens || "[]");
    const labels = [...wrap.querySelectorAll("[data-label]")].map((el) => { const r = el.getBoundingClientRect(); return { text: el.textContent, px: parseFloat(getComputedStyle(el).fontSize), left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height }; });
    const hit = (a, [l, t, ww, hh]) => a.left < l + ww && l < a.left + a.width && a.top < t + hh && t < a.top + a.height;
    return { labels: labels.length, small: labels.filter((row) => row.px < 13).map((row) => row.text), covering: labels.filter((row) => tokens.some((token) => hit(row, token))).map((row) => row.text), tokens: tokens.length };
  });
  const atStart = await labelCheck();
  step("phone: every label ≥ 13 px and none covers a token", atStart.small.length === 0 && atStart.covering.length === 0, atStart);
  await page.screenshot({ path: path.join(outDir, `check-${route}-phone.jpg`), type: "jpeg", quality: 82 });
  // ENGINE_2D_3C: the gestures need the stage on screen — a page with a long list of states (?set=3c: 31) puts its middle
  // below a phone's first screen, where a touch reaches nothing
  await page.evaluate(() => document.querySelector("[data-picks]").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  // MERGE_PLAY_2: after the phone screenshot the page can still be settling (a slow software-GL frame of the (b) scene):
  // scroll again until the stage's centre is the stage itself (not the «ways out» row below it), then measure.
  for (let i = 0; i < 10; i++) {
    const onStage = await page.evaluate(() => { const w = document.querySelector("[data-picks]"); const r = w.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!el && w.contains(el); });
    if (onStage) break;
    await page.evaluate(() => document.querySelector("[data-picks]").scrollIntoView({ block: "center" }));
    await page.waitForTimeout(500);
  }
  const s = await stage(page);
  const cx = s.left + s.width / 2, cy = s.top + s.height / 2;
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 4, radiusY: 4, force: 1 })) });
  await touch("touchStart", [[cx - 25, cy], [cx + 25, cy]]);
  for (let i = 1; i <= 10; i++) { await touch("touchMove", [[cx - 25 - i * 3, cy], [cx + 25 + i * 3, cy]]); await page.waitForTimeout(16); } // 50 → 110 px: about 2.2×
  await touch("touchEnd", []);
  await page.waitForTimeout(400);
  const zoom = await page.$eval("[data-zoom]", (el) => Number(el.dataset.zoom));
  step("phone: a two-finger pinch zooms", zoom > 1.5, { zoom });
  await page.waitForTimeout(300);
  const zoomed = await labelCheck();
  step("phone: zoomed, every label ≥ 13 px and none covers a token", zoomed.small.length === 0 && zoomed.covering.length === 0, zoomed);
  await page.screenshot({ path: path.join(outDir, `check-${route}-phone-zoomed.jpg`), type: "jpeg", quality: 82 });
  await clearAction(page);
  const z = await stage(page);
  const inside = z.picks.filter(([x, y]) => x > 24 && y > 24 && x < z.width - 110 && y < z.height - 24);
  if (!inside.length) step("phone: zoomed, a tap still picks", false, { error: "no hotspot on screen after the zoom" });
  else {
    const [x, y, expected] = inside[0];
    await page.touchscreen.tap(z.left + x, z.top + y);
    try { await page.waitForFunction(() => document.querySelector('[data-testid="action-box"]').value.length > 0, null, { timeout: 10_000 }); } catch { /* checked below */ }
    const got = await action(page);
    step("phone: zoomed, a tap still picks", got === expected, { expected, got });
  }
  await clearAction(page);
  const pan0 = await page.$eval("[data-zoom]", (el) => el.dataset.pan);
  await touch("touchStart", [[cx + 40, cy]]);
  for (let i = 1; i <= 8; i++) { await touch("touchMove", [[cx + 40 - i * 10, cy + i * 3]]); await page.waitForTimeout(16); }
  await touch("touchEnd", []);
  await page.waitForTimeout(400);
  const pan1 = await page.$eval("[data-zoom]", (el) => el.dataset.pan);
  step("phone: a one-finger drag pans and writes nothing", pan1 !== pan0 && (await action(page)) === "", { from: pan0, to: pan1, action: await action(page) });
  await context.close();
}
await browser.close();
result.pass = result.steps.every((row) => row.ok);
writeFileSync(path.join(outDir, `${route}-check.json`), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ pass: result.pass, cold: result.cold, warm: result.warm, errors: result.errors.slice(0, 5), offsite: result.offsite }));
process.exit(result.pass ? 0 : 1);
