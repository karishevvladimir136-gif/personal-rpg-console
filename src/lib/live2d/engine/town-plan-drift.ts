// TOWN_SEED_1 Part 3: how far a painting strayed from its plan ($0, pure). For every lot of the plan, the plan's own render
// around the lot (the lot and two tiles round it, as edges) is looked for in the painting within ±10 tiles; the offset of
// the best match (a little in favour of no offset, so a regular grid does not match the next block) is how far the stop's
// place moved — more than two ruler squares (8 tiles) is a fail. The water: each plan tile's painted colour is sorted
// into «water» or «land» by the nearer of the two means the plan's own water and land tiles give; the share of the plan's
// water that stayed water and of the painted water that the plan has (and their overlap, IoU) say whether the river and
// the basin are where the plan put them.
// MERGE_ROUND_2 decision 11: moved here from the stage's script (scripts/town-seed-1/drift.mjs re-exports it) so the app's
// own painter is gated by the same check: a painting over the plan that moves a stop more than two cells (or loses the
// water) fails and the town keeps its plan's render.
import { rasterTownPlan } from "./town-plan-raster.ts";
import { TILE, type TownPlan } from "./town-plan.ts";

export const ART = { width: 320, height: 192, px: 4 } as const;
/** A picture as RGBA rows (any size; the plan's 5 : 3 frame). */
export type DriftPicture = { width: number; height: number; data: ArrayLike<number> };
type Box = { x: number; y: number; w: number; h: number };
export type LotDrift = { name: string; kind: string; cell: { x: number; y: number }; still: number; match: number; moved: { tiles: { x: number; y: number }; cells: number };
  verdict: "kept" | "moved" | "unclear" };
export type PlanDrift = { lots: LotDrift[]; water: { planTiles: number; kept: number; extra: number; iou: number; contrast: number } | null; moved: number; unclear: number; pass: boolean };

/** A picture (RGBA rows) box-averaged to the map art's size. */
export function toArt(picture: DriftPicture): Float32Array {
  const out = new Float32Array(ART.width * ART.height * 3), sx = picture.width / ART.width, sy = picture.height / ART.height;
  for (let y = 0; y < ART.height; y++) for (let x = 0; x < ART.width; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let yy = Math.floor(y * sy); yy < Math.floor((y + 1) * sy); yy++) for (let xx = Math.floor(x * sx); xx < Math.floor((x + 1) * sx); xx++) {
      const i = (yy * picture.width + xx) * 4; r += picture.data[i]; g += picture.data[i + 1]; b += picture.data[i + 2]; n++;
    }
    const o = (y * ART.width + x) * 3; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
  }
  return out;
}
/** The gradient magnitude of the luminance (Sobel), the structure that colours cannot hide. */
function edges(rgb: Float32Array): Float32Array {
  const lum = new Float32Array(ART.width * ART.height), out = new Float32Array(ART.width * ART.height);
  for (let i = 0; i < lum.length; i++) lum[i] = 0.3 * rgb[i * 3] + 0.59 * rgb[i * 3 + 1] + 0.11 * rgb[i * 3 + 2];
  const at = (x: number, y: number) => lum[Math.min(ART.height - 1, Math.max(0, y)) * ART.width + Math.min(ART.width - 1, Math.max(0, x))];
  for (let y = 0; y < ART.height; y++) for (let x = 0; x < ART.width; x++) {
    const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
    const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
    out[y * ART.width + x] = Math.hypot(gx, gy);
  }
  return out;
}
function ncc(a: Float32Array, b: Float32Array, box: Box, dx: number, dy: number) {
  // a shifted window that leaves the picture is no match (its few pixels left would score at random)
  if (box.x + dx < 0 || box.y + dy < 0 || box.x + box.w + dx > ART.width || box.y + box.h + dy > ART.height) return -1;
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
    const xb = x + dx, yb = y + dy;
    if (x < 0 || y < 0 || x >= ART.width || y >= ART.height || xb < 0 || yb < 0 || xb >= ART.width || yb >= ART.height) continue;
    const va = a[y * ART.width + x], vb = b[yb * ART.width + xb];
    sa += va; sb += vb; saa += va * va; sbb += vb * vb; sab += va * vb; n++;
  }
  if (n < 16) return -1;
  const cov = sab - (sa * sb) / n, va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n;
  return va <= 1e-6 || vb <= 1e-6 ? 0 : cov / Math.sqrt(va * vb);
}
const round = (v: number) => Math.round(v * 1000) / 1000;

