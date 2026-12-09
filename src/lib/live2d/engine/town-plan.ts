// TOWN_SEED_1 Part 2 (docs/stages/TOWN_SEED_1.md, PLAY_2_FIX_LIST §0 addendum: «the engine plans, the painter colours,
// and nothing on a map comes from anywhere but the plan»): a seeded settlement's street plan, made whole before anything
// is drawn. A street network to the settlement's theme (a ring and a green for a village; a square and a cross of streets
// for a market town; quays, a basin, a railway with sidings and a viaduct for a river port; a grid, works and sidings for
// an industrial town; a wall, gates and a castle hill for a walled city), districts where the seed put them, and a lot for
// every place on a street that fits it (the office by the yard by the basin, the inn on the square, the mines road
// leaving uphill). The plan is what the map reads: every stop's cell is on it, the walker walks its streets
// (`planPath`), the rulers read its grid (four tiles to a ruler square, `REGION_GRID`).
// Deterministic and pure: the same settlement (its id, theme, size and districts) gives the same streets, and the lots
// are taken in the places' stable order, so a place added later never moves an earlier one.
import type { PlaceKind, TownDistrict, TownSide, TownSize, TownTheme } from "../../gameplay/dm-loop/town-detail.ts";
import { REGION_GRID } from "./region-grid.ts";

/** The plan's grid: 80 × 48 tiles over the 320 × 192 map art (4 art pixels a tile, 4 × 4 tiles a ruler square). */
export const PLAN = { cols: 80, rows: 48 } as const;
export const PLAN_VERSION = 1;
const TILES_PER_CELL = PLAN.cols / REGION_GRID.cols;

/** One character a tile. Walkable: street, square, bridge, quay, gate. */
export const TILE = {
  field: ".", hill: "^", water: "~", basin: "b", quay: "q", street: "=", square: "#", rail: "r", viaduct: "v", bridge: "B",
  block: "h", lot: "L", yard: "y", green: "g", wall: "W", gate: "G", works: "w", rock: "R", sand: "s",
} as const;
export type TileName = keyof typeof TILE;
const WALK = new Set<string>([TILE.street, TILE.square, TILE.bridge, TILE.quay, TILE.gate]);
const WET = new Set<string>([TILE.water, TILE.basin]);

export type Rect = { x: number; y: number; w: number; h: number };
export type Tile = { x: number; y: number };
export type PlanDistrict = TownDistrict & { zone: Rect };
/** A place on its lot: the lot's tiles, its door on a street, the centre in map fractions and its ruler square. */
export type PlanLot = { placeId: string; name: string; kind: PlaceKind; district: string; rect: Rect; door: Tile; at: { x: number; y: number }; cell: Tile };
export type TownPlan = {
  v: typeof PLAN_VERSION; theme: TownTheme; size: TownSize; seed: string; cols: number; rows: number;
  /** `rows` strings of `cols` characters (TILE). */
  tiles: string[];
  districts: PlanDistrict[];
  lots: PlanLot[];
  /** The settlement's own square (the party stands here when it is in the settlement itself). */
  square: Tile;
  /** Where the water is: a river across, the sea at an edge, or none. */
  water: "river" | "coast" | null;
};
export type PlanPlace = { id: string; name: string; kind: PlaceKind; district: string | null; near: string | null };
export type PlanInput = { seed: string; theme: TownTheme; size: TownSize; districts: readonly TownDistrict[]; places: readonly PlanPlace[];
  /** The land's water from the settlement's words; a river port always has its river. */
  water?: "river" | "coast" | null };

// --- a small deterministic random -----------------------------------------------------------------------------------
function hash(text: string) { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: string) {
  let a = hash(seed) || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// --- the grid --------------------------------------------------------------------------------------------------------
class Grid {
  readonly cells: string[];
  readonly cols: number;
  readonly rows: number;
  constructor(cols: number, rows: number, fill: string) { this.cols = cols; this.rows = rows; this.cells = new Array(cols * rows).fill(fill); }
  inside(x: number, y: number) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; }
  get(x: number, y: number) { return this.inside(x, y) ? this.cells[y * this.cols + x] : ""; }
  set(x: number, y: number, c: string, over?: (was: string) => boolean) {
    if (!this.inside(x, y)) return;
    const i = y * this.cols + x;
    if (!over || over(this.cells[i])) this.cells[i] = c;
  }
  rect(r: Rect, c: string, over?: (was: string) => boolean) { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.set(x, y, c, over); }
  /** A run from one tile to another of width `w`, four-connected (a step that changes both x and y fills the corner,
   * so a walker never has to cut a diagonal). */
  run(x0: number, y0: number, x1: number, y1: number, c: string, w = 1, over?: (was: string) => boolean) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    let px = x0, py = y0;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / (steps || 1)), y = Math.round(y0 + ((y1 - y0) * i) / (steps || 1));
      if (x !== px && y !== py) for (let k = 0; k < w; k++) for (let j = 0; j < w; j++) this.set(x + k, py + j, c, over);
      for (let k = 0; k < w; k++) for (let j = 0; j < w; j++) this.set(x + k, y + j, c, over);
      px = x; py = y;
    }
  }
  rowsOut() { return Array.from({ length: this.rows }, (_, y) => this.cells.slice(y * this.cols, (y + 1) * this.cols).join("")); }
}
const isOpen = (c: string) => c === TILE.field || c === TILE.hill || c === TILE.green || c === TILE.sand;
const notWater = (c: string) => !WET.has(c) && c !== TILE.rock;
const dry = (c: string) => c !== TILE.water && c !== TILE.basin && c !== TILE.rock && c !== TILE.rail && c !== TILE.viaduct && c !== TILE.bridge;

