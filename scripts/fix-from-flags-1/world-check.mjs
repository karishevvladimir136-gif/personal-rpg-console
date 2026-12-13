// FIX_FROM_FLAGS_1 Part 6: the World on the Map page, on the sandbox's synthetic campaign (its world sheet the stand-in's,
// built at «Play» for $0). The page opens at the party's town inside WORLD_1's zoom; the zoom's own buttons go up to the
// region and the world and back down, each move timed from the click to the zoom resting (data-settled); a screenshot per
// tier; the world line read. Sandbox app only.   node scripts/fix-from-flags-1/world-check.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const port = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
if (port === 3000) throw new Error("Never the owner's app on :3000.");
const out = "docs/runs/fix-from-flags-1";
const { campaignId } = JSON.parse(readFileSync(`${out}/campaign.json`, "utf8"));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const result = { tiers: [], moves: [] };
await page.goto(`http://127.0.0.1:${port}/campaigns/${campaignId}/map`, { waitUntil: "networkidle" });
await page.waitForSelector('[data-testid="world-zoom"]', { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(3500);
result.line = await page.locator('[data-testid="world-line"]').innerText().catch(() => null);
const zoom = page.locator('[data-testid="world-zoom"]');
const read = async () => (await zoom.count()) ? { level: await zoom.getAttribute("data-level"), z: await zoom.getAttribute("data-z"), max: await zoom.getAttribute("data-max"), settled: await zoom.getAttribute("data-settled") } : null;
result.opened = await read();
await page.screenshot({ path: `${out}/world-map-town-after.jpg`, type: "jpeg", quality: 82 });
result.tiers.push({ tier: "town", ...(await read()) });
for (const level of ["region", "world", "town"]) {
  const button = page.locator(`[data-level-go="${level}"]`);
  if (!(await button.count())) { result.moves.push({ to: level, missing: true }); continue; }
  const started = Date.now();
  await button.click();
  await page.waitForFunction((want) => { const el = document.querySelector('[data-testid="world-zoom"]'); return el && el.getAttribute("data-level") === want && el.getAttribute("data-settled") === "1"; }, level, { timeout: 15000 }).catch(() => {});
  result.moves.push({ to: level, ms: Date.now() - started, ...(await read()) });
  await page.waitForTimeout(800);
  if (level !== "town") { await page.screenshot({ path: `${out}/world-map-${level}-after.jpg`, type: "jpeg", quality: 82 }); result.tiers.push({ tier: level, ...(await read()) }); }
}
writeFileSync(`${out}/world-check.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
await browser.close();
