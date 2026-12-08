// DUNGEON_1 Part 1: the level's grid as cells, and what light and sight make of it. The battle map's measure
// (geometry.ts) knows walls as features of a small field; a level is mostly rock, so here the rock is the default and the
// laid rooms and passages are cut out of it. Light does not pass rock or a closed door (the battle's lightAt ignores
// walls — right for an open field, wrong for a dungeon), and a cell is seen when it is lit and a hero has a line to it.
// Pure; no I/O.
import type { Feature } from "../battle/contracts.ts";
import { areaCells, type Cell, type DoorState, type Level, type LightSource } from "./level.ts";

/** One code a cell. Rock is anything never laid (solid, blocks everything). */
export const T = { rock: 0, floor: 1, water: 2, rubble: 3, open: 4, closed: 5, locked: 6, secret: 7, exit: 8 } as const;
export type Terrain = (typeof T)[keyof typeof T];
const DOOR_CODE: Record<DoorState, Terrain> = { open: T.open, closed: T.closed, locked: T.locked, secret: T.secret };
export const passable = (t: number) => t === T.floor || t === T.water || t === T.rubble || t === T.open || t === T.exit;
export const blocks = (t: number) => !passable(t);
export const isDoorCode = (t: number) => t === T.open || t === T.closed || t === T.locked || t === T.secret;

export type Raster = { cols: number; rows: number; terrain: Uint8Array;
  /** Cells a battle feature makes opaque (a wall inside a room, full cover). */
  opaque: Uint8Array;
  /** The area key of each floor cell («» for rock). */
  areaOf: string[] };

/** The level as cells: rooms and passages cut out of the rock, water and rubble on their floor, doors in their own
 * cells, the ways off the level where they stand. */
export function rasterOf(level: Pick<Level, "grid" | "areas" | "doors" | "exits" | "features">): Raster {
  const { cols, rows } = level.grid;
  const terrain = new Uint8Array(cols * rows), opaque = new Uint8Array(cols * rows);
  const areaOf: string[] = new Array(cols * rows).fill("");
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < cols && y < rows ? y * cols + x : -1);
  for (const area of level.areas) {
    for (const [x, y] of areaCells(area, level.grid)) { const i = at(x, y); terrain[i] = T.floor; areaOf[i] = area.key; }
    for (const [x, y] of area.water) { const i = at(x, y); if (i >= 0 && terrain[i] === T.floor) terrain[i] = T.water; }
    for (const [x, y] of area.rubble) { const i = at(x, y); if (i >= 0 && terrain[i] === T.floor) terrain[i] = T.rubble; }
  }
  for (const door of level.doors) { const i = at(door.cell[0], door.cell[1]); if (i >= 0) terrain[i] = DOOR_CODE[door.state]; }
  for (const exit of level.exits) { if (!exit.cell) continue; const i = at(exit.cell[0], exit.cell[1]); if (i >= 0 && passable(terrain[i])) terrain[i] = T.exit; }
  for (const feature of level.features as Feature[]) {
    if (feature.kind !== "wall" && !(feature.kind === "cover" && feature.cover === "full")) continue;
    for (const [x, y] of feature.cells) { const i = at(x, y); if (i >= 0) opaque[i] = 1; }
  }
  return { cols, rows, terrain, opaque, areaOf };
}
export const cellIndex = (r: Pick<Raster, "cols" | "rows">, x: number, y: number) => (x >= 0 && y >= 0 && x < r.cols && y < r.rows ? y * r.cols + x : -1);
const opaqueAt = (r: Raster, i: number) => i < 0 || blocks(r.terrain[i]) || r.opaque[i] === 1;
/** A feature wall is not walked through either. */
export const walkable = (r: Raster, i: number) => i >= 0 && passable(r.terrain[i]) && r.opaque[i] !== 1;

/** A clear line from one cell to another: no opaque cell strictly between them, and no diagonal step squeezed between two
 * opaque cells that touch at the corner (the battle's Bresenham line, made tight for corridors). The far cell itself may
 * be a wall: a wall is seen when the line to it is clear. */
