// VIEWS_1 (docs/stages/VIEWS_1.md on claude/handoff): the Map tab is the place from above, the Scene tab is the painting
// still (no GL), the Town / Region tab is the settlement map; the frame button is a one-off beside the frames setting;
// the opening batch draws the starting set at once. No model call, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { placeTopDown, footprintOf } from "../src/lib/live2d-gl/place-top-down.ts";
import { tipPlace, tipWidth, TIP_MAX_PX } from "../src/lib/live2d-gl/tip-place.ts";
import { coverZoom } from "../src/lib/live2d-gl/view.ts";
import { composeScene } from "../src/lib/live2d-gl/scene-compose.ts";
import { themeOf } from "../src/lib/live2d-gl/themes.ts";
import { placeChanged, repaintPolicy } from "../src/lib/live2d/engine/lifecycle.ts";
import { AUTOPILOT_TURN_LIMIT, batchKey, openingBatchPlan, openingBatchProgress, openingSet, parsePictureBoard, parsePictureSettings, planAutopilot, spellSubjects } from "../src/lib/visual-frame/pictures.ts";
import { shovSample } from "../src/lib/ui/preview/stage5-fixture.ts";
import { fixture, world } from "./phase35-storage-fixture.mjs";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
// The preview states and the surface's builders import with the app's «@/» alias and without extensions.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const asTs = (file) => [file, `${file}.ts`, `${file}.tsx`, path.join(file, "index.ts")].find((row) => existsSync(row) && statSync(row).isFile());
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) { const file = asTs(path.join(SRC, specifier.slice(2))); if (file) return next(pathToFileURL(file).href, context); }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
      const file = asTs(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
      if (file) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});
const { sceneGlStates } = await import("../src/components/live2d/engine/scene-states.ts");
const { withoutPlaceThings } = await import("../src/components/play-surface/surface-states.ts");
const { regionGlStates } = await import("../src/components/live2d/engine/region-states.ts");

// --- Part 1 ---------------------------------------------------------------------------------------------------------
test("Part 1: the Map tab is the place from above — the composition's walls, openings and things on the fight's grid, every person present a disc on their own cell", () => {
  for (const row of sceneGlStates("en").filter((_, i) => i % 4 === 0)) {
    const scene = row.state;
    const present = [{ entityId: "hero-1", name: "Ada", side: "party", hero: true, portrait: "/p/ada.png" }, { entityId: "wenna-1", name: "Wenna", side: "party", hero: false, portrait: null }];
    const place = placeTopDown({ scene, present, language: "en" });
    const { cols, rows } = place.state.grid;
    assert.equal(cols, 20, `${row.id}: the scene's columns`);
    assert.equal(place.state.tokens.length, 0, `${row.id}: no angled figure — the people are the page's discs`);
    const walls = new Set(place.state.features.filter((f) => f.kind === "wall").flatMap((f) => f.cells.map(([x, y]) => `${x},${y}`)));
    const cells = new Set();
    for (const token of place.tokens) {
      assert.ok(token.x >= 0 && token.x < cols && token.y >= 0 && token.y < rows, `${row.id}: ${token.name} on the grid`);
      assert.ok(!walls.has(`${token.x},${token.y}`), `${row.id}: ${token.name} not in a wall`);
      assert.ok(!cells.has(`${token.x},${token.y}`), `${row.id}: one person a cell`);
      cells.add(`${token.x},${token.y}`);
      assert.equal(token.initials, token.name.slice(0, 1).toUpperCase());
    }
    // every person of the scene and every person present is on the map (the companion was absent all game)
    for (const person of scene.people) assert.ok(place.tokens.some((token) => token.name === person.name), `${row.id}: ${person.name} on the map`);
    const hero = place.tokens.find((token) => token.entityId === "hero-1");
    assert.ok(hero?.hero && hero.side === "party" && hero.portrait === "/p/ada.png" && hero.placedBy === "free", `${row.id}: the hero's portrait disc`);
    assert.ok(place.tokens.some((token) => token.entityId === "wenna-1" && token.portrait === null), `${row.id}: a disc with the initial where no portrait exists`);
    // a hotspot click is the scene's intent, on the cells of its thing
    for (const spot of place.hotspots) {
      assert.ok(spot.cells.length > 0 && spot.intent.length > 0, `${row.id}: ${spot.label} has cells and words`);
      assert.ok(spot.cells.every(([x, y]) => x >= 0 && x < cols && y >= 0 && y < rows));
      assert.equal(spot.intent, scene.hotspots.find((h) => h.key === spot.key).intent);
    }
    assert.equal(place.key, placeTopDown({ scene, present, language: "en" }).key, "the same records draw the same key");
  }
  // the back wall with its openings as gaps
  const inn = sceneGlStates("en").find((row) => row.id.startsWith("inn")).state;
  const composed = composeScene(inn, themeOf(inn.placeKind));
  const backOpening = composed.props.find((prop) => prop.type === 0);
  if (backOpening) {
    const gap = footprintOf(backOpening, composed);
    const place = placeTopDown({ scene: inn, language: "en" });
    const wall = new Set(place.state.features.filter((f) => f.kind === "wall").flatMap((f) => f.cells.map(([x, y]) => `${x},${y}`)));
    assert.ok(gap.every(([x]) => !wall.has(`${x},0`)), "an opening in the back wall is a gap in it");
  }
});