// --- districts: a side → a zone of the map -----------------------------------------------------------------------------
function zoneOf(side: TownSide, theme: TownTheme, water: TownPlan["water"]): Rect {
  const { cols: W, rows: H } = PLAN;
  const wetBottom = water === "river" || water === "coast";
  switch (side) {
    case "north": return { x: 16, y: 0, w: 48, h: 16 };
    case "uphill": return { x: 8, y: 0, w: 64, h: 14 };
    case "south": return wetBottom ? { x: 14, y: 22, w: 52, h: 12 } : { x: 16, y: 32, w: 48, h: 16 };
    case "east": return { x: 54, y: 8, w: 26, h: 26 };
    case "west": return { x: 0, y: 8, w: 26, h: 26 };
    case "riverside": return water === "river" ? { x: 6, y: 22, w: 68, h: 12 } : water === "coast" ? { x: 4, y: 26, w: 72, h: 10 } : { x: 0, y: 30, w: W, h: 18 };
    case "outskirts": return { x: 0, y: 0, w: W, h: H };
    default: return theme === "river_port" ? { x: 26, y: 12, w: 28, h: 14 } : { x: 26, y: 14, w: 28, h: 20 };
  }
}

// --- the streets, one network per theme ------------------------------------------------------------------------------
type Network = { g: Grid; square: Rect; water: TownPlan["water"]; exits: { side: TownSide; at: Tile }[]; special: Partial<Record<PlaceKind, Rect[]>> };

/** The river across the map: its centre row at each column (a gentle bend), its half width; widening to an estuary at
 * the right edge for a port. */
function riverRows(r: () => number, mid: number, estuary: boolean) {
  const phase = r() * Math.PI * 2, amp = 1.5 + r() * 1.5;
  return Array.from({ length: PLAN.cols }, (_, x) => {
    const centre = Math.round(mid + Math.sin(phase + x / 11) * amp);
    const half = 3 + (estuary && x > 58 ? Math.round((x - 58) / 3.2) : 0);
    return { centre, half };
  });
}
function paintRiver(g: Grid, rows: { centre: number; half: number }[]) {
  rows.forEach(({ centre, half }, x) => { for (let y = centre - half; y <= centre + half; y++) g.set(x, y, TILE.water); });
}
/** Blocks of houses on the open tiles next to streets (a depth of `depth`), inside `area`. */
function fillBlocks(g: Grid, area: Rect, depth: number, r: () => number, density = 1) {
  for (let y = area.y; y < area.y + area.h; y++) for (let x = area.x; x < area.x + area.w; x++) {
    if (!isOpen(g.get(x, y)) || g.get(x, y) === TILE.green) continue;
    let near = false;
    for (let d = 1; d <= depth && !near; d++) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (WALK.has(g.get(x + dx, y + dy)) && g.get(x + dx, y + dy) !== TILE.quay) near = true;
    if (near && r() < density) g.set(x, y, TILE.block);
  }
}
const sizeScale = (size: TownSize) => ({ hamlet: 0.55, small: 0.75, medium: 0.9, large: 1 })[size];

function village(r: () => number, size: TownSize, water: TownPlan["water"]): Network {
  const g = new Grid(PLAN.cols, PLAN.rows, TILE.field);
  const s = sizeScale(size);
  const cx = 40, cy = 23, rx = Math.round(15 * s + 4), ry = Math.round(9 * s + 3);
  if (water === "river") paintRiver(g, riverRows(r, 40, false));
  // The green inside the ring, the ring road round it, a little square on its south side
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d <= 1.08 && d >= 0.78) g.set(x, y, TILE.street, notWater);
    else if (d < 0.78) g.set(x, y, TILE.green, notWater);
  }
  const square: Rect = { x: cx - 3, y: cy + ry - 4, w: 7, h: 3 };
  g.rect(square, TILE.square);
  // Lanes out to the edges: north, south, and east and west (one bends)
  const exits: Network["exits"] = [];
  const lane = (x0: number, y0: number, x1: number, y1: number, side: TownSide) => { g.run(x0, y0, x1, y1, TILE.street, 1, (c) => c !== TILE.square && c !== TILE.green); exits.push({ side, at: { x: Math.min(PLAN.cols - 1, Math.max(0, x1)), y: Math.min(PLAN.rows - 1, Math.max(0, y1)) } }); };
  lane(cx, cy - ry, cx + 3, 0, "north");
  lane(cx, cy + ry, cx - 2, PLAN.rows - 1, "south");
  lane(cx + rx, cy, PLAN.cols - 1, cy - 4, "east");
  lane(cx - rx, cy, 0, cy + 3, "west");
  // Bridges where lanes cross the river
  for (let i = 0; i < g.cells.length; i++) if (g.cells[i] === TILE.water) {
    const x = i % g.cols, y = Math.floor(i / g.cols);
    if ((WALK.has(g.get(x, y - 1)) || g.get(x, y - 1) === TILE.bridge) && WALK.has(g.get(x, y + 4)) ) g.set(x, y, TILE.bridge);
  }
  bridgeRuns(g);
  fillBlocks(g, { x: cx - rx - 6, y: cy - ry - 5, w: 2 * rx + 13, h: 2 * ry + 11 }, 2, r, 0.85);
  return { g, square, water, exits, special: {} };
}

