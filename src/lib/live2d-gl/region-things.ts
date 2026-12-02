// ENGINE_2D_3A Part 2: what a place is drawn as on a map — a thing, not a glyph. Per
// place kind: the shader's code for it (region-shader.ts draws it, flat in the sketch,
// as an icon on the live map), the words the painter and the ruler read for it, and
// the half-size of its box in art pixels (the sketch's magenta corner tick sits two
// pixels outside that box, at its top-left; the read-back finds the thing's centre
// from the tick). The renderer's invention, like the themes: the records say what a
// place is (placeKind); this says how such a place looks from above.
import type { PlaceKind } from "../live2d/engine/scene-state.ts";
import type { EngineRegionMark } from "../live2d/engine/region-state.ts";

export type MapThing = { code: number; words: string; box: [number, number] };

export const MAP_THINGS: Record<PlaceKind, MapThing> = {
  mine: { code: 0, words: "a mine: a timber headframe with its wheel beside a grey spoil heap", box: [9, 9] },
  village: { code: 1, words: "a village: a small cluster of four cottage roofs", box: [9, 6] },
  road: { code: 2, words: "a waypoint on a road: a wooden signpost with two arms", box: [8, 8] },
  inn: { code: 3, words: "an inn: one large house under a big roof with a fenced yard beside it", box: [11, 6] },
  hall: { code: 4, words: "a hall: a house inside a walled court with a gate in its front wall", box: [11, 8] },
  other: { code: 5, words: "a plain cairn of grey stones", box: [6, 7] },
  town: { code: 6, words: "a town: a large cluster of nine roofs", box: [12, 7] },
  temple: { code: 7, words: "a temple: a hall-like building with a tall pointed tower", box: [10, 9] },
  bridge: { code: 8, words: "a bridge: a stone bridge crossing a stretch of river", box: [10, 7] },
  ford: { code: 9, words: "a ford: a shallow stretch of river with stepping stones across and a marker post on each bank", box: [10, 6] },
  market: { code: 10, words: "a market: three stalls under striped awnings on a paved patch", box: [11, 6] },
  gate: { code: 11, words: "a gate: a gatehouse of two stone towers with an arch between, wall stubs on each side", box: [12, 8] },
  tower: { code: 12, words: "a tower: one tall round stone tower with a pointed roof", box: [5, 12] },
  ruin: { code: 13, words: "a ruin: broken stone walls with uneven tops and fallen stones", box: [10, 7] },
  cave: { code: 14, words: "a cave: a dark cave mouth in a grey rock mound", box: [11, 7] },
  forest: { code: 15, words: "a wood: a clump of five dark green trees", box: [10, 8] },
  camp: { code: 16, words: "a camp: two canvas tents and a small campfire", box: [10, 7] },
  farm: { code: 17, words: "a farm: a thatched farmhouse and a red barn above striped fields", box: [11, 7] },
  harbour: { code: 18, words: "a harbour: a stone quay with a wooden pier and a moored boat on the water", box: [12, 7] },
  cemetery: { code: 19, words: "a cemetery: rows of gravestones inside a low fence", box: [11, 7] },
  dungeon: { code: 20, words: "a dungeon entrance: a dark stairway going down into the ground inside a stone frame", box: [7, 7] },
};

/** MERGE_PLAY_2 a1: a building of some trade (an office, a house, a shop, a counting house…) — a house with a sign, whatever
 * kind its role's other words name (EngineRegionMark.thing). */
export const BUILDING_THING: MapThing = { code: 21, words: "a house with a sign: a timber-framed house with a painted sign board hanging over its door", box: [10, 7] };
/** MERGE_PLAY_2 a1: the way out towards a place is a signpost, never the destination's thing. */
export const SIGNPOST_THING: MapThing = MAP_THINGS.road;

export const mapThingOf = (kind: PlaceKind | null): MapThing => MAP_THINGS[kind ?? "other"];
/** MERGE_PLAY_2 a1: the thing a map draws for a mark — a way out's signpost, a trade building's house with a sign, else its
 * kind's thing. The renderer, the sketch, its read-back and the painter's words all take it from here. */
export const markThing = (mark: Pick<EngineRegionMark, "placeKind" | "way" | "thing">): MapThing =>
  mark.way ? SIGNPOST_THING : mark.thing === "building" ? BUILDING_THING : mapThingOf(mark.placeKind);
/** The words of a mark's thing (the painter's prompt and the ruler's question). */
export const markThingWords = (mark: Pick<EngineRegionMark, "placeKind" | "way" | "thing">) => markThing(mark).words;
/** The words of a mark's thing (the painter's prompt and the ruler's question). */
export const mapThingWords = (kind: PlaceKind | string | null) => (MAP_THINGS[(kind ?? "other") as PlaceKind] ?? MAP_THINGS.other).words;
/** GLSL: the box half-sizes by code, for the tick (one vec2 per code, in code order). */
export function thingBoxesGlsl(): string {
  const rows = [...Object.values(MAP_THINGS), BUILDING_THING].sort((a, b) => a.code - b.code);
  return `const vec2 THING_BOX[${rows.length}] = vec2[${rows.length}](${rows.map((row) => `vec2(${row.box[0]}.0, ${row.box[1]}.0)`).join(", ")});`;
}
export const MAP_THING_COUNT = Object.keys(MAP_THINGS).length + 1;
/** The read-back: from a tick's corner pixel (art pixels) to the thing's centre pixel (`kind`: a place kind, or the mark —
 * MERGE_PLAY_2 a1: a way's signpost, a trade building). */
export const tickToCentre = (corner: { x: number; y: number }, kind: PlaceKind | null | Pick<EngineRegionMark, "placeKind" | "way" | "thing">) => {
  const [hx, hy] = (kind && typeof kind === "object" ? markThing(kind) : mapThingOf(kind)).box;
  return { x: corner.x + hx + 2, y: corner.y + hy + 2 };
};
