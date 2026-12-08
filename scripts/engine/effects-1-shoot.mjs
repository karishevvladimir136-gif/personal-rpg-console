// EFFECTS_1: screenshots of the battle effects preview (/preview/live2d/effects) — per shot a state, the effects' clock
// held at a moment (seconds into the newest turn), a device; waits until the renderer has drawn the state, then a
// little longer for the frame at the held moment.
//   node scripts/engine/effects-1-shoot.mjs <base-url> <out-dir> <shots.json>
// shots.json: [{ "name": "ford-3-mid", "query": "state=ford-3&t=1.9", "device": "desktop"|"phone", "route": "effects", "clip": "stage"|"page" }]
// Synthetic preview only; nothing is sent.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3117", outDir = "docs/runs/effects-1", shotsFile] = process.argv.slice(2);
const shots = JSON.parse(readFileSync(shotsFile, "utf8"));
mkdirSync(outDir, { recursive: true });
const DEVICES = { desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const browser = await chromium.launch();
const done = [];
for (const [device, options] of Object.entries(DEVICES)) {
  const mine = shots.filter((row) => (row.device ?? "desktop") === device);
  if (!mine.length) continue;
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  for (const shot of mine) {
    const url = `${base}/preview/live2d/${shot.route ?? "effects"}?${shot.query}`;
    const t0 = Date.now();
    await page.goto(url, { waitUntil: "domcontentloaded" });
    try {
      await page.waitForFunction(() => { const m = document.querySelector("main[data-state-key]"); return m && m.dataset.drawnKey && m.dataset.drawnKey === m.dataset.stateKey; }, null, { timeout: 120_000 });
    } catch { errors.push(`${shot.name}: not drawn in 120 s`); }
    // optional steps before the shot: press a button, point at a cell of the grid (by its data-grid-box)
    for (const act of shot.actions ?? []) {
      if (act.click) await page.click(act.click);
      if (act.key) await page.keyboard.press(act.key);
      if (act.cell) {
        const at = await page.evaluate(([x, y]) => {
          const wrap = document.querySelector("[data-grid-box]"); const box = JSON.parse(wrap.dataset.gridBox || "null"); const r = wrap.getBoundingClientRect();
          return box ? { x: r.left + box[0] + (x + 0.5) * box[2], y: r.top + box[1] + (y + 0.5) * box[2] } : null;
        }, act.cell);
        if (at) await page.mouse.move(at.x, at.y, { steps: 3 });
      }
      await page.waitForTimeout(act.wait ?? 600);
    }
    await page.waitForTimeout(shot.wait ?? 1500);
    const file = path.join(outDir, `${shot.name}-${device}.jpg`);
    // a clip of the page (not an element shot: software drawing keeps the page busy, and an element is never «stable»)
    const box = shot.clip === "page" ? null : await page.evaluate((selector) => { const el = document.querySelector(selector); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height }; }, shot.selector ?? "[data-effects-total]");
    // the page scrolls smoothly: no scrolling here — the clip is in the page's own coordinates (fullPage)
    await page.screenshot({ path: file, type: "jpeg", quality: 84, timeout: 120_000, ...(box ? { clip: box, fullPage: true } : {}) });
    const facts = await page.evaluate(() => {
      const w = document.querySelector("[data-effects]"), r = document.querySelector("[data-room-figures]"), v = document.querySelector("[data-testid=battle-views]");
      return { ...(w ? { effects: w.getAttribute("data-effects"), glyphs: w.getAttribute("data-glyphs"), reduced: w.getAttribute("data-reduced") } : {}),
        ...(r ? { roomFigures: r.getAttribute("data-room-figures"), roomEffects: r.getAttribute("data-room-effects"), roomLights: r.getAttribute("data-room-lights"), roomGlyphs: r.getAttribute("data-room-glyphs"), roomDown: r.getAttribute("data-room-down") } : {}),
        ...(v ? { view: v.getAttribute("data-view"), card: v.getAttribute("data-card") } : {}) };
    });
    done.push({ name: shot.name, device, url: url.replace(base, ""), file, ms: Date.now() - t0, ...facts });
    console.log("shot", shot.name, device, Date.now() - t0, "ms", JSON.stringify(facts));
  }
  if (errors.length) console.log("errors", errors);
  await context.close();
}
writeFileSync(path.join(outDir, `shots-${path.basename(shotsFile, ".json")}.json`), JSON.stringify(done, null, 1));
await browser.close();
