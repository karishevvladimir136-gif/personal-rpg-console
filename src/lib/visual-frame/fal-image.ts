// fal.ai image adapter for subject pictures, anchors and live frames. Pure: the
// caller passes the key; nothing here reads the environment, logs, or returns
// provider URLs, prompts or keys to a client.
// Prices verified 2026-10-15 on fal.ai model pages (pro, flash):
//   fal-ai/flux-2-pro   — $0.03 for the first megapixel, $0.015 per extra megapixel (rounded up)
//   fal-ai/flux-2/flash — $0.005 per megapixel
// FLUX.2 [klein] list prices (Stage V, 2026-10-15): the fal model pages were not
// reachable from the cloud VM; the Black Forest Labs pricing guide lists 4B at
// $0.014 for the first megapixel + $0.001 per extra one and 9B at $0.015 + $0.002,
// and a third-party index lists fal at $0.016 per 1024×1024 image for klein 4B.
// The adapter counts the higher figure so a budget guard never under-counts.
// A megapixel here is 1024×1024 pixels (fal: "a 1024x1024 image costs $0.03").
// Endpoint IDs and request fields were confirmed on 2026-10-15 against the
// queue's own validation replies (empty bodies, rejected before any generation):
// text-to-image `fal-ai/flux-2/klein/4b`, `/9b`, `fal-ai/flux-2/flash`; with
// reference pictures (`image_urls`) `fal-ai/flux-2/klein/4b/edit`, `/9b/edit`,
// `fal-ai/flux-2/flash/edit`, `fal-ai/flux-2-pro/edit`.
// Picture-model bake-off (2026-10-17, docs/runs/pictures-*): endpoints and fields of
// the newer models confirmed the same way (the worker's validation reply names
// every field and its allowed values; nothing was generated): Nano Banana Pro and
// Nano Banana 2 (`fal-ai/nano-banana-pro[/edit]`, `fal-ai/nano-banana-2[/edit]`:
// aspect_ratio + resolution), Seedream 5.0 Pro (`bytedance/seedream/v5/pro/
// text-to-image|edit`: image_size, no seed), FLUX 3 (`blackforestlabs/flux-3/
// text-to-image|edit-image`: aspect_ratio + resolution, no seed) and Qwen-Image 3
// (`fal-ai/qwen-image-3/text-to-image|edit`; fal has no separate «Pro» path), and
// Grok Imagine (`xai/grok-imagine-image[/edit]`: aspect_ratio + resolution 1k|2k, no seed;
// no confirmed fal price, counted at $0.04).
// Their prices come from fal's pricing page as quoted by search results (the page
// itself is outside the VM's network list): Nano Banana Pro $0.15 per image up to
// 2K; Seedream 5.0 Pro $0.0675 per image up to 1536² plus $0.0045 per reference
// after the first; FLUX 3 $0.024 per megapixel. Nano Banana 2 and Qwen-Image 3 had
// no confirmed fal price; they are counted high ($0.08, $0.04) so a guard never
// under-counts. Whether fal bills the input megapixels of a FLUX edit was not
// confirmed then; the app's price left them out, the bake-off guard counted each
// reference as one extra megapixel (settled by MERGE_ROUND_2 decision 11, below).
// MERGE_ROUND_2 decision 11 (PICTURE_COMPOSER_1's ask): the ledger prices a picture as fal bills it, references
// included — the rules below are fal's model pages as read on 2026-12-08 (docs/runs/merge-round-2/painter/NOTICE.md):
//   FLUX.2 [klein] 9B  — «$0.006 per megapixel»; edit «$0.011 per megapixel of input and output. Input images will be
//                        resized to 1MP.» (a 1024×1024 output with one input: $0.022)
//   FLUX.2 [klein] 4B  — «$0.005 per megapixel»; edit «$0.01 per megapixel» (inputs counted as on 9B: counted high)
//   FLUX.2 [flash]     — «$0.005 per megapixel»; edit «$0.005 per megapixel of input and output … resized to 1MP»
//   FLUX.2 [pro] edit  — «$0.03 for the first megapixel of output, plus $0.015 per extra megapixel of input and output,
//                        rounded up to the nearest megapixel» (inputs at their own size: each counted as one megapixel,
//                        the app's references being pictures of about a megapixel)
//   FLUX 3             — «$0.048 at 1K … per image … the number of reference images (up to 10) do not change it»
//   Grok Imagine       — «$0.02 per image»; edit «$0.022 per image ($0.02 for image output + $0.002 for image input)»
//   Seedream 5.5       — «Each output costs $0.03 at 1K or 1.5K, $0.0525 at 2K, or $0.1185 at 4K, plus $0.012 per input
//                        image per output. For custom dimensions, the output rate is $0.03 up to and including 2,601,123
//                        pixels, $0.0525 up to and including 4,624,220 pixels, and $0.1185 up to and including 8,294,400»
//   Nano Banana 3      — «Billing is based on token usage at $1 per unit … output image tokens cost $35.294 per million
//                        tokens»: no list price per picture; the app records fal's billed units (x-fal-billable-units)
//                        when the reply carries them, else a high estimate.
// fal's megapixel is 1024 × 1024 («a 1024x1024 image will cost $0.03 … a 1920x1080 image will cost $0.045»); output
// megapixels are rounded up as the FLUX.2 [pro] page says (klein's and flash's pages say nothing of rounding: counted
// high). Nano Banana Pro / 2 and Seedream 5.0 Pro are per picture as before (their references are not billed, or as the
// page says). The same function prices the composer's button and the job's ledger row, so the two stay equal.