/** Every column where a street running north–south meets water: the water across becomes a bridge, and the street
 * goes on over the far bank. (A quay or a street along the bank never makes one.) */
function bridgeRuns(g: Grid) {
  for (let x = 0; x < g.cols; x++) for (let y = 2; y < g.rows; y++) {
    if (g.get(x, y - 1) !== TILE.street || g.get(x, y - 2) !== TILE.street || !WET.has(g.get(x, y))) continue;
    let end = y;
    while (end < g.rows && WET.has(g.get(x, end))) end++;
    if (end < g.rows && end - y <= 10 && (WALK.has(g.get(x, end)) || isOpen(g.get(x, end)))) {
      for (let k = y; k < end; k++) g.set(x, k, TILE.bridge);
      if (isOpen(g.get(x, end))) g.run(x, end, x, Math.min(g.rows - 1, end + 6), TILE.street, 1, isOpen);
    }
  }
}

function marketTown(r: () => number, size: TownSize, water: TownPlan["water"]): Network {
  const g = new Grid(PLAN.cols, PLAN.rows, TILE.field);
  const s = sizeScale(size);
  if (water === "river") paintRiver(g, riverRows(r, 39, false));
  if (water === "coast") g.rect({ x: 0, y: 40, w: PLAN.cols, h: 8 }, TILE.water);
  const square: Rect = { x: 34, y: 17, w: 12, h: 7 };
  const exits: Network["exits"] = [];
  // The high street east–west through the square, the cross street north–south; back lanes in a loose grid
  g.run(0, 20, PLAN.cols - 1, 20, TILE.street, 1, notWater); exits.push({ side: "west", at: { x: 0, y: 20 } }, { side: "east", at: { x: PLAN.cols - 1, y: 20 } });
  g.run(40, 0, 40, PLAN.rows - 1, TILE.street, 1, notWater); exits.push({ side: "north", at: { x: 40, y: 0 } }, { side: "south", at: { x: 40, y: PLAN.rows - 1 } });
  const span = Math.round(22 * s + 6);
  for (const y of [12, 28, 33]) g.run(40 - span, y, 40 + span, y, TILE.street, 1, notWater);
  for (const x of [40 - span, 28, 52, 40 + span]) g.run(x, 9, x, 34, TILE.street, 1, notWater);
  g.rect(square, TILE.square);
  bridgeRuns(g);
  fillBlocks(g, { x: 40 - span - 3, y: 6, w: 2 * span + 7, h: 31 }, 2, r, 0.95);
  return { g, square, water, exits, special: {} };
}

