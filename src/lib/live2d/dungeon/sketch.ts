// DUNGEON_1 Part 3: our own sketch of a level, the painter's only picture; the painting fitted back onto the level's
// grid; and the fog-cut (cells the party has never seen are cut out before anything leaves the server).
// The sketch shows what is built and what stands: rock, floor, water, rubble, doorways, the ways off the level, battle
// features, furniture (contents of kind «thing») and the fixtures that hold a fire. Never a foe, a person, a hazard, a
// secret door (it is rock) or a glow: occupants are the client's discs in seen cells, light is drawn as light.
// Pure: no I/O. Pixels are RGBA, row-major.
import { areaCells, placedProp, type Level } from "./level.ts";
import { rasterOf, T } from "./sight.ts";

export type Image = { width: number; height: number; data: Uint8Array };
/** Where the level sits in the sketch: the grid at `px` pixels a cell, padded with rock to the painter's aspect. */
export type SketchFrame = { px: number; cols: number; rows: number; padX: number; padY: number; width: number; height: number; aspect: Aspect };
export type Aspect = "1:1" | "4:3" | "3:4" | "16:9" | "9:16";
const ASPECTS: [Aspect, number][] = [["1:1", 1], ["4:3", 4 / 3], ["3:4", 3 / 4], ["16:9", 16 / 9], ["9:16", 9 / 16]];
/** fal's size preset for each aspect (Nano Banana reads the aspect only). */
export const ASPECT_SIZE = { "1:1": "square_hd", "4:3": "landscape_4_3", "3:4": "portrait_4_3", "16:9": "landscape_16_9", "9:16": "portrait_16_9" } as const;

type Rgb = [number, number, number];
const INK: Record<string, Rgb> = {
  rock: [29, 26, 23], floor: [154, 143, 124], passage: [140, 125, 102], water: [61, 95, 115], rubble: [112, 101, 84], pebble: [74, 66, 55],
  door: [122, 82, 48], stairs: [176, 165, 143], stairsDark: [92, 82, 70], shaft: [12, 11, 10], cover: [77, 71, 64], elevation: [179, 166, 142],
  burning: [168, 70, 28], thing: [110, 75, 42], thingEdge: [58, 40, 24], iron: [58, 51, 48], fungus: [120, 140, 104],
};

function frameOf(level: Pick<Level, "grid">, px: number): SketchFrame {
  const { cols, rows } = level.grid;
  const ratio = cols / rows;
  const [aspect, value] = ASPECTS.reduce((best, row) => (Math.abs(Math.log(row[1] / ratio)) < Math.abs(Math.log(best[1] / ratio)) ? row : best));
  let width = cols * px, height = rows * px;
  if (width / height < value) width = Math.round(height * value); else height = Math.round(width / value);
  return { px, cols, rows, padX: Math.floor((width - cols * px) / 2), padY: Math.floor((height - rows * px) / 2), width, height, aspect };
}

/** The level's sketch, `px` pixels a cell (16: a 60 × 60 level is 960 px a side). */
export function levelSketch(level: Level, px = 16): { image: Image; frame: SketchFrame } {
  const frame = frameOf(level, px);
  const { width, height } = frame;
  const data = new Uint8Array(width * height * 4);
  const put = (x: number, y: number, rgb: Rgb) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4;
    data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255;
  };
  const rect = (x0: number, y0: number, w: number, h: number, rgb: Rgb) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, rgb); };
  const disc = (cx: number, cy: number, r: number, rgb: Rgb) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) put(x, y, rgb);
  };
  const cellX = (x: number) => frame.padX + x * px, cellY = (y: number) => frame.padY + y * px;
  rect(0, 0, width, height, INK.rock);

  const raster = rasterOf(level);
  const passageCells = new Set<number>();
  for (const area of level.areas) if (area.kind === "passage") for (const [x, y] of areaCells(area, level.grid)) passageCells.add(y * level.grid.cols + x);
  const doorAt = new Map(level.doors.map((door) => [door.cell[1] * level.grid.cols + door.cell[0], door]));
  for (let y = 0; y < raster.rows; y++) for (let x = 0; x < raster.cols; x++) {
    const i = y * raster.cols + x, t = raster.terrain[i], X = cellX(x), Y = cellY(y);
    if (t === T.rock || t === T.secret) continue;
    if (t === T.water) { rect(X, Y, px, px, INK.water); continue; }
    if (t === T.rubble) {
      rect(X, Y, px, px, INK.rubble);
      for (let k = 0; k < 3; k++) disc(X + ((x * 7 + y * 3 + k * 5) % px), Y + ((x * 3 + y * 11 + k * 7) % px), Math.max(1, px / 8), INK.pebble);
      continue;
    }
    rect(X, Y, px, px, passageCells.has(i) ? INK.passage : INK.floor);
    if (t === T.open || t === T.closed || t === T.locked) {
      // a doorway: a wooden leaf across the cell, along the wall it sits in (floor on two opposite sides)
      const door = doorAt.get(i);
      const across = door && raster.terrain[i - 1] !== T.rock && raster.terrain[i + 1] !== T.rock;
      if (across) rect(X, Y + Math.floor(px * 0.38), px, Math.ceil(px * 0.24), INK.door); else rect(X + Math.floor(px * 0.38), Y, Math.ceil(px * 0.24), px, INK.door);
    }
  }
  for (const exit of level.exits) {
    if (!exit.cell) continue;
    const X = cellX(exit.cell[0]), Y = cellY(exit.cell[1]);
    if (exit.kind === "shaft" || exit.kind === "chimney") { rect(X, Y, px, px, INK.floor); disc(X + px / 2, Y + px / 2, px * 0.42, INK.shaft); }
    else for (let s = 0; s < 4; s++) rect(X, Y + Math.floor((s * px) / 4), px, Math.ceil(px / 4), s % 2 ? INK.stairsDark : INK.stairs);
  }
  for (const feature of level.features) for (const [x, y] of feature.cells) {
    const X = cellX(x), Y = cellY(y);
    if (feature.kind === "cover") disc(X + px / 2, Y + px / 2, px * 0.4, INK.cover);
    else if (feature.kind === "elevation") rect(X, Y, px, px, INK.elevation);
    else if (feature.kind === "burning") rect(X + 2, Y + 2, px - 4, px - 4, INK.burning);
    else if (feature.kind === "wall") rect(X, Y, px, px, INK.rock);
    else if (feature.kind === "difficult") for (let k = 0; k < 2; k++) disc(X + ((x * 5 + k * 9) % px), Y + ((y * 7 + k * 5) % px), Math.max(1, px / 9), INK.pebble);
  }
  for (const thing of level.contents) {
    if (thing.kind !== "thing" || !placedProp(thing)) continue;
    const X = cellX(thing.cell[0]), Y = cellY(thing.cell[1]), m = Math.round(px * 0.14);
    rect(X + m, Y + m, px - 2 * m, px - 2 * m, INK.thingEdge);
    rect(X + m + 1, Y + m + 1, px - 2 * m - 2, px - 2 * m - 2, INK.thing);
  }
  for (const light of level.lights) {
    const X = cellX(light.cell[0]), Y = cellY(light.cell[1]);
    if (light.kind === "brazier" || light.kind === "lantern" || light.kind === "candle") disc(X + px / 2, Y + px / 2, px * (light.kind === "brazier" ? 0.38 : 0.22), INK.iron);
    else if (light.kind === "fungus") for (let k = 0; k < 4; k++) disc(X + ((k * 5 + 3) % px), Y + ((k * 9 + 4) % px), px * 0.14, INK.fungus);
  }
  return { image: { width, height, data }, frame };
}

