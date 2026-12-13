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
import { engineRegionState, townWaterOf, type EngineRegionState, type RegionScale } from "@/lib/live2d/engine/region-state";
import { engineBattleState, engineHash, withTokenPortraits, type EngineBattleState, type EngineLanguage, type TokenPortrait } from "@/lib/live2d/engine/battle-state";
import { mapKey, sheetLayout } from "@/lib/live2d/engine/lifecycle";
import { parseEffectQueue } from "@/lib/live2d/engine/effects";
import { composeScene } from "@/lib/live2d-gl/scene-compose";
import type { PresentPerson } from "@/lib/live2d-gl/place-top-down";
import { sketchPositions } from "@/lib/live2d-gl/scene-renderer";
import { themeOf } from "@/lib/live2d-gl/themes";
import { sideColorsOf, type StyleLook } from "@/lib/visual-frame/palette";
import { pinCounts, pinnedPois, standsAtOf, type PinPass } from "@/lib/live2d/pins";
import { foeKindOf } from "@/lib/visual-frame/foe-kinds";
import { activeEncounter, battleView, hpOf } from "../live2d/battle/battle-model";
import { takesTurn } from "@/lib/live2d/battle/acting";
import type { VisibleCheck } from "@/lib/gameplay/contracts";
import { initiativeEntries, initiativeModifierOf, type InitiativeEntry } from "./initiative-cards";

/** VIEWS_1: the game screen's views — `place` the Map tab (the place from above), `scene` the Scene tab (its painting,
 * still), `map` the Town / Region tab (the settlement, or the region one tier up), `battle` a fight. */
export type SurfaceView = { kind: "battle" } | { kind: "place"; locationId: string } | { kind: "scene"; locationId: string } | { kind: "map"; scale: RegionScale; anchorId: string | null };

// ---- MERGE_PLAY_2 contract 5: the grade, the side colours, the map's painting on the states ----

/** Contract 1's EngineGrade (grade.ts, the GL worker's): the reference's mean saturation and value and the pull's
 * strength. Spelled out here so this file stands on its own; the same shape. */
export type SurfaceGrade = { saturation: number; value: number; strength: number };
/** The campaign style's numbers the builders read (use-style-look.ts reads them from `/api/place/look`). */
export type SurfaceLook = Pick<StyleLook, "palette" | "saturation" | "value"> | null;
/** `seam`: MASK_COMPOSITE_1 — a mask edit whose edge may show a seam (one small line under the map). */
export type SurfacePainting = { url: string; width: number; height: number; seam?: boolean };
export const DEFAULT_GRADE_STRENGTH = 0.6;
/** The grade from the stored reference stats: null without them (no grade); the strength from Settings (default 0.6). */
export function gradeOf(look: SurfaceLook | undefined, gradeStrength?: number): SurfaceGrade | null {
  if (!look) return null;
  const strength = typeof gradeStrength === "number" && Number.isFinite(gradeStrength) ? Math.min(1, Math.max(0, gradeStrength)) : DEFAULT_GRADE_STRENGTH;
  return { saturation: look.saturation, value: look.value, strength };
}
/** A state with fields added and its key made again (the renderer redraws on a new key). Nothing added: the same state. */
function withFields<T extends { key: string }, E extends Record<string, unknown>>(state: T, extra: E): T & Partial<E> {
  const set = Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== null && v !== undefined)) as Partial<E>;
  if (!Object.keys(set).length) return state as T & Partial<E>;
  const { key: _old, ...body } = { ...state, ...set };
  void _old;
  return { ...body, key: engineHash(JSON.stringify(body)) } as T & Partial<E>;
}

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

/** VIEWS_1 Part 3: the map the «Town» / «Region» tab opens — the settlement the party is in (the deepest town or district
 * level), else its region. (Before VIEWS_1 this was the «Map» tab's; the Map tab is now the place from above.) */
export function mapViewOf(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[] }): SurfaceView {
  const at = input.tree.publicState.current_location_id ?? null;
  const town = live2dCrumbs(input.tree, input.placements, at).filter((row) => row.level === "town" || row.level === "district").at(-1);
  return town ? { kind: "map", scale: "town", anchorId: town.anchorId } : { kind: "map", scale: "region", anchorId: regionAnchorOf(input.tree, input.placements, at) };
}

