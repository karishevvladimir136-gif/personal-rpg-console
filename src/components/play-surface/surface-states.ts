// TWO_HANDS_1 Part 1: what the surface shows, read from the campaign's records — never from state of its own. Which
// screen (where the party is, whether a fight is on), and each screen's engine state through the same builders the
// previews use (engineSceneState, engineRegionState, engineBattleState). A scene whose hotspots are not on record yet
// (a sheet just written, no sketch posted) is laid out by the sketch itself: the sheet's first layout, snapped by the
// composer — the same points the client then posts as the hotspots' records (lifecycle.ts).
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { PlaySnapshot } from "@/lib/gameplay/contracts";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import { regionMapOf, sceneOf, type Live2dBoard, type Poi } from "@/lib/live2d/contracts";
import { live2dCrumbs, regionAnchorOf } from "@/lib/live2d/hierarchy";
import { poiCandidates, scenePois } from "@/lib/live2d/scene";
import { engineSceneState, placeKindOf, placeRoleOf, type EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { engineRegionState, type EngineRegionState, type RegionScale } from "@/lib/live2d/engine/region-state";
import { engineBattleState, type EngineBattleState, type EngineLanguage } from "@/lib/live2d/engine/battle-state";
import { sheetLayout } from "@/lib/live2d/engine/lifecycle";
import { composeScene } from "@/lib/live2d-gl/scene-compose";
import { sketchPositions } from "@/lib/live2d-gl/scene-renderer";
import { themeOf } from "@/lib/live2d-gl/themes";
import { activeEncounter, battleView, hpOf } from "../live2d/battle/battle-model";

export type SurfaceView = { kind: "battle" } | { kind: "scene"; locationId: string } | { kind: "map"; scale: RegionScale; anchorId: string | null };

/** The screen the records point at: a fight → the battle; a settlement the party stands in (the hierarchy's town or
 * district level: it has known places inside) → its town map; any other place → its scene; nowhere, or a region-level
 * place → the region map. */
export function defaultView(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[]; fighting: boolean }): SurfaceView {
  if (input.fighting) return { kind: "battle" };
  const at = input.tree.publicState.current_location_id ?? null;
  const crumbs = live2dCrumbs(input.tree, input.placements, at);
  if (!at || !crumbs.some((row) => row.anchorId === at && row.level !== "world")) return { kind: "map", scale: "region", anchorId: regionAnchorOf(input.tree, input.placements, at) };
  if (crumbs.some((row) => (row.level === "town" || row.level === "district") && row.anchorId === at)) return { kind: "map", scale: "town", anchorId: at };
  if (crumbs.some((row) => row.level === "region" && row.anchorId === at)) return { kind: "map", scale: "region", anchorId: at };
  return { kind: "scene", locationId: at };
}

/** The map the «Map» tab opens: the settlement the party is in (the deepest town or district level), else its region. */
export function mapViewOf(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[] }): SurfaceView {
  const at = input.tree.publicState.current_location_id ?? null;
  const town = live2dCrumbs(input.tree, input.placements, at).filter((row) => row.level === "town" || row.level === "district").at(-1);
  return town ? { kind: "map", scale: "town", anchorId: town.anchorId } : { kind: "map", scale: "region", anchorId: regionAnchorOf(input.tree, input.placements, at) };
}

/** The region (or a town) map's state. The prep of the region holds the kinds and the routes; at town scale the
 * region's prep still does (the ways out). */
export function regionStateOf(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[]; board: Live2dBoard; scale: RegionScale; anchorId: string | null; language: EngineLanguage;
  travel?: { fromId: string; toId: string; progress: number } | null }): EngineRegionState | null {
  const region = input.scale === "region" ? input.anchorId : regionAnchorOf(input.tree, input.placements, input.anchorId);
  const prep = regionMapOf(input.board, region)?.prep ?? input.board.regionMaps.find((row) => row.prep)?.prep ?? null;
  return engineRegionState({ snapshot: input.tree, placements: input.placements, prep, scale: input.scale, anchorId: input.anchorId, language: input.language, travel: input.travel ?? null });
}

