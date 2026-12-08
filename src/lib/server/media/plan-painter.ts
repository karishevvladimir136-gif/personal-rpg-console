// TOWN_SEED_1 Part 3: a seeded settlement's map painted over its plan. The structure image is the plan's own render
// (town-plan-raster.ts, the map style at 16 px a tile: 1280 × 768) — rendered here from the campaign's records, never
// taken from the client —, the prompt names the town's theme and its places only (town-plan-paint.ts), and the painter
// is fal's Z-Image Turbo image-to-image at the strength the stage's check set (PLAN_PAINTER.strength), one call through
// fal's queue (runFalQueue: submit, poll, the first image; never a second submit). The caller passes the key.
import type { TownPlan } from "../../live2d/engine/town-plan.ts";
import { rasterTownPlan } from "../../live2d/engine/town-plan-raster.ts";
import { PLAN_PAINTER, planPaintBody, planPaintPrompt, planPaintSeed } from "../../live2d/engine/town-plan-paint.ts";
import { FalImageError, falQueueRoot, referenceDataUrl, runFalQueue, type FalQueueOptions } from "../../visual-frame/fal-image.ts";
import { encodeRgbaPng } from "./png-encode.ts";

export type PlanPainting = { bytes: Uint8Array; contentType: "image/png" | "image/jpeg" | "image/webp"; width: number; height: number; model: string; endpoint: string;
  requestId: string; priceUsdMicros: number; elapsedMs: number; prompt: string };

/** The plan's structure image: its render in the map style at PLAN_PAINTER.px a tile, as a PNG. */
export function planStructure(plan: TownPlan): { width: number; height: number; png: Uint8Array } {
  const picture = rasterTownPlan(plan, { px: PLAN_PAINTER.px, style: "map" });
  return { width: picture.width, height: picture.height, png: encodeRgbaPng(picture.width, picture.height, picture.data) };
}

/** One painting of the plan. `seedText`: what fixes the painter's seed (the map's key: the same plan paints the same way);
 * `prompt`: the plan's prompt when the caller made it already (planPaintPrompt), else made here. */
export async function paintTownPlan(apiKey: string, input: { plan: TownPlan; seedText: string; prompt?: string; styleWords?: string; palette?: string }, options: FalQueueOptions = {}): Promise<PlanPainting> {
  if (!apiKey) throw new FalImageError("not_configured");
  const structure = planStructure(input.plan);
  const prompt = input.prompt ?? planPaintPrompt({ plan: input.plan, styleWords: input.styleWords, palette: input.palette });
  const body = planPaintBody({ prompt, imageUrl: referenceDataUrl({ bytes: structure.png, contentType: "image/png" }), width: structure.width, height: structure.height, seed: planPaintSeed(input.seedText) });
  const made = await runFalQueue(apiKey, { endpoint: PLAN_PAINTER.endpoint, root: falQueueRoot(PLAN_PAINTER.endpoint), body }, options);
  return { bytes: made.bytes, contentType: made.contentType, width: made.width ?? structure.width, height: made.height ?? structure.height, model: PLAN_PAINTER.endpoint,
    endpoint: PLAN_PAINTER.endpoint, requestId: made.requestId, priceUsdMicros: PLAN_PAINTER.priceUsdMicros, elapsedMs: made.elapsedMs, prompt };
}
