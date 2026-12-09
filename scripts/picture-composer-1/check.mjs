// PICTURE_COMPOSER_1 Part 3: the headless check of «Compose a picture» on the game screen ($0, synthetic). The VIEWS_1 preview
// page mounts the live campaign shell and play surface (src/app/preview/live2d/views-1/game) on the Greywater records
// (src/lib/ui/preview/views-1-fixture.ts); every /api request the page makes is answered here, at the network layer, from the
// same synthetic records (nothing reaches a database, a model or a paid service; an unknown request is answered 404 and
// listed). A composed picture is answered with the app's own brief compiler (compileComposerFrame) on those records — its
// price is the charge the stand-in records — and drawn as one of the proof's pictures (docs/runs/picture-composer-1/proof).
// Checked at 1440 × 900:
//   Classic — the turn tools carry the opener; the panel: the place, every person present (the hero first) and the items the
//             last turn named, each with its anchor and one line; the style card always on; the frames' model and a
//             cheaper one with prices; five aspects; the free line and its hint (steer, or replace when the moment names
//             someone left out); «Draw · $…» priced live; the choice posted as pictures.compose; the price shown equal to
//             the charge; the frame landing in the current turn.
//   Panel   — the picture panel's opener opens the same panel, with the aspect and the model remembered.
//   Story   — the toolbar's opener; the picture opens over the story as the scene does; Esc closes it.
//   PREVIEW_URL=http://127.0.0.1:3312 node --experimental-transform-types --no-warnings scripts/picture-composer-1/check.mjs [--out=docs/runs/picture-composer-1]
// The server: a `next build` + `next start` with LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { GREYWATER_IDS } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { VIEWS_1_CAMPAIGN_ID as CID, VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1DmSettings, views1MapLayout, views1Pictures, views1Play, views1Snapshot } from "../../src/lib/ui/preview/views-1-fixture.ts";
import { compileComposerFrame, composerPriceUsdMicros, priceLabel } from "../../src/lib/visual-frame/composer.ts";
import { FAL_SIZES } from "../../src/lib/visual-frame/fal-image.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const outDir = path.resolve(root, flag("out", "docs/runs/picture-composer-1"));
const base = requirePreviewBase();
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const KLEIN = "fal-ai/flux-2/klein/9b";
const I = GREYWATER_IDS;

const results = [];
const check = (part, name, ok, detail = "") => { results.push({ part, name, ok: !!ok, detail }); console.log(`${ok ? "✓" : "✗"} [${part}] ${name}${detail ? ` — ${detail}` : ""}`); };

