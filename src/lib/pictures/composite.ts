// MASK_COMPOSITE_1 Part 1: a picture edited by mask keeps every byte outside it; a cut-out's edge cut by the measured key.
// Ideas learned from Pixel Studio (github.com/alanfrigo/pixel-studio, MIT © 2026 Alan Frigo: `composite_protected`,
// `_key_mask`, `fit_logical`), re-done here in our own TypeScript on our own PNG codec — no code copied (docs/THIRD_PARTY.md).
// Pure functions on `Rgba` (png.ts): no environment, no network, no logging. Every function returns a new picture; none
// changes its input.
//   compositeProtected — the model's answer only inside the mask, the source everywhere else (all four bytes), checked
//                        byte for byte before it returns, with the share of the protected area the model repainted anyway;
//   keyMask / cutByKey — the background by the key hue measured on the border (a circular median), flooded from the border
//                        so a keyed colour inside the figure stays, the fringe ring given alpha by its hue distance;
//   binarizeAlpha / fitInteger — alpha fully on or off; scaling by whole factors only (nearest neighbour), then centred
//                        in the logical size — never a fractional resample.
// The measures the proof uses (changedShare, seamReport) are here too, so the app and the stage read the same numbers.
import type { Rgba } from "../live2d/dungeon/server/png.ts";

export type { Rgba };
export type Box = { x: number; y: number; w: number; h: number };

/** A protected pixel «agrees» when the candidate is within this many levels of the source on every channel. */
export const AGREEMENT_TOLERANCE = 32;
/** Below this share of agreeing protected pixels the model repainted the protected area: a seam at the mask's edge is likely. */
export const AGREEMENT_FLOOR = 0.6;
export const SEAM_WARNING = "the model repainted the protected area; a seam at the mask's edge is likely";
export const EMPTY_MASK_WARNING = "the mask is empty: the output is the source";
export const FULL_MASK_WARNING = "the mask covers the whole picture: nothing is protected";
/** The one small line under an edited picture whose model repainted the protected area (agreement under the floor) or
 * whose composite steps at the mask's edge (seamWarning). Here, not in picture-edit.ts, so a client component can show it
 * without the server's codec. */
export const SEAM_LINE = { en: "the edge may show a seam — redo?", ru: "на краю может быть шов — перерисовать?" } as const;

export type CompositeErrorCode = "geometry_mismatch" | "mask_mismatch" | "protected_changed" | "invalid_image";
export class CompositeError extends Error {
  code: CompositeErrorCode;
  detail: string;
  constructor(code: CompositeErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.code = code;
    this.detail = detail;
  }
}

const sizeOf = (image: Pick<Rgba, "width" | "height">) => `${image.width}×${image.height}`;
function checkImage(image: Rgba, what: string) {
  if (!image || !Number.isSafeInteger(image.width) || !Number.isSafeInteger(image.height) || image.width < 1 || image.height < 1 ||
    !(image.data instanceof Uint8Array) || image.data.length !== image.width * image.height * 4)
    throw new CompositeError("invalid_image", `${what} is not an RGBA picture`);
}
const blank = (width: number, height: number): Rgba => ({ width, height, data: new Uint8Array(width * height * 4) });

// ---- the mask -------------------------------------------------------------------------------------------------------

/** One byte a pixel, 0 or 255: a pixel may change (255) when its grey value — the mean of R, G and B, scaled by its
 * alpha — is at least 128. A grey PNG, a white-on-black PNG and a white-on-transparent PNG all read the same. */
