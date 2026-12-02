// ENGINE_2D_1: the scene-state JSON of the five Greywater places × two times of
// day × two weathers — built on the server from the synthetic records
// (src/lib/ui/preview/greywater-fixture.ts) through the same builder the app uses.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { engineSceneState, placeRoleOf, rulerPlacedPois, type EngineSceneState, type PlacedBy } from "@/lib/live2d/engine/scene-state";
import { engineHash, type EngineLanguage } from "@/lib/live2d/engine/battle-state";
import type { FeatureShape, FeatureState } from "@/lib/live2d/contracts";
import { composeScene } from "@/lib/live2d-gl/scene-compose";
import { sketchPositions } from "@/lib/live2d-gl/scene-renderer";
import { themeOf } from "@/lib/live2d-gl/themes";
import { GREYWATER, GREYWATER_IDS, GREYWATER_PLACES, greywaterPois, greywaterRegionMap, greywaterSheet, greywaterSnapshot, type GreywaterPlace } from "@/lib/ui/preview/greywater-fixture";
import { COAST, COAST_IDS, COAST_PLACES, coastPois, coastRegionMap, coastSheet, coastSnapshot } from "@/lib/ui/preview/coast-fixture";

export type SceneStateRow = { id: string; label: string; state: EngineSceneState };
const TIMES = [["day", "день"], ["night", "ночь"]] as const;
const WEATHERS = ["clear", "rain"] as const;
const PLACE_WORD: Record<GreywaterPlace, [string, string]> = { mine: ["Шахта", "Mine"], village: ["Деревня", "Village"], road: ["Дорога", "Road"], inn: ["Трактир", "Inn"], hall: ["Зал", "Hall"] };

export function sceneGlStates(language: EngineLanguage): SceneStateRow[] {
  const snapshot = greywaterSnapshot(language);
  const board = { regionMaps: [greywaterRegionMap(language)] };
  const ru = language === "ru";
  return GREYWATER_PLACES.flatMap((place) => TIMES.flatMap(([time, timeRu]) => WEATHERS.map((weather) => {
    const state = engineSceneState({
      snapshot, locationId: GREYWATER_IDS[place], sheet: greywaterSheet(place, language, ru ? timeRu : time, weather), pois: greywaterPois(place, language),
      role: placeRoleOf(board, GREYWATER_IDS[place]), picture: { url: GREYWATER[place].picture, width: 1344, height: 768 }, language,
    })!;
    const label = `${PLACE_WORD[place][ru ? 0 : 1]} · ${ru ? timeRu : time} · ${ru ? (weather === "rain" ? "дождь" : "ясно") : weather}`;
    return { id: `${place}-${time}-${weather}`, label, state };
  })));
}

/** ENGINE_2D_2 Part 1: every shape word drawn once, in three layouts (a mine yard, an inn's room, the open moor) — a gallery
 * for the owner and the checks (`?set=shapes`). Synthetic: no records behind it; the words are the shapes' own. */
