// MASK_COMPOSITE_1 Part 2: every mask edit in the app goes through the composite (src/lib/pictures/composite.ts). One
// server function, editPictureByMask: the source picture (a ready PNG row of the campaign) and a mask (white = may change)
// → the model's edit endpoint, each by its own way of aiming an edit —
//   Nano Banana 3   fal `google/nano-banana-3/edit` with `mask_image_url` (IMAGE_MODELS_PROBE_1 Part D: 1.0 % outside);
//   Seedream 5.5    fal `bytedance/seedream/v5.5/edit` with the source and a guide (the source with the mask's region flat
//                   magenta) as images 1 and 2, at the source's size or a whole multiple of it (its smallest picture is
//                   921,600 pixels);
//   GPT Image 2.6   OpenAI `/v1/images/edits` with a markup layer (a red outline round the mask's box), as the probe sent it
// → the candidate (scaled back by a whole factor if the model answered at one, else rejected: geometry_mismatch) → the
// composite (the model's answer only inside the mask, the source byte for byte everywhere else, checked) → a NEW picture
// row, a revision of the old (its id in `shot.edit.revisionOf`, the old one never touched and still loadable), with the
// composite's report in its private shot. The report's agreement under 0.6 is the seam warning, and (MERGE_ROUND_4 item 5)
// so are seam pairs over 10 % of the mask's edge (composite.ts seamWarning): kept on the row (`shot.edit.seam`) and shown
// by the caller as one small line under the picture (SEAM_LINE). The edit reads PNG only — no JPEG decoder (MERGE_ROUND_4
// item 7): a JPEG painting is refused before any row, the reason saying its painter returned JPEG (JPEG_NOT_EDITABLE).
// No environment access, as picture-job.ts: the server passes the keys; tests and the stage's proof pass fakes. One
// request, never a retry (no double charge); the cost stays on the row when anything after the call fails.
import { decodePng, encodePng, type Rgba } from "../live2d/dungeon/server/png.ts";
import { CompositeError, SEAM_EDGE_WARNING, binarizeMask, changedShare, compositeProtected, exactFactor, fitInteger, guideImage, markupLayer, maskBox, seamReport, seamWarning,
  type CompositeReport, type SeamReport } from "../pictures/composite.ts";
import { FalImageError, falChargedUsdMicros, falImagePriceUsdMicros, falQueueRoot, referenceDataUrl, runFalQueue, sniffImage, type FalImageModelId, type FalReference } from "./fal-image.ts";
import { openAIImageCostUsdMicros } from "./openai-image.ts";
import { briefPictureRow, createPictureRow, pictureStoragePath, privatePicture, updatePictureRow, type PictureJobContext } from "./picture-job.ts";

/** The models that edit by mask, each with its way of aiming the edit. `model`: the id the row records. */
export const MASK_EDIT_MODELS = {
  nano3: { model: "google/nano-banana-3", endpoint: "google/nano-banana-3/edit", door: "fal", aim: "mask", label: "Nano Banana 3" },
  seedream55: { model: "bytedance/seedream/v5.5/text-to-image", endpoint: "bytedance/seedream/v5.5/edit", door: "fal", aim: "guide", label: "Seedream 5.5" },
  gpt26: { model: "gpt-image-2.6-sunburst", endpoint: "/v1/images/edits", door: "openai", aim: "markup", label: "GPT Image 2.6 Sunburst" },
} as const;
export type MaskEditModel = keyof typeof MASK_EDIT_MODELS;
export const isMaskEditModel = (value: unknown): value is MaskEditModel => typeof value === "string" && value in MASK_EDIT_MODELS;
export { SEAM_LINE, SEAM_SHARE_LIMIT } from "../pictures/composite.ts";
/** MERGE_ROUND_4 item 7: why a JPEG painting is refused — the `unsupported_format` error's detail, thrown before any row
 * or call; the caller puts it in its own report (the town plan: `town_plan_edit_skipped`). The painters that can return
 * PNG ask for it (fal-image.ts PNG_PAINTER_MODELS, paint-place.ts PAINT_FORMAT); a picture drawn as JPEG (a frame, an
 * anchor, a painting made before this) is not editable by mask: no JPEG decoder is added. */
