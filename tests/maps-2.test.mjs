// MAPS_2 (docs/stages/MAPS_2.md on claude/handoff): the pins by the painting (a vision pass per painting moves the
// pins, rings and thumbnail markers; what it cannot find stays on the sketch, «approx.»), portrait tokens everywhere with
// foes by kind and no town walker under a disc, and the things in sight on the turn record and the top-down. No model
// call, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { parsePinPass, parsePinsReply, pinCounts, pinnedPois, pinPassOf, pinsRequest, PIN_PASS_MAX_CHARS, PIN_TRUSTED_AT, standsAtOf } from "../src/lib/live2d/pins.ts";
import { parsePictureReview } from "../src/lib/visual-frame/pictures.ts";
import { poiCandidates } from "../src/lib/live2d/scene.ts";
import { GREYWATER_IDS, greywaterPois, greywaterSheet, greywaterSnapshot } from "../src/lib/ui/preview/greywater-fixture.ts";
import { locatePins } from "../src/lib/live2d/server/vision.ts";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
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
const { sceneStateOf } = await import("../src/components/play-surface/surface-states.ts");
const { views1Board, views1Snapshot, VIEWS_1_IDS } = await import("../src/lib/ui/preview/views-1-fixture.ts");
const { placeTopDown } = await import("../src/lib/live2d-gl/place-top-down.ts");

const PICTURE = "11111111-1111-4111-8111-111111111111";
const sheetPoi = (key, kind, x, y, extra = {}) => ({ id: `id-${key}`, locationId: "l", key, kind, label: key, note: "", entityId: null, targetLocationId: null, x, y, confidence: 1, approximate: false, source: "sheet", hidden: false, revision: 1, updatedAt: "", ...extra });

// --- Part 1: PINS ----------------------------------------------------------------------------------------------------
test("Part 1: the pass asks for each thing and way out by its name and record line — never a person (people are tokens, not painted)", () => {
  const snapshot = greywaterSnapshot("en");
  const candidates = poiCandidates(greywaterSheet("inn", "en", "day", "clear"), snapshot, GREYWATER_IDS.inn, null);
  const request = pinsRequest(candidates, "The Drowned Lantern");
  assert.ok(request.keys.length >= 6, "the inn's things are asked");
  assert.ok(!request.keys.some((key) => key.startsWith("person-")), "no person is asked");
  assert.match(request.text, /Where is each of these things in the painting\?/);
  for (const key of request.keys) assert.ok(request.text.includes(`${key} — `), `${key} is listed with its name`);
  assert.match(request.system, /"found":false/);
  assert.match(request.system, /confidence/);
});

test("Part 1: the pass's answer — a point per listed key, once; «found: false», unknown keys and points off the picture are dropped as missed", () => {
  const reply = `Here: {"pins":[{"key":"hearth","found":true,"x":0.73,"y":0.45,"confidence":0.9},{"key":"hearth","x":0.1,"y":0.1,"confidence":1},
    {"key":"stairs","found":false},{"key":"ghost","x":0.5,"y":0.5,"confidence":1},{"key":"counter","x":1.4,"y":0.5,"confidence":0.8},{"key":"barrels","x":0.2,"y":0.6}]}`;
  const parsed = parsePinsReply(reply, ["hearth", "stairs", "counter", "barrels", "door"]);
  assert.deepEqual(parsed.found, [{ key: "hearth", x: 0.73, y: 0.45, confidence: 0.9 }, { key: "barrels", x: 0.2, y: 0.6, confidence: 0.5 }]);
  assert.deepEqual(parsed.missed, ["stairs", "counter", "door"]);
  assert.deepEqual(parsePinsReply("not json", ["a"]), { found: [], missed: ["a"] });
});