export type FalModelFamily = "flux2" | "flux3" | "nano-banana" | "seedream" | "qwen" | "grok";
export const FAL_IMAGE_MODELS = [
  {
    id: "fal-ai/flux-2-pro",
    label: "FLUX.2 [pro]",
    family: "flux2",
    pricing: "megapixel",
    firstMegapixelUsdMicros: 30_000,
    extraMegapixelUsdMicros: 15_000,
    editFirstMegapixelUsdMicros: 30_000,
    editExtraMegapixelUsdMicros: 15_000,
    formats: ["jpeg", "png"],
    editEndpoint: "fal-ai/flux-2-pro/edit",
    maxReferences: 6,
    tier: "quality",
    note: { ru: "лучшее качество; портреты, места, имущество, ключевые кадры", en: "best quality; portraits, places, holdings, key frames" },
  },
  {
    id: "fal-ai/flux-2/flash",
    label: "FLUX.2 [flash]",
    family: "flux2",
    pricing: "megapixel",
    firstMegapixelUsdMicros: 5_000,
    extraMegapixelUsdMicros: 5_000,
    editFirstMegapixelUsdMicros: 5_000,
    editExtraMegapixelUsdMicros: 5_000,
    formats: ["jpeg", "png", "webp"],
    editEndpoint: "fal-ai/flux-2/flash/edit",
    maxReferences: 4,
    tier: "fast",
    note: { ru: "быстро и дёшево; значки предметов, кадры", en: "fast and cheap; item icons, frames" },
  },
  {
    id: "fal-ai/flux-2/klein/4b",
    label: "FLUX.2 [klein] 4B",
    family: "flux2",
    pricing: "megapixel",
    firstMegapixelUsdMicros: 5_000,
    extraMegapixelUsdMicros: 5_000,
    editFirstMegapixelUsdMicros: 10_000,
    editExtraMegapixelUsdMicros: 10_000,
    formats: ["jpeg", "png", "webp"],
    editEndpoint: "fal-ai/flux-2/klein/4b/edit",
    maxReferences: 4,
    tier: "fast",
    note: { ru: "самый быстрый; живые кадры", en: "fastest; live frames" },
  },
  {
    id: "fal-ai/flux-2/klein/9b",
    label: "FLUX.2 [klein] 9B",
    family: "flux2",
    pricing: "megapixel",
    firstMegapixelUsdMicros: 6_000,
    extraMegapixelUsdMicros: 6_000,
    editFirstMegapixelUsdMicros: 11_000,
    editExtraMegapixelUsdMicros: 11_000,
    formats: ["jpeg", "png", "webp"],
    editEndpoint: "fal-ai/flux-2/klein/9b/edit",
    maxReferences: 4,
    tier: "fast",
    note: { ru: "быстрый, точнее держит референсы; живые кадры и анкеры", en: "fast, holds references better; live frames and anchors" },
  },
  {
    id: "fal-ai/nano-banana-pro",
    label: "Nano Banana Pro",
    family: "nano-banana",
    pricing: "image",
    firstMegapixelUsdMicros: 150_000,
    extraMegapixelUsdMicros: 0,
    formats: ["jpeg", "png", "webp"],
    editEndpoint: "fal-ai/nano-banana-pro/edit",
    maxReferences: 6,
    tier: "quality",
    note: { ru: "Google; сильно держит лицо и одежду по референсам", en: "Google; holds faces and clothes from references well" },
  },
  {
    id: "fal-ai/nano-banana-2",
    label: "Nano Banana 2",
    family: "nano-banana",
    pricing: "image",
    firstMegapixelUsdMicros: 80_000,
    extraMegapixelUsdMicros: 0,
    formats: ["jpeg", "png", "webp"],
    editEndpoint: "fal-ai/nano-banana-2/edit",
    maxReferences: 6,
    tier: "quality",
    note: { ru: "Google; быстрее и дешевле Pro", en: "Google; faster and cheaper than Pro" },
  },
  {
    id: "bytedance/seedream/v5/pro/text-to-image",
    label: "Seedream 5.0 Pro",
    family: "seedream",
    pricing: "image",
    firstMegapixelUsdMicros: 67_500,
    extraMegapixelUsdMicros: 0,
    referenceUsdMicros: 4_500,
    // «The first input image is not charged, and every additional input image will cost $0.0045»
    freeReferences: 1,
    formats: ["jpeg", "png"],
    editEndpoint: "bytedance/seedream/v5/pro/edit",
    maxReferences: 6,
    tier: "quality",
    note: { ru: "ByteDance; кинематографичный свет", en: "ByteDance; cinematic light" },
  },
  {
    id: "blackforestlabs/flux-3/text-to-image",
    label: "FLUX 3",
    family: "flux3",
    // MERGE_ROUND_2 decision 11: per picture at the «1k» resolution the app sends (was counted per megapixel)
    pricing: "image",
    firstMegapixelUsdMicros: 48_000,
    extraMegapixelUsdMicros: 0,
    formats: ["jpeg", "png"],
    editEndpoint: "blackforestlabs/flux-3/edit-image",
    maxReferences: 6,
    tier: "quality",
    note: { ru: "Black Forest Labs, новое поколение", en: "Black Forest Labs, new generation" },
  },
  {
    id: "fal-ai/qwen-image-3/text-to-image",
    label: "Qwen-Image 3",
    family: "qwen",
    pricing: "image",
    firstMegapixelUsdMicros: 40_000,
    extraMegapixelUsdMicros: 0,
    formats: ["jpeg", "png", "webp"],
    editEndpoint: "fal-ai/qwen-image-3/edit",
    maxReferences: 3,
    tier: "fast",
    note: { ru: "Alibaba; недорого", en: "Alibaba; inexpensive" },
  },
  {
    id: "xai/grok-imagine-image",
    label: "Grok Imagine",
    family: "grok",
    pricing: "image",
    firstMegapixelUsdMicros: 20_000,
    extraMegapixelUsdMicros: 0,
    referenceUsdMicros: 2_000,
    formats: ["jpeg", "png", "webp"],
    editEndpoint: "xai/grok-imagine-image/edit",
    maxReferences: 3,
    tier: "fast",
    note: { ru: "xAI; через fal", en: "xAI; served by fal" },
  },
  // MERGE_ROUND_2 decision 11: the place painter (scenes, maps, the seeded town over its plan, the dungeon's levels) —
  // IMAGE_MODELS_PROBE_1 Part A's recipe: the sketch as image 1 and the style picture as image 2 on the edit endpoint,
  // 1K (Seedream's smallest size is 921,600 pixels: 1280 × 720). Not offered among the owner's picture models.
  {
    id: "bytedance/seedream/v5.5/text-to-image",
    label: "Seedream 5.5",
    family: "seedream",
    pricing: "image",
    firstMegapixelUsdMicros: 30_000,
    extraMegapixelUsdMicros: 0,
    referenceUsdMicros: 12_000,
    tiers: [{ maxPixels: 2_601_123, usdMicros: 30_000 }, { maxPixels: 4_624_220, usdMicros: 52_500 }, { maxPixels: 8_294_400, usdMicros: 118_500 }],
    minPixels: 921_600,
    transparent: true,
    offered: false,
    formats: ["jpeg", "png"],
    editEndpoint: "bytedance/seedream/v5.5/edit",
    maxReferences: 6,
    tier: "quality",
    note: { ru: "ByteDance; художник мест и карт", en: "ByteDance; the painter of places and maps" },
  },
  // MERGE_ROUND_2 decision 11: the token cutter (MAPS_2's kind tokens) — IMAGE_MODELS_PROBE_1 Part D's cut-out: the
  // style picture as the reference, 1K square, PNG on a transparent background. Billed by tokens (above).
  {
    id: "google/nano-banana-3",
    label: "Nano Banana 3",
    family: "nano-banana",
    pricing: "tokens",
    // the estimate when fal's billed units are not in the reply: the probe's dearest 1K picture was $0.078
    firstMegapixelUsdMicros: 80_000,
    extraMegapixelUsdMicros: 0,
    referenceUsdMicros: 4_000,
    transparent: true,
    offered: false,
    formats: ["jpeg", "png"],
    editEndpoint: "google/nano-banana-3/edit",
    maxReferences: 6,
    tier: "fast",
    note: { ru: "Google; вырезки на прозрачном фоне", en: "Google; cut-outs on a transparent ground" },
  },
] as const;
export type FalImageModelId = (typeof FAL_IMAGE_MODELS)[number]["id"];
export const DEFAULT_FAL_IMAGE_MODEL: FalImageModelId = "fal-ai/flux-2-pro";
/** Picked in Stage V by measured speed, cost and consistency (docs/runs/stage-v). */
export const FAST_FAL_IMAGE_MODEL: FalImageModelId = "fal-ai/flux-2/klein/9b";
/** MERGE_ROUND_2 decision 11: the token cutter (MAPS_2's kind tokens) — Nano Banana 3, a PNG on a transparent ground,
 * in place of the fast tier's model (FLUX.2 [klein]). */
