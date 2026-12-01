// ENGINE_2D_1: the scene-state JSON of the five Greywater places × two times of
// day × two weathers — built on the server from the synthetic records
// (src/lib/ui/preview/greywater-fixture.ts) through the same builder the app uses.
import { engineSceneState, placeRoleOf, type EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import { GREYWATER, GREYWATER_IDS, GREYWATER_PLACES, greywaterPois, greywaterRegionMap, greywaterSheet, greywaterSnapshot, type GreywaterPlace } from "@/lib/ui/preview/greywater-fixture";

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