/** The painter's words: repaint our sketch, keep every cell where it is, no occupants, no glow (light is the map's own). */
export function paintPrompt(level: Pick<Level, "name" | "reason">, style: string) {
  return [
    "Repaint this sketch as a hand-painted top-down battle map, seen straight from above, for a tabletop role-playing game.",
    `The place: ${level.name || "an underground level"}${level.reason ? ` — ${level.reason}` : ""}.`,
    "Keep the layout exactly as sketched: every wall, room, passage, doorway and object stays at the same place and size. Black is solid rock;",
    "warm grey is rough-hewn floor, the browner grey a narrower worked passage; blue is standing water; speckled grey is loose rubble; brown",
    "bars are wooden doors; striped cells are stairs; a black circle is a shaft; brown blocks are carts, crates and props; dark rings are iron braziers or lamps;",
    "green specks are cave fungus; dark round blobs are boulders.",
    "Even, flat, neutral light over everything — no torch glow, no light pools, no cast light, no fog. No people, no creatures, no bodies.",
    "No grid lines, no text, no labels, no frame, no compass. Crisp readable wall edges.",
    style ? `Style: ${style}` : "Style: muted earth tones, fine painted texture of stone, timber and iron.",
  ].join(" ");
}

/** The painting fitted onto the level's grid: the padding cropped, resampled (box filter) to `px` pixels a cell. */
export function fitPainting(painting: Image, frame: SketchFrame, px = frame.px): Image {
  const width = frame.cols * px, height = frame.rows * px;
  const sx = painting.width / frame.width, sy = painting.height / frame.height;
  const ox = frame.padX * sx, oy = frame.padY * sy, scaleX = (frame.cols * frame.px * sx) / width, scaleY = (frame.rows * frame.px * sy) / height;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const x0 = ox + x * scaleX, y0 = oy + y * scaleY;
    const xa = Math.floor(x0), ya = Math.floor(y0), xb = Math.max(xa + 1, Math.floor(x0 + scaleX)), yb = Math.max(ya + 1, Math.floor(y0 + scaleY));
    let r = 0, g = 0, b = 0, n = 0;
    for (let yy = ya; yy < yb && yy < painting.height; yy++) for (let xx = xa; xx < xb && xx < painting.width; xx++) {
      const i = (yy * painting.width + xx) * 4;
      r += painting.data[i]; g += painting.data[i + 1]; b += painting.data[i + 2]; n++;
    }
    const o = (y * width + x) * 4;
    if (n) { data[o] = r / n; data[o + 1] = g / n; data[o + 2] = b / n; data[o + 3] = 255; }
  }
  return { width, height, data };
}

/** The fog-cut: every cell the party has never seen («0» in the view's fog) becomes transparent. What leaves the server
 * holds only the cells the party knows; seen and remembered alike (the map washes the remembered part cold). */
export function fogCut(fitted: Image, grid: { cols: number; rows: number }, fog: string): Image {
  const px = fitted.width / grid.cols;
  const data = new Uint8Array(fitted.data);
  for (let y = 0; y < fitted.height; y++) for (let x = 0; x < fitted.width; x++) {
    const cell = Math.floor(y / px) * grid.cols + Math.floor(x / px);
    // the colour goes too, not only the alpha: a transparent pixel must not carry the painting out
    if (fog[cell] !== "1" && fog[cell] !== "2") data.fill(0, (y * fitted.width + x) * 4, (y * fitted.width + x) * 4 + 4);
  }
  return { width: fitted.width, height: fitted.height, data };
}
