// CHECK_TURN_1 Part 4 item 11: the turn that ends on the ask, the card before the roll, the tumble mid-way, the settled
// 20 with its flash, a d8 damage roll, the outcome turn — headless, $0, synthetic. The app's pages are VIEWS_1's game
// route (the live campaign shell and play surface on the synthetic Greywater records) with every /api request answered
// here: one more saved turn that ends on Ardal's Insight check, then the Roll click — the POST is answered with the turn
// in flight, and a moment later /play holds the outcome turn (a natural 20, fixed here: nothing rolls, nothing reaches a
// database or a model). The d8 damage roll and a second look at the crit are /preview/dice's.
//   PREVIEW_URL=http://127.0.0.1:3417 node --experimental-transform-types scripts/check-turn-1/screens.mjs [--out=docs/runs/check-turn-1/screens]
// The server: `next dev` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { VIEWS_1_CAMPAIGN_ID as CID, VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1DmSettings, views1MapLayout, views1Pictures, views1Play, views1Snapshot } from "../../src/lib/ui/preview/views-1-fixture.ts";
import { GREYWATER_IDS as G } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/check-turn-1/screens"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

// ---- the records: VIEWS_1's, one more saved turn that ends on the ask, then the outcome after the click ----
const snapshot = views1Snapshot();
const play = views1Play();
const last = play.turns.at(-1);
const hero = snapshot.entities.find((row) => row.id === G.hero);
const ask = {
  id: "00000000-0000-4000-8000-0000000007a1", actorId: G.hero, actorName: hero?.name ?? "Ardal", kind: "skill", reason: "Insight: read Ilsa's face", skill: "Insight",
  difficulty: "hard", dc: null, modifier: 3, addends: [{ source: "Wisdom", value: 1, kind: "sheet" }, { source: "Proficiency", value: 2, kind: "sheet" }],
  advantage: "normal", advantageReason: null, roll: { actorRef: G.hero, kind: "skill", skill: "Insight", reason: "Insight: read Ilsa's face", difficulty: "hard", formula: "1d20" },
};
const asking = { ...last, id: "00000000-0000-4000-8000-000000000712", input: "I ask Ilsa again who stopped paying the pilots, and I watch her face.",
  narration: "Ilsa wipes the same wet ring off the counter twice. Her eyes go to the Counting House clerk by the fire, then back to you.\n«Nobody pays the pilots now,» she says. «That's all I know, love.»\nShe sets the cloth down and waits.",
  askedCheck: ask, expectedRevision: last.committedRevision, committedRevision: last.committedRevision + 1, created_at: last.updated_at, updated_at: last.updated_at };
play.turns.push(asking);
play.revision += 1;
const outcomeNarration = "Her hand stops on the cloth. Under the counter she keeps a folded paper with the Counting House's red seal, and her thumb has gone to it twice while she talked.\n«They paid me to say the barges were late,» she says under her breath. «Five silver a week. The pilots were paid to stay home.» She glances at the clerk. «He brings it on Fridays.»\nThe clerk by the fire turns a page of his newspaper and does not look up.";
let flight = null; // the Roll's own turn: in flight, then saved
const outcomeTurn = (operationId, status) => ({
  ...asking, id: operationId, input: askAnswerLine(ask), status, askedCheck: undefined, narration: status === "committed" ? outcomeNarration : null,
  expectedRevision: asking.committedRevision, committedRevision: status === "committed" ? asking.committedRevision + 1 : null,
  created_at: flight.at, updated_at: new Date().toISOString(),
  checks: status === "committed" ? [{ id: "00000000-0000-4000-8000-0000000007c1", kind: "skill", actorId: G.hero, actorName: ask.actorName, dice: [20], kept: 20, modifier: 3, total: 23,
    success: true, dc: null, difficulty: "hard", advantage: "normal", interactive: false, canReroll: false, rollNumber: 1, reason: ask.reason, natural: "crit", addends: ask.addends }] : [],
  changes: status === "committed" ? [{ tool: "roll", ok: true, summary: "Insight: read Ilsa's face: 23 — critical", at: 0 }] /* receipt-text chip.roll: «reason: total — verdict» */ : [],
});
const currentPlay = () => {
  if (!flight) return play;
  const saved = Date.now() - flight.started > 2600;
  return { ...play, revision: play.revision + (saved ? 1 : 0), turns: [...play.turns, outcomeTurn(flight.operationId, saved ? "committed" : "generating")] };
};