// ---- the stand-in server ----
const api = [];
const frames = [];
/** The composed pictures: the posted choice, the brief the app compiles for it, the charge recorded (its price). */
const composed = [];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const PROOF = { "4:3": "docs/runs/picture-composer-1/proof/05-composed-desk.jpg", "3:4": "docs/runs/picture-composer-1/proof/06-composed-quay.jpg" };
const ASPECT_SIZE = { square: "square_hd", "4:3": "landscape_4_3", "3:4": "portrait_4_3", "16:9": "landscape_16_9", "9:16": "portrait_16_9" };
/** The board: VIEWS_1's, with each composed frame as the server keeps it (trigger manual, the aspect's size, its charge). */
function board() {
  const out = views1Pictures(frames);
  const pictures = out.pictures.map((row) => {
    const entry = composed.find((item) => item.pictureId === row.id);
    if (!entry) return row;
    const [width, height] = FAL_SIZES[ASPECT_SIZE[entry.choice.aspect]];
    return { ...row, trigger: "manual", model: entry.choice.model, width, height, costUsdMicros: entry.chargeUsdMicros, caption: entry.caption, version: entry.frameIndex + 1 };
  });
  return { ...out, pictures, today: { count: pictures.length, costUsdMicros: pictures.reduce((sum, row) => sum + row.costUsdMicros, 0) } };
}
const frameId = (index) => `6e6e6e6e-0000-4000-8000-${String(820 + index).padStart(12, "0")}`;
const fileOf = (pictureId) => {
  const entry = composed.find((item) => item.pictureId === pictureId);
  if (entry) return { path: PROOF[entry.choice.aspect] ?? VIEWS_1_FILES[VIEWS_1_IDS.frame].path };
  return VIEWS_1_FILES[pictureId] ?? null;
};
const file = (route, pictureId) => {
  const entry = fileOf(pictureId);
  if (!entry || !existsSync(path.join(root, entry.path))) return json(route, { error: { code: "not_found" } }, 404);
  return route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync(path.join(root, entry.path)) });
};
/** The app's own brief for the posted choice, on the synthetic records (its price is what the ledger would record). */
function compose(choice) {
  const snapshot = views1Snapshot();
  const play = views1Play();
  const turn = play.turns.find((row) => row.id === choice.operationId);
  const compiled = compileComposerFrame({
    choice, snapshot, board: board(), narration: turn?.narration ?? "", heroId: I.hero, styleText: "Ink and wash", worldMinutes: play.worldMinutes,
    look: (id) => snapshot.entities.find((row) => row.id === id)?.details ?? "", gear: () => ({ worn: [], packed: [] }), down: () => false,
  });
  frames.push({ turnId: choice.operationId, trigger: "manual" });
  const frameIndex = frames.length - 1;
  const pictureId = frameIndex ? frameId(frameIndex) : VIEWS_1_IDS.frame;
  composed.push({ choice, frameIndex, pictureId, chargeUsdMicros: compiled.priceUsdMicros, referenceIds: compiled.referenceIds, caption: compiled.shot.caption, note: compiled.scene.note, replaced: compiled.scene.replaced });
  return { status: "queued", picture: board().pictures.find((row) => row.id === pictureId), priceUsdMicros: compiled.priceUsdMicros };
}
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
  if (method === "GET" && at === `${campaign}/dm-settings`) return json(route, views1DmSettings);
  if (method === "GET" && at === `${campaign}/memory`) return json(route, { timeline: views1Play().timeline, campaignId: CID, runtimeRevision: 5, currentBoundary: null, sessions: [] });
  // DUNGEON_1 (merged in play-4): the play surface asks for the party's dungeon level; the synthetic inn has none
  if (method === "GET" && at === `${campaign}/dungeon`) return json(route, { here: null, levels: [] });
  if (at === "/api/visual-frame") {
    if (method === "GET" && action === "pictures") return json(route, board());
    if (method === "GET" && action === "picture") return file(route, url.searchParams.get("pictureId"));
    if (method === "POST" && action === "pictures.compose") {
      try { return json(route, compose(body.input)); } catch (error) { entry.error = String(error?.message ?? error); return json(route, { error: { code: "validation" } }, 400); }
    }
    if (method === "POST" && (action === "pictures.autopilot" || action === "pictures.opening")) return json(route, { status: "idle", total: 0, keys: [] });
  }
  // the music player reads its state: no music on the synthetic campaign (answered 404, as the VIEWS_1 check left it)
  if (method === "GET" && at === "/api/music") return json(route, { error: { code: "not_found" } }, 404);
  if (at === "/api/place/look") return json(route, { look: null, needsPalette: false, styleId: null });
  if (at === "/api/place/picture") return file(route, url.searchParams.get("pictureId"));
  if (method === "POST" && at === "/api/place/map") {
    const { scale, key } = body.input ?? {};
    const pictureId = scale === "town" ? VIEWS_1_IDS.picTown : VIEWS_1_IDS.picRegion;
    const size = VIEWS_1_FILES[pictureId];
    return json(route, { key, status: "ready", detail: scale === "town" ? "ready" : "none", pictureId, width: size.width, height: size.height, painter: "synthetic" });
  }
  if (method === "POST" && at.startsWith("/api/place/")) return json(route, { status: "skipped" });
  entry.known = false;
  return json(route, { error: { code: "not_found" } }, 404);
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-US" });
await context.route("**/api/**", answer);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));
const offsite = new Set();
page.on("request", (request) => { const url = new URL(request.url()); if (!url.protocol.startsWith("data") && !url.protocol.startsWith("blob") && url.origin !== new URL(base).origin) offsite.add(url.hostname); });
const shot = (name) => page.screenshot({ path: path.join(outDir, name), timeout: 120000 });
const panel = page.locator('[data-testid="picture-composer"]');
const rowsOf = () => panel.locator('[data-testid="compose-row"]').evaluateAll((rows) => rows.map((el) => ({
  kind: el.getAttribute("data-kind"), id: el.getAttribute("data-id"), on: el.getAttribute("data-on") === "1", anchor: el.getAttribute("data-anchor"),
  name: el.querySelector("b")?.textContent ?? "", line: el.querySelector(":scope > span:last-child > span:last-child")?.textContent ?? "", thumb: !!el.querySelector("img"),
  disabled: !!el.querySelector("input")?.disabled })));
