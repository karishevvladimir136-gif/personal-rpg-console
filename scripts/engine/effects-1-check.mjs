// EFFECTS_1 Part 4: the headless battle check (state → drawn → click → intent) re-run on the battle screen with its
// effects on, and the two views. Desktop 1440 × 900: a turn's state goes in and comes back drawn; its effects play
// (the renderer reports them drawing); a click on a legal cell puts that cell's exact words in the box while they
// play; a click on no legal cell writes nothing; the action bar's attack names the hovered foe and writes a draft;
// reduced motion is honoured. The inn: it opens top-down with the room as a corner card; V flips to the room (thirteen
// figures, the effects playing there too) and back; phone 390 px: no corner card, the button flips. Writes
// <out-dir>/effects-check.json. Synthetic preview only; nothing is sent.
//   node scripts/engine/effects-1-check.mjs <base-url> <out-dir>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3118", outDir = "docs/runs/effects-1/checks"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const result = { base, at: new Date().toISOString(), steps: [], errors: [], offsite: [] };
const step = (name, ok, detail = {}) => { result.steps.push({ name, ok, ...detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}`, JSON.stringify(detail).slice(0, 240)); };
const browser = await chromium.launch();
result.browser = `chromium ${browser.version()}`;
const own = new URL(base).host;
const url = (query) => `${base}/preview/live2d/effects?${query}`;
const drawn = (page, timeout = 180_000) => page.waitForFunction(() => { const m = document.querySelector("main[data-state-key]"); return m && m.dataset.drawnKey && m.dataset.drawnKey === m.dataset.stateKey; }, null, { timeout });
const box = (page) => page.$eval('[data-testid="action-box"]', (el) => el.value);
const clear = (page) => page.evaluate(() => { const el = document.querySelector('[data-testid="action-box"]'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(el, ""); el.dispatchEvent(new Event("input", { bubbles: true })); });
const watch = (context, page) => {
  page.on("pageerror", (error) => result.errors.push(String(error).slice(0, 300)));
  page.on("console", (message) => { if (message.type() === "error") result.errors.push(message.text().slice(0, 300)); });
  context.on("request", (request) => { try { const u = new URL(request.url()); if (/^https?:|^wss?:/.test(u.protocol) && u.host !== own) result.offsite.push(`${request.method()} ${u.host}${u.pathname}`); } catch { /* data: */ } });
};
/** The page point of a cell of the grid (by its data-grid-box), in the viewport. */
const cellPoint = (page, x, y) => page.evaluate(([cx, cy]) => {
  const wrap = document.querySelector("[data-grid-box]"); const g = JSON.parse(wrap.dataset.gridBox || "null"); const r = wrap.getBoundingClientRect();
  return g ? { x: r.left + g[0] + (cx + 0.5) * g[2], y: r.top + g[1] + (cy + 0.5) * g[2] } : null;
}, [x, y]);
/** Polls until the page reports something drawing (or the time runs out); returns the most seen. */
const sawPlaying = async (page, selector, attribute, ms) => {
  let most = 0;
  const end = Date.now() + ms;
  while (Date.now() < end) { most = Math.max(most, Number(await page.$eval(selector, (el, a) => el.getAttribute(a), attribute).catch(() => 0)) || 0); if (most > 0) break; await page.waitForTimeout(100); }
  return most;
};

// Desktop: a turn with effects, live (no held clock).
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(context, page);
  const t0 = Date.now();
  await page.goto(url("lang=en&state=mine-2"), { waitUntil: "domcontentloaded" });
  await drawn(page);
  step("desktop: the turn's state goes in and comes back drawn", true, { ms: Date.now() - t0, effectsQueued: Number(await page.$eval("[data-effects-total]", (el) => el.dataset.effectsTotal)) });
  const playing = await sawPlaying(page, "[data-effects]", "data-effects", 8000);
  step("desktop: its effects play (the renderer reports them drawing)", playing > 0, { most: playing });
  // a click on a legal cell while the effects play: its exact words
  const picks = JSON.parse(await page.$eval("[data-picks]", (el) => el.dataset.picks));
  const wrap = await page.$eval("[data-picks]", (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top }; });
  const pick = picks[Math.floor(picks.length / 2)];
  await clear(page);
  await page.mouse.click(wrap.left + pick[0], wrap.top + pick[1]);
  await page.waitForTimeout(500);
  step("desktop: a click on a legal cell puts its exact words in the box", (await box(page)) === pick[2], { got: await box(page), want: pick[2] });
  // a click on no legal cell (a far corner): nothing
  await clear(page);
  const corner = await cellPoint(page, 0, 11);
  await page.mouse.click(corner.x, corner.y);
  await page.waitForTimeout(500);
  step("desktop: a click on no legal cell writes nothing", (await box(page)) === "", { got: await box(page) });
  // the action bar: attack, point at a foe (its name shows), click it (a draft names it)
  await page.click('[data-action="attack"]');
  const foe = await cellPoint(page, 13, 2);
  await page.mouse.move(foe.x, foe.y, { steps: 4 });
  await page.waitForTimeout(800);
  const hover = await page.$eval('[data-testid="hover-name"]', (el) => el.textContent).catch(() => null);
  step("desktop: in attack mode the hovered foe's name shows", hover === "Goblin 2", { hover });
  await page.mouse.click(foe.x, foe.y);
  await page.waitForTimeout(500);
  step("desktop: a click on the foe writes a draft that names it", (await box(page)) === "I attack Goblin 2.", { got: await box(page) });
  step("desktop: the turn order row holds every fighter", await page.$$eval('[data-testid="turn-order"] li', (rows) => rows.length) === 6);
  await context.close();
}
// Reduced motion.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await context.newPage();
  watch(context, page);
  await page.goto(url("lang=en&state=village-2"), { waitUntil: "domcontentloaded" });
  await drawn(page);
  await page.waitForTimeout(3000);
  const facts = await page.$eval("[data-effects]", (el) => ({ reduced: el.dataset.reduced, glyphs: Number(el.dataset.glyphs) }));
  step("reduced motion: the system's setting is honoured, the marks on record shown", facts.reduced === "1" && facts.glyphs === 1, facts);
  await context.close();
}
// The inn: two views, one key.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(context, page);
  await page.goto(url("lang=en&set=inn&state=inn-2"), { waitUntil: "domcontentloaded" });
  await drawn(page);
  const views = () => page.$eval('[data-testid="battle-views"]', (el) => ({ view: el.dataset.view, card: el.dataset.card }));
  const first = await views();
  step("inn: a fight opens top-down, the room as a corner card on a wide screen", first.view === "grid" && first.card === "1", first);
  // the turn's effects begin in both views: the grid and the room card each count the effects they have begun (frames
  // are seconds apart in software drawing, so a count that stays is read, not a frame that may fall between two looks)
  const queued = await page.evaluate(() => { const s = document.querySelector("[data-effects-total]"); return Number(s?.dataset.effectsTotal ?? 0); });
  const gridBegun = await sawPlaying(page, "[data-begun]", "data-begun", 15000);
  const roomBegun = await sawPlaying(page, "[data-room-begun]", "data-room-begun", 15000);
  await page.waitForTimeout(4000);
  const final = await page.evaluate(() => [Number(document.querySelector("[data-begun]").dataset.begun), Number(document.querySelector("[data-room-begun]").dataset.roomBegun)]);
  step("inn: the effect plays in the corner card too (the same turn begun in both views)", gridBegun > 0 && roomBegun > 0 && final[0] === final[1], { queued, grid: final[0], room: final[1] });
  await page.keyboard.press("v");
  await page.waitForTimeout(800);
  const flipped = await views();
  const figures = Number(await page.$eval("[data-room-figures]", (el) => el.dataset.roomFigures));
  step("inn: V flips to the room", flipped.view === "room", flipped);
  step("inn: the room draws its thirteen people as figures, one down", figures === 13 && (await page.$eval("[data-room-down]", (el) => el.dataset.roomDown)) === "1", { figures });
  await page.keyboard.press("V");
  await page.waitForTimeout(800);
  step("inn: V flips back", (await views()).view === "grid");
  // typing in the box is not a flip
  await page.focus('[data-testid="action-box"]');
  await page.keyboard.press("v");
  await page.waitForTimeout(300);
  step("inn: a V typed in the box stays a letter", (await views()).view === "grid" && (await box(page)).endsWith("v"));
  await context.close();
}
// Phone: no corner card; the button flips.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  watch(context, page);
  await page.goto(url("lang=en&set=inn&state=inn-1"), { waitUntil: "domcontentloaded" });
  await drawn(page);
  const card = await page.$eval('[data-testid="battle-views"]', (el) => el.dataset.card);
  step("phone: no corner card on a narrow screen", card === "0", { card });
  await page.tap('[data-testid="flip-view"]');
  await page.waitForTimeout(800);
  step("phone: the button flips to the room", (await page.$eval('[data-testid="battle-views"]', (el) => el.dataset.view)) === "room");
  await context.close();
}
step("no page errors", result.errors.length === 0, { errors: result.errors.slice(0, 5) });
step("no request leaves the site", result.offsite.length === 0, { offsite: result.offsite.slice(0, 5) });
result.passed = result.steps.filter((row) => row.ok).length;
result.total = result.steps.length;
result.firstFailing = result.steps.find((row) => !row.ok)?.name ?? null;
writeFileSync(path.join(outDir, "effects-check.json"), JSON.stringify(result, null, 1));
console.log(`${result.passed}/${result.total}${result.firstFailing ? ` · first failing: ${result.firstFailing}` : ""}`);
await browser.close();