test("Part 1: the Map tab's view — GlPlaceMap on the battle renderer with rulers, hover, hotspots as the scene's intents, and the walk", () => {
  const map = src("src/components/live2d/engine/gl-place-map.tsx");
  assert.match(map, /discs=\{/);
  assert.match(map, /onHotspot=\{\(spot\) => onIntent\(\{ key: sceneKey, text: spot\.intent \}\)\}/);
  assert.match(map, /data-tokens-on-cells=/);
  assert.match(map, /startWalk\(\{ scale: "battle"/, "the walk of TWO_HANDS_1");
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /data-view-tab="map"/);
  assert.match(surface, /view\.kind === "place"/);
  assert.match(surface, /<GlPlaceMap /);
  // Part 5 found it: the place map has no initiative row and no bar, so its screen is one row (three would fold the grid
  // into the first, auto-sized row: a pane with nothing drawn in it)
  assert.match(map, /className=\{s\.screen\} data-compact="1" data-mode="place"/);
  assert.match(src("src/components/live2d/engine/gl-battle-screen.module.css"), /\.screen\[data-compact="1"\] \{ grid-template-rows: minmax\(0, 1fr\); \}/);
});

// --- Part 2 ---------------------------------------------------------------------------------------------------------
test("Part 2: a painted place is a still <img> with DOM rings and token discs — no WebGL, no composed scene program", () => {
  const painted = src("src/components/live2d/engine/painted-scene.tsx");
  assert.doesNotMatch(painted, /getContext|createSceneRenderer|webgl/i, "no GL on the painted scene");
  assert.match(painted, /<img[^>]*data-testid="scene-painting"/);
  assert.match(painted, /data-still="1"/);
  assert.match(painted, /data-scene-tokens=/);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /scene\.state\.picture\s*\?\s*<div[^>]*><PaintedScene /, "the painting, once it lands, takes the GL scene's place");
});

test("Part 2: the tooltip flips to the left of the point at the right edge (bug 9), to the right at the left edge, below otherwise", () => {
  const text = "A long name of a thing at the edge of the picture";
  const width = tipWidth(text, 900);
  assert.ok(width <= TIP_MAX_PX);
  assert.equal(tipPlace({ cx: 880, cy: 200, r: 14, width: 900, height: 500, text }).side, "left");
  const left = tipPlace({ cx: 880, cy: 200, r: 14, width: 900, height: 500, text });
  assert.ok(left.right !== undefined && 900 - left.right <= 880 - 14, "it ends before the point");
  assert.equal(tipPlace({ cx: 10, cy: 200, r: 14, width: 900, height: 500, text }).side, "right");
  assert.equal(tipPlace({ cx: 450, cy: 200, r: 14, width: 900, height: 500, text }).side, "below");
  assert.match(src("src/components/live2d/engine/gl-scene.tsx"), /tipPlace\(/, "the sketch's tooltip too");
});

test("Part 2: the ribbon reads with time — the opening first (bug 8), turns oldest first, scrolled to the latest, the input under it", () => {
  const ribbon = src("src/components/play-surface/ribbon.tsx");
  assert.match(ribbon, /data-order="chronological"/);
  assert.match(ribbon, /\[\.\.\.history\]\.reverse\(\)/);
  assert.match(ribbon, /data-testid="ribbon-opening"/);
  const css = src("src/components/play-surface/play-surface.module.css");
  assert.match(css, /\.history \{[^}]*order: 1;/);
  // WIZARD_POLISH_1 item 11: the opening goes through the story text (its lines of speech carry the speaker's face).
  assert.match(src("src/components/play-surface/play-surface.tsx"), /opening=\{openingText \? <StoryText text=\{openingText\} \/> : null\}/);
});

test("Part 2: the scene is the state of the place — a new hour band or weather repaints it (one request), a turn never does", () => {
  assert.deepEqual(placeChanged({ weather: { from: "clear", to: "rain" } }).what, ["weather"]);
  assert.deepEqual(placeChanged({ timeOfDay: { from: "day", to: "night" } }), { changed: true, what: ["hour"] });
  assert.deepEqual(repaintPolicy({ timeOfDay: { from: "day", to: "night" } }), { action: "full", changed: ["hour"] }, "one repaint request");
  assert.equal(repaintPolicy({}).action, "none", "the same place, another turn: nothing");
  assert.equal(placeChanged({}).changed, false);
});

test("Part 2 item 5: the GL check the owner's machine runs — every remaining program, link time, the 10 s fallback, a pixel read-back", () => {
  const pkg = JSON.parse(src("package.json"));
  assert.equal(pkg.scripts["gl:check"], "node scripts/views-1/gl-check.mjs");
  const check = src("scripts/views-1/gl-check.mjs");
  for (const name of ["battle", "place-map", "room", "region", "sketch"]) assert.match(check, new RegExp(`name: "${name}"`));
  assert.match(check, /LINK_GIVE_UP_MS/);
  assert.match(check, /readPixels/);
  assert.match(check, /UNMASKED_RENDERER_WEBGL/);
  for (const file of ["battle-shader.ts", "scene-shader.ts", "region-shader.ts", "glsl.ts", "shapes-glsl.ts", "effects-glsl.ts"])
    assert.ok(existsSync(new URL(`../src/lib/live2d-gl/${file}`, import.meta.url)), `${file} stays where SHADER_DIET_1 works on it`);
});

// --- Part 3 ---------------------------------------------------------------------------------------------------------
test("Part 3: the Town tab — a place's own things never stand as town stops; the map fills its pane", () => {
  const state = regionGlStates("en").map((row) => row.state).find((row) => row.marks.length >= 3);
  const [owner, thing] = state.marks;
  const out = withoutPlaceThings(state, new Map([[thing.locationId, owner.locationId]]));
  assert.ok(!out.marks.some((row) => row.locationId === thing.locationId), "the thing is not a stop");
  assert.ok(out.routes.every((row) => row.from !== thing.locationId && row.to !== thing.locationId));
  assert.equal(withoutPlaceThings(state, new Map()), state, "nothing to drop: the same state");
  assert.equal(coverZoom(1600, 800, 16 / 9), Math.max(2 / (16 / 9), (16 / 9) / 2), "cover: no black bands");
  assert.equal(coverZoom(1600, 900, 16 / 9), 1);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /data-view-tab="town"/);
  assert.match(surface, /<GlRegion[^>]*\bfill\b/);
  assert.match(src("src/components/live2d/engine/gl-region.tsx"), /data-testid="region-hero"/);
});

// --- Part 4 ---------------------------------------------------------------------------------------------------------
const data = shovSample.snapshot();
const uuid = (n) => `7a7a7a7a-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n, subjectKind, subjectId, composition, status = "ready") => ({ id: uuid(n), kind: "anchor", subjectKind, subjectId, composition, timeline: data.timeline, version: 1, status,
  hidden: false, model: "fal-ai/flux-2/klein/9b", tier: "quality", trigger: "autopilot", styleVersionId: null, width: 1024, height: 1024, costUsdMicros: 0, elapsedMs: 1,
  error: status === "failed" ? "provider" : null, createdAt: new Date(Date.UTC(2026, 11, 8, 12, n)).toISOString(), readyAt: status === "ready" ? new Date(Date.UTC(2026, 11, 8, 12, n)).toISOString() : null });
const board = ({ pictures = [], cap = 60, count = 0, autopilot = {}, profiles = [] } = {}) => parsePictureBoard({ campaignId: data.campaign.id, worldId: null,
  settings: { frames: "every", quality: "fast", dailyCap: cap, autopilot: { enabled: true, items: true, portraits: true, figures: true, places: true, holdings: true, autoAccept: true, provider: "fal", ...autopilot }, models: {}, revision: 1 },
  today: { count, costUsdMicros: 0 }, styles: [], pictures, profiles });

test("Part 4 item 10: the starting set in the batch's order — hero portrait + figure, companions, the starting place, items by type, then spells", () => {
  const set = openingSet(data, board().settings.autopilot);
  const hero = data.entities.find((entity) => entity.kind === "player");
  assert.deepEqual(set.slice(0, 2).map((step) => [step.subject.id, step.composition]), [[hero.id, "portrait"], [hero.id, "figure"]]);
  const reasons = set.map((step) => step.reason);
  const last = (reason) => reasons.lastIndexOf(reason), first = (reason) => reasons.indexOf(reason);
  assert.ok(last("figure") < first("place") && first("place") < first("item"), "people, then the place, then the things");
  if (first("spell") >= 0) assert.ok(last("item") < first("spell"), "spells after the items");
  assert.equal(set.filter((step) => step.reason === "place").length, 1, "only the starting place");
  assert.equal(set.find((step) => step.reason === "place").subject.id, data.publicState.current_location_id);
  assert.equal(new Set(set.map(batchKey)).size, set.length, "each anchor once");
  assert.equal(set.filter((step) => step.reason === "spell").length, spellSubjects(data).length, "every spell of the hero and the companions");
});

test("Part 4 item 10: the batch draws what nobody has drawn or tried, within the daily cap; the looks of its people are drafted first", () => {
  const hero = data.entities.find((entity) => entity.kind === "player");
  const all = openingBatchPlan(data, board());
  assert.ok(all.plan.length > 3);
  assert.deepEqual(all.profiles.map((row) => row.id)[0], hero.id, "the hero's look first");
  assert.equal(all.leftOut, 0);
  const capped = openingBatchPlan(data, board({ cap: 10, count: 7 }));
  assert.equal(capped.plan.length, 3, "three left under the cap");
  assert.equal(capped.leftOut, all.plan.length - 3, "the rest drawn turn by turn");
  const drawn = openingBatchPlan(data, board({ pictures: [row(1, "entity", hero.id, "portrait")] }));
  assert.ok(!drawn.plan.some((step) => step.subject.id === hero.id && step.composition === "portrait"), "a drawn portrait is not drawn again");
  const tried = openingBatchPlan(data, board({ pictures: [row(2, "entity", hero.id, "figure", "failed")] }));
  assert.ok(!tried.plan.some((step) => step.subject.id === hero.id && step.composition === "figure"), "a failed one is not retried on its own");
  const look = { id: uuid(9), subjectKind: "entity", subjectId: hero.id, version: 1, look: "a tall wizard with brass goggles on the brow and a scar on the left hand", changes: [], source: "owner", createdAt: "2026-12-08T12:00:00Z" };
  assert.ok(!openingBatchPlan(data, board({ profiles: [look] })).profiles.some((row) => row.id === hero.id), "a written look is kept");
  assert.equal(openingBatchPlan(data, board({ autopilot: { openingBatch: false } })).plan.length, 0, "the setting off: no batch");
  assert.equal(openingBatchPlan(data, board({ autopilot: { enabled: false } })).plan.length, 0, "the autopilot off: no batch");
  assert.equal(parsePictureSettings({}).autopilot.openingBatch, true, "on by default");
  assert.equal(parsePictureSettings({ autopilot: { openingBatch: false } }).autopilot.openingBatch, false);
});

test("Part 4 item 10: the panel's «N of M», and two anchors per turn afterwards", () => {
  const plan = openingBatchPlan(data, board()).plan.slice(0, 4);
  const keys = plan.map(batchKey);
  const [a, b, c] = plan;
  const progress = openingBatchProgress(board({ pictures: [row(1, a.subject.kind, a.subject.id, a.composition), row(2, b.subject.kind, b.subject.id, b.composition, "failed"),
    row(3, c.subject.kind, c.subject.id, c.composition, "generating")] }), keys);
  assert.deepEqual(progress, { done: 2, total: 4, drawing: true });
  assert.equal(AUTOPILOT_TURN_LIMIT, 2);
  assert.equal(planAutopilot(data, board()).length, 2, "two a turn (it was one: the starting set took ~15 turns)");
  assert.equal(planAutopilot(data, board({ cap: 1 })).length, 1, "never past the cap");
});

test("Part 4: the server runs the batch one picture after another, profiles first, and the per-turn step waits for it", () => {
  const service = src("src/lib/server/media/pictures-service.ts");
  const batch = service.slice(service.indexOf("export async function openingBatchWith"), service.indexOf("export async function queueOpeningBatch"));
  assert.ok(batch.indexOf("for (const subject of profiles)") < batch.indexOf("for (const row of plan)"), "the looks before the pictures");
  assert.match(batch, /const picture = await queueAnchor\(ctx, now, records, row\.subject, row\.composition, "autopilot", null\)[^;]*;\s*if \(!picture\) continue;\s*await run\(picture\.id\);/,
    "each queued just before it is drawn, and drawn before the next");
  assert.match(batch, /if \(!capRemaining\(now\)\) break;/, "within the daily cap");
  assert.match(batch, /openingBatches\.delete\(ctx\.campaignId\)/);
  assert.match(service, /export async function autopilotStep[^]*?if \(openingBatches\.has\(campaignId\)\) return \{ status: "busy" as const \};/);
  // FIX_FROM_FLAGS_1 Part 4: the owner's button passes `force` (the autopilot may be off); the screen's own ask does not
  assert.match(src("src/app/api/visual-frame/route.ts"), /case "pictures\.opening": return queueOpeningBatch\(campaignId, schedule, \{ force: /);
  const line = src("src/components/registry/frames-switch.tsx");
  // MERGE_ROUND_1 item 5: the count and the cost lead the line; the progress follows
  assert.match(line, /\$\{batch\.done\} of \$\{batch\.total\} done/);
  assert.match(line, /openingBatchWords\(batch\.estimate, ru\)/);
  assert.match(line, /the daily cap/);
  assert.match(src("src/components/play-surface/play-surface.tsx"), /<OpeningBatchLine data=\{data\} play=\{play\} \/>/);
  assert.match(src("src/components/registry/game-screen.tsx"), /<OpeningBatchLine data=\{data\} play=\{play\} \/>/);
});

test("Part 4 item 9: the frame button draws one frame and changes no setting; the setting is the labelled control beside it", () => {
  const screen = src("src/components/registry/game-screen.tsx");
  // MERGE_ROUND_1 item 4: one button component for every layout; the game screen mounts it beside the switch
  const shared = src("src/components/registry/frames-switch.tsx");
  const button = shared.slice(shared.indexOf("export function DrawFrameButton"), shared.indexOf("<ImageIcon"));
  assert.match(screen, /<DrawFrameButton turnId=\{frameTurnId\}/);
  assert.match(button, /data-testid="draw-frame"/);
  assert.match(button, /pictures\.send\("pictures\.frame", \{ operationId: id, trigger: "redraw" \}\)/);
  assert.doesNotMatch(button, /pictures\.settings|frames:/, "the button never saves a setting");
  assert.doesNotMatch(button, /frames === "off"/, "it draws with frames «on request» too");
  assert.match(screen, /<FramesSwitch \/>/);
  const switcher = src("src/components/registry/frames-switch.tsx");
  assert.match(switcher, /c\("Кадры:", "Frames:"\)/);
  assert.match(switcher, /"every turn"/);
  assert.match(switcher, /"on request"/);
  const panel = src("src/components/registry/live-frames.tsx");
  assert.match(panel, /data-testid="frames-mode"/);
  assert.match(panel, /Frames: every turn\./);
  assert.match(panel, /Frames: on request/);
  // the server: a redraw never reads past the setting, never writes it
  const service = src("src/lib/server/media/pictures-service.ts");
  const frame = service.slice(service.indexOf("async function requestFrameUnlogged"), service.indexOf("const existing = framesOfTurn(board, operationId);"));
  assert.match(frame, /if \(trigger !== "redraw" && \(frames === "off"/);
  assert.doesNotMatch(frame, /settings\.save/);
});

test("Part 4 item 11: the doll says «full figure not drawn yet» under the portrait until the figure lands", () => {
  const grid = src("src/components/registry/inventory-grid.tsx");
  assert.match(grid, /data-testid="figure-not-drawn"/);
  assert.match(grid, /"full figure not drawn yet"/);
});

test("Part 4 item 10: the database takes the autopilot's «openingBatch» switch (an additive migration) and refuses anything but true/false", async () => {
  const f = await fixture();
  try {
    assert.ok(f.files.includes("202612080911_views_1_opening_batch.sql"));
    const w = await world(f);
    const call = (action, payload = {}) => f.one("select public.rpg_pictures($1,$2,$3,$4::jsonb) result", [f.owner, w.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const read = await call("read");
    assert.equal(parsePictureSettings(read.settings).autopilot.openingBatch, true, "a stored autopilot without the switch reads as on");
    const base = { frames: "off", quality: "fast", dailyCap: 20 };
    const saved = await call("settings.save", { ...base, expectedRevision: 0, autopilot: { ...read.settings.autopilot, openingBatch: false } });
    assert.equal(saved.autopilot.openingBatch, false, "the owner's «off» is kept");
    assert.equal(saved.frames, "off");
    const again = await call("settings.save", { ...base, expectedRevision: saved.revision, autopilot: { ...saved.autopilot, openingBatch: true } });
    assert.equal(parsePictureSettings(again).autopilot.openingBatch, true);
    await assert.rejects(call("settings.save", { ...base, expectedRevision: again.revision, autopilot: { ...again.autopilot, openingBatch: "yes" } }), /rpg_validation/);
    await assert.rejects(call("settings.save", { ...base, expectedRevision: again.revision, autopilot: { ...again.autopilot, somethingElse: true } }), /rpg_validation/, "still no other key");
  } finally { await f.db.close(); }
});

// --- Part 4 amendments (VIEWS_1.md, 23:59 and 00:22) -------------------------------------------------------------------
test("Part 4 item 10 (23:58 note): a spell is a round emblem — one motif, the campaign's palette, the same framing across the set; no traced sigil", async () => {
  const { falSubjectPrompt } = await import("../src/lib/visual-frame/fal-image.ts");
  const palette = "Only this palette: deep teal (#1f4e5a), bone white (#e8dcc4).";
  const spell = falSubjectPrompt({ composition: "spell", name: "Light", description: "A touched object sheds bright light.", style: "ink and wash", palette });
  assert.match(spell, /^A round emblem of the spell: one motif/);
  assert.match(spell, /a single circular medallion with a plain smooth rim, the medallion centred and filling four fifths of the square frame, the same framing as every other spell emblem of the set/);
  assert.doesNotMatch(spell, /sigil|runes/i, "the traced sigil invited the spell's name as lettering");
  // the paid check's first emblems drew the prompt's sample effects all at once: the one effect the description names
  assert.match(spell, /one motif only — the single visible effect the spell's description names, drawn once, nothing else added beside it/);
  assert.doesNotMatch(spell, /frost crystal|ring of force|curl of mist/, "no list of sample effects to copy");
  assert.match(spell, /\nDescription: A touched object sheds bright light\.\n/);
  assert.match(spell, /\nColours: Only this palette: deep teal \(#1f4e5a\), bone white \(#e8dcc4\)\.\n/);
  assert.doesNotMatch(falSubjectPrompt({ composition: "item", name: "Rope", description: "", style: "", palette }), /Colours:/, "the palette line is the spells' alone");
  assert.doesNotMatch(falSubjectPrompt({ composition: "spell", name: "Light", description: "", style: "" }), /Colours:/, "no palette card yet: the style words alone");
  const service = src("src/lib/server/media/pictures-service.ts");
  assert.match(service, /palette: chosen === "spell" && style \? paletteWords\(\(await styleLookOf\(ctx, style\)\.catch\(\(\) => null\)\)\?\.palette\) : undefined/);
});

test("Part 4 item 11a: an «item» reference role — the objects the narration names (at most two, first named first) after the place and before the style, «this object, exactly»", async () => {
  const { orderReferences, compileRecordsFrame } = await import("../src/lib/visual-frame/prompt-compiler.ts");
  const { compileBriefPrompt } = await import("../src/lib/visual-frame/brief.ts");
  const { namedItemAnchors } = await import("../src/lib/visual-frame/pictures.ts");
  const people = [{ key: "hero" }];
  const order = orderReferences([{ id: "s", role: "style" }, { id: "i", role: "item", item: "Guild token" }, { id: "p", role: "place" }, { id: "f", role: "face", person: "hero" }], people, 8);
  assert.deepEqual(order.map((row) => row.id), ["f", "p", "i", "s"]);
  assert.deepEqual(orderReferences([{ id: "s", role: "style" }, { id: "i", role: "item" }, { id: "f", role: "face", person: "hero" }], people, 2).map((row) => row.id), ["f", "i"], "the style goes first at the model's limit");
  const shot = { who: ["Ardal"], action: "the hero holds up the guild token", where: "a cellar door", angle: "medium shot", mood: "moonlight", caption: "" };
  const { prompt, referenceIds } = compileRecordsFrame({ modelId: "gpt-image-2.5-sunburst", shot, style: "", items: [], maxReferences: 6,
    people: [{ name: "Ardal", entity: { id: "hero", kind: "player", conditions: [] }, appearance: "a young man" }],
    references: [{ id: "tok", role: "item", item: "Guild token" }, { id: "face", role: "face", entityId: "hero" }] });
  assert.deepEqual(referenceIds, ["face", "tok"]);
  assert.match(prompt, /Image 2 — the object called Guild token \(this object, exactly\)\./);
  const brief = { who: ["Ardal"], beat: "x", brief: "The hero holds up the guild token.", short: "The hero holds up a token.", avoid: "", timeOfDay: null, weather: null, profileUpdates: [], edit: null, people: [], caption: null };
  assert.match(compileBriefPrompt({ brief, people: [], references: [{ role: "item", item: "Guild token" }], style: "", modelId: "gpt-image-2.5-sunburst" }), /the object called Guild token \(this object, exactly\)/);

  // the items on record the narration names, by first mention, each with a ready picture (its own or its type's), two at most
  const f = fixtureWithItems();
  const named = namedItemAnchors(f.board, f.snapshot, "Ardal lifts the storm lantern, sets down the ROPE and the coil of rope, and taps the Guild Token; the compass stays packed.");
  assert.deepEqual(named.map((row) => row.name), ["Storm lantern", "Rope"], "first named first; two at most");
  assert.deepEqual(namedItemAnchors(f.board, f.snapshot, "He grips the token.").map((row) => row.name), [], "a whole name, not a part of one");
  assert.deepEqual(namedItemAnchors(f.board, f.snapshot, "The guild token glints.").map((row) => row.name), [], "no picture yet: no reference");
  assert.deepEqual(namedItemAnchors(f.board, f.snapshot, "Ropeways, the compass needle.").map((row) => row.name), ["Compass"], "«Ropeways» is not the rope");
  const service = src("src/lib/server/media/pictures-service.ts");
  assert.match(service, /namedItemAnchors\(board, snapshot, paragraph\)\.map\(\(row\) => \(\{ id: row\.pictureId, role: "item" as const, item: row\.name \}\)\)/, "the shot's frame");
  assert.match(service, /for \(const row of namedItemAnchors\(board, snapshot, narration\.text\)\)/, "the director's frame");
});

function fixtureWithItems() {
  const snapshot = structuredClone(shovSample.snapshot());
  const base = snapshot.items[0] ?? { campaign_id: snapshot.campaign.id, revision: 1, updated_at: "2026-12-01T00:00:00.000Z", category: "gear", description: "", mechanics: "", owner_entity_id: null, storage_id: "s", equipped_entity_id: null, equipped_slot: null };
  const item = (n, name) => ({ ...base, id: `00000000-0000-4000-8000-0000000009${String(n).padStart(2, "0")}`, name, quantity: 1, category: `views-${n}` });
  snapshot.items = [item(1, "Storm lantern"), item(2, "Rope"), item(3, "Guild token"), item(4, "Compass")];
  const ready = (n, subjectId) => ({ id: `00000000-0000-4000-8000-0000000008${String(n).padStart(2, "0")}`, kind: "anchor", subjectKind: "item", subjectId, composition: "item", status: "ready", hidden: false, version: 1, createdAt: `2026-12-01T00:0${n}:00.000Z` });
  const board = { pictures: [ready(1, snapshot.items[0].id), ready(2, snapshot.items[1].id), ready(4, snapshot.items[3].id)] };
  return { snapshot, board };
}

// --- Part 5 ---------------------------------------------------------------------------------------------------------
test("Part 6: the headless check's synthetic campaign — the live shell and surface on Greywater records the app's parsers accept, the inn painted, frames on request", async () => {
  const { parseLive2dBoard } = await import("../src/lib/live2d/contracts.ts");
  const { GREYWATER_IDS } = await import("../src/lib/ui/preview/greywater-fixture.ts");
  const { VIEWS_1_FILES, VIEWS_1_IDS, views1Board, views1Pictures, views1Play, views1Snapshot } = await import("../src/lib/ui/preview/views-1-fixture.ts");
  const snapshot = views1Snapshot();
  assert.equal(snapshot.publicState.current_location_id, GREYWATER_IDS.inn);
  assert.equal(snapshot.scenes.find((row) => row.id === snapshot.publicState.current_scene_id)?.session_id, snapshot.publicState.current_session_id);
  const board = parseLive2dBoard(JSON.parse(JSON.stringify(views1Board())));
  assert.ok(board, "the 2D board parses");
  assert.equal(board.scenes.find((row) => row.locationId === GREYWATER_IDS.inn)?.pictureId, VIEWS_1_IDS.picInn);
  const pictures = parsePictureBoard(JSON.parse(JSON.stringify(views1Pictures([{ turnId: VIEWS_1_IDS.turnTwo }]))));
  assert.ok(pictures, "the pictures board parses");
  assert.equal(pictures.settings.frames, "off");
  assert.equal(pictures.pictures.filter((row) => row.kind === "frame").length, 1);
  assert.deepEqual(views1Play().configuration.presentEntityIds, [GREYWATER_IDS.hero, GREYWATER_IDS.corwin, GREYWATER_IDS.ilsa]);
  for (const entry of Object.values(VIEWS_1_FILES)) assert.ok(existsSync(new URL(`../${entry.path}`, import.meta.url)), entry.path);
  const page = src("src/app/preview/live2d/views-1/game/page.tsx");
  assert.match(page, /if \(!enginePreviewEnabled\(\)\) notFound\(\);/, "behind LIVE2D_ENGINE_PREVIEW=1");
  assert.match(page, /<CampaignDataProvider campaignId=\{VIEWS_1_CAMPAIGN_ID\} initialData=\{views1Snapshot\(\)\}>/);
  assert.match(page, /<PersistentShell><PlaySurfaceRoute \/><\/PersistentShell>/, "the live shell and surface, no preview stand-ins");
  assert.match(src("src/components/persistent-shell.tsx"), /pathname\.startsWith\("\/preview\/live2d\/views-1"\)\) return children;/);
  const check = src("scripts/views-1/check.mjs");
  assert.match(check, /requirePreviewBase\(\)/, "never the owner's port");
  for (const name of ["views-1-map-1440.png", "views-1-scene-1440.png", "views-1-town-1440.png", "views-1-story-1440.png"]) assert.match(check, new RegExp(name.replaceAll(".", "\\.")));
  // the Story rail's party cards: hit points, a condition and the noticed attitude on the synthetic records
  const corwin = snapshot.entities.find((row) => row.id === GREYWATER_IDS.corwin);
  assert.equal(corwin.hp, 9);
  assert.deepEqual(corwin.conditions, ["soaked to the bone"]);
  assert.match(corwin.public_profile.attitude.text, /Counting House/);
});

test("Part 5 (item 12a): the fourth layout «Story» — stored like the others, the story column first, the rail 360 px", async () => {
  const { LAYOUT_SPLIT, SURFACE_LAYOUTS, layoutColumns, parseLayout } = await import("../src/lib/ui/world-style-prefs.ts");
  assert.deepEqual(SURFACE_LAYOUTS, ["2d", "hybrid", "classic", "story"], "an experiment beside the three that stay");
  assert.equal(parseLayout("story"), "story", "the setting remembers the choice");
  assert.equal(parseLayout("story", "1"), "story", "a campaign's own position wins over the old «Text only» switch");
  assert.equal(layoutColumns("story"), "minmax(0, 1fr) 360px");
  assert.equal(LAYOUT_SPLIT.story.picture + LAYOUT_SPLIT.story.ribbon, 100);
  for (const option of SURFACE_LAYOUTS) assert.equal(layoutColumns(option), layoutColumns(parseLayout(option)));
  const css = src("src/components/play-surface/play-surface.module.css");
  // FIX_FROM_FLAGS_1 Part 1 (flag 2) replaced VIEWS_1's 504-px column: the column takes the window's width (the rail taken
  // off), the prose blocks at the reading measure (--measure), the input card at that width
  assert.match(css, /\.surface\[data-layout="story"\] \.ribbon \{ --story-col: var\(--measure\); grid-column: 1;[^}]*--pad-l: 24px; --pad-r: 24px; \}/);
  assert.match(css, /\.surface\[data-layout="story"\] \.ribbon :global\(\.gameplay-channel\) > form \{ bottom: 12px; margin: auto 0 12px;/, "the input a card at the prose's width, not a zone");
  assert.match(css, /\.rail \{ grid-column: 2; grid-row: 1;[^}]*overflow-y: auto; overscroll-behavior: contain;/, "the rail scrolls on its own");
  // the slider names it; the surface mounts the rail with the place from above, the thumbnail and the party; nothing else
  assert.match(src("src/components/play-surface/ribbon.tsx"), /story: c\("История", "Story"\)/);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /const storyPlace = useMemo\(\(\): SurfaceView \| null => \(story && !fighting && currentId \? \{ kind: "place", locationId: currentId \} : null\)/);
  assert.match(surface, /<aside className=\{s\.rail\} data-testid="story-rail"[\s\S]*?\{pictureBox\}[\s\S]*?<SceneThumb [\s\S]*?<StoryPartyCards /);
  for (const hidden of ["{!story && <div className={s.bar}>", "{!story && pictureBox}", "{!story && scene && (view.kind === \"scene\" || view.kind === \"place\") && scene.state.exits.length > 0"]) assert.ok(surface.includes(hidden), hidden);
  assert.match(surface, /const pageOpen = !story && /, "no page flip: the story is the page");
  assert.match(surface, /\{story && sceneOpen && scene && \([\s\S]*?scene\.state\.picture\s*\? <div className=\{s\.gl\}><PaintedScene /, "the thumbnail opens the painting still (no GL) over the story");
  // MERGE_ROUND_1 item 4: the frame button and the frames switch join the tools in every layout; «Story» keeps its own first
  assert.match(surface, /inputTools=\{<>\s*\{theatre && <>[\s\S]+?\{\(!theatre \|\| tableTools\) && <>\s*\{story && <StoryTools [^>]*onContinue=\{\(\) => sendSentence\(c\("Продолжай\.", "Continue\."\)\)\} \/>\}\s*<span className=\{s\.frameTools\} data-testid="surface-frame-tools"><DrawFrameButton /);
  assert.match(src("src/components/play-surface/surface-box.tsx"), /companionRolls=\{companionRolls\} inputTools=\{inputTools\} \/>/, "the toolbar in the input card's send row");
  const rail = src("src/components/play-surface/story-rail.tsx");
  assert.match(rail, /saveDmSettings\(campaignId, \{ expectedRevision: fresh\.revision, runtime: fresh\.runtime, dmTurn: fresh\.dmTurn, options: \{ narration: next \} \}\)/, "the register is the DM option, saved with a fresh revision");
  assert.match(rail, /dmModelLabel\(dmSettings, true\)/);
  assert.match(rail, /companionAttitude\(entity\)/);
  // the menu folds to its icons on the game screen in Story (labels kept for screen readers and as tooltips)
  const shell = src("src/components/registry/shell.tsx");
  assert.match(shell, /const iconNav = surfaceLayout === "story" && active\?\.id === "game";/);
  assert.match(shell, /data-nav=\{iconNav \? "icons" : "full"\}/);
  const shellCss = src("src/components/registry/shell.module.css");
  assert.match(shellCss, /\.app\[data-nav="icons"\] \{\s*grid-template-columns: 60px minmax\(0, 1fr\);/);
  assert.match(shellCss, /\.app\[data-nav="icons"\] \.link > span \{\s*position: absolute;\s*width: 1px;/);
});

test("Part 5 (item 12a): the Town tab's map carries the grid rulers and the hover's square; the maps start under the view bar", async () => {
  const { REGION_GRID, regionCellAt, regionRulers } = await import("../src/lib/live2d/engine/region-grid.ts");
  const { MAP_ART } = await import("../src/lib/live2d-gl/region-renderer.ts");
  assert.equal(REGION_GRID.cols / REGION_GRID.rows, MAP_ART.width / MAP_ART.height, "square cells on the map's art");
  // the art 1000 × 600 device px at 2× from (100, 40): a cell is 25 CSS px
  const rect = { x: 100, y: 40, w: 1000, h: 600, dpr: 2 };
  assert.deepEqual(regionCellAt(rect, 50, 20), { x: 0, y: 0 });
  assert.deepEqual(regionCellAt(rect, 50 + 25 * 7 + 1, 20 + 25 * 3 + 1), { x: 7, y: 3 });
  assert.deepEqual(regionCellAt(rect, 50 + 500 - 0.5, 20 + 300 - 0.5), { x: 19, y: 11 });
  assert.equal(regionCellAt(rect, 49, 20), null, "off the art: no square");
  assert.equal(regionCellAt(rect, 50, 20 + 300), null);
  const whole = regionRulers(rect, { w: 700, h: 400 });
  assert.equal(whole.cell, 25);
  assert.equal(whole.xs.length, 20);
  assert.equal(whole.ys.length, 12);
  assert.equal(whole.xs[0].at, 62.5, "the number stands over its column's centre");
  // zoomed in (the art 4000 px wide from −1000): only the columns on screen are numbered, and they follow the pan
  const zoomed = regionRulers({ x: -2000, y: 0, w: 8000, h: 4800, dpr: 2 }, { w: 700, h: 400 });
  assert.ok(zoomed.xs.length < 20 && zoomed.xs.every((row) => row.at > -zoomed.cell && row.at < 700 + zoomed.cell));
  assert.equal(zoomed.xs[0].x, 4);
  const region = src("src/components/live2d/engine/gl-region.tsx");
  assert.match(region, /\{rulers && <RegionRulerStrips rulers=\{rulers\} \/>\}/);
  assert.match(region, /data-testid="map-hover" data-mark=\{tip\.locationId\} data-cell=/);
  assert.match(region, /data-testid="map-cell" data-cell=\{`\$\{cell\.x\},\$\{cell\.y\}`\}/);
  assert.match(region, /\{ key: "ruler-top", left: 0, top: 0, width: size\.w, height: 18 \}/, "the names keep off the rulers' bands");
  // the place from above and the town map start under the view bar (their top ruler is never under the tabs)
  assert.match(src("src/components/play-surface/play-surface.module.css"), /\.surface:not\(\[data-layout="story"\]\)\[data-page="closed"\]:not\(\[data-view="scene"\]\):not\(\[data-view="battle"\]\) \.picture > \.gl \{ top: 52px; \}/);
});
