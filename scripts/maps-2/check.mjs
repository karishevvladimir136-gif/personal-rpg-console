// MAPS_2 Part 4: what the headless check of the game screen gains ($0, synthetic). The same preview page as VIEWS_1's
// check (src/app/preview/live2d/views-1/game: the live campaign shell and play surface on the Greywater records), the same
// network stand-in (every /api request answered here from synthetic records; an unknown one answered 404 and listed),
// with MAPS_2's records added:
//   pins     — the inn's painting carries a pins pass with a known answer (each thing moved by a known step; one found
//              unsure and one not found): the Scene tab's hotspots stand on the pass's points, the unsure ones keep the
//              sketch's point and say «approx.», the Story rail's thumbnail markers stand where the hotspots do;
//   discs    — every person present has a portrait (the NPC's drawn on demand): portrait discs on the place from above,
//              the Scene tab, the Town tab (hero and companion on the stop, 32 px, the walker figure not drawn), the Story
//              rail's map, and the fight;
//   fight    — a fight in the inn: the hero's and the companion's portraits and the foes' kind tokens (dock hand,
//              constable) as discs in the fight's token atlas; a kind with no token yet is asked for once;
//   in sight — the last turn carries the real DM's list from Part 3's proof (docs/runs/maps-2/sight/t7.json): the lighter
//              drawn on the place from above at the grid's top edge on its own water, with its distance; after the next
//              beat (leave.json's list) the lighter is gone; a turn with an empty list leaves nothing.
// Screenshots and <out>/check.json go to the output folder.
//   PREVIEW_URL=http://127.0.0.1:3311 node --experimental-transform-types scripts/maps-2/check.mjs [--out=docs/runs/maps-2/check]
// The server: a `next build` + `next start` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { GREYWATER_IDS } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { VIEWS_1_CAMPAIGN_ID as CID, VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1DmSettings, views1MapLayout, views1Pictures, views1Play, views1Snapshot } from "../../src/lib/ui/preview/views-1-fixture.ts";
import { combatantJson, defaultEconomy, fieldJson, placementJson } from "../../src/lib/live2d/battle/contracts.ts";
import { inSightOf } from "../../src/lib/gameplay/things-in-sight.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/maps-2/check"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");