test("Part 1: a found thing moves to the painting's point; one not found or unsure stays on its sketch point, «approx.»; a person moves with the thing they stand at; the owner's spot stays", () => {
  const pois = [sheetPoi("office", "feature", 0.3, 0.3), sheetPoi("stack", "object", 0.6, 0.4), sheetPoi("crane", "object", 0.8, 0.2), sheetPoi("gate", "exit", 0.1, 0.9),
    sheetPoi("person-clerk", "person", 0.34, 0.36), sheetPoi("lamp", "object", 0.5, 0.5, { source: "owner" }), sheetPoi("bench", "object", 0.45, 0.7)];
  const pass = pinPassOf({ pictureId: PICTURE, model: "claude-haiku-5-5", at: "2026-12-08T00:00:00Z", costUsdMicros: 300,
    found: [{ key: "office", x: 0.7, y: 0.5, confidence: 0.85 }, { key: "stack", x: 0.2, y: 0.6, confidence: PIN_TRUSTED_AT - 0.1 }, { key: "lamp", x: 0.9, y: 0.9, confidence: 0.95 }, { key: "bench", x: 0.455, y: 0.705, confidence: 0.8 }],
    missed: ["crane", "gate"] });
  const { pois: out, outcome } = pinnedPois(pois, pass, { "person-clerk": "office" });
  const at = (key) => out.find((row) => row.key === key);
  assert.deepEqual([at("office").x, at("office").y, at("office").approximate, at("office").source], [0.7, 0.5, false, "locator"], "the office moves where the painting has it");
  assert.deepEqual([at("stack").x, at("stack").y, at("stack").approximate], [0.6, 0.4, true], "unsure: the sketch's point, approx.");
  assert.deepEqual([at("crane").x, at("crane").y, at("crane").approximate], [0.8, 0.2, true], "not found: the sketch's point, approx.");
  assert.equal(at("gate").approximate, true);
  assert.deepEqual([at("person-clerk").x, at("person-clerk").y], [0.74, 0.56], "the clerk moves with the office");
  assert.deepEqual([at("lamp").x, at("lamp").y, at("lamp").approximate, at("lamp").source], [0.5, 0.5, false, "owner"], "the owner's spot stays");
  assert.equal(outcome.bench, "kept", "found where the sketch put it");
  assert.deepEqual(pinCounts(outcome), { moved: 1, kept: 1, approx: 3, owner: 1 });
  // the records themselves are not touched
  assert.deepEqual([pois[0].x, pois[0].y], [0.3, 0.3]);
  // no pass: nothing changes
  assert.deepEqual(pinnedPois(pois, null).pois, pois);
});

test("Part 1: the pass is kept on the painting's own row — trimmed to the row's room, read back by the pictures board's review (once per painting version)", () => {
  const found = Array.from({ length: 40 }, (_, i) => ({ key: `a-very-long-thing-key-number-${String(i).padStart(2, "0")}-of-the-place`, x: 0.5, y: 0.5, confidence: (i % 10) / 10 }));
  const pass = pinPassOf({ pictureId: PICTURE, model: "claude-haiku-5-5", at: "2026-12-08T00:00:00Z", found, missed: [], costUsdMicros: 412.4 });
  assert.ok(JSON.stringify(pass).length <= PIN_PASS_MAX_CHARS, "fits the row's review");
  assert.equal(pass.found.length + pass.missed.length, 40, "nothing asked is forgotten: a dropped answer becomes a miss");
  assert.ok(pass.found.every((row) => row.confidence >= Math.min(...found.map((f) => f.confidence))));
  assert.equal(pass.costUsdMicros, 412);
  const review = parsePictureReview({ ok: true, problems: [], redrawId: null, gaze: [], checkedAt: pass.at, pins: pass });
  assert.deepEqual(review.pins, parsePinPass(pass));
  assert.equal(parsePictureReview({ ok: true, problems: [], gaze: [], checkedAt: "" }).pins, undefined, "a frame's review has no pins");
  assert.equal(parsePinPass({ pictureId: "nope", model: "m", at: "t", found: [], missed: [] }), null);
  const server = src("src/lib/server/media/place-pins.ts");
  assert.match(server, /reviewPictureRow\(pictures, \{ id: pictureId, review: \{ ok: true, problems: \[\], redrawId: null, gaze: \[\], checkedAt: pass\.at, pins: pass \} \}\)/);
  assert.match(server, /if \(painting\.review\?\.pins\) return \{ status: "existing"/, "a painting's pass runs once");
  assert.match(server, /if \(located\.error\) return \{ status: "failed"/, "a failed pass stores nothing");
  assert.match(server, /const running = new Map/, "a second ask joins the first");
});

test("Part 1: the pass runs after a painting lands and after an adopted patch (a new painting); the game screen asks once for a painting from before the stage", () => {
  const paint = src("src/lib/server/media/paint-place.ts");
  assert.match(paint, /if \(now && now\.revision === revision\) await runPinPass\(campaignId, locationId\)/);
  const route = src("src/app/api/place/[action]/route.ts");
  assert.match(route, /case "pins": return publicJson\(await pinPlace\(value\.campaignId, value\.input\)\)/);
  assert.match(route, /if \(adopted\.status === "adopted" && isUuid\(locationId\)\) schedule\(\(\) => runPinPass\(campaignId, locationId\)/);
  const hook = src("src/components/play-surface/use-painting-pins.ts");
  assert.match(hook, /asked\.current\.has\(pictureId\)/, "once per painting per page");
  assert.match(hook, /\/api\/place\/pins/);
  const vision = src("src/lib/live2d/server/vision.ts");
  assert.match(vision, /model: PINS_MODEL/);
  assert.match(src("src/lib/live2d/pins.ts"), /export const PINS_MODEL = "claude-haiku-5-5"/);
});

test("Part 1: locatePins — one call with the painting and the list; no key: no call, nothing found", async () => {
  const snapshot = greywaterSnapshot("en");
  const candidates = poiCandidates(greywaterSheet("inn", "en", "day", "clear"), snapshot, GREYWATER_IDS.inn, null);
  const calls = [];
  const fetcher = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ pins: [{ key: "hearth", found: true, x: 0.7, y: 0.45, confidence: 0.9 }] }) }], usage: { input_tokens: 2000, output_tokens: 200 } }), { status: 200 });
  };
  const image = { bytes: new Uint8Array([0xff, 0xd8, 0xff]), contentType: "image/jpeg" };
  const result = await locatePins("k", candidates, "The Drowned Lantern", image, { fetcher });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, "claude-haiku-5-5");
  assert.equal(calls[0].messages[0].content.filter((row) => row.type === "image").length, 1);
  assert.deepEqual(result.found, [{ key: "hearth", x: 0.7, y: 0.45, confidence: 0.9 }]);
  assert.ok(result.missed.length >= 5);
  assert.equal(result.costUsdMicros, 300, "Haiku's price: 2000 × 0.1 + 200 × 0.5");
  const none = await locatePins("", candidates, "x", image, { fetcher });
  assert.equal(none.error, "not_configured");
  assert.equal(calls.length, 1, "no key, no call");
});