const unknown = [];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const file = (route, pictureId) => {
  const entry = VIEWS_1_FILES[pictureId];
  if (!entry) return json(route, { error: { code: "not_found" } }, 404);
  return route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync(path.join(root, entry.path)) });
};
const calls = [];
async function answer(route) {
  const request = route.request();
  calls.push(`${request.method()} ${new URL(request.url()).pathname.replace(/^\/api\/campaigns\/[^/]+/u, "~")}`);
  const url = new URL(request.url());
  const method = request.method();
  let body = null;
  try { body = request.postDataJSON(); } catch { body = null; }
  const action = body?.action ?? url.searchParams.get("action") ?? null;
  const at = url.pathname;
  const campaign = `/api/campaigns/${CID}`;
  if (method === "GET" && at === campaign) return json(route, snapshot);
  if (method === "GET" && at === `${campaign}/play`) return json(route, currentPlay());
  // the Roll click: the answer line as the next game turn (checked here), answered with the turn in flight
  if (method === "POST" && at === `${campaign}/turns`) {
    check("the Roll button sends the check's answer line as a game turn", body?.mode === "game" && body?.input === askAnswerLine(ask), JSON.stringify({ mode: body?.mode, input: body?.input }));
    flight = { operationId: body.operationId, started: Date.now(), at: new Date().toISOString() };
    return json(route, outcomeTurn(flight.operationId, "generating"));
  }
  if (method === "GET" && flight && at === `${campaign}/turns/${flight.operationId}`) return json(route, currentPlay().turns.at(-1));
  if (method === "GET" && flight && at === `${campaign}/turns/${flight.operationId}/stream`) return route.fulfill({ status: 404, body: "" });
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

const browser = await chromium.launch({ args: ["--no-proxy-server"] }); // the server is local: no proxy (the dev server's socket fails through one)
const errors = [];
const layoutKey = `rpg-surface-layout-v1:${CID}`;
const open = async (scale) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale, timezoneId: "UTC", locale: "en-US" });
  await context.route("**/api/**", answer);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));
  if (process.argv.includes("--debug")) {
    page.on("console", (message) => { if (message.type() === "error" || message.type() === "warning") console.log("console:", message.type(), message.text().slice(0, 300)); });
    page.on("request", (request) => { if (!/_next|\.css|\.js|favicon|hmr/u.test(request.url())) console.log("request:", request.method(), request.url().slice(0, 160)); });
    page.on("response", (response) => { if (response.status() >= 400) console.log("status:", response.status(), response.url().slice(0, 160)); });
    page.on("requestfailed", (request) => console.log("failed:", request.url().slice(0, 160), request.failure()?.errorText));
  }
  return { context, page };
};

// 1 · 2 · 3 · 4 · 6 — the play surface (2D layout): the ask in the ribbon, the click, the outcome
{
  const { context, page } = await open(1);
  await page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180_000 });
  await page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* default */ } }, [layoutKey, "2d"]);
  await page.reload({ waitUntil: "load", timeout: 180_000 });
  const card = page.locator('[data-testid="ask-card"]').first();
  if (process.argv.includes("--debug")) {
    await page.waitForTimeout(8_000);
    console.log(JSON.stringify(await page.evaluate(async (cid) => { const p = await (await fetch(`/api/campaigns/${cid}/play`)).json(); return p.turns.map((t) => [t.id.slice(-3), t.status, t.mode, t.created_at, !!t.askedCheck]); }, CID)));
    console.log(JSON.stringify(calls));
    console.log("hydrated:", await page.evaluate(() => Object.keys(document.querySelector('[data-testid="ribbon"]') ?? {}).some((key) => key.startsWith("__react"))));
    console.log(JSON.stringify({ errors, unknown, ribbon: await page.locator('[data-testid="ribbon"]').count(), lead: await page.evaluate(() => document.querySelector(`[data-testid="ribbon"]`)?.innerText.slice(-1200) ?? "") }, null, 1));
    process.exit(0);
  }
  await card.waitFor({ timeout: 120_000 });
  await page.waitForTimeout(1500);
  const shown = await card.evaluate((el) => ({ text: el.textContent, difficulty: el.querySelector('[data-testid="card-difficulty"]')?.textContent ?? null,
    addends: el.querySelector('[data-testid="ask-addends"]')?.textContent ?? null, die: el.querySelector('[data-testid="die-roll"]')?.getAttribute("aria-label") ?? null }));
  check("the turn ends on the ask: its card in the ribbon names the check, the bonus with its sources, the difficulty in words", shown.text.includes("Insight: read Ilsa's face")
    && /Wisdom/.test(shown.addends ?? "") && /Proficiency/.test(shown.addends ?? "") && /hard/i.test(shown.difficulty ?? "") && !/DC/.test(shown.difficulty ?? ""), JSON.stringify(shown).slice(0, 300));
  await page.screenshot({ path: path.join(outDir, "1-turn-ends-on-the-ask-1440.png") });
  // 2 · the card before the roll, close (device scale 2: a person reads it)
  {
    const sharp = await open(2);
    await sharp.page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180_000 });
    await sharp.page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* default */ } }, [layoutKey, "2d"]);
    await sharp.page.reload({ waitUntil: "load", timeout: 180_000 });
    const sharpCard = sharp.page.locator('[data-testid="ask-card"]').first();
    await sharpCard.waitFor({ timeout: 120_000 });
    await sharp.page.waitForTimeout(800);
    await sharpCard.screenshot({ path: path.join(outDir, "2-card-before-the-roll.png") });
    await sharp.context.close();
  }
  // the click: the dice turn while the turn is on its way
  await page.locator('[data-testid="ask-roll"]').click();
  const waiting = await page.locator('[data-testid="ask-card"][data-waiting="1"] [data-testid="die-roll"][data-waiting="1"]').first().waitFor({ timeout: 5_000 }).then(() => true, () => false);
  await page.waitForTimeout(250);
  check("after the click the card's dice keep turning until the outcome turn is saved", waiting);
  await page.screenshot({ path: path.join(outDir, "3a-rolling-while-the-turn-runs-1440.png") });
  // the outcome turn arrives: the roll card at the picture's edge tumbles once (820 ms) and settles on the record's 20
  const rollCard = page.locator('[data-testid="roll-card"]').first();
  const tumbling = await page.locator('[data-testid="roll-card"] [data-testid="die-roll"][data-rolling="1"]').first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await page.waitForTimeout(330);
  check("the outcome's roll card tumbles once when the turn arrives", tumbling);
  await rollCard.screenshot({ path: path.join(outDir, "3-tumble-mid-way.png") }).catch(() => {});
  await page.waitForTimeout(900);
  const settled = await rollCard.evaluate((el) => ({ rolling: !!el.querySelector('[data-rolling="1"]'), text: el.textContent }));
  check("it settles on the server's number: 20 + 3 = 23, the verdict across the card in its own word", !settled.rolling && /20\s*\+\s*3\s*=\s*23/.test(settled.text) && /CRITICAL SUCCESS/.test(settled.text), settled.text.slice(0, 200));
  check("the ask card is gone once the outcome turn is saved", (await page.locator('[data-testid="ask-card"]').count()) === 0);
  const told = await page.locator('[data-testid="ribbon"]').getByText("Her hand stops on the cloth", { exact: false }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  check("the outcome turn's narration follows the card in the ribbon", told);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, "6-outcome-turn-1440.png") });
  await rollCard.screenshot({ path: path.join(outDir, "4-settled-20-surface.png") }).catch(() => {});
  await context.close();
}

