// ENGINE_2D_3B Part 1: the battle map's sketch mode — the field drawn top-down in flat colours for an image model to
// paint over: the ground in its material's colour, every feature in a plain shape (battle-shapes.ts), no grid, no
// tokens, no labels, no light. Drawn on the CPU from the same battle state the shader draws (exact colours, no
// antialiasing, the same pixels in a browser and in a test), at 64 pixels a cell — 4 × the 16-pixel art cell.
// The readback recovers every shape's cells from the pixels alone, so a sketch that says «boulders at (8, 4)» is
// checked against what was actually drawn before anything is sent to a painter.
import type { EngineBattleState } from "../live2d/engine/battle-state.ts";
import { BATTLE_SHAPES, SKETCH_GROUND, battleShapeOf, blockBox, cellBlocks, type BattleShape } from "./battle-shapes.ts";

export const SKETCH_PX = 64;
type RGB = readonly [number, number, number];
export type SketchField = Pick<EngineBattleState, "grid" | "theme" | "features">;
/** One drawn thing: a feature's connected block of cells (a feature of scattered cells is several things). */
export type SketchThing = { key: string; feature: string; label: string; shape: BattleShape; cells: [number, number][]; /** the block's centre and box, as fractions of the picture */ x: number; y: number; box: { x0: number; y0: number; x1: number; y1: number } };
export type BattleSketch = { width: number; height: number; px: number; data: Uint8ClampedArray; things: SketchThing[] };

const OUTLINE: RGB = [30, 28, 28];
const shade = (c: RGB, f: number): RGB => [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)];

/** The things of a field, in the order they are drawn (lower layers first; within a layer the field's own order). */
export function sketchThings(field: SketchField): SketchThing[] {
  const { cols, rows } = field.grid;
  const things: SketchThing[] = [];
  for (const feature of field.features) {
    const shape = battleShapeOf(feature, field.theme);
    const inside = feature.cells.filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows);
    cellBlocks(inside).forEach((block, index) => {
      const box = blockBox(block);
      things.push({ key: `${feature.key}#${index + 1}`, feature: feature.key, label: feature.label, shape, cells: block,
        x: (box.x0 + box.x1) / 2 / cols, y: (box.y0 + box.y1) / 2 / rows, box: { x0: box.x0 / cols, y0: box.y0 / rows, x1: box.x1 / cols, y1: box.y1 / rows } });
    });
  }
  return things.map((thing, order) => ({ thing, order })).sort((a, b) => BATTLE_SHAPES[a.thing.shape].layer - BATTLE_SHAPES[b.thing.shape].layer || a.order - b.order).map((row) => row.thing);
}