export function clearLine(r: Raster, from: Cell, to: Cell): boolean {
  let [x, y] = from;
  const [tx, ty] = to;
  const dx = Math.abs(tx - x), dy = -Math.abs(ty - y), sx = x < tx ? 1 : -1, sy = y < ty ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 400; guard++) {
    if (x === tx && y === ty) return true;
    const e2 = 2 * err;
    let nx = x, ny = y;
    if (e2 >= dy) { err += dy; nx += sx; }
    if (e2 <= dx) { err += dx; ny += sy; }
    if (nx !== x && ny !== y && opaqueAt(r, cellIndex(r, nx, y)) && opaqueAt(r, cellIndex(r, x, ny))) return false;
    x = nx; y = ny;
    if ((x !== tx || y !== ty) && opaqueAt(r, cellIndex(r, x, y))) return false;
  }
  return false;
}

/** A light a hero carries, or a fixed one of the level. */
export type Lamp = { cell: Cell; radiusFeet: number; dimRadiusFeet: number };
export const lampOf = (light: Pick<LightSource, "cell" | "radiusFeet" | "dimRadiusFeet">): Lamp => ({ cell: light.cell, radiusFeet: light.radiusFeet, dimRadiusFeet: light.dimRadiusFeet });

/** The light on every cell: 0 dark, 1 dim, 2 bright. A source lights a cell within its dim reach (a circle, measured
 * centre to centre) when the line from it is clear — light stops at rock and at a closed door. */
export function lightGrid(r: Raster, ambient: "bright" | "dim" | "dark", lamps: readonly Lamp[], feetPerCell = 5): Uint8Array {
  const base = ambient === "bright" ? 2 : ambient === "dim" ? 1 : 0;
  const light = new Uint8Array(r.cols * r.rows).fill(base);
  if (base === 2) return light;
  for (const lamp of lamps) {
    const reach = Math.ceil(lamp.dimRadiusFeet / feetPerCell);
    const [lx, ly] = lamp.cell;
    for (let y = Math.max(0, ly - reach); y <= Math.min(r.rows - 1, ly + reach); y++) for (let x = Math.max(0, lx - reach); x <= Math.min(r.cols - 1, lx + reach); x++) {
      const feet = Math.hypot(x - lx, y - ly) * feetPerCell;
      if (feet > lamp.dimRadiusFeet + 0.01) continue;
      const level = feet <= lamp.radiusFeet + 0.01 ? 2 : 1;
      const i = y * r.cols + x;
      if (light[i] >= level) continue;
      if (clearLine(r, lamp.cell, [x, y])) light[i] = level;
    }
  }
  return light;
}

/** What the party sees now: every lit cell a hero has a clear line to (floor or wall), the walls that bound a seen floor,
 * and the cells the heroes stand on. 1 seen, 0 not. Nothing else — a dark room is dark, a foe out of the light unseen. */
export function seenGrid(r: Raster, light: Uint8Array, eyes: readonly Cell[]): Uint8Array {
  const seen = new Uint8Array(r.cols * r.rows);
  const lit: number[] = [];
  for (let i = 0; i < light.length; i++) if (light[i] > 0) lit.push(i);
  for (const i of lit) {
    const x = i % r.cols, y = Math.floor(i / r.cols);
    if (eyes.some((eye) => clearLine(r, eye, [x, y]))) seen[i] = 1;
  }
  for (const [x, y] of eyes) { const i = cellIndex(r, x, y); if (i >= 0) seen[i] = 1; }
  // the walls (and doors) that bound a seen floor: you see the edge of what you see
  const edge: number[] = [];
  for (let i = 0; i < seen.length; i++) {
    if (!seen[i] || !passable(r.terrain[i])) continue;
    const x = i % r.cols, y = Math.floor(i / r.cols);
    if (light[i] === 0) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const j = cellIndex(r, x + dx, y + dy);
      if (j >= 0 && !seen[j] && opaqueAt(r, j)) edge.push(j);
    }
  }
  for (const j of edge) seen[j] = 1;
  return seen;
}

/** A bitset of cells as text (base64), for the records. */
export function packCells(bits: Uint8Array): string {
  const bytes = new Uint8Array(Math.ceil(bits.length / 8));
  for (let i = 0; i < bits.length; i++) if (bits[i]) bytes[i >> 3] |= 1 << (i & 7);
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}
export function unpackCells(text: string | null | undefined, size: number): Uint8Array {
  const bits = new Uint8Array(size);
  if (!text) return bits;
  let raw = "";
  try { raw = atob(text); } catch { return bits; }
  for (let i = 0; i < size; i++) if ((raw.charCodeAt(i >> 3) >> (i & 7)) & 1) bits[i] = 1;
  return bits;
}
