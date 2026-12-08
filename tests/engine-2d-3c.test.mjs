// ENGINE_2D_3C: who placed a hotspot (`placedBy`), the ruler-placed hotspot path (a found thing moves its hotspot, a lost
// one keeps the sheet's point and is drawn by the (b) layer on top), the rim list and the coast edge of a town, the two
// ways' prompts, and this stage's ledger by door. Synthetic records only; no browser, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { engineSceneState, placeRoleOf, rulerPlacedPois } from "../src/lib/live2d/engine/scene-state.ts";
import { engineRegionState, terrainOf, townCoastY, townLayout, townRiverY, townWaterOf, TOWN_WORDS } from "../src/lib/live2d/engine/region-state.ts";
import { composeScene, overlayScene } from "../src/lib/live2d-gl/scene-compose.ts";
import { sceneModel, sketchPositions } from "../src/lib/live2d-gl/scene-renderer.ts";
import { SCENE_FRAGMENT, scenePasses } from "../src/lib/live2d-gl/scene-shader.ts";
import { REGION_FRAGMENT } from "../src/lib/live2d-gl/region-shader.ts";
import { coastLine, riverCourse } from "../src/lib/live2d-gl/region-renderer.ts";
import { themeOf } from "../src/lib/live2d-gl/themes.ts";
import { GREYWATER, GREYWATER_IDS, greywaterPlacements, greywaterPois, greywaterPrep, greywaterRegionMap, greywaterSheet, greywaterSnapshot } from "../src/lib/ui/preview/greywater-fixture.ts";
import { COAST_IDS, coastPlacements, coastPrep, coastSnapshot } from "../src/lib/ui/preview/coast-fixture.ts";

const innBase = () => {
  const snapshot = greywaterSnapshot("en");
  const board = { regionMaps: [greywaterRegionMap("en")] };
  return { snapshot, locationId: GREYWATER_IDS.inn, sheet: greywaterSheet("inn", "en", "day", "clear"), role: placeRoleOf(board, GREYWATER_IDS.inn), language: "en" };
};
const innSheetPoints = () => {
  const sketch = engineSceneState({ ...innBase(), pois: greywaterPois("inn", "en"), picture: null });
  return sketchPositions(composeScene(sketch, themeOf(sketch.placeKind)));
};

// ---- Part 1: placedBy and the ruler-placed hotspot path ----

test("placedBy: each feature says who put its hotspot — the ruler, the sheet, or no claim (null) when the builder was told nothing", () => {
  const plain = engineSceneState({ ...innBase(), pois: greywaterPois("inn", "en"), picture: null });
  assert.ok(plain.features.every((row) => row.placedBy === null), "the live path makes no claim");
  const told = engineSceneState({ ...innBase(), pois: greywaterPois("inn", "en"), picture: null, placedBy: { hearth: "ruler", counter: "sheet" } });
  assert.equal(told.features.find((row) => row.key === "hearth").placedBy, "ruler");
  assert.equal(told.features.find((row) => row.key === "counter").placedBy, "sheet");
  assert.equal(told.features.find((row) => row.key === "stairs").placedBy, null);
  assert.notEqual(plain.key, told.key, "who placed it is part of what is drawn");
});

