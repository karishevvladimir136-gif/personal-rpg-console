// LOOT_1 Part 4 item 12: the «gained» card with the thumbs of three found things, the search turn it belongs to, and the
// sheet with a thing and its fragment — headless, $0, synthetic. The pages are VIEWS_1's game route and the inventory
// route (src/app/preview/live2d/views-1/character) on the synthetic Greywater records, with every /api request answered
// here: one more saved turn — the live search's narration (--turn, a turn file of the live runs; its hero Rowan is
// Greywater's Ardal here) — whose changes give Ardal the mine's three found things (Undertow, Maren's Oilskin, the
// Climber's Ruby: put on one turn for the shot, as three «Gained» lines). The things are the mine ledger's rows written as
// the loot tool writes them (itemArgs: the line and the told fragments; the ring with the second piece Arcana learned),
// each with its picture from item 11 (docs/runs/loot-1/pictures, fal flux-2-pro, $0.09). Nothing reaches a database or
// a model.
//   PREVIEW_URL=http://127.0.0.1:3417 node --experimental-transform-types scripts/loot/loot-1-screens.mjs \
//     --turn=docs/runs/loot-1/live/run-4/turn-1.json [--out=docs/runs/loot-1/screens]
// The server: `next dev` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { VIEWS_1_CAMPAIGN_ID as CID, VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1DmSettings, views1MapLayout, views1Pictures, views1Play, views1Snapshot } from "../../src/lib/ui/preview/views-1-fixture.ts";
import { GREYWATER_IDS as G } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { itemArgs } from "../../src/lib/loot/tool.ts";
import { obviousKind } from "../../src/lib/inventory/model.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/loot-1/screens"));
const turnFile = path.resolve(root, flag("turn", "docs/runs/loot-1/live/run-4/turn-1.json"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "/opt/node24/lib/node_modules/playwright");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`); };

// ---- the records ----
const id = (n) => `6e6e6e6e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ledger = JSON.parse(readFileSync(path.join(root, "docs/runs/loot-1/mine-ledger.json"), "utf8"));
const thingOf = (key) => ledger.things.find((row) => row.key === key);
const live = JSON.parse(readFileSync(turnFile, "utf8"));
const snapshot = views1Snapshot();
const play = views1Play();
const last = play.turns.at(-1);
const at = last.updated_at;
const hero = snapshot.entities.find((row) => row.id === G.hero);
const pack = { id: id(950), campaign_id: CID, revision: 1, updated_at: at, name: `${hero.name}'s pack`, kind: "player", entity_id: G.hero };
const corwinPack = { id: id(951), campaign_id: CID, revision: 1, updated_at: at, name: "Corwin's pack", kind: "companion", entity_id: G.corwin };
/** A ledger thing as the loot tool's take writes it (item create with itemArgs), `told` pieces of its story known. */
const itemOf = (n, key, told) => {
  const thing = { ...thingOf(key), told };
  const args = itemArgs(thing, G.hero, false);
  return {
    id: id(n), campaign_id: CID, revision: 1, updated_at: at, name: args.name, category: obviousKind(args.name, args.category) ?? args.category, quantity: 1,
    description: args.description, mechanics: args.properties, owner_entity_id: G.hero, storage_id: pack.id, equipped_entity_id: null, equipped_slot: null, rarity: args.rarity,
    detail: { ...(args.bonuses ? { bonuses: args.bonuses } : {}), ...(args.rule ? { rule: args.rule } : {}), ...(args.attunement ? { attunement: true } : {}),
      history: [{ at: play.worldMinutes, event: "created", note: args.description }, ...(told > 1 ? [{ at: play.worldMinutes + 2, event: "modified", note: `learned: ${thing.fragments[told - 1]}` }] : [])] },
  };
};
const FOUND = [
  { key: "undertow", item: id(960), picture: id(970), file: "docs/runs/loot-1/pictures/undertow.jpg", told: 1 },
  { key: "marens-oilskin", item: id(961), picture: id(971), file: "docs/runs/loot-1/pictures/marens-oilskin.jpg", told: 1 },
  { key: "winze-ring", item: id(962), picture: id(972), file: "docs/runs/loot-1/pictures/winze-ring.jpg", told: 2 },
];
const items = FOUND.map((row, i) => itemOf(960 + i, row.key, row.told));
const ring = items.find((row) => row.id === id(962));
const ringThing = thingOf("winze-ring");
snapshot.storages = [...snapshot.storages, pack, corwinPack];
snapshot.items = [...snapshot.items, ...items];
snapshot.publicState = { ...snapshot.publicState, revision: snapshot.publicState.revision + 1 };
const files = { ...VIEWS_1_FILES, ...Object.fromEntries(FOUND.map((row) => [row.picture, { path: row.file, width: 1024, height: 1024 }])) };
const pictures = () => {
  const board = views1Pictures([]);
  const template = board.pictures.find((row) => row.id === VIEWS_1_IDS.picHeroPortrait);
  const rows = FOUND.map((row) => ({ ...template, id: row.picture, subjectKind: "item", subjectId: row.item, composition: "item", width: 1024, height: 1024,
    model: "fal-ai/flux-2-pro", tier: "quality", costUsdMicros: 30_000, createdAt: at, readyAt: at, trigger: "autopilot", version: 1 }));
  return { ...board, pictures: [...board.pictures, ...rows] };
};
// the search turn: the live narration (Rowan → Ardal), the three things gained
const narration = String(live.narration ?? "").replaceAll("Rowan", hero.name);
const searching = { ...last, id: id(712), input: live.player.replaceAll("Rowan", hero.name), narration,
  expectedRevision: last.committedRevision, committedRevision: last.committedRevision + 1, created_at: at, updated_at: at, checks: [],
  changes: FOUND.map((row) => ({ tool: "item", ok: true, summary: `Gained: ${thingOf(row.key).name}`, at: 0 })) };
play.turns.push(searching);
play.revision += 1;

const unknown = [];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const file = (route, pictureId) => {
  const entry = files[pictureId];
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
    if (method === "GET" && action === "pictures") return json(route, pictures());
    if (method === "GET" && action === "picture") return file(route, url.searchParams.get("pictureId"));
    if (method === "POST" && (action === "pictures.autopilot" || action === "pictures.opening")) return json(route, { status: "idle", total: 0, keys: [] });
  }
  if (at === "/api/place/look") return json(route, { look: null, needsPalette: false, styleId: null });
  if (at === "/api/place/picture") return file(route, url.searchParams.get("pictureId"));
  if (method === "POST" && at === "/api/place/map") {
    const { scale, key } = body.input ?? {};
    const pictureId = scale === "town" ? VIEWS_1_IDS.picTown : VIEWS_1_IDS.picRegion;
    const size = files[pictureId];
    return json(route, { key, status: "ready", detail: scale === "town" ? "ready" : "none", pictureId, width: size.width, height: size.height, painter: "synthetic" });
  }
  if (method === "POST" && at.startsWith("/api/place/")) return json(route, { status: "skipped" });
  unknown.push(`${method} ${at}${action ? `?${action}` : ""}`);
  return json(route, { error: { code: "not_found" } }, 404);
}