const results = [];
const check = (part, name, ok, detail = "") => { results.push({ part, name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} [${part}] ${name}${detail ? ` — ${detail}` : ""}`); };
const I = GREYWATER_IDS, V = VIEWS_1_IDS;
const id = (n) => `6e6e6e6e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minute) => new Date(Date.UTC(2026, 11, 1, 9, minute)).toISOString();

// ---- MAPS_2's synthetic records over VIEWS_1's ----
const M = {
  picIlsaPortrait: id(850), tokDockHand: id(851), tokConstable: id(852),
  dock1: id(860), dock2: id(861), harl: id(862), silt: id(863), fight: id(870),
  turnSight: id(712), turnLeave: id(713), turnEmpty: id(714),
};
const FILES = {
  ...VIEWS_1_FILES,
  [M.picIlsaPortrait]: { path: "public/preview/maps-2/portrait-edda-marsh.jpg", width: 256, height: 256 },
  [M.tokDockHand]: { path: "public/preview/maps-2/token-dock-hand.jpg", width: 256, height: 256 },
  [M.tokConstable]: { path: "public/preview/maps-2/token-constable.jpg", width: 256, height: 256 },
};
const names = { [I.hero]: "Ardal", [I.corwin]: "Corwin", [I.ilsa]: "Ilsa" };
for (const row of views1Snapshot().entities) if (names[row.id]) names[row.id] = row.name;

// the pins pass with a known answer: every thing of the inn's sketch moved by a known step, one found unsure, one not found.
// VIEWS_1's inn carries the owner's own pins (never moved by a pass); here they are the sheet's sketch, as a new place's are.
const board = () => { const value = views1Board(); return { ...value, pois: value.pois.map((row) => (row.locationId === I.inn && row.kind !== "person" ? { ...row, source: "sheet" } : row)) }; };
const innPois = board().pois.filter((row) => row.locationId === I.inn);
const innThings = innPois.filter((row) => row.kind !== "person" && row.x !== null && row.y !== null);
const STEP = { dx: 0.04, dy: -0.03 };
const unsure = innThings[1]?.key, notFound = innThings[2]?.key;
const r3 = (v) => Math.round(v * 1000) / 1000;
const answer = Object.fromEntries(innThings.filter((row) => row.key !== unsure && row.key !== notFound)
  .map((row) => [row.key, { x: r3(Math.min(0.97, row.x + STEP.dx)), y: r3(Math.max(0.03, row.y + STEP.dy)) }]));
const pinPass = {
  pictureId: V.picInn, model: "claude-haiku-5-5", at: at(3), costUsdMicros: 400,
  found: [...Object.entries(answer).map(([key, point]) => ({ key, ...point, confidence: 0.9 })), ...(unsure ? [{ key: unsure, x: 0.5, y: 0.5, confidence: 0.3 }] : [])],
  missed: notFound ? [notFound] : [],
};

function pictures(frames) {
  const board = views1Pictures(frames);
  const portrait = board.pictures.find((row) => row.id === V.picCorwinPortrait);
  const extra = [
    { ...portrait, id: M.picIlsaPortrait, subjectId: I.ilsa, createdAt: at(30), readyAt: at(30) },
    { ...portrait, id: M.tokDockHand, subjectId: M.dock1, composition: "token", caption: "dock hand", createdAt: at(31), readyAt: at(31) },
    { ...portrait, id: M.tokConstable, subjectId: M.harl, composition: "token", caption: "constable", createdAt: at(32), readyAt: at(32) },
  ];
  const rows = board.pictures.map((row) => (row.id === V.picInn ? { ...row, review: { ok: true, problems: [], redrawId: null, gaze: [], checkedAt: at(3), pins: pinPass } } : row));
  return { ...board, pictures: [...rows, ...extra] };
}

// the real DM's lists (Part 3's proof): turn 7 and the beat after it
const sightT7 = inSightOf(JSON.parse(readFileSync(path.join(root, "docs/runs/maps-2/sight/t7.json"), "utf8")).inSight);
const sightLeave = inSightOf(JSON.parse(readFileSync(path.join(root, "docs/runs/maps-2/sight/leave.json"), "utf8")).inSight);
const LIGHTER = sightT7.find((row) => row.kind === "boat")?.name ?? "";

const foe = (n, name, details) => ({ ...views1Snapshot().entities.find((row) => row.id === I.ilsa), id: n, name, details, kind: "npc", hp: 11, max_hp: 11, conditions: [], public_profile: {}, character_sheet: null });
function snapshot(stage) {
  const base = views1Snapshot();
  if (stage !== "fight") return base;
  return { ...base, entities: [...base.entities, foe(M.dock1, "Dock hand 1", "A dock hand with a gutting hook."), foe(M.dock2, "Dock hand 2", "A dock hand with a cudgel."),
    foe(M.harl, "Constable Harl", "A Counting House constable in a wet cape."), foe(M.silt, "Silt", "A cutthroat with a thin knife.")] };
}
const turnRow = (n, input, narration, minute, inSight) => ({ ...views1Play().turns[1], id: n, input, narration, created_at: at(minute), updated_at: at(minute), expectedRevision: 6 + minute, committedRevision: 7 + minute, ...(inSight ? { inSight } : {}) });
function play(stage) {
  const base = views1Play();
  const turns = [...base.turns, turnRow(M.turnSight, "i wait", "The fog thins over the quay; up the reach a flat unlit lighter rides low, the man at its stern looking at you. What do you do?", 20, sightT7)];
  if (stage === "after" || stage === "empty" || stage === "fight") turns.push(turnRow(M.turnLeave, "I keep still and watch what they do.", "The fog closes; a pole knocks up the reach and the lighter is gone.", 22, sightLeave));
  if (stage === "empty" || stage === "fight") turns.push(turnRow(M.turnEmpty, "I turn back to the counter.", "The quay is empty and quiet again.", 24, []));
  const out = { ...base, turns, revision: 5 + turns.length - base.turns.length };
  if (stage !== "fight") return out;
  const field = { grid: { cols: 20, rows: 12, feetPerCell: 5 }, locationId: I.inn, features: [], ambient: "dim", activeParticipantId: id(880), turnInRound: 0, opening: null, rules: true, pendingReaction: null, log: [] };
  const combatant = (side, initiative, over = {}) => ({ initiative, active: false, side, economy: defaultEconomy(), conditions: [], deathSaves: null, hp: null, known: [], intent: null, defending: false, withdrawn: false, ac: null, resist: [], immune: [], vulnerable: [], ...over });
  const rows = [
    [id(880), I.hero, names[I.hero], 1, { position: "nearby", x: 8, y: 8, z: 0 }, combatant("party", 17, { active: true })],
    [id(881), I.corwin, names[I.corwin], 2, { position: "nearby", x: 6, y: 8, z: 0 }, combatant("party", 14)],
    [id(882), M.dock1, "Dock hand 1", 3, { position: "nearby", x: 9, y: 4, z: 0 }, combatant("foe", 12, { kind: "dock hand", hp: { current: 11, max: 11 } })],
    [id(883), M.dock2, "Dock hand 2", 4, { position: "nearby", x: 11, y: 4, z: 0 }, combatant("foe", 9, { kind: "dock hand", hp: { current: 11, max: 11 } })],
    [id(884), M.harl, "Constable Harl", 5, { position: "far", x: 13, y: 2, z: 0 }, combatant("foe", 8, { kind: "constable", hp: { current: 16, max: 16 } })],
    [id(885), M.silt, "Silt", 6, { position: "far", x: 15, y: 3, z: 0 }, combatant("foe", 6, { kind: "cutthroat", hp: { current: 9, max: 9 } })],
  ];
  return { ...out,
    configuration: { ...out.configuration, presentEntityIds: [...out.configuration.presentEntityIds, M.dock1, M.dock2, M.harl, M.silt] },
    encounters: [{ id: M.fight, campaign_id: CID, status: "active", round: 1, outcome: null, settings_revision: 1, public_summary: "A brawl in The Drowned Lantern", public_field: fieldJson(field) }],
    participants: rows.map(([pid, entityId, name, order, placement, value]) => ({ id: pid, campaign_id: CID, encounter_id: M.fight, entity_id: entityId, public_name: name, turn_order: order,
      public_position: placementJson(placement), public_resources: combatantJson(value) })),
  };
}

// ---- the stand-in server ----
let stage = "before";
const api = [];
const frames = [];
const kindsAsked = [];
const pictureFiles = new Set();
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const file = (route, pictureId) => {
  const entry = FILES[pictureId];
  if (!entry) return json(route, { error: { code: "not_found" } }, 404);
  pictureFiles.add(pictureId);
  return route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync(path.join(root, entry.path)) });
};
async function answerRequest(route) {
  const request = route.request();
  const url = new URL(request.url());
  const method = request.method();
  let body = null;
  try { body = request.postDataJSON(); } catch { body = null; }
  const action = body?.action ?? url.searchParams.get("action") ?? null;
  const at_ = url.pathname;
  const entry = { method, path: at_, action, known: true, stage };
  api.push(entry);
  const campaign = `/api/campaigns/${CID}`;
  if (method === "GET" && at_ === campaign) return json(route, snapshot(stage));
  if (method === "GET" && at_ === `${campaign}/play`) return json(route, play(stage));
  if (method === "GET" && at_ === `${campaign}/live2d`) return json(route, board());
  if (method === "POST" && at_ === `${campaign}/live2d`) return json(route, { status: "skipped" });
  if (method === "GET" && at_ === `${campaign}/map-layout`) return json(route, views1MapLayout());
  if (method === "GET" && at_ === `${campaign}/dm-settings`) return json(route, views1DmSettings);
  if (method === "POST" && at_ === `${campaign}/turns`) return json(route, { error: { code: "unavailable" } }, 503);
  if (method === "GET" && at_ === `${campaign}/memory`) return json(route, { timeline: views1Play().timeline, campaignId: CID, runtimeRevision: 5, currentBoundary: null, sessions: [] });
  // DUNGEON_1 (merged in play-4): the play surface asks for the party's dungeon level; the synthetic town has none
  if (method === "GET" && at_ === `${campaign}/dungeon`) return json(route, { here: null, levels: [] });
  if (at_ === "/api/visual-frame") {
    if (method === "GET" && action === "pictures") return json(route, pictures(frames));
    if (method === "GET" && action === "picture") return file(route, url.searchParams.get("pictureId"));
    if (method === "POST" && action === "pictures.kinds") { kindsAsked.push(stage); return json(route, { status: "queued", queued: 1, kinds: ["cutthroat"] }); }
    if (method === "POST" && action === "pictures.settings") return json(route, { status: "saved", settings: pictures(frames).settings });
    if (method === "POST" && (action === "pictures.autopilot" || action === "pictures.opening")) return json(route, { status: "idle", total: 0, keys: [] });
    if (method === "POST" && action === "pictures.frame") return json(route, { status: "skipped" });
  }
  // the music player (play-3's, after VIEWS_1's stand-in): no music on this synthetic campaign — the player stays silent
  if (method === "GET" && at_ === "/api/music") return json(route, { error: { code: "not_found", message: "no music in the synthetic campaign" } }, 404);
  if (at_ === "/api/place/look") return json(route, { look: null, needsPalette: false, styleId: null });
  if (at_ === "/api/place/picture") return file(route, url.searchParams.get("pictureId"));
  if (method === "POST" && at_ === "/api/place/map") {
    const { scale, key } = body.input ?? {};
    const pictureId = scale === "town" ? V.picTown : V.picRegion;
    const size = FILES[pictureId];
    return json(route, { key, status: "ready", detail: scale === "town" ? "ready" : "none", pictureId, width: size.width, height: size.height, painter: "synthetic" });
  }
  if (method === "POST" && at_.startsWith("/api/place/")) return json(route, { status: "skipped" });
  entry.known = false;
  return json(route, { error: { code: "not_found" } }, 404);
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-US" });
await context.route("**/api/**", answerRequest);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));
const offsite = new Set();
page.on("request", (request) => { const url = new URL(request.url()); if (!url.protocol.startsWith("data") && !url.protocol.startsWith("blob") && url.origin !== new URL(base).origin) offsite.add(url.hostname); });

