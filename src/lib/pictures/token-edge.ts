// MASK_COMPOSITE_1 Part 2: the token cutter's edge. A cut-out that came with its own alpha (Nano Banana 3's transparent
// PNG) has that alpha binarised; a cut-out without one (a model on a keyed ground, Seedream 5.5 on magenta) is cut by the
// key measured on its border first (composite.ts cutByKey). Then the figure is scaled to the token's size by a whole factor
// only (fitInteger, centred), each k × k block averaged over its solid pixels with alpha on or off (`box`: Part 3 showed
// a painted figure picked by centre pixels reads as speckle) — no soft edge, no fractional resample. A picture this cannot read, a
// keyed picture with no dominant key, or one with nothing on it is left as the model gave it (null). Server-side (the PNG
// codec uses node:zlib); pure otherwise.
import { decodePng, encodePng } from "../live2d/dungeon/server/png.ts";
import { alphaCounts, binarizeAlpha, cutByKey, fitInteger, type AlphaCounts, type KeyCutReport } from "./composite.ts";

/** The stored token: TOKEN_EDGE.px square (the 5-ft grid's cell is 40 CSS px; 64 leaves room on a dense screen), alpha
 * on at TOKEN_EDGE.threshold. */
export const TOKEN_EDGE = { px: 64, threshold: 128 } as const;
export type TokenEdgeReport = { way: "alpha" | "key"; before: AlphaCounts; after: AlphaCounts; key: KeyCutReport | null; direction: "up" | "down" | "none"; factor: number; size: number };

export function tokenEdge(png: Uint8Array, options: { px?: number; threshold?: number } = {}): { png: Uint8Array; width: number; height: number; report: TokenEdgeReport } | null {
  const px = options.px ?? TOKEN_EDGE.px, threshold = options.threshold ?? TOKEN_EDGE.threshold;
  const image = decodePng(png);
  if (!image) return null;
  const before = alphaCounts(image);
  const native = before.clear + before.partial > 0;
  const keyed = native ? null : cutByKey(image);
  if (!native && !keyed) return null;
  const hard = binarizeAlpha(keyed ? keyed.image : image, threshold);
  const fit = fitInteger(hard, px, px, { sample: "box" });
  if (!fit.content) return null;
  return { png: encodePng(fit.image), width: px, height: px,
    report: { way: native ? "alpha" : "key", before, after: alphaCounts(fit.image), key: keyed?.report ?? null, direction: fit.direction, factor: fit.factor, size: px } };
}