/** The region (or a town) map's state. The prep of the region holds the kinds and the routes; at town scale the
 * region's prep still does (the ways out).
 * MERGE_PLAY_2 a6: `paintingOf` — the map's painting for the key of what its sketch draws (the lifecycle's
 * `mapPaintingOf`), put on the state as `painting` (the GL worker's painting layer; absent: the (b) render); contract 5:
 * `grade` from the style's stats with `gradeStrength`. */
export type SurfaceRegionState = EngineRegionState & { painting?: SurfacePainting | null; grade?: SurfaceGrade | null };
export function regionStateOf(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[]; board: Live2dBoard; scale: RegionScale; anchorId: string | null; language: EngineLanguage;
  travel?: { fromId: string; toId: string; progress: number } | null;
  paintingOf?: (scale: RegionScale, anchorId: string | null, key: string) => SurfacePainting | null; look?: SurfaceLook; gradeStrength?: number }): SurfaceRegionState | null {
  const state = regionBaseOf(input);
  if (!state) return null;
  const painting = input.paintingOf?.(state.scale, state.anchorId, mapKey(state)) ?? null;
  return withFields(state, { painting, grade: painting ? gradeOf(input.look, input.gradeStrength) : null });
}
/** The map's state without the painting (what the sketch draws and the lifecycle keys). */
export function regionBaseOf(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[]; board: Live2dBoard; scale: RegionScale; anchorId: string | null; language: EngineLanguage;
  travel?: { fromId: string; toId: string; progress: number } | null }): EngineRegionState | null {
  const region = input.scale === "region" ? input.anchorId : regionAnchorOf(input.tree, input.placements, input.anchorId);
  const prep = regionMapOf(input.board, region)?.prep ?? input.board.regionMaps.find((row) => row.prep)?.prep ?? null;
  const state = engineRegionState({ snapshot: input.tree, placements: input.placements, prep, scale: input.scale, anchorId: input.anchorId, language: input.language, travel: input.travel ?? null });
  return state && state.scale === "town" ? withoutPlaceThings(state, placeThingsOf(input.tree, input.board, state.marks.map((row) => row.locationId))) : state;
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase().replace(/\s+/g, " ") === b.trim().toLocaleLowerCase().replace(/\s+/g, " ");
/** VIEWS_1 Part 1 item 2: a place's own things never stand on the town tier. A stop of the town is the thing of another
 * place when that place's scene names it — a thing of its sheet (an object or a feature, not a way out) by the stop's name,
 * or a hotspot of it that is no way out and leads to the stop. Returns stop → the place it belongs to (the stop the
 * party stands at when it is inside the thing). Pure. */
export function placeThingsOf(tree: CampaignSnapshot, board: Pick<Live2dBoard, "scenes" | "pois">, stops: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  const names = new Map(tree.locations.map((row) => [row.id, row.name]));
  for (const stop of stops) {
    const name = names.get(stop);
    if (!name) continue;
    for (const scene of board.scenes) {
      if (scene.locationId === stop || out.has(stop)) continue;
      const named = scene.sheet.features.some((row) => (row.kind === "object" || row.kind === "feature") && sameName(row.label, name));
      const led = board.pois.some((row) => row.locationId === scene.locationId && row.kind !== "exit" && row.kind !== "person" && row.targetLocationId === stop);
      if (named || led) out.set(stop, scene.locationId);
    }
  }
  // a thing of a thing belongs to the outer place
  for (const [stop, owner] of out) { let at = owner; for (let i = 0; i < 8 && out.has(at); i++) at = out.get(at)!; out.set(stop, at); }
  return out;
}
/** The town map without the place things (`placeThingsOf`): their marks and routes gone; the party inside one stands at
 * the place it belongs to. The same state when there is nothing to take out. */
export function withoutPlaceThings(state: EngineRegionState, things: ReadonlyMap<string, string>): EngineRegionState {
  if (!things.size || !state.marks.some((row) => things.has(row.locationId))) return state;
  const partyIn = state.marks.find((row) => row.party && things.has(row.locationId));
  const ownerOf = (id: string | null) => (id && things.has(id) ? things.get(id)! : id);
  const marks = state.marks.filter((row) => !things.has(row.locationId)).map((row) => (partyIn && row.locationId === things.get(partyIn.locationId) ? { ...row, party: true } : row));
  const routes = state.routes.filter((row) => !things.has(row.from) && !things.has(row.to));
  const party = { ...state.party, at: ownerOf(state.party.at) };
  const { key: _old, ...body } = { ...state, marks, routes, party };
  void _old;
  return { ...body, key: engineHash(JSON.stringify(body)) };
}

/** VIEWS_1 Part 1: who is present at the place, from the records — the hero, the companions present, the others the
 * turn names as present — each with their portrait when one is drawn. */
export function presentPeopleOf(input: { snapshot: CampaignSnapshot; heroId: string | null; companionIds: readonly string[]; presentIds: readonly string[] | null;
  portraitOf?: (entityId: string) => string | null;
  /** FIX_FROM_FLAGS_1 Part 2 (flag 1b): the person's cut-out figure, when one is drawn (their own token, or their kind's). */
  cutoutOf?: (entity: { id: string; name: string; kind: string }) => string | null }): PresentPerson[] {
  const { snapshot } = input;
  const ids = [...new Set([...(input.heroId ? [input.heroId] : []), ...input.companionIds, ...(input.presentIds ?? [])])];
  return ids.flatMap((id) => {
    const entity = snapshot.entities.find((row) => row.id === id && row.campaign_id === snapshot.campaign.id);
    if (!entity) return [];
    const party = entity.kind === "player" || entity.kind === "companion";
    return [{ entityId: entity.id, name: entity.name, side: party ? "party" as const : "other" as const, hero: entity.id === input.heroId, portrait: input.portraitOf?.(entity.id) ?? null,
      cutout: input.cutoutOf?.(entity) ?? null }];
  });
}
/** a6: whether a map may be painted yet — it has places, and its region's prep (the kinds and routes the sketch draws)
 * exists, so the painting is not redone the moment the prep arrives. */
export function mapReady(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[]; board: Live2dBoard; state: EngineRegionState }): boolean {
  const region = input.state.scale === "region" ? input.state.anchorId : regionAnchorOf(input.tree, input.placements, input.state.anchorId);
  const prep = regionMapOf(input.board, region)?.prep ?? input.board.regionMaps.find((row) => row.prep)?.prep ?? null;
  // TOWN_SEED_1: a seeded settlement's map is painted from its plan — no prep needed
  if (input.state.plan) return input.state.marks.some((row) => !row.way);
  return !!prep && input.state.marks.some((row) => !row.way);
}
/** a6: the map's sketch as the painter receives it — the party, the walk and the hover state taken out — and what the
 * server needs with it (each mark's spot, kind and way-out flag; the town's water for the legend). */