const surface = page.locator('[data-testid="play-surface"]');
const drawn = () => page.waitForFunction(() => { const el = document.querySelector('[data-testid="play-surface"]'); return el && el.getAttribute("data-state-key") && el.getAttribute("data-state-key") === el.getAttribute("data-drawn-key"); }, null, { timeout: 120000 });
const shot = (name) => page.screenshot({ path: path.join(outDir, name), timeout: 120000 });
const tab = async (name) => { await page.locator(`[data-view-tab="${name}"]`).click(); await page.waitForTimeout(300); await drawn(); };
const rest = async () => { await page.mouse.move(5, 895); await page.waitForTimeout(300); };
const open = async (layout) => {
  await page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* default */ } }, [`rpg-surface-layout-v1:${CID}`, layout]);
  await page.reload({ waitUntil: "load", timeout: 180000 });
  await surface.waitFor({ timeout: 120000 });
  await drawn();
};
const near = (a, b, eps = 0.0015) => Math.abs(a - b) <= eps;

await page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180000 });
await open("2d");
check("setup", "the game route mounts the play surface on the synthetic campaign", await surface.isVisible(), `first view: ${await surface.getAttribute("data-view")}`);

// ---- 1. pins: the Scene tab's hotspots on the pass's points ----
await tab("scene");
const painted = page.locator('[data-testid="painted-scene"]');
await page.waitForFunction(() => document.querySelector('[data-testid="painted-scene"]')?.getAttribute("data-loaded") === "1", null, { timeout: 60000 });
const points = JSON.parse(await painted.getAttribute("data-hotspot-points"));
const byKey = Object.fromEntries(points.map(([key, x, y, approx]) => [key, { x, y, approx }]));
const movedOk = Object.entries(answer).filter(([key, point]) => byKey[key] && near(byKey[key].x, point.x) && near(byKey[key].y, point.y) && byKey[key].approx === 0);
check("1", "Pins: every thing the pass found surely stands on the pass's point, not the sketch's", movedOk.length === Object.keys(answer).length && movedOk.length >= 3,
  `${movedOk.length}/${Object.keys(answer).length} on the known answer (${Object.keys(answer).join(", ")})`);
