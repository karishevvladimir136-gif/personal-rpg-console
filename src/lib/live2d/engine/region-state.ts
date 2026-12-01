// ENGINE_2D_1 Part 3 (+ Amendment 1): the region map — and a settlement's own map
// at town scale — as one JSON our renderer draws. Marks and routes are records: the
// places the hierarchy lays out (LIVE2D_1's live2dView over the atlas placements),
// their kind (the prep's role, PLACE_KIND_WORDS), what the party knows of them, the
// DM prep's routes with their way and days, where the party is. The land between,
// the streets and squares of a town, are the renderer's invention: seeded by the
// anchor's id, shaped by the prep's where/look words mapped to a small vocabulary
// (TERRAIN_WORDS), unlabelled and unclickable; it draws no road, place or point the
// records do not hold. A click on a mark writes the existing place intent.
import type { CampaignSnapshot, Location } from "../../persistence/contracts.ts";
import type { MapPlacement } from "../../map/placement-contracts.ts";
import type { RegionPrep } from "../contracts.ts";
import { live2dView, parentChain } from "../hierarchy.ts";
import { placeIntent } from "../intents.ts";
import { engineHash, type EngineLanguage } from "./battle-state.ts";
import { placeKindOf, type PlaceKind } from "./scene-state.ts";

export type RegionScale = "region" | "town";
export type Knowledge = "known" | "visited" | "rumoured";
export type Terrain = "moor" | "hills" | "river" | "forest" | "road";
export const TERRAINS: Terrain[] = ["moor", "hills", "river", "forest", "road"];
/** The documented map from the prep's `where`/`look` words to the renderer's terrain vocabulary (whole words). `road`
 * only says how a route is drawn (a road, not a track): it never adds a road of its own. */
