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
import { drawShapeGlsl } from "../src/lib/live2d-gl/shapes-glsl.ts";
import { scenePasses } from "../src/lib/live2d-gl/scene-shader.ts";
// SHADER_DIET_2: (b) is drawn in passes; its source is theirs together
const composedSource = () => scenePasses().map((pass) => pass.fragment).join("\n");
import { SCENE_THEMES, themeOf } from "../src/lib/live2d-gl/themes.ts";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { sketchPositions } from "../src/lib/live2d-gl/scene-renderer.ts";
import { REGION_FRAGMENT } from "../src/lib/live2d-gl/region-shader.ts";
import { FRAGMENT as BATTLE_FRAGMENT } from "../src/lib/live2d-gl/battle-shader.ts";
import { encodeCells, TILE_THEMES, tileAtlasUrl } from "../src/lib/live2d-gl/battle-renderer.ts";
import { defaultEconomy, parseCombatant, parseField } from "../src/lib/live2d/battle/contracts.ts";
import { engineBattleState, THEMES } from "../src/lib/live2d/engine/battle-state.ts";
import { PLACE_SOUNDS, soundPlan, WEATHER_VOLUME } from "../src/lib/live2d-gl/sounds.ts";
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
  const shapes = drawShapeGlsl(null);
  for (let code = 1; code <= FEATURE_SHAPES.length; code++) assert.match(shapes, new RegExp(`shape == ${code}\\b`), FEATURE_SHAPES[code - 1]);
  const source = composedSource();
  assert.match(source, /uniform vec4 uPropC\[/);
  assert.match(source, /vec4 drawShape\(/);
  for (const pass of scenePasses().filter((row) => row.group === "things"))
    assert.equal((pass.fragment.match(/drawProp\(type, state, shape/g) ?? []).length, 1, `${pass.id}: one call site, the compiler inlines it once`);
});

const greywaterState = (place, weather = "clear") => {
  const language = "en";
  const snapshot = greywaterSnapshot(language);
  return engineSceneState({ snapshot, locationId: GREYWATER_IDS[place], sheet: greywaterSheet(place, language, "day", weather), pois: greywaterPois(place, language),
    role: placeRoleOf({ regionMaps: [greywaterRegionMap(language)] }, GREYWATER_IDS[place]), picture: null, language });
};

test("the sketch: both shaders have a flat sketch mode; the positions of its things are known by construction", () => {
  const scene = composedSource();
  assert.match(scene, /uniform int uSketch;/);
  for (const name of ["SKETCH_SKY", "sketchShape(", "sketchFloor("]) assert.ok(scene.includes(name), name);
  assert.match(scene, /if \(uSketch == 1\) c = sky \? SKETCH_SKY : base;/, "no light, weather or palette snap in the sketch");
  assert.match(REGION_FRAGMENT, /uniform int uSketch;/);
  assert.match(REGION_FRAGMENT, /vec4 thing\(int t, vec2 d\)/); // ENGINE_2D_3A: things, not glyphs
  const mine = greywaterState("mine");
  const composed = composeScene(mine, themeOf(mine.placeKind));
  const at = sketchPositions(composed);
  const headframe = composed.props.find((row) => row.key === "headframe");
  assert.deepEqual(at.headframe, { x: (headframe.x + headframe.w / 2) / composed.cols, y: (headframe.y + headframe.h / 2) / composed.rows });
  for (const row of mine.features) if (row.x !== null) assert.ok(at[row.key] && at[row.key].x > 0 && at[row.key].x < 1 && at[row.key].y > 0 && at[row.key].y < 1, row.key);
  assert.ok(at["person-hesk"], "a person's hotspot: where the composition stands them");
  // the sketches and their positions the session painted over are in the repository
  const positions = JSON.parse(readFileSync("docs/runs/engine-2d-2/sketch/positions.json", "utf8"));
  assert.deepEqual(positions.mine.positions.headframe, at.headframe, "the exported sketch agrees with the composition");
});

test("tiles: the battle shader samples the theme's atlas where a tile exists, else the formula; the library is within 2 MB", () => {
  assert.match(BATTLE_FRAGMENT, /vec3 surface\(int slot, int m, vec2 g, vec2 local, ivec2 cell\)/);
  assert.match(BATTLE_FRAGMENT, /if \(uTileOn == 0\) return f;/, "no atlas: the formula");
  assert.ok(!/= material\(d\.a/.test(BATTLE_FRAGMENT), "the ground goes through surface()");
  for (const kept of ["vec3 fire(", "vec3 lamp(", "lightOf(", "Sight"]) assert.ok(BATTLE_FRAGMENT.includes(kept), kept);
  assert.equal(tileAtlasUrl("ford"), "/preview/live2d/tiles/ford.png");
  assert.equal(tileAtlasUrl("../x"), null);
  let total = 0;
  for (const theme of TILE_THEMES) {
    const bytes = readFileSync(`public/preview/live2d/tiles/${theme}.png`);
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [256, 384], theme);
    total += bytes.length;
  }
  assert.ok(total <= 2 * 1024 * 1024, `${total} bytes`);
  assert.ok(existsSync("public/preview/live2d/tiles/NOTICE.md"));
  // the state names its library only when asked; the cells it encodes are the same either way
  const field = parseField({ grid: { cols: 6, rows: 4, feetPerCell: 5 }, ambient: "bright", activeParticipantId: "p", features: [{ key: "w", kind: "wall", label: "w", cells: [[2, 1]] }] });
  const fighters = [{ participantId: "p", entityId: null, name: "Hero", turnOrder: 1, placement: { position: "nearby", x: 0, y: 0, z: 0 },
    combatant: parseCombatant({ side: "party", economy: { ...defaultEconomy(), moveFeet: 10 } }, { side: "party" }) }];
  const base = { title: "t", round: 1, field, fighters, heroId: "p", activeId: "p", hp: () => null, language: "en", theme: THEMES.ford };
  const plain = engineBattleState(base), tiled = engineBattleState({ ...base, tiles: "ford" });
  assert.equal("tiles" in plain, false);
  assert.equal(tiled.tiles, "ford");
  assert.notEqual(plain.key, tiled.key, "a different drawing: a different key");
  assert.deepEqual(encodeCells(plain), encodeCells(tiled));
});

test("sounds: a bed and two spots per place kind, the bed's volume by the weather, nothing for a place of no kind", () => {
  const files = readdirSync("public/preview/live2d/sounds").filter((name) => name.endsWith(".mp3"));
  assert.equal(files.length, 15);
  assert.ok(files.reduce((sum, name) => sum + statSync(`public/preview/live2d/sounds/${name}`).size, 0) <= 3 * 1024 * 1024);
  for (const [kind, sounds] of Object.entries(PLACE_SOUNDS)) for (const row of [sounds.bed, ...sounds.spots]) assert.ok(files.includes(row.url.split("/").pop()), `${kind}: ${row.url}`);
  assert.ok(WEATHER_VOLUME.rain > WEATHER_VOLUME.clear, "rain louder");
  const road = soundPlan({ placeKind: "road", weather: "rain" }, false), inn = soundPlan({ placeKind: "inn", weather: "rain" }, true);
  assert.equal(road.sounds.bed.url, "/preview/live2d/sounds/road-bed.mp3");
  assert.ok(road.rain > inn.rain && inn.rainMuffled && !road.rainMuffled, "rain is heard, muffled indoors");
  assert.equal(soundPlan({ placeKind: "road", weather: null }, false).rain, 0);
  assert.equal(soundPlan({ placeKind: "other", weather: null }, false).sounds, null);
  assert.ok(existsSync("public/preview/live2d/sounds/NOTICE.md"));
});

test("the ledger: every paid call on fal, under the guard, each model's licence line quoted at its first call", () => {
  const rows = JSON.parse(readFileSync("docs/runs/engine-2d-2-ledger.json", "utf8"));
  const total = Math.round(rows.reduce((sum, row) => sum + row.usd, 0) * 1e6) / 1e6;
  assert.ok(total <= 28, `${total}`);
  assert.equal(rows.at(-1).total, total);
  const seen = new Set();
  for (const row of rows) {
    assert.ok(/^(fal-ai|openrouter|elevenlabs)\//.test(row.endpoint), row.endpoint);
    if (!seen.has(row.endpoint)) { assert.ok(row.licence && row.licencePage, `${row.endpoint}: licence quoted at its first call`); seen.add(row.endpoint); }
  }
  assert.ok(!rows.some((row) => row.status === 402));
  for (const notice of ["public/preview/live2d/greywater/NOTICE.md", "docs/runs/engine-2d-2/paint/NOTICE.md", "docs/runs/engine-2d-2/style/NOTICE.md", "docs/runs/engine-2d-2/tiles/NOTICE.md"]) assert.ok(existsSync(notice), notice);
});