const sketchOf = (key) => innPois.find((row) => row.key === key);
const approxOk = [unsure, notFound].filter(Boolean).filter((key) => byKey[key]?.approx === 1 && near(byKey[key].x, sketchOf(key).x) && near(byKey[key].y, sketchOf(key).y));
check("1", "Pins: one found unsure and one not found keep the sketch's point and are «approx.»", approxOk.length === [unsure, notFound].filter(Boolean).length,
  `${[unsure, notFound].filter(Boolean).map((key) => `${key}: (${byKey[key]?.x}, ${byKey[key]?.y}) approx=${byKey[key]?.approx}`).join("; ")}`);
const sceneTokens = await painted.locator("[data-scene-token]").evaluateAll((rows) => rows.map((el) => [el.getAttribute("title"), /url\(/.test(el.style.backgroundImage) ? 1 : 0]));
check("2", "Scene tab: every person present carries a portrait disc (the NPC's drawn on demand)", sceneTokens.length === 3 && sceneTokens.every((row) => row[1] === 1), sceneTokens.map((row) => `${row[0]}${row[1] ? " (portrait)" : " (initial)"}`).join(", "));
// show the rings: hover one moved thing so its ring is drawn where the pass put it
const firstMoved = Object.keys(answer)[0];
const button = painted.locator(`[data-dot="${firstMoved}"], [data-ring="${firstMoved}"]`).first();
if (await button.count()) { const box = await button.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(300); }
await shot("maps-2-scene-pins-1440.png");
await rest();

// ---- 2 + 3. the Map tab: portrait discs and the things in sight ----
await tab("map");
const placeMap = page.locator('[data-testid="place-map"]');
await placeMap.waitFor({ timeout: 60000 });
const mapDiscs = JSON.parse(await page.locator('[data-testid="surface-picture"] [data-discs]').getAttribute("data-discs"));
check("2", "Map tab: every person present a portrait disc, 40 px", mapDiscs.length === 3 && mapDiscs.every((row) => row[5] === 1)
  && (await page.locator('[data-testid="surface-picture"] [data-disc]').evaluateAll((rows) => rows.every((el) => Math.round(el.getBoundingClientRect().width) === 40))),
  mapDiscs.map((row) => `${names[row[0]] ?? row[0]} (${row[1]}, ${row[2]})${row[5] ? " portrait" : " initial"}`).join("; "));
const things = JSON.parse(await placeMap.getAttribute("data-in-sight"));
const marks = JSON.parse(await page.locator('[data-testid="surface-picture"] [data-things]').getAttribute("data-things"));
const lighter = marks.find((row) => row[0] === LIGHTER);
check("3", "In sight: the real DM's list of turn 7 drawn on the place from above", things.length === sightT7.length && marks.length === sightT7.length,
  marks.map((row) => `${row[0]} [${row[1]}] (${row[2]}, ${row[3]})${row[4] ? ` water:${row[4]}` : ""}${row[5] ? ` · ${row[5]} ft` : ""}`).join("; "));
check("3", "In sight: the lighter on the water at the grid's top edge, 200 ft up", !!lighter && lighter[3] === 0 && lighter[4] === "own" && lighter[5] === 200,
  lighter ? `cell (${lighter[2]}, ${lighter[3]}), water ${lighter[4]}, ${lighter[5]} ft` : "no lighter");
const sightLabel = await page.locator('[data-testid="surface-picture"] [data-thing-label]').allTextContents();
check("3", "In sight: each marker named, the far ones with the arrow and the distance", sightLabel.some((text) => text.includes(LIGHTER) && /↑ 200 ft/.test(text)), sightLabel.join(" | "));
const labelBoxes = await page.locator('[data-testid="surface-picture"] [data-thing-label]').evaluateAll((rows) => rows.map((el) => { const box = el.getBoundingClientRect(); return [el.getAttribute("data-thing-label"), box.left, box.top, box.width, box.height]; }));
const overlaps = labelBoxes.flatMap((a, i) => labelBoxes.slice(i + 1).filter((b) => a[1] < b[1] + b[3] && b[1] < a[1] + a[3] && a[2] < b[2] + b[4] && b[2] < a[2] + a[4]).map((b) => `${a[0]} × ${b[0]}`));
check("3", "In sight: things side by side (the lighter and the men aboard) — no name covers another", overlaps.length === 0, overlaps.join("; ") || `${labelBoxes.length} names apart`);
const hoverThing = await (async () => {
  const markBox = await page.locator('[data-testid="surface-picture"] [data-kind="boat"]').first().boundingBox();
  if (!markBox) return null;
  await page.mouse.move(markBox.x + markBox.width / 2, markBox.y + markBox.height / 2);
  await page.waitForTimeout(250);
  return page.locator('[data-testid="hover-name"]').textContent({ timeout: 3000 }).catch(() => null);
})();
check("3", "In sight: the hover names the thing on its cell", hoverThing === LIGHTER, `hover «${hoverThing}»`);
await rest();
await shot("maps-2-map-in-sight-1440.png");

// ---- 2 + 4. the Town tab: the discs on the stop, no walker ----
await tab("town");
await page.waitForFunction(() => document.querySelector('[data-testid="play-surface"]')?.getAttribute("data-map-painting") === "yes", null, { timeout: 60000 }).catch(() => {});
await drawn();
await page.waitForTimeout(1200);
const region = page.locator("[data-party-at]");
const heroDisc = page.locator('[data-testid="region-hero"]');
const companions = page.locator('[data-testid="region-companion"]');
const heroBox = await heroDisc.boundingBox();
check("2", "Town tab: the hero's and the companion's portrait discs on the stop, 32 px", (await heroDisc.getAttribute("data-portrait")) === "1" && (await companions.count()) === 1
  && (await companions.first().getAttribute("data-portrait")) === "1" && Math.round(heroBox?.width ?? 0) === 32 && (await region.getAttribute("data-disc-px")) === "32",
  `hero ${Math.round(heroBox?.width ?? 0)} px; companions: ${(await companions.evaluateAll((rows) => rows.map((el) => el.getAttribute("title")))).join(", ")}`);
check("4", "Town tab: the walker's figure is not drawn where the discs stand", (await region.getAttribute("data-walker")) === "0", `data-walker=${await region.getAttribute("data-walker")}`);
await rest();
await shot("maps-2-town-1440.png");

// ---- 2 + 3. the Story rail: its map's discs and things; the thumbnail's markers on the pass's points ----
await open("story");
const rail = page.locator('[data-testid="story-rail"]');
await rail.waitFor({ timeout: 60000 });
const railMap = rail.locator('[data-testid="place-map"]');
await railMap.waitFor({ timeout: 60000 });
await page.waitForTimeout(600);
const railDiscs = JSON.parse(await rail.locator("[data-discs]").getAttribute("data-discs"));
check("2", "Story rail: the place from above with every person a portrait disc", railDiscs.length === 3 && railDiscs.every((row) => row[5] === 1), `${railDiscs.length} discs`);
check("3", "Story rail: the things in sight on the rail's map too", JSON.parse(await railMap.getAttribute("data-in-sight")).length === sightT7.length);
const thumbMarks = await rail.locator("[data-thumb-mark]").evaluateAll((rows) => rows.map((el) => [el.getAttribute("data-thumb-mark"), parseFloat(el.style.left) / 100, parseFloat(el.style.top) / 100, el.getAttribute("data-approx")]));
const thumbOk = thumbMarks.filter(([key, x, y]) => answer[key] && near(x, answer[key].x, 0.0002) && near(y, answer[key].y, 0.0002));
check("1", "Story rail: the thumbnail's markers stand on the pass's points", thumbOk.length > 0 && thumbMarks.every(([key, x, y, approx]) => !answer[key] || (near(x, answer[key].x, 0.0002) && near(y, answer[key].y, 0.0002) && approx === "0")),
  `${thumbOk.length} of ${thumbMarks.length} markers on moved things; approx: ${thumbMarks.filter((row) => row[3] === "1").map((row) => row[0]).join(", ") || "none"}`);
await rest();
await shot("maps-2-story-1440.png");

// ---- 3. after the beat: the next turn's list replaces it; the lighter is gone ----
stage = "after";
await open("2d");
await tab("map");
await placeMap.waitFor({ timeout: 60000 });
const after = JSON.parse(await placeMap.getAttribute("data-in-sight"));
check("3", "After the beat: the lighter is gone (the next turn's list, the real DM's)", !after.some((row) => row[0] === LIGHTER) && after.length === sightLeave.length,
  `now: ${after.map((row) => `${row[0]} [${row[1]}]`).join("; ") || "nothing"}`);
await rest();
await shot("maps-2-map-after-1440.png");
stage = "empty";
await open("2d");
await tab("map");
await placeMap.waitFor({ timeout: 60000 });
const empty = JSON.parse(await placeMap.getAttribute("data-in-sight"));
check("3", "A turn with nothing in sight leaves the place from above without markers", empty.length === 0 && (await page.locator('[data-testid="surface-picture"] [data-thing]').count()) === 0, `${empty.length} things`);

// ---- 2. the fight: portrait discs for the party, kind tokens for the foes ----
stage = "fight";
await open("2d");
await page.waitForFunction(() => document.querySelector('[data-testid="play-surface"]')?.getAttribute("data-view") === "battle", null, { timeout: 60000 }).catch(() => {});
await drawn();
await page.waitForTimeout(1500);
const fightMap = page.locator("[data-portraits]").first();
const portraits = JSON.parse((await fightMap.getAttribute("data-portraits").catch(() => null)) ?? "[]");
const keyOf = Object.fromEntries(portraits.map(([token, key, shape]) => [token, { key, shape }]));
const P = { hero: id(880), corwin: id(881), dock1: id(882), dock2: id(883), harl: id(884), silt: id(885) };
check("2", "Fight: the hero's and the companion's portraits as discs", keyOf[P.hero]?.key === V.picHeroPortrait && keyOf[P.corwin]?.key === V.picCorwinPortrait && keyOf[P.hero]?.shape === "disc" && keyOf[P.corwin]?.shape === "disc",
  `view=${await surface.getAttribute("data-view")}; ${portraits.length} token pictures`);
check("2", "Fight: a foe-kind token — both dock hands carry the dock hand's token, the constable his kind's", keyOf[P.dock1]?.key === M.tokDockHand && keyOf[P.dock2]?.key === M.tokDockHand && keyOf[P.harl]?.key === M.tokConstable && keyOf[P.dock1]?.shape === "disc",
  `Dock hand 1 → ${keyOf[P.dock1]?.key === M.tokDockHand ? "dock hand token" : keyOf[P.dock1]?.key}; Constable Harl → ${keyOf[P.harl]?.key === M.tokConstable ? "constable token" : keyOf[P.harl]?.key}`);
check("2", "Fight: a kind with no token yet keeps the figure and is asked for once", !keyOf[P.silt] && kindsAsked.filter((row) => row === "fight").length === 1, `Silt (cutthroat): ${keyOf[P.silt] ? "has a picture" : "figure"}; asked ${kindsAsked.length}×`);
check("2", "Fight: the token pictures were loaded by the renderer", [M.tokDockHand, M.tokConstable, V.picHeroPortrait, V.picCorwinPortrait].every((key) => pictureFiles.has(key)), [...pictureFiles].length + " pictures served");
await rest();
await shot("maps-2-fight-1440.png");

// ---- the page as a whole ----
const unknown = api.filter((row) => !row.known);
check("6", "No page errors", errors.length === 0, errors.join(" | "));
check("6", "Nothing left the machine", offsite.size === 0, [...offsite].join(", "));
check("6", "Every request answered by the stand-in", unknown.length === 0, [...new Set(unknown.map((row) => `${row.method} ${row.path}${row.action ? ` (${row.action})` : ""}`))].join(", "));
const summary = {
  base, viewport: "1440x900", at: new Date().toISOString(), pass: results.every((row) => row.ok), results,
  pins: { answer, unsure, notFound, step: STEP, points: byKey }, inSight: { t7: sightT7, leave: sightLeave, drawn: marks, after },
  api: { requests: api.length, kindsAsked, byEndpoint: api.reduce((sum, row) => { const key = `${row.method} ${row.path.replace(CID, "{id}")}${row.action ? ` ${row.action}` : ""}`; return { ...sum, [key]: (sum[key] ?? 0) + 1 }; }, {}) },
  screenshots: ["maps-2-scene-pins-1440.png", "maps-2-map-in-sight-1440.png", "maps-2-town-1440.png", "maps-2-story-1440.png", "maps-2-map-after-1440.png", "maps-2-fight-1440.png"],
};
writeFileSync(path.join(outDir, "check.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`\n${results.filter((row) => row.ok).length}/${results.length} checks pass; unknown requests: ${unknown.length}`);
await browser.close();
process.exit(summary.pass ? 0 : 1);