export function mapSketchOf(state: EngineRegionState) {
  const sketch: EngineRegionState = { ...state, party: { at: null, route: null }, marks: state.marks.map((row) => ({ ...row, party: false })), routes: state.routes.map((row) => ({ ...row, party: false })) };
  return {
    sketch, key: mapKey(state),
    marks: state.marks.map((row) => ({ locationId: row.locationId, x: row.x, y: row.y, kind: row.placeKind, way: row.way, ...(row.thing ? { thing: row.thing } : {}) })),
    water: state.scale === "town" ? townWaterOf(state.terrain) : state.terrain.includes("river") ? "river" as const : null,
  };
}
/** a6: the settlement a place lies in (the deepest town or district of its crumbs, the place itself when it is one). */
export function townOf(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[] }, placeId: string | null): string | null {
  if (!placeId) return null;
  return live2dCrumbs(input.tree, input.placements, placeId).filter((row) => row.level === "town" || row.level === "district").at(-1)?.anchorId ?? null;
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
  /** MAPS_2 Part 1: the pins pass over the painting on screen (null: no painting, or not passed yet) and what it did. */
  pins: { pass: PinPass; moved: number; kept: number; approx: number } | null;
};
/** A painting as the views receive it: where it is served, its size, and its pins pass when it has one. */
export type SurfacePicture = { url: string; width: number; height: number; pins?: PinPass | null };