export function battleSketch(field: SketchField, px = SKETCH_PX): BattleSketch {
  const { cols, rows } = field.grid;
  const width = cols * px, height = rows * px;
  const data = new Uint8ClampedArray(width * height * 4);
  const put = (x: number, y: number, c: RGB) => { if (x < 0 || y < 0 || x >= width || y >= height) return; const i = (y * width + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; };
  // every helper takes cell units (1 = a cell) and fills whole pixels by their centres
  const rect = (x0: number, y0: number, x1: number, y1: number, c: RGB) => {
    for (let y = Math.round(y0 * px); y < Math.round(y1 * px); y++) for (let x = Math.round(x0 * px); x < Math.round(x1 * px); x++) put(x, y, c);
  };
  const disc = (cx: number, cy: number, r: number, c: RGB) => {
    for (let y = Math.floor((cy - r) * px); y <= Math.ceil((cy + r) * px); y++) for (let x = Math.floor((cx - r) * px); x <= Math.ceil((cx + r) * px); x++) {
      if (Math.hypot((x + 0.5) / px - cx, (y + 0.5) / px - cy) <= r) put(x, y, c);
    }
  };
  const lined = { rect: (x0: number, y0: number, x1: number, y1: number, c: RGB, w = 0.035) => { rect(x0, y0, x1, y1, OUTLINE); rect(x0 + w, y0 + w, x1 - w, y1 - w, c); },
    disc: (cx: number, cy: number, r: number, c: RGB, w = 0.035) => { disc(cx, cy, r, OUTLINE); disc(cx, cy, r - w, c); } };

  rect(0, 0, cols, rows, SKETCH_GROUND[field.theme.ground]);
  for (const thing of sketchThings(field)) {
    const spec = BATTLE_SHAPES[thing.shape], c = spec.color;
    const has = new Set(thing.cells.map(([x, y]) => `${x},${y}`));
    const on = (x: number, y: number) => has.has(`${x},${y}`);
    const box = blockBox(thing.cells);
    if (spec.span === "fill") {
      for (const [x, y] of thing.cells) {
        const edge = 0.04;
        if (thing.shape === "fence") {
          // a band along the run: across the cell where it has a neighbour left or right, else down it
          const across = on(x - 1, y) || on(x + 1, y) || !(on(x, y - 1) || on(x, y + 1));
          if (across) rect(x, y + 0.34, x + 1, y + 0.66, c); else rect(x + 0.34, y, x + 0.66, y + 1, c);
          disc(x + 0.5, y + 0.5, 0.1, shade(c, 0.6));
          continue;
        }
        if (thing.shape === "debris") {
          rect(x + 0.08, y + 0.28, x + 0.92, y + 0.47, c); rect(x + 0.3, y + 0.55, x + 0.5, y + 0.94, c); rect(x + 0.6, y + 0.08, x + 0.74, y + 0.3, c);
          continue;
        }
        rect(x, y, x + 1, y + 1, c);
        if (thing.shape === "rubble") for (const [dx, dy, r] of [[0.22, 0.26, 0.09], [0.66, 0.2, 0.07], [0.44, 0.58, 0.1], [0.8, 0.7, 0.08], [0.18, 0.8, 0.07]]) disc(x + dx, y + dy, r, shade(c, 0.62));
        if (thing.shape === "stairs") for (let i = 1; i < 5; i++) rect(x, y + i * 0.2 - 0.02, x + 1, y + i * 0.2 + 0.02, shade(c, 0.6));
        if (thing.shape === "platform") for (let i = 1; i < 4; i++) rect(x, y + i * 0.25 - 0.015, x + 1, y + i * 0.25 + 0.015, shade(c, 0.72));
        if (thing.shape === "ledge") {
          // the shaded edge: dark along the sides that drop away (below and right), light along the upper sides
          if (!on(x, y + 1)) rect(x, y + 0.82, x + 1, y + 1, shade(c, 0.5));
          if (!on(x + 1, y)) rect(x + 0.86, y, x + 1, y + 1, shade(c, 0.5));
          if (!on(x, y - 1)) rect(x, y, x + 1, y + 0.06, [226, 226, 220]);
          if (!on(x - 1, y)) rect(x, y, x + 0.06, y + 1, [226, 226, 220]);
        }
        if (thing.shape === "wall" || thing.shape === "stairs" || thing.shape === "platform" || thing.shape === "snowdrift") {
          const line = thing.shape === "snowdrift" ? ([176, 194, 214] as const) : OUTLINE;
          if (!on(x, y - 1)) rect(x, y, x + 1, y + edge, line);
          if (!on(x, y + 1)) rect(x, y + 1 - edge, x + 1, y + 1, line);
          if (!on(x - 1, y)) rect(x, y, x + edge, y + 1, line);
          if (!on(x + 1, y)) rect(x + 1 - edge, y, x + 1, y + 1, line);
        }
      }
      continue;
    }
    if (spec.span === "block") {
      const w = box.x1 - box.x0, h = box.y1 - box.y0, wide = w >= h;
      if (thing.shape === "cart") {
        const wheel: RGB = [40, 30, 22];
        // wheels along the long sides, then the planked bed, then the shaft at one end
        for (const t of [0.24, 0.76]) {
          if (wide) { rect(box.x0 + w * t - 0.14, box.y0 + 0.08, box.x0 + w * t + 0.14, box.y0 + 0.24, wheel); rect(box.x0 + w * t - 0.14, box.y1 - 0.24, box.x0 + w * t + 0.14, box.y1 - 0.08, wheel); }
          else { rect(box.x0 + 0.08, box.y0 + h * t - 0.14, box.x0 + 0.24, box.y0 + h * t + 0.14, wheel); rect(box.x1 - 0.24, box.y0 + h * t - 0.14, box.x1 - 0.08, box.y0 + h * t + 0.14, wheel); }
        }
        if (wide) { lined.rect(box.x0 + 0.1, box.y0 + 0.2, box.x1 - 0.22, box.y1 - 0.2, c); rect(box.x1 - 0.22, box.y0 + h / 2 - 0.035, box.x1 - 0.02, box.y0 + h / 2 + 0.035, shade(c, 0.6)); }
        else { lined.rect(box.x0 + 0.2, box.y0 + 0.22, box.x1 - 0.2, box.y1 - 0.1, c); rect(box.x0 + w / 2 - 0.035, box.y0 + 0.02, box.x0 + w / 2 + 0.035, box.y0 + 0.22, shade(c, 0.6)); }
        continue;
      }
      if (thing.shape === "building") {
        lined.rect(box.x0 + 0.04, box.y0 + 0.04, box.x1 - 0.04, box.y1 - 0.04, c, 0.05);
        if (wide) rect(box.x0 + 0.09, box.y0 + h / 2 - 0.04, box.x1 - 0.09, box.y0 + h / 2 + 0.04, shade(c, 0.66));
        else rect(box.x0 + w / 2 - 0.04, box.y0 + 0.09, box.x0 + w / 2 + 0.04, box.y1 - 0.09, shade(c, 0.66));
        continue;
      }
      lined.rect(box.x0 + 0.12, box.y0 + 0.14, box.x1 - 0.12, box.y1 - 0.14, c); // a table, a counter
      continue;
    }
    for (const [x, y] of thing.cells) {
      const cx = x + 0.5, cy = y + 0.5;
      if (thing.shape === "boulder") { disc(cx - 0.04, cy + 0.03, 0.4, OUTLINE); disc(cx + 0.14, cy - 0.1, 0.3, OUTLINE); disc(cx - 0.04, cy + 0.03, 0.365, c); disc(cx + 0.14, cy - 0.1, 0.265, c); }
      else if (thing.shape === "crate") { lined.rect(x + 0.14, y + 0.14, x + 0.86, y + 0.86, c); rect(x + 0.14, cy - 0.025, x + 0.86, cy + 0.025, shade(c, 0.62)); rect(cx - 0.025, y + 0.14, cx + 0.025, y + 0.86, shade(c, 0.62)); }
      else if (thing.shape === "barrel") { lined.disc(cx, cy, 0.37, c); disc(cx, cy, 0.2, shade(c, 0.7)); disc(cx, cy, 0.16, c); }
      else if (thing.shape === "tree") { lined.disc(cx, cy, 0.62, c, 0.04); disc(cx, cy, 0.07, [70, 48, 26]); }
      else if (thing.shape === "pillar") lined.rect(x + 0.2, y + 0.2, x + 0.8, y + 0.8, c);
      else if (thing.shape === "well") { lined.disc(cx, cy, 0.42, c); disc(cx, cy, 0.2, [24, 36, 48]); }
      else if (thing.shape === "fire") {
        // one fire per block of burning cells: the discs of neighbouring cells are joined, so two burning cells read as one fire
        disc(cx, cy, 0.24, c);
        if (on(x + 1, y)) rect(cx, cy - 0.14, cx + 1, cy + 0.14, c);
        if (on(x, y + 1)) rect(cx - 0.14, cy, cx + 0.14, cy + 1, c);
      }
      else { disc(cx, cy, 0.3, c); disc(cx, cy, 0.1, [58, 42, 26]); } // a lamp: its glow and the post under it
    }
    if (thing.shape === "fire") for (const [x, y] of thing.cells) {
      disc(x + 0.5, y + 0.5, 0.08, [255, 208, 64]);
      if (on(x + 1, y)) rect(x + 0.5, y + 0.46, x + 1.5, y + 0.54, [255, 208, 64]);
      if (on(x, y + 1)) rect(x + 0.46, y + 0.5, x + 0.54, y + 1.5, [255, 208, 64]);
    }
  }
  return { width, height, px, data, things: sketchThings(field) };
}

const LATTICE = 8, FLOOR = 7;
/** The readback: for every shape, the cells where its own flat colour shows on at least 7 of an 8 × 8 lattice of the cell's pixels. */
export function readSketch(sketch: Pick<BattleSketch, "width" | "height" | "px" | "data">): Partial<Record<BattleShape, [number, number][]>> {
  const codes = new Map<number, BattleShape>();
  for (const shape of Object.keys(BATTLE_SHAPES) as BattleShape[]) { const [r, g, b] = BATTLE_SHAPES[shape].color; codes.set((r << 16) | (g << 8) | b, shape); }
  const out: Partial<Record<BattleShape, [number, number][]>> = {};
  const cols = sketch.width / sketch.px, rows = sketch.height / sketch.px;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const seen = new Map<BattleShape, number>();
    for (let j = 0; j < LATTICE; j++) for (let i = 0; i < LATTICE; i++) {
      const pxX = Math.floor((x + (i + 0.5) / LATTICE) * sketch.px), pxY = Math.floor((y + (j + 0.5) / LATTICE) * sketch.px);
      const at = (pxY * sketch.width + pxX) * 4;
      const shape = codes.get((sketch.data[at] << 16) | (sketch.data[at + 1] << 8) | sketch.data[at + 2]);
      if (shape) seen.set(shape, (seen.get(shape) ?? 0) + 1);
    }
    for (const [shape, count] of seen) if (count >= FLOOR) (out[shape] ??= []).push([x, y]);
  }
  return out;
}

