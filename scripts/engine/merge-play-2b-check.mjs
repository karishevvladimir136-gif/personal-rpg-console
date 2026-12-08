// MERGE_PLAY_2B: the headless check of the live game's fight path where no sandbox runs (this cloud container has no
// Docker daemon): `/preview/live2d/effects?set=live` builds the ford's round 2 → 3 exactly as the play surface does —
// the server's recorder over a shadow of the committed records, the surface's own `battleStateOf` reading the queue
// from the encounter, the room by record. Part 1: state → drawn → effects begun (grid and the room card) → a legal
// cell's click → its sentence; V flips to the room and back; a phone has no card. Part 2 (when `--part 2`): the rulers,
// the hover «(x, y) · name», the dotted radius while aiming, wheel zoom at the cursor, drag, «fit», the initiative card;
// the region and town maps' hover and zoom. Part 3 (when `--part 3`): the crit cards, the changes card, «✓ Rolled», the
// hour line, the choice chips and the split on the grid, the names and the companion's chip (merge-play-2b-check-turn.mjs).
// Writes <out-dir>/check-part-<n>.json and screenshots. Nothing is sent.
//   node scripts/engine/merge-play-2b-check.mjs <base-url> <out-dir> [--part 1|2|3|all]
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const args = process.argv.slice(2);
const [base = "http://127.0.0.1:3118", outDir = "docs/runs/merge-play-2b/checks"] = args.filter((row) => !row.startsWith("--") && !/^\d$|^all$/.test(row));
const part = args.includes("--part") ? args[args.indexOf("--part") + 1] : "all";
mkdirSync(outDir, { recursive: true });
const result = { base, at: new Date().toISOString(), part, steps: [], errors: [], offsite: [] };
const step = (name, ok, detail = {}) => { result.steps.push({ name, ok: !!ok, ...detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}`, JSON.stringify(detail).slice(0, 240)); };
const browser = await chromium.launch();
result.browser = `chromium ${browser.version()}`;
const own = new URL(base).host;
const drawn = (page, timeout = 180_000) => page.waitForFunction(() => { const m = document.querySelector("main[data-state-key]"); return m && m.dataset.drawnKey && m.dataset.drawnKey === m.dataset.stateKey; }, null, { timeout });
const box = (page) => page.$eval('[data-testid="action-box"]', (el) => el.value);
const clear = (page) => page.evaluate(() => { const el = document.querySelector('[data-testid="action-box"]'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(el, ""); el.dispatchEvent(new Event("input", { bubbles: true })); });
const watch = (context, page) => {
  page.on("pageerror", (error) => result.errors.push(String(error).slice(0, 300)));
  page.on("console", (message) => { if (message.type() === "error") result.errors.push(message.text().slice(0, 300)); });
  context.on("request", (request) => { try { const u = new URL(request.url()); if (/^https?:|^wss?:/.test(u.protocol) && u.host !== own) result.offsite.push(`${request.method()} ${u.host}${u.pathname}`); } catch { /* data: */ } });
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.jpg`), type: "jpeg", quality: 82, timeout: 180_000 });
const sawPositive = async (page, selector, attribute, ms) => {
  let most = 0;
  for (const end = Date.now() + ms; Date.now() < end;) { most = Math.max(most, Number(await page.$eval(selector, (el, a) => el.getAttribute(a), attribute).catch(() => 0)) || 0); if (most > 0) break; await page.waitForTimeout(100); }
  return most;
};
const cellPoint = (page, x, y) => page.evaluate(([cx, cy]) => {
  const wrap = document.querySelector('[data-slot="grid"] [data-grid-box], [data-grid-box]'); const g = JSON.parse(wrap.dataset.gridBox || "null"); const r = wrap.getBoundingClientRect();
  return g ? { x: r.left + g[0] + (cx + 0.5) * g[2], y: r.top + g[1] + (cy + 0.5) * g[2] } : null;
}, [x, y]);
const url = (query) => `${base}/preview/live2d/effects?${query}`;

