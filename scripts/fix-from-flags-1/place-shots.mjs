// FIX_FROM_FLAGS_1 Part 2 (flags 6, 8): the place from above on the synthetic Greywater mine (the preview page
// /preview/live2d/place-map, behind LIVE2D_ENGINE_PREVIEW=1), with the painting under the grid and with the tile board,
// at the 2D pane's size and the rail's; the plates' boxes read off the page and their overlaps counted. Sandbox app only.
//   node scripts/fix-from-flags-1/place-shots.mjs <phase: before|after> [--out docs/runs/fix-from-flags-1]
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const phase = process.argv[2] ?? "after";
const at = process.argv.indexOf("--out");
const outDir = at >= 0 ? process.argv[at + 1] : "docs/runs/fix-from-flags-1";
const port = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
if (port === 3000) throw new Error("Never the owner's app on :3000.");
const base = `http://127.0.0.1:${port}`;
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const results = [];
for (const shot of [
  { name: "place-2d", query: "under=1&cutouts=1", viewport: { width: 1320, height: 860 } },
  { name: "place-rail", query: "under=1&rail=1&cutouts=1", viewport: { width: 500, height: 380 } },
  { name: "place-2d-board", query: "under=0", viewport: { width: 1320, height: 860 } },
]) {
  const page = await browser.newPage({ viewport: shot.viewport, deviceScaleFactor: 1 });
  await page.goto(`${base}/preview/live2d/place-map?${shot.query}`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="place-map"] canvas', { timeout: 120000 });
  await page.waitForTimeout(4000);
  const file = `f6-${shot.name}-${phase}.jpg`;
  await page.screenshot({ path: path.join(outDir, file), type: "jpeg", quality: 85 });
  const read = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll("[data-label]")].map((el) => { const r = el.getBoundingClientRect(); return { text: el.textContent ?? "", full: el.getAttribute("data-full") ?? el.textContent ?? "", x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }; });
    const discs = [...document.querySelectorAll("[data-disc]")].map((el) => { const r = el.getBoundingClientRect(); return { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }; });
    const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    let overlaps = 0;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes.slice(i + 1).some((b) => hit(boxes[i], b))) overlaps++;
      if (discs.some((d) => hit(boxes[i], d))) overlaps++;
    }
    const map = document.querySelector('[data-testid="place-map"]');
    return { plates: boxes.map((b) => [b.text, b.full]), overlaps, under: map?.getAttribute("data-under") ?? null, look: map?.querySelector("[data-look]")?.getAttribute("data-look") ?? null,
      longest: Math.max(0, ...boxes.map((b) => b.text.trim().split(/\s+/).length)) };
  });
  results.push({ file, ...read });
  console.log(file, JSON.stringify({ under: read.under, look: read.look, overlaps: read.overlaps, plates: read.plates.length, longestWords: read.longest }));
  await page.close();
}
await browser.close();
const file = path.join(outDir, `place-${phase}.json`);
writeFileSync(file, JSON.stringify(results, null, 1));
void readFileSync;
