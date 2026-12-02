// ENGINE_2D_1: the scene and region contracts our renderer draws, built from
// synthetic records only; the bridge takes only a state's own intents; the
// theme map and the renderer's pure helpers — no browser.
import test from "node:test";
import assert from "node:assert/strict";
import { parseSceneSheet } from "../src/lib/live2d/contracts.ts";
import { engineSceneState, placeKindOf, placeRoleOf, timeOfDayOf } from "../src/lib/live2d/engine/scene-state.ts";
import { acceptIntent, stateIntents } from "../src/lib/live2d/engine/bridge.ts";
import { paletteLut, paletteOf, SCENE_THEMES, THEMES } from "../src/lib/live2d-gl/themes.ts";

const CAMPAIGN = "2e2e2e2e-0000-4000-8000-000000000001";
const id = (n) => `2e2e2e2e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n) => ({ id: id(n), campaign_id: CAMPAIGN, revision: 1, updated_at: "2026-12-01T00:00:00.000Z" });
const snapshot = {
  campaign: { ...row(1), id: CAMPAIGN, title: "Synthetic" },
  settings: { campaign_id: CAMPAIGN, revision: 1, updated_at: "", values: { language: "en" } },
  entities: [
    { ...row(10), kind: "player", name: "Hero Sample", details: "" },
    { ...row(11), kind: "npc", name: "Keeper Brann", details: "Keeps the lamp." },
  ],
  locations: [
    { ...row(50), name: "Test Valley", description: "", status: "visited" },
    { ...row(51), name: "Lamp House", description: "A stone house.", status: "visited", detail: { parentId: id(50) } },
    { ...row(52), name: "Mill Yard", description: "", status: "known", detail: { parentId: id(50) } },
    { ...row(53), name: "Hidden Cellar", description: "", status: "rumored", detail: { parentId: id(51) } },
  ],
  scenes: [], documents: [], publicState: { current_location_id: id(51) },
};
const sheet = parseSceneSheet({
  summary: "A stone house with a lamp.", light: "one lamp, dim", timeOfDay: "late evening", crowded: false, never: ["a forge"], weather: "rain",
  features: [
    { key: "door", label: "Door", kind: "entrance", description: "The way in.", mustShow: true, state: "closed" },
    { key: "lamp", label: "Lamp", kind: "object", description: "An oil lamp.", mustShow: true, state: "lit" },
    { key: "table", label: "Table", kind: "object", description: "A table.", mustShow: false, state: "smouldering" },
    { key: "to-mill", label: "Mill path", kind: "exit", description: "To the mill.", mustShow: false, targetLocationId: id(52) },
  ],
  people: [{ name: "Keeper Brann", entityId: id(11), at: "lamp" }, { name: "Nobody Placed", entityId: null, at: null }],
});
const poi = (n, key, kind, label, x, y, extra = {}) => ({ id: id(n), locationId: id(51), key, kind, label, note: `${label} note`, entityId: null, targetLocationId: null,
  x, y, confidence: 0.9, approximate: false, source: "owner", hidden: false, revision: 1, updatedAt: "", ...extra });
const pois = [
  poi(90, "door", "exit", "Door", 0.5, 0.2),
  poi(91, "lamp", "object", "Lamp", 0.3, 0.6),
  poi(92, "table", "object", "Table", 0.7, 0.7, { hidden: true }),
  poi(93, "to-mill", "exit", "Mill path", 0.95, 0.5, { targetLocationId: id(52) }),
  poi(94, "person-keeper", "person", "Keeper Brann", 0.34, 0.66, { entityId: id(11) }),
];
const build = (over = {}) => engineSceneState({ snapshot, locationId: id(51), sheet, pois, role: "lamp house", language: "en", ...over });

test("place kind and time of day come from the records' words by a documented map, else null", () => {
  assert.equal(placeKindOf("mine mouth"), "mine");
  assert.equal(placeKindOf("mining village"), "village");
  assert.equal(placeKindOf("moor road"), "road");
  assert.equal(placeKindOf("river-quay inn"), "inn");
  assert.equal(placeKindOf("baron's hall"), "hall");
  assert.equal(placeKindOf("lord's hall"), "hall");
  assert.equal(placeKindOf("river town"), "town"); // ENGINE_2D_3A: town, temple and bridge are kinds of their own
  assert.equal(placeKindOf("counting house"), "other");
  assert.equal(placeKindOf(""), null);
  assert.equal(placeKindOf(null), null);
  assert.equal(timeOfDayOf("late evening"), "dusk");
  assert.equal(timeOfDayOf("Early morning"), "dawn");
  assert.equal(timeOfDayOf("ночь"), "night");
  assert.equal(timeOfDayOf("noon"), "day");
  assert.equal(timeOfDayOf("whenever"), null);
  assert.equal(timeOfDayOf(null), null);
  assert.equal(placeRoleOf({ regionMaps: [{ prep: null }, { prep: { places: [{ locationId: id(51), role: "inn" }] } }] }, id(51)), "inn");
  assert.equal(placeRoleOf({ regionMaps: [] }, id(51)), null);
});

test("scene sheet: weather and a feature's state parse strictly; absent stays absent (null)", () => {
  assert.equal(sheet.weather, "rain");
  assert.deepEqual(sheet.features.map((row) => row.state ?? null), ["closed", "lit", null, null], "«smouldering» is not a state: dropped");
  const plain = parseSceneSheet({ summary: "", features: [{ key: "a", label: "A", kind: "object" }], weather: "hail" });
  assert.equal("weather" in plain, false);
  assert.equal("state" in plain.features[0], false);
});

test("scene state: every field is a record or null; hotspots and exits carry the existing words", () => {
  const s = build();
  assert.equal(s.kind, "scene");
  assert.equal(s.version, 1);
  assert.equal(s.title, "Lamp House");
  assert.equal(s.placeKind, "other", "a lamp house is none of the five");
  assert.equal(s.timeOfDay, "dusk");
  assert.equal(s.weather, "rain");
  assert.equal(s.light, "one lamp, dim", "the light clause is words for the page; the renderer does not read it");
  assert.deepEqual(s.features.map((row) => [row.key, row.state, row.x, row.y]), [["door", "closed", 0.5, 0.2], ["lamp", "lit", 0.3, 0.6], ["table", null, null, null], ["to-mill", null, 0.95, 0.5]]);
  assert.deepEqual(s.hotspots.map((row) => [row.key, row.intent]), [
    ["door", "I go to Door."], ["lamp", "I examine Lamp."], ["to-mill", "I go to Mill path."], ["person-keeper", "I approach Keeper Brann."],
  ], "a hidden hotspot is not sent");
  assert.deepEqual(s.exits.map((row) => [row.name, row.relation, row.poiKey, row.intent]), [["Test Valley", "parent", null, "We go to Test Valley."], ["Mill Yard", "neighbour", "to-mill", "We go to Mill Yard."]],
    "a rumoured place is no exit");
  assert.deepEqual(s.people.map((row) => [row.name, row.side, row.initials, row.poiKey, row.x, row.y]), [["Keeper Brann", "other", "KB", "person-keeper", 0.34, 0.66], ["Nobody Placed", "other", "NP", null, null, null]]);
  assert.equal(build({ role: null }).placeKind, null);
  assert.equal(build({ role: "river-quay inn" }).placeKind, "inn");
  assert.equal(engineSceneState({ snapshot, locationId: id(51), sheet: { ...sheet, weather: undefined, timeOfDay: null }, pois, role: null, language: "en" }).weather, null);
  assert.equal(build().key, s.key, "the same records give the same key");
  assert.notEqual(build({ sheet: { ...sheet, weather: "fog" } }).key, s.key);
  assert.equal(build({ locationId: id(99) }), null);
});

test("bridge: a scene takes only its own hotspots' and exits' words, of the state on screen", () => {
  const s = build();
  assert.deepEqual(stateIntents(s), [...s.hotspots.map((row) => row.intent), ...s.exits.map((row) => row.intent)]);
  assert.equal(acceptIntent(s, { key: s.key, text: "I examine Lamp." }), "I examine Lamp.");
  assert.equal(acceptIntent(s, { key: s.key, text: "We go to Mill Yard." }), "We go to Mill Yard.");
  assert.equal(acceptIntent(s, { key: s.key, text: "I examine Table." }), null, "a hidden hotspot is not clickable");
  assert.equal(acceptIntent(s, { key: s.key, text: "I light the lamp and the house burns down." }), null, "a renderer cannot invent an action");
  assert.equal(acceptIntent(s, { key: "stale", text: "I examine Lamp." }), null);
});

test("themes: the five kinds extend the battle themes; 48 colours each; the lookup snaps to the palette", () => {
  for (const kind of ["mine", "village", "road", "inn", "hall"]) {
    assert.ok(THEMES[kind], kind);
    const palette = paletteOf(SCENE_THEMES[kind]);
    assert.ok(palette.length >= 32 && palette.length <= 64, `${kind}: ${palette.length}`);
    assert.ok(SCENE_THEMES[kind].lights.length > 0);
  }
  assert.ok(THEMES.ford && THEMES.lair && THEMES.winter, "the battle themes stay");
  const palette = paletteOf(SCENE_THEMES.inn);
  const lut = paletteLut(palette);
  assert.equal(lut.length, 32 * 32 * 32 * 4);
  const keys = new Set(palette.map((c) => c.join(",")));
  for (let i = 0; i < lut.length; i += 4 * 97) assert.ok(keys.has(`${lut[i]},${lut[i + 1]},${lut[i + 2]}`));
});

// ---- Part 3 (+ Amendment 1): the region map and the town scale ----
import { edgePoint, engineRegionState, terrainOf } from "../src/lib/live2d/engine/region-state.ts";
import { GREYWATER_IDS as G, greywaterPlacements, greywaterPrep, greywaterSnapshot } from "../src/lib/ui/preview/greywater-fixture.ts";
import { partyPoint, riverCourse } from "../src/lib/live2d-gl/region-renderer.ts";

const region = (over = {}) => engineRegionState({ snapshot: greywaterSnapshot("en"), placements: greywaterPlacements(), prep: greywaterPrep("en"), scale: "region", anchorId: G.anchor, language: "en", ...over });

test("region state: four marks and two routes, all records; kind from the prep's role; the party where the records put it", () => {
  const s = region();
  assert.equal(s.kind, "region");
  assert.equal(s.scale, "region");
  assert.deepEqual(s.marks.map((row) => [row.name, row.placeKind, row.knowledge, row.opens, row.party]), [
    ["Vell's Reach", "town", "visited", true, false], ["the Moor Road", "road", "visited", false, false],
    ["Greywater", "village", "visited", true, true], ["Greywater Mine", "mine", "known", false, false],
  ]);
  assert.deepEqual(s.marks.map((row) => row.intent), ["We go to Vell's Reach.", "We go to the Moor Road.", "We go to Greywater.", "We go to Greywater Mine."]);
  assert.deepEqual(s.routes.map((row) => [row.from, row.to, row.days, row.road]), [[G.reach, G.village, 2, true], [G.village, G.mine, 0.2, true]]);
  assert.deepEqual(s.party, { at: G.village, route: null });
  assert.deepEqual(s.crumbs.map((row) => row.name), ["Vell's Moor"]);
  const ids = new Set(s.marks.map((row) => row.locationId));
  assert.ok(s.routes.every((row) => ids.has(row.from) && ids.has(row.to)), "no route to a place the map does not show");
  const road = region({ travel: { fromId: G.reach, toId: G.village, progress: 0.45 } });
  assert.deepEqual(road.party.route, { from: G.reach, to: G.village, progress: 0.45 });
  assert.equal(road.routes[0].party, true);
  assert.ok(road.marks.every((row) => !row.party));
  assert.notEqual(road.key, s.key);
  assert.equal(region().key, s.key);
});

test("town scale: the settlement's own places, its ways out at the edge, the breadcrumb back, the party at the square", () => {
  const reach = region({ scale: "town", anchorId: G.reach });
  assert.equal(reach.scale, "town");
  assert.deepEqual(reach.crumbs.map((row) => [row.scale, row.name]), [["region", "Vell's Moor"], ["town", "Vell's Reach"]]);
  assert.deepEqual(reach.marks.filter((row) => !row.way).map((row) => [row.name, row.placeKind]).sort(), [
    ["The Drowned Lantern", "inn"], ["Vell Hall", "hall"], ["the Counting House", "other"], ["the Old Bridge", "bridge"], ["the Tide Temple", "temple"],
  ]);
  const ways = reach.marks.filter((row) => row.way);
  assert.deepEqual(ways.map((row) => row.name), ["Greywater"], "the one route that leaves Vell's Reach");
  assert.ok(ways[0].x > 0.9 && ways[0].y < 0.5, "at the edge, towards Greywater (north-east)");
  assert.equal(reach.party.at, null, "the party is not in Vell's Reach");
  const grey = region({ scale: "town", anchorId: G.village });
  assert.deepEqual(grey.marks.map((row) => [row.name, row.way, row.knowledge]), [
    ["the Mine Office", false, "known"], ["the Chapel", false, "rumoured"], ["Vell's Reach", true, "visited"], ["Greywater Mine", true, "known"],
  ]);
  assert.equal(grey.party.at, G.village, "at the settlement itself: its square");
  assert.deepEqual(partyPoint(grey), { x: 0.5, y: 0.52 });
  assert.equal(acceptIntent(grey, { key: grey.key, text: "We go to the Chapel." }), "We go to the Chapel.");
  assert.equal(acceptIntent(grey, { key: grey.key, text: "We go to the Hidden Vault." }), null, "nothing the records do not hold");
  assert.equal(region({ scale: "town", anchorId: G.mine }).marks.filter((row) => !row.way).length, 0, "a place with nothing inside has no town of its own");
  assert.equal(region({ scale: "town", anchorId: null }), null);
});

test("the land's words map to a small vocabulary; the invented river never makes a mark; edges stay on the sheet", () => {
  assert.deepEqual(terrainOf("across the open heather moor, at a ford"), ["moor", "river"]);
  assert.deepEqual(terrainOf("high on the bare hillside above Greywater"), ["hills"]);
  assert.deepEqual(terrainOf("тележный путь вверх по ручью"), ["river", "road"]);
  assert.deepEqual(terrainOf(""), []);
  const s = region();
  const river = riverCourse(s);
  assert.ok(river.length >= 3);
  assert.equal(s.marks.length, 4, "the river adds no place");
  for (const [dx, dy] of [[1, 0], [-1, 0.3], [0.2, -1], [1, 1]]) {
    const p = edgePoint(dx, dy);
    // ENGINE_2D_3A: the margin is 0.09 (a way out's thing and its sketch tick stay inside the picture)
    assert.ok(p.x >= 0.09 - 1e-9 && p.x <= 0.91 + 1e-9 && p.y >= 0.09 - 1e-9 && p.y <= 0.91 + 1e-9, JSON.stringify(p));
    assert.ok(Math.abs(p.x - 0.5) > 0.40 || Math.abs(p.y - 0.5) > 0.40, "on the edge");
  }
});

// ---- Part 2(b) composition, Part 5 labels and view ----
import { composeScene, edgeOf, PROP, STATE_CODE } from "../src/lib/live2d-gl/scene-compose.ts";
import { themeOf } from "../src/lib/live2d-gl/themes.ts";
import { LABEL_FLOOR_PX, labelSize, placeLabels } from "../src/lib/live2d-gl/labels.ts";
import { clampView, gridView, rectView } from "../src/lib/live2d-gl/view.ts";
import { weaponOf } from "../src/lib/live2d-gl/figures.ts";

test("scene (b): composed from the contract alone — ways in at an edge, things at their hotspots, people at their feature, light only where the records say", () => {
  const s = build({ role: "river-quay inn" });
  const c = composeScene(s, themeOf(s.placeKind));
  assert.equal(c.layout, "inside");
  assert.equal(edgeOf(0.5, 0.2), "back");
  assert.equal(edgeOf(0.05, 0.6), "left");
  assert.equal(edgeOf(0.5, 0.95), "front");
  const door = c.props.find((row) => row.key === "door");
  assert.equal(door.type, PROP.backOpening);
  assert.equal(door.state, STATE_CODE.closed);
  const lamp = c.props.find((row) => row.key === "lamp");
  assert.equal(lamp.type, PROP.object);
  assert.deepEqual([lamp.x, lamp.y], [Math.floor(0.3 * 20), Math.floor(0.6 * 12)]);
  assert.equal(c.props.find((row) => row.key === "to-mill").type, PROP.rightOpening);
  assert.deepEqual(c.unplaced, ["Table"], "a feature with no hotspot on screen is listed, not placed");
  assert.equal(c.lights.length, 1, "one lamp is lit: one light");
  assert.deepEqual(c.figures.map((row) => [row.name, row.hotspot]), [["Keeper Brann", "person-keeper"]], "a person nobody placed is not drawn");
  const taken = new Set(c.props.filter((row) => row.type >= PROP.object).flatMap((row) => Array.from({ length: row.w * row.h }, (_, i) => `${row.x + (i % row.w)},${row.y + Math.floor(i / row.w)}`)));
  assert.ok(c.figures.every((row) => !taken.has(`${row.x},${row.y}`)), "never on a thing");
  assert.deepEqual(composeScene(s, themeOf(s.placeKind)).cells, c.cells, "the same state, the same place");
  const unlit = composeScene({ ...s, features: s.features.map((row) => ({ ...row, state: null })) }, themeOf(s.placeKind));
  assert.equal(unlit.lights.length, 0, "no state, no light");
});

test("labels: at the 13 px floor; never over a token or another label; left out when there is no room", () => {
  const area = { width: 390, height: 260 };
  const tokens = [{ key: "t1", left: 180, top: 80, width: 30, height: 40 }];
  const placed = placeLabels([
    { key: "a", text: "Колодец", x: 195, y: 130, r: 10 },
    { key: "b", text: "Помост глашатая", x: 200, y: 140, r: 10 },
    { key: "c", text: "Край", x: 385, y: 5, r: 4 },
  ], tokens, area);
  const hit = (p, q) => p.left < q.left + q.width && q.left < p.left + p.width && p.top < q.top + q.height && q.top < p.top + p.height;
  for (const row of placed) {
    assert.ok(row.fontPx >= LABEL_FLOOR_PX);
    assert.ok(!tokens.some((t) => hit(row, t)), row.key);
    assert.ok(row.left >= 0 && row.top >= 0 && row.left + row.width <= area.width && row.top + row.height <= area.height, row.key);
  }
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) assert.ok(!hit(placed[i], placed[j]));
  const walled = placeLabels([{ key: "x", text: "Здесь нет места", x: 50, y: 50, r: 10 }], [{ key: "wall", left: 0, top: 0, width: 390, height: 260 }], area);
  assert.deepEqual(walled, [], "no spot: no label (the name shows on hover or tap)");
  assert.ok(labelSize("Колодец").width > labelSize("Ко").width);
});

test("view: a zoomed grid keeps whole-pixel cells; a zoomed picture grows about the centre; the pan stays on the place", () => {
  const one = gridView(1000, 600, 2, 20, 12), two = gridView(1000, 600, 2, 20, 12, { zoom: 2, panX: 0, panY: 0 });
  assert.equal(two.cell, one.cell * 2);
  assert.ok(Number.isInteger(two.cell));
  const r1 = rectView(1000, 600, 1, 1.75), r2 = rectView(1000, 600, 1, 1.75, { zoom: 2, panX: 30, panY: 0 });
  assert.equal(r2.w, r1.w * 2);
  assert.equal(r2.x, Math.round((1000 - r2.w) / 2 + 30));
  assert.deepEqual(clampView({ zoom: 1, panX: 50, panY: 50 }, 1000, 600, 1000, 600), { zoom: 1, panX: 0, panY: 0 }, "nothing to pan at zoom 1");
  assert.equal(clampView({ zoom: 2, panX: 9999, panY: 0 }, 1000, 600, 2000, 1200).panX, 500);
  assert.equal(clampView({ zoom: 9, panX: 0, panY: 0 }, 1000, 600, 9000, 5400).zoom, 4);
});

test("figures: a weapon hint only from a class word the record holds", () => {
  assert.equal(weaponOf("Ranger"), "bow");
  assert.equal(weaponOf("Следопыт"), "bow");
  assert.equal(weaponOf("Колдунья"), "staff");
  assert.equal(weaponOf("Fighter"), "blade");
  assert.equal(weaponOf("Innkeeper"), null);
  assert.equal(weaponOf(null), null);
});
