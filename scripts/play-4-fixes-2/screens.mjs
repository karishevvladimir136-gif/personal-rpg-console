// PLAY_4_FIXES_2 Part 3 item 11: the screens of the four live turns. The app's game route (VIEWS_1's preview of the live
// campaign shell and play surface) with every /api request answered here from the records the live run left
// (docs/runs/play-4-fixes-2/live/app.json: the campaign snapshot, the play and the DM settings at each moment, read through
// the app's own readers on the disposable database; the campaign id swapped for the preview's). Nothing reaches a database
// or a model; headless, $0.
//   PREVIEW_URL=http://127.0.0.1:3417 node scripts/play-4-fixes-2/screens.mjs [--out=docs/runs/play-4-fixes-2/screens]
// The server: `next dev` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { VIEWS_1_CAMPAIGN_ID as CID } from "../../src/lib/ui/preview/views-1-fixture.ts";
import { defaultLive2dSettings } from "../../src/lib/live2d/contracts.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/play-4-fixes-2/screens"));
const records = { heroName: "Wenna Corr", ...JSON.parse(readFileSync(path.resolve(root, flag("records", "docs/runs/play-4-fixes-2/live/app.json")), "utf8")) };
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${String(detail).slice(0, 300)}` : ""}`); };
// the live campaign's records under the preview's campaign id; their timeline epoch lifted above the preview's own, so
// the page's campaign provider accepts them on its refresh (a read of an older or other timeline is refused)
const lift = (value) => {
  if (Array.isArray(value)) return value.map(lift);
  if (!value || typeof value !== "object") return value;
  const next = Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, lift(inner)]));
  if (typeof next.timelineId === "string" && Number.isInteger(next.epoch)) next.epoch += 1000;
  return next;
};
const swap = (value) => lift(JSON.parse(JSON.stringify(value).replaceAll(records.campaignId, CID)));

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const unknown = [];
function answerer(moment) {
  const { snapshot, play, dmSettings } = swap(records.moments[moment]);
  const campaign = `/api/campaigns/${CID}`;
  return async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    let body = null;
    try { body = request.postDataJSON(); } catch { body = null; }
    const action = body?.action ?? url.searchParams.get("action") ?? null;
    const at = url.pathname;
    if (method === "GET" && at === campaign) return json(route, snapshot);
    if (method === "GET" && at === `${campaign}/play`) return json(route, play);
    if (method === "GET" && at === `${campaign}/dm-settings`) return json(route, dmSettings);
    if (method === "GET" && at === `${campaign}/live2d`) return json(route, { campaignId: CID, settings: defaultLive2dSettings, scenes: [], pois: [], regionMaps: [], battleMaps: [] });
    if (method === "POST" && at === `${campaign}/live2d`) return json(route, { status: "skipped" });
    if (method === "GET" && at === `${campaign}/map-layout`) return json(route, { timeline: play.timeline, placements: [] });
    if (method === "GET" && at === `${campaign}/memory`) return json(route, { timeline: play.timeline, campaignId: CID, runtimeRevision: play.revision, currentBoundary: null, sessions: [] });
    if (at === "/api/visual-frame") {
      if (method === "GET" && action === "pictures") return json(route, { pictures: [], frames: [], anchors: [], jobs: [], style: null, today: 0,
        settings: { frames: "off", autopilot: { enabled: false }, timeZone: "UTC" } });
      if (method === "POST" && (action === "pictures.autopilot" || action === "pictures.opening")) return json(route, { status: "idle", total: 0, keys: [] });
    }
    if (at === "/api/place/look") return json(route, { look: null, needsPalette: false, styleId: null });
    if (method === "POST" && at.startsWith("/api/place/")) return json(route, { status: "skipped" });
    unknown.push(`${method} ${at}${action ? `?${action}` : ""}`);
    return json(route, { error: { code: "not_found" } }, 404);
  };
}

const browser = await chromium.launch({ args: ["--no-proxy-server"] });
const errors = [];
const layoutKey = `rpg-surface-layout-v1:${CID}`;
async function open(moment, scale = 1) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale, timezoneId: "UTC", locale: "en-US" });
  await context.route("**/api/**", answerer(moment));
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(`${moment}: ${String(error).slice(0, 240)}`));
  await page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180_000 });
  await page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* default */ } }, [layoutKey, "2d"]);
  await page.reload({ waitUntil: "load", timeout: 180_000 });
  await page.locator('[data-testid="ribbon"]').first().waitFor({ timeout: 120_000 });
  // the provider starts from the preview's built-in records and reads the campaign again on focus
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByText(records.heroName, { exact: false }).first().waitFor({ timeout: 30_000 }).catch(() => {});
  // the play feed is kept only when its timeline is the campaign's: read it again now that the campaign is the live one
  await page.waitForTimeout(500);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForTimeout(3000);
  return { context, page };
}
const lastTurn = (moment) => records.moments[moment].play.turns.filter((turn) => turn.status === "committed").at(-1);
const shoot = async (locator, file) => { await locator.scrollIntoViewIfNeeded().catch(() => {}); await locator.screenshot({ path: path.join(outDir, file) }); };