function riverPort(r: () => number, size: TownSize): Network {
  const g = new Grid(PLAN.cols, PLAN.rows, TILE.field);
  const s = sizeScale(size);
  // The hill to the north (fields on rising ground), the river across the south with its estuary at the east edge
  g.rect({ x: 0, y: 0, w: PLAN.cols, h: 9 }, TILE.hill);
  const rows = riverRows(r, 36, true);
  paintRiver(g, rows);
  const bankTop = (x: number) => rows[x].centre - rows[x].half;
  // The basin cut into the north bank, quays round it, the lock to the river
  const basin: Rect = { x: 20, y: 20, w: 16, h: Math.max(6, bankTop(28) - 22) };
  g.rect({ x: basin.x - 1, y: basin.y - 1, w: basin.w + 2, h: basin.h + 2 }, TILE.quay);
  g.rect(basin, TILE.basin);
  for (let y = basin.y + basin.h; y < bankTop(27) + 1; y++) { g.set(27, y, TILE.basin); g.set(28, y, TILE.basin); g.set(26, y, TILE.quay); g.set(29, y, TILE.quay); }
  // The quays along the north bank and the quay street behind them
  for (let x = 0; x < PLAN.cols - 14; x++) { const t = bankTop(x); g.set(x, t - 1, TILE.quay, (c) => c !== TILE.basin); g.set(x, t - 2, TILE.street, (c) => c !== TILE.basin && c !== TILE.quay); }
  // The town grid on the north bank between the hill and the quays
  const exits: Network["exits"] = [];
  const left = Math.round(40 - 34 * s), right = Math.round(40 + 30 * s);
  for (const y of [11, 16]) g.run(left, y, right, y, TILE.street, 1, (c) => c !== TILE.basin && c !== TILE.quay);
  for (let x = left; x <= right; x += 7) if (x < basin.x - 2 || x > basin.x + basin.w + 1) g.run(x, 11, x, bankTop(x) - 2, TILE.street, 1, (c) => c !== TILE.basin && c !== TILE.quay);
  g.run(left, 16, left, bankTop(left) - 2, TILE.street);
  g.run(basin.x - 2, 11, basin.x - 2, bankTop(basin.x - 2) - 2, TILE.street, 1, (c) => c !== TILE.basin);
  g.run(basin.x + basin.w + 1, 11, basin.x + basin.w + 1, bankTop(basin.x + basin.w + 1) - 2, TILE.street, 1, (c) => c !== TILE.basin);
  // The square: east of the basin, on the high street
  const square: Rect = { x: 44, y: 13, w: 9, h: 6 };
  g.rect(square, TILE.square);
  // The mines road: up the hill from the square's north, winding to the top edge
  let x = 48, y = 11;
  while (y > 0) { g.set(x, y, TILE.street); y--; if (y % 3 === 0) { const dx = r() < 0.5 ? -1 : 1; g.set(x, y, TILE.street); g.set(x + dx, y, TILE.street); x += dx; } }
  g.set(x, 0, TILE.street);
  exits.push({ side: "uphill", at: { x, y: 0 } });
  // The road bridge over the river from the high street's south end, the south-bank lane
  const bx = 58;
  g.run(bx, 16, bx, bankTop(bx) - 1, TILE.street, 1, (c) => c !== TILE.quay);
  let k = bankTop(bx) - 1;
  while (k < PLAN.rows && (WET.has(g.get(bx, k)) || g.get(bx, k) === TILE.quay)) { g.set(bx, k, TILE.bridge); g.set(bx + 1, k, TILE.bridge); k++; }
  g.run(bx, k, bx, PLAN.rows - 1, TILE.street); exits.push({ side: "south", at: { x: bx, y: PLAN.rows - 1 } });
  g.run(bx - 14, k + 3, bx + 10, k + 3, TILE.street, 1, notWater);
  // The railway: in from the west edge, sidings fanning to the basin's west quay, the main line on to the south over a
  // viaduct across the river
  const ry = 18;
  g.run(0, ry, basin.x - 4, ry, TILE.rail, 1, (c) => c !== TILE.basin);
  for (const sy of [ry - 2, ry + 2, ry + 4]) g.run(6, sy, basin.x - 3, sy, TILE.rail, 1, (c) => isOpen(c) || c === TILE.block);
  const yard: Rect = { x: 8, y: ry + 5, w: basin.x - 11, h: Math.max(3, bankTop(12) - ry - 8) };
  g.rect(yard, TILE.yard, (c) => isOpen(c) || c === TILE.block);
  const vx = 70;
  g.run(basin.x - 4, ry, vx, ry, TILE.rail, 1, (c) => isOpen(c) || c === TILE.block);
  for (let yy = ry; yy < PLAN.rows; yy++) g.set(vx, yy, WET.has(g.get(vx, yy)) || g.get(vx, yy) === TILE.quay ? TILE.viaduct : TILE.rail, (c) => c !== TILE.bridge);
  // The rock in the estuary for the lighthouse, reached along a breakwater
  const rock: Rect = { x: PLAN.cols - 5, y: rows[PLAN.cols - 4].centre - 1, w: 3, h: 3 };
  g.rect(rock, TILE.rock);
  g.run(PLAN.cols - 14, bankTop(PLAN.cols - 14) - 1, rock.x, rock.y + 1, TILE.quay);
  bridgeRuns(g);
  fillBlocks(g, { x: left - 2, y: 9, w: right - left + 5, h: 22 }, 2, r, 0.95);
  fillBlocks(g, { x: bx - 16, y: k, w: 30, h: 8 }, 1, r, 0.8);
  return { g, square, water: "river", exits, special: { basin: [{ ...basin }], yard: [yard], lighthouse: [rock],
    bridge: [{ x: bx, y: bankTop(bx), w: 2, h: 2 }], quay: [{ x: 36, y: bankTop(36) - 1, w: 14, h: 1 }] } };
}

function industrialTown(r: () => number, size: TownSize, water: TownPlan["water"]): Network {
  const g = new Grid(PLAN.cols, PLAN.rows, TILE.field);
  const s = sizeScale(size);
  if (water === "river") paintRiver(g, riverRows(r, 42, false));
  const exits: Network["exits"] = [];
  const left = Math.round(40 - 36 * s), right = Math.round(40 + 36 * s);
  // The grid: terraces in long rows (streets every five rows), cross streets every eight columns
  for (let y = 5; y <= 27; y += 5) g.run(left, y, right, y, TILE.street, 1, notWater);
  for (let x = left; x <= right; x += 8) g.run(x, 5, x, 30, TILE.street, 1, notWater);
  g.run(0, 15, PLAN.cols - 1, 15, TILE.street, 1, notWater); exits.push({ side: "west", at: { x: 0, y: 15 } }, { side: "east", at: { x: PLAN.cols - 1, y: 15 } });
  g.run(40, 0, 40, 30, TILE.street); exits.push({ side: "north", at: { x: 40, y: 0 } });
  const square: Rect = { x: 36, y: 13, w: 9, h: 5 };
  g.rect(square, TILE.square);
  // The works along the railway in the south: yards and sheds, sidings into them
  const ry = 34;
  g.run(0, ry, PLAN.cols - 1, ry, TILE.rail, 1, notWater);
  const works: Rect[] = [];
  for (let x = 6; x < PLAN.cols - 10; x += 18) {
    const yard = { x, y: ry - 4, w: 12, h: 3 };
    g.rect(yard, TILE.yard, notWater);
    g.rect({ x: x + 1, y: ry + 2, w: 10, h: 4 }, TILE.works, notWater);
    g.run(x + 2, ry + 1, x + 9, ry + 1, TILE.rail, 1, notWater);
    works.push({ x: x + 1, y: ry + 2, w: 10, h: 4 });
  }
  g.run(40, 30, 40, ry - 1, TILE.street);
  g.rect({ x: 60, y: 6, w: 6, h: 6 }, TILE.green, (c) => c === TILE.field);
  bridgeRuns(g);
  fillBlocks(g, { x: left - 1, y: 3, w: right - left + 3, h: 28 }, 2, r, 1);
  return { g, square, water, exits, special: { works, yard: works.map((w) => ({ x: w.x, y: w.y - 6, w: w.w, h: 3 })) } };
}