export function binarizeMask(mask: Rgba): Uint8Array {
  checkImage(mask, "the mask");
  const out = new Uint8Array(mask.width * mask.height);
  for (let p = 0, i = 0; p < out.length; p++, i += 4) {
    const value = ((mask.data[i] + mask.data[i + 1] + mask.data[i + 2]) / 3) * (mask.data[i + 3] / 255);
    out[p] = value >= 127.5 ? 255 : 0;
  }
  return out;
}
/** A mask picture (opaque white inside the box, opaque black outside) of the given size; the box in pixels. */
export function boxMask(width: number, height: number, box: Box): Rgba {
  const image = blank(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, inside = x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h ? 255 : 0;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = inside;
    image.data[i + 3] = 255;
  }
  return image;
}
/** The smallest box round the mask's editable pixels; null when the mask is empty. */
export function maskBox(bits: Uint8Array, width: number, height: number): Box | null {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (bits[y * width + x]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// ---- the composite --------------------------------------------------------------------------------------------------

export type CompositeReport = {
  width: number;
  height: number;
  /** Pixels taken from the candidate (the mask's 255). */
  editedPixels: number;
  /** Pixels kept from the source, byte for byte. */
  protectedPixels: number;
  emptyMask: boolean;
  fullMask: boolean;
  /** The share of protected pixels where the candidate is within AGREEMENT_TOLERANCE of the source on every channel
   * (alpha included); null when nothing is protected (a full mask). */
  candidateAgreement: number | null;
  /** True when the agreement is under AGREEMENT_FLOOR: the model repainted what it was not asked to. */
  seamLikely: boolean;
  warnings: string[];
};

/** Throw unless every protected pixel of `out` equals `source` byte for byte (the composite's own promise). */
export function assertProtected(out: Rgba, source: Rgba, bits: Uint8Array) {
  if (out.width !== source.width || out.height !== source.height || bits.length !== source.width * source.height)
    throw new CompositeError("geometry_mismatch", `output ${sizeOf(out)}, source ${sizeOf(source)}`);
  for (let p = 0, i = 0; p < bits.length; p++, i += 4) {
    if (bits[p]) continue;
    if (out.data[i] !== source.data[i] || out.data[i + 1] !== source.data[i + 1] || out.data[i + 2] !== source.data[i + 2] || out.data[i + 3] !== source.data[i + 3])
      throw new CompositeError("protected_changed", `pixel (${p % source.width}, ${Math.floor(p / source.width)}) outside the mask differs from the source`);
  }
}

/** `out = candidate where the mask is 255, else source` — all four bytes, RGB under alpha 0 included —, then the
 * self-check (a protected pixel that differs throws: this function cannot return a picture that broke the promise), and
 * the report. A candidate or a mask of another size throws `geometry_mismatch` naming both sizes: the caller rescales by
 * a whole factor (fitInteger, exactFactor) or rejects the candidate. */
export function compositeProtected(source: Rgba, candidate: Rgba, mask: Rgba): { image: Rgba; report: CompositeReport } {
  checkImage(source, "the source");
  checkImage(candidate, "the candidate");
  checkImage(mask, "the mask");
  if (candidate.width !== source.width || candidate.height !== source.height)
    throw new CompositeError("geometry_mismatch", `candidate ${sizeOf(candidate)}, source ${sizeOf(source)}`);
  if (mask.width !== source.width || mask.height !== source.height)
    throw new CompositeError("mask_mismatch", `mask ${sizeOf(mask)}, source ${sizeOf(source)}`);
  const bits = binarizeMask(mask);
  const out = { width: source.width, height: source.height, data: new Uint8Array(source.data) };
  let edited = 0, kept = 0, agree = 0;
  const s = source.data, c = candidate.data;
  for (let p = 0, i = 0; p < bits.length; p++, i += 4) {
    if (bits[p]) {
      out.data[i] = c[i]; out.data[i + 1] = c[i + 1]; out.data[i + 2] = c[i + 2]; out.data[i + 3] = c[i + 3];
      edited++;
    } else {
      kept++;
      if (Math.abs(c[i] - s[i]) <= AGREEMENT_TOLERANCE && Math.abs(c[i + 1] - s[i + 1]) <= AGREEMENT_TOLERANCE &&
        Math.abs(c[i + 2] - s[i + 2]) <= AGREEMENT_TOLERANCE && Math.abs(c[i + 3] - s[i + 3]) <= AGREEMENT_TOLERANCE) agree++;
    }
  }
  assertProtected(out, source, bits);
  const candidateAgreement = kept ? agree / kept : null;
  const seamLikely = candidateAgreement !== null && candidateAgreement < AGREEMENT_FLOOR;
  const warnings = [...(edited === 0 ? [EMPTY_MASK_WARNING] : []), ...(kept === 0 ? [FULL_MASK_WARNING] : []), ...(seamLikely ? [SEAM_WARNING] : [])];
  return { image: out, report: { width: source.width, height: source.height, editedPixels: edited, protectedPixels: kept, emptyMask: edited === 0, fullMask: kept === 0,
    candidateAgreement, seamLikely, warnings } };
}

/** The whole factor between a candidate and the source: k ≥ 2 when the candidate is exactly k times the source on both
 * sides («down»), or the source k times the candidate («up»); null for the same size or anything off the grid. */
export function exactFactor(candidate: Pick<Rgba, "width" | "height">, source: Pick<Rgba, "width" | "height">): { direction: "down" | "up"; k: number } | null {
  const down = candidate.width / source.width, up = source.width / candidate.width;
  if (Number.isInteger(down) && down >= 2 && candidate.height === source.height * down) return { direction: "down", k: down };
  if (Number.isInteger(up) && up >= 2 && source.height === candidate.height * up) return { direction: "up", k: up };
  return null;
}

/** The source with the mask's region flat in one colour (magenta by default): the guide a model without a mask input
 * takes beside the source, so it knows where to paint. */
export function guideImage(source: Rgba, mask: Rgba, colour: readonly [number, number, number] = [255, 0, 255]): Rgba {
  checkImage(source, "the source");
  if (mask.width !== source.width || mask.height !== source.height) throw new CompositeError("mask_mismatch", `mask ${sizeOf(mask)}, source ${sizeOf(source)}`);
  const bits = binarizeMask(mask);
  const out = { width: source.width, height: source.height, data: new Uint8Array(source.data) };
  for (let p = 0, i = 0; p < bits.length; p++, i += 4) if (bits[p]) { out.data[i] = colour[0]; out.data[i + 1] = colour[1]; out.data[i + 2] = colour[2]; out.data[i + 3] = 255; }
  return out;
}
/** A transparent layer the source's size with a red outline round the mask's box: the markup a model that edits by
 * markup takes. Null when the mask is empty. */
export function markupLayer(mask: Rgba, stroke = 5): Rgba | null {
  const bits = binarizeMask(mask);
  const box = maskBox(bits, mask.width, mask.height);
  if (!box) return null;
  const out = blank(mask.width, mask.height);
  for (let y = Math.max(0, box.y - stroke); y < Math.min(mask.height, box.y + box.h + stroke); y++)
    for (let x = Math.max(0, box.x - stroke); x < Math.min(mask.width, box.x + box.w + stroke); x++) {
      const inner = x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
      if (inner) continue;
      const i = (y * mask.width + x) * 4;
      out.data[i] = 230; out.data[i + 1] = 20; out.data[i + 2] = 20; out.data[i + 3] = 255;
    }
  return out;
}

// ---- the measures (the proof and the row's report) ------------------------------------------------------------------

/** The share of pixels outside (or inside) the mask whose largest RGB channel moved more than `threshold` levels
 * between `a` and `b` (the probe's measure: > 8/255). Sizes must match. */
export function changedShare(a: Rgba, b: Rgba, mask: Rgba, options: { threshold?: number; region?: "outside" | "inside" } = {}) {
  if (a.width !== b.width || a.height !== b.height || mask.width !== a.width || mask.height !== a.height)
    throw new CompositeError("geometry_mismatch", `${sizeOf(a)}, ${sizeOf(b)}, mask ${sizeOf(mask)}`);
  const threshold = options.threshold ?? 8, inside = options.region === "inside";
  const bits = binarizeMask(mask);
  let n = 0, moved = 0;
  for (let p = 0, i = 0; p < bits.length; p++, i += 4) {
    if ((bits[p] !== 0) !== inside) continue;
    n++;
    if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > threshold) moved++;
  }
  return { pixels: n, moved, share: n ? moved / n : 0 };
}

export type SeamReport = { edgePairs: number; seamPairs: number; seamShare: number; boxes: (Box & { pairs: number })[] };
/** Where the composite shows a step at the mask's edge that neither picture has: for each pair of 4-neighbours across the
 * edge (p inside, q outside), the composite's jump is |candidate[p] − source[q]| (its largest RGB channel); the source's own
 * step there is |source[p] − source[q]|. A pair is a seam when the jump is over `jump` levels and over the source's step by
 * more than `excess`. Seam pairs are gathered into boxes (cells of `cell` px joined when they touch) for the sheet's circles. */
export function seamReport(source: Rgba, candidate: Rgba, mask: Rgba, options: { jump?: number; excess?: number; cell?: number } = {}): SeamReport {
  if (candidate.width !== source.width || candidate.height !== source.height || mask.width !== source.width || mask.height !== source.height)
    throw new CompositeError("geometry_mismatch", `candidate ${sizeOf(candidate)}, source ${sizeOf(source)}, mask ${sizeOf(mask)}`);
  const jumpFloor = options.jump ?? 32, excess = options.excess ?? 24, cell = options.cell ?? 24;
  const { width, height } = source, bits = binarizeMask(mask), s = source.data, c = candidate.data;
  const step = (a: Uint8Array, i: number, b: Uint8Array, j: number) => Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]));
  const cols = Math.ceil(width / cell), rows = Math.ceil(height / cell), counts = new Uint32Array(cols * rows);
  let edgePairs = 0, seamPairs = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    if (!bits[p]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const qx = x + dx, qy = y + dy;
      if (qx < 0 || qy < 0 || qx >= width || qy >= height) continue;
      const q = qy * width + qx;
      if (bits[q]) continue;
      edgePairs++;
      const jump = step(c, p * 4, s, q * 4), natural = step(s, p * 4, s, q * 4);
      if (jump > jumpFloor && jump - natural > excess) { seamPairs++; counts[Math.floor(y / cell) * cols + Math.floor(x / cell)]++; }
    }
  }
  // join the cells that hold seam pairs into boxes (8-connected over the cell grid)
  const seen = new Uint8Array(counts.length), boxes: SeamReport["boxes"] = [];
  for (let start = 0; start < counts.length; start++) {
    if (!counts[start] || seen[start]) continue;
    const stack = [start];
    seen[start] = 1;
    let x0 = cols, y0 = rows, x1 = -1, y1 = -1, pairs = 0;
    while (stack.length) {
      const k = stack.pop()!, kx = k % cols, ky = Math.floor(k / cols);
      pairs += counts[k];
      if (kx < x0) x0 = kx; if (kx > x1) x1 = kx; if (ky < y0) y0 = ky; if (ky > y1) y1 = ky;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = kx + dx, ny = ky + dy, n = ny * cols + nx;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen[n] || !counts[n]) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    boxes.push({ x: x0 * cell, y: y0 * cell, w: Math.min(width, (x1 + 1) * cell) - x0 * cell, h: Math.min(height, (y1 + 1) * cell) - y0 * cell, pairs });
  }
  boxes.sort((a, b) => b.pairs - a.pairs);
  return { edgePairs, seamPairs, seamShare: edgePairs ? seamPairs / edgePairs : 0, boxes };
}

