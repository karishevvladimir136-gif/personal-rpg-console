// MERGE_PLAY_2 a1 (owner decision 5 as amended): the painter by task. Pure: the server says which keys it holds
// (presence only), this says who paints and in which order; the picture's row records the model that made it.
// MERGE_ROUND_2 decision 11: Seedream 5.5 over the sketch (fal `bytedance/seedream/v5.5/edit`, the sketch as image 1 and
// the style picture as image 2 — IMAGE_MODELS_PROBE_1 Part A's recipe) paints everything, from above (the region, the
// towns, the battlefield) and at eye level (the scenes, with 3C Way B's depth line), in place of Nano Banana Pro and of
// GPT Image 2.5 Sunburst first; Sunburst, through the app's own OpenAI door, stays the fallback when the server has no fal
// key or the fal call fails.
import type { FalImageModelId } from "./fal-image.ts";
import type { OpenAIImageModelId } from "./openai-image.ts";

export type PainterId = "seedream" | "sunburst";
export type PaintView = "above" | "eye";
export type PaintTask = "scene" | "region" | "town" | "battle";

export const PLACE_PAINTERS = {
  // the probe's Part A: $0.054 a picture (1K, the sketch and the style picture), 22 s, 81/82 things kept
  seedream: { id: "seedream", door: "fal", model: "bytedance/seedream/v5.5/text-to-image" satisfies FalImageModelId, endpoint: "bytedance/seedream/v5.5/edit", label: "Seedream 5.5 edit" },
  // 3C: 1536 × 864, high quality, the sketch + the style picture: $0.039–0.047 a picture as billed.
  sunburst: { id: "sunburst", door: "openai", model: "gpt-image-2.5-sunburst" satisfies OpenAIImageModelId, label: "GPT Image 2.5 Sunburst", width: 1536, height: 864, quality: "high" },
} as const;
/** The painter of the paintings made before MERGE_ROUND_2 decision 11 (a picture row of that make reads as fal's). */
export const LEGACY_FAL_PAINTER_MODEL = "fal-ai/nano-banana-pro";

/** Which way a task is seen: from above (maps, the battlefield) or at eye level (a place's scene). The view picks the
 * prompt (the depth line at eye level); the order of the painters is the same both ways. */
export const PAINT_VIEW: Record<PaintTask, PaintView> = { scene: "eye", region: "above", town: "above", battle: "above" };

const ORDER: readonly PainterId[] = ["seedream", "sunburst"];
const held = (id: PainterId, keys: { fal: boolean; openai: boolean }) => (id === "seedream" ? keys.fal : keys.openai);

/** The painters for a view, first choice first, each kept only when the server holds its key. Empty: no painting (the
 * place stays its (b) render and says nothing). */
export function paintersFor(_view: PaintView, keys: { fal: boolean; openai: boolean }): PainterId[] {
  return ORDER.filter((id) => held(id, keys));
}

/** Which painter a picture's model names (the row records the model that made it). A painting of the fal painter before
 * decision 11 (Nano Banana Pro) reads as fal's: patched by the fal painter of today. */
export function painterOfModel(model: string | null | undefined): PainterId | null {
  if (model === PLACE_PAINTERS.sunburst.model) return "sunburst";
  if (typeof model === "string" && (model === PLACE_PAINTERS.seedream.model || model.startsWith(LEGACY_FAL_PAINTER_MODEL))) return "seedream";
  return null;
}

/** A patch repaints a thing on a finished painting: the painter that made the painting first (its brushwork), the other
 * as the fallback; a painting of unknown make goes by the view. */
export function paintersForPatch(baseModel: string | null | undefined, view: PaintView, keys: { fal: boolean; openai: boolean }): PainterId[] {
  const made = painterOfModel(baseModel);
  const order = paintersFor(view, { fal: true, openai: true });
  const first = made ? [made, ...order.filter((id) => id !== made)] : order;
  return first.filter((id) => held(id, keys));
}