function walledCity(r: () => number, size: TownSize, water: TownPlan["water"]): Network {
  const g = new Grid(PLAN.cols, PLAN.rows, TILE.field);
  const s = sizeScale(size);
  if (water === "river") paintRiver(g, riverRows(r, 43, false));
  if (water === "coast") g.rect({ x: 0, y: 42, w: PLAN.cols, h: 6 }, TILE.water);
  const cx = 40, cy = 22, rx = Math.round(24 * s + 6), ry = Math.round(14 * s + 4);
  // The wall: an octagon round the city, gates where the four main streets leave
  const inWall = (x: number, y: number) => { const u = Math.abs(x - cx) / rx, v = Math.abs(y - cy) / ry; return Math.max(u, v, (u + v) * 0.72); };
  for (let y = 0; y < PLAN.rows; y++) for (let x = 0; x < PLAN.cols; x++) { const d = inWall(x, y); if (d >= 0.97 && d <= 1.06) g.set(x, y, TILE.wall, notWater); }
  const square: Rect = { x: cx - 4, y: cy - 2, w: 9, h: 5 };
  const exits: Network["exits"] = [];
  const main = (x1: number, y1: number, side: TownSide) => {
    g.run(cx, cy, x1, y1, TILE.street, 1, (c) => c !== TILE.square && notWater(c));
    exits.push({ side, at: { x: x1, y: y1 } });
  };
  main(cx, 0, "north"); main(cx, PLAN.rows - 1, "south"); main(0, cy, "west"); main(PLAN.cols - 1, cy, "east");
  for (let i = 0; i < g.cells.length; i++) if (g.cells[i] === TILE.street) {
    const x = i % g.cols, y = Math.floor(i / g.cols);
    const d = inWall(x, y);
    if (d >= 0.95 && d <= 1.08) g.set(x, y, TILE.gate);
  }
  // A ring street inside the wall, lanes between
  for (let y = 0; y < PLAN.rows; y++) for (let x = 0; x < PLAN.cols; x++) { const d = inWall(x, y); if (d >= 0.82 && d < 0.9) g.set(x, y, TILE.street, (c) => isOpen(c)); }
  const inside = (c: string, x: number, y: number) => isOpen(c) && inWall(x, y) < 0.86;
  for (const dx of [-14, 14]) for (let y = cy - ry; y <= cy + ry; y++) g.set(cx + dx, y, TILE.street, (c) => inside(c, cx + dx, y));
  for (let x = cx - rx; x <= cx + rx; x++) g.set(x, cy + 7, TILE.street, (c) => inside(c, x, cy + 7));
  g.rect(square, TILE.square);
  // The castle hill in the north of the city
  const castle: Rect = { x: cx + 6, y: cy - ry + 3, w: 8, h: 5 };
  g.rect({ x: castle.x - 2, y: castle.y - 1, w: castle.w + 4, h: castle.h + 2 }, TILE.hill, (c) => isOpen(c));
  bridgeRuns(g);
  fillBlocks(g, { x: cx - rx, y: cy - ry, w: 2 * rx, h: 2 * ry }, 2, () => (inWall(0, 0) ? r() : r()), 1);
  for (let i = 0; i < g.cells.length; i++) if (g.cells[i] === TILE.block && inWall(i % g.cols, Math.floor(i / g.cols)) > 0.93) g.cells[i] = TILE.field;
  return { g, square, water, exits, special: { castle: [castle], gate: components(g, TILE.gate) } };
}