/** MERGE_ROUND_4 item 5: the seam line's second trigger — the composite steps at more than this share of the mask's edge
 * pairs (seamReport). MASK_COMPOSITE_1 Part 3 measured GPT Image 2.6's visible seam at 13 % (138 of 1,066 pairs) while
 * its agreement (0.981) stayed far over the floor; Nano Banana 3's and Seedream 5.5's faint ones at 4 % (40, 41): over
 * 10 % flags the first and leaves the others quiet. No feather. */
export const SEAM_SHARE_LIMIT = 0.1;
export const SEAM_EDGE_WARNING = "seam pairs pass 10 % of the mask's edge: a seam at the mask's edge is likely";
/** Whether an edited picture carries the seam line («redo?»): the model repainted the protected area (the composite's
 * agreement under AGREEMENT_FLOOR — `agreement`), or the composite steps at more than SEAM_SHARE_LIMIT of the mask's edge
 * pairs (`edge`). Either one is enough. */
export function seamWarning(composite: Pick<CompositeReport, "seamLikely">, seam: Pick<SeamReport, "edgePairs" | "seamPairs">): { seam: boolean; agreement: boolean; edge: boolean } {
  const edge = seam.edgePairs > 0 && seam.seamPairs / seam.edgePairs > SEAM_SHARE_LIMIT;
  return { seam: composite.seamLikely || edge, agreement: composite.seamLikely, edge };
}