/** The drift of every lot, and the water's agreement. `painting`: RGBA rows of any size (the plan's 5 : 3 frame). */
export function planDrift(plan: TownPlan, painting: DriftPicture): PlanDrift {
  const planArt = rasterTownPlan(plan, { px: ART.px, style: "map" });
  const planRgb = toArt(planArt), paintRgb = toArt(painting);
  const ea = edges(planRgb), eb = edges(paintRgb);
  const lots: LotDrift[] = plan.lots.map((lot) => {
    const x0 = Math.max(0, (lot.rect.x - 2) * ART.px), y0 = Math.max(0, (lot.rect.y - 2) * ART.px);
    const box = { x: x0, y: y0, w: Math.min(ART.width, (lot.rect.x + lot.rect.w + 2) * ART.px) - x0, h: Math.min(ART.height, (lot.rect.y + lot.rect.h + 2) * ART.px) - y0 };
    const still = ncc(ea, eb, box, 0, 0);
    let best = { dx: 0, dy: 0, score: still, raw: still };
    for (let dy = -40; dy <= 40; dy += 2) for (let dx = -40; dx <= 40; dx += 2) {
      const raw = ncc(ea, eb, box, dx, dy), score = raw - 0.002 * Math.hypot(dx, dy);
      if (score > best.score) best = { dx, dy, score, raw };
    }
    if (still >= 0.45) best = { dx: 0, dy: 0, score: still, raw: still };
    const tiles = { x: best.dx / ART.px, y: best.dy / ART.px };
    const cells = Math.max(Math.abs(tiles.x), Math.abs(tiles.y)) / 4;
    return { name: lot.name, kind: lot.kind, cell: lot.cell, still: round(still), match: round(best.raw), moved: { tiles, cells: round(cells) },
      // the plan's own picture still there at the lot (a strong match without moving) is kept, whatever matches elsewhere
      verdict: still >= 0.45 ? "kept" : best.raw < 0.12 ? "unclear" : cells > 2 ? "moved" : "kept" };
  });
  // the water
  const wet = (c: string) => c === TILE.water || c === TILE.basin;
  const tileMean = (x: number, y: number) => { let r = 0, g = 0, b = 0; for (let yy = y * 4; yy < y * 4 + 4; yy++) for (let xx = x * 4; xx < x * 4 + 4; xx++) { const o = (yy * ART.width + xx) * 3; r += paintRgb[o]; g += paintRgb[o + 1]; b += paintRgb[o + 2]; } return [r / 16, g / 16, b / 16]; };
  const means = { wet: [0, 0, 0, 0], dry: [0, 0, 0, 0] };
  const cells: { wet: boolean; m: number[] }[] = [];
  for (let y = 0; y < plan.rows; y++) for (let x = 0; x < plan.cols; x++) {
    const c = plan.tiles[y][x], m = tileMean(x, y), key = wet(c) ? "wet" : "dry";
    cells.push({ wet: wet(c), m });
    for (let k = 0; k < 3; k++) means[key][k] += m[k];
    means[key][3]++;
  }
  let water: PlanDrift["water"] = null;
  if (means.wet[3] && means.dry[3]) {
    const mw = means.wet.slice(0, 3).map((v) => v / means.wet[3]), md = means.dry.slice(0, 3).map((v) => v / means.dry[3]);
    const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    let both = 0, planOnly = 0, paintOnly = 0;
    for (const cell of cells) { const painted = d(cell.m, mw) < d(cell.m, md); if (cell.wet && painted) both++; else if (cell.wet) planOnly++; else if (painted) paintOnly++; }
    water = { planTiles: means.wet[3], kept: round(both / means.wet[3]), extra: round(paintOnly / Math.max(1, both + paintOnly)), iou: round(both / (both + planOnly + paintOnly)), contrast: round(d(mw, md)) };
  }
  const moved = lots.filter((row) => row.verdict === "moved").length, unclear = lots.filter((row) => row.verdict === "unclear").length;
  return { lots, water, moved, unclear, pass: moved === 0 && (!water || water.iou >= 0.6) };
}
/** The verdict in one line for a failed painting's row (≤ 200 characters). Counts only — never a place's name: a row's
 * error is not the place to carry a town's places. */
export function driftReason(drift: PlanDrift): string {
  const moved = drift.lots.filter((row) => row.verdict === "moved").map((row) => row.moved.cells);
  const why = [moved.length ? `${moved.length} stop(s) moved more than two cells (${moved.join(", ")} cells)` : "",
    drift.water && drift.water.iou < 0.6 ? `water IoU ${drift.water.iou} < 0.6` : ""].filter(Boolean);
  return `drift: ${why.join("; ") || "the plan was not kept"}`.slice(0, 200);
}
