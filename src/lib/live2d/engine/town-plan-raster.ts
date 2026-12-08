// TOWN_SEED_1 Part 2: the plan's picture, drawn from the plan alone — the map's (b) render of a seeded settlement, the
// painter's base (Part 3), and what the checks compare a painting with. Pure TypeScript (no GL, no DOM): RGBA rows top
// to bottom, `px` art pixels a tile (4 → the 320 × 192 map art; 16 → 1280 × 768 for the painter).
// `map`: roofs, streets, water and the land as a printed town map. `sketch`: the same plan in flat, even colours (no
// grain), for an image model to paint over without moving anything.
import { TILE, type TownPlan } from "./town-plan.ts";

export type PlanRaster = { width: number; height: number; data: Uint8ClampedArray };
export type PlanRasterMark = { x: number; y: number; ring?: 0 | 1 | 2; dim?: boolean };
export type PlanRasterOptions = {
  px?: number; style?: "map" | "sketch";
  /** The stops' dots (quiet at rest), a hover ring (1) or a picked ring (2). */
  marks?: readonly PlanRasterMark[];
  /** The walker: a small figure at a map point. */
  party?: { x: number; y: number } | null;
  /** Only the marks and the walker, on a clear ground (the layer drawn over a painting). */
  overlayOnly?: boolean;
};

type RGB = [number, number, number];
const hex = (value: string): RGB => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)];
const MAP: Record<string, RGB> = {
  [TILE.field]: hex("#b8ad7a"), [TILE.hill]: hex("#a39467"), [TILE.water]: hex("#4b7791"), [TILE.basin]: hex("#3c6680"), [TILE.quay]: hex("#a89f8a"),
  [TILE.street]: hex("#ddcfa9"), [TILE.square]: hex("#e6d6ab"), [TILE.rail]: hex("#7a7064"), [TILE.viaduct]: hex("#8f8068"), [TILE.bridge]: hex("#b8a07a"),
  [TILE.block]: hex("#9a523c"), [TILE.lot]: hex("#c4813f"), [TILE.yard]: hex("#77705f"), [TILE.green]: hex("#8aa862"), [TILE.wall]: hex("#665a49"),
  [TILE.gate]: hex("#8c7b5e"), [TILE.works]: hex("#5d626a"), [TILE.rock]: hex("#6c6961"), [TILE.sand]: hex("#d4c290"),
};
/** The sketch: one flat colour a kind of ground, apart enough that a painter keeps them apart. */
const SKETCH: Record<string, RGB> = {
  [TILE.field]: hex("#c8c09a"), [TILE.hill]: hex("#b0a37a"), [TILE.water]: hex("#3f7fa6"), [TILE.basin]: hex("#2f6a90"), [TILE.quay]: hex("#bdb5a2"),
  [TILE.street]: hex("#eee6cf"), [TILE.square]: hex("#f4ead0"), [TILE.rail]: hex("#4a4640"), [TILE.viaduct]: hex("#7d6e5a"), [TILE.bridge]: hex("#c9b18a"),
  [TILE.block]: hex("#a85a44"), [TILE.lot]: hex("#d08a3a"), [TILE.yard]: hex("#6e6a60"), [TILE.green]: hex("#86ad5c"), [TILE.wall]: hex("#5e5242"),
  [TILE.gate]: hex("#8a7a5c"), [TILE.works]: hex("#596070"), [TILE.rock]: hex("#6a675e"), [TILE.sand]: hex("#dccb98"),
};
const noise = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const shade = (c: RGB, k: number): RGB => [Math.max(0, Math.min(255, c[0] * k)), Math.max(0, Math.min(255, c[1] * k)), Math.max(0, Math.min(255, c[2] * k))];

