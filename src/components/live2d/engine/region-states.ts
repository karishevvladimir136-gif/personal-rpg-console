// ENGINE_2D_1 Part 3 (+ Amendment 1): the region-state JSON of the Greywater region
// (four marks, two routes) and of its two settlements at town scale — built on the
// server from the synthetic records through the same builder the app would use.
import { engineRegionState, withRegionPainting, type EngineRegionState, type RegionPainting } from "@/lib/live2d/engine/region-state";
import { withGrade, type EngineGrade } from "@/lib/live2d/engine/grade";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import { GREYWATER_IDS as I, greywaterPlacements, greywaterPrep, greywaterSnapshot } from "@/lib/ui/preview/greywater-fixture";
import { COAST_IDS as C, coastPlacements, coastPrep, coastSnapshot } from "@/lib/ui/preview/coast-fixture";

export type RegionStateRow = { id: string; label: string; state: EngineRegionState };

/** MERGE_PLAY_2 a6: ENGINE_2D_3A's paintings of the Greywater maps (copied to public/preview/live2d/greywater/maps), drawn over
 * the (b) render in the preview with `?painting=1`. */
export const GREYWATER_MAP_PAINTINGS: Record<string, RegionPainting> = {
  region: { url: "/preview/live2d/greywater/maps/region.jpg", width: 1376, height: 768 },
  "town-reach": { url: "/preview/live2d/greywater/maps/town-reach.jpg", width: 1376, height: 768 },
  "town-greywater": { url: "/preview/live2d/greywater/maps/town-greywater.jpg", width: 1376, height: 768 },
};
/** MERGE_PLAY_2: the rows with their paintings (where the preview has one) and the grade attached. */
export function withMapLook(rows: RegionStateRow[], options: { paintings?: Record<string, RegionPainting> | null; grade?: EngineGrade | null }): RegionStateRow[] {
  return rows.map((row) => {
    let state = row.state;
    const painting = options.paintings?.[row.id];
    if (painting) state = withRegionPainting(state, painting);
    if (options.grade) state = withGrade(state, options.grade);
    return state === row.state ? row : { ...row, state };
  });
}

export function regionGlStates(language: EngineLanguage): RegionStateRow[] {
  const snapshot = greywaterSnapshot(language), placements = greywaterPlacements(), prep = greywaterPrep(language);
  const ru = language === "ru";
  const build = (scale: "region" | "town", anchorId: string, travel: { fromId: string; toId: string; progress: number } | null = null) =>
    engineRegionState({ snapshot, placements, prep, scale, anchorId, language, travel })!;
  return [
    { id: "region", label: ru ? "Край · отряд в Грейуотере" : "Region · party at Greywater", state: build("region", I.anchor) },
    { id: "region-road", label: ru ? "Край · отряд в пути" : "Region · party on the road", state: build("region", I.anchor, { fromId: I.reach, toId: I.village, progress: 0.45 }) },
    { id: "town-reach", label: ru ? "Город · Веллс-Рич" : "Town · Vell's Reach", state: build("town", I.reach) },
    { id: "town-greywater", label: ru ? "Деревня · Грейуотер" : "Town · Greywater", state: build("town", I.village) },
  ];
}

/** ENGINE_2D_3A Part 3: the fresh coast campaign's region and its two settlements at town scale. */
export function coastRegionStates(language: EngineLanguage): RegionStateRow[] {
  const snapshot = coastSnapshot(language), placements = coastPlacements(), prep = coastPrep(language);
  const build = (scale: "region" | "town", anchorId: string) => engineRegionState({ snapshot, placements, prep, scale, anchorId, language, travel: null })!;
  return [
    { id: "coast-region", label: "Region · the Saltreach", state: build("region", C.anchor) },
    { id: "coast-town-gullhaven", label: "Town · Gullhaven", state: build("town", C.gullhaven) },
    { id: "coast-town-hollow", label: "Town · Brine Hollow", state: build("town", C.hollow) },
  ];
}
