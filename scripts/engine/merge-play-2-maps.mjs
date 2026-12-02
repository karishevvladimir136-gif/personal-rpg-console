// MERGE_PLAY_2 amendment 6 on the paid walk-through's campaign: the Map tab, the map's lifecycle watched (its region's prep
// asked when missing → the sketch → Nano edit with the map twin → the painting fading in over the (b) render), the first
// frame and the painting shot, then the other map level by its crumb. The sandbox app is the paying server.
//   node scripts/engine/merge-play-2-maps.mjs <walkDir>
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [dir] = process.argv.slice(2);
const { campaignId } = JSON.parse(readFileSync(path.join(dir, "campaign.json"), "utf8"));
const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const shot = (name) => page.screenshot({ path: path.join(dir, "shots", `${name}.png`), timeout: 120000 });
const info = () => page.evaluate(() => { const el = document.querySelector('[data-testid="play-surface"]'); return el ? { view: el.getAttribute("data-view"), location: el.getAttribute("data-location"), mapStage: el.getAttribute("data-map-stage"), painting: el.getAttribute("data-map-painting") } : null; });
await page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "load" });
await page.locator('[data-testid="play-surface"]').waitFor({ timeout: 120000 });
const log = [];
const watch = async (label, ms) => {
  const start = Date.now(); let first = false, seen = new Set();
  while (Date.now() - start < ms) {
    const now = await info();
    const tag = `${now?.view}:${now?.mapStage}:${now?.painting}`;
    if (!seen.has(tag)) { seen.add(tag); log.push({ label, t: Math.round((Date.now() - start) / 100) / 10, ...now }); }
    if (!first && now?.painting === "no" && (now?.view === "region" || now?.view === "town")) { first = true; await page.waitForTimeout(1500); await shot(`a6-${label}-${now.view}-first-frame`); }
    if (now?.painting === "yes") { await page.waitForTimeout(2500); await shot(`a6-${label}-${now.view}-painted`); return true; }
    await page.waitForTimeout(3000);
  }
  return false;
};
await page.locator('[data-view-tab="map"]').click();
const one = await watch("map", 420000);
const crumbs = await page.locator("[data-crumb]").count();
let two = null;
if (crumbs) { await page.locator("[data-crumb]").first().click(); await page.waitForTimeout(1500); two = await watch("crumb", 420000); }
writeFileSync(path.join(dir, "maps.json"), JSON.stringify({ painted: { first: one, second: two }, crumbs, log }, null, 1));
console.log(JSON.stringify({ painted: { first: one, second: two }, crumbs, log }, null, 1));
await browser.close();
