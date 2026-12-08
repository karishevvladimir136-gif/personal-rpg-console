// VIEWS_1 Part 6 (Part 5 before the stage file's amendment of 00:11): the headless check of the game screen ($0, synthetic). The preview page mounts the live campaign shell
// and play surface (src/app/preview/live2d/views-1/game) on the Greywater records (src/lib/ui/preview/views-1-fixture.ts);
// every /api request the page makes is answered here, at the network layer, from the same synthetic records (nothing
// reaches a database, a model or a paid service; an unknown request is answered 404 and listed). Checked at 1440 × 900:
//   Map tab   — the place from above: every person present a disc, the cell each disc stands on asserted by hovering it
//               (the hover reads that cell and that name); the place's hotspots on the grid.
//   Scene tab — the painting still: an <img>, the people as DOM token discs, the hotspot rings in the DOM; no GL program
//               for the composed scene linked on the page (every linkProgram is hooked and its shaders read).
//   Town tab  — the settlement map filling its pane, the current place marked as the stop with the hero's disc on it.
//   Frames    — on the Classic layout with frames «on request»: «Draw a frame» asks for exactly one frame (trigger
//               redraw), the setting is not saved, the control and the panel still say «on request».
//   Story     — (Part 5) the fourth layout: the menu folded to icons, the story column centred at a reading measure with
//               the input card the prose's width and its toolbar (model, register, «Continue») under the text box, the
//               rail with its own scroll (the place from above with its rulers and a cell per disc, the scene's thumbnail
//               that opens the painting still over the story, the party's cards), nothing else; remembered after a
//               reload. The Town tab's map carries the grid rulers and the hover's square.
// Screenshots of the three tabs, the Story layout (and the frame panel) go to the output folder; the results to
// <out>/check.json.
//   PREVIEW_URL=http://127.0.0.1:3311 node --experimental-transform-types scripts/views-1/check.mjs [--out=docs/runs/views-1]
// The server: a `next build` + `next start` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { GREYWATER_IDS } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { scenePasses } from "../../src/lib/live2d-gl/scene-shader.ts";
import { VIEWS_1_CAMPAIGN_ID as CID, VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1DmSettings, views1MapLayout, views1Pictures, views1Play, views1Snapshot } from "../../src/lib/ui/preview/views-1-fixture.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/views-1"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");

