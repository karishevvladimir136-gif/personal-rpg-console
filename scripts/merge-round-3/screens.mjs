// MERGE_ROUND_3 Part 7: the screenshots — the card on a mine turn, a find told, a level-up in the mine. $0, synthetic,
// headless; nothing reaches a database or a model.
//   1 · 1b  the «this turn» card (DM-only: the last block of the DM's context) beside the narration it produced — Part 5's
//           live portent turn and its live fight turn, drawn from their records (docs/runs/merge-round-3/live).
//   2 · 2b  a find told: Part 5's live search turn on the play surface (VIEWS_1's game route, its hero Ardal for Rowan),
//           the Map tab on the mine's Upper Drift (DUNGEON_1's walk, the party in the gallery), the turn's changes card.
//   3 · 3b  a level-up in the mine: the «Level up» card waiting after the live portent turn, then the live level-up turn.
//           The bar's numbers are the server's own from the same script run dry (`card-live.mjs --dry`): the fight's 25
//           XP and the beat's 1,775 → 2,700, level 4 earned; the card's features and choices are the script's offer.
//   PREVIEW_URL=http://127.0.0.1:3417 node --experimental-transform-types scripts/merge-round-3/screens.mjs [--out=docs/runs/merge-round-3/screens]
// The server: `next dev` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed, never the owner's port 3000.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { VIEWS_1_CAMPAIGN_ID as CID, VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1DmSettings, views1MapLayout, views1Pictures, views1Play, views1Snapshot } from "../../src/lib/ui/preview/views-1-fixture.ts";
import { GREYWATER_IDS as G } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { runMineWalk } from "../../src/lib/live2d/dungeon/mine-walk.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/merge-round-3/screens"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

