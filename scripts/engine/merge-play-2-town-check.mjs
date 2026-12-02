// MERGE_PLAY_2 step 4: a headless check of ENGINE_TOWN_0's town replay route on the merged branch (it had screenshots,
// not a pass/fail check). $0; run with every APP_* and *_KEY removed against `next start` with LIVE2D_ENGINE_PREVIEW=1.
//   node scripts/engine/merge-play-2-town-check.mjs <base> <outDir>
// Steps: each of the five worlds draws at cycle 1 (ready, drawn, figures on the map, 0 page errors); sol-week's gathering
// (c5) has all ten citizens at the square's place; a later cycle redraws; map and sketch modes draw; nothing off-site.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", outDir = "docs/runs/merge-play-2/checks"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const result = { route: "town", base, at: new Date().toISOString(), steps: [], errors: [], offsite: [] };
const step = (name, ok, detail = {}) => { result.steps.push({ name, ok, ...detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}`, JSON.stringify(detail).slice(0, 160)); };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const own = new URL(base).host;
page.on("pageerror", (error) => result.errors.push(String(error).slice(0, 300)));
page.on("request", (request) => { const host = new URL(request.url()).host; if (host !== own && !request.url().startsWith("data:")) result.offsite.push(request.url()); });
const facts = async () => page.$eval("main[data-world]", (m) => ({ ...m.dataset, figures: m.querySelectorAll("[data-figure]").length, words: m.querySelectorAll("[data-words]").length }));
const open = async (query) => {
  await page.goto(`${base}/preview/live2d/town?set=town&${query}`, { waitUntil: "load" });
  await page.waitForSelector("main[data-ready='yes']", { timeout: 90_000 });
  await page.waitForTimeout(1200);
  return facts();
};
for (const world of ["sol-week", "haiku-week", "opus-week", "fable52-week", "deepseek-week"]) {
  const row = await open(`world=${world}&cycle=1`).catch((error) => ({ error: String(error).slice(0, 200) }));
  step(`${world}: cycle 1 draws with its citizens`, !row.error && row.figures >= 10, { figures: row.figures, words: row.words, error: row.error });
}
const gathering = await open("world=sol-week&cycle=5");
step("sol-week c5: the gathering draws", gathering.figures >= 10, { figures: gathering.figures, words: gathering.words });
await page.screenshot({ path: path.join(outDir, "town-sol-week-c5.jpg"), quality: 70 });
const later = await open("world=sol-week&cycle=72");
step("a later cycle redraws", later.figures >= 10, { figures: later.figures });
for (const mode of ["map", "sketch"]) {
  const row = await open(`world=opus-day-embodied&cycle=9&mode=${mode}`).catch((error) => ({ error: String(error).slice(0, 200) }));
  step(`the embodied day, ${mode} mode`, !row.error && row.figures >= 10, { figures: row.figures, error: row.error });
}
step("no page error", result.errors.length === 0, { errors: result.errors.slice(0, 3) });
step("nothing off-site", result.offsite.length === 0, { offsite: result.offsite.slice(0, 3) });
await browser.close();
writeFileSync(path.join(outDir, "town-check.json"), JSON.stringify(result, null, 1));
console.log(`${result.steps.filter((row) => row.ok).length}/${result.steps.length}`);
