// ENGINE_2D_3A Part 2: what a place is drawn as on a map — a thing, not a glyph. Per
// place kind: the shader's code for it (region-shader.ts draws it, flat in the sketch,
// as an icon on the live map), the words the painter and the ruler read for it, and
// the half-size of its box in art pixels (the sketch's magenta corner tick sits two
// pixels outside that box, at its top-left; the read-back finds the thing's centre
// from the tick). The renderer's invention, like the themes: the records say what a
// place is (placeKind); this says how such a place looks from above.
import type { PlaceKind } from "../live2d/engine/scene-state.ts";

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
};

export const mapThingOf = (kind: PlaceKind | null): MapThing => MAP_THINGS[kind ?? "other"];
/** The words of a mark's thing (the painter's prompt and the ruler's question). */
export const mapThingWords = (kind: PlaceKind | string | null) => (MAP_THINGS[(kind ?? "other") as PlaceKind] ?? MAP_THINGS.other).words;
/** GLSL: the box half-sizes by code, for the tick (one vec2 per code, in code order). */
export function thingBoxesGlsl(): string {
  const rows = Object.values(MAP_THINGS).sort((a, b) => a.code - b.code);
  return `const vec2 THING_BOX[${rows.length}] = vec2[${rows.length}](${rows.map((row) => `vec2(${row.box[0]}.0, ${row.box[1]}.0)`).join(", ")});`;
}
export const MAP_THING_COUNT = Object.keys(MAP_THINGS).length;
/** The read-back: from a tick's corner pixel (art pixels) to the thing's centre pixel. */
export const tickToCentre = (corner: { x: number; y: number }, kind: PlaceKind | null) => {
  const [hx, hy] = mapThingOf(kind).box;
  return { x: corner.x + hx + 2, y: corner.y + hy + 2 };
};