export type SketchReadback = { feature: string; label: string; shape: BattleShape; cells: [number, number][]; read: [number, number][]; hidden: [number, number][]; ok: boolean };
/** Each feature's cell list beside what the pixels say: `read` — its cells that show its shape; `hidden` — its cells that
 * do not (something drawn over them); `ok` — none hidden, and no cell outside the features of that shape shows it. */
export function sketchReadback(field: SketchField, sketch: Pick<BattleSketch, "width" | "height" | "px" | "data">): SketchReadback[] {
  const read = readSketch(sketch);
  const { cols, rows } = field.grid;
  const shapes = field.features.map((feature) => battleShapeOf(feature, field.theme));
  const key = (cell: readonly [number, number]) => `${cell[0]},${cell[1]}`;
  return field.features.map((feature, index) => {
    const shape = shapes[index];
    const cells = feature.cells.filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows).map(([x, y]) => [x, y] as [number, number]);
    const shown = new Set((read[shape] ?? []).map(key));
    const truth = new Set(field.features.filter((_, i) => shapes[i] === shape).flatMap((row) => row.cells.map(key)));
    const stray = [...shown].filter((cell) => !truth.has(cell));
    const hidden = cells.filter((cell) => !shown.has(key(cell)));
    return { feature: feature.key, label: feature.label, shape, cells, read: cells.filter((cell) => shown.has(key(cell))), hidden, ok: hidden.length === 0 && stray.length === 0 };
  });
}

/** A supported picture aspect that holds the field without cropping it, and where the field sits in it (the painters take a
 * fixed list of aspects; the sketch is padded with its ground colour to the nearest wider or taller one, and the painting
 * is cut back by the same fractions). */
export const PAINT_ASPECTS = [["21:9", 21 / 9], ["16:9", 16 / 9], ["3:2", 3 / 2], ["4:3", 4 / 3], ["5:4", 5 / 4], ["1:1", 1], ["4:5", 4 / 5], ["3:4", 3 / 4], ["2:3", 2 / 3], ["9:16", 9 / 16]] as const;
export function paintFrame(width: number, height: number): { aspect: string; width: number; height: number; x: number; y: number } {
  const own = width / height;
  const [aspect, ratio] = [...PAINT_ASPECTS].sort((a, b) => Math.abs(Math.log(a[1] / own)) - Math.abs(Math.log(b[1] / own)))[0];
  const w = ratio >= own ? Math.round(height * ratio) : width, h = ratio >= own ? height : Math.round(width / ratio);
  return { aspect, width: w, height: h, x: Math.floor((w - width) / 2), y: Math.floor((h - height) / 2) };
}