// --- the lots -------------------------------------------------------------------------------------------------------
/** The street tiles that a lot may front, with the house tiles behind each (a lot is 3 × 3 tiles off a street). */
function frontages(g: Grid): { rect: Rect; door: Tile }[] {
  const out: { rect: Rect; door: Tile }[] = [];
  const taken = new Set<number>();
  const free = (rect: Rect) => {
    for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) {
      const c = g.get(x, y);
      if (!(c === TILE.block || isOpen(c) || c === TILE.yard) || taken.has(y * g.cols + x)) return false;
    }
    return true;
  };
  for (let y = 0; y < g.rows; y += 1) for (let x = 0; x < g.cols; x += 1) {
    if (g.get(x, y) !== TILE.street && g.get(x, y) !== TILE.square) continue;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const rect = dy === -1 ? { x: x - 1, y: y - 3, w: 3, h: 3 } : dy === 1 ? { x: x - 1, y: y + 1, w: 3, h: 3 } : dx === -1 ? { x: x - 3, y: y - 1, w: 3, h: 3 } : { x: x + 1, y: y - 1, w: 3, h: 3 };
      if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > g.cols || rect.y + rect.h > g.rows || !free(rect)) continue;
      out.push({ rect, door: { x, y } });
      for (let yy = rect.y; yy < rect.y + rect.h; yy++) for (let xx = rect.x; xx < rect.x + rect.w; xx++) taken.add(yy * g.cols + xx);
    }
  }
  return out;
}
const centreOf = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const inZone = (p: { x: number; y: number }, z: Rect) => p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** The nearest walkable tile to a point (a lot's door when it fronts no street itself). */
function nearestWalk(g: Grid, p: { x: number; y: number }): Tile {
  let best: Tile = { x: Math.round(p.x), y: Math.round(p.y) }, bestD = Infinity;
  for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (WALK.has(g.get(x, y))) { const d = dist(p, { x, y }); if (d < bestD) { bestD = d; best = { x, y }; } }
  return best;
}

/** Every lot's door joins the streets of the square: a door cut off gets a lane to the nearest street that does
 * (over open ground or houses, never water). */
function connectDoors(g: Grid, lots: PlanLot[], square: Rect) {
  const reach = () => {
    const start = { x: Math.round(square.x + square.w / 2), y: Math.round(square.y + square.h / 2) };
    const seen = new Set<number>([start.y * g.cols + start.x]);
    const queue = [start];
    while (queue.length) {
      const at = queue.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = at.x + dx, y = at.y + dy, k = y * g.cols + x;
        if (g.inside(x, y) && !seen.has(k) && WALK.has(g.get(x, y))) { seen.add(k); queue.push({ x, y }); }
      }
    }
    return seen;
  };
  let joined = reach();
  for (const lot of lots) {
    if (joined.has(lot.door.y * g.cols + lot.door.x)) continue;
    let best: Tile | null = null, bestD = Infinity;
    for (const k of joined) { const t = { x: k % g.cols, y: Math.floor(k / g.cols) }, d = Math.abs(t.x - lot.door.x) + Math.abs(t.y - lot.door.y); if (d < bestD) { bestD = d; best = t; } }
    if (!best) continue;
    const lane = (c: string) => isOpen(c) || c === TILE.block || c === TILE.yard || WALK.has(c);
    g.run(lot.door.x, lot.door.y, lot.door.x, best.y, TILE.street, 1, lane);
    g.run(lot.door.x, best.y, best.x, best.y, TILE.street, 1, lane);
    g.set(lot.door.x, lot.door.y, TILE.street, (c) => !WET.has(c) && c !== TILE.rock);
    joined = reach();
  }
}

const NEAR_WATER: readonly PlaceKind[] = ["quay", "dock", "warehouse", "mill", "basin"];
const NEAR_SQUARE: readonly PlaceKind[] = ["inn", "market", "hall", "temple", "bank", "guild", "shop"];
const HIGH: readonly PlaceKind[] = ["castle", "manor", "tower", "temple"];
const INDUSTRY: readonly PlaceKind[] = ["works", "workshop", "smithy", "mill", "station", "office", "warehouse", "yard"];