export const JPEG_NOT_EDITABLE = "image/jpeg: this painting is not editable by mask — its painter returned JPEG and the mask edit reads PNG only";
/** The reason a stored picture of this type cannot be edited by mask; null for a PNG. */
export function maskEditRefusal(contentType: string | null): string | null {
  if (contentType === "image/png") return null;
  if (contentType === "image/jpeg") return JPEG_NOT_EDITABLE;
  return contentType ? `${contentType}: this painting is not editable by mask — the mask edit reads PNG only` : "missing: the painting's file is not in storage";
}
/** Seedream 5.5's smallest and largest picture (fal's page; fal-image.ts). */
const SEEDREAM_PIXELS = { min: 921_600, max: 8_294_400 } as const;
const MAGENTA = [255, 0, 255] as const;

export type MaskEditErrorCode = "not_ready" | "unsupported_format" | "mask_mismatch" | "empty_mask" | "unsupported_size" | "unreadable" | "geometry_mismatch" | "rejected";
export class MaskEditError extends Error {
  code: MaskEditErrorCode;
  detail: string | null;
  /** What the provider charged before the edit could not be used (0 when no call was made). */
  priceUsdMicros: number;
  constructor(code: MaskEditErrorCode, detail: string | null = null, priceUsdMicros = 0) {
    super(code);
    this.code = code;
    this.detail = detail;
    this.priceUsdMicros = priceUsdMicros;
  }
}

/** The whole factor k ≥ 1 at which Seedream draws a picture of this size (k·w × k·h at least its smallest picture); null
 * when even k = 1 is over its largest. */
export function seedreamFactor(width: number, height: number): number | null {
  let k = 1;
  while (k * width * k * height < SEEDREAM_PIXELS.min) k++;
  return k * width * k * height <= SEEDREAM_PIXELS.max ? k : null;
}
/** The whole factor k ≥ 1 at which GPT Image draws this size: both sides multiples of 16, between 512 and 3840. */
export function gptFactor(width: number, height: number): number | null {
  for (let k = 1; k <= 64; k++) {
    const w = k * width, h = k * height;
    if (w > 3840 || h > 3840) return null;
    if (w % 16 === 0 && h % 16 === 0 && w >= 512 && h >= 512) return k;
  }
  return null;
}
/** Nano Banana's aspect ratio for a picture: the nearest of the ratios the app sends it (fal-image.ts falAspectRatio). */
export function nanoAspect(width: number, height: number) {
  const ratios = [["1:1", 1], ["4:3", 4 / 3], ["3:4", 3 / 4], ["16:9", 16 / 9], ["9:16", 9 / 16]] as const;
  return ratios.reduce((best, row) => (Math.abs(Math.log(row[1] / (width / height))) < Math.abs(Math.log(best[1] / (width / height))) ? row : best))[0];
}

const KEEP = "Keep everything else in the picture exactly as it is: the same frame, light, colours and every other thing.";
/** The words each model gets: the change asked for, where it is (each model's own way), everything else kept. */
export function maskEditPrompt(model: MaskEditModel, words: string, extra?: string | null) {
  const change = words.trim().replace(/\s+/g, " ").slice(0, 1200);
  if (model === "nano3") return [change, "Change only the white area of the mask.", extra ?? "", KEEP].filter(Boolean).join("\n");
  if (model === "seedream55") return [
    "Image 1 is a finished picture. Image 2 is the same picture with the area to change painted flat magenta.",
    extra ?? "",
    `In image 1, change only that area: ${change}`,
    `${KEEP} No magenta in the finished picture.`,
  ].filter(Boolean).join("\n");
  return [`${change} (The red box in the markup marks the area to change.)`, extra ?? "", KEEP, "Remove the red box from the finished picture."].filter(Boolean).join("\n");
}

const pngReference = (image: Rgba): FalReference => ({ bytes: encodePng(image), contentType: "image/png" });