test("Part 1: the game screen — the painted Scene takes the pass (rings, tokens, thumbnail markers); the sketch and the top-down (the Map tab) keep the plan", () => {
  const snapshot = views1Snapshot();
  const board = views1Board();
  const inn = VIEWS_1_IDS.inn ?? GREYWATER_IDS.inn;
  // the inn's hotspots as the sketch put them (records of the sketch, not the owner's)
  board.pois = board.pois.map((row) => (row.locationId === inn ? { ...row, source: "sheet" } : row));
  const scene = board.scenes.find((row) => row.locationId === inn);
  const hearth = board.pois.find((row) => row.locationId === inn && row.key === "hearth");
  const pass = pinPassOf({ pictureId: scene.pictureId, model: "claude-haiku-5-5", at: "t", costUsdMicros: 300, found: [{ key: "hearth", x: 0.31, y: 0.62, confidence: 0.9 }], missed: [] });
  const picture = (withPins) => () => ({ url: "/x.jpg", width: 1344, height: 768, pins: withPins ? pass : null });
  const plain = sceneStateOf({ snapshot, board, locationId: inn, presentIds: null, language: "en", picture: picture(false) });
  const pinned = sceneStateOf({ snapshot, board, locationId: inn, presentIds: null, language: "en", picture: picture(true) });
  const spot = (state) => state.hotspots.find((row) => row.key === "hearth");
  assert.deepEqual([spot(plain.state).x, spot(plain.state).y], [hearth.x, hearth.y], "no pass: the sketch's point");
  assert.deepEqual([spot(pinned.state).x, spot(pinned.state).y, spot(pinned.state).approximate], [0.31, 0.62, false], "the pass's point on the painting");
  assert.ok(pinned.state.hotspots.filter((row) => row.kind !== "person" && row.key !== "hearth").every((row) => row.approximate), "the others: approx.");
  assert.deepEqual([spot(pinned.sketch).x, spot(pinned.sketch).y], [hearth.x, hearth.y], "the sketch keeps the plan");
  assert.equal(placeTopDown({ scene: pinned.sketch }).key, placeTopDown({ scene: plain.sketch }).key, "the top-down is the plan: the pass never moves it");
  assert.equal(pinned.pins.moved, 1);
  // a pass of another painting is not this painting's
  const stale = sceneStateOf({ snapshot, board, locationId: inn, presentIds: null, language: "en", picture: () => ({ url: "/x.jpg", width: 1344, height: 768, pins: { ...pass, pictureId: PICTURE } }) });
  assert.equal(stale.pins, null);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /pins: picture\?\.review\?\.pins \?\? askedPins\(pictureId\)/);
  assert.match(surface, /markers=\{scene\.state\.picture \? scene\.state\.hotspots\.filter/);
  assert.match(src("src/components/play-surface/story-rail.tsx"), /data-thumb-mark=\{row\.key\} data-approx=/);
  assert.match(src("src/components/live2d/engine/painted-scene.tsx"), /" · approx\."/, "the card says «approx.»");
  const map = src("src/components/live2d/live2d-screen.tsx");
  assert.match(map, /if \(!pass \|\| editing \|\| !scene\) return shown;/, "the Map page: the pass over the painting, the records while the owner edits");
  assert.match(map, /pinnedPois\(shown, pass, standsAtOf/);
  void standsAtOf; void greywaterPois;
});
