// WORLD_1 Part 3: the world sheet's public projection made ready for the world chain (world-shader.ts). The sheet's one
// grid (96 × 54) is the ground truth; here it becomes the three small textures the passes read — what each cell is
// (nearest), how the land, the known world and the heights run between cells (smooth), and how far each art pixel lies
// from a river, a road or a sea lane (lines) — and the marks, their click boxes and the lenses' tints.
// Pure: the renderer uploads these, the headless check and the tests read the same numbers.

import type { PublicPlace, PublicWorld } from "../world/sheet-public.ts";
import { TERRAIN_CHARS, TERRAIN_RANK, WILD, type WorldCell, type WorldTerrain } from "../world/sheet.ts";
import type { RectLayout } from "./view.ts";

/** The world's art: 16:9, a cell of the sheet a little over three art pixels. */
export const WORLD_ART = { width: 320, height: 180 } as const;
export const TERRAIN_CLASS: Record<WorldTerrain, number> = { sea: 0, lake: 1, plain: 2, hills: 3, mountain: 4, forest: 5, desert: 6, marsh: 7 };
export const MAX_WORLD_MARKS = 40;
/** One grid, many lenses (Part 1): the land as it is, the realms told apart, how dangerous each realm's roads are. */
export const WORLD_LENSES = ["land", "realms", "danger"] as const;
export type WorldLens = (typeof WORLD_LENSES)[number];

export type WorldFields = {
  cols: number; rows: number;
  /** RGBA a cell: R terrain class × 32, G realm index × 32 (0: no realm), B 0, A 255. Read nearest. */
  cells: Uint8Array;
  /** RGBA a cell: R land (255) or water (0), G how well known (255 known … 0 unknown), B height (rank / 3), A the shore
   * (255 on land, then 60 less each cell out to sea, to 15). Read smooth. */
  smooth: Uint8Array;
  /** RGBA an art pixel: R river, G road, B sea lane — 255 on the line falling to 0 about three pixels off; A 255. */
  lines: Uint8Array;
};

const terrainOf = (world: Pick<PublicWorld, "grid">, c: number, r: number): WorldTerrain => TERRAIN_CHARS[world.grid.terrain[r]?.[c] ?? "~"] ?? "sea";
export const realmIndex = (world: Pick<PublicWorld, "realms">, id: string | null) => (id && id !== WILD ? world.realms.findIndex((row) => row.id === id) + 1 : 0);

/** A cell's centre on the art, in art pixels. */
export const cellToArt = (cell: WorldCell, grid: { cols: number; rows: number }) => ({ x: ((cell.c + 0.5) / grid.cols) * WORLD_ART.width, y: ((cell.r + 0.5) / grid.rows) * WORLD_ART.height });

