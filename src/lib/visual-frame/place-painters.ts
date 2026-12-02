// MERGE_PLAY_2 a1 (owner decision 5 as amended): the painter by task. Everything seen from above — the region, the
// towns, the battlefield — is painted by Nano Banana Pro edit (fal); everything at eye level — the scenes by the sketch
// route (3C's Way B) — by GPT Image 2.5 Sunburst through the app's own OpenAI door. Each is the other's fallback when its
// key is absent or its call fails. Pure: the server says which keys it holds (presence only), this says who paints and
// in which order; the picture's row records the model that made it.
import type { FalImageModelId } from "./fal-image.ts";
import type { OpenAIImageModelId } from "./openai-image.ts";

export type PainterId = "nano" | "sunburst";
export type PaintView = "above" | "eye";
export type PaintTask = "scene" | "region" | "town" | "battle";

export const PLACE_PAINTERS = {
  nano: { id: "nano", door: "fal", model: "fal-ai/nano-banana-pro" satisfies FalImageModelId, label: "Nano Banana Pro edit" },
  // 3C: 1536 × 864, high quality, the sketch + the style picture: $0.039–0.047 a picture as billed.
  sunburst: { id: "sunburst", door: "openai", model: "gpt-image-2.5-sunburst" satisfies OpenAIImageModelId, label: "GPT Image 2.5 Sunburst", width: 1536, height: 864, quality: "high" },
} as const;

/** Which way a task is seen: from above (maps, the battlefield) or at eye level (a place's scene). */
export const PAINT_VIEW: Record<PaintTask, PaintView> = { scene: "eye", region: "above", town: "above", battle: "above" };

/** The painters for a view, first choice first, each kept only when the server holds its key. Empty: no painting (the
 * place stays its (b) render and says nothing). */
export function paintersFor(view: PaintView, keys: { fal: boolean; openai: boolean }): PainterId[] {
  const order: PainterId[] = view === "above" ? ["nano", "sunburst"] : ["sunburst", "nano"];
  return order.filter((id) => (id === "nano" ? keys.fal : keys.openai));
}

/** Which painter a picture's model names (the row records the model that made it). */
export function painterOfModel(model: string | null | undefined): PainterId | null {
  if (model === PLACE_PAINTERS.sunburst.model) return "sunburst";
  if (typeof model === "string" && model.startsWith(PLACE_PAINTERS.nano.model)) return "nano";
  return null;
}

/** A patch repaints a thing on a finished painting: the painter that made the painting first (its brushwork), the other
 * as the fallback; a painting of unknown make goes by the view. */
export function paintersForPatch(baseModel: string | null | undefined, view: PaintView, keys: { fal: boolean; openai: boolean }): PainterId[] {
  const made = painterOfModel(baseModel);
  const order = paintersFor(view, { fal: true, openai: true });
  const first = made ? [made, ...order.filter((id) => id !== made)] : order;
  return first.filter((id) => (id === "nano" ? keys.fal : keys.openai));
}