// ---- the measured key -----------------------------------------------------------------------------------------------

/** Hue in degrees (0 red, 120 green, 240 blue; −1 for a grey), saturation and value 0–1. */
export function hsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
  let h = -1;
  if (c > 0) {
    const sector = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
    h = (sector * 60 + 360) % 360;
  }
  return { h, s: max ? c / max : 0, v: max / 255 };
}
/** The distance between two hues on the circle, 0–180. */
export const hueDistance = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** The median of hues on the circle: the hues turned so their mean direction sits at 0, the ordinary median, turned back. */
export function circularMedian(hues: readonly number[]): number {
  if (!hues.length) return -1;
  let sx = 0, sy = 0;
  for (const h of hues) { sx += Math.cos((h * Math.PI) / 180); sy += Math.sin((h * Math.PI) / 180); }
  const mean = ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360;
  const turned = hues.map((h) => ((h - mean + 540) % 360) - 180).sort((a, b) => a - b);
  const mid = turned.length % 2 ? turned[(turned.length - 1) / 2] : (turned[turned.length / 2 - 1] + turned[turned.length / 2]) / 2;
  return (mid + mean + 360) % 360;
}

export type KeyOptions = { hueToleranceDeg?: number; minSaturation?: number; minValue?: number };
export const KEY_DEFAULTS = { hueToleranceDeg: 12, minSaturation: 0.35, minValue: 0.3 } as const;
export type KeyMask = {
  /** The key hue: the circular median hue of the saturated border pixels. */
  hue: number;
  /** One byte a pixel: 1 where the colour is the key's (hue within the tolerance, saturation and value over the floors). */
  keyed: Uint8Array;
  /** Of the border's pixels: how many are saturated, and how many are the key's colour. */
  border: { pixels: number; saturated: number; keyed: number };
  options: Required<KeyOptions>;
};
const keyedPixel = (data: Uint8Array, i: number, hue: number, o: Required<KeyOptions>) => {
  const px = hsv(data[i], data[i + 1], data[i + 2]);
  return px.h >= 0 && px.s >= o.minSaturation && px.v >= o.minValue && hueDistance(px.h, hue) <= o.hueToleranceDeg;
};
/** The background by the measured key: the key hue is the median hue of the saturated pixels on all four edges; fewer
 * than half the border saturated → null («no dominant key»). Pixels with alpha 0 are left out of the measure. */