/** Lays the places on lots, in the order given (stable: a later place never moves an earlier one). */
function placeLots(net: Network, districts: PlanDistrict[], places: readonly PlanPlace[]): PlanLot[] {
  const g = net.g;
  const options = frontages(g);
  const used = new Set<number>();
  const usedSpecial = new Set<string>();
  const lots: PlanLot[] = [];
  const sq = centreOf(net.square);
  const waterTiles: Tile[] = [];
  for (let y = 0; y < g.rows; y += 2) for (let x = 0; x < g.cols; x += 2) if (WET.has(g.get(x, y))) waterTiles.push({ x, y });
  const railTiles: Tile[] = [];
  for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (g.get(x, y) === TILE.rail) railTiles.push({ x, y });
  const nearest = (p: { x: number; y: number }, list: Tile[]) => list.reduce((best, t) => Math.min(best, dist(p, t)), Infinity);
  const districtOf = (key: string | null) => districts.find((d) => d.key === key) ?? districts[0];
  const take = (place: PlanPlace, rect: Rect, door: Tile, district: PlanDistrict) => {
    // the stop stands at the centre of the lot's middle tile — never on the line between two ruler squares
    const m = { x: rect.x + Math.floor((rect.w - 1) / 2), y: rect.y + Math.floor((rect.h - 1) / 2) };
    const lot: PlanLot = { placeId: place.id, name: place.name, kind: place.kind, district: district.key, rect, door,
      at: { x: Number(((m.x + 0.5) / g.cols).toFixed(4)), y: Number(((m.y + 0.5) / g.rows).toFixed(4)) },
      cell: { x: Math.min(REGION_GRID.cols - 1, Math.floor(m.x / TILES_PER_CELL)), y: Math.min(REGION_GRID.rows - 1, Math.floor(m.y / TILES_PER_CELL)) } };
    lots.push(lot);
    return lot;
  };
  const specials = Object.values(net.special).flat().filter((r): r is Rect => !!r);
  const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const special = (kind: PlaceKind): Rect | null => {
    const list = net.special[kind] ?? [];
    for (const [i, rect] of list.entries()) if (!usedSpecial.has(`${kind}:${i}`)) { usedSpecial.add(`${kind}:${i}`); return rect; }
    return null;
  };
  for (const place of places) {
    const district = districtOf(place.district);
    // The settlement's own places: its square, its basin, its bridge, its rock, its gate, a way out at its edge
    if ((place.kind === "square" || (place.kind === "market" && !lots.some((l) => l.kind === "square" || l.kind === "market"))) && !usedSpecial.has("square")) {
      usedSpecial.add("square");
      take(place, net.square, { x: Math.round(sq.x), y: Math.round(sq.y) }, district);
      continue;
    }
    if (place.kind === "road" || (place.kind === "gate" && (net.special.gate?.length ?? 0) > 0)) {
      const exit = net.exits.filter((e) => !usedSpecial.has(`exit:${e.at.x},${e.at.y}`))
        .sort((a, b) => Number(b.side === district.side) - Number(a.side === district.side) || dist(a.at, centreOf(district.zone)) - dist(b.at, centreOf(district.zone)))[0];
      if (exit && place.kind === "gate") {
        // the gate where the way to that side passes the wall
        const gate = (net.special.gate ?? []).map((rect) => ({ rect, d: dist(centreOf(rect), exit.at) })).sort((a, b) => a.d - b.d)[0];
        const wall = gate ? (() => { let best: Tile = exit.at, bestD = Infinity; for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (g.get(x, y) === TILE.gate) { const d = dist({ x, y }, exit.at); if (d < bestD) { bestD = d; best = { x, y }; } } return best; })() : exit.at;
        usedSpecial.add(`exit:${exit.at.x},${exit.at.y}`);
        take(place, { x: wall.x - 1, y: wall.y - 1, w: 3, h: 3 }, wall, district);
        continue;
      }
      if (exit) {
        usedSpecial.add(`exit:${exit.at.x},${exit.at.y}`);
        const rect = { x: Math.max(0, Math.min(g.cols - 2, exit.at.x - 1)), y: Math.max(0, Math.min(g.rows - 2, exit.at.y === 0 ? 0 : exit.at.y - 1)), w: 2, h: 2 };
        take(place, rect, exit.at, district);
        continue;
      }
    }
    // a viaduct (or a «bridge» the seed named a viaduct) stands on the rail's crossing, not on a street lot
    const viaduct = place.kind === "viaduct" || (place.kind === "bridge" && /viaduct|виадук/iu.test(place.name));
    const own = viaduct ? special("viaduct")
      : (["basin", "bridge", "lighthouse", "gate", "castle", "yard", "quay"] as PlaceKind[]).includes(place.kind) ? special(place.kind)
      : place.kind === "works" || place.kind === "mill" ? special("works") : null;
    if (own) { take(place, own, nearestWalk(g, centreOf(own)), district); continue; }
    // A lot on a street: in its district, by the place it stands near, by the square / the water / the rail / the hill
    const near = place.near ? lots.find((l) => l.name.toLocaleLowerCase() === place.near!.toLocaleLowerCase()) : null;
    let best = -1, bestScore = -Infinity;
    options.forEach((option, i) => {
      // never over another place's lot, the square, or a special place (a yard, a basin…) another place may take
      if (used.has(i) || lots.some((l) => overlap(l.rect, option.rect)) || overlap(net.square, option.rect) || specials.some((r) => overlap(r, option.rect))) return;
      const c = centreOf(option.rect);
      let score = inZone(c, district.zone) ? 40 : -dist(c, centreOf(district.zone)) * 0.8;
      if (near) score -= dist(c, centreOf(near.rect)) * 2.2;
      if (NEAR_SQUARE.includes(place.kind)) score -= dist(c, sq) * (place.kind === "inn" || place.kind === "market" ? 1.6 : 0.6);
      if (NEAR_WATER.includes(place.kind) && waterTiles.length) score -= nearest(c, waterTiles) * 1.5;
      if ((INDUSTRY.includes(place.kind) || viaduct) && railTiles.length) score -= nearest(c, railTiles) * (viaduct ? 3 : 1.2);
      if (HIGH.includes(place.kind)) score -= c.y * 0.9;
      // keep lots apart a little, and off the very edge
      for (const l of lots) if (dist(c, centreOf(l.rect)) < 5) score -= 12;
      if (c.x < 3 || c.x > g.cols - 3 || c.y < 2 || c.y > g.rows - 2) score -= 20;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0) continue;
    used.add(best);
    take(place, options[best].rect, options[best].door, district);
  }
  connectDoors(g, lots, net.square);
  // The lots on the grid (a square, a yard or another special place keeps its own tiles)
  const own = new Set(Object.values(net.special).flat().map((rect) => `${rect.x},${rect.y},${rect.w},${rect.h}`));
  for (const lot of lots) if (!own.has(`${lot.rect.x},${lot.rect.y},${lot.rect.w},${lot.rect.h}`) && lot.rect !== net.square && lot.kind !== "road" && lot.kind !== "gate")
    g.rect(lot.rect, TILE.lot, (c) => c !== TILE.square && !WET.has(c) && c !== TILE.rock && c !== TILE.bridge && !WALK.has(c) && c !== TILE.wall && c !== TILE.rail && c !== TILE.viaduct);
  return lots;
}

/** The bounding boxes of the four-connected groups of one kind of tile (largest first). */
function components(g: Grid, c: string): Rect[] {
  const seen = new Set<number>(), out: (Rect & { n: number })[] = [];
  for (let i = 0; i < g.cells.length; i++) {
    if (g.cells[i] !== c || seen.has(i)) continue;
    let x0 = g.cols, y0 = g.rows, x1 = 0, y1 = 0, n = 0;
    const stack = [i];
    seen.add(i);
    while (stack.length) {
      const k = stack.pop()!, x = k % g.cols, y = Math.floor(k / g.cols);
      n++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * g.cols + nx;
        if (g.inside(nx, ny) && g.cells[j] === c && !seen.has(j)) { seen.add(j); stack.push(j); }
      }
    }
    out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
  }
  return out.sort((a, b) => b.n - a.n).map(({ x, y, w, h }) => ({ x, y, w, h }));
}