export type MaskEditRequest =
  | { door: "fal"; endpoint: string; root: string; body: Record<string, unknown>; width: number; height: number; references: number }
  | { door: "openai"; url: string; fields: Record<string, string>; files: { name: string; filename: string; bytes: Uint8Array }[]; width: number; height: number };
/** The request one model gets for one edit (pure: the tests read it). `extraReferences`: pictures after the model's own
 * (Seedream only — the guide is image 2, these are images 3…), described by `extra` in the prompt. */
export function maskEditRequest(model: MaskEditModel, input: { source: Rgba; mask: Rgba; words: string; extra?: string | null; extraReferences?: FalReference[] }): MaskEditRequest {
  const spec = MASK_EDIT_MODELS[model];
  const { source, mask } = input;
  const prompt = maskEditPrompt(model, input.words, input.extra);
  if (spec.door === "fal" && model === "nano3") {
    const bits = binarizeMask(mask);
    const flat: Rgba = { width: mask.width, height: mask.height, data: new Uint8Array(mask.width * mask.height * 4) };
    for (let p = 0; p < bits.length; p++) {
      flat.data.fill(bits[p], p * 4, p * 4 + 3);
      flat.data[p * 4 + 3] = 255;
    }
    return { door: "fal", endpoint: spec.endpoint, root: falQueueRoot(spec.model), width: source.width, height: source.height, references: 1,
      body: { prompt, image_urls: [referenceDataUrl(pngReference(source))], mask_image_url: referenceDataUrl(pngReference(flat)), aspect_ratio: nanoAspect(source.width, source.height),
        resolution: "1K", output_format: "png", num_images: 1, limit_generations: true } };
  }
  if (spec.door === "fal") {
    const k = seedreamFactor(source.width, source.height);
    if (!k) throw new MaskEditError("unsupported_size", `${source.width}×${source.height}`);
    const references = [pngReference(source), pngReference(guideImage(source, mask, MAGENTA)), ...(input.extraReferences ?? [])];
    return { door: "fal", endpoint: spec.endpoint, root: falQueueRoot(spec.model), width: k * source.width, height: k * source.height, references: references.length,
      body: { prompt, image_urls: references.map(referenceDataUrl), image_size: { width: k * source.width, height: k * source.height }, num_images: 1, output_format: "png", enable_safety_checker: true } };
  }
  const k = gptFactor(source.width, source.height);
  if (!k) throw new MaskEditError("unsupported_size", `${source.width}×${source.height}`);
  const markup = markupLayer(mask);
  if (!markup) throw new MaskEditError("empty_mask");
  const scaled = k === 1 ? { source, markup } : { source: fitInteger(source, k * source.width, k * source.height, { content: "whole" }).image, markup: fitInteger(markup, k * markup.width, k * markup.height, { content: "whole" }).image };
  return { door: "openai", url: "https://api.openai.com/v1/images/edits", width: k * source.width, height: k * source.height,
    fields: { model: spec.model, prompt, size: `${k * source.width}x${k * source.height}`, quality: "high", output_format: "png", n: "1", moderation: "low" },
    files: [{ name: "image[]", filename: "source.png", bytes: encodePng(scaled.source) }, { name: "markup", filename: "markup.png", bytes: encodePng(scaled.markup) }] };
}

type Answer = { bytes: Uint8Array; priceUsdMicros: number; requestId: string | null; endpoint: string; elapsedMs: number };
/** GPT Image by markup through OpenAI's edits endpoint: one multipart request, no retry; the price from the reply's usage.
 * No key, prompt or provider body reaches an error a client could see (openai-image.ts's rules). */