const browser = await chromium.launch({ args: ["--no-proxy-server"] }); // the server is local: no proxy
const errors = [];
const layoutKey = `rpg-surface-layout-v1:${CID}`;
const open = async (scale, viewport = { width: 1440, height: 900 }) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, timezoneId: "UTC", locale: "en-US" });
  await context.route("**/api/**", answer);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));
  return { context, page };
};
// The page's first render is the preview's own snapshot (no found things); its refresh (on focus, as the live app's)
// reads the records above.
const loaded = async (page, url) => {
  await page.goto(url, { waitUntil: "load", timeout: 180_000 });
  await page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* default */ } }, [layoutKey, "2d"]);
  await page.reload({ waitUntil: "load", timeout: 180_000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForTimeout(1500);
};
const thumbsReady = (page) => page.locator('[data-testid="change-thumb"]').evaluateAll((rows) => rows.filter((img) => img.complete && img.naturalWidth > 0).length);

// 1 · 2 — the search turn on the play surface, and its «gained» card opened (device scale 2: a person reads it)
{
  const { context, page } = await open(2);
  await loaded(page, `${base}/preview/live2d/views-1/game`);
  const told = await page.locator('[data-testid="ribbon"]').getByText(narration.split(/(?<=[.!?])\s/u)[0].slice(0, 60), { exact: false }).first().waitFor({ timeout: 60_000 }).then(() => true, () => false);
  check("the search turn's narration is in the ribbon", told);
  const toggle = page.locator('[data-testid="changes-toggle"]').first();
  const card = page.locator('[data-testid="changes-card"]').first();
  const there = await toggle.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  check("the turn's changes card stands at the picture's edge", there, there ? `${await card.getAttribute("data-count")} change(s)` : "none");
  await page.screenshot({ path: path.join(outDir, "1-search-turn-1440.png") });
  if (there) {
    if ((await card.getAttribute("data-open")) !== "1") await toggle.click();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="change-thumb"]')].filter((img) => img.complete && img.naturalWidth > 0).length >= 3, null, { timeout: 30_000 }).catch(() => {});
    const gained = await page.locator('[data-testid="change-card"][data-tone="gained"]').evaluateAll((rows) => rows.map((row) => ({ text: row.textContent?.trim() ?? "", thumb: !!row.querySelector('[data-testid="change-thumb"]') })));
    const ready = await thumbsReady(page);
    check("three «gained» lines, each with its thing's own picture", gained.length === 3 && gained.every((row) => row.thumb) && ready === 3, JSON.stringify({ gained, ready }));
    await page.waitForTimeout(300);
    await card.screenshot({ path: path.join(outDir, "2-gained-card.png") });
  }
  await context.close();
}