export function keyMask(image: Rgba, options: KeyOptions = {}): KeyMask | null {
  checkImage(image, "the picture");
  const o = { ...KEY_DEFAULTS, ...options } as Required<KeyOptions>;
  const { width, height, data } = image;
  const border: number[] = [];
  for (let x = 0; x < width; x++) { border.push(x); if (height > 1) border.push((height - 1) * width + x); }
  for (let y = 1; y < height - 1; y++) { border.push(y * width); if (width > 1) border.push(y * width + width - 1); }
  const hues: number[] = [];
  let counted = 0;
  for (const p of border) {
    const i = p * 4;
    if (data[i + 3] === 0) continue;
    counted++;
    const px = hsv(data[i], data[i + 1], data[i + 2]);
    if (px.h >= 0 && px.s >= o.minSaturation && px.v >= o.minValue) hues.push(px.h);
  }
  if (!counted || hues.length * 2 < counted) return null;
  const hue = circularMedian(hues);
  const keyed = new Uint8Array(width * height);
  for (let p = 0; p < keyed.length; p++) keyed[p] = keyedPixel(data, p * 4, hue, o) ? 1 : 0;
  let borderKeyed = 0;
  for (const p of border) if (keyed[p]) borderKeyed++;
  return { hue, keyed, border: { pixels: counted, saturated: hues.length, keyed: borderKeyed }, options: o };
}