async function openAIEdit(apiKey: string, request: Extract<MaskEditRequest, { door: "openai" }>, fetcher: typeof fetch): Promise<Answer> {
  if (!apiKey) throw new FalImageError("not_configured");
  const form = new FormData();
  for (const [key, value] of Object.entries(request.fields)) form.append(key, value);
  for (const file of request.files) form.append(file.name, new Blob([file.bytes as BlobPart], { type: "image/png" }), file.filename);
  const started = Date.now();
  let response: Response;
  try {
    response = await fetcher(request.url, { method: "POST", redirect: "error", headers: { Authorization: "Bearer " + apiKey }, body: form, signal: AbortSignal.timeout(300_000) });
  } catch (error) {
    throw new FalImageError((error as { name?: string })?.name === "TimeoutError" ? "timeout" : "unavailable");
  }
  let value: { data?: { b64_json?: unknown }[]; usage?: { input_tokens_details?: { text_tokens?: unknown; image_tokens?: unknown }; input_tokens?: unknown; output_tokens?: unknown };
    error?: { code?: unknown; message?: unknown } } | null = null;
  try { value = await response.json(); } catch { throw new FalImageError("unavailable", `HTTP ${response.status}`); }
  if (!response.ok) {
    const code = typeof value?.error?.code === "string" ? `: ${value.error.code}` : "";
    const message = typeof value?.error?.message === "string" ? `: ${value.error.message.replace(/\b(?:sk|key)-[\w-]{6,}/gi, "[redacted]").slice(0, 200)}` : "";
    throw new FalImageError([400, 401, 403, 404, 422].includes(response.status) ? "validation" : "unavailable", `HTTP ${response.status}${code}${message}`);
  }
  const encoded = value?.data?.[0]?.b64_json;
  if (typeof encoded !== "string" || !encoded) throw new FalImageError("failed", "no image in the reply");
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  const count = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : 0);
  const details = value?.usage?.input_tokens_details;
  const usage = { textInputTokens: details ? count(details.text_tokens) : 0, imageInputTokens: details ? count(details.image_tokens) : count(value?.usage?.input_tokens), outputTokens: count(value?.usage?.output_tokens) };
  return { bytes, priceUsdMicros: openAIImageCostUsdMicros(usage), requestId: null, endpoint: "/v1/images/edits", elapsedMs: Date.now() - started };
}

export type MaskEditReport = CompositeReport & {
  model: MaskEditModel;
  /** The mask's box in the source's pixels. */
  box: { x: number; y: number; w: number; h: number };
  candidate: { width: number; height: number };
  /** The whole factor the candidate was scaled back by; null when it came at the source's size. */
  fitted: { direction: "down" | "up"; k: number } | null;
  /** Pixels outside the mask whose largest channel moved more than 8/255: the model's answer (the probe's number), then
   * the composite's (0 by construction). */
  outsideChangedBefore: number;
  outsideChangedAfter: number;
  insideChanged: number;
  seam: Omit<SeamReport, "boxes"> & { boxes: SeamReport["boxes"] };
  /** MERGE_ROUND_4 item 5: what raised the seam line — the agreement under the floor (`seamLikely`), seam pairs over
   * SEAM_SHARE_LIMIT of the mask's edge pairs, or both. */
  seamBy: { agreement: boolean; edge: boolean };
};
export type MaskEditOptions = {
  model: MaskEditModel;
  /** The server's fal key (Nano Banana 3, Seedream 5.5). */
  apiKey?: string;
  /** The server's OpenAI key (GPT Image 2.6). */
  openAIApiKey?: string;
  /** The new row: its id (a caller that reads rows by a fixed id gives it), the timeline (default: the old row's), the
   * caller's own shot fields (kept beside `edit`). */
  row?: { id?: string; timeline?: { timelineId: string; epoch: number }; shot?: Record<string, unknown> | null };
  /** Pictures after the model's own (Seedream: images 3…), and the prompt's line that says what they are. */
  extraReferences?: FalReference[];
  extra?: string | null;
  /** The caller's gate on the composite (the town plan's drift check): throw to fail the row; the cost stays on it. */
  accept?: (image: Rgba, report: MaskEditReport) => void;
  /** The stage's proof reads the raw candidate here (decoded, before any fitting). */
  observe?: (candidate: Rgba) => void;
  fetcher?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
};
export type MaskEditResult =
  | { status: "ready"; pictureId: string; revisionOf: string; model: MaskEditModel; priceUsdMicros: number; report: MaskEditReport; seam: boolean }
  | { status: "unchanged"; pictureId: string; reason: "empty_mask" }
  | { status: "failed"; pictureId: string; revisionOf: string; error: string; priceUsdMicros: number };