const priced = async () => ({ text: (await panel.locator('[data-testid="compose-draw"]').textContent())?.trim(), micros: Number(await panel.locator('[data-testid="compose-draw"]').getAttribute("data-price-micros")) });
const modelsOf = () => panel.locator('[data-testid="compose-model"]').evaluateAll((rows) => rows.map((el) => ({ id: el.getAttribute("data-model"), micros: Number(el.getAttribute("data-price-micros")), pressed: el.getAttribute("aria-pressed") === "true", text: el.textContent?.trim() })));
const toggle = (id) => panel.locator(`[data-testid="compose-row"][data-id="${id}"] input`).click();
const names = Object.fromEntries(views1Snapshot().entities.map((row) => [row.id, row.name]));

await page.goto(`${base}/preview/live2d/views-1/game`, { waitUntil: "load", timeout: 180000 });
await page.evaluate((key) => { try { localStorage.setItem(key, "classic"); localStorage.removeItem(`rpg-picture-composer-v1:${key.split(":")[1]}`); } catch { /* default */ } }, `rpg-surface-layout-v1:${CID}`);
await page.reload({ waitUntil: "load", timeout: 180000 });

// ---- Classic: the turn tools' opener and the panel ----
const toolsOpener = page.locator('[data-testid="compose-open"][data-where="tools"]');
await toolsOpener.waitFor({ timeout: 120000 });
await page.waitForFunction(() => !!document.querySelector('[data-testid="draw-frame"]'), null, { timeout: 60000 });
check("1", "Classic: the turn tools carry «Compose a picture» beside «Draw a frame»", await toolsOpener.isVisible() && await page.evaluate(() => {
  const opener = document.querySelector('[data-testid="compose-open"][data-where="tools"]');
  return !!opener && opener.parentElement === document.querySelector('[data-testid="draw-frame"]')?.parentElement;
}), `«${await toolsOpener.getAttribute("aria-label")}»`);
await toolsOpener.click();
await panel.waitFor({ timeout: 30000 });
const rows = await rowsOf();
const place = rows.find((row) => row.kind === "place");
const people = rows.filter((row) => row.kind === "person");
// the synthetic inn has no description on record: the row says so in its line
check("1", "The place's row: on, its painting as the anchor, one line of its record (or that it has none)", place?.id === I.inn && place.on && place.anchor === "place" && place.thumb && place.line === "No description on record.",
  `${place?.name}: «${place?.line}»`);
check("1", "Every person present, the hero first: the hero and the person the turn names on, by their portraits; the others off",
  people.map((row) => row.id).join() === [I.hero, I.corwin, I.ilsa].join() && people[0].on && people[0].anchor === "face" && people[1].on && people[1].anchor === "face" && !people[2].on && people[2].anchor === "",
  people.map((row) => `${row.on ? "■" : "□"} ${row.name} (${row.anchor || "in words"}) «${row.line}»`).join(" · "));
check("1", "The items the last turn named (none here: the panel says so)", rows.filter((row) => row.kind === "item").length === 0 && /names no item/.test(await panel.textContent()));
const styleRow = panel.locator('[data-testid="compose-style"]');
check("1", "The campaign's style card, always on, no upload", (await styleRow.locator("input").isChecked()) && (await styleRow.locator("input").isDisabled()) && /Ink and wash/.test(await styleRow.textContent()) && (await panel.locator('input[type="file"]').count()) === 0,
  `«${(await styleRow.locator("b").textContent())?.trim()}»`);
const models = await modelsOf();
const framesModel = models[0], cheaper = models[1];
check("1", "The frames' model with its price, a cheaper one beside it", models.length === 2 && framesModel.pressed && cheaper?.id === KLEIN && cheaper.micros < framesModel.micros,
  models.map((row) => `«${row.text}»`).join(" · "));
const aspects = await panel.locator('[data-testid="compose-aspect"]').evaluateAll((rows) => rows.map((el) => el.getAttribute("data-aspect")));
check("1", "Five aspects: square, 4:3, 3:4, 16:9, 9:16", aspects.join() === "square,4:3,3:4,16:9,9:16", aspects.join(" · "));
let button = await priced();
check("1", "«Draw · $…» carries the chosen model's price", button.micros === framesModel.micros && button.text === `Draw · ${priceLabel(framesModel.micros, false)}`, `«${button.text}»`);
await shot("picture-composer-classic-1440.png");

