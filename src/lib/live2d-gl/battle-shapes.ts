// ENGINE_2D_3B Part 1: what a battlefield feature is drawn as in the top-down sketch an image model paints over — the
// renderer's reading of the record's own words (the DM's label and the feature's kind), as the weapon hint is read from
// the class word. Nothing here is a record: the field says «cover, "валуны", these cells»; this says «boulders».
// A label with no known word falls back to the kind and the theme's material (cover of stone: a boulder; of wood: a crate).
import type { EngineFeature, EngineTheme } from "../live2d/engine/battle-state.ts";

export type BattleShape =
  | "boulder" | "crate" | "barrel" | "cart" | "tree" | "pillar" | "well" | "table"
  | "wall" | "building" | "fence" | "ledge" | "platform" | "stairs"
  | "rubble" | "debris" | "water" | "mud" | "snowdrift" | "ice" | "fire" | "lamp";
type RGB = readonly [number, number, number];
/** How a shape takes its cells: one thing per cell, one thing per connected block of cells, or the cells filled whole. */
export type ShapeSpan = "cell" | "block" | "fill";
export type ShapeSpec = { color: RGB; span: ShapeSpan; layer: number; stems: readonly string[]; /** what the painter is told the flat shape stands for */ paint: string; /** the ruler's word for one such thing */ ask: string };

/** Order matters: the first shape with a matching word wins (a stem that starts with a space matches only a word's start) («битый камень» is rubble before it is a boulder; «столб» a pillar before «стол» a table). */
export const BATTLE_SHAPES: Record<BattleShape, ShapeSpec> = {
  stairs: { color: [200, 196, 186], span: "fill", layer: 1, stems: ["лестниц", "ступен", "stair", "steps"], paint: "the pale striped block is a flight of stairs seen from above", ask: "a flight of stairs" },
  platform: { color: [190, 150, 96], span: "fill", layer: 1, stems: ["помост", "настил", "platform", "staging"], paint: "the tan planked block is a raised timber platform", ask: "a raised timber platform" },
  ledge: { color: [176, 176, 170], span: "fill", layer: 1, stems: ["уступ", "обрыв", " ledge", "cliff"], paint: "the pale grey block with a dark lower edge is a raised rock ledge", ask: "a raised rock ledge" },
  rubble: { color: [112, 110, 108], span: "fill", layer: 0, stems: ["обвал", "щебен", "щебн", "битый кам", "отвал", "rubble", "scree", "spoil", "broken stone", "rockfall"], paint: "the mid-grey speckled patch is loose rubble on the ground", ask: "a patch of loose rubble" },
  debris: { color: [110, 72, 40], span: "fill", layer: 0, stems: ["опрокинут", "облом", "завал", "overturned", "debris", "wreck"], paint: "the dark brown bars are broken or overturned timber on the floor", ask: "broken or overturned timber" },
  ice: { color: [168, 212, 232], span: "fill", layer: 0, stems: [" лёд", " лед ", " льд", " ice"], paint: "the pale blue patch is ice", ask: "a patch of ice" },
  water: { color: [64, 128, 176], span: "fill", layer: 0, stems: [" вод", "отмел", " брод", " река", " реки", " руч", " пруд", "water", "shallows", " ford", "river", "stream", " pond"], paint: "the blue area is shallow water — water only there, nowhere else", ask: "shallow water" },
  mud: { color: [92, 70, 44], span: "fill", layer: 0, stems: ["гряз", "болот", " топь", " топи", " mud", " bog", " mire"], paint: "the dark brown patch is churned mud", ask: "a patch of mud" },
  snowdrift: { color: [250, 252, 255], span: "fill", layer: 0, stems: ["сугроб", "снег", "snow", "drift"], paint: "the white outlined patch is a deep snowdrift", ask: "a snowdrift" },
  cart: { color: [150, 98, 48], span: "block", layer: 3, stems: ["телег", "повозк", "вагонетк", "сани", "саней", "фургон", "cart", "wagon", "sledge", "sled"], paint: "the brown plank rectangle with dark wheels is a cart seen from above", ask: "a cart" },
  building: { color: [140, 74, 50], span: "block", layer: 2, stems: ["сторожк", " дом", "сарай", "хижин", "изб", "hut", "house", "shed", "cabin", "lodge"], paint: "the red-brown rectangle with a ridge line is the roof of a small building seen from above", ask: "the roof of a small building" },
  fence: { color: [106, 74, 40], span: "fill", layer: 2, stems: ["плетен", "плетн", "забор", "изгород", "fence", "hedge"], paint: "the thin brown band is a fence", ask: "a fence" },
  wall: { color: [58, 58, 66], span: "fill", layer: 2, stems: ["стен", "частокол", "wall", "palisade", "rock face"], paint: "the dark slate band is a solid wall seen from above", ask: "a solid wall" },
  well: { color: [96, 98, 106], span: "cell", layer: 3, stems: ["колодец", "колодц", " well"], paint: "the grey ring with a dark middle is a stone well", ask: "a stone well" },
  pillar: { color: [70, 72, 80], span: "cell", layer: 3, stems: ["колонн", "столб", "стату", "pillar", "column", " post", "statue"], paint: "each dark grey square is a stone pillar seen from above", ask: "a stone pillar" },
  table: { color: [168, 120, 70], span: "block", layer: 3, stems: ["стол", "прилав", "стойк", "table", "stall", "counter", "rack", "bench"], paint: "each light brown rounded rectangle is a wooden table or counter", ask: "a wooden table or counter" },
  barrel: { color: [122, 78, 38], span: "cell", layer: 3, stems: ["бочк", "бочон", "бочек", "barrel", "cask"], paint: "each brown disc with a ring is a barrel seen from above", ask: "a barrel" },
  crate: { color: [176, 124, 58], span: "cell", layer: 3, stems: ["ящик", "сундук", "тюк", "мешк", "crate", "chest", " box", "sack"], paint: "each ochre square with a cross is a wooden crate or chest", ask: "a wooden crate or chest" },
  tree: { color: [44, 104, 48], span: "cell", layer: 4, stems: ["дерев", " ель", " ели", " елей", "сосн", " дуб", "берёз", "берез", "tree", " fir", " pine", " oak", "birch"], paint: "each dark green disc is the crown of a tree seen from above", ask: "the crown of a tree" },
  boulder: { color: [84, 86, 94], span: "cell", layer: 3, stems: ["валун", "камн", "камен", "глыб", "boulder", "rock", "stone"], paint: "each grey blob is a boulder", ask: "a boulder" },
  fire: { color: [240, 128, 32], span: "cell", layer: 5, stems: [], paint: "each orange shape is one fire burning on what lies under it", ask: "a fire" },
  lamp: { color: [255, 224, 112], span: "cell", layer: 6, stems: [], paint: "the small yellow disc with a dark dot is a lamp or torch on a post", ask: "a lamp or torch on a post" },
};
export const BATTLE_SHAPE_NAMES = Object.keys(BATTLE_SHAPES) as BattleShape[];