export const TOKEN_CUTTER_MODEL: FalImageModelId = "google/nano-banana-3";
/** MERGE_ROUND_4 item 7: the painters whose paintings a mask edit may take (picture-edit.ts reads PNG only; no JPEG
 * decoder is added) ask fal for PNG — `output_format: "png"`, which both offer: Seedream 5.5 (the place, plan and dungeon
 * painter) and Nano Banana 3 (the token cutter). */
export const PNG_PAINTER_MODELS: readonly FalImageModelId[] = ["bytedance/seedream/v5.5/text-to-image", "google/nano-banana-3"];
export const paintsPng = (model: string) => (PNG_PAINTER_MODELS as readonly string[]).includes(model);

export type FalComposition = "portrait" | "item" | "location" | "holding" | "figure" | "atlas" | "frame" | "scene" | "region" | "battle" | "spell" | "token";
export const FAL_SIZES = {
  square_hd: [1024, 1024],
  portrait_4_3: [768, 1024],
  portrait_16_9: [576, 1024],
  landscape_4_3: [1024, 768],
  landscape_16_9: [1024, 576],
  // Just under one megapixel, so a per-megapixel model still bills one: the bake-off size.
  portrait_16_9_hd: [768, 1344],
  landscape_16_9_hd: [1344, 768],
} as const;
export type FalSizePreset = keyof typeof FAL_SIZES;
/** fal's own named sizes; any other preset is sent as explicit width and height. */
const FAL_NAMED_SIZES = new Set<string>(["square_hd", "portrait_4_3", "portrait_16_9", "landscape_4_3", "landscape_16_9"]);
export const COMPOSITION_SIZE: Record<FalComposition, FalSizePreset> = {
  portrait: "square_hd",
  item: "square_hd",
  location: "landscape_16_9",
  holding: "landscape_16_9",
  figure: "portrait_16_9",
  atlas: "landscape_16_9",
  frame: "landscape_16_9",
  // 2D Live: scenes and region maps are drawn wide, like frames; the battle background square-ish for a grid.
  scene: "landscape_16_9",
  region: "landscape_16_9",
  battle: "landscape_4_3",
  // Fix S3-accept В1: a spell's sigil is square, like a thing.
  spell: "square_hd",
  // MAPS_2 Part 2: a foe kind's token (a bust on a plain ground, shown in a round disc), square like a portrait.
  token: "square_hd",
};

