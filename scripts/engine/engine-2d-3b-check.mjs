// ENGINE_2D_3B Part 3: the headless battle check (ENGINE_2D_1's check-gl-screens.mjs, the battle route only) re-run on
// each look of the battle map — the formula, the tiles, the painting, the painting with token pictures.
//   node scripts/engine/engine-2d-3b-check.mjs <base-url> <formula|tiles|painting|tokens|refused> <out-dir> [cold-runs]
// Desktop: the state goes in and its key comes back drawn — with the look asked for (and, for tokens, with pictures);
// another state redraws; a click on a legal cell puts its exact words in the action box; a click elsewhere writes
// nothing; the whole-grid switch turns the faint grid on. Phone 390 px: every label ≥ 13 px and off every figure and
// its mark; no mark on its own figure; a two-finger pinch zooms; a tap still picks when zoomed; a one-finger drag pans
// and writes nothing. Cold loads (fresh context, empty cache) to the first drawn state, and one warm reload.
// Writes <out-dir>/battle-<look>-check.json. Synthetic preview only; nothing is sent.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", route = "painting", outDir = "docs/runs/engine-2d-3b/checks", coldRuns = "2"] = process.argv.slice(2);
// MERGE_PLAY_2: token pictures are the preview's default figure way now, so the first three looks name `figures=procedural`
// to keep measuring what they measured; the painting look runs on accepted fields (the ford's and the lair's paintings
// were not accepted and are never drawn); `refused` — a field whose painting was not accepted draws its tiles.
const ROUTES = {
  formula: { path: "gl?look=formula&figures=procedural", first: "ford-1", next: "lair-2", look: "formula" },
  tiles: { path: "gl?look=tiles&figures=procedural", first: "ford-1", next: "lair-2", look: "tiles" },
  painting: { path: "gl?look=painting&figures=procedural", first: "winter-1", next: "mine-1", look: "painting" },
  tokens: { path: "gl?look=painting&figures=tokens", first: "winter-1", next: "hall-1", look: "painting", pictured: true },
  refused: { path: "gl?look=painting&figures=procedural", first: "ford-1", next: "inn-1", look: "tiles" },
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
  const how = await page.evaluate(() => { const wrap = document.querySelector("[data-look]"); return { look: wrap?.dataset.look ?? null, pictured: Number(wrap?.dataset.pictured ?? 0), tokens: document.querySelectorAll("[data-mark]").length }; });
  step(`the ground is drawn with the ${spec.look}${spec.pictured ? ", the tokens with their pictures" : ""}`, how.look === spec.look && (!spec.pictured || how.pictured > 0), how);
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
    await page.screenshot({ path: path.join(outDir, `check-battle-${route}-intent.jpg`), type: "jpeg", quality: 82, timeout: 120_000 });
  }
  await clearAction(page);
  s = await stage(page);
  const empty = emptyPoint(s);
  await page.mouse.click(s.left + empty.x, s.top + empty.y);
  await page.waitForTimeout(500);
  step("a click elsewhere writes nothing", (await action(page)) === "", { at: [Math.round(empty.x), Math.round(empty.y)], got: await action(page) });
  // the grid: lines only round the legal moves until the switch is pressed
  const gridBefore = await page.$eval("[data-grid]", (el) => el.dataset.grid);
  await page.click('[data-testid="grid-toggle"]');
  await page.waitForTimeout(600);
  const gridAfter = await page.$eval("[data-grid]", (el) => el.dataset.grid);
  await page.screenshot({ path: path.join(outDir, `check-battle-${route}-grid.jpg`), type: "jpeg", quality: 82, timeout: 120_000 });
  step("the grid is drawn round the legal moves only; the switch shows the whole grid", gridBefore === "reach" && gridAfter === "all" && (await action(page)) === "", { before: gridBefore, after: gridAfter });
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
  step("phone: every label ≥ 13 px and none covers a figure or its mark", atStart.small.length === 0 && atStart.covering.length === 0, atStart);
  // data-tokens: for every token its figure's box, then its mark's box
  const marks = await page.evaluate(() => {
    const boxes = JSON.parse(document.querySelector("[data-picks]").dataset.tokens || "[]");
    const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    let onOwn = 0;
    for (let i = 0; i + 1 < boxes.length; i += 2) if (hit(boxes[i + 1], boxes[i])) onOwn++;
    return { tokens: boxes.length / 2, onOwnFigure: onOwn, smallMarks: [...document.querySelectorAll("[data-mark]")].filter((el) => parseFloat(getComputedStyle(el).fontSize) < 13).length };
  });
  step("phone: every figure's mark is beside it, not on it, at 13 px", marks.tokens > 0 && marks.onOwnFigure === 0 && marks.smallMarks === 0, marks);
  await page.screenshot({ path: path.join(outDir, `check-battle-${route}-phone.jpg`), type: "jpeg", quality: 82, timeout: 120_000 });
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
  step("phone: zoomed, every label ≥ 13 px and none covers a figure or its mark", zoomed.small.length === 0 && zoomed.covering.length === 0, zoomed);
  await page.screenshot({ path: path.join(outDir, `check-battle-${route}-phone-zoomed.jpg`), type: "jpeg", quality: 82, timeout: 120_000 });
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
writeFileSync(path.join(outDir, `battle-${route}-check.json`), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ pass: result.pass, cold: result.cold, warm: result.warm, errors: result.errors.slice(0, 5), offsite: result.offsite }));
process.exit(result.pass ? 0 : 1);