/** A place's scene state, when its sheet exists. Contract 5: the painted state carries `grade` (the style's stats,
 * `gradeStrength`); the sketch never does. */
export function sceneStateOf(input: { snapshot: CampaignSnapshot; board: Live2dBoard; locationId: string; presentIds: readonly string[] | null; language: EngineLanguage;
  picture: (pictureId: string) => SurfacePicture | null; look?: SurfaceLook; gradeStrength?: number }): SurfaceScene | null {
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
  const served = scene.pictureId ? input.picture(scene.pictureId) : null;
  const picture = served ? { url: served.url, width: served.width, height: served.height } : null;
  // MAPS_2 Part 1: over the painting, each thing where the pins pass found it (the sketch's point, «approx.», where it did
  // not); the sketch — and the top-down drawn from it — keeps the plan's points
  const pass = served?.pins && served.pins.pictureId === scene.pictureId ? served.pins : null;
  const pinned = pass ? pinnedPois(pois, pass, standsAtOf(candidates)) : null;
  const sketch = engineSceneState({ ...base, pois, picture: null });
  const painted = picture ? engineSceneState({ ...base, pois: pinned?.pois ?? pois, picture }) : sketch;
  if (!painted || !sketch) return null;
  const state = picture ? withFields(painted, { grade: gradeOf(input.look, input.gradeStrength) }) : painted;
  return { state, sketch, positions, recorded, revision: scene.revision, pins: pass && pinned ? { pass, ...pinCounts(pinned.outcome) } : null };
}

const battleTheme = (theme: EngineBattleState["theme"]): EngineBattleState["theme"] => ({ ground: theme.ground, cover: theme.cover, difficult: theme.difficult, wall: theme.wall, elevation: theme.elevation });
/** The fight's state: the same battle view the battle screen reads.
 * Contract 5: `sideColors` from the campaign's palette (owner decision 3: palette.ts sideColorsOf — absent without a
 * palette: today's verdigris and rust), `grade` from the style's stats, and token portraits (owner decision 1) where the
 * campaign has a token picture for the fighter's record (`tokens`, by entity id — same-origin URLs); the procedural
 * figure otherwise. */
export type SurfaceBattleState = EngineBattleState & { sideColors?: { party: string; foe: string } | null; grade?: SurfaceGrade | null };
export function battleStateOf(input: { play: PlaySnapshot | null; snapshot: CampaignSnapshot; board: Pick<Live2dBoard, "regionMaps">; language: EngineLanguage;
  look?: SurfaceLook; gradeStrength?: number; tokens?: Readonly<Record<string, TokenPortrait>> | null }): SurfaceBattleState | null {
  const encounter = activeEncounter(input.play);
  if (!encounter || !input.play) return null;
  const view = battleView(input.play, input.snapshot, encounter);
  const entityOf = new Map(view.fighters.map((row) => [row.participantId, row.entityId]));
  const state = withTokenPortraits(battleBaseOf(input, encounter, view), (token) => { const entityId = entityOf.get(token.id); return entityId ? input.tokens?.[entityId] ?? null : null; });
  return withFields(state, { sideColors: sideColorsOf(input.look?.palette), grade: gradeOf(input.look, input.gradeStrength) });
}
function battleBaseOf(input: { play: PlaySnapshot | null; snapshot: CampaignSnapshot; board: Pick<Live2dBoard, "regionMaps">; language: EngineLanguage },
  encounter: NonNullable<ReturnType<typeof activeEncounter>>, view: ReturnType<typeof battleView>): EngineBattleState {
  return engineBattleState({
    title: encounter.public_summary, round: encounter.round, field: view.field, fighters: view.fighters,
    heroId: view.hero?.participantId ?? null, activeId: view.active?.participantId ?? null,
    hp: (fighter) => hpOf(fighter, input.snapshot), language: input.language,
    // the place's own materials (its kind's theme), the honest grey one when the records give no kind
    theme: battleTheme(themeOf(placeKindOf(placeRoleOf(input.board, input.snapshot.publicState.current_location_id ?? "")) ?? "other")),
    roleOf: (fighter) => input.snapshot.entities.find((row) => row.id === fighter.entityId)?.character_sheet?.role ?? null,
    // MERGE_PLAY_2B: the effects the server kept with the encounter at each fight turn's commit (EFFECTS_1's queue)
    effects: parseEffectQueue((encounter.public_field as { effects?: unknown } | undefined)?.effects),
  });
}