const results = [];
const check = (part, name, ok, detail = "") => { results.push({ part, name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} [${part}] ${name}${detail ? ` — ${detail}` : ""}`); };
// the people present, by the names their records carry
const names = Object.fromEntries(views1Snapshot().entities.filter((row) => [GREYWATER_IDS.hero, GREYWATER_IDS.corwin, GREYWATER_IDS.ilsa].includes(row.id)).map((row) => [row.id, row.name]));

// ---- the stand-in server: the app's endpoints answered from the synthetic records ----
const api = [];
const frames = [];
const sketches = [];
const dmSaves = [];
const turnsPosted = [];
let dmSettings = structuredClone(views1DmSettings);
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
  const entry = { method, path: at, action, known: true };
  api.push(entry);
  const campaign = `/api/campaigns/${CID}`;
  if (method === "GET" && at === campaign) return json(route, views1Snapshot());
  if (method === "GET" && at === `${campaign}/play`) return json(route, views1Play());
  if (method === "GET" && at === `${campaign}/live2d`) return json(route, views1Board());
  if (method === "POST" && at === `${campaign}/live2d`) return json(route, { status: "skipped" });
  if (method === "GET" && at === `${campaign}/map-layout`) return json(route, views1MapLayout());
  if (method === "GET" && at === `${campaign}/dm-settings`) return json(route, dmSettings);
  // Story's register chip saves the DM option (the revision moves with each save, as the server's does)
  if (method === "POST" && at === `${campaign}/dm-settings`) {
    dmSaves.push(body);
    if (body?.expectedRevision !== dmSettings.revision) return json(route, { error: { code: "conflict" } }, 409);
    dmSettings = { ...dmSettings, options: { ...dmSettings.options, ...(body?.options ?? {}) }, revision: dmSettings.revision + 1 };
    return json(route, dmSettings);
  }
  // Story's «Continue» sends a turn: noted, never told (the stand-in has no DM)
  if (method === "POST" && at === `${campaign}/turns`) { turnsPosted.push(body); return json(route, { error: { code: "unavailable" } }, 503); }
  if (method === "GET" && at === `${campaign}/memory`) return json(route, { timeline: views1Play().timeline, campaignId: CID, runtimeRevision: 5, currentBoundary: null, sessions: [] });
  if (at === "/api/visual-frame") {
    if (method === "GET" && action === "pictures") return json(route, views1Pictures(frames));
    if (method === "GET" && action === "picture") return file(route, url.searchParams.get("pictureId"));
    if (method === "POST" && action === "pictures.frame") {
      frames.push({ turnId: body.input?.operationId, trigger: body.input?.trigger });
      const board = views1Pictures(frames);
      return json(route, { status: "queued", picture: board.pictures.find((row) => row.kind === "frame") ?? null });
    }
    if (method === "POST" && action === "pictures.settings") return json(route, { status: "saved", settings: { ...views1Pictures(frames).settings, ...body.input } });
    if (method === "POST" && (action === "pictures.autopilot" || action === "pictures.opening")) return json(route, { status: "idle", total: 0, keys: [] });
  }
  if (at === "/api/place/look") return json(route, { look: null, needsPalette: false, styleId: null });
  if (at === "/api/place/picture") return file(route, url.searchParams.get("pictureId"));
  if (method === "POST" && at === "/api/place/map") {
    // the map's record for the key it draws now: the town and the region painted, the town's detail pass done
    const { scale, key } = body.input ?? {};
    const pictureId = scale === "town" ? VIEWS_1_IDS.picTown : VIEWS_1_IDS.picRegion;
    const size = VIEWS_1_FILES[pictureId];
    return json(route, { key, status: "ready", detail: scale === "town" ? "ready" : "none", pictureId, width: size.width, height: size.height, painter: "synthetic" });
  }
  // the painter's sketch of a place the lifecycle makes ready (an unpainted neighbour): noted, nothing painted
  if (method === "POST" && at === "/api/place/sketch") { sketches.push(body?.input?.locationId ?? null); return json(route, { status: "skipped" }); }
  if (method === "POST" && at.startsWith("/api/place/")) return json(route, { status: "skipped" });
  entry.known = false;
  return json(route, { error: { code: "not_found" } }, 404);
}

// ---- every WebGL program link on the page, by the shaders it links (the composed scene's own uniforms) ----
const glHook = () => {
  const sources = new WeakMap(), attached = new WeakMap();
  const log = (window.__views1Gl = { links: [] });
  for (const Ctx of [window.WebGL2RenderingContext, window.WebGLRenderingContext].filter(Boolean)) {
    const P = Ctx.prototype;
    const shaderSource = P.shaderSource; P.shaderSource = function (shader, source) { sources.set(shader, source); return shaderSource.call(this, shader, source); };
    const attachShader = P.attachShader; P.attachShader = function (program, shader) { const list = attached.get(program) ?? []; list.push(shader); attached.set(program, list); return attachShader.call(this, program, shader); };
    const linkProgram = P.linkProgram; P.linkProgram = function (program) {
      const text = (attached.get(program) ?? []).map((shader) => sources.get(shader) ?? "").join("\n");
      const kind = /\buFigCount\b/.test(text) ? "scene" : /\buTokCount\b/.test(text) ? "battle" : /\buMarkCount\b/.test(text) ? "region" : "other";
      const canvas = this.canvas;
      log.links.push({ kind, connected: !!canvas?.isConnected, phase: window.__views1Phase ?? "load", t: Math.round(performance.now()) });
      return linkProgram.call(this, program);
    };
  }
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-US" });
await context.addInitScript(glHook);
await context.route("**/api/**", answer);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));
const offsite = new Set();
page.on("request", (request) => { const url = new URL(request.url()); if (!url.protocol.startsWith("data") && !url.protocol.startsWith("blob") && url.origin !== new URL(base).origin) offsite.add(url.hostname); });

const phase = (name) => page.evaluate((value) => { window.__views1Phase = value; }, name);
const surface = page.locator('[data-testid="play-surface"]');
const drawn = () => page.waitForFunction(() => { const el = document.querySelector('[data-testid="play-surface"]'); return el && el.getAttribute("data-state-key") && el.getAttribute("data-state-key") === el.getAttribute("data-drawn-key"); }, null, { timeout: 120000 });
const shot = (name) => page.screenshot({ path: path.join(outDir, name), timeout: 120000 });
const tab = async (name) => { await page.locator(`[data-view-tab="${name}"]`).click(); await page.waitForTimeout(300); await drawn(); };
const SCENE_CHAIN = scenePasses().length;
const links = () => page.evaluate(() => window.__views1Gl?.links ?? []);

await page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180000 });
await page.evaluate((key) => { try { localStorage.setItem(key, "2d"); } catch { /* default */ } }, `rpg-surface-layout-v1:${CID}`);
await page.reload({ waitUntil: "load", timeout: 180000 });
await surface.waitFor({ timeout: 120000 });
await drawn();
check("setup", "the game route mounts the play surface on the synthetic campaign", await surface.isVisible(), `first view: ${await surface.getAttribute("data-view")}`);

// ---- Scene tab: the painting still ----
await phase("scene");
await tab("scene");
const painted = page.locator('[data-testid="painted-scene"]');
await page.waitForFunction(() => document.querySelector('[data-testid="painted-scene"]')?.getAttribute("data-loaded") === "1", null, { timeout: 60000 });
const img = painted.locator('img[data-testid="scene-painting"]');
const natural = await img.evaluate((el) => [el.naturalWidth, el.naturalHeight]);
check("2", "Scene tab: the place's painting is a still <img>", (await surface.getAttribute("data-still")) === "1" && (await painted.getAttribute("data-still")) === "1" && natural[0] > 0, `${natural[0]}×${natural[1]}`);
check("2", "Scene tab: no canvas in the painted scene", (await painted.locator("canvas").count()) === 0);
const sceneTokens = JSON.parse(await painted.getAttribute("data-scene-tokens"));
const tokenDiscs = await painted.locator("[data-scene-token]").evaluateAll((rows) => rows.map((el) => [el.getAttribute("data-scene-token"), el.getAttribute("title"), /url\(/.test(el.style.backgroundImage) ? "portrait" : "initial"]));
check("2", "Scene tab: every person present is a DOM token disc", sceneTokens.length === 3 && tokenDiscs.length === 3 && Object.values(names).every((name) => tokenDiscs.some((row) => row[1] === name)), tokenDiscs.map((row) => `${row[1]} (${row[2]})`).join(", "));
// a ring in the DOM: hover the rightmost hotspot (its tooltip flips left at the right edge, bug 9)
const hotspots = await painted.locator("[data-hotspot]").evaluateAll((rows) => rows.map((el) => { const box = el.getBoundingClientRect(); return { key: el.getAttribute("data-hotspot"), x: box.left + box.width / 2, y: box.top + box.height / 2 }; }));
const rightmost = hotspots.reduce((best, row) => (!best || row.x > best.x ? row : best), null);
await page.mouse.move(rightmost.x, rightmost.y);
await page.waitForTimeout(250);
const ring = await painted.locator(`[data-ring="${rightmost.key}"]`).count();
const tipSide = await painted.locator("[data-tip-side]").first().getAttribute("data-tip-side").catch(() => null);
check("2", "Scene tab: a hotspot's ring is drawn in the DOM on hover", ring === 1, `${hotspots.length} hotspots; hovered «${rightmost.key}»`);
check("2", "Scene tab: the tooltip at the right edge flips left", tipSide === "left", `side=${tipSide}`);
await page.mouse.move(5, 895);
await page.waitForTimeout(250);
await shot("views-1-scene-1440.png");
// the composed scene's program on a canvas in the page (the GL scene) — none; off the page only the lifecycle's sketch
// for the painter (a detached canvas, an unpainted neighbour, the hotfix's link guard) may link it
const sceneLinks = (await links()).filter((row) => row.kind === "scene");
check("2", "Scene tab: no GL program for the composed scene linked on the page", sceneLinks.filter((row) => row.connected).length === 0,
  `on the page: ${sceneLinks.filter((row) => row.connected).length}; off the page (the painter's sketch): ${sceneLinks.filter((row) => !row.connected).length}`);

// ---- Map tab: the place from above ----
await phase("map");
await tab("map");
const placeMap = page.locator('[data-testid="place-map"]');
await placeMap.waitFor({ timeout: 60000 });
const onCells = JSON.parse(await placeMap.getAttribute("data-tokens-on-cells"));
const grid = page.locator("[data-discs]");
const discs = JSON.parse(await grid.getAttribute("data-discs"));
check("1", "Map tab: the place's top-down with every person present as a disc", onCells.length === 3 && discs.length === 3, onCells.map((row) => `${names[row[0]] ?? row[0]} (${row[1]}, ${row[2]}) by ${row[3]}`).join("; "));
/** Hover each disc of a place map and read the cell and the name the hover gives back (one check per person). */
async function discCells(scope, part, label) {
  const field = scope.locator("[data-discs]");
  const list = JSON.parse(await field.getAttribute("data-discs"));
  const box = await field.boundingBox();
  for (const [ref, x, y, cx, cy, portrait] of list) {
    await page.mouse.move(box.x + cx, box.y + cy);
    await page.waitForTimeout(200);
    const cell = await scope.locator('[data-testid="hover-cell"]').getAttribute("data-cell", { timeout: 3000 }).catch(() => null);
    const who = await scope.locator('[data-testid="hover-name"]').textContent({ timeout: 3000 }).catch(() => null);
    const top = cell ? "" : await page.evaluate(([px, py]) => { const el = document.elementFromPoint(px, py); return el ? `${el.tagName.toLowerCase()}.${el.className}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""}` : "nothing"; }, [box.x + cx, box.y + cy]);
    check(part, `${label}: ${names[ref]}'s disc stands on cell (${x}, ${y})`, cell === `${x},${y}` && who === names[ref], `hover reads (${cell}) «${who}»; ${portrait ? "portrait disc" : "initial disc"}${top ? `; on top: ${top}` : ""}`);
  }
  return list.length;
}
await discCells(page.locator('[data-testid="surface-picture"]'), "1", "Map tab");
const hotspotCells = JSON.parse((await grid.getAttribute("data-hotspot-cells")) ?? "[]");
check("1", "Map tab: the place's hotspots are on the grid", hotspotCells.length >= 3, hotspotCells.map((row) => row[0]).join(", "));
check("1", "Map tab: no initiative row", (await page.locator('[data-testid="turn-order"], [data-testid="initiative-card"]').count()) === 0);
// Part 5 (found by the first run): the top ruler's numbers stand below the view bar, not under the tabs
const viewBar = await page.locator('[role="group"][data-view-tabs], [data-view-tab="map"]').first().evaluate((el) => { const box = (el.closest('[role="group"]') ?? el).getBoundingClientRect(); return { bottom: box.bottom }; });
const placeRuler = await page.locator('[data-testid="place-map"] [data-testid="ruler-top"]').boundingBox();
check("1", "Map tab: the top ruler's numbers are below the view bar", placeRuler && placeRuler.y >= viewBar.bottom - 0.5, `ruler from ${Math.round(placeRuler?.y ?? 0)} px; the bar ends at ${Math.round(viewBar.bottom)} px`);
await page.mouse.move(5, 895);
await page.waitForTimeout(250);
await shot("views-1-map-1440.png");

// ---- Town tab: the settlement with the current stop ----
await phase("town");
await tab("town");
await page.waitForFunction(() => document.querySelector('[data-testid="play-surface"]')?.getAttribute("data-map-painting") === "yes", null, { timeout: 60000 }).catch(() => {});
await drawn();
await page.waitForTimeout(1500);
const view = await surface.getAttribute("data-view");
const region = page.locator("[data-party-at]");
const partyAt = await region.getAttribute("data-party-at");
const fill = await region.getAttribute("data-fill");
const regionBox = await region.boundingBox();
const stageBox = await page.locator('[data-testid="play-surface"] section').first().boundingBox();
const hero = page.locator('[data-testid="region-hero"]');
check("3", "Town tab: the settlement's map", view === "town", `view=${view}; map stage ${await surface.getAttribute("data-map-stage")}; painting ${await surface.getAttribute("data-map-painting")}`);
check("3", "Town tab: the current place is the marked stop", partyAt === GREYWATER_IDS.inn, `party at ${partyAt === GREYWATER_IDS.inn ? "The Drowned Lantern" : partyAt}`);
check("3", "Town tab: the hero's disc on the stop", (await hero.count()) === 1 && (await hero.getAttribute("title")) === "Ardal", `hero disc at ${await region.getAttribute("data-hero-disc")}`);
check("3", "Town tab: the map fills its pane", fill === "1" && regionBox && regionBox.width >= 600, `fill=${fill}, cover=${await region.getAttribute("data-cover")}, ${Math.round(regionBox?.width ?? 0)}×${Math.round(regionBox?.height ?? 0)} in a ${Math.round(stageBox?.width ?? 0)}-wide stage`);
// Part 5: the battle grid's rulers on the Town tab's map — numbered squares along the top and left, the hover's square
const regionTop = page.locator('[data-testid="region-ruler-top"]');
const regionLeft = page.locator('[data-testid="region-ruler-left"]');
const columns = Number(await regionTop.getAttribute("data-ruler-cells").catch(() => 0));
const rows = Number(await regionLeft.getAttribute("data-ruler-cells").catch(() => 0));
const regionRulerBox = await regionTop.boundingBox();
check("5", "Town tab: the grid rulers along the map's top and left edges", columns > 0 && rows > 0 && regionRulerBox && regionRulerBox.y >= viewBar.bottom - 0.5,
  `${columns} columns and ${rows} rows numbered on screen (grid ${await region.getAttribute("data-rulers")}); the ruler from ${Math.round(regionRulerBox?.y ?? 0)} px, below the bar`);
const marks = JSON.parse(await region.getAttribute("data-picks"));
const regionAt = await region.boundingBox();
const stop = marks[0];
await page.mouse.move(regionAt.x + stop[0], regionAt.y + stop[1]);
await page.waitForTimeout(250);
const markCell = await page.locator('[data-testid="map-hover"]').getAttribute("data-cell", { timeout: 3000 }).catch(() => null);
const markText = (await page.locator('[data-testid="map-hover"]').textContent({ timeout: 3000 }).catch(() => "")) ?? "";
// a point away from every mark: the readout alone
const corners = [[0.2, 0.75], [0.8, 0.8], [0.5, 0.9], [0.15, 0.3], [0.85, 0.3]].map(([u, v]) => [Math.round(regionAt.width * u), Math.round(regionAt.height * v)]);
const empty = corners.map((row) => ({ row, d: Math.min(...marks.map((mark) => Math.hypot(mark[0] - row[0], mark[1] - row[1]))) })).sort((a, b) => b.d - a.d)[0].row;
await page.mouse.move(regionAt.x + empty[0], regionAt.y + empty[1]);
await page.waitForTimeout(250);
const freeCell = await page.locator('[data-testid="map-cell"]').getAttribute("data-cell", { timeout: 3000 }).catch(() => null);
const freeText = (await page.locator('[data-testid="map-cell"]').textContent({ timeout: 3000 }).catch(() => "")) ?? "";
check("5", "Town tab: the hover says the square, as the rulers number it", /^\d+,\d+$/.test(markCell ?? "") && markText.includes(`(${markCell?.replace(",", ", ")})`) && /^\d+,\d+$/.test(freeCell ?? "") && freeText === `(${freeCell?.replace(",", ", ")})`,
  `a mark: «${markText.trim()}»; open ground: «${freeText}»`);
await page.mouse.move(5, 895);
await page.waitForTimeout(250);
await shot("views-1-town-1440.png");
const runLinks = (await links()).filter((row) => row.kind === "scene");
check("2", "All three tabs: still no composed-scene program on the page", runLinks.filter((row) => row.connected).length === 0, `on the page: ${runLinks.filter((row) => row.connected).length}`);
// SHADER_DIET_2 (MERGE_ROUND_2): the composed scene is a chain of small passes, each its own link — one drawing is SCENE_CHAIN links.
check("2", "Off the page, the composed-scene program linked only for the painter's sketch of an unpainted neighbour, never the painted place",
  Math.ceil(runLinks.filter((row) => !row.connected).length / SCENE_CHAIN) <= sketches.length + 1 && !sketches.includes(GREYWATER_IDS.inn),
  `${runLinks.filter((row) => !row.connected).length} off-page link(s) (${SCENE_CHAIN} passes a chain); sketches posted for: ${sketches.map((id) => views1Snapshot().locations.find((row) => row.id === id)?.name ?? id).join(", ") || "none"}`);

// ---- Part 5: the «Story» layout ----
await phase("story");
await page.locator('[data-layout-option="story"]').click();
const rail = page.locator('[data-testid="story-rail"]');
await rail.waitFor({ timeout: 60000 });
await page.waitForTimeout(300);
await drawn();
const railMap = rail.locator('[data-testid="place-map"]');
await railMap.waitFor({ timeout: 60000 });
await page.waitForTimeout(600);
const stored = await page.evaluate((key) => localStorage.getItem(key), `rpg-surface-layout-v1:${CID}`);
check("5", "Story: the fourth position of the layout slider, stored for the campaign", (await surface.getAttribute("data-layout")) === "story" && stored === "story",
  `slider: ${(await page.locator("[data-layout-option]").allTextContents()).join(" · ")}; stored «${stored}»`);
const nav = await page.evaluate(() => { const app = document.querySelector("[data-nav]"); const menu = app?.querySelector("nav"); const named = [...(menu?.querySelectorAll("a[title]") ?? [])]; return { mode: app?.getAttribute("data-nav"), width: Math.round(menu?.getBoundingClientRect().width ?? 0), titled: named.length }; });
check("5", "Story: the left menu folded to its icons", nav.mode === "icons" && nav.width <= 80 && nav.titled >= 10, `${nav.width} px wide; ${nav.titled} icons with their names as tooltips`);
const column = await page.evaluate(() => {
  const ribbon = document.querySelector('[data-testid="ribbon"]');
  const rb = ribbon.getBoundingClientRect();
  const history = ribbon.querySelector('[data-testid="ribbon-history"]').getBoundingClientRect();
  const form = ribbon.querySelector("form");
  const fb = form.getBoundingClientRect();
  const area = form.querySelector("textarea").getBoundingClientRect();
  const tools = form.querySelector('[data-testid="story-tools"]');
  const tb = tools?.getBoundingClientRect();
  // characters a line: the prose's own sample, measured on one line in the prose's font, against the column's width
  const prose = [...ribbon.querySelectorAll(".gameplay-narration .prose, .prose")].find((el) => (el.textContent ?? "").trim().length > 80) ?? ribbon.querySelector('[data-testid="ribbon-opening"]');
  const sample = (prose?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  const probe = document.createElement("span");
  probe.textContent = sample;
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
  prose.appendChild(probe);
  const perChar = probe.getBoundingClientRect().width / sample.length;
  probe.remove();
  const pw = prose.getBoundingClientRect().width;
  return { ribbon: [rb.left, rb.width], history: [history.left, history.width], form: [fb.left, fb.width], areaBottom: area.bottom, tools: tb ? [tb.top, tb.left, tb.width] : null,
    inForm: !!tools && form.contains(tools), chars: Math.round(pw / perChar), font: getComputedStyle(prose).fontSize, centreOff: Math.round((history.left + history.width / 2) - (rb.left + rb.width / 2)) };
});
check("5", "Story: the story column centred, about 70 characters a line", Math.abs(column.centreOff) <= 2 && column.chars >= 60 && column.chars <= 85,
  `the column ${Math.round(column.history[1])} px wide, centred in a ${Math.round(column.ribbon[1])} px field (off by ${column.centreOff} px); ≈ ${column.chars} characters a line of the ${column.font} prose`);
check("5", "Story: the input is a card in the column at the prose's width", Math.abs(column.form[1] - column.history[1]) <= 2 && Math.abs(column.form[0] - column.history[0]) <= 2,
  `the card ${Math.round(column.form[1])} px, the prose ${Math.round(column.history[1])} px`);
const toolWords = { model: (await page.locator('[data-testid="story-model"]').textContent())?.trim(), register: await page.locator('[data-testid="story-register"]').getAttribute("data-register"),
  continue: (await page.locator('[data-testid="story-continue"]').textContent())?.trim(), continueOn: await page.locator('[data-testid="story-continue"]').isEnabled() };
check("5", "Story: the toolbar under the text box — the DM model chip, the register chip, «Continue»", column.inForm && column.tools && column.tools[0] >= column.areaBottom - 0.5 && !!toolWords.model && toolWords.register === "plain" && toolWords.continueOn,
  `«${toolWords.model}» · «${(await page.locator('[data-testid="story-register"]').textContent())?.trim()}» · «${toolWords.continue}»`);
const scrolls = await page.evaluate(() => {
  const railEl = document.querySelector('[data-testid="story-rail"]');
  const ribbon = document.querySelector('[data-testid="ribbon"]');
  const before = ribbon.scrollTop;
  railEl.scrollTop = 160;
  const moved = railEl.scrollTop;
  const after = ribbon.scrollTop;
  railEl.scrollTop = 0;
  return { rail: getComputedStyle(railEl).overflowY, ribbon: getComputedStyle(ribbon).overflowY, overflow: railEl.scrollHeight - railEl.clientHeight, moved, before, after, separate: !railEl.contains(ribbon) && !ribbon.contains(railEl) };
});
check("5", "Story: the rail scrolls on its own, independent of the story", scrolls.rail === "auto" && scrolls.ribbon === "auto" && scrolls.separate && scrolls.after === scrolls.before && (scrolls.overflow <= 0 || scrolls.moved > 0),
  `the rail ${scrolls.overflow > 0 ? `scrolled ${scrolls.moved} px` : "fits"} (${scrolls.overflow} px over); the story stayed at ${scrolls.after}`);
const railCells = JSON.parse(await railMap.getAttribute("data-tokens-on-cells"));
const railRuler = Number(await rail.locator('[data-testid="ruler-top"]').getAttribute("data-ruler-cells").catch(() => 0));
check("5", "Story rail: the place from above with its rulers", railCells.length === 3 && railRuler > 0, `${railCells.length} people on cells; ${railRuler} columns numbered on the top ruler`);
await discCells(rail, "5", "Story rail");
await page.mouse.move(5, 895);
const thumb = rail.locator('[data-testid="scene-thumb"]');
check("5", "Story rail: the scene's thumbnail is the painting", (await thumb.getAttribute("data-painted")) === "1" && (await thumb.locator("img").count()) === 1);
const party = rail.locator('[data-testid="story-party"]');
const cards = await party.locator("[data-party-card]").evaluateAll((rows) => rows.map((el) => ({ name: el.querySelector("b")?.textContent, hp: el.getAttribute("data-hp"), meter: el.querySelector('[role="meter"]')?.getAttribute("aria-valuenow"), text: el.textContent })));
check("5", "Story rail: the party's cards — hit points and the companion's state", cards.length === 2 && cards[0].name === "Ardal" && cards.every((row) => row.meter === row.hp) && /soaked/.test(cards[1].text) && /Counting House/.test(cards[1].text),
  cards.map((row) => `${row.name} ${row.hp} HP`).join("; ") + `; ${cards[1]?.name}: «soaked to the bone», «${(await party.locator('[data-testid="companion-state"]').textContent().catch(() => ""))}»`);
const extra = await page.evaluate(() => ["[data-view-tab]", '[data-testid="page-flip"]', "[data-drawer-button]", '[data-testid="turn-cards"]', '[data-testid="corner-card"]', "[data-exit]"].map((selector) => [selector, document.querySelectorAll(selector).length]).filter((row) => row[1] > 0));
check("5", "Story: nothing else on the screen (no view tabs, page flip, drawers, edge cards or ways out)", extra.length === 0, extra.map((row) => row.join(" ×")).join(", "));
await shot("views-1-story-1440.png");
// the thumbnail opens the scene over the story: the painting still, its tokens and rings; Esc closes it
await thumb.click();
const overlay = page.locator('[data-testid="story-scene"]');
await overlay.waitFor({ timeout: 30000 });
await page.waitForFunction(() => document.querySelector('[data-testid="story-scene"] [data-testid="painted-scene"]')?.getAttribute("data-loaded") === "1", null, { timeout: 60000 });
const opened = overlay.locator('[data-testid="painted-scene"]');
const openedTokens = await opened.locator("[data-scene-token]").count();
const openedRings = await opened.locator("[data-hotspot]").count();
await page.waitForTimeout(300);
await shot("views-1-story-scene-1440.png");
const storySceneLinks = (await links()).filter((row) => row.kind === "scene" && row.connected).length;
check("5", "Story: the thumbnail opens the scene — the painting still, its tokens and hotspots, no composed-scene program", (await opened.getAttribute("data-still")) === "1" && (await opened.locator("canvas").count()) === 0 && openedTokens === 3 && openedRings > 0 && storySceneLinks === 0,
  `${openedTokens} tokens, ${openedRings} hotspots; composed-scene links on the page: ${storySceneLinks}`);
await page.keyboard.press("Escape");
await page.waitForTimeout(250);
check("5", "Story: Esc closes the scene", (await overlay.count()) === 0);
// the register chip saves the DM option (plain → literary), with the settings' fresh revision
const revisionBefore = dmSettings.revision;
await page.locator('[data-testid="story-register"]').click();
await page.waitForFunction(() => document.querySelector('[data-testid="story-register"]')?.getAttribute("data-register") === "literary", null, { timeout: 10000 }).catch(() => {});
check("5", "Story: the register chip saves the DM's narration option", dmSaves.length === 1 && dmSaves[0]?.options?.narration === "literary" && dmSaves[0]?.expectedRevision === revisionBefore && dmSettings.options.narration === "literary"
  && (await page.locator('[data-testid="story-register"]').getAttribute("data-register")) === "literary", `saved ${JSON.stringify(dmSaves.map((row) => row.options))} at revision ${revisionBefore}`);
// the choice is remembered: a reload comes back to Story
await page.reload({ waitUntil: "load", timeout: 180000 });
await surface.waitFor({ timeout: 120000 });
await rail.waitFor({ timeout: 60000 });
check("5", "Story: the setting remembers the choice (a reload comes back to Story)", (await surface.getAttribute("data-layout")) === "story" && (await page.locator('[data-nav="icons"]').count()) === 1);
await drawn();

// ---- Frames: «Draw a frame» draws once; the setting stays ----
await phase("frames");
await page.locator('[data-layout-option="classic"]').click();
const button = page.locator('[data-testid="draw-frame"]');
await button.waitFor({ timeout: 60000 });
const frameSwitch = page.locator('[data-testid="frames-switch"]');
await frameSwitch.waitFor({ timeout: 30000 });
const before = { frames: await frameSwitch.getAttribute("data-frames"), line: (await page.locator('[data-testid="frames-mode"]').textContent().catch(() => "")) ?? "" };
const settingsBefore = api.filter((row) => row.action === "pictures.settings").length;
const framesBefore = frames.length;
check("4", "Frames: the labelled control beside the button says «on request»", before.frames === "off" && /on request/i.test(await frameSwitch.textContent()), `data-frames=${before.frames}; «${(await frameSwitch.textContent())?.trim()}»`);
await button.click();
await page.waitForTimeout(2500);
const after = { frames: await frameSwitch.getAttribute("data-frames"), line: (await page.locator('[data-testid="frames-mode"]').textContent().catch(() => "")) ?? "" };
const asked = frames.slice(framesBefore);
check("4", "Frames: one press asks for exactly one frame (redraw)", asked.length === 1 && asked[0].trigger === "redraw" && asked[0].turnId === VIEWS_1_IDS.turnTwo, JSON.stringify(asked));
check("4", "Frames: the press saves no setting", api.filter((row) => row.action === "pictures.settings").length === settingsBefore, `pictures.settings requests: ${api.filter((row) => row.action === "pictures.settings").length}`);
check("4", "Frames: the control and the panel still say «on request»", after.frames === "off" && after.line === before.line && /on request/i.test(after.line), `«${after.line.trim()}»`);
await shot("views-1-frames-1440.png");

// ---- Part 5: «Continue» sends «Continue.» as the turn (the stand-in tells nothing back) ----
await phase("continue");
await page.locator('[data-layout-option="story"]').first().click();
await page.locator('[data-testid="story-continue"]').waitFor({ timeout: 60000 });
await page.waitForFunction(() => !document.querySelector('[data-testid="story-continue"]')?.disabled, null, { timeout: 30000 }).catch(() => {});
await page.locator('[data-testid="story-continue"]').click();
for (let i = 0; i < 40 && !turnsPosted.length; i += 1) await page.waitForTimeout(250);
check("5", "Story: «Continue» sends «Continue.» as the player's turn", turnsPosted.length === 1 && JSON.stringify(turnsPosted[0]).includes('"Continue."'), turnsPosted.length ? `one turn posted with the text «Continue.»` : "no turn posted");

// ---- the page as a whole ----
const all = await links();
const unknown = api.filter((row) => !row.known);
check("6", "No page errors", errors.length === 0, errors.join(" | "));
check("6", "Nothing left the machine", offsite.size === 0, [...offsite].join(", "));
const summary = {
  base, viewport: "1440x900", at: new Date().toISOString(),
  pass: results.every((row) => row.ok), results,
  sketches: sketches.map((id) => views1Snapshot().locations.find((row) => row.id === id)?.name ?? id),
  gl: { links: all.length, byKind: all.reduce((sum, row) => ({ ...sum, [row.kind]: (sum[row.kind] ?? 0) + 1 }), {}), sceneProgramLinks: all.filter((row) => row.kind === "scene").length, timeline: all },
  api: { requests: api.length, unknown: [...new Set(unknown.map((row) => `${row.method} ${row.path}${row.action ? ` (${row.action})` : ""}`))],
    byEndpoint: api.reduce((sum, row) => { const key = `${row.method} ${row.path.replace(CID, "{id}")}${row.action ? ` ${row.action}` : ""}`; return { ...sum, [key]: (sum[key] ?? 0) + 1 }; }, {}) },
  story: { column, nav, scrolls, dmSaves, turnsPosted: turnsPosted.length },
  screenshots: ["views-1-map-1440.png", "views-1-scene-1440.png", "views-1-town-1440.png", "views-1-story-1440.png", "views-1-story-scene-1440.png", "views-1-frames-1440.png"],
};
writeFileSync(path.join(outDir, "check.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`\n${results.filter((row) => row.ok).length}/${results.length} checks pass; GL programs linked: ${JSON.stringify(summary.gl.byKind)}; unknown requests: ${summary.api.unknown.length}`);
await browser.close();
process.exit(summary.pass ? 0 : 1);