// the hand's choices: the cheaper model, 4:3, «tense», the innkeeper toggled on (named in words: no picture of her)
await panel.locator(`[data-testid="compose-model"][data-model="${KLEIN}"]`).click();
await panel.locator('[data-testid="compose-aspect"][data-aspect="4:3"]').click();
await panel.locator('[data-testid="compose-line"]').fill("tense");
await toggle(I.ilsa);
button = await priced();
const refsNow = Number(await panel.getAttribute("data-references"));
// MERGE_ROUND_2 decision 11: klein is priced as fal bills its edit — megapixels of output and of the references, at
// $0.011 a megapixel, rounded up (4:3 with three references: $0.044; it was $0.017 before the decision)
check("1", "The price follows the choice, live", button.micros === composerPriceUsdMicros(KLEIN, "4:3", refsNow) && button.text === `Draw · ${priceLabel(composerPriceUsdMicros(KLEIN, "4:3", refsNow), true)}`, `«${button.text}» with ${refsNow} references`);
const hintSteer = await panel.locator('[data-testid="compose-hint"]').textContent();
await toggle(I.corwin);
const hintReplace = { text: await panel.locator('[data-testid="compose-hint"]').textContent(), replaced: await panel.locator('[data-testid="compose-hint"]').getAttribute("data-replaced") };
await toggle(I.corwin);
check("2", "The line steers the turn's moment; it replaces it when the moment names someone left out of the frame",
  /steers/.test(hintSteer) && hintReplace.replaced === "1" && /Corwin Hale/.test(hintReplace.text), `«${hintSteer}» · with Corwin off: «${hintReplace.text}»`);
const shown = await priced();
await panel.locator('[data-testid="compose-draw"]').click();
for (let i = 0; i < 40 && !composed.length; i += 1) await page.waitForTimeout(250);
const first = composed[0];
check("1", "«Draw» posts the hand's choice for the current turn", !!first && first.choice.operationId === VIEWS_1_IDS.turnTwo && first.choice.people.join() === [I.hero, I.corwin, I.ilsa].join() &&
  first.choice.placeId === I.inn && first.choice.items.length === 0 && first.choice.line === "tense" && first.choice.aspect === "4:3" && first.choice.model === KLEIN, JSON.stringify(first?.choice ?? null));
check("3", "The price shown equals the charge (the app's brief for that choice)", !!first && shown.micros === first.chargeUsdMicros, `shown ${shown.micros} µ$ · charged ${first?.chargeUsdMicros} µ$ · references ${first?.referenceIds.length}`);
check("2", "The brief: the toggled anchors as references, the line as the director's note", !!first && first.referenceIds.join() === [VIEWS_1_IDS.picHeroPortrait, VIEWS_1_IDS.picCorwinPortrait, VIEWS_1_IDS.picInn].join() && first.note === "tense" && !first.replaced,
  `references ${first?.referenceIds.map((id) => id.slice(-3)).join(", ")}; note «${first?.note}»`);
await page.waitForTimeout(400);
const turnFrame = page.locator(`#turn-frame-${VIEWS_1_IDS.turnTwo}`);
await turnFrame.locator("img").waitFor({ timeout: 30000 }).catch(() => {});
await page.waitForFunction((id) => { const img = document.querySelector(`#turn-frame-${id} img`); return !!img && img.complete && img.naturalWidth > 0; }, VIEWS_1_IDS.turnTwo, { timeout: 30000 }).catch(() => {});
const landed = await page.evaluate((id) => { const img = document.querySelector(`#turn-frame-${id} img`); return img ? { w: img.naturalWidth, h: img.naturalHeight } : null; }, VIEWS_1_IDS.turnTwo);
check("1", "The picture lands as the frame of the current turn; the panel closes", (await panel.count()) === 0 && !!landed && landed.w === 1024 && landed.h === 768, landed ? `${landed.w}×${landed.h} in turn ${VIEWS_1_IDS.turnTwo.slice(-3)}` : "no frame");
await turnFrame.scrollIntoViewIfNeeded().catch(() => {});
await shot("picture-composer-classic-frame-1440.png");

// ---- the picture panel's opener: the same panel, the aspect and the model remembered ----
const panelOpener = page.locator('#registry-frames [data-testid="compose-open"][data-where="panel"]');
await panelOpener.scrollIntoViewIfNeeded();
await panelOpener.click();
await panel.waitFor({ timeout: 30000 });
const remembered = { aspect: await panel.getAttribute("data-aspect"), model: await panel.getAttribute("data-model") };
check("1", "The picture panel's opener opens the same panel, the aspect and the model remembered", remembered.aspect === "4:3" && remembered.model === KLEIN, JSON.stringify(remembered));
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
check("1", "Esc closes the panel", (await panel.count()) === 0);

