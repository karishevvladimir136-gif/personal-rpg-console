// ENGINE_2D_2: the shape word and the DM's weather on the scene sheet (parsed against
// their enums, the owner's edit the higher authority), the shapes scene (b) draws,
// and — added part by part — the sketch mode and the tile atlas. Synthetic records
// only; no browser, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { FEATURE_SHAPES, featureShapeOf, parseSceneSheet, sceneWeatherOf } from "../src/lib/live2d/contracts.ts";
import { keepOwnerValues, ownerMarks, ownerSheet, sheetRequest } from "../src/lib/live2d/scene.ts";
import { engineSceneState, placeRoleOf } from "../src/lib/live2d/engine/scene-state.ts";
import { composeScene, PROP, SHAPE_CODE, shapeBox } from "../src/lib/live2d-gl/scene-compose.ts";
import { SHAPES } from "../src/lib/live2d-gl/shapes-glsl.ts";
import { sceneFragment } from "../src/lib/live2d-gl/scene-shader.ts";
import { SCENE_THEMES, themeOf } from "../src/lib/live2d-gl/themes.ts";
import { GREYWATER, GREYWATER_IDS, GREYWATER_PLACES, greywaterPois, greywaterRegionMap, greywaterSheet, greywaterSnapshot } from "../src/lib/ui/preview/greywater-fixture.ts";

const feature = (extra) => ({ key: "f", label: "Thing", kind: "object", description: "", mustShow: false, targetLocationId: null, ...extra });

test("shape and weather parse against their enums (English, or the documented Russian words); anything else is dropped", () => {
  assert.equal(FEATURE_SHAPES.length, 24);
  assert.equal(featureShapeOf("tower"), "tower");
  assert.equal(featureShapeOf(" Ford "), "ford");
  assert.equal(featureShapeOf("копёр"), "tower");
  assert.equal(featureShapeOf("брод"), "ford");
  assert.equal(featureShapeOf("spaceship"), null);
  assert.equal(featureShapeOf(3), null);
  assert.equal(sceneWeatherOf("rain"), "rain");
  assert.equal(sceneWeatherOf("дождь"), "rain");
  assert.equal(sceneWeatherOf("drizzle"), null);
  const sheet = parseSceneSheet({ summary: "", light: "", timeOfDay: null, never: [], crowded: false, weather: "туман",
    features: [feature({ key: "a", shape: "колодец" }), feature({ key: "b", shape: "castle" }), feature({ key: "c", shape: "post", state: "lit" })], people: [] });
  assert.equal(sheet.weather, "fog");
  assert.deepEqual(sheet.features.map((row) => row.shape ?? null), ["well", null, "post"]);
  assert.equal(parseSceneSheet({ summary: "", features: [], weather: "storm" }).weather, undefined);
});

test("the sheet writer's prompt asks for a shape per feature and the weather, each from its closed list", () => {
  const { system } = sheetRequest({ place: { id: "x", name: "Mine", description: "" }, exits: [], present: [], passages: [], timeOfDay: null, language: "ru" });
  assert.match(system, /"shape":"<shape word or null>"/);
  assert.match(system, /"weather":"<weather word or null>"/);
  for (const word of ["tower", "ford", "hearth", "bed"]) assert.match(system, new RegExp(`\\b${word}\\b`));
  assert.match(system, /clear, overcast, rain, snow, fog/);
  assert.match(system, /shape and weather are always one of the English words above/);
});