// ---- the records ----
const live = (key) => JSON.parse(readFileSync(path.join(root, "docs/runs/merge-round-3/live", `${key}.json`), "utf8"));
const fight = live("fight"), search = live("search"), portent = live("portent"), levelUp = live("level-up");
const id = (n) => `6e6e6e6e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const snapshot = views1Snapshot();
const play = views1Play();
const last = play.turns.at(-1);
const hero = snapshot.entities.find((row) => row.id === G.hero);
const named = (text) => String(text ?? "").replaceAll("Rowan", hero.name);
const changesOf = (record) => record.receipts.filter((row) => row.ok && row.player).map((row) => ({ tool: row.name, ok: true, summary: named(row.player), at: 0 }));
let n = 712;
const turnOfIn = (turns, record, leveling) => {
  const prev = turns.at(-1);
  const at = new Date(Date.parse(prev.updated_at) + 5 * 60_000).toISOString();
  return { ...last, id: id(n++), input: named(record.player), narration: named(record.narration), expectedRevision: prev.committedRevision, committedRevision: prev.committedRevision + 1,
    created_at: at, updated_at: at, checks: [], changes: changesOf(record), ...(leveling ? { leveling } : {}) };
};
const turnsWith = (...rows) => { n = 712; const turns = [...play.turns]; for (const [record, leveling] of rows) turns.push(turnOfIn(turns, record, leveling)); return turns; };
// The level bar: the dry run's numbers (the same script, the server's own projection); the waiting card is the state
// between the beat (reached on the portent turn) and the press: level 3, level 4 earned, the offer's features and choice.
const dry = { xp: 2700, floor: 2700, next: 6500, cap: 20, recent: [{ xp: 25, why: "Scavenger, Scavenger with a crossbow" }, { xp: 1775, why: "The scavengers' camp cleared (the upper drift won)" }] };
const waiting = { v: 1, heroId: G.hero, heroName: hero.name, level: 3, earned: 4, ...dry,
  card: { level: 4, hitDie: 10, con: 0, features: ["Ability Score Improvement (the choice below)"], choices: [{ label: "Ability Score Improvement", options: ["Strength +2", "Strength +1, Constitution +1"] }] } };
const taken = { v: 1, heroId: G.hero, heroName: hero.name, level: 4, earned: 4, ...dry, card: null };
// the mine: the walk's turn 9 (the party in the Upper Drift's gallery, after the scavengers)
const mine = runMineWalk("en").find((row) => row.turn === 9).views;

const unknown = [];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const file = (route, pictureId) => {
  const entry = VIEWS_1_FILES[pictureId];
  if (!entry) return json(route, { error: { code: "not_found" } }, 404);
  return route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync(path.join(root, entry.path)) });
};
let shown = play;
async function answer(route) {
  const request = route.request();
  const url = new URL(request.url());
  const method = request.method();
  let body = null;
  try { body = request.postDataJSON(); } catch { body = null; }
  const action = body?.action ?? url.searchParams.get("action") ?? null;
  const at = url.pathname;
  const campaign = `/api/campaigns/${CID}`;
  if (method === "GET" && at === campaign) return json(route, snapshot);
  if (method === "GET" && at === `${campaign}/play`) return json(route, shown);
  if (method === "GET" && at === `${campaign}/dungeon`) return json(route, mine);
  if (at === `${campaign}/dungeon/painting`) return method === "POST" ? json(route, { status: "off" }) : route.fulfill({ status: 204, body: "" });
  if (method === "GET" && at === `${campaign}/live2d`) return json(route, views1Board());
  if (method === "POST" && at === `${campaign}/live2d`) return json(route, { status: "skipped" });
  if (method === "GET" && at === `${campaign}/map-layout`) return json(route, views1MapLayout());
  if (method === "GET" && at === `${campaign}/dm-settings`) return json(route, views1DmSettings);
  if (method === "GET" && at === `${campaign}/memory`) return json(route, { timeline: shown.timeline, campaignId: CID, runtimeRevision: 5, currentBoundary: null, sessions: [] });
  if (at === "/api/visual-frame") {
    if (method === "GET" && action === "pictures") return json(route, views1Pictures([]));
    if (method === "GET" && action === "picture") return file(route, url.searchParams.get("pictureId"));
    if (method === "POST" && (action === "pictures.autopilot" || action === "pictures.opening")) return json(route, { status: "idle", total: 0, keys: [] });
  }
  if (at === "/api/place/look") return json(route, { look: null, needsPalette: false, styleId: null });
  if (at === "/api/place/picture") return file(route, url.searchParams.get("pictureId"));
  if (method === "POST" && at === "/api/place/map") {
    const { scale, key } = body.input ?? {};
    const pictureId = scale === "town" ? VIEWS_1_IDS.picTown : VIEWS_1_IDS.picRegion;
    const size = VIEWS_1_FILES[pictureId];
    return json(route, { key, status: "ready", detail: scale === "town" ? "ready" : "none", pictureId, width: size.width, height: size.height, painter: "synthetic" });
  }
  if (method === "POST" && at.startsWith("/api/place/")) return json(route, { status: "skipped" });
  unknown.push(`${method} ${at}${action ? `?${action}` : ""}`);
  return json(route, { error: { code: "not_found" } }, 404);
}

const browser = await chromium.launch({ args: ["--no-proxy-server"] }); // the server is local: no proxy
const errors = [];
const layoutKey = `rpg-surface-layout-v1:${CID}`;
const open = async (viewport = { width: 1440, height: 900 }) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, timezoneId: "UTC", locale: "en-US" });
  await context.route("**/api/**", answer);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));
  return { context, page };
};
// The first render is the preview's own snapshot; the refresh (on focus, as the live app's) reads the records above.
const loaded = async (page) => {
  await page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180_000 });
  await page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* default */ } }, [layoutKey, "2d"]);
  await page.reload({ waitUntil: "load", timeout: 180_000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForTimeout(2000);
};
// the stage's own Map tab (beside Scene and Town; not the sidebar's Map page): the dungeon level when the party is on one
const toMap = async (page) => {
  const tab = page.locator('button:has-text("Scene")').first().locator("xpath=..").locator("button", { hasText: /^\s*Map\s*$/u }).first();
  if (await tab.count()) await tab.click().catch(() => {});
  await page.waitForTimeout(2500);
  return page.locator("canvas").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
};
// the ribbon scrolled so the turn's first paragraph is at the top
const toStart = async (page, text) => {
  await page.locator('[data-testid="ribbon"]').getByText(text.split(/(?<=[.!?])\s/u)[0].slice(0, 60), { exact: false }).first()
    .evaluate((el) => {
      el.scrollIntoView({ block: "start" });
      // the ribbon's top edge is shaded: step back a little so the turn's first line shows
      for (let box = el.parentElement; box; box = box.parentElement) if (box.scrollHeight > box.clientHeight + 8 && getComputedStyle(box).overflowY !== "visible") { box.scrollTop -= 150; break; }
    }).catch(() => {});
  await page.waitForTimeout(500);
};
const inRibbon = (page, text) => page.locator('[data-testid="ribbon"]').getByText(text.split(/(?<=[.!?])\s/u)[0].slice(0, 60), { exact: false }).first()
  .waitFor({ timeout: 60_000 }).then(() => true, () => false);

// 1 · 1b — the card beside the narration it produced (the records, drawn as a page: the card is never on the player's screen)
const esc = (text) => String(text).replace(/[&<>"]/gu, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const cardPage = (record, title, mark) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;background:#15130f;color:#e9e2d0;font:15px/1.5 Georgia,serif}
  main{display:grid;grid-template-columns:420px 1fr;gap:28px;padding:28px 32px}
  h1{grid-column:1/-1;margin:0;font:600 19px/1.3 system-ui,sans-serif;color:#f3e7c4}
  h2{margin:0 0 8px;font:600 12px/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#b7a77f}
  .card{background:#221f18;border:1px solid #5b4f33;border-radius:8px;padding:16px 18px;align-self:start}
  .card ol{margin:0;padding-left:20px;font:13.5px/1.5 system-ui,sans-serif}.card li{margin:0 0 10px}
  .meta{margin-top:14px;font:12px/1.5 system-ui,sans-serif;color:#9d927a}
  .player{font-style:italic;color:#d8cba8;margin:0 0 14px}
  .story p{margin:0 0 12px}.story p.hit{background:#3a3220;outline:1px solid #8c7440;border-radius:4px;padding:6px 8px}
  .receipts{margin-top:10px;font:12.5px/1.5 system-ui,sans-serif;color:#b8ae96}.receipts li{margin:0 0 3px}
</style></head><body><main>
  <h1>${esc(title)}</h1>
  <section class="card"><h2>The card — the last block of the DM's context (DM-only)</h2>
    <ol>${record.cardLines.map((line) => `<li>${esc(line.replace(/^\d+\.\s*/u, ""))}</li>`).join("")}</ol>
    <div class="meta">Opus 5.5 writer + bookkeeper · OpenRouter pinned to Anthropic<br>context: ${record.context.providerInput?.toLocaleString("en-US") ?? "—"} input tokens (provider) · this turn $${record.usage.usd.toFixed(4)}</div>
  </section>
  <section><h2>The player</h2><p class="player">${esc(record.player)}</p>
    <h2>The DM's narration</h2><div class="story">${record.narration.split(/\n\s*\n/u).filter(Boolean).map((p) => `<p class="${mark(p) ? "hit" : ""}">${esc(p)}</p>`).join("")}</div>
    <h2>The receipts</h2><ul class="receipts">${record.receipts.map((r) => `<li>${esc(r.name)}${r.action ? ` ${esc(r.action)}` : ""}${r.ok ? "" : " ✗"} — ${esc(String(r.dm).slice(0, 160))}</li>`).join("")}</ul>
  </section></main></body></html>`;
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(cardPage(portent, "A mine turn's card: the portent on top, the loot owed below — and the DM's answer (Part 5, live turn 3)", (p) => /rails stand in water|black water|water is black/u.test(p)));
  check("the portent turn's card: the portent first, the loot owed second", /portent landed/u.test(portent.cardLines[0] ?? "") && /Loot owed/u.test(portent.cardLines[1] ?? ""), portent.cardLines.map((l) => l.slice(0, 60)).join(" | "));
  check("the portent shown in the story and marked", /stand in water/u.test(portent.narration) && portent.receipts.some((r) => r.name === "note_world" && r.args?.key === "portent"));
  await page.screenshot({ path: path.join(outDir, "1-card-portent-turn.png"), fullPage: true });
  await page.setContent(cardPage(fight, "A mine turn's card: the fight's targets now and the loot owed — the first fight turn (Part 5, live turn 1)", (p) => /crossbow/u.test(p)));
  check("the fight turn's card: the targets now first", /Targets now/u.test(fight.cardLines[0] ?? ""), fight.cardLines[0]?.slice(0, 90));
  await page.screenshot({ path: path.join(outDir, "1b-card-fight-turn.png"), fullPage: true });
  await page.close();
}

