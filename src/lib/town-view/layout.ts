// ENGINE_TOWN_0 Part 1 item 1: the agent town (TOWN_0's `scripts/town-0`) laid out at town scale by ENGINE_2D_3A's
// rule (`townLayout`: known places inside at street nodes, the square first, homes further out). The town's records
// have no map: eight places by name and nothing about where they are. Where they stand is the renderer's invention,
// seeded by the world's name (one fixed layout per world: a replay draws the same town). The words each place is laid
// out by are its own name, plus one documented rule: a house named North sits at the town's upper edge, a house named
// South at its edge (the name's direction; TOWN_0 says nothing more). The square is the town's own square, the middle
// of the map. Pure: the same name gives the same layout.
import { townLayout } from "../live2d/engine/region-state.ts";
import type { PlaceKind } from "../live2d/engine/scene-state.ts";

/** TOWN_0's eight places (`scripts/town-0/rules.mjs` PLACES): id → the name the citizens read. */
export const TOWN_PLACES = {
  square: "the square",
  hall: "the hall",
  bank: "the bank",
  market: "the market",
  workshop: "the workshop",
  press: "the press",
  north_house: "North House",
  south_house: "South House",
} as const;
export type TownPlaceId = keyof typeof TOWN_PLACES;
export const TOWN_PLACE_IDS = Object.keys(TOWN_PLACES) as TownPlaceId[];
export const TOWN_HOMES: readonly TownPlaceId[] = ["north_house", "south_house"];

/** The words each place is laid out by (townLayout's TOWN_WORDS read them): its name; the houses' direction. */
export const TOWN_PLACE_WORDS: Record<Exclude<TownPlaceId, "square">, string> = {
  hall: "hall",
  bank: "bank",
  market: "market",
  workshop: "workshop",
  press: "press",
  north_house: "house edge above", // «North»: the upper edge of the map
  south_house: "house edge", // «South»: the edge (townLayout puts the far places on the outer rings)
};

/** What each place is drawn as (region-things.ts): the renderer's invention, like the themes. The square has no thing:
 * it is the town's own square in the middle. A town hall with its tower; the bank a house in a walled court; stalls for
 * the market; the workshop and the press a large house with a yard; each house a row of cottage roofs (five live in it). */
export const TOWN_PLACE_KIND: Record<Exclude<TownPlaceId, "square">, PlaceKind> = {
  hall: "temple",
  bank: "hall",
  market: "market",
  workshop: "inn",
  press: "inn",
  north_house: "village",
  south_house: "village",
};

/** Art pixels of the town map (region-state's TOWN): the square's own nodes, then three rings along each street. */
const ART = { width: 320, height: 192 };
const RINGS = [22, 32, 52, 70] as const;

export type TownSpot = { id: TownPlaceId; name: string; kind: PlaceKind | null; x: number; y: number; ring: number; angle: number };
export type TownLayoutView = { seed: string; spots: TownSpot[] };

const px = (p: { x: number; y: number }) => ({ dx: (p.x - 0.5) * ART.width, dy: (p.y - 0.5) * ART.height });
/** A spot's ring: 0 on the square (its own nodes, radius 22) or the square itself, else 1–3 along its street. */
function ringOf(p: { x: number; y: number }) {
  const { dx, dy } = px(p);
  const r = Math.hypot(dx, dy);
  if (r < 1) return 0;
  let best = 0;
  RINGS.forEach((radius, i) => { if (Math.abs(radius - r) < Math.abs(RINGS[best] - r)) best = i; });
  return r > RINGS[3] ? 3 : best;
}

export function townViewLayout(seed: string): TownLayoutView {
  const inside = (Object.keys(TOWN_PLACE_WORDS) as Exclude<TownPlaceId, "square">[]).map((id) => ({
    locationId: id, words: new Set(TOWN_PLACE_WORDS[id].split(" ")),
  }));
  const at = townLayout(inside, [], seed, false);
  const spots: TownSpot[] = [{ id: "square", name: TOWN_PLACES.square, kind: null, x: 0.5, y: 0.5, ring: 0, angle: 0 }];
  for (const row of inside) {
    const p = at.get(row.locationId)!;
    const { dx, dy } = px(p);
    spots.push({ id: row.locationId, name: TOWN_PLACES[row.locationId], kind: TOWN_PLACE_KIND[row.locationId], x: p.x, y: p.y, ring: ringOf(p), angle: Math.atan2(dy, dx) });
  }
  return { seed, spots };
}

export const spotOf = (layout: TownLayoutView, id: string) => layout.spots.find((row) => row.id === id) ?? null;

/** The walk between two places along the streets: in along one street to the square, out along the other (the streets
 * run straight from the square, region-shader); along one street when both stand on it. `blocks`: street blocks walked
 * (a ring step is one block; the square's own nodes are on the square); `px`: the length in art pixels. */
export function streetWalk(layout: TownLayoutView, from: string, to: string): { blocks: number; px: number } {
  const a = spotOf(layout, from), b = spotOf(layout, to);
  if (!a || !b) throw new Error(`no place ${!a ? from : to} in the town`);
  if (a.id === b.id) return { blocks: 0, px: 0 };
  const ra = Math.hypot(px(a).dx, px(a).dy), rb = Math.hypot(px(b).dx, px(b).dy);
  const sameStreet = a.ring > 0 && b.ring > 0 && Math.abs(Math.atan2(Math.sin(a.angle - b.angle), Math.cos(a.angle - b.angle))) < 0.05;
  if (sameStreet) return { blocks: Math.max(1, Math.abs(a.ring - b.ring)), px: Math.round(Math.abs(ra - rb)) };
  // via the square: a spot on the square (ring 0) walks only across it — one block, unless both are on the square
  const blocks = a.ring + b.ring || 1;
  return { blocks, px: Math.round(ra + rb) };
}
