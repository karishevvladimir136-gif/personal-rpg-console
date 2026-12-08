// WIZARD_POLISH_1 Part 5 (item 11): the speaker's face chip in all four layouts — 2D, hybrid, classic, story ($0,
// synthetic). The page is VIEWS_1's game route (src/app/preview/live2d/views-1/game: the live campaign shell and play
// surface on the synthetic Greywater records); every /api request is answered here from the same records, with one more
// saved turn where two people speak (nothing reaches a database, a model or a paid service; an unknown request is
// answered 404 and listed). In each layout: every line of speech whose speaker is clear carries a face chip before it —
// Corwin's portrait (he has one), Ilsa's initials disc (she has none) — the names in the text still link to their
// records, and a line whose speaker is not named («She glances at Corwin's table…») carries none.
//   PREVIEW_URL=http://127.0.0.1:3311 node --experimental-transform-types scripts/wizard-polish-1/face-chip-check.mjs [--out=docs/runs/wizard-polish-1]
// The server: `next dev` or `next start` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { GREYWATER_IDS as G } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { VIEWS_1_CAMPAIGN_ID as CID, VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1DmSettings, views1MapLayout, views1Pictures, views1Play, views1Snapshot } from "../../src/lib/ui/preview/views-1-fixture.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/wizard-polish-1"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (part, name, ok, detail = "") => { results.push({ part, name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} [${part}] ${name}${detail ? ` — ${detail}` : ""}`); };

// ---- the records: VIEWS_1's, and one more saved turn where Corwin and then Ilsa speak ----
const snapshot = views1Snapshot();
const nameOf = (entityId) => snapshot.entities.find((row) => row.id === entityId)?.name ?? "";
const corwin = nameOf(G.corwin), ilsa = nameOf(G.ilsa);
const corwinFirst = corwin.split(/\s+/u)[0], ilsaFirst = ilsa.split(/\s+/u).at(-1); // «Landlady Ilsa» is «Ilsa» in the prose
const play = views1Play();
const last = play.turns.at(-1);
const third = `Corwin sets his cup down. «The Counting House pays in paper now,» he says. «Paper burns.»\n${ilsaFirst} snorts at Corwin. «Paper buys rum, love. Drink up.»`
  .replace(/Corwin/gu, corwinFirst);
play.turns.push({ ...last, id: "00000000-0000-4000-8000-000000000712", input: "I wait for Corwin to answer.", narration: third,
  expectedRevision: last.committedRevision, committedRevision: last.committedRevision + 1, created_at: last.updated_at, updated_at: last.updated_at });
play.revision += 1;

const unknown = [];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const file = (route, pictureId) => {
  const entry = VIEWS_1_FILES[pictureId];
  if (!entry) return json(route, { error: { code: "not_found" } }, 404);
  return route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync(path.join(root, entry.path)) });
};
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
  if (method === "GET" && at === `${campaign}/play`) return json(route, play);
  if (method === "GET" && at === `${campaign}/live2d`) return json(route, views1Board());
  if (method === "POST" && at === `${campaign}/live2d`) return json(route, { status: "skipped" });
  if (method === "GET" && at === `${campaign}/map-layout`) return json(route, views1MapLayout());
  if (method === "GET" && at === `${campaign}/dm-settings`) return json(route, views1DmSettings);
  if (method === "GET" && at === `${campaign}/memory`) return json(route, { timeline: play.timeline, campaignId: CID, runtimeRevision: 5, currentBoundary: null, sessions: [] });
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

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-US" });
await context.route("**/api/**", answer);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));
const layoutKey = `rpg-surface-layout-v1:${CID}`;

for (const layout of ["2d", "hybrid", "classic", "story"]) {
  await page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180_000 });
  await page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* default */ } }, [layoutKey, layout]);
  await page.reload({ waitUntil: "load", timeout: 180_000 });
  const marker = layout === "classic" ? '[data-layout="classic"]' : `[data-testid="play-surface"][data-layout="${layout}"]`;
  await page.locator(marker).first().waitFor({ timeout: 120_000 });
  // the last turn's prose: its second line of speech is the newest paragraph on screen
  await page.locator('[data-testid="story-paragraph"]').filter({ hasText: "Paper buys rum" }).first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  const rows = await page.$$eval('[data-testid="story-paragraph"]', (list) => list.map((el) => {
    const chip = el.querySelector('[data-testid="speaker-chip"]');
    const box = chip?.getBoundingClientRect();
    return { text: (el.textContent ?? "").replace(/\s+/gu, " ").trim(), speaker: el.dataset.speaker ?? null, chip: !!chip,
      img: !!chip?.querySelector("img"), initials: chip && !chip.querySelector("img") ? (chip.textContent ?? "").trim() : null,
      first: chip ? el.firstElementChild === chip : null, size: box ? Math.round(box.width) : 0,
      links: [...el.querySelectorAll('[data-testid="name-link"]')].map((link) => link.getAttribute("data-link")) };
  }));
  const find = (words) => rows.find((row) => row.text.includes(words));
  const show = (row) => (row ? JSON.stringify({ ...row, text: row.text.slice(0, 60) }) : "none");
  const paper = find("pays in paper"), rum = find("Paper buys rum"), late = find("Barges are late"), glance = find("Counting House. They");
  check("Part 3", `${layout}: Corwin's line carries his portrait chip, first in the line`, paper?.speaker === G.corwin && paper.img && paper.first && paper.size >= 18 && paper.size <= 32,
    show(paper));
  check("Part 3", `${layout}: Ilsa's lines carry her initials disc (no portrait on record)`, rum?.speaker === G.ilsa && !rum.img && /^[A-Z]{1,2}$/u.test(rum.initials ?? "")
    && late?.speaker === G.ilsa && late.chip, `${show(rum)} · ${show(late)}`);
  check("Part 3", `${layout}: the names still link to the records`, (rum?.links ?? []).includes(`entity:${G.corwin}`) && (glance?.links ?? []).includes(`entity:${G.corwin}`),
    `${JSON.stringify(rum?.links)} · ${JSON.stringify(glance?.links)}`);
  check("Part 3", `${layout}: «She glances at Corwin's table…» carries no chip (the speaker is not named; Corwin is not her)`, glance && !glance.chip, show(glance));
  const target = page.locator('[data-testid="story-paragraph"]').filter({ hasText: "pays in paper" }).first();
  await target.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(outDir, `face-chip-${layout}-1440.png`) });
}
check("Part 5", "No page error", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const summary = { passed: results.filter((row) => row.ok).length, total: results.length, unknown: [...new Set(unknown)] };
writeFileSync(path.join(outDir, "face-chip-check.json"), JSON.stringify({ results, ...summary }, null, 2));
console.log(`\n${summary.passed}/${summary.total}${summary.unknown.length ? ` · unknown: ${summary.unknown.join(", ")}` : ""}`);
process.exitCode = summary.passed === summary.total ? 0 : 1;