/** The flat ground colour of each material in the sketch. */
export const SKETCH_GROUND: Record<EngineTheme["ground"], RGB> = { earth: [138, 112, 72], stone: [128, 128, 132], wood: [156, 112, 66], water: [48, 104, 150], snow: [232, 238, 244] };
/** What the painter is told the flat ground stands for. */
export const GROUND_WORDS: Record<EngineTheme["ground"], string> = { earth: "trodden earth and short grass", stone: "worn stone", wood: "a floor of wooden boards", water: "water", snow: "trampled snow" };

const DIFFICULT: Record<EngineTheme["ground"], BattleShape> = { earth: "mud", stone: "rubble", wood: "debris", water: "water", snow: "snowdrift" };

/** The shape a feature is sketched as: fire and lamps by their kind; otherwise the first known word in the label; otherwise the kind and the theme. */
export function battleShapeOf(feature: Pick<EngineFeature, "kind" | "label">, theme: EngineTheme): BattleShape {
  if (feature.kind === "burning") return "fire";
  if (feature.kind === "light") return "lamp";
  const label = ` ${feature.label.toLocaleLowerCase()} `;
  for (const shape of BATTLE_SHAPE_NAMES) if (BATTLE_SHAPES[shape].stems.some((stem) => label.includes(stem))) return shape;
  switch (feature.kind) {
    case "cover": return theme.cover === "stone" ? "boulder" : "crate";
    case "difficult": return DIFFICULT[theme.difficult];
    case "wall": return "wall";
    case "elevation": return "ledge";
  }
}

/** The 4-connected blocks of a feature's cells, each in reading order; the blocks ordered by their first cell. */
export function cellBlocks(cells: readonly (readonly [number, number])[]): [number, number][][] {
  const left = new Map(cells.map(([x, y]) => [`${x},${y}`, [x, y] as [number, number]]));
  const blocks: [number, number][][] = [];
  for (const [startKey, start] of [...left]) {
    if (!left.has(startKey)) continue;
    left.delete(startKey);
    const block = [start], queue = [start];
    while (queue.length) {
      const [x, y] = queue.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = `${x + dx},${y + dy}`, next = left.get(key);
        if (next) { left.delete(key); block.push(next); queue.push(next); }
      }
    }
    blocks.push(block.sort((a, b) => a[1] - b[1] || a[0] - b[0]));
  }
  return blocks.sort((a, b) => a[0][1] - b[0][1] || a[0][0] - b[0][0]);
}
export const blockBox = (block: readonly (readonly [number, number])[]) => {
  const xs = block.map((cell) => cell[0]), ys = block.map((cell) => cell[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 1 };
};

/** EFFECTS_1: the feature a cell shows (anything but a ledge first, then the ledge), for the hover's name — the order
 * the battle state's own featureAtCell keeps. */
export function featureAt<T extends Pick<EngineFeature, "kind" | "cells">>(features: readonly T[], x: number, y: number): T | null {
  const on = (row: T) => row.cells.some(([cx, cy]) => cx === x && cy === y);
  return features.find((row) => row.kind !== "elevation" && row.kind !== "light" && on(row)) ?? features.find((row) => row.kind !== "light" && on(row)) ?? null;
}