// --- the plan -------------------------------------------------------------------------------------------------------
const THEME_WATER: Record<TownTheme, TownPlan["water"]> = { village: null, market_town: null, river_port: "river", industrial_town: null, walled_city: null };

/** The settlement's plan: the streets to its theme, the districts' zones, a lot for every place. */
export function planTown(input: PlanInput): TownPlan {
  const water = input.theme === "river_port" ? "river" : input.water ?? THEME_WATER[input.theme];
  const r = rng(`${PLAN_VERSION}:${input.seed}:${input.theme}:${input.size}`);
  const net = input.theme === "village" ? village(r, input.size, water)
    : input.theme === "market_town" ? marketTown(r, input.size, water)
    : input.theme === "river_port" ? riverPort(r, input.size)
    : input.theme === "industrial_town" ? industrialTown(r, input.size, water)
    : walledCity(r, input.size, water);
  if (!net.special.bridge?.length) net.special.bridge = components(net.g, TILE.bridge);
  if (!net.special.quay?.length) net.special.quay = components(net.g, TILE.quay).filter((rect) => rect.w * rect.h >= 3);
  // MERGE_ROUND_2 decision 16: the rail's crossing over the water is the viaduct's own lot
  if (!net.special.viaduct?.length) net.special.viaduct = components(net.g, TILE.viaduct);
  const districts: PlanDistrict[] = (input.districts.length ? input.districts : [{ key: "a", name: "", side: "centre" as TownSide }])
    .map((d) => ({ ...d, zone: zoneOf(d.side, input.theme, net.water) }));
  const lots = placeLots(net, districts, input.places);
  const sq = centreOf(net.square);
  return { v: PLAN_VERSION, theme: input.theme, size: input.size, seed: input.seed, cols: PLAN.cols, rows: PLAN.rows, tiles: net.g.rowsOut(), districts, lots,
    square: { x: Math.round(sq.x), y: Math.round(sq.y) }, water: net.water };
}

export const tileAt = (plan: Pick<TownPlan, "tiles" | "cols" | "rows">, x: number, y: number) => (x >= 0 && y >= 0 && x < plan.cols && y < plan.rows ? plan.tiles[y][x] : "");
export const lotOf = (plan: Pick<TownPlan, "lots">, placeId: string) => plan.lots.find((row) => row.placeId === placeId) ?? null;

/** The walk along the plan's streets between two stops (or the square, `null`): tiles from door to door, breadth-first
 * (fewest tiles; ties to the straighter step). Null when no street joins them. */
export function planPath(plan: TownPlan, fromId: string | null, toId: string | null): Tile[] | null {
  const start = fromId ? lotOf(plan, fromId)?.door : plan.square, goal = toId ? lotOf(plan, toId)?.door : plan.square;
  if (!start || !goal) return null;
  const key = (t: Tile) => t.y * plan.cols + t.x;
  const walkable = (x: number, y: number) => WALK.has(tileAt(plan, x, y)) || (x === goal.x && y === goal.y);
  const came = new Map<number, number>([[key(start), -1]]);
  const queue: Tile[] = [start];
  while (queue.length) {
    const at = queue.shift()!;
    if (at.x === goal.x && at.y === goal.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: at.x + dx, y: at.y + dy };
      if (!walkable(next.x, next.y) || came.has(key(next))) continue;
      came.set(key(next), key(at));
      queue.push(next);
    }
  }
  if (!came.has(key(goal))) return null;
  const path: Tile[] = [];
  for (let k = key(goal); k !== -1; k = came.get(k)!) path.unshift({ x: k % plan.cols, y: Math.floor(k / plan.cols) });
  return path;
}

/** A point along a tile path at a share of its length, in map fractions (tile centres). */
export function pathPoint(plan: Pick<TownPlan, "cols" | "rows">, path: readonly Tile[], share: number): { x: number; y: number } {
  if (!path.length) return { x: 0.5, y: 0.5 };
  const t = Math.max(0, Math.min(1, share)) * (path.length - 1), i = Math.floor(t), f = t - i;
  const a = path[i], b = path[Math.min(path.length - 1, i + 1)];
  return { x: (a.x + (b.x - a.x) * f + 0.5) / plan.cols, y: (a.y + (b.y - a.y) * f + 0.5) / plan.rows };
}

/** The ruler square of a map point (fractions), as the rulers number it. */
export const cellOfPoint = (p: { x: number; y: number }): Tile => ({ x: Math.min(REGION_GRID.cols - 1, Math.max(0, Math.floor(p.x * REGION_GRID.cols))), y: Math.min(REGION_GRID.rows - 1, Math.max(0, Math.floor(p.y * REGION_GRID.rows))) });

/** Whether a plan's walkable tiles all join up (every lot's door reaches the square). */
export function planJoined(plan: TownPlan): { ok: boolean; cut: string[] } {
  const cut = plan.lots.filter((lot) => !planPath(plan, null, lot.placeId)).map((lot) => lot.name);
  return { ok: !cut.length, cut };
}
/** The tile counts of a plan, by name (a test and report aid). */
export function planCounts(plan: TownPlan): Record<TileName, number> {
  const out = Object.fromEntries(Object.keys(TILE).map((name) => [name, 0])) as Record<TileName, number>;
  const byChar = new Map<string, TileName>(Object.entries(TILE).map(([name, c]) => [c, name as TileName]));
  for (const row of plan.tiles) for (const c of row) { const name = byChar.get(c); if (name) out[name]++; }
  return out;
}
export { dry as planDry };