export type FalImageErrorCode = "not_configured" | "validation" | "unavailable" | "failed" | "timeout";
export class FalImageError extends Error {
  code: FalImageErrorCode;
  /** Provider status and a short, key-free reason for diagnostics (never shown to a player). */
  detail: string | null;
  constructor(code: FalImageErrorCode, detail: string | null = null) {
    super(code);
    this.code = code;
    this.detail = detail;
  }
}
/** The provider's content checker refused this prompt (HTTP 422 on fal's pro model, a
 * moderation block at OpenAI); a transport problem looks different. The caller may
 * re-submit a softened prompt once. */
export function isContentRefusal(error: unknown) {
  return error instanceof FalImageError && error.code === "validation" &&
    /content checker|could not be processed|flagged|moderation|safety system|content policy/i.test(error.detail ?? "");
}

const MEGAPIXEL = 1024 * 1024;
export function falModel(id: string) {
  return FAL_IMAGE_MODELS.find((model) => model.id === id) ?? null;
}
/** MERGE_ROUND_2 decision 11: the price of one picture as fal bills it (the rules at the top of this file), references
 * included — per megapixel of output, and on an edit of every input picture too (one megapixel each), rounded up; or
 * per picture (by its size tier where the page gives tiers) plus the page's charge per input picture; or, for a model
 * billed by tokens, the high estimate (the job records fal's billed units instead when the reply carries them). */
export function falImagePriceUsdMicros(modelId: FalImageModelId, width: number, height: number, references = 0) {
  const model = falModel(modelId);
  if (!model || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 64 || height < 64 || !Number.isSafeInteger(references) || references < 0)
    throw new FalImageError("validation");
  const pixels = width * height;
  if (model.pricing === "megapixel") {
    const edit = references > 0 && "editFirstMegapixelUsdMicros" in model;
    const megapixels = Math.max(1, Math.ceil(pixels / MEGAPIXEL + (edit ? references : 0)));
    return edit ? model.editFirstMegapixelUsdMicros + (megapixels - 1) * model.editExtraMegapixelUsdMicros
      : model.firstMegapixelUsdMicros + (megapixels - 1) * model.extraMegapixelUsdMicros;
  }
  const billed = Math.max(0, references - ("freeReferences" in model ? model.freeReferences : 0));
  const perReference = "referenceUsdMicros" in model ? model.referenceUsdMicros : 0;
  let picture: number = model.firstMegapixelUsdMicros;
  if ("tiers" in model) {
    const tier = model.tiers.find((row) => pixels <= row.maxPixels);
    if (!tier) throw new FalImageError("validation");
    picture = tier.usdMicros;
  }
  return picture + billed * perReference;
}
/** fal's unit price of a model billed by tokens («$1 per unit»), in USD micros. */
const TOKEN_UNIT_USD_MICROS = 1_000_000;
/** The charge of one picture once fal has answered: a model billed by tokens takes fal's billed units when the reply
 * carries a sane figure (0 < units ≤ $1), else its estimate; every other model its list price (the composer's button). */
export function falChargedUsdMicros(modelId: FalImageModelId, width: number, height: number, references: number, billableUnits: number | null) {
  const model = falModel(modelId);
  if (model?.pricing === "tokens" && billableUnits !== null && Number.isFinite(billableUnits) && billableUnits > 0 && billableUnits <= 1)
    return Math.round(billableUnits * TOKEN_UNIT_USD_MICROS);
  return falImagePriceUsdMicros(modelId, width, height, references);
}
/** MERGE_ROUND_2 decision 11: Seedream 5.5's sizes for the presets — its smallest picture is 921,600 pixels, so the
 * sub-megapixel presets go up to the probe's 1K sizes (16:9 → 1280 × 720, 4:3 → 1152 × 864); others stay as they are. */