export type SurfaceScene = {
  /** What the screen draws: the sketch (no picture yet) or the painting with the (a) layer. */
  state: EngineSceneState;
  /** The same place drawn as the sketch (no picture), for the lifecycle's sketch post. */
  sketch: EngineSceneState;
  /** Where the sketch puts every hotspot (fractions); posted as the hotspots' records. */
  positions: Record<string, { x: number; y: number }>;
  /** The hotspots are records already (posted, or placed by the owner or the locator). */
  recorded: boolean;
  revision: number;
};

/** A place's scene state, when its sheet exists. */
export function sceneStateOf(input: { snapshot: CampaignSnapshot; board: Live2dBoard; locationId: string; presentIds: readonly string[] | null; language: EngineLanguage;
  picture: (pictureId: string) => { url: string; width: number; height: number } | null }): SurfaceScene | null {
  const { snapshot, board, locationId, presentIds, language } = input;
  const scene = sceneOf(board, locationId);
  if (!scene) return null;
  const role = placeRoleOf(board, locationId);
  const sheet = scene.sheet;
  const own = board.pois.filter((row) => row.locationId === locationId);
  const recorded = scenePois(own, snapshot, locationId, { presentIds }).length > 0;
  const candidates = poiCandidates(sheet, snapshot, locationId, presentIds);
  const toPoi = (at: Record<string, { x: number; y: number }>) => candidates.filter((row) => at[row.key]).map((row): Poi => ({
    id: `sketch-${row.key}`, locationId, key: row.key, kind: row.kind, label: row.label, note: row.note, entityId: row.entityId, targetLocationId: row.targetLocationId,
    x: at[row.key].x, y: at[row.key].y, confidence: 1, approximate: false, source: "sheet", hidden: false, revision: 0, updatedAt: "",
  }));
  let pois: readonly Poi[] = own, positions: Record<string, { x: number; y: number }>;
  const base = { snapshot, locationId, sheet, role, presentIds, language };
  if (recorded) {
    positions = Object.fromEntries(own.filter((row) => row.x !== null && row.y !== null).map((row) => [row.key, { x: row.x!, y: row.y! }]));
  } else {
    // The sheet's first layout, then the composer's own snapped points (the sketch is drawn from these).
    const seed = sheetLayout(sheet, candidates.filter((row) => row.kind === "person").map((row) => ({ key: row.key, at: row.at })));
    const draft = engineSceneState({ ...base, pois: toPoi(seed), picture: null });
    const snapped = draft ? sketchPositions(composeScene(draft, themeOf(draft.placeKind))) : {};
    positions = Object.fromEntries(Object.keys(seed).map((key) => [key, snapped[key] ?? seed[key]]));
    pois = toPoi(positions);
  }
  const picture = scene.pictureId ? input.picture(scene.pictureId) : null;
  const sketch = engineSceneState({ ...base, pois, picture: null });
  const state = picture ? engineSceneState({ ...base, pois, picture }) : sketch;
  if (!state || !sketch) return null;
  return { state, sketch, positions, recorded, revision: scene.revision };
}

const battleTheme = (theme: EngineBattleState["theme"]): EngineBattleState["theme"] => ({ ground: theme.ground, cover: theme.cover, difficult: theme.difficult, wall: theme.wall, elevation: theme.elevation });
/** The fight's state: the same battle view the battle screen reads. */
export function battleStateOf(input: { play: PlaySnapshot | null; snapshot: CampaignSnapshot; board: Pick<Live2dBoard, "regionMaps">; language: EngineLanguage }): EngineBattleState | null {
  const encounter = activeEncounter(input.play);
  if (!encounter || !input.play) return null;
  const view = battleView(input.play, input.snapshot, encounter);
  return engineBattleState({
    title: encounter.public_summary, round: encounter.round, field: view.field, fighters: view.fighters,
    heroId: view.hero?.participantId ?? null, activeId: view.active?.participantId ?? null,
    hp: (fighter) => hpOf(fighter, input.snapshot), language: input.language,
    // the place's own materials (its kind's theme), the honest grey one when the records give no kind
    theme: battleTheme(themeOf(placeKindOf(placeRoleOf(input.board, input.snapshot.publicState.current_location_id ?? "")) ?? "other")),
    roleOf: (fighter) => input.snapshot.entities.find((row) => row.id === fighter.entityId)?.character_sheet?.role ?? null,
  });
}