export function shapeGalleryStates(language: EngineLanguage): SceneStateRow[] {
  type Row = [FeatureShape, number, number, FeatureState | null, "object" | "feature"];
  const sets: { id: string; kind: EngineSceneState["placeKind"]; rows: Row[] }[] = [
    { id: "shapes-yard", kind: "mine", rows: [["tower", 0.12, 0.3, null, "feature"], ["wheel", 0.3, 0.42, null, "feature"], ["arch", 0.45, 0.42, "closed", "object"], ["door", 0.6, 0.42, "open", "object"],
      ["gate", 0.8, 0.42, "open", "feature"], ["stairs", 0.15, 0.85, null, "feature"], ["pit", 0.4, 0.75, null, "object"], ["fire", 0.62, 0.8, "lit", "object"], ["tree", 0.85, 0.85, null, "feature"]] },
    { id: "shapes-inside", kind: "inn", rows: [["hearth", 0.2, 0.3, "lit", "feature"], ["wheel", 0.5, 0.15, "lit", "object"], ["stairs", 0.85, 0.3, null, "feature"], ["table", 0.35, 0.6, "lit", "object"],
      ["counter", 0.6, 0.55, null, "feature"], ["barrel", 0.12, 0.85, null, "feature"], ["crate", 0.32, 0.88, "closed", "object"], ["altar", 0.55, 0.88, "lit", "object"], ["bed", 0.8, 0.85, null, "object"]] },
    { id: "shapes-open", kind: "road", rows: [["ford", 0.45, 0.42, null, "feature"], ["post", 0.65, 0.48, null, "feature"], ["bridge", 0.88, 0.4, "broken", "object"], ["post", 0.1, 0.6, null, "object"],
      ["well", 0.3, 0.7, null, "feature"], ["wall", 0.55, 0.75, null, "feature"], ["cart", 0.8, 0.72, null, "object"], ["rack", 0.15, 0.9, null, "object"], ["stone", 0.4, 0.92, null, "feature"], ["post", 0.7, 0.92, "lit", "object"]] },
  ];
  return sets.map((set) => {
    const features = set.rows.map(([shape, x, y, featureState, kind], i) => ({ key: `${shape}-${i}`, label: shape, kind, mustShow: false, state: featureState, shape, x, y, placedBy: null }));
    const body: Omit<EngineSceneState, "key"> = {
      kind: "scene", version: 1, language, title: set.id, placeKind: set.kind, timeOfDay: "day", weather: null, light: "", summary: "", crowded: false, picture: null,
      features, people: [], exits: [],
      hotspots: features.map((row) => ({ key: row.key, kind: "feature" as const, label: row.label, note: "", x: row.x, y: row.y, approximate: false, intent: `I examine ${row.label}.` })),
    };
    return { id: set.id, label: set.id, state: { ...body, key: engineHash(JSON.stringify(body)) } };
  });
}

/** ENGINE_2D_2 Part 3 item 8: the five places over the paintings made from their sketches (`model`: the painter), with
 * the hotspots where the sketch put their things — known by construction (the composition of scene (b)), so no locator
 * call; the (a) layer (light, weather, hotspots, people's marks) on top. `only`: one time-and-weather id to keep. */
export function paintedSceneStates(language: EngineLanguage, model: "nano" | "flux", only: string | null = null): SceneStateRow[] {
  const snapshot = greywaterSnapshot(language);
  const board = { regionMaps: [greywaterRegionMap(language)] };
  const ru = language === "ru";
  const size = model === "nano" ? { width: 1344, height: 750 } : { width: 1280, height: 720 };
  return GREYWATER_PLACES.flatMap((place) => TIMES.flatMap(([time, timeRu]) => WEATHERS.map((weather) => {
    const id = `${place}-${time}-${weather}`;
    if (only && !id.endsWith(only)) return null;
    const sheet = greywaterSheet(place, language, ru ? timeRu : time, weather);
    const base = { snapshot, locationId: GREYWATER_IDS[place], sheet, role: placeRoleOf(board, GREYWATER_IDS[place]), language };
    const sketch = engineSceneState({ ...base, pois: greywaterPois(place, language), picture: null })!;
    const at = sketchPositions(composeScene(sketch, themeOf(sketch.placeKind)));
    const pois = greywaterPois(place, language).map((row) => (at[row.key] ? { ...row, x: at[row.key].x, y: at[row.key].y } : row));
    const state = engineSceneState({ ...base, pois, picture: { url: `/preview/live2d/greywater/painted/${place}-${model}.jpg`, ...size } })!;
    const label = `${PLACE_WORD[place][ru ? 0 : 1]} · ${ru ? timeRu : time} · ${ru ? (weather === "rain" ? "дождь" : "ясно") : weather}`;
    return { id, label, state };
  })).filter((row): row is SceneStateRow => row !== null));
}

/** ENGINE_2D_3A Part 3: the fresh coast campaign's six places, each at its own sheet's time of day and weather, no picture
 * (scene (b), the sketch's source). Synthetic records (src/lib/ui/preview/coast-fixture.ts) through the app's builder. */