/** A failed row's reason: the error's code and detail, or (a caller's gate, the drift check) its message. */
const reasonOf = (error: unknown) => {
  const code = (error as { code?: unknown })?.code, detail = (error as { detail?: string | null })?.detail ?? null;
  if (typeof code !== "string") return String((error as Error)?.message ?? error).slice(0, 200);
  return `${code}${detail ? `: ${detail}` : ""}`.slice(0, 200);
};
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Edit a ready PNG picture by mask through the composite. Returns «unchanged» for an empty mask (no call, no row);
 * otherwise makes one new row, a revision of the old, «ready» with the composite or «failed» with the reason and the cost.
 * Throws only before any row is made (a source that is not a ready PNG of this campaign, a mask of another size). */
export async function editPictureByMask(ctx: PictureJobContext, pictureId: string, maskPng: Uint8Array, words: string, options: MaskEditOptions): Promise<MaskEditResult> {
  const spec = MASK_EDIT_MODELS[options.model];
  if (!spec) throw new MaskEditError("rejected", "no such edit model");
  const old = await privatePicture(ctx, pictureId);
  if (old.status !== "ready" || !old.storagePath) throw new MaskEditError("not_ready");
  const stored = await ctx.storage.get(old.storagePath);
  const source = stored && sniffImage(stored.bytes) === "image/png" ? decodePng(stored.bytes) : null;
  if (!source) throw new MaskEditError("unsupported_format", maskEditRefusal(stored ? sniffImage(stored.bytes) ?? "an unknown type" : null) ?? "image/png: the painting could not be read");
  const mask = sniffImage(maskPng) === "image/png" ? decodePng(maskPng) : null;
  if (!mask || mask.width !== source.width || mask.height !== source.height)
    throw new MaskEditError("mask_mismatch", mask ? `mask ${mask.width}×${mask.height}, source ${source.width}×${source.height}` : "not a PNG");
  const box = maskBox(binarizeMask(mask), mask.width, mask.height);
  if (!box) return { status: "unchanged", pictureId, reason: "empty_mask" };
  const request = maskEditRequest(options.model, { source, mask, words, extra: options.extra, extraReferences: options.extraReferences });

  const started = Date.now();
  const id = options.row?.id ?? crypto.randomUUID();
  const editShot = { revisionOf: pictureId, model: options.model, words: words.slice(0, 600), box };
  const baseShot = isRecord(options.row?.shot) ? options.row.shot : {};
  await createPictureRow(ctx, { id, kind: old.kind, subjectKind: old.subjectKind, subjectId: old.subjectId, composition: old.composition, timeline: options.row?.timeline ?? old.timeline,
    tier: old.tier, trigger: "redraw", model: spec.model, styleVersionId: old.styleVersionId, prompt: maskEditPrompt(options.model, words, options.extra), referenceIds: [pictureId],
    shot: { ...baseShot, edit: editShot } });
  await updatePictureRow(ctx, { id, status: "generating" });
  let priceUsdMicros = 0;
  try {
    let answer: Answer;
    if (request.door === "fal") {
      const made = await runFalQueue(options.apiKey ?? "", { endpoint: request.endpoint, root: request.root, body: request.body },
        { fetcher: options.fetcher, sleep: options.sleep, timeoutMs: options.timeoutMs ?? 240_000 });
      priceUsdMicros = options.model === "nano3"
        ? falChargedUsdMicros(spec.model as FalImageModelId, made.width ?? request.width, made.height ?? request.height, request.references, made.billableUnits)
        : falImagePriceUsdMicros(spec.model as FalImageModelId, request.width, request.height, request.references);
      answer = { bytes: made.bytes, priceUsdMicros, requestId: made.requestId, endpoint: request.endpoint, elapsedMs: made.elapsedMs };
    } else {
      answer = await openAIEdit(options.openAIApiKey ?? "", request, options.fetcher ?? fetch);
      priceUsdMicros = answer.priceUsdMicros;
    }
    const decoded = sniffImage(answer.bytes) === "image/png" ? decodePng(answer.bytes) : null;
    if (!decoded) throw new MaskEditError("unreadable", sniffImage(answer.bytes), priceUsdMicros);
    options.observe?.(decoded);
    let candidate = decoded, fitted: MaskEditReport["fitted"] = null;
    if (decoded.width !== source.width || decoded.height !== source.height) {
      fitted = exactFactor(decoded, source);
      if (!fitted) throw new CompositeError("geometry_mismatch", `candidate ${decoded.width}×${decoded.height}, source ${source.width}×${source.height}`);
      candidate = fitInteger(decoded, source.width, source.height, { content: "whole" }).image;
    }
    const before = changedShare(source, candidate, mask);
    const { image, report: composite } = compositeProtected(source, candidate, mask);
    const after = changedShare(source, image, mask);
    const seam = seamReport(source, candidate, mask);
    const warning = seamWarning(composite, seam);
    const report: MaskEditReport = { ...composite, warnings: [...composite.warnings, ...(warning.edge ? [SEAM_EDGE_WARNING] : [])], model: options.model, box,
      candidate: { width: decoded.width, height: decoded.height }, fitted,
      outsideChangedBefore: before.share, outsideChangedAfter: after.share, insideChanged: changedShare(source, candidate, mask, { region: "inside" }).share,
      seam: { ...seam, boxes: seam.boxes.slice(0, 8) }, seamBy: { agreement: warning.agreement, edge: warning.edge } };
    options.accept?.(image, report);
    const png = encodePng(image);
    const storagePath = pictureStoragePath(ctx.campaignId, id, "image/png");
    await ctx.storage.put(storagePath, png, "image/png");
    // the report on the row (its private shot), while it is still «generating»; then the row is ready
    await briefPictureRow(ctx, { id, prompt: maskEditPrompt(options.model, words, options.extra), referenceIds: [pictureId],
      shot: { ...baseShot, edit: { ...editShot, report, seam: warning.seam } } });
    await updatePictureRow(ctx, { id, status: "ready", output: { storagePath, contentType: "image/png", width: image.width, height: image.height, bytes: png.byteLength, sha256: ctx.sha256(png) },
      costUsdMicros: priceUsdMicros, ...(answer.requestId ? { requestId: answer.requestId } : {}), elapsedMs: Date.now() - started, model: spec.model });
    ctx.log?.("picture_mask_edit", { campaignId: ctx.campaignId, pictureId: id, revisionOf: pictureId, model: options.model, ms: Date.now() - started, providerMs: answer.elapsedMs,
      costUsdMicros: priceUsdMicros, edited: composite.editedPixels, agreement: composite.candidateAgreement, seam: warning.seam, seamShare: seam.seamShare, outsideBefore: before.share, fitted });
    return { status: "ready", pictureId: id, revisionOf: pictureId, model: options.model, priceUsdMicros, report, seam: warning.seam };
  } catch (error) {
    if (error instanceof MaskEditError && error.priceUsdMicros) priceUsdMicros = error.priceUsdMicros;
    const reason = reasonOf(error);
    await updatePictureRow(ctx, { id, status: "failed", error: reason, costUsdMicros: priceUsdMicros, elapsedMs: Date.now() - started }).catch(() => {});
    ctx.log?.("picture_mask_edit", { campaignId: ctx.campaignId, pictureId: id, revisionOf: pictureId, model: options.model, ok: false, error: reason, costUsdMicros: priceUsdMicros });
    return { status: "failed", pictureId: id, revisionOf: pictureId, error: reason, priceUsdMicros };
  }
}

/** The seam warning a row carries (its private shot, read on the server): true when the composite's agreement was under
 * the floor or its seam pairs passed SEAM_SHARE_LIMIT of the mask's edge. Rows that are no mask edit carry none. */
export const rowSeam = (shot: unknown) => isRecord(shot) && isRecord(shot.edit) && shot.edit.seam === true;