if (part === "1" || part === "all") {
  // Desktop: the live fight turn, live clock
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(context, page);
  const t0 = Date.now();
  await page.goto(url("lang=en&set=live&state=live-2"), { waitUntil: "domcontentloaded" });
  await drawn(page);
  const queued = Number(await page.$eval("[data-effects-total]", (el) => el.dataset.effectsTotal));
  step("live: the turn's state (the surface's builder over the server's queue) goes in and comes back drawn", queued > 0, { ms: Date.now() - t0, queued });
  const views = () => page.$eval('[data-testid="battle-views"]', (el) => ({ view: el.dataset.view, card: el.dataset.card }));
  const first = await views();
  step("live: a fight opens top-down, the room as a corner card on a wide screen", first.view === "grid" && first.card === "1", first);
  const gridBegun = await sawPositive(page, '[data-slot="grid"] [data-begun]', "data-begun", 15000);
  const roomBegun = await sawPositive(page, "[data-room-begun]", "data-room-begun", 20000);
  step("live: the turn's effects begin on the grid and in the room card", gridBegun > 0 && roomBegun > 0, { gridBegun, roomBegun });
  await shot(page, "p1-live-effects-desktop");
  const picks = JSON.parse(await page.$eval('[data-slot="grid"] [data-picks]', (el) => el.dataset.picks));
  const wrap = await page.$eval('[data-slot="grid"] [data-picks]', (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top }; });
  if (picks.length) {
    const pick = picks[Math.floor(picks.length / 2)];
    await clear(page);
    await page.mouse.click(wrap.left + pick[0], wrap.top + pick[1]);
    await page.waitForTimeout(600);
    step("live: a click on a legal cell puts its exact sentence in the box", (await box(page)) === pick[2], { got: await box(page), want: pick[2] });
  } else step("live: a click on a legal cell puts its exact sentence in the box", false, { picks: 0 });
  await page.keyboard.press("v");
  await page.waitForTimeout(1500);
  const flipped = await views();
  const figures = Number(await page.$eval("[data-room-figures]", (el) => el.dataset.roomFigures));
  step("live: V flips to the room; the fight's people stand in it", flipped.view === "room" && figures > 0, { ...flipped, figures });
  await shot(page, "p1-live-room-desktop");
  await page.keyboard.press("v");
  await page.waitForTimeout(800);
  step("live: V flips back", (await views()).view === "grid");
  // the next committed turn: the queue grows (the newest turn's effects play), the hero falls
  await page.click('[data-state="live-3"]');
  await drawn(page);
  const grown = Number(await page.$eval("[data-effects-total]", (el) => el.dataset.effectsTotal));
  const begunNext = await sawPositive(page, '[data-slot="grid"] [data-begun]', "data-begun", 15000);
  step("live: the next turn's queue grows and its effects play", grown > queued && begunNext > 0, { queued, grown, begunNext });
  await page.waitForTimeout(2500);
  await shot(page, "p1-live-next-turn-desktop");
  await context.close();
  // Phone: no card; the button flips
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p2 = await phone.newPage();
  watch(phone, p2);
  await p2.goto(url("lang=en&set=live&state=live-2"), { waitUntil: "domcontentloaded" });
  await drawn(p2);
  step("live phone: no corner card", (await p2.$eval('[data-testid="battle-views"]', (el) => el.dataset.card)) === "0");
  await shot(p2, "p1-live-phone");
  await p2.tap('[data-testid="flip-view"]');
  await p2.waitForTimeout(1200);
  step("live phone: the button flips to the room", (await p2.$eval('[data-testid="battle-views"]', (el) => el.dataset.view)) === "room");
  await phone.close();
}

if (part === "2" || part === "all") {
  const { partTwo } = await import("./merge-play-2b-check-grid.mjs");
  await partTwo({ browser, base, outDir, step, watch, shot, drawn, box, clear, cellPoint, url });
}

if (part === "3" || part === "all") {
  const { partThree } = await import("./merge-play-2b-check-turn.mjs");
  await partThree({ browser, base, outDir, step, watch, shot, drawn, box, clear, cellPoint, url });
}

step("no page errors", result.errors.length === 0, { errors: result.errors.slice(0, 5) });
step("no request leaves the site", result.offsite.length === 0, { offsite: result.offsite.slice(0, 5) });
result.passed = result.steps.filter((row) => row.ok).length;
result.total = result.steps.length;
result.firstFailing = result.steps.find((row) => !row.ok)?.name ?? null;
writeFileSync(path.join(outDir, `check-part-${part}.json`), JSON.stringify(result, null, 1));
console.log(`${result.passed}/${result.total}${result.firstFailing ? ` · first failing: ${result.firstFailing}` : ""}`);
await browser.close();