export function rasterTownPlan(plan: TownPlan, options: PlanRasterOptions = {}): PlanRaster {
  const px = Math.max(1, Math.round(options.px ?? 4));
  const width = plan.cols * px, height = plan.rows * px;
  const data = new Uint8ClampedArray(width * height * 4);
  const sketch = options.style === "sketch";
  const put = (x: number, y: number, c: RGB, a = 255) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4;
    if (a >= 255) { data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; return; }
    const k = a / 255, was = data[i + 3] / 255, out = k + was * (1 - k);
    for (let j = 0; j < 3; j++) data[i + j] = out ? (c[j] * k + data[i + j] * was * (1 - k)) / out : 0;
    data[i + 3] = out * 255;
  };
  const tile = (x: number, y: number) => (x >= 0 && y >= 0 && x < plan.cols && y < plan.rows ? plan.tiles[y][x] : "");
  if (!options.overlayOnly) {
    for (let ty = 0; ty < plan.rows; ty++) for (let tx = 0; tx < plan.cols; tx++) {
      const c = tile(tx, ty);
      const base = (sketch ? SKETCH : MAP)[c] ?? (sketch ? SKETCH : MAP)[TILE.field];
      for (let sy = 0; sy < px; sy++) for (let sx = 0; sx < px; sx++) {
        const x = tx * px + sx, y = ty * px + sy, u = (sx + 0.5) / px, v = (sy + 0.5) / px;
        let col = base;
        if (!sketch) {
          const n = noise(x, y);
          if (c === TILE.field || c === TILE.hill || c === TILE.green) col = shade(base, 0.93 + n * 0.12);
          if (c === TILE.hill && (x + 2 * y) % 9 === 0) col = shade(base, 0.82);
          if (c === TILE.green && n > 0.86) col = hex("#5f7c3e");
          if (c === TILE.water || c === TILE.basin) col = shade(base, (y + Math.floor(x / 7)) % 6 === 0 && n > 0.4 ? 1.18 : 0.97 + n * 0.05);
          if (c === TILE.square && (x + y) % 3 === 0) col = shade(base, 0.92);
          if (c === TILE.yard && n > 0.8) col = hex("#3b3833");
        }
        // The roofs: each house a 2 × 2-tile roof with a ridge and a seam; the lots one roof with a dark outline
        if (c === TILE.block) {
          const hx = Math.floor(tx / 2), hy = Math.floor(ty / 2), tone = noise(hx, hy);
          const roof = sketch ? base : shade(tone < 0.33 ? hex("#9a523c") : tone < 0.66 ? hex("#a8644a") : hex("#8a6650"), 1);
          const lu = ((tx % 2) + u) / 2, lv = ((ty % 2) + v) / 2;
          col = roof;
          if (!sketch) {
            if (lu < 0.08 || lv < 0.08) col = shade(roof, 0.55);
            else if (Math.abs(lv - 0.5) < 0.06) col = shade(roof, 1.2);
            else if (lv > 0.5) col = shade(roof, 0.86);
          } else if (lu < 0.06 || lv < 0.06) col = shade(roof, 0.75);
        }
        if (c === TILE.lot) {
          const edge = (tile(tx - 1, ty) !== TILE.lot && u < 0.18) || (tile(tx + 1, ty) !== TILE.lot && u > 0.82) || (tile(tx, ty - 1) !== TILE.lot && v < 0.18) || (tile(tx, ty + 1) !== TILE.lot && v > 0.82);
          col = edge ? (sketch ? hex("#5a3414") : hex("#3a2414")) : sketch ? base : shade(base, 0.95 + noise(x, y) * 0.08);
        }
        if (c === TILE.rail) {
          const across = tile(tx - 1, ty) === TILE.rail || tile(tx + 1, ty) === TILE.rail;
          const a = across ? v : u, along = across ? x : y;
          col = (Math.abs(a - 0.3) < 0.08 || Math.abs(a - 0.7) < 0.08) ? hex("#2e2a26") : along % 3 === 0 ? hex("#55493c") : sketch ? base : shade(base, 0.95);
        }
        if (c === TILE.viaduct) {
          const across = tile(tx - 1, ty) === TILE.viaduct || tile(tx + 1, ty) === TILE.viaduct || tile(tx, ty - 1) !== TILE.viaduct;
          const a = across ? u : u;
          col = (a < 0.12 || a > 0.88) ? hex("#4a3f33") : (Math.abs(a - 0.35) < 0.07 || Math.abs(a - 0.65) < 0.07) ? hex("#2e2a26") : base;
        }
        if (c === TILE.bridge) {
          const sideways = tile(tx - 1, ty) === TILE.bridge || tile(tx + 1, ty) === TILE.bridge;
          const a = sideways ? u : u;
          col = (tile(tx - 1, ty) !== TILE.bridge && a < 0.14) || (tile(tx + 1, ty) !== TILE.bridge && a > 0.86) ? hex("#5b4630") : sketch ? base : (y % 2 ? shade(base, 0.92) : base);
        }
        if (c === TILE.wall) col = sketch ? base : ((x + y) % 4 < 2 ? base : shade(base, 0.8));
        if (c === TILE.works) col = sketch ? base : (Math.floor(u * 4) % 2 === 0 ? shade(base, 1.15) : shade(base, 0.85));
        if (c === TILE.quay && !sketch) {
          const wet = (dx: number, dy: number) => { const t = tile(tx + dx, ty + dy); return t === TILE.water || t === TILE.basin; };
          if ((wet(-1, 0) && u < 0.2) || (wet(1, 0) && u > 0.8) || (wet(0, -1) && v < 0.2) || (wet(0, 1) && v > 0.8)) col = hex("#5d574c");
        }
        if (c === TILE.street && !sketch) {
          const open = (dx: number, dy: number) => { const t = tile(tx + dx, ty + dy); return t === TILE.block || t === TILE.lot; };
          if ((open(-1, 0) && u < 0.12) || (open(1, 0) && u > 0.88) || (open(0, -1) && v < 0.12) || (open(0, 1) && v > 0.88)) col = shade(base, 0.8);
        }
        put(x, y, col);
      }
    }
  }
  // A landmark that stands alone is drawn where its lot is, so the map (and a painter over it) shows it there and nowhere
  // else: a lighthouse — a white round tower with a red band — on its rock.
  if (!options.overlayOnly) for (const lot of plan.lots) {
    if (lot.kind !== "lighthouse") continue;
    const cx = lot.at.x * width, cy = lot.at.y * height, r = px * 0.85;
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < r) put(x, y, d < r * 0.45 ? hex("#c0392b") : d < r * 0.7 ? hex("#f4f1e8") : hex("#d8d2c2"));
      else if (d < r + Math.max(1, px / 8)) put(x, y, hex("#3b3530"));
    }
  }
  const s = px / 4; // marks and the walker keep their size in map art pixels
  for (const mark of options.marks ?? []) {
    const cx = mark.x * width, cy = mark.y * height;
    const r = 2.2 * s, ring = mark.ring ? 6.5 * s : 0;
    for (let y = Math.floor(cy - ring - r - 2); y <= cy + ring + r + 2; y++) for (let x = Math.floor(cx - ring - r - 2); x <= cx + ring + r + 2; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (ring && Math.abs(d - ring) < 0.9 * s) put(x, y, mark.ring === 2 ? hex("#f4e9c8") : hex("#e3b74f"));
      if (d < r + 0.9 * s && d >= r) put(x, y, hex("#f1e6c6"), mark.dim ? 170 : 255);
      else if (d < r) put(x, y, mark.dim ? hex("#5a4a36") : hex("#2b1d12"), mark.dim ? 190 : 255);
    }
  }
  if (options.party) {
    // The walker: a small upright figure (head, body), dark with a light rim, feet at the point
    const fx = Math.round(options.party.x * width), fy = Math.round(options.party.y * height);
    const body: [number, number][] = [];
    for (let y = -7; y <= 0; y++) for (let x = -2; x <= 2; x++) {
      const head = y <= -5 && Math.hypot(x, y + 6) <= 1.6, torso = y > -5 && y <= -1 && Math.abs(x) <= 1, legs = y > -1 && (x === -1 || x === 1);
      if (head || torso || legs) body.push([x, y]);
    }
    const set = new Set(body.map(([x, y]) => `${x},${y}`));
    for (const [x, y] of body) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!set.has(`${x + dx},${y + dy}`))
      for (let k = 0; k < s; k++) for (let j = 0; j < s; j++) put(Math.round(fx + (x + dx) * s + k), Math.round(fy + (y + dy) * s + j), hex("#f1e6c6"));
    for (const [x, y] of body) for (let k = 0; k < s; k++) for (let j = 0; j < s; j++) put(Math.round(fx + x * s + k), Math.round(fy + y * s + j), hex("#1f2a33"));
  }
  return { width, height, data };
}

/** The raster's rows bottom to top (a GL texture's order). */
export function flipRows(raster: PlanRaster): Uint8Array {
  const out = new Uint8Array(raster.data.length), row = raster.width * 4;
  for (let y = 0; y < raster.height; y++) out.set(raster.data.subarray(y * row, (y + 1) * row), (raster.height - 1 - y) * row);
  return out;
}
