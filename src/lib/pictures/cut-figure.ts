// FIX_FROM_FLAGS_1 Part 2 (flag 1b): TOWN_FILM_1's own cut of a painted figure, moved into the app from
// `scripts/town-film/pictures.mjs` (cutFigure) with its limits — the pocket step included — so that a character's
// painted figure on a keyed ground becomes the cut-out token the scene painting and the maps draw (a soft shadow and a
// name plate under it; the ring with the face only where there is no figure). Pure: bytes in, bytes out; no network.
//
// The steps, as the film made them: cutByKey (the key measured on the border, the ground flooded from it, the fringe
// ring by hue distance) → **the pockets** → binarizeAlpha (128) → fitInteger (CUT_PX square, block mean) → the clear
// margin trimmed, so the picture's foot is the figure's feet.
// The pockets are MASK_COMPOSITE_1's named limit (its report, «The cut-outs»: «magenta pockets enclosed by the figure
// (between arm and coat) are also kept, so they stay pink»): the flood cannot tell a pocket from a magenta scarf. A figure
// painted for a cut wears no key colour (the prompt forbids it), so every key-coloured pixel the flood left is the ground
// seen through a gap; keyMask (the same measure, the same defaults) finds them, they are cleared, and the ring next to them
// is cleared where cutByKey's fringe rule would put it under the 128 threshold (hue within the tolerance, saturation over
// half the floor). A figure with no pocket comes out exactly as tokenEdge gives it. The limits are judged on cutByKey's
// own report, before the pockets are cleared — the rule as set before any call.
import { alphaCounts, binarizeAlpha, contentBox, cutByKey, fitInteger, hsv, hueDistance, keyMask, type KeyCutReport } from "./composite.ts";
import { decodePng, encodePng, type Rgba } from "../live2d/dungeon/server/png.ts";

/** The film's limits on cutByKey's report: the border is the key (≥ 98 %), the fringe ring ≤ 1.5 % of the figure, the
 * key colour kept inside the figure ≤ 0.5 %. */
export const CUT_LIMITS = { borderKeyed: 0.98, fringe: 0.015, keptKeyed: 0.005 } as const;
/** The cut's square, in pixels (the film's). */
export const CUT_PX = 400;

export type CutMeasures = { borderKeyed: number; fringe: number; keptKeyed: number };
export type CutFigureReport = { key: KeyCutReport; pockets: { cleared: number; edge: number }; factor: number; direction: string; figurePx: number;
  measures: CutMeasures; limits: typeof CUT_LIMITS };
export type CutFigure =
  | { ok: boolean; fails: (keyof CutMeasures)[]; png: Uint8Array; width: number; height: number; report: CutFigureReport }
  | { ok: false; reason: string; report: null };

export function cutFigure(png: Uint8Array): CutFigure {
  const raw = decodePng(png);
  if (!raw) return { ok: false, reason: "not a PNG the codec reads", report: null };
  const counts = alphaCounts(raw);
  if (counts.clear + counts.partial > 0) return { ok: false, reason: "the picture came with its own alpha (not a keyed ground)", report: null };
  const keyed = cutByKey(raw), key = keyMask(raw);
  if (!keyed || !key) return { ok: false, reason: "no dominant key on the border", report: null };
  const { width, height } = raw;
  const out: Rgba = { width, height, data: new Uint8Array(keyed.image.data) };
  const cleared = new Uint8Array(width * height);
  let pockets = 0, edge = 0;
  for (let p = 0; p < cleared.length; p++) if (key.keyed[p] && out.data[p * 4 + 3] !== 0) { out.data[p * 4 + 3] = 0; cleared[p] = 1; pockets++; }
  if (pockets) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x, i = p * 4;
    if (cleared[p] || out.data[i + 3] === 0) continue;
    let touches = false;
    for (let dy = -1; dy <= 1 && !touches; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < width && ny < height && cleared[ny * width + nx]) { touches = true; break; }
    }
    if (!touches) continue;
    const px = hsv(raw.data[i], raw.data[i + 1], raw.data[i + 2]);
    if (px.h >= 0 && px.s >= key.options.minSaturation / 2 && hueDistance(px.h, key.hue) < key.options.hueToleranceDeg) { out.data[i + 3] = 0; edge++; }
  }
  const fit = fitInteger(binarizeAlpha(out, 128), CUT_PX, CUT_PX, { sample: "box" });
  const box = fit.content && contentBox(fit.image);
  if (!box) return { ok: false, reason: "nothing left after the cut", report: null };
  const trimmed: Rgba = { width: box.w, height: box.h, data: new Uint8Array(box.w * box.h * 4) };
  for (let y = 0; y < box.h; y++) trimmed.data.set(fit.image.data.subarray(((box.y + y) * fit.image.width + box.x) * 4, ((box.y + y) * fit.image.width + box.x + box.w) * 4), y * box.w * 4);
  const k = keyed.report, figure = width * height - k.removed;
  const measures: CutMeasures = { borderKeyed: k.border.keyed / k.border.pixels, fringe: k.fringe / figure, keptKeyed: k.keptKeyed / figure };
  const fails = (Object.keys(CUT_LIMITS) as (keyof CutMeasures)[]).filter((name) => (name === "borderKeyed" ? measures[name] < CUT_LIMITS[name] : measures[name] > CUT_LIMITS[name]));
  const rounded = Object.fromEntries(Object.entries(measures).map(([name, value]) => [name, Math.round(value * 1e5) / 1e5])) as CutMeasures;
  return { ok: fails.length === 0, fails, png: encodePng(trimmed), width: box.w, height: box.h,
    report: { key: k, pockets: { cleared: pockets, edge }, factor: fit.factor, direction: fit.direction, figurePx: figure, measures: rounded, limits: CUT_LIMITS } };
}

export { FIGURE_SHARE_OF_PICTURE } from "./figure-size.ts";
