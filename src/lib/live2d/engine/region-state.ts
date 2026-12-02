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
export type Terrain = "moor" | "hills" | "river" | "forest" | "road" | "coast";
export const TERRAINS: Terrain[] = ["moor", "hills", "river", "forest", "road", "coast"];
/** The documented map from the prep's `where`/`look` words to the renderer's terrain vocabulary (whole words). `road`
 * only says how a route is drawn (a road, not a track): it never adds a road of its own. */
export const TERRAIN_WORDS: Record<Terrain, readonly string[]> = {
  moor: ["moor", "moors", "moorland", "heath", "heather", "пустошь", "пустоши", "пустошью", "вереск", "вересковая", "вересковой", "вересковую"],
  hills: ["hill", "hills", "hillside", "fell", "fells", "ridge", "slope", "холм", "холмы", "холмов", "склон", "склоне", "гряда"],
  river: ["river", "beck", "brook", "stream", "ford", "quay", "bank", "река", "реки", "реке", "ручей", "ручья", "ручью", "брод", "броду", "пристань", "пристани", "берегу"],
  forest: ["forest", "wood", "woods", "trees", "copse", "лес", "леса", "лесу", "роща", "бор"],
  road: ["road", "track", "path", "trail", "дорога", "дороги", "дорогу", "тракт", "тропа", "путь"],
  // ENGINE_2D_3C: the sea's edge. Drawn at town scale only (the sea along the bottom of a coast town's map, in place of a
  // river); the region map does not draw it yet.
  coast: ["sea", "seaside", "bay", "coast", "coastal", "cove", "shore", "beach", "shingle", "море", "моря", "морю", "морем", "залив", "залива", "заливе", "бухта", "бухте", "бухты", "побережье", "взморье"],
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

/** The seed of a map's invented land (the anchor's id) as a number 0..1 (FNV-1a). */
export function landSeed(text: string) { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
/** At town scale the river, when the town's words name one, runs across the lower part of the town at about this height. */
export const townRiverY = (seed: string) => 0.8 + (landSeed(seed) - 0.5) * 0.08;
/** ENGINE_2D_3C: at town scale a coast town's sea lies below about this height (its shore runs across the map). */
export const townCoastY = (seed: string) => 0.86 + (landSeed(seed) - 0.5) * 0.04;
/** The water a town's own words give it at town scale: the sea (it takes the river's place), a river, or none. */
export type TownWater = "river" | "coast" | null;
export const townWaterOf = (terrain: readonly Terrain[]): TownWater => (terrain.includes("coast") ? "coast" : terrain.includes("river") ? "river" : null);

// ENGINE_2D_3A Part 2 item 3: the town layout. The known places of a settlement sit inside its built-up area, at the nodes
// of its streets: the square first, then along the main streets by distance from the square, as the prep's where (and
// role) words suggest; houses fill between them (the shader); the ways out leave from the rim. No known place sits at
// the rim unless its record says gate, bridge, quay or mill. Lengths in the town map's art pixels (320 × 192); the
// built-up area is a disc of about 90 px round the square (region-shader).
// ENGINE_2D_3C: the rim list grew — a place whose role (its head noun) or where words name a thing of the water's edge
// (`water`: lighthouse, harbour, quay, dock, pier, beach, shore, ferry, mill …) sits at the rim on the water's side (the
// town's river bank or its shore), never at the square; gate and bridge as before. The square keeps hall, market, temple
// and inn: their role's other words («harbour tavern») do not send them to the rim — only their where words can.
export const TOWN_WORDS = {
  rim: ["gate", "gates", "bridge", "quay", "mill", "ворота", "мост", "пристань", "мельница"],
  water: ["lighthouse", "harbour", "harbor", "quay", "quays", "wharf", "jetty", "dock", "docks", "pier", "piers", "beach", "shore", "shingle", "slipway", "ferry", "mill",
    "маяк", "гавань", "гавани", "пристань", "пристани", "причал", "причале", "пляж", "пляже", "берег", "паром", "переправа", "мельница"],
  centre: ["square", "market", "marketplace", "centre", "center", "middle", "plaza", "площадь", "площади", "рынок", "рынка", "рынке", "центр", "центре"],
  far: ["edge", "outskirts", "above", "outside", "behind", "beyond", "uphill", "top", "края", "краю", "окраине", "окраина", "над", "за", "вне"],
  up: ["above", "uphill", "top", "над", "наверху"],
  river: ["river", "riverside", "bank", "water", "waterside", "beck", "brook", "stream", "quay", "река", "реки", "реке", "берегу", "ручей"],
} as const;
/** Art pixels: the square's own nodes, the rings along each street, the rim; `clear`: the least distance between two places'
 * centres (a map thing is up to 24 px wide). */
const TOWN = { width: 320, height: 192, square: 22, rings: [32, 52, 70], rim: 76, clear: 26 };
/** `words`: the role and where words together; ENGINE_2D_3C — `where`: the where words alone, `head`: the role's head noun
 * (when absent, `words` stands for both, as in ENGINE_2D_3A). */
type TownPlace = { locationId: string; words: Set<string>; where?: Set<string>; head?: string | null };
type TownWay = { locationId: string; name: string; x: number; y: number };
const wordSet = (...texts: (string | null | undefined)[]) => new Set(texts.join(" ").toLocaleLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
const has = (set: Set<string>, list: readonly string[]) => list.some((word) => set.has(word));
const toFraction = (angle: number, radius: number) => ({
  x: Number(((TOWN.width / 2 + Math.cos(angle) * radius) / TOWN.width).toFixed(3)),
  y: Number(((TOWN.height / 2 + Math.sin(angle) * radius) / TOWN.height).toFixed(3)),
});
const angleOf = (point: { x: number; y: number }) => Math.atan2((point.y - 0.5) * TOWN.height, (point.x - 0.5) * TOWN.width);

/** Where each known place of a town sits (fractions of the town map), by the rules above. Pure: the same records give
 * the same layout. `river`: the town's words name a river (it runs at `townRiverY`). */
export function townLayout(places: readonly TownPlace[], ways: readonly TownWay[], seed: string, waterOf: boolean | TownWater): Map<string, { x: number; y: number }> {
  const water: TownWater = waterOf === true ? "river" : waterOf || null;
  const river = water === "river";
  // the main streets: towards each way out, then filled to at least four by halving the widest gap
  const streets = ways.map(angleOf);
  if (!streets.length) streets.push(landSeed(seed) * Math.PI * 2);
  while (streets.length < 4) {
    const sorted = [...streets].sort((a, b) => a - b);
    let best = 0, gap = -1;
    sorted.forEach((angle, i) => { const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + Math.PI * 2; if (next - angle > gap) { gap = next - angle; best = angle + (next - angle) / 2; } });
    streets.push(best);
  }
  const riverPx = townRiverY(seed) * TOWN.height;
  // the water's edge in art pixels: the river's middle or the shore line
  const waterPx = water === "coast" ? townCoastY(seed) * TOWN.height : riverPx;
  const wet = (point: { x: number; y: number }) => !!water && point.y * TOWN.height > waterPx - 14;
  type Node = { x: number; y: number; street: number; ring: number; taken: boolean };
  const nodes: Node[] = [];
  const sorted = [...streets].sort((a, b) => a - b);
  sorted.forEach((angle, i) => { // the square's own nodes, between two streets
    const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + Math.PI * 2;
    nodes.push({ ...toFraction((angle + next) / 2, TOWN.square), street: -1, ring: 0, taken: false });
  });
  streets.forEach((angle, street) => TOWN.rings.forEach((radius, ring) => nodes.push({ ...toFraction(angle, radius), street, ring: ring + 1, taken: false })));
  const usable = nodes.filter((node) => !wet(node));
  const load = (street: number) => usable.filter((node) => node.taken && node.street === street).length;
  const take = (node: Node | undefined) => { if (node) node.taken = true; return node ? { x: node.x, y: node.y } : null; };
  const byStreetLoad = (a: Node, b: Node) => load(a.street) - load(b.street) || a.ring - b.ring || a.street - b.street;
  const out = new Map<string, { x: number; y: number }>();
  const square = (place: TownPlace) => { const kind = placeKindOf(place.head ?? null); return kind === "hall" || kind === "market" || kind === "temple" || kind === "inn"; };
  /** A thing of the water's edge: its role's head noun names one (unless it is one of the square's own kinds), or its where words do. */
  const watery = (place: TownPlace) => place.where
    ? has(place.where, TOWN_WORDS.water) || (!!place.head && (TOWN_WORDS.water as readonly string[]).includes(place.head) && !square(place))
    : has(place.words, TOWN_WORDS.water);
  const classOf = (place: TownPlace) => has(place.words, TOWN_WORDS.rim) || watery(place) ? 4 : has(place.words, TOWN_WORDS.centre) ? 0 : has(place.words, TOWN_WORDS.far) ? 3 : river && has(place.words, TOWN_WORDS.river) ? 2 : 1;
  const order = places.map((place, index) => ({ place, index, kind: classOf(place) })).sort((a, b) => a.kind - b.kind || a.index - b.index);
  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((a.x - b.x) * TOWN.width, (a.y - b.y) * TOWN.height);
  // clear of every place laid out so far and of the ways out at the edge
  const isClear = (point: { x: number; y: number }) => [...out.values(), ...ways].every((other) => distance(other, point) >= TOWN.clear);
  /** The first node of the list (in its order) that is free and clear of every place laid out so far. */
  const pick = (list: Node[]) => take(list.find((node) => !node.taken && isClear(node)));
  for (const { place, kind } of order) {
    const free = () => usable.filter((node) => !node.taken);
    let spot: { x: number; y: number } | null = null;
    if (kind === 0) spot = pick([...free().filter((node) => node.ring === 0), ...free().filter((node) => node.ring === 1).sort(byStreetLoad)]);
    else if (kind === 1) {
      // a street the words point along: a way out whose name shares a word with them («by the track to the mine»)
      const toward = ways.findIndex((way) => [...wordSet(way.name)].some((word) => word.length >= 4 && place.words.has(word)));
      const along = toward >= 0 ? free().filter((node) => node.street === toward && node.ring >= 1).sort((a, b) => a.ring - b.ring) : [];
      spot = pick([...along, ...free().filter((node) => node.ring >= 1 && node.ring <= 2).sort(byStreetLoad), ...free().sort(byStreetLoad)]);
    } else if (kind === 2) spot = pick(free().filter((node) => node.ring >= 1).sort((a, b) => b.y - a.y || a.ring - b.ring));
    else if (kind === 3) {
      const outer = free().filter((node) => node.ring >= 2);
      spot = pick([...(has(place.words, TOWN_WORDS.up) ? outer.sort((a, b) => a.y - b.y) : outer.sort((a, b) => b.ring - a.ring || byStreetLoad(a, b))), ...free().sort(byStreetLoad)]);
    } else {
      // the rim: a bridge on the river where the most downward street meets it, a quay or a mill beside the river, a gate at
      // the end of a street
      const down = streets.map((angle, street) => ({ angle, street })).sort((a, b) => Math.sin(b.angle) - Math.sin(a.angle))[0];
      if (river && has(place.words, ["bridge", "мост"]) && Math.sin(down.angle) > 0.2) {
        const radius = (riverPx - TOWN.height / 2) / Math.sin(down.angle);
        spot = toFraction(down.angle, radius);
      } else if (water && watery(place)) {
        // ENGINE_2D_3C: the water's side — the shore cells, a row just above the river or the sea, nearest the middle first
        const y = (waterPx - 16) / TOWN.height;
        const shore = [0, -30, 30, -60, 60, -90, 90, -120, 120].map((dx) => ({ x: (TOWN.width / 2 + dx) / TOWN.width, y }));
        spot = shore.find(isClear) ?? shore[0];
      } else {
        const street = streets.map((_, index) => index).sort((a, b) => load(a) - load(b))[0];
        spot = toFraction(streets[street], TOWN.rim);
      }
    }
    // never on top of another place: round the square at the same distance until clear
    let point = spot ?? toFraction(out.size * 1.1, TOWN.rings[1]);
    for (let tries = 0; tries < 20 && !isClear(point); tries++)
      point = toFraction(angleOf(point) + 0.3, Math.hypot((point.x - 0.5) * TOWN.width, (point.y - 0.5) * TOWN.height));
    out.set(place.locationId, point);
  }
  return out;
}

/** The point where a ray from the middle of the town towards (dx, dy) leaves the town's square sheet (with a margin). */
/** ENGINE_2D_3A: the margin 0.07 → 0.09, so a way out's thing and its sketch tick stay inside the picture. */
export function edgePoint(dx: number, dy: number, margin = 0.09): { x: number; y: number } {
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
    // ENGINE_2D_3A: the places nobody placed (no spot in the atlas) are laid out inside the town; a placed one keeps its spot.
    const placed = (id: string) => input.placements.some((row) => row.location_id === id && row.x !== null && row.y !== null);
    const inside = marks.filter((mark) => !mark.way && !placed(mark.locationId));
    const layout = townLayout(inside.map((mark) => {
      const row = prepOf(mark.locationId);
      const role = [...wordSet(row?.role)];
      return { locationId: mark.locationId, words: wordSet(row?.role, row?.where), where: wordSet(row?.where), head: role.length ? role[role.length - 1] : null };
    }), marks.filter((mark) => mark.way).map((mark) => ({ locationId: mark.locationId, name: mark.name, x: mark.x, y: mark.y })), anchor.id, townWaterOf(wordsOf(anchor.id)));
    marks = marks.map((mark) => { const at = layout.get(mark.locationId); return at ? { ...mark, x: at.x, y: at.y } : mark; });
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
