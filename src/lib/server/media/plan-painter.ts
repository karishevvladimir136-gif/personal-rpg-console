// TOWN_SEED_1 Part 3: a seeded settlement's map painted over its plan. The structure image is the plan's own render
// (town-plan-raster.ts, the map style at 16 px a tile: 1280 × 768) — rendered here from the campaign's records, never
// taken from the client —, the prompt names the town's theme and its places only (town-plan-paint.ts). The caller passes
// the key.
// MERGE_ROUND_2 decision 11: the painter is Seedream 5.5 edit (PLAN_PAINTER) — the plan's render as image 1, the map
// style picture as image 2 when the campaign has one — at the plan's own size, as PNG, one call through fal's queue
// (generateFalImage: submit, poll, the first image; never a second submit), priced as fal bills it (references counted).
// The painting then goes through the same drift check as TOWN_SEED_1's (town-plan-drift.ts): the result carries it and
// the caller fails a painting that moved a stop more than two cells or lost the water. A painting that cannot be read
// (not a PNG this reader takes) fails the check too: what is not measured is not shown.
import type { TownPlan } from "../../live2d/engine/town-plan.ts";
import { rasterTownPlan } from "../../live2d/engine/town-plan-raster.ts";
import { PLAN_PAINTER, planPaintPrompt } from "../../live2d/engine/town-plan-paint.ts";
import { planDrift, type PlanDrift } from "../../live2d/engine/town-plan-drift.ts";
import { decodePng } from "../../live2d/dungeon/server/png.ts";
import { FalImageError, generateFalImage, type FalQueueOptions, type FalReference } from "../../visual-frame/fal-image.ts";
import { encodeRgbaPng } from "./png-encode.ts";

export type PlanPainting = { bytes: Uint8Array; contentType: "image/png" | "image/jpeg" | "image/webp"; width: number; height: number; model: string; endpoint: string;
  requestId: string; priceUsdMicros: number; elapsedMs: number; prompt: string; drift: PlanDrift | null };

/** The plan's structure image: its render in the map style at PLAN_PAINTER.px a tile, as a PNG. */
export function planStructure(plan: TownPlan): { width: number; height: number; png: Uint8Array } {
  const picture = rasterTownPlan(plan, { px: PLAN_PAINTER.px, style: "map" });
  return { width: picture.width, height: picture.height, png: encodeRgbaPng(picture.width, picture.height, picture.data) };
}

/** One painting of the plan, with its drift. `style`: the campaign's map style picture (image 2), when it has one;
 * `prompt`: the plan's prompt when the caller made it already (planPaintPrompt with `styleImage` as `style` is given),
 * else made here. `drift` is null only when the painting could not be read — the caller fails it. */
export async function paintTownPlan(apiKey: string, input: { plan: TownPlan; style?: FalReference | null; prompt?: string; styleWords?: string; palette?: string },
  options: FalQueueOptions = {}): Promise<PlanPainting> {
  if (!apiKey) throw new FalImageError("not_configured");
  const structure = planStructure(input.plan);
  const prompt = input.prompt ?? planPaintPrompt({ plan: input.plan, styleWords: input.styleWords, palette: input.palette, styleImage: Boolean(input.style) });
  const made = await generateFalImage(apiKey, {
    model: PLAN_PAINTER.model, prompt, size: "landscape_16_9", format: "png", imageSize: { width: structure.width, height: structure.height },
    references: [{ bytes: structure.png, contentType: "image/png" }, ...(input.style ? [input.style] : [])],
  }, options);
  const art = made.contentType === "image/png" ? decodePng(made.bytes) : null;
  return { bytes: made.bytes, contentType: made.contentType, width: made.width, height: made.height, model: PLAN_PAINTER.model, endpoint: made.endpoint,
    requestId: made.requestId, priceUsdMicros: made.priceUsdMicros, elapsedMs: made.elapsedMs, prompt, drift: art ? planDrift(input.plan, art) : null };
}