const MIN_PIXEL_SIZES: Partial<Record<FalSizePreset, readonly [number, number]>> = {
  portrait_4_3: [864, 1152], portrait_16_9: [720, 1280], landscape_4_3: [1152, 864], landscape_16_9: [1280, 720],
};
/** The width and height a model draws a preset at (or the explicit size given). */
export function falOutputSize(modelId: string, size: FalSizePreset, explicit?: { width: number; height: number } | null): [number, number] {
  if (explicit) return [explicit.width, explicit.height];
  const model = falModel(modelId);
  const [width, height] = FAL_SIZES[size];
  return model && "minPixels" in model && width * height < model.minPixels ? [...(MIN_PIXEL_SIZES[size] ?? [width, height])] as [number, number] : [width, height];
}
export const usd = (micros: number) => `$${(micros / 1_000_000).toFixed(3)}`;

export type FalReference = { bytes: Uint8Array; contentType: "image/png" | "image/jpeg" | "image/webp" };
export type FalImageInput = {
  model: FalImageModelId;
  prompt: string;
  size: FalSizePreset;
  format: "jpeg" | "png" | "webp";
  /** Not every model takes a seed (Seedream and FLUX 3 have none); there it is not sent. */
  seed?: number | null;
  /** Reference pictures (style image, the place, the people in the shot), sent as data URIs
   * to the model's edit endpoint. At most the model's limit; nothing else changes. */
  references?: FalReference[];
  /** klein and flash only: fal's own speed/quality trade-off. */
  acceleration?: "none" | "regular" | "high";
  /** FLUX.2 [pro], FLUX 3 and Nano Banana: content-checker strictness, 1 strict … 5 permissive (fal default 2 on pro). */
  safetyTolerance?: "1" | "2" | "3" | "4" | "5";
  /** MERGE_PLAY_2 (owner decision 6): Nano Banana only — the 2K class of the town's detail pass (the same price as 1K). */
  resolution?: "1K" | "2K";
  /** MERGE_ROUND_2 decision 11: Seedream only — an explicit output size (the town plan's 1280 × 768, a 2K detail pass),
   * at least the model's smallest picture and at most 4K. */
  imageSize?: { width: number; height: number };
  /** MERGE_ROUND_2 decision 11: a cut-out — PNG on a transparent background (the models that take `background`). */
  transparent?: boolean;
};
const MAX_REFERENCE_BYTES = 6_000_000;

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
export const referenceDataUrl = (reference: FalReference) => `data:${reference.contentType};base64,${base64(reference.bytes)}`;

/** The endpoint a request goes to: the edit endpoint when references are attached. */
export function falEndpoint(input: Pick<FalImageInput, "model" | "references">) {
  const model = falModel(input.model);
  if (!model) throw new FalImageError("validation");
  return input.references?.length ? model.editEndpoint : model.id;
}
/** The nearest aspect ratio both Nano Banana and FLUX 3 accept for a size preset. */
export function falAspectRatio(size: FalSizePreset) {
  const [width, height] = FAL_SIZES[size];
  const ratios = [["1:1", 1], ["4:3", 4 / 3], ["3:4", 3 / 4], ["16:9", 16 / 9], ["9:16", 9 / 16]] as const;
  return ratios.reduce((best, row) => (Math.abs(Math.log(row[1] / (width / height))) < Math.abs(Math.log(best[1] / (width / height))) ? row : best))[0];
}
export function falRequestBody(input: FalImageInput) {
  const model = falModel(input.model);
  const references = input.references ?? [];
  if (!model || !input.prompt.trim() || input.prompt.length > 8_000 || !(input.size in FAL_SIZES) ||
    !(model.formats as readonly string[]).includes(input.format) ||
    references.length > model.maxReferences ||
    references.reduce((sum, reference) => sum + reference.bytes.byteLength, 0) > MAX_REFERENCE_BYTES ||
    (input.acceleration !== undefined && (model.family !== "flux2" || input.model === "fal-ai/flux-2-pro" || !["none", "regular", "high"].includes(input.acceleration))) ||
    (input.safetyTolerance !== undefined && ((model.family === "flux2" && input.model !== "fal-ai/flux-2-pro") || model.family === "seedream" || model.family === "qwen" || model.family === "grok" ||
      !["1", "2", "3", "4", "5"].includes(input.safetyTolerance))) ||
    (input.resolution !== undefined && (model.family !== "nano-banana" || !["1K", "2K"].includes(input.resolution))) ||
    (input.transparent !== undefined && (!("transparent" in model) || input.format !== "png")) ||
    (input.imageSize !== undefined && (!("minPixels" in model) || !Number.isSafeInteger(input.imageSize.width) || !Number.isSafeInteger(input.imageSize.height) ||
      input.imageSize.width * input.imageSize.height < model.minPixels || input.imageSize.width * input.imageSize.height > 8_294_400)))
    throw new FalImageError("validation");
  const [width, height] = falOutputSize(input.model, input.size, input.imageSize);
  const imageSize = FAL_NAMED_SIZES.has(input.size) ? input.size : { width, height };
  const seed = Number.isSafeInteger(input.seed) ? { seed: input.seed } : {};
  const imageUrls = references.length ? { image_urls: references.map(referenceDataUrl) } : {};
  const background = input.transparent ? { background: "transparent" } : {};
  switch (model.family) {
    case "nano-banana":
      return {
        prompt: input.prompt, aspect_ratio: falAspectRatio(input.size), resolution: input.resolution ?? "1K", output_format: input.format, num_images: 1, limit_generations: true,
        ...(input.safetyTolerance ? { safety_tolerance: input.safetyTolerance } : {}), ...seed, ...imageUrls, ...background,
      };
    case "grok":
      return { prompt: input.prompt, aspect_ratio: falAspectRatio(input.size), resolution: "1k", output_format: input.format, num_images: 1, enable_safety_checker: true, ...imageUrls };
    case "flux3":
      return {
        prompt: input.prompt, aspect_ratio: falAspectRatio(input.size), resolution: "1k", output_format: input.format,
        ...(input.safetyTolerance ? { safety_tolerance: Number(input.safetyTolerance) } : {}), ...imageUrls,
      };
    case "seedream":
      return { prompt: input.prompt, image_size: { width, height }, num_images: 1, output_format: input.format, enable_safety_checker: true, ...imageUrls, ...background };
    case "qwen":
      return { prompt: input.prompt, image_size: imageSize, num_images: 1, output_format: input.format, enable_safety_checker: true, ...seed, ...imageUrls };
    default:
      return {
        prompt: input.prompt,
        image_size: imageSize,
        output_format: input.format,
        enable_safety_checker: true,
        ...(input.model === "fal-ai/flux-2-pro" ? { safety_tolerance: input.safetyTolerance ?? "2" } : { num_images: 1 }),
        ...(input.acceleration ? { acceleration: input.acceleration } : {}),
        ...seed,
        ...imageUrls,
      };
  }
}