test("the owner's edit stays the higher authority: what the owner set survives a later sheet from the model", () => {
  const stored = parseSceneSheet({ summary: "s", features: [feature({ key: "door", shape: "door", state: "closed" }), feature({ key: "lamp", shape: "post", state: "lit" })], people: [], weather: "rain" });
  // The owner changes the door to a gate, puts out the lamp and clears the weather; nothing else.
  const edited = { ...stored, weather: null, features: [{ ...stored.features[0], shape: "gate" }, { ...stored.features[1], state: "unlit" }] };
  assert.deepEqual(ownerMarks(stored, edited), { weather: true, shape: ["door"], state: ["lamp"] });
  const saved = ownerSheet(stored, { ...edited, ownerSet: { shape: ["lamp"] } }); // a client's marks are ignored
  assert.deepEqual(saved.ownerSet, { weather: true, shape: ["door"], state: ["lamp"] });
  // The model writes the sheet again: its door is an arch, the lamp lit, the weather snow, the door closed.
  const written = parseSceneSheet({ summary: "new", weather: "snow", people: [],
    features: [feature({ key: "door", shape: "arch", state: "open" }), feature({ key: "lamp", shape: "table", state: "lit" }), feature({ key: "well", shape: "well" })] });
  const kept = keepOwnerValues(saved, written);
  assert.equal(kept.summary, "new");
  assert.equal(kept.weather, undefined, "the owner cleared the weather: it stays cleared");
  const byKey = Object.fromEntries(kept.features.map((row) => [row.key, row]));
  assert.equal(byKey.door.shape, "gate", "the owner's shape");
  assert.equal(byKey.door.state, "open", "the model's state: the owner never set the door's");
  assert.equal(byKey.lamp.state, "unlit", "the owner's state");
  assert.equal(byKey.lamp.shape, "table", "the model's shape: the owner never set the lamp's");
  assert.equal(byKey.well.shape, "well");
  assert.deepEqual(kept.ownerSet, saved.ownerSet);
  // A sheet the owner never touched is the model's as written.
  assert.equal(keepOwnerValues(stored, written), written);
  // The marks survive the parser and a later owner save adds to them.
  const again = ownerSheet(parseSceneSheet(kept), { ...parseSceneSheet(kept), weather: "fog" });
  assert.deepEqual(again.ownerSet, { weather: true, shape: ["door"], state: ["lamp"] });
});

test("the scene state carries each feature's shape; scene (b) draws it in its own box", () => {
  const language = "en";
  const snapshot = greywaterSnapshot(language);
  const board = { regionMaps: [greywaterRegionMap(language)] };
  const build = (place) => engineSceneState({ snapshot, locationId: GREYWATER_IDS[place], sheet: greywaterSheet(place, language, "day", "clear"), pois: greywaterPois(place, language),
    role: placeRoleOf(board, GREYWATER_IDS[place]), picture: null, language });
  const mine = build("mine");
  assert.equal(mine.features.find((row) => row.key === "headframe").shape, "tower");
  const composed = composeScene(mine, themeOf(mine.placeKind));
  const headframe = composed.props.find((row) => row.key === "headframe");
  assert.equal(headframe.shape, SHAPE_CODE.tower);
  assert.deepEqual([headframe.w, headframe.h], [2, 4], "a tower rises three cells over its footprint");
  assert.equal(headframe.y + headframe.h, composed.backRows + 1, "it stands on the first row of the floor, against the rock face");
  assert.equal(SCENE_THEMES.mine.tower, "headframe");
  const road = build("road");
  const ford = composeScene(road, themeOf(road.placeKind));
  assert.ok(ford.stream, "a ford lies on a stream");
  assert.equal(ford.props.find((row) => row.key === "ford").shape, SHAPE_CODE.ford);
  assert.equal(ford.props.find((row) => row.key === "stakes").shape, SHAPE_CODE.post);
  // Every Greywater feature with a shape keeps it; each prop is drawn back to front.
  for (const place of GREYWATER_PLACES) {
    const state = build(place);
    const scene = composeScene(state, themeOf(state.placeKind));
    for (const row of GREYWATER[place].features.filter((item) => item.shape)) {
      const prop = scene.props.find((item) => item.key === row.key);
      if (prop) assert.equal(prop.shape, SHAPE_CODE[row.shape], `${place}/${row.key}`);
    }
    const base = scene.props.map((row) => (row.type === PROP.backOpening ? -1 : row.shape === SHAPE_CODE.ford ? row.y : row.y + row.h));
    assert.deepEqual(base, [...base].sort((a, b) => a - b), `${place}: back to front`);
  }
  // A wheel inside hangs (no footprint); outside it stands.
  assert.equal(shapeBox("wheel", false, "inside").foot, 0);
  assert.equal(shapeBox("wheel", false, "yard").foot, 1);
});

test("the shader draws every shape word", () => {
  for (let code = 1; code <= FEATURE_SHAPES.length; code++) assert.match(SHAPES, new RegExp(`shape == ${code}\\b`), FEATURE_SHAPES[code - 1]);
  const source = sceneFragment(true);
  assert.match(source, /uniform vec4 uPropC\[/);
  assert.match(source, /vec4 drawShape\(/);
  assert.equal((source.match(/drawProp\(type, state, shape/g) ?? []).length, 1, "one call site: the compiler inlines it once");
});