// 4 · 5 — /preview/dice: the Story card's natural 20 with its flash, and a d8 damage roll (device scale 2)
{
  const { context, page } = await open(2);
  await page.goto(`${base}/preview/dice?lang=en`, { waitUntil: "load", timeout: 180_000 });
  const crit = page.locator('[data-testid="dice-story"] section.moment-card').nth(0);
  await crit.waitFor({ timeout: 120_000 });
  await page.waitForTimeout(600);
  await crit.locator("button.moment-die").click();
  await page.waitForTimeout(400);
  await crit.screenshot({ path: path.join(outDir, "3b-story-card-tumble-mid-way.png") });
  await page.waitForTimeout(700);
  const band = await crit.locator('[data-testid="card-verdict"]').textContent().catch(() => null);
  check("the Story card's natural 20: «CRITICAL SUCCESS» across the card", band === "CRITICAL SUCCESS", band ?? "none");
  await page.waitForTimeout(150);
  await crit.screenshot({ path: path.join(outDir, "4-settled-20-with-flash.png") });
  const hit = page.locator('[data-testid="dice-story"] section.moment-card').nth(2);
  await hit.locator("button.moment-die").click();
  await page.waitForTimeout(1400);
  const damage = await hit.locator('[data-testid="card-damage"]').evaluate((el) => ({ text: el.textContent, d8: !!el.querySelector('svg[data-sides="8"]') })).catch(() => null);
  check("a d8 damage roll: the d8's own shape, «6 + 3 = 9»", !!damage?.d8 && /6\s*\+\s*3\s*=\s*9/.test(damage.text ?? ""), JSON.stringify(damage));
  await hit.screenshot({ path: path.join(outDir, "5-d8-damage-roll.png") });
  await page.locator('[data-testid="dice-shapes"]').screenshot({ path: path.join(outDir, "0-every-shape.png") });
  await context.close();
}
check("no page error", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const summary = { passed: results.filter((row) => row.ok).length, total: results.length, unknown: [...new Set(unknown)] };
writeFileSync(path.join(outDir, "screens-check.json"), JSON.stringify({ results, ...summary }, null, 2) + "\n");
console.log(`\n${summary.passed}/${summary.total}${summary.unknown.length ? ` · unknown: ${summary.unknown.join(", ")}` : ""}`);
process.exitCode = summary.passed === summary.total ? 0 : 1;