/** MAPS_2 Part 2: the open fight's token pictures by record — the hero's and the companions' portraits (cut to a disc),
 * a foe's own portrait when one is drawn, else the token of their kind (the stat block's name on record, else the
 * public name without its count; foe-kinds.ts); `missingKinds` — the foes' kinds with no token yet (the screen asks for
 * them once). The URLs are the board's own (same origin). */
export function fightTokensOf(input: { play: PlaySnapshot | null; snapshot: CampaignSnapshot; portraitOf: (entityId: string) => { id: string; url: string } | null;
  kindTokenOf: (kind: string) => { id: string; url: string } | null }): { tokens: Record<string, TokenPortrait>; missingKinds: string[]; byKind: Record<string, string> } {
  const encounter = activeEncounter(input.play);
  const tokens: Record<string, TokenPortrait> = {}, byKind: Record<string, string> = {};
  const missing = new Set<string>();
  if (!encounter || !input.play) return { tokens, missingKinds: [], byKind };
  for (const fighter of battleView(input.play, input.snapshot, encounter).fighters) {
    if (!fighter.entityId) continue;
    const own = input.portraitOf(fighter.entityId);
    if (own) { tokens[fighter.entityId] = { url: own.url, key: own.id, shape: "disc" }; continue; }
    if (fighter.combatant.side === "party") continue;
    const kind = foeKindOf({ kind: fighter.combatant.kind ?? null, name: fighter.name });
    if (!kind) continue;
    const token = input.kindTokenOf(kind);
    if (token) { tokens[fighter.entityId] = { url: token.url, key: token.id, shape: "disc" }; byKind[fighter.entityId] = kind; }
    else missing.add(kind);
  }
  return { tokens, missingKinds: [...missing], byKind };
}

/** MERGE_PLAY_2B Part 2 item 4: the open fight's initiative card, from the record — each fighter's total as the combat
 * tool recorded it, the die and modifier from the turn's recorded initiative rolls when there are any, else the sheet's
 * Dexterity; the portraits the battle state already carries. Empty when no fight is open. */
export function initiativeOfFight(input: { play: PlaySnapshot | null | undefined; snapshot: CampaignSnapshot; battle: EngineBattleState | null; checks?: readonly VisibleCheck[] }): InitiativeEntry[] {
  const encounter = input.play ? activeEncounter(input.play) : null;
  if (!input.play || !encounter) return [];
  const view = battleView(input.play, input.snapshot, encounter);
  const portraits = new Map((input.battle?.tokens ?? []).filter((row) => row.entityId && row.portrait).map((row) => [row.entityId!, row.portrait!.url]));
  const sheets = new Map(input.snapshot.entities.map((row) => [row.id, row.character_sheet as Record<string, unknown> | null]));
  return initiativeEntries({
    // MERGE_ROUND_4 item 6: the card in the ribbon lists the fighters who take a turn (a downed foe and a bystander are out).
    fighters: view.fighters.filter((row) => takesTurn(row, hpOf(row, input.snapshot)?.current ?? null)).map((row) => ({ participantId: row.participantId, entityId: row.entityId, name: row.name, side: row.combatant.side, initiative: row.combatant.initiative, turnOrder: row.turnOrder })),
    heroId: view.hero?.entityId ?? null, portraitOf: (id) => portraits.get(id) ?? null, modifierOf: (id) => initiativeModifierOf(sheets.get(id)), checks: input.checks,
  });
}