export type KeyCutReport = { hue: number; keyedPixels: number; removed: number; keptKeyed: number; fringe: number; border: KeyMask["border"] };
/** The cut-out by the measured key: a flood from the border through keyed (or already clear) pixels sets alpha 0 there —
 * so a keyed colour inside the figure, not joined to the border, survives —, then the one-pixel ring next to what was
 * removed, where its hue is within twice the tolerance of the key, gets alpha by that distance (0 at the key, 255 at
 * twice the tolerance). RGB is never changed. Null when the picture has no dominant key. */
export function cutByKey(image: Rgba, options: KeyOptions = {}): { image: Rgba; report: KeyCutReport } | null {
  const key = keyMask(image, options);
  if (!key) return null;
  const { width, height } = image, o = key.options;
  const out = { width, height, data: new Uint8Array(image.data) };
  const removed = new Uint8Array(width * height);
  const passable = (p: number) => key.keyed[p] === 1 || image.data[p * 4 + 3] === 0;
  const stack: number[] = [];
  const push = (p: number) => { if (!removed[p] && passable(p)) { removed[p] = 1; stack.push(p); } };
  for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1); }
  while (stack.length) {
    const p = stack.pop()!, x = p % width, y = (p - x) / width;
    if (x > 0) push(p - 1);
    if (x < width - 1) push(p + 1);
    if (y > 0) push(p - width);
    if (y < height - 1) push(p + width);
  }
  let removedCount = 0, keyedCount = 0, keptKeyed = 0, fringe = 0;
  for (let p = 0; p < removed.length; p++) {
    if (key.keyed[p]) keyedCount++;
    if (removed[p]) { out.data[p * 4 + 3] = 0; removedCount++; }
    else if (key.keyed[p]) keptKeyed++;
  }
  // the fringe: kept pixels touching a removed one (8-neighbours), their hue near the key's
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    if (removed[p]) continue;
    let touches = false;
    for (let dy = -1; dy <= 1 && !touches; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < width && ny < height && removed[ny * width + nx]) { touches = true; break; }
    }
    if (!touches) continue;
    const i = p * 4, px = hsv(image.data[i], image.data[i + 1], image.data[i + 2]);
    if (px.h < 0 || px.s < o.minSaturation / 2) continue;
    const distance = hueDistance(px.h, key.hue);
    if (distance > 2 * o.hueToleranceDeg) continue;
    out.data[i + 3] = Math.min(out.data[i + 3], Math.round((255 * distance) / (2 * o.hueToleranceDeg)));
    fringe++;
  }
  return { image: out, report: { hue: key.hue, keyedPixels: keyedCount, removed: removedCount, keptKeyed, fringe, border: key.border } };
}

// ---- alpha on or off, whole factors only ----------------------------------------------------------------------------

export type AlphaCounts = { clear: number; partial: number; opaque: number };
export const alphaCounts = (image: Rgba): AlphaCounts => {
  let clear = 0, partial = 0, opaque = 0;
  for (let i = 3; i < image.data.length; i += 4) { const a = image.data[i]; if (a === 0) clear++; else if (a === 255) opaque++; else partial++; }
  return { clear, partial, opaque };
};
/** Alpha fully on (≥ threshold → 255) or off (→ 0); RGB unchanged. */
export function binarizeAlpha(image: Rgba, threshold = 128): Rgba {
  checkImage(image, "the picture");
  const out = { width: image.width, height: image.height, data: new Uint8Array(image.data) };
  for (let i = 3; i < out.data.length; i += 4) out.data[i] = out.data[i] >= threshold ? 255 : 0;
  return out;
}