test("the ruler-placed path: a found thing moves its hotspot there; a lost thing keeps the sheet's point; a person follows their thing", () => {
  const sheetPoints = innSheetPoints();
  const pois = greywaterPois("inn", "en");
  const standsAt = Object.fromEntries(GREYWATER.inn.people.map((row) => [`person-${row.who}`, row.at]));
  const found = { hearth: { x: 0.12, y: 0.4 }, counter: { x: 0.5, y: 0.55 }, stairs: null, chandelier: { x: 1.4, y: 0.2 } };
  const { pois: placed, placedBy } = rulerPlacedPois(pois, sheetPoints, found, standsAt);
  const at = (key) => placed.find((row) => row.key === key);
  assert.deepEqual([at("hearth").x, at("hearth").y, placedBy.hearth], [0.12, 0.4, "ruler"], "found: where the ruler found it");
  assert.deepEqual([at("stairs").x, at("stairs").y, placedBy.stairs], [sheetPoints.stairs.x, sheetPoints.stairs.y, "sheet"], "lost: the sheet's point");
  assert.equal(placedBy.chandelier, "sheet", "a point off the picture is not a find");
  assert.equal(placedBy["quay-door"], undefined, "a thing the ruler was not asked about makes no claim");
  const ilsa = at("person-ilsa"); // stands at the counter
  assert.ok(Math.abs(ilsa.x - (0.5 + sheetPoints["person-ilsa"].x - sheetPoints.counter.x)) < 1e-9, "the person moves with the counter");
  // pure: the same input gives the same output, the input untouched
  assert.deepEqual(rulerPlacedPois(pois, sheetPoints, found, standsAt), { pois: placed, placedBy });
  assert.deepEqual(pois, greywaterPois("inn", "en"));
  // through the builder: the state's hotspots and features carry the placement; the light follows the found hearth
  const state = engineSceneState({ ...innBase(), pois: placed, placedBy, picture: { url: "/x.jpg", width: 1536, height: 864 } });
  assert.equal(state.hotspots.find((row) => row.key === "hearth").x, 0.12);
  const model = sceneModel(state, "a");
  assert.ok(model.lights.some((row) => Math.abs(row.x - 0.12) < 1e-9), "the hearth's light at the found hearth");
});

test("a lost thing is drawn by the (b) layer on top of the painting, centred on its hotspot; nothing lost → no layer", () => {
  const sheetPoints = innSheetPoints();
  const found = Object.fromEntries(Object.keys(sheetPoints).filter((key) => !key.startsWith("person-")).map((key) => [key, key === "counter" ? null : sheetPoints[key]]));
  const { pois, placedBy } = rulerPlacedPois(greywaterPois("inn", "en"), sheetPoints, found);
  const state = engineSceneState({ ...innBase(), pois, placedBy, picture: { url: "/x.jpg", width: 1376, height: 768 } });
  const overlay = overlayScene(state, themeOf(state.placeKind));
  assert.deepEqual(overlay.props.map((row) => row.key), ["counter"], "only the lost thing");
  const prop = overlay.props[0];
  assert.ok(Math.abs((prop.x + prop.w / 2) / overlay.cols - sheetPoints.counter.x) < 0.03 && Math.abs((prop.y + prop.h / 2) / overlay.rows - sheetPoints.counter.y) < 0.05, "centred on its hotspot");
  assert.deepEqual([overlay.figures, overlay.lights], [[], []], "no people, no lights: the painting is the place");
  assert.equal(sceneModel(state, "a").overlay?.props.length, 1);
  assert.equal(sceneModel(state, "b").overlay, null, "scene (b) draws everything itself");
  const allFound = engineSceneState({ ...innBase(), pois, placedBy: Object.fromEntries(Object.keys(placedBy).map((key) => [key, "ruler"])), picture: { url: "/x.jpg", width: 1376, height: 768 } });
  assert.equal(overlayScene(allFound, themeOf(allFound.placeKind)), null);
  // the shaders: (b) draws the things alone, clear elsewhere; (a) reads that layer bottom-up and blends it in before light
  assert.match(SCENE_FRAGMENT, /uniform int uOverlay;/);
  assert.match(SCENE_FRAGMENT, /texture\(uOver, vec2\(p\.x, 1\.0 - p\.y\)\)/);
  assert.match(scenePasses().find((pass) => pass.id === "light").fragment, /if \(sky\) \{ outColor = vec4\(0\.0\); return; \}/); // SHADER_DIET_2: (b)'s last pass
});