/** Corner-cutting (Chaikin), twice: a path of cell centres becomes a line that bends instead of stepping. */
export function smoothPath(points: readonly { x: number; y: number }[], rounds = 2): { x: number; y: number }[] {
  let line = [...points];
  for (let n = 0; n < rounds && line.length > 2; n++) {
    const next = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

/** How far the known world reaches from what everyone knows of, in cells: a known place, the party's own region, a road
 * between known places. Past it the map fades into fog over a few cells. */
const KNOWN_REACH = { place: 7, capital: 10, party: 9, road: 3, fade: 4 } as const;

/** Each cell's knowledge, 0..1: 1 inside the known world, falling to 0 over `fade` cells beyond it. */
export function knownField(world: PublicWorld): Float32Array {
  const { cols, rows } = world.grid;
  const seeds: { c: number; r: number; reach: number }[] = [];
  for (const place of world.places) if (place.knowledge !== "rumoured") seeds.push({ ...place.cell, reach: place.kind === "capital" ? KNOWN_REACH.capital : KNOWN_REACH.place });
  seeds.push({ ...world.party.cell, reach: KNOWN_REACH.party });
  for (const road of world.roads) road.path.forEach((cell, i) => { if (i % 2 === 0) seeds.push({ ...cell, reach: KNOWN_REACH.road }); });
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let best = Infinity;
    for (const seed of seeds) { const d = Math.hypot(seed.c - c, seed.r - r) - seed.reach; if (d < best) best = d; }
    out[r * cols + c] = Math.min(1, Math.max(0, 1 - best / KNOWN_REACH.fade));
  }
  return out;
}

/** The three textures of a world. */
export function worldFields(world: PublicWorld): WorldFields {
  const { cols, rows } = world.grid;
  const cells = new Uint8Array(cols * rows * 4), smooth = new Uint8Array(cols * rows * 4);
  const known = knownField(world);
  // how many cells out to sea each cell lies (0 on land), four at most: the shelf's bands
  const out = new Uint8Array(cols * rows).fill(4);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (TERRAIN_RANK[terrainOf(world, c, r)] > 0) out[r * cols + c] = 0;
  for (let step = 1; step < 4; step++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (out[r * cols + c] < step) continue;
    let near = false;
    for (let dr = -1; dr <= 1 && !near; dr++) for (let dc = -1; dc <= 1 && !near; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < rows && cc < cols && out[rr * cols + cc] === step - 1) near = true;
    }
    if (near) out[r * cols + c] = step;
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const terrain = terrainOf(world, c, r), at = (r * cols + c) * 4;
    cells.set([TERRAIN_CLASS[terrain] * 32, realmIndex(world, world.grid.realms[r]?.[c] ?? WILD) * 32, 0, 255], at);
    smooth.set([TERRAIN_RANK[terrain] > 0 ? 255 : 0, Math.round(known[r * cols + c] * 255), Math.round((TERRAIN_RANK[terrain] / 3) * 255), 255 - out[r * cols + c] * 60], at);
  }
  const lines = new Uint8Array(WORLD_ART.width * WORLD_ART.height * 4);
  for (let i = 3; i < lines.length; i += 4) lines[i] = 255;
  /** A line laid into one channel: each pixel keeps the strongest value; `width` — the half-width in art pixels along it. */
  const lay = (channel: 0 | 1 | 2, points: readonly { x: number; y: number }[], width: (t: number) => number) => {
    const reach = 3;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1], w = width(i / Math.max(1, points.length - 2));
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - reach - w)), x1 = Math.min(WORLD_ART.width - 1, Math.ceil(Math.max(a.x, b.x) + reach + w));
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - reach - w)), y1 = Math.min(WORLD_ART.height - 1, Math.ceil(Math.max(a.y, b.y) + reach + w));
      const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1e-6;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
        const d = Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
        const value = Math.round(Math.max(0, Math.min(1, 1 - Math.max(0, d - w) / reach)) * 255);
        const at = (y * WORLD_ART.width + x) * 4 + channel;
        if (value > lines[at]) lines[at] = value;
      }
    }
  };
  // a river widens from its source to its mouth; a road and a sea lane keep one width
  for (const river of world.rivers) lay(0, smoothPath(river.path.map((cell) => cellToArt(cell, world.grid))), (t) => 0.1 + t * 0.9);
  for (const road of world.roads) lay(road.sea ? 2 : 1, smoothPath(road.path.map((cell) => cellToArt(cell, world.grid))), () => 0.2);
  return { cols, rows, cells, smooth, lines };
}

/** A mark of the world: a capital, a town or a site at its cell, with what a click on it writes. */
export type WorldMark = { key: string; name: string; rank: 0 | 1 | 2; knowledge: PublicPlace["knowledge"]; x: number; y: number; realmId: string | null; locationId: string | null; line: string };
const RANK: Record<PublicPlace["kind"], 0 | 1 | 2> = { capital: 0, town: 1, site: 2 };
/** The marks by rank (capitals first: they are drawn last and labelled first), each at its cell's centre, 0..1. */
export function worldMarks(world: PublicWorld): WorldMark[] {
  return world.places.map((place) => ({ key: place.id, name: place.name, rank: RANK[place.kind], knowledge: place.knowledge, x: (place.cell.c + 0.5) / world.grid.cols, y: (place.cell.r + 0.5) / world.grid.rows,
    realmId: place.realmId, locationId: place.locationId, line: place.line })).sort((a, b) => a.rank - b.rank).slice(0, MAX_WORLD_MARKS);
}

/** The party's region on the world, 0..1: the box the zoom falls into. */
export function worldBox(world: Pick<PublicWorld, "party" | "grid">): { x: number; y: number; w: number; h: number } {
  const { box } = world.party, { cols, rows } = world.grid;
  return { x: box.c / cols, y: box.r / rows, w: box.w / cols, h: box.h / rows };
}

export type WorldPick = { key: string; left: number; top: number; width: number; height: number };
/** Where each mark can be clicked, in CSS pixels: its drawn size, never under 22 px. */
export function worldPicks(marks: readonly WorldMark[], rect: RectLayout): WorldPick[] {
  const scale = rect.w / WORLD_ART.width / rect.dpr;
  return marks.map((mark) => {
    const size = Math.max(22, (mark.rank === 0 ? 9 : 7) * scale);
    return { key: mark.key, left: (rect.x + mark.x * rect.w) / rect.dpr - size / 2, top: (rect.y + mark.y * rect.h) / rect.dpr - size / 2, width: size, height: size };
  });
}