export function coastSceneStates(language: EngineLanguage, painted = false): SceneStateRow[] {
  const snapshot = coastSnapshot(language);
  const board = { regionMaps: [coastRegionMap(language)] };
  return COAST_PLACES.map((place) => {
    const base = { snapshot, locationId: COAST_IDS[place], sheet: coastSheet(place, language), role: placeRoleOf(board, COAST_IDS[place]), language };
    const sketch = engineSceneState({ ...base, pois: coastPois(place, language), picture: null })!;
    if (!painted) return { id: `coast-${place}`, label: `${sketch.title} · ${COAST[place].role}`, state: sketch };
    // `?set=coast` on the scene preview: (a) over the place's painting, its hotspots where the sketch put the things
    const at = sketchPositions(composeScene(sketch, themeOf(sketch.placeKind)));
    const pois = coastPois(place, language).map((row) => (at[row.key] ? { ...row, x: at[row.key].x, y: at[row.key].y } : row));
    const state = engineSceneState({ ...base, pois, picture: { url: `/preview/live2d/coast/painted/${place}.jpg`, width: 1376, height: 768 } })!;
    return { id: `coast-${place}`, label: `${state.title} · ${COAST[place].role}`, state };
  });
}

/** ENGINE_2D_3C Part 1: the five places over every candidate painting — ENGINE_2D_1's old painting (its records' hotspots),
 * Way A (free painting: hotspots where the search ruler found each thing), Way B and C (painted over the sketch: where the
 * coordinate ruler measured each thing) — with the (a) layer on top; a thing no ruler found keeps the sheet's point and the
 * (b) layer draws it on the painting. The placements are the session's ruler results
 * (public/preview/live2d/greywater/3c/placements.json, written by scripts/engine/engine-2d-3c.mjs). `?set=3c&tw=day-clear`. */
export const THREE_C_CANDIDATES = ["old", "A-nano", "A-gpt", "A-gpt2", "B-nano", "B-gpt", "C"] as const;
type Placement = { url: string; width: number; height: number; things: Record<string, { placedBy: PlacedBy; x: number; y: number }> };
export function threeCSceneStates(language: EngineLanguage, tw = "day-clear"): SceneStateRow[] {
  const file = path.join(process.cwd(), "public/preview/live2d/greywater/3c/placements.json");
  const placements: Record<string, Record<string, Placement>> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const snapshot = greywaterSnapshot(language);
  const board = { regionMaps: [greywaterRegionMap(language)] };
  const ru = language === "ru";
  const [time, weather] = tw === "night-rain" ? ["night", "rain"] as const : ["day", "clear"] as const;
  return GREYWATER_PLACES.flatMap((place) => THREE_C_CANDIDATES.flatMap((candidate) => {
    const sheet = greywaterSheet(place, language, ru ? (time === "day" ? "день" : "ночь") : time, weather);
    const base = { snapshot, locationId: GREYWATER_IDS[place], sheet, role: placeRoleOf(board, GREYWATER_IDS[place]), language };
    const label = `${PLACE_WORD[place][ru ? 0 : 1]} · ${candidate}`;
    if (candidate === "old") {
      const state = engineSceneState({ ...base, pois: greywaterPois(place, language), picture: { url: GREYWATER[place].picture, width: 1344, height: 768 } })!;
      return [{ id: `${place}-${candidate}`, label, state }];
    }
    const placed = placements[place]?.[candidate];
    if (!placed) return [];
    const sketch = engineSceneState({ ...base, pois: greywaterPois(place, language), picture: null })!;
    const sheetPoints = sketchPositions(composeScene(sketch, themeOf(sketch.placeKind)));
    const found = Object.fromEntries(Object.entries(placed.things).map(([key, row]) => [key, row.placedBy === "ruler" ? { x: row.x, y: row.y } : null]));
    const standsAt = Object.fromEntries(GREYWATER[place].people.map((row) => [`person-${row.who}`, row.at]));
    const { pois, placedBy } = rulerPlacedPois(greywaterPois(place, language), sheetPoints, found, standsAt);
    const state = engineSceneState({ ...base, pois, placedBy, picture: { url: placed.url, width: placed.width, height: placed.height } })!;
    return [{ id: `${place}-${candidate}`, label, state }];
  }));
}