// 3 — the sheet: the hero's bag with the three things, the ring's card open (its picture, its line, two pieces of its story)
{
  const { context, page } = await open(2);
  await loaded(page, `${base}/preview/live2d/views-1/character`);
  const pick = page.locator(`button[data-item-pick][aria-label*="${ring.name}"]`).first();
  const there = await pick.waitFor({ timeout: 60_000 }).then(() => true, () => false);
  const bag = await page.locator("button[data-item-pick]").evaluateAll((rows) => rows.map((row) => row.getAttribute("aria-label")));
  check("the bag holds the three found things", FOUND.every((row) => bag.some((label) => label?.includes(thingOf(row.key).name))), JSON.stringify(bag));
  if (there) {
    await pick.click();
    const card = page.locator(`aside[role="dialog"][aria-label="${ring.name}"]`).first();
    await card.waitFor({ timeout: 15_000 });
    await page.waitForFunction((name) => { const img = document.querySelector(`aside[role="dialog"][aria-label="${name}"] img`); return !!img && img.complete && img.naturalWidth > 0; }, ring.name, { timeout: 20_000 }).catch(() => {});
    const text = await card.textContent();
    check("the ring's card: its picture, its line and the two pieces of its story it has told", await card.locator("img").count() > 0
      && text.includes(ringThing.fragments[0]) && text.includes(ringThing.fragments[1]) && text.includes(ringThing.line.slice(0, 40)), text.slice(0, 400));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, "3-sheet-thing-and-fragment-1440.png") });
    await card.screenshot({ path: path.join(outDir, "3b-thing-card.png") });
  }
  await context.close();
}
check("no page error", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const summary = { passed: results.filter((row) => row.ok).length, total: results.length, turn: path.relative(root, turnFile), unknown: [...new Set(unknown)] };
writeFileSync(path.join(outDir, "screens-check.json"), JSON.stringify({ results, ...summary }, null, 2) + "\n");
console.log(`\n${summary.passed}/${summary.total}${summary.unknown.length ? ` · unknown: ${summary.unknown.join(", ")}` : ""}`);
process.exitCode = summary.passed === summary.total ? 0 : 1;
