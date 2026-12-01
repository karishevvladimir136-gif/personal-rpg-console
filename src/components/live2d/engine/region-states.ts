// ENGINE_2D_1 Part 3 (+ Amendment 1): the region-state JSON of the Greywater region
// (four marks, two routes) and of its two settlements at town scale — built on the
// server from the synthetic records through the same builder the app would use.
import { engineRegionState, type EngineRegionState } from "@/lib/live2d/engine/region-state";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import { GREYWATER_IDS as I, greywaterPlacements, greywaterPrep, greywaterSnapshot } from "@/lib/ui/preview/greywater-fixture";

export type RegionStateRow = { id: string; label: string; state: EngineRegionState };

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