/** Where a realm's name goes: the middle of its widest stretch of cells, and how many cells wide that stretch is. */
export function realmLabels(world: PublicWorld): { key: string; text: string; x: number; y: number; span: number }[] {
  const { cols, rows } = world.grid;
  return world.realms.flatMap((realm) => {
    let best = { span: 0, c: 0, r: 0 }, sumR = 0, count = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (world.grid.realms[r][c] === realm.id) { sumR += r; count++; }
    if (!count) return [];
    const middle = sumR / count;
    for (let r = 0; r < rows; r++) {
      let run = 0;
      for (let c = 0; c <= cols; c++) {
        if (c < cols && world.grid.realms[r][c] === realm.id) { run++; continue; }
        // the widest run, the rows near the realm's middle preferred
        const score = run - Math.abs(r - middle) * 0.6;
        if (run > 0 && score > best.span - Math.abs(best.r - middle) * 0.6) best = { span: run, c: c - run / 2, r };
        run = 0;
      }
    }
    return [{ key: `realm:${realm.id}`, text: realm.name, x: best.c / cols, y: (best.r + 0.5) / rows, span: best.span }];
  });
}

type Rgb = [number, number, number];
/** The realms' tints for a lens, by realm index (0 unused): muted, so the land shows through (Part 1: a faint tint). */
const REALM_HUES: Rgb[] = [[0.74, 0.42, 0.60], [0.86, 0.66, 0.34], [0.42, 0.62, 0.80], [0.62, 0.74, 0.40], [0.82, 0.46, 0.34], [0.40, 0.70, 0.66], [0.80, 0.74, 0.52]];
const PERIL_HUES: Record<PublicWorld["realms"][number]["peril"], Rgb> = { calm: [0.56, 0.74, 0.46], uneasy: [0.86, 0.68, 0.34], dangerous: [0.78, 0.30, 0.26] };
export function lensTints(world: PublicWorld, lens: WorldLens): { tints: Float32Array; amount: number } {
  const tints = new Float32Array(8 * 3);
  world.realms.slice(0, 7).forEach((realm, i) => tints.set(lens === "danger" ? PERIL_HUES[realm.peril] : REALM_HUES[i % REALM_HUES.length], (i + 1) * 3));
  return { tints, amount: lens === "land" ? 0.14 : 0.5 };
}

/** Two plain-land cells to look at, 0..1: one nobody knows (under the fog) and one everyone knows — the farthest such
 * cells from any mark, so a mark never sits on them. Null when the world has no such cell. */
export function fogProbe(world: PublicWorld): { fog: { x: number; y: number } | null; clear: { x: number; y: number } | null } {
  const { cols, rows } = world.grid, known = knownField(world);
  const best: { fog: { c: number; r: number; d: number } | null; clear: { c: number; r: number; d: number } | null } = { fog: null, clear: null };
  for (let r = 2; r < rows - 2; r++) for (let c = 2; c < cols - 2; c++) {
    const value = known[r * cols + c], kind = value <= 0 ? "fog" : value >= 1 ? "clear" : null;
    if (!kind) continue;
    // plain all round, away from the lines and the marks
    let plain = true;
    for (let dr = -1; dr <= 1 && plain; dr++) for (let dc = -1; dc <= 1; dc++) if (terrainOf(world, c + dc, r + dr) !== "plain" || (known[(r + dr) * cols + c + dc] <= 0) !== (value <= 0)) { plain = false; break; }
    if (!plain) continue;
    let d = Infinity;
    for (const place of world.places) d = Math.min(d, Math.hypot(place.cell.c - c, place.cell.r - r));
    for (const line of [...world.rivers, ...world.roads]) for (const cell of line.path) d = Math.min(d, Math.hypot(cell.c - c, cell.r - r));
    d = Math.min(d, Math.hypot(world.party.cell.c - c, world.party.cell.r - r) - 3);
    if (!best[kind] || d > best[kind].d) best[kind] = { c, r, d };
  }
  const at = (cell: { c: number; r: number } | null) => (cell ? { x: (cell.c + 0.5) / cols, y: (cell.r + 0.5) / rows } : null);
  return { fog: at(best.fog), clear: at(best.clear) };
}
