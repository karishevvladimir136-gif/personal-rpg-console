// TWO_HANDS_1 Part 3: the walk's headless check on the sandbox's stand-in DM (no model, $0). (1) A mark click → «We go
// to …» → Enter: the turn opens and the figure walks the route; the stand-in moves nobody, so once the turn is over and
// the records still say «here», the figure walks back. (2) A move the records make (a mechanic `location.move` turn sent
// by the page itself): the figure walks, then the place opens. (3) The same with reduced motion: no walk, the place opens.
//   node scripts/engine/two-hands-1-walkcheck.mjs <campaignId> <seed.json> <outDir>
// MERGE_PLAY_2: screenshots wait up to 120 s (software GL here: the surface's first seconds draw the places' and the maps'
// sketches offscreen; a screenshot in that burst overran Playwright's 30 s default).
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [campaignId, seedFile, outDir] = process.argv.slice(2);
const seed = JSON.parse(readFileSync(seedFile, "utf8"));
const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
mkdirSync(outDir, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch();
async function open(reduced) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  await page.goto(`${base}/campaigns`, { waitUntil: "load" });
  await page.goto(`${base}/campaigns/${campaignId}/game`, { waitUntil: "load", timeout: 180000 });
  await page.locator('[data-testid="play-surface"]').waitFor({ timeout: 120000 });
  await page.waitForFunction(() => { const el = document.querySelector('[data-testid="play-surface"]'); return el?.getAttribute("data-state-key") && el.getAttribute("data-state-key") === el.getAttribute("data-drawn-key"); }, null, { timeout: 90000 });
  return { context, page, errors };
}
/** Samples the surface's walk attributes every 100 ms until `until` holds or the time runs out. */
async function watch(page, ms, until, target = null) {
  return page.evaluate(async ({ ms, until, target }) => {
    const seen = [];
    const end = Date.now() + ms;
    const done = new Function("el", "target", `return (${until})(el, target)`);
    while (Date.now() < end) {
      const el = document.querySelector('[data-testid="play-surface"]');
      seen.push({ t: Date.now(), walk: el?.getAttribute("data-walk") ?? "", share: el?.getAttribute("data-walk-share") ?? "", view: el?.getAttribute("data-view") ?? "", location: el?.getAttribute("data-location") ?? "" });
      if (el && done(el, target)) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return seen;
  }, { ms, until: until.toString(), target });
}
const phases = (seen) => [...new Set(seen.map((row) => row.walk).filter(Boolean))];

// (1) a refused move walks back
if (!process.env.SKIP1) {
  const { context, page, errors } = await open(false);
  await page.locator('[data-view-tab="map"]').click();
  await page.waitForTimeout(1500);
  const picks = JSON.parse(await page.locator("[data-picks]").first().getAttribute("data-picks"));
  const mark = picks.find((row) => /Brine Hollow/.test(row[2]));
  const bounds = await page.locator("[data-picks] canvas").first().boundingBox();
  await page.mouse.click(bounds.x + mark[0], bounds.y + mark[1]);
  await page.waitForTimeout(500);
  const box = page.locator('[data-testid="surface-box"] textarea');
  check("a mark click writes the «go» sentence", (await box.inputValue()) === "We go to Brine Hollow.", await box.inputValue());
  await box.press("Enter");
  const seen = await watch(page, 25000, (el) => el.getAttribute("data-walk") === "returning");
  await page.screenshot({ path: path.join(outDir, "walk-1-out.png"), timeout: 120000 });
  const after = await watch(page, 20000, (el) => !el.getAttribute("data-walk"));
  await page.screenshot({ path: path.join(outDir, "walk-2-back.png"), timeout: 120000 });
  const all = [...seen, ...after];
  check("Enter sends it: the turn opens and the figure walks the route", phases(all).includes("walking"), phases(all).join(" → "));
  check("the walk ended before the record spoke: it waited at the mark", phases(all).includes("waiting"));
  check("the stand-in moved nobody: the figure walked back", phases(all).includes("returning") && !all.at(-1).walk, `${all.length} samples`);
  const shares = all.filter((row) => row.walk === "walking").map((row) => Number(row.share));
  const walking = all.filter((row) => row.walk === "walking");
  const seconds = walking.length ? (walking.at(-1).t - walking[0].t) / 1000 : 0;
  check("the share only grows while walking; the walk lasts about 3 s", shares.every((value, i) => i === 0 || value >= shares[i - 1]) && (shares.length < 2 || seconds <= 3.5),
    `${shares.length} samples over ${seconds.toFixed(1)} s (headless software GL draws few frames)`);
  check("no page errors (1)", errors.length === 0, errors.join(" | "));
  await context.close();
}

// (2) the records move the party: the figure walks, then the place opens; (3) reduced motion: the place opens at once
for (const [reduced, to, label] of [[false, seed.places.hollow, "Brine Hollow"], [true, seed.places.pinewood, "the Pinewood Road"]]) {
  const { context, page, errors } = await open(reduced);
  // MERGE_PLAY_2: every change of data-walk is recorded as it happens (a MutationObserver), not only when a sample lands —
  // with software GL's long frames a 3 s walk could fall between two samples
  await page.evaluate(() => { const el = document.querySelector('[data-testid="play-surface"]'); window.__walks = [];
    new MutationObserver(() => window.__walks.push(el.getAttribute("data-walk") ?? "")).observe(el, { attributes: true, attributeFilter: ["data-walk"] }); });
  const move = await page.evaluate(async ({ campaignId, to }) => {
    const play = await (await fetch(`/api/campaigns/${campaignId}/play`)).json();
    const response = await fetch(`/api/campaigns/${campaignId}/turns`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ timeline: play.timeline, operationId: crypto.randomUUID(), campaignId, expectedRevision: play.revision, mode: "mechanic", input: "We move on.", companionId: null, listenerIds: [], mechanic: { kind: "location.move", locationId: to } }) });
    const turn = await response.json();
    window.dispatchEvent(new CustomEvent("rpg-gameplay-changed", { detail: campaignId }));
    return turn.status;
  }, { campaignId, to });
  const seen = await watch(page, 40000, (el, target) => !el.getAttribute("data-walk") && el.getAttribute("data-location") === target, to);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, reduced ? "walk-4-reduced.png" : "walk-3-arrived.png"), timeout: 120000 });
  const observed = await page.evaluate(() => window.__walks ?? []);
  for (const walk of observed) if (walk) seen.splice(-1, 0, { walk });
  const last = seen.at(-1);
  if (process.env.DEBUG) console.log(JSON.stringify(seen.filter((row, i) => i === 0 || row.walk !== seen[i - 1].walk || row.location !== seen[i - 1].location || row.view !== seen[i - 1].view)));
  if (!reduced) {
    check(`a record move (${move}) walks the figure, then ${label} opens`, phases(seen).includes("walking") && last.location === to, `${phases(seen).join(" → ")}; view ${last.view}`);
  } else {
    check(`reduced motion: no walk, ${label} opens at once`, !phases(seen).includes("walking") && last.location === to, `${phases(seen).join(" → ") || "no walk"}; view ${last.view}`);
  }
  check(`no page errors (${reduced ? 3 : 2})`, errors.length === 0, errors.join(" | "));
  await context.close();
}
await browser.close();
writeFileSync(path.join(outDir, "walk-check.json"), JSON.stringify({ campaignId, at: new Date().toISOString(), passed: results.filter((row) => row.ok).length, of: results.length, results }, null, 1));
console.log(`${results.filter((row) => row.ok).length}/${results.length}`);
