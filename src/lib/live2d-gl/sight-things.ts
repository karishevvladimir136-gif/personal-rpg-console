// MAPS_2 Part 3 (SCENE_THINGS): the things in sight on the place's map from above. The latest committed turn's
// finish_turn `inSight` (a boat, a cart, an animal, a stranger, an object, a light — each with a bearing from the hero)
// becomes a transient marker on the grid, for as long as the turns keep listing it: a new turn's list replaces the last,
// so a thing leaves when the narration says it left (the DM no longer lists it) or the beat ends without it.
// Each bearing is read from the hero's cell: a compass point (north up, the far side of the place) and feet, 5 ft a cell;
// a thing farther than the grid reaches stands on the edge cell in its direction and carries its distance («200 ft»).
// A boat floats: on the place's own water when it has water near the bearing (a ford's stream), else on a patch of water
// the marker brings. Pure: the place from above and the list in, the place with its things out.
import { COMPASS_STEP, inSightOf, type Compass, type SightKind, type ThingInSight } from "../gameplay/things-in-sight.ts";
import { engineHash } from "../live2d/engine/battle-state.ts";
import type { PlaceTopDown } from "./place-top-down.ts";

export type PlaceThing = {
  key: string; name: string; kind: SightKind; x: number; y: number; moving: boolean;
  /** The bearing reached past the grid: the marker stands on the edge cell, with the direction and the distance. */
  beyond: { direction: Compass; feet: number } | null;
  /** A boat on water: the place's own water cells (`place`), or a patch the marker draws (`own`); null on the ground. */
  water: "place" | "own" | null;
  /** MERGE_ROUND_2 decision 3: a sound — heard, not seen: the way it comes from, seen from the hero (its arc points there). */
  heard: Compass | null;
  /** Public bearer of this light at the end of this turn, if any. */
  carriedBy?: string;
};
export type PlaceWithThings = PlaceTopDown & { things: PlaceThing[] };

/** How near (in cells) the place's own water must be to the bearing for a boat to float on it rather than on its own patch. */
export const WATER_SNAP_CELLS = 3;
const FEET_PER_CELL = 5;

/** The place from above with the turn's things in sight on it (an empty or unreadable list: the place, `things: []`). */
export function withThingsInSight(place: PlaceTopDown, list: unknown): PlaceWithThings {
  const things = inSightOf(list);
  if (!things.length) return { ...place, things: [] };
  const { cols, rows } = place.state.grid;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows;
  const hero = place.tokens.find((row) => row.hero) ?? place.tokens.find((row) => row.side === "party") ?? null;
  const from = hero ? { x: hero.x, y: hero.y } : { x: Math.floor(cols / 2), y: Math.max(0, rows - 2) };
  const taken = new Set(place.tokens.map((row) => `${row.x},${row.y}`));
  // the place's water: difficult ground drawn in water (a ford's stream; a harbour's or a road's difficult cells)
  const water = place.state.theme.difficult === "water"
    ? place.state.features.filter((row) => row.kind === "difficult").flatMap((row) => row.cells.map(([x, y]) => ({ x, y }))) : [];
  const free = (x: number, y: number) => inside(x, y) && !taken.has(`${x},${y}`);
  /** The nearest free cell to a cell (rings outward; along the same edge first for a thing beyond it). */
  const nearestFree = (x0: number, y0: number, ok: (x: number, y: number) => boolean = free) => {
    for (let r = 0; r <= Math.max(cols, rows); r++) {
      const ring: { x: number; y: number }[] = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && ok(x0 + dx, y0 + dy)) ring.push({ x: x0 + dx, y: y0 + dy });
      if (ring.length) return ring.sort((a, b) => Math.hypot(a.x - x0, a.y - y0) - Math.hypot(b.x - x0, b.y - y0) || a.y - b.y || a.x - b.x)[0];
    }
    return null;
  };
  const out: PlaceThing[] = [];
  const drawn = new Set(place.tokens.map((row) => row.entityId).filter(Boolean));
  things.forEach((thing: ThingInSight, index) => {
    // A person on record already standing on the place (a present person's disc) is not drawn twice.
    if (thing.entityId && drawn.has(thing.entityId)) return;
    let cell: { x: number; y: number };
    let beyond: PlaceThing["beyond"] = null;
    if ("cell" in thing.bearing) cell = { x: Math.min(cols - 1, thing.bearing.cell[0]), y: Math.min(rows - 1, thing.bearing.cell[1]) };
    // PLAY_4_FIXES_2 item 5: a person on record in the scene with no bearing stands beside the party.
    else if ("near" in thing.bearing) cell = { ...from };
    else {
      const [dx, dy] = COMPASS_STEP[thing.bearing.direction];
      const steps = Math.round(thing.bearing.feet / FEET_PER_CELL);
      cell = { ...from };
      for (let i = 1; i <= steps; i++) {
        const next = { x: from.x + dx * i, y: from.y + dy * i };
        if (!inside(next.x, next.y)) { beyond = { direction: thing.bearing.direction, feet: thing.bearing.feet }; break; }
        cell = next;
      }
    }
    let on: PlaceThing["water"] = null;
    if (thing.kind === "boat") {
      const near = water.filter((row) => free(row.x, row.y)).sort((a, b) => Math.hypot(a.x - cell.x, a.y - cell.y) - Math.hypot(b.x - cell.x, b.y - cell.y))[0];
      if (near && Math.hypot(near.x - cell.x, near.y - cell.y) <= WATER_SNAP_CELLS) { cell = near; on = "place"; }
      else on = "own";
    }
    // never on a person or on another thing: the nearest free cell (a thing beyond the edge stays on an edge cell)
    const onEdge = (x: number, y: number) => free(x, y) && (!beyond || x === 0 || y === 0 || x === cols - 1 || y === rows - 1);
    const spot = free(cell.x, cell.y) && onEdge(cell.x, cell.y) ? cell : nearestFree(cell.x, cell.y, onEdge) ?? nearestFree(cell.x, cell.y);
    if (!spot) return;
    taken.add(`${spot.x},${spot.y}`);
    const heard = thing.kind !== "sound" ? null : "direction" in thing.bearing ? thing.bearing.direction : compassToward(from, spot);
    out.push({ key: `sight-${index}-${engineHash(thing.name)}`, name: thing.name, kind: thing.kind, x: spot.x, y: spot.y, moving: !!thing.moving, beyond, water: on, heard,
      ...(thing.carriedBy ? { carriedBy: thing.carriedBy } : {}) });
  });
  return { ...place, things: out, key: engineHash(JSON.stringify([place.key, out])) };
}

/** The compass point from one cell toward another (north up); the same cell: north. */
export function compassToward(from: { x: number; y: number }, to: { x: number; y: number }): Compass {
  if (from.x === to.x && from.y === to.y) return "n";
  const turn = (Math.round(Math.atan2(to.x - from.x, from.y - to.y) / (Math.PI / 4)) + 8) % 8;
  return (["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const)[turn];
}
/** The turn of a sound's arc (degrees, clockwise from east, as the screen draws) toward a compass point. */
export const COMPASS_DEGREES: Record<Compass, number> = { e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315 };

/** An arrow for a thing beyond the edge, pointing where it lies. */
export const COMPASS_ARROW: Record<Compass, string> = { n: "↑", ne: "↗", e: "→", se: "↘", s: "↓", sw: "↙", w: "←", nw: "↖" };
