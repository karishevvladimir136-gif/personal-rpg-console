// WORLD_1 Part 4: what the painter is told at world scale, and what the pins pass is asked afterwards. The painter is
// given the engine's flat world (world-renderer.ts, sketch mode) and paints over it; the conventions of drawn maps
// (docs/runs/world-1/conventions.md) are in its words. The pins pass (MAPS_2) then says where the painting shows each
// capital; the distance from where the sheet has it is the measure. Pure.
import type { PublicWorld } from "./sheet-public.ts";
import { isWater, neighbours, terrainAt, type WorldCell, type WorldTerrain } from "./sheet.ts";

/** What the sketch's colours and signs mean (world-shader.ts, sketch mode). */
export const WORLD_SKETCH_LEGEND = [
  "In the sketch: dark blue is open sea and the paler blue band along every shore is the shallow shelf; a lighter blue patch inland is a lake;",
  "green is open plain; tan with small arcs is hills; grey with rows of pale peaks is mountains; dark green with a dotted texture is forest; sand yellow is desert; grey-green with short blue dashes is marsh;",
  "the dark line round the land is the coastline; thin blue lines are rivers; dotted red-brown lines are roads; dashed dark lines are the borders of realms;",
  "a square mark with a dark outline is a town, the larger marks with a red centre are capital cities, a small diamond is a ruin or another lone site.",
].join(" ");

/** The painter's prompt at world scale: the view and the frame kept, the legend, the conventions of drawn maps, the
 * style (the campaign's map twin when it has one), nothing moved. */
export function worldPaintPrompt(input: { styleWords: string; styleImage: "map" | null; capitals: number; palette?: string }): string {
  const style = input.styleImage === "map"
    ? `Turn it into a finished painted map in the style of the second image, a painted map of a part of this same world (${input.styleWords}).`
    : `Turn it into a finished painted map (${input.styleWords}).`;
  return [
    "Paint over the first image. It is a flat sketch of the map of a whole world — one continent and its seas — for a fantasy role-playing game, seen from straight above, north at the top: keep exactly that view and frame — not a landscape view, no horizon, no sky, no perspective, no globe.",
    WORLD_SKETCH_LEGEND,
    "Paint it the way drawn fantasy maps are made. The coast first and darkest: one crisp line along every shore, exactly where the sketch has it, with the pale shelf hugging it and the open sea one calm field behind. Mountains as chains of side-on peaks lit from the west, foothills fading out at their sides, exactly along the sketch's grey ranges. Rivers thin, from the mountains to the sea or a lake, widening toward the mouth, on the sketch's blue lines. Forests as dark masses with a scalloped edge and a tree texture. Each realm's ground faintly its own tint, the land always showing through.",
    `Every town a small cluster of roofs and every one of the ${input.capitals} capital cities a small walled city with towers, each at the exact spot of its mark and no larger than the mark; a lone site a small ruin or standing stone. The roads thin red-brown lines between them, as in the sketch.`,
    style,
    input.palette ?? "",
    "Nothing moves, nothing is added, nothing is removed: the same coastline, the same islands, lakes and ranges, the same rivers and roads, every city and town at exactly its spot. Keep the scale and the frame exactly: do not zoom in, crop, rotate or widen the land.",
    "No people, no ships, no sea monsters, no text, no letters, no labels, no legend, no signature, no frame, no border. No compass rose.",
  ].filter(Boolean).join("\n").slice(0, 7900);
}

const THIRD = (v: number, low: string, mid: string, high: string) => (v < 1 / 3 ? low : v < 2 / 3 ? mid : high);
const LAND_WORD: Record<WorldTerrain, string> = { sea: "sea", lake: "a lake", plain: "open plain", hills: "hills", mountain: "mountains", forest: "forest", desert: "desert", marsh: "marsh" };
const near = (a: WorldCell, b: WorldCell, reach: number) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r)) <= reach;

/** Where a place lies, in words a person looking at the map would use: the part of the map, the coast, a river or a
 * lake beside it, the land round it. Read off the sheet's grid — the painting is never consulted. */
export function whereOnWorld(world: PublicWorld, cell: WorldCell): string {
  const { cols, rows } = world.grid;
  const x = (cell.c + 0.5) / cols, y = (cell.r + 0.5) / rows;
  const ns = THIRD(y, "north", "", "south"), we = THIRD(x, "west", "", "east");
  const part = ns || we ? `in the ${[ns, we].filter(Boolean).join("-")} of the map` : "in the middle of the map";
  const around = neighbours(cell, world.grid).map((next) => terrainAt(world.grid, next));
  const coast = around.includes("sea"), lake = around.includes("lake");
  const river = world.rivers.find((row) => row.path.some((step) => near(step, cell, 1)));
  const counts = new Map<WorldTerrain, number>();
  for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) {
    const terrain = terrainAt(world.grid, { c: cell.c + dc, r: cell.r + dr });
    if (!isWater(terrain) && cell.c + dc >= 0 && cell.r + dr >= 0 && cell.c + dc < cols && cell.r + dr < rows) counts.set(terrain, (counts.get(terrain) ?? 0) + 1);
  }
  const land = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([terrain]) => LAND_WORD[terrain]);
  return [part, coast ? "on the sea coast" : "inland", river ? (coast ? "at a river's mouth" : "on a river") : "", lake ? "beside a lake" : "", land.length ? `among ${land.join(" and ")}` : ""].filter(Boolean).join(", ");
}

/** What the pins pass looks for on a world painting: the capitals, then the towns (the lone sites are too small to
 * ask for), each with where the sheet has it (0..1). Keys are plain (`capital-1`…): a name may be in any script. */
export function worldPinTargets(world: PublicWorld): { key: string; kind: "object"; label: string; description: string; name: string; capital: boolean; x: number; y: number }[] {
  const { cols, rows } = world.grid;
  const count = { capital: 0, town: 0 };
  return world.places.filter((place) => place.kind !== "site").sort((a, b) => Number(b.kind === "capital") - Number(a.kind === "capital")).map((place) => {
    const kind = place.kind === "capital" ? "capital" : "town";
    return { key: `${kind}-${++count[kind]}`, kind: "object" as const, name: place.name, capital: kind === "capital",
      label: kind === "capital" ? "a capital city (a walled city with towers)" : "a town (a small cluster of roofs)",
      description: whereOnWorld(world, place.cell), x: (place.cell.c + 0.5) / cols, y: (place.cell.r + 0.5) / rows };
  });
}