test("the 3C preview's placements agree with the rulers: found → ruler, lost → the sheet's point", () => {
  const file = "public/preview/live2d/greywater/3c/placements.json";
  assert.ok(existsSync(file));
  const placements = JSON.parse(readFileSync(file, "utf8"));
  const search = JSON.parse(readFileSync("docs/runs/engine-2d-3c/ruler/search.json", "utf8"));
  const ways = JSON.parse(readFileSync("docs/runs/engine-2d-3c/ways.json", "utf8"));
  const positions = JSON.parse(readFileSync("docs/runs/engine-2d-3a/sketch/positions.json", "utf8"));
  for (const place of ["mine", "village", "road", "inn", "hall"]) {
    for (const candidate of ["A-nano", "A-gpt", "B-nano", "B-gpt", "C"]) assert.ok(placements[place][candidate], `${place} ${candidate}`);
    const kept = ways[`${place}-a-nano`].kept;
    for (const item of search[kept].items) {
      const row = placements[place]["A-nano"].things[item.key];
      if (item.found) assert.deepEqual([row.placedBy, row.x, row.y], ["ruler", item.x, item.y]);
      else assert.deepEqual([row.placedBy, row.x, row.y], ["sheet", positions[place].positions[item.key].x, positions[place].positions[item.key].y]);
    }
    for (const candidate of Object.keys(placements[place])) assert.ok(existsSync(`public${placements[place][candidate].url}`), placements[place][candidate].url);
  }
});