export const TERRAIN_WORDS: Record<Terrain, readonly string[]> = {
  moor: ["moor", "moors", "moorland", "heath", "heather", "пустошь", "пустоши", "пустошью", "вереск", "вересковая", "вересковой", "вересковую"],
  hills: ["hill", "hills", "hillside", "fell", "fells", "ridge", "slope", "холм", "холмы", "холмов", "склон", "склоне", "гряда"],
  river: ["river", "beck", "brook", "stream", "ford", "quay", "bank", "река", "реки", "реке", "ручей", "ручья", "ручью", "брод", "броду", "пристань", "пристани", "берегу"],
  forest: ["forest", "wood", "woods", "trees", "copse", "лес", "леса", "лесу", "роща", "бор"],
  road: ["road", "track", "path", "trail", "дорога", "дороги", "дорогу", "тракт", "тропа", "путь"],
};
export function terrainOf(...texts: (string | null | undefined)[]): Terrain[] {
  const words = new Set(texts.join(" ").toLocaleLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
  return TERRAINS.filter((terrain) => TERRAIN_WORDS[terrain].some((word) => words.has(word)));
}

/** A place on the map. `way`: at town scale, a way out of the settlement — the place a route leads to, at the edge of
 * the town in its direction. `opens`: the place has known places inside it (a settlement) — its own map opens from
 * the mark. `party`: the party is here (or inside it). */
export type EngineRegionMark = {
  locationId: string; name: string; placeKind: PlaceKind | null; knowledge: Knowledge;
  x: number; y: number; approximate: boolean; way: boolean; opens: boolean; party: boolean; terrain: Terrain[]; intent: string;
};
/** A route of the prep between two marks (at town scale: from the settlement's square to a way out). */
export type EngineRegionRoute = { from: string; to: string; way: string; days: number | null; road: boolean; party: boolean };
export type EngineRegionState = {
  kind: "region";
  version: 1;
  key: string;
  language: EngineLanguage;
  title: string;
  scale: RegionScale;
  /** The region place, or the settlement, this map shows; null for a flat known region. */
  anchorId: string | null;
  /** Seeds the invented land: the anchor's id. */
  seed: string;
  /** Back up the hierarchy: the region, then (town scale) the settlement. */
  crumbs: { scale: RegionScale; anchorId: string | null; name: string }[];
  /** The land's words: at region scale every mark's, at town scale the settlement's own. */
  terrain: Terrain[];
  marks: EngineRegionMark[];
  routes: EngineRegionRoute[];
  /** Where the party is: at a mark (`at`; at town scale the settlement itself means its square), or on a route. */
  party: { at: string | null; route: { from: string; to: string; progress: number } | null };
};

const knowledgeOf = (status: Location["status"]): Knowledge => (status === "rumored" ? "rumoured" : status);

/** The point where a ray from the middle of the town towards (dx, dy) leaves the town's square sheet (with a margin). */
export function edgePoint(dx: number, dy: number, margin = 0.07): { x: number; y: number } {
  const length = Math.hypot(dx, dy) || 1, ux = dx / length, uy = dy / length;
  const reach = 0.5 - margin;
  const t = Math.min(ux ? reach / Math.abs(ux) : Infinity, uy ? reach / Math.abs(uy) : Infinity);
  return { x: Number((0.5 + ux * t).toFixed(3)), y: Number((0.5 + uy * t).toFixed(3)) };
}

export function engineRegionState(input: {
  snapshot: CampaignSnapshot; placements: readonly MapPlacement[]; prep: RegionPrep | null; scale: RegionScale; anchorId: string | null;
  language: EngineLanguage; travel?: { fromId: string; toId: string; progress: number } | null;
}): EngineRegionState | null {
  const { snapshot, prep, language } = input;
  const currentId = snapshot.publicState.current_location_id ?? null;
  const locations = new Map(snapshot.locations.filter((row) => row.campaign_id === snapshot.campaign.id).map((row) => [row.id, row]));
  const prepOf = (id: string) => prep?.places.find((row) => row.locationId === id) ?? null;
  const kindOf = (id: string) => placeKindOf(prepOf(id)?.role ?? null);
  const wordsOf = (id: string) => { const row = prepOf(id); return terrainOf(row?.where, row?.look); };
  const partyWithin = (id: string) => !!currentId && (currentId === id || parentChain(snapshot, currentId).some((row) => row.id === id));
  const travel = input.travel ?? null;
  const routeOf = (row: RegionPrep["routes"][number]): EngineRegionRoute => ({
    from: row.from, to: row.to, way: row.way, days: row.days, road: terrainOf(row.way).includes("road"),
    party: !!travel && ((travel.fromId === row.from && travel.toId === row.to) || (travel.fromId === row.to && travel.toId === row.from)),
  });

  let marks: EngineRegionMark[], routes: EngineRegionRoute[], crumbs: EngineRegionState["crumbs"], terrain: Terrain[], title: string;
  let partyAt: string | null = null;
  if (input.scale === "region") {
    const view = live2dView(snapshot, input.placements, "region", input.anchorId, currentId);
    marks = view.pins.map((pin) => ({
      locationId: pin.locationId, name: pin.name, placeKind: kindOf(pin.locationId), knowledge: knowledgeOf(pin.status), x: pin.x, y: pin.y,
      approximate: !!pin.approximate, way: false, opens: pin.hasChildren, party: !travel && partyWithin(pin.locationId), terrain: wordsOf(pin.locationId), intent: placeIntent(pin.name, language),
    }));
    const ids = new Set(marks.map((row) => row.locationId));
    routes = (prep?.routes ?? []).filter((row) => ids.has(row.from) && ids.has(row.to)).map(routeOf);
    partyAt = marks.find((row) => row.party)?.locationId ?? null;
    title = view.anchorName || (language === "ru" ? "Известный край" : "The known region");
    crumbs = [{ scale: "region", anchorId: input.anchorId, name: title }];
    terrain = [...new Set(marks.flatMap((row) => row.terrain))];
  } else {
    const anchor = input.anchorId ? locations.get(input.anchorId) : undefined;
    if (!anchor || !input.anchorId) return null;
    const view = live2dView(snapshot, input.placements, "town", input.anchorId, currentId);
    const region = view.crumbs.find((row) => row.level === "region") ?? null;
    marks = view.pins.map((pin) => ({
      locationId: pin.locationId, name: pin.name, placeKind: kindOf(pin.locationId), knowledge: knowledgeOf(pin.status), x: pin.x, y: pin.y,
      approximate: !!pin.approximate, way: false, opens: pin.hasChildren, party: !travel && partyWithin(pin.locationId), terrain: [], intent: placeIntent(pin.name, language),
    }));
    // The ways out: each route of the prep that leaves this settlement, at the town's edge towards the place it leads to
    // (the direction between the two places' spots on the region map).
    const regionPins = live2dView(snapshot, input.placements, "region", region?.anchorId ?? null, currentId).pins;
    const spot = (id: string) => regionPins.find((row) => row.locationId === id) ?? null;
    const here = spot(anchor.id);
    routes = [];
    for (const row of prep?.routes ?? []) {
      const other = row.from === anchor.id ? row.to : row.to === anchor.id ? row.from : null;
      const place = other ? locations.get(other) : undefined;
      const there = other ? spot(other) : null;
      if (!other || !place || place.status === "rumored" || marks.some((mark) => mark.locationId === other)) continue;
      const at = here && there ? edgePoint(there.x - here.x, there.y - here.y) : edgePoint(1, 0);
      marks.push({ locationId: place.id, name: place.name, placeKind: kindOf(place.id), knowledge: knowledgeOf(place.status), x: at.x, y: at.y,
        approximate: false, way: true, opens: false, party: false, terrain: wordsOf(place.id), intent: placeIntent(place.name, language) });
      routes.push({ ...routeOf(row), from: anchor.id, to: other });
    }
    partyAt = marks.find((row) => row.party)?.locationId ?? (!travel && currentId === anchor.id ? anchor.id : null);
    title = anchor.name;
    crumbs = [{ scale: "region", anchorId: region?.anchorId ?? null, name: region?.name || (language === "ru" ? "Известный край" : "The known region") }, { scale: "town", anchorId: anchor.id, name: anchor.name }];
    terrain = wordsOf(anchor.id);
  }
  const body = {
    kind: "region" as const, version: 1 as const, language, title, scale: input.scale, anchorId: input.anchorId, seed: input.anchorId ?? snapshot.campaign.id,
    crumbs, terrain, marks, routes,
    party: { at: partyAt, route: travel ? { from: travel.fromId, to: travel.toId, progress: Math.max(0, Math.min(1, travel.progress)) } : null },
  };
  return { ...body, key: engineHash(JSON.stringify(body)) };
}