// ---- Story: the toolbar's opener; the picture opens over the story ----
await page.locator('[data-layout-option="story"]').click();
const storyOpener = page.locator('[data-testid="story-tools"] [data-testid="compose-open"][data-where="story"]');
await storyOpener.waitFor({ timeout: 60000 });
check("1", "Story: the toolbar under the text box carries «Compose a picture»", await storyOpener.isVisible(), `«${(await storyOpener.textContent())?.trim()}»`);
await storyOpener.click();
await panel.waitFor({ timeout: 30000 });
await panel.locator('[data-testid="compose-aspect"][data-aspect="3:4"]').click();
await toggle(I.hero);
await panel.locator('[data-testid="compose-line"]').fill("watching");
await shot("picture-composer-story-panel-1440.png");
const storyShown = await priced();
await panel.locator('[data-testid="compose-draw"]').click();
for (let i = 0; i < 40 && composed.length < 2; i += 1) await page.waitForTimeout(250);
const second = composed[1];
check("1", "Story: the companion alone, 3:4, «watching»", !!second && second.choice.people.join() === [I.corwin].join() && second.choice.aspect === "3:4" && second.choice.line === "watching" && second.choice.placeId === I.inn,
  JSON.stringify(second?.choice ?? null));
check("3", "Story: the price shown equals the charge", !!second && storyShown.micros === second.chargeUsdMicros, `shown ${storyShown.micros} µ$ · charged ${second?.chargeUsdMicros} µ$`);
const overlay = page.locator('[data-testid="story-composed"]');
await overlay.waitFor({ timeout: 30000 });
await page.waitForFunction(() => { const el = document.querySelector('[data-testid="story-composed"]'); const img = el?.querySelector("img"); return el?.getAttribute("data-ready") === "1" && !!img && img.complete && img.naturalWidth > 0; }, null, { timeout: 30000 }).catch(() => {});
const over = await page.evaluate(() => { const el = document.querySelector('[data-testid="story-composed"]'); const img = el?.querySelector("img"); const story = document.querySelector('[data-testid="ribbon"]')?.getBoundingClientRect(); const box = el?.getBoundingClientRect();
  return { ready: el?.getAttribute("data-ready"), w: img?.naturalWidth ?? 0, h: img?.naturalHeight ?? 0, coversStory: !!story && !!box && box.left <= story.left + 1 && box.right >= story.right - 1 }; });
check("1", "Story: the composed picture opens over the story as the scene does", over.ready === "1" && over.w === 768 && over.h === 1024 && over.coversStory, JSON.stringify(over));
await page.waitForTimeout(300);
await shot("picture-composer-story-1440.png");
await page.keyboard.press("Escape");
await page.waitForTimeout(250);
check("1", "Story: Esc closes the picture", (await overlay.count()) === 0);

// ---- the page as a whole ----
const unknown = api.filter((row) => !row.known);
check("6", "No page errors", errors.length === 0, errors.join(" | "));
check("6", "Nothing left the machine", offsite.size === 0, [...offsite].join(", "));
check("6", "Every request answered by the stand-in", unknown.length === 0, [...new Set(unknown.map((row) => `${row.method} ${row.path}${row.action ? ` (${row.action})` : ""}`))].join(", "));
const summary = {
  base, viewport: "1440x900", at: new Date().toISOString(), pass: results.every((row) => row.ok), results,
  composed: composed.map((row) => ({ choice: row.choice, chargeUsdMicros: row.chargeUsdMicros, references: row.referenceIds.length, note: row.note, replaced: row.replaced, peopleNames: row.choice.people.map((id) => names[id]) })),
  api: { requests: api.length, byEndpoint: api.reduce((sum, row) => { const key = `${row.method} ${row.path.replace(CID, "{id}")}${row.action ? ` ${row.action}` : ""}`; return { ...sum, [key]: (sum[key] ?? 0) + 1 }; }, {}) },
  screenshots: ["picture-composer-classic-1440.png", "picture-composer-classic-frame-1440.png", "picture-composer-story-panel-1440.png", "picture-composer-story-1440.png"],
};
writeFileSync(path.join(outDir, "check.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`\n${results.filter((row) => row.ok).length}/${results.length} checks pass`);
await browser.close();
process.exit(summary.pass ? 0 : 1);