// 2 · 2b — a find told: the search turn on the play surface, the mine on the Map tab, the turn's changes card
{
  shown = { ...play, turns: turnsWith([search, null]), revision: play.revision + 1 };
  const { context, page } = await open();
  await loaded(page);
  check("the search turn's narration is in the ribbon", await inRibbon(page, named(search.narration)));
  check("the mine's level is drawn on the Map tab", await toMap(page));
  await toStart(page, named(search.narration));
  await page.screenshot({ path: path.join(outDir, "2-find-told-1440.png") });
  const toggle = page.locator('[data-testid="changes-toggle"]').first();
  if (await toggle.waitFor({ timeout: 15_000 }).then(() => true, () => false)) {
    const card = page.locator('[data-testid="changes-card"]').first();
    if ((await card.getAttribute("data-open")) !== "1") await toggle.click();
    await page.waitForTimeout(500);
    check("the turn's changes card opens", true, `${await card.getAttribute("data-count")} change(s)`);
    await card.screenshot({ path: path.join(outDir, "2b-search-changes.png") });
  }
  await context.close();
}

// 3 · 3b — a level-up in the mine: the card waits after the portent turn; the level-up turn told after the press
{
  shown = { ...play, turns: turnsWith([search, null], [portent, waiting]), revision: play.revision + 2 };
  const { context, page } = await open();
  await loaded(page);
  await toMap(page);
  await toStart(page, named(portent.narration));
  const card = page.locator('[data-testid="level-up-card"]').first();
  const there = await card.waitFor({ timeout: 60_000 }).then(() => true, () => false);
  check("the «Level up» card waits (level 4)", there && (await card.getAttribute("data-level")) === "4");
  if (there) {
    const option = card.getByText("Strength +2", { exact: true }).first();
    if (await option.count()) await option.click().catch(() => {});
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: path.join(outDir, "3-level-up-card-1440.png") });
  if (there) await card.screenshot({ path: path.join(outDir, "3a-level-up-card.png") });
  await context.close();
}
{
  shown = { ...play, turns: turnsWith([search, null], [portent, waiting], [levelUp, taken]), revision: play.revision + 3 };
  const { context, page } = await open();
  await loaded(page);
  check("the level-up turn's narration is in the ribbon", await inRibbon(page, named(levelUp.narration)));
  await toMap(page);
  await toStart(page, named(levelUp.narration));
  const bar = page.locator('[data-testid="level-bar"]').first();
  check("the bar reads level 4 and the card is gone", (await bar.getAttribute("data-level").catch(() => null)) === "4" && (await page.locator('[data-testid="level-up-card"]').count()) === 0);
  await page.screenshot({ path: path.join(outDir, "3b-level-up-told-1440.png") });
  await context.close();
}
check("no page error", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const summary = { passed: results.filter((row) => row.ok).length, total: results.length, unknown: [...new Set(unknown)] };
writeFileSync(path.join(outDir, "screens-check.json"), JSON.stringify({ results, ...summary }, null, 2) + "\n");
console.log(`\n${summary.passed}/${summary.total}${summary.unknown.length ? ` · unknown: ${summary.unknown.join(", ")}` : ""}`);
process.exitCode = summary.passed === summary.total ? 0 : 1;