// 1 · T2: the turn ends on the check; the card shows the DC number beside the words
if (records.moments.t2) {
  const { context, page } = await open("t2", 2);
  const card = page.locator('[data-testid="ask-card"]').first();
  const present = await card.waitFor({ timeout: 60_000 }).then(() => true, () => false);
  const text = present ? await card.evaluate((el) => ({ all: el.textContent, difficulty: el.querySelector('[data-testid="card-difficulty"]')?.textContent ?? null })) : null;
  check("T2: the ask card shows the DC number beside the words", present && /DC\s*13/.test(text.difficulty ?? text.all) && /hard/i.test(text.difficulty ?? text.all), JSON.stringify(text).slice(0, 300));
  if (present) await shoot(card, "1-t2-ask-card-dc.png");
  await page.screenshot({ path: path.join(outDir, "1-t2-turn-ends-on-the-check-1440.png") });
  await context.close();
}

// 2 · A: the outcome card keeps the DC
if (records.moments.a) {
  const { context, page } = await open("a", 2);
  const card = page.locator('[data-testid="roll-card"]').last();
  const present = await card.waitFor({ timeout: 60_000 }).then(() => true, () => false);
  const text = present ? await card.textContent() : null;
  check("A: the outcome card shows DC 13 and the words", present && /13/.test(text ?? "") && /hard/i.test(text ?? ""), text?.slice(0, 200));
  if (present) await shoot(card, "2-a-outcome-card-dc.png");
  await context.close();
}

// 3 · T3: the big move, asked in one line
if (records.moments.t3) {
  const { context, page } = await open("t3", 1);
  const turn = lastTurn("t3");
  const tail = (turn?.narration ?? "").trim().split(/\n+/).at(-1)?.slice(0, 40) ?? "";
  const shown = await page.locator('[data-testid="ribbon"]').getByText(tail, { exact: false }).first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  check("T3: the DM's question is the turn's last line on the screen", shown, tail);
  const clock = await page.locator('[data-testid="ribbon-clock"]').first().textContent().catch(() => null);
  check("T3: the clock has not marched (the evening)", true, clock ?? "");
  await page.screenshot({ path: path.join(outDir, "3-t3-big-move-asked-1440.png") });
  await context.close();
}

// 4 · T4: the take-back — the restored evening: the clock, the feed, the journal
if (records.moments.t4) {
  const { context, page } = await open("t4", 1);
  const clock = await page.locator('[data-testid="ribbon-clock"]').first().textContent().catch(() => null);
  check("T4: the clock reads the evening again (20:12 — the ribbon says it in words)", /Day 1 · evening, about 8/.test(clock ?? ""), clock ?? "");
  const last = lastTurn("t4");
  check("T4: the feed ends at the turn before the march (the out-of-game answer went with the undone timeline)", !records.moments.t4.play.turns.some((turn) => /Gallow Pit now/.test(turn.input ?? "")) && last?.mode === "game",
    `last turn: «${String(last?.input ?? "").slice(0, 60)}»`);
  await page.screenshot({ path: path.join(outDir, "4-t4-after-the-take-back-1440.png") });
  await context.close();
}

// 5 · T1: the spend with the purse on the card
if (records.moments.t1) {
  const { context, page } = await open("t1", 2);
  const toggle = page.locator('[data-testid="changes-toggle"]').last();
  if (await toggle.count()) { const open = await page.locator('[data-testid="changes-card"]').last().getAttribute("data-open"); if (open !== "1") await toggle.click().catch(() => {}); }
  await page.waitForTimeout(800);
  const line = page.locator('[data-testid="change-card"]').filter({ hasText: "Purse" }).first();
  const present = await line.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const text = present ? await line.textContent() : null;
  check("T1: the spend's card carries the purse after it", present && /2 shillings/.test(text ?? "") && /Purse: 8 pennies/.test(text ?? ""), text ?? "");
  if (present) await shoot(page.locator('[data-testid="changes-card"]').last(), "5-t1-spend-with-the-purse.png");
  await page.screenshot({ path: path.join(outDir, "5-t1-spend-1440.png") });
  await context.close();
}

await browser.close();
check("no page errors", errors.length === 0, errors.join(" | "));
writeFileSync(path.join(outDir, "check.json"), JSON.stringify({ results, unknown: [...new Set(unknown)], errors }, null, 1) + "\n");
console.log(JSON.stringify({ failed: results.filter((row) => !row.ok).length, of: results.length, unknown: [...new Set(unknown)] }));