/** fal's queue client reads status and results at owner/app, without endpoint subpaths. */
export function falQueueRoot(modelId: string) {
  return "https://queue.fal.run/" + modelId.split("/").slice(0, 2).join("/");
}
export function permittedFalMediaUrl(value: unknown) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      (url.hostname === "fal.media" || url.hostname.endsWith(".fal.media") ||
        (url.hostname === "storage.googleapis.com" && url.pathname.startsWith("/falserverless/")));
  } catch {
    return false;
  }
}
export function sniffImage(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export type FalImageResult = {
  bytes: Uint8Array;
  contentType: "image/png" | "image/jpeg" | "image/webp";
  width: number;
  height: number;
  requestId: string;
  model: FalImageModelId;
  endpoint: string;
  priceUsdMicros: number;
  /** Wall-clock milliseconds from submit to the downloaded picture. */
  elapsedMs: number;
  /** fal's billed units for the request, when its reply says (MERGE_ROUND_2 decision 11). */
  billableUnits?: number | null;
};
const MAX_IMAGE_BYTES = 12_000_000;

async function readLimited(response: Response, limit: number) {
  if (Number(response.headers.get("content-length")) > limit || !response.body) throw new FalImageError("unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new FalImageError("unavailable");
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** What one fal queue request gave back: the first image, fetched, and its size when fal says it. `billableUnits`:
 * MERGE_ROUND_2 decision 11 — fal's billed units for the request (its `x-fal-billable-units` header on the status or the
 * result), null when the reply carries none. */
export type FalQueueImage = { bytes: Uint8Array; contentType: "image/png" | "image/jpeg" | "image/webp"; width: number | null; height: number | null; requestId: string; elapsedMs: number;
  billableUnits: number | null };
export type FalQueueOptions = { fetcher?: typeof fetch; pollMs?: number; timeoutMs?: number; sleep?: (ms: number) => Promise<void> };

/** One fal queue request: submit the body to the endpoint → poll its status at the queue root → fetch the first image
 * from fal's media host. Never retries a submit (no double charge). Shared by generateFalImage and the town plan's
 * painter (TOWN_SEED_1 Part 3, src/lib/server/media/plan-painter.ts). */
export async function runFalQueue(apiKey: string, request: { endpoint: string; root: string; body: unknown }, options: FalQueueOptions = {}): Promise<FalQueueImage> {
  if (!apiKey) throw new FalImageError("not_configured");
  const fetcher = options.fetcher ?? fetch;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const started = Date.now();
  let billableUnits: number | null = null;
  const json = async (url: string, init: RequestInit = {}) => {
    let response: Response;
    try {
      response = await fetcher(url, {
        ...init,
        redirect: "error",
        headers: { Authorization: "Key " + apiKey, "Content-Type": "application/json", "X-Fal-No-Retry": "1", ...init.headers },
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new FalImageError("unavailable");
    }
    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const value = JSON.parse(new TextDecoder().decode(await readLimited(response, 20_000)));
        const reason = Array.isArray(value?.detail) ? value.detail.map((row: { msg?: unknown; type?: unknown }) => row?.msg ?? row?.type).join("; ") : value?.detail ?? value?.error;
        if (typeof reason === "string") detail += `: ${reason.slice(0, 200)}`;
      } catch {
        /* The status alone is enough. */
      }
      throw new FalImageError([400, 401, 403, 404, 422].includes(response.status) ? "validation" : "unavailable", detail);
    }
    const units = Number(response.headers?.get?.("x-fal-billable-units") ?? NaN);
    if (Number.isFinite(units) && units >= 0) billableUnits = units;
    try {
      return JSON.parse(new TextDecoder().decode(await readLimited(response, 400_000)));
    } catch {
      throw new FalImageError("unavailable");
    }
  };
  const submitted = await json("https://queue.fal.run/" + request.endpoint, { method: "POST", body: JSON.stringify(request.body) });
  const requestId = submitted?.request_id;
  if (typeof requestId !== "string" || !/^[\w-]{8,80}$/.test(requestId)) throw new FalImageError("unavailable");
  const root = request.root + "/requests/" + requestId;
  const deadline = Date.now() + (options.timeoutMs ?? 180_000);
  for (;;) {
    const status = await json(root + "/status?logs=0");
    if (status?.status === "COMPLETED") {
      if (status.error !== undefined || status.error_type !== undefined) throw new FalImageError("failed");
      break;
    }
    if (status?.status !== "IN_QUEUE" && status?.status !== "IN_PROGRESS") throw new FalImageError("unavailable");
    if (Date.now() > deadline) throw new FalImageError("timeout");
    await sleep(options.pollMs ?? 1_500);
  }
  const output = await json(root);
  // A request the worker rejected (schema or content) completes with a `detail` body and no images.
  if (!Array.isArray(output?.images)) {
    const reason = Array.isArray(output?.detail) ? output.detail.map((row: { msg?: unknown }) => row?.msg).join("; ") : output?.detail;
    throw new FalImageError("validation", `completed without images${typeof reason === "string" ? `: ${reason.slice(0, 200)}` : ""}`);
  }
  const image = output.images[0];
  if (!image || !permittedFalMediaUrl(image.url) || output.has_nsfw_concepts?.[0] === true) throw new FalImageError("failed");
  let response: Response;
  try {
    // Provider credentials never accompany the media CDN download.
    response = await fetcher(image.url, { redirect: "error", signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new FalImageError("unavailable");
  }
  if (!response.ok) throw new FalImageError("unavailable");
  const bytes = await readLimited(response, MAX_IMAGE_BYTES);
  const contentType = sniffImage(bytes);
  if (!contentType) throw new FalImageError("unavailable");
  return { bytes, contentType, width: Number.isSafeInteger(image.width) ? image.width : null, height: Number.isSafeInteger(image.height) ? image.height : null,
    requestId, elapsedMs: Date.now() - started, billableUnits };
}

/** Submit → poll → fetch one image. Never retries a submit (no double charge). The price: as fal bills it
 * (falChargedUsdMicros); a reply without a size (Seedream's) is priced at the size asked for. */
export async function generateFalImage(apiKey: string, input: FalImageInput, options: FalQueueOptions = {}): Promise<FalImageResult> {
  if (!apiKey) throw new FalImageError("not_configured");
  const body = falRequestBody(input);
  const endpoint = falEndpoint(input);
  const made = await runFalQueue(apiKey, { endpoint, root: falQueueRoot(input.model), body }, options);
  const [fallbackWidth, fallbackHeight] = falOutputSize(input.model, input.size, input.imageSize);
  const width = made.width ?? fallbackWidth;
  const height = made.height ?? fallbackHeight;
  return { bytes: made.bytes, contentType: made.contentType, width, height, requestId: made.requestId, model: input.model, endpoint,
    priceUsdMicros: falChargedUsdMicros(input.model, width, height, input.references?.length ?? 0, made.billableUnits), elapsedMs: made.elapsedMs, billableUnits: made.billableUnits };
}

/** Prompt for one subject image in the campaign's style (its Visual Bible / visual style text). */
export function falSubjectPrompt(input: {
  composition: FalComposition;
  name: string;
  description: string;
  style: string;
  /** VIEWS_1 Part 4: the campaign's palette in words (paletteWords), for the compositions drawn as a matched set (spells). */
  palette?: string;
}) {
  const framing: Record<FalComposition, string> = {
    portrait: "Head-and-shoulders character portrait, three-quarter view, expressive face, plain dark background.",
    figure: "Full-body character illustration standing, whole figure visible from head to boots, neutral dark backdrop.",
    item: "A single object on dark velvet, three-quarter view, soft shadow, centered, nothing else in frame.",
    location: "Wide establishing illustration of the place, atmospheric light, no people in the foreground.",
    holding: "Wide illustration of the vehicle or base as a whole, clear silhouette, atmospheric light.",
    atlas: "Top-down illustrated map background, parchment and ink, soft terrain, no labels.",
    frame: "A cinematic story frame of the moment described, one clear focal action.",
    // 2D Live: these three are drawn from their own briefs (src/lib/live2d); the framing here is the fallback.
    scene: "Wide establishing illustration of the place with its layout readable at a glance, no people, no text.",
    region: "A painted atlas map of the region from high above, places as small landmarks, no labels.",
    battle: "Top-down view of the place for a battle map, the ground plane flat and readable, no people, no grid lines, no text.",
    // VIEWS_1 Part 4 (the owner's form note, 23:58): a round emblem — one motif, the campaign's palette, the same framing
    // across the list. No «sigil traced in lines»: the cheap model wrote the spell's name into it (LIGHT, MAGE HAND). No
    // list of sample effects either: the paid check's first emblems drew the whole list (a flame, a crystal and a ring in
    // «Light» and in «Shield»); the motif is the one effect the spell's own description names.
    // MAPS_2 Part 2: a foe kind's token — the kind (constable, dock hand, wolf) as one typical member, not a named
    // person; shown cut to a disc on every map, so the head sits in the middle and the ground stays plain. The paid
    // check's first tokens drew a constable, a cutthroat and a dock hand with animal heads (the framing named «an
    // animal» as a case): the framing now says what the description says, a person as a human, an animal as that animal.
    // MERGE_ROUND_2 decision 11: the token is a cut-out (Nano Banana 3, transparent background) — no ground at all; the
    // disc's ring and the map show round it.
    token: "Head-and-shoulders portrait for a round game token: one typical member of the kind named below, exactly what its description says it is — a person is an ordinary human person with a human face, an animal is that animal; facing the viewer, centred, the head in the middle of the square and filling about two thirds of it; one figure only; cut out on a transparent background: no ground, no floor, no cast shadow, no frame, no rim, no border, no white edge.",
    spell: "A round emblem of the spell: one motif only — the single visible effect the spell's description names, drawn once, nothing else added beside it — inside a single circular medallion with a plain smooth rim, the medallion centred and filling four fifths of the square frame, the same framing as every other spell emblem of the set; a plain dark ground outside the circle; no caster, no people, smooth unmarked surfaces.",
  };
  return [
    framing[input.composition],
    `Subject: ${input.name}.`,
    input.description.trim() ? `Description: ${input.description.trim().slice(0, 1200)}` : "",
    input.style.trim() ? `Art style: ${input.style.trim().slice(0, 800)}` : "",
    input.composition === "spell" && input.palette?.trim() ? `Colours: ${input.palette.trim()}` : "",
    "No text, letters, captions, watermarks or UI elements in the image.",
  ].filter(Boolean).join("\n");
}

// A presentation-side rewrite for the one allowed re-submit after a content-checker
// refusal: age, nationality, injury and weapon words leave the description; the
// record itself is never changed. Bounded word lists in both interface languages.
const SOFTEN_PATTERNS: RegExp[] = [
  /\b(?:in (?:his|her|their) )?(?:\d{1,2}s|teens|twenties|thirties|forties|fifties|sixties|seventies)\b/gi,
  /\b\d{1,3}[- ]?(?:years?[- ]old|y\.?o\.?)\b/gi,
  /\b(?:teenage[rd]?|child|boy|girl|kid|elderly|old man|old woman|young)\b/gi,
  /\b(?:german|french|english|british|russian|american|chinese|japanese|portuguese|spanish|italian|arab\w*|african|asian|european|indian|turkish|polish|irish|scottish|dutch|greek|persian|nordic|slavic)\b/gi,
  /\b(?:scar\w*|wound\w*|blood\w*|bleeding|bruise\w*|burn\w*|burnt|maimed|severed|corpse|injur\w*|amputat\w*)\b/gi,
  /\b(?:guns?|revolvers?|pistols?|rifles?|firearms?|shotguns?|blades?|swords?|knife|knives|daggers?|axes?|spears?|crossbows?|bows?|grenades?|bombs?|explosives?|holster\w*|ammunition|bullets?)\b/gi,
  /(?:лет|года?)(?!\p{L})/giu,
  /(?<!\p{L})(?:подрост\p{L}*|ребён\p{L}*|мальчик\p{L}*|девочк\p{L}*|старик\p{L}*|старух\p{L}*|юн\p{L}+)(?!\p{L})/giu,
  /(?<!\p{L})(?:немец\p{L}*|немк\p{L}*|француз\p{L}*|англича\p{L}*|русск\p{L}*|американ\p{L}*|китае\p{L}*|япон\p{L}*|португал\p{L}*|испан\p{L}*|итальян\p{L}*|араб\p{L}*|африкан\p{L}*|азиат\p{L}*|европе\p{L}*|инди\p{L}*|турец\p{L}*|поля\p{L}*|ирланд\p{L}*|шотланд\p{L}*)(?!\p{L})/giu,
  /(?<!\p{L})(?:шрам\p{L}*|ран\p{L}*|кров\p{L}*|ожог\p{L}*|синяк\p{L}*|увеч\p{L}*|труп\p{L}*|изувеч\p{L}*)(?!\p{L})/giu,
  /(?<!\p{L})(?:револьвер\p{L}*|пистолет\p{L}*|винтовк\p{L}*|ружь\p{L}*|оружи\p{L}*|клин\p{L}*|меч\p{L}*|нож\p{L}*|кинжал\p{L}*|топор\p{L}*|копь\p{L}*|арбалет\p{L}*|лук\p{L}*|гранат\p{L}*|бомб\p{L}*|взрывчат\p{L}*|кобур\p{L}*|патрон\p{L}*|пул\p{L}*)(?!\p{L})/giu,
];
export function softenPrompt(prompt: string) {
  let text = prompt;
  for (const pattern of SOFTEN_PATTERNS) text = text.replace(pattern, "");
  return text.replace(/[ \t]+([,.;:])/g, "$1").replace(/,\s*(?=[,.;])/g, "").replace(/ {2,}/g, " ").replace(/\(\s*\)/g, "").trim();
}