test("the two ways' prompts: A names every thing with its shape word and the eye-level view, no sketch; B is 3A's with the flatness taken out", async () => {
  const { promptA, promptB, thingPhrase } = await import("../scripts/engine/engine-2d-3c.mjs");
  const a = promptA("inn", { styleImage: true });
  for (const row of greywaterSheet("inn", "en", "day", "clear").features) assert.ok(a.includes(thingPhrase(row)), row.key);
  assert.match(a, /Eye level, a painter's perspective/);
  assert.match(a, /Must not show: windows on the river; musicians/);
  assert.doesNotMatch(a, /sketch/);
  const b = await promptB("inn");
  assert.match(b, /The camera at eye level, a three-quarter view; depth and perspective/);
  assert.match(b, /every thing stays where the sketch puts it/);
  assert.doesNotMatch(b, /Keep the same viewpoint, horizon, walls and floor lines/);
});

// ---- Part 3: the rim list and the coast edge ----

const px = (row) => ({ x: row.x * 320, y: row.y * 192 });
test("the rim list: a coast town with a lighthouse puts it on the shore cell; the square keeps hall, market, temple and inn", () => {
  const words = (text) => new Set(text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
  const place = (id, role, where) => ({ locationId: id, words: words(`${role} ${where}`), where: words(where), head: role.split(" ").at(-1) });
  const shoreY = (townCoastY("seed") * 192 - 16) / 192;
  const layout = townLayout([
    place("light", "lighthouse", "at the end of the harbour mole"), place("tavern", "harbour tavern", "by the market square"),
    place("hall", "harbour hall", "in the old town"), place("pier", "fishing pier", "where the boats come in"),
  ], [], "seed", "coast");
  assert.ok(Math.abs(layout.get("light").y - shoreY) < 1e-9 && Math.abs(layout.get("light").x - 0.5) < 1e-9, "the lighthouse: the middle shore cell");
  assert.ok(Math.abs(layout.get("pier").y - shoreY) < 1e-9, "a pier: the next shore cell");
  assert.ok(Math.abs(px(layout.get("pier")).x - px(layout.get("light")).x) >= 26, "clear of the lighthouse");
  const square = (id) => Math.hypot(px(layout.get(id)).x - 160, px(layout.get(id)).y - 96);
  assert.ok(square("tavern") <= 23, "«harbour tavern» is an inn: the square keeps it");
  assert.ok(square("hall") <= 72, "a «harbour hall» stays inside, not at the rim");
  // a river town: the water things go to its bank, above the river
  const river = townLayout([place("mill", "mill", "by the weir")], [], "seed", "river");
  assert.ok(Math.abs(river.get("mill").y - (townRiverY("seed") * 192 - 16) / 192) < 1e-9);
  // no water: a water word cannot find a shore; it goes to a street's end, never the square
  const dry = townLayout([place("ferry", "ferry", "at the crossing")], [], "seed", null);
  assert.ok(Math.hypot(px(dry.get("ferry")).x - 160, px(dry.get("ferry")).y - 96) >= 70);
  for (const word of ["lighthouse", "harbour", "quay", "dock", "pier", "beach", "shore", "ferry", "mill"]) assert.ok(TOWN_WORDS.water.includes(word), word);
  assert.equal(townLayout([place("light", "lighthouse", "on the mole")], [], "s", true).get("light").y, (townRiverY("s") * 192 - 16) / 192, "true still means a river");
});

test("Gullhaven: the sea along its map, the lighthouse and the quay on the shore, the tavern and the market at the square", () => {
  const prep = coastPrep("en");
  const gullhaven = prep.places.find((row) => row.locationId === COAST_IDS.gullhaven);
  assert.deepEqual(terrainOf(gullhaven.where, gullhaven.look), ["river", "coast"]);
  assert.equal(townWaterOf(["river", "coast"]), "coast", "the sea takes the river's place at town scale");
  const state = engineRegionState({ snapshot: coastSnapshot("en"), placements: coastPlacements(), prep, scale: "town", anchorId: COAST_IDS.gullhaven, language: "en" });
  assert.deepEqual(riverCourse(state), []);
  assert.equal(coastLine(state), townCoastY(COAST_IDS.gullhaven));
  const shoreY = (townCoastY(COAST_IDS.gullhaven) * 192 - 16) / 192;
  const mark = (name) => state.marks.find((row) => row.name === name);
  for (const name of ["the Lantern Tower", "the Fish Quay", "the Harbourmaster's House", "the Sea Gate"]) assert.ok(Math.abs(mark(name).y - shoreY) < 0.002, `${name} on the shore`);
  for (const name of ["the Gull and Anchor", "the Saltmarket"]) assert.ok(Math.hypot(px(mark(name)).x - 160, px(mark(name)).y - 96) <= 23, `${name} at the square`);
  const all = state.marks;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(Math.hypot(px(all[i]).x - px(all[j]).x, px(all[i]).y - px(all[j]).y) >= 25.5, `${all[i].name} / ${all[j].name}`);
  // the region scale is not changed by the coast word (no sea drawn there yet), and Greywater names no coast
  const region = engineRegionState({ snapshot: coastSnapshot("en"), placements: coastPlacements(), prep, scale: "region", anchorId: null, language: "en" });
  assert.equal(coastLine(region), 0);
  assert.match(REGION_FRAGMENT, /uniform float uCoast;/);
  const reach = engineRegionState({ snapshot: greywaterSnapshot("en"), placements: greywaterPlacements(), prep: greywaterPrep("en"), scale: "town", anchorId: GREYWATER_IDS.reach, language: "en" });
  assert.equal(townWaterOf(reach.terrain), "river");
});

// ---- Part 4: the ledger ----

test("this stage's ledger: both doors marked, under the $7 guard, each model's licence before its first call, NOTICE beside the pictures", () => {
  const rows = JSON.parse(readFileSync("docs/runs/engine-2d-3c-ledger.json", "utf8"));
  const total = Math.round(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0) * 1e6) / 1e6;
  assert.ok(total <= 7, `${total}`);
  assert.equal(rows.at(-1).total, total);
  const seen = new Set();
  rows.forEach((row, i) => {
    assert.equal(row.n, i + 1);
    assert.ok(row.door === "fal" || row.door === "openai-image.ts", `line ${row.n}: door`);
    const model = row.door === "fal" ? row.endpoint : "openai";
    if (!seen.has(model)) { assert.ok(row.licence && row.licencePage, `${model}: licence quoted at its first call`); seen.add(model); }
    if (row.door === "openai-image.ts" && row.status === "ok") {
      const u = row.usage;
      assert.equal(row.usd, Math.round((u.textInputTokens * 5 + u.imageInputTokens * 8 + u.outputTokens * 30)) / 1e6, `line ${row.n}: the reply's own usage × the price`);
    }
  });
  assert.ok(seen.has("openai") && seen.has("fal-ai/nano-banana-pro") && seen.has("fal-ai/nano-banana-pro/edit") && seen.has("openrouter/router/vision"));
  assert.ok(!rows.some((row) => row.status === 402 || row.status === "quota"));
  assert.ok(!JSON.stringify(rows).match(/sk-[A-Za-z0-9_-]{16,}|Bearer |Key [A-Za-z0-9]/), "no key in the ledger");
  for (const notice of ["docs/runs/engine-2d-3c/paint/NOTICE.md", "public/preview/live2d/greywater/3c/NOTICE.md"]) assert.ok(existsSync(notice), notice);
});