/** The box round the pixels with any alpha; null when the picture is fully clear. */
export function contentBox(image: Rgba): Box | null {
  let x0 = image.width, y0 = image.height, x1 = -1, y1 = -1;
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) if (image.data[(y * image.width + x) * 4 + 3]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export type FitResult = { image: Rgba; direction: "up" | "down" | "none"; factor: number; content: Box | null };
/** The picture in a logical size by whole factors only: the content (`alpha`: the pixels with any alpha; `whole`: the
 * whole picture) scaled up by the largest whole factor that fits (each pixel repeated), or down by the smallest that fits,
 * then centred in a clear canvas of the logical size. Never a fractional resample. Down, `sample` says how a k × k block
 * becomes one pixel: `nearest` (the default) — the input pixel at the block's centre, no colour made that was not there;
 * `box` — the mean colour of the block's solid pixels (alpha ≥ 128), alpha on when at least half the block is solid, so
 * the edge stays hard (MASK_COMPOSITE_1 Part 3: a painted 1024-px figure picked by centre pixels at k = 16…25 reads as
 * speckle; a block of one colour — pixel art — comes back exactly as `nearest` gives it). */
export function fitInteger(image: Rgba, logicalW: number, logicalH: number, options: { content?: "alpha" | "whole"; sample?: "nearest" | "box" } = {}): FitResult {
  checkImage(image, "the picture");
  if (!Number.isSafeInteger(logicalW) || !Number.isSafeInteger(logicalH) || logicalW < 1 || logicalH < 1)
    throw new CompositeError("invalid_image", `the logical size ${logicalW}×${logicalH} is not whole pixels`);
  const content = options.content === "whole" ? { x: 0, y: 0, w: image.width, h: image.height } : contentBox(image);
  const out = blank(logicalW, logicalH);
  if (!content) return { image: out, direction: "none", factor: 1, content: null };
  let direction: FitResult["direction"] = "none", factor = 1, sw = content.w, sh = content.h;
  let sample = (ox: number, oy: number) => (content.y + oy) * image.width + content.x + ox;
  if (content.w <= logicalW && content.h <= logicalH) {
    const m = Math.max(1, Math.floor(Math.min(logicalW / content.w, logicalH / content.h)));
    if (m > 1) {
      direction = "up"; factor = m; sw = content.w * m; sh = content.h * m;
      sample = (ox, oy) => (content.y + Math.floor(oy / m)) * image.width + content.x + Math.floor(ox / m);
    }
  } else {
    const k = Math.max(Math.ceil(content.w / logicalW), Math.ceil(content.h / logicalH));
    direction = "down"; factor = k; sw = Math.ceil(content.w / k); sh = Math.ceil(content.h / k);
    const half = Math.floor(k / 2);
    sample = (ox, oy) => Math.min(image.height - 1, content.y + oy * k + half) * image.width + Math.min(image.width - 1, content.x + ox * k + half);
  }
  const left = Math.floor((logicalW - sw) / 2), top = Math.floor((logicalH - sh) / 2);
  if (direction === "down" && options.sample === "box") {
    const k = factor;
    for (let oy = 0; oy < sh; oy++) for (let ox = 0; ox < sw; ox++) {
      let r = 0, g = 0, b = 0, solid = 0, cells = 0;
      const yEnd = Math.min(content.y + content.h, content.y + (oy + 1) * k), xEnd = Math.min(content.x + content.w, content.x + (ox + 1) * k);
      for (let y = content.y + oy * k; y < yEnd; y++) for (let x = content.x + ox * k; x < xEnd; x++) {
        const at = (y * image.width + x) * 4;
        cells++;
        if (image.data[at + 3] >= 128) { r += image.data[at]; g += image.data[at + 1]; b += image.data[at + 2]; solid++; }
      }
      if (!solid || solid * 2 < cells) continue;
      const to = ((top + oy) * logicalW + left + ox) * 4;
      out.data[to] = Math.round(r / solid); out.data[to + 1] = Math.round(g / solid); out.data[to + 2] = Math.round(b / solid); out.data[to + 3] = 255;
    }
    return { image: out, direction, factor, content };
  }
  for (let oy = 0; oy < sh; oy++) for (let ox = 0; ox < sw; ox++) {
    const from = sample(ox, oy) * 4, to = ((top + oy) * logicalW + left + ox) * 4;
    out.data[to] = image.data[from]; out.data[to + 1] = image.data[from + 1]; out.data[to + 2] = image.data[from + 2]; out.data[to + 3] = image.data[from + 3];
  }
  return { image: out, direction, factor, content };
}
