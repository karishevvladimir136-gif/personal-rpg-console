// The paid work of one Stage V picture, over an injected context (rows through
// the rpg_pictures RPC, pixels through the private bucket): references, one
// request to the model's provider (fal's queue or OpenAI's images API, polish 2),
// at most one softened re-submit after a content refusal and one bounded fallback
// model, storage, the row's result. Errors end in the row, never in a retry loop.
// No environment access: the server passes the keys, tests pass fakes.
// MERGE_ROUND_4 item 4: a token cut-out keeps the model's full PNG as the row's picture (for zoom and later cuts); the
// 64-px hard-edged token (token-edge.ts) is derived beside it — a second stored file, `<id>.token.png`, its metadata on
// the row's private shot (`tokenFile`, written by `picture.brief` while the row is still «generating»: no migration) —
// and that is what the grid draws (pictureFilePath, `variant=token`).
import { isUuid } from "../persistence/validation.ts";
import { FAL_SIZES, FAST_FAL_IMAGE_MODEL, falModel, generateFalImage, isContentRefusal, paintsPng, softenPrompt, type FalImageModelId, type FalReference } from "./fal-image.ts";
import { generateOpenAIImage, type OpenAIImageModelId } from "./openai-image.ts";
import { isOpenAIPictureModel, maxReferencesFor, parsePicture, pictureSizeFor, type PictureComposition, type PictureSubjectKind, type PictureTier, type PictureTrigger, type PublicPicture } from "./pictures.ts";
import { composedSizeOf } from "./composer.ts";
import { tokenEdge, type TokenEdgeReport } from "../pictures/token-edge.ts";

export type PictureRpcAction = "read" | "settings.save" | "style.save" | "style.activate" | "style.clear" | "picture.create" | "picture.update" | "picture.hide" | "picture.private" | "style.private" | "picture.brief" | "profile.save" | "picture.review";
export type PictureJobContext = {
  campaignId: string;
  rpc: (action: PictureRpcAction, payload?: unknown) => Promise<unknown>;
  storage: {
    put: (path: string, bytes: Uint8Array, contentType: string) => Promise<void>;
    get: (path: string) => Promise<FalReference | null>;
  };
  sha256: (bytes: Uint8Array) => string;
  log?: (event: string, data: Record<string, unknown>) => void;
};
export class PictureJobError extends Error {
  code: "validation" | "conflict" | "not_found" | "unavailable";
  constructor(code: PictureJobError["code"]) { super(code); this.code = code; }
}

const extension = (contentType: string) => (contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg");
export const pictureStoragePath = (campaignId: string, pictureId: string, contentType: string) => `${campaignId}/pictures/${pictureId}.${extension(contentType)}`;
export const styleStoragePath = (styleId: string, contentType: string) => `styles/${styleId}/reference.${extension(contentType)}`;
/** MERGE_ROUND_4 item 4: the token derived beside a cut-out's full PNG. */
export const tokenStoragePath = (campaignId: string, pictureId: string) => `${campaignId}/pictures/${pictureId}.token.png`;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const count = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
/** The token file a row's private shot names (MERGE_ROUND_4 item 4); null for a row without one (an old row, the
 * `RPG_TOKEN_EDGE=model` path, a cut-out the edge could not read). */
export type TokenFile = { storagePath: string; contentType: "image/png"; width: number; height: number; bytes: number; sha256: string };
export function tokenFileOf(shot: unknown): TokenFile | null {
  const file = isRecord(shot) ? shot.tokenFile : null;
  if (!isRecord(file) || typeof file.storagePath !== "string" || file.storagePath.length > 500 || !file.storagePath.endsWith(".token.png") || file.storagePath.includes("..") ||
    file.storagePath.includes("\\") || file.contentType !== "image/png" || !count(file.width) || !count(file.height) || !count(file.bytes) || typeof file.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(file.sha256))
    return null;
  return { storagePath: file.storagePath, contentType: "image/png", width: file.width as number, height: file.height as number, bytes: file.bytes as number, sha256: file.sha256 };
}
/** Which stored file a picture's URL serves: `token` — the token file when the row has one in this campaign (the grid's
 * discs), else the picture itself (an old row: the full picture, as before); `full` — the picture itself (zoom, the
 * gallery, references). */
export function pictureFilePath(picture: { storagePath: string | null; shot: unknown }, campaignId: string, variant: "full" | "token" = "full"): string | null {
  if (variant === "token") {
    const token = tokenFileOf(picture.shot);
    if (token && token.storagePath.startsWith(`${campaignId}/pictures/`)) return token.storagePath;
  }
  return picture.storagePath;
}

export type PrivatePicture = PublicPicture & { prompt: string; shot: unknown; storagePath: string | null; contentType: string | null; sha256: string | null; referenceIds: string[]; requestId: string | null };
export async function privatePicture(ctx: PictureJobContext, id: string): Promise<PrivatePicture> {
  const raw = await ctx.rpc("picture.private", { id }) as Record<string, unknown>;
  const picture = parsePicture(raw);
  if (!picture || typeof raw.prompt !== "string") throw new PictureJobError("unavailable");
  return { ...picture, prompt: raw.prompt, shot: raw.shot ?? null, storagePath: typeof raw.storagePath === "string" ? raw.storagePath : null,
    contentType: typeof raw.contentType === "string" ? raw.contentType : null, sha256: typeof raw.sha256 === "string" ? raw.sha256 : null,
    referenceIds: Array.isArray(raw.referenceIds) ? raw.referenceIds.filter((v): v is string => isUuid(v)) : [], requestId: typeof raw.requestId === "string" ? raw.requestId : null };
}
export type CreatePictureInput = {
  id: string; kind: "frame" | "anchor"; subjectKind: PictureSubjectKind; subjectId: string; composition: PictureComposition;
  timeline: { timelineId: string; epoch: number }; tier: PictureTier; trigger: PictureTrigger; model: string; styleVersionId: string | null;
  shot: unknown; prompt: string; referenceIds: string[];
  /** Fix run E (item 78b): the shot's moment in the campaign language. */
  caption?: string | null;
};
export async function createPictureRow(ctx: PictureJobContext, input: CreatePictureInput) {
  const picture = parsePicture(await ctx.rpc("picture.create", input));
  if (!picture) throw new PictureJobError("unavailable");
  return picture;
}
export async function updatePictureRow(ctx: PictureJobContext, payload: Record<string, unknown>) {
  return parsePicture(await ctx.rpc("picture.update", payload));
}
/** Polish 2 §3: a queued or generating picture takes its brief — the compiled prompt, the shot with
 * the brief inside (private), the references the brief needs. */
export async function briefPictureRow(ctx: PictureJobContext, payload: { id: string; prompt: string; shot: unknown; referenceIds: string[]; caption?: string | null }) {
  return parsePicture(await ctx.rpc("picture.brief", payload));
}
/** Fix run E (item 79): a ready picture takes its vision check's review once. */
export async function reviewPictureRow(ctx: PictureJobContext, payload: { id: string; review: Record<string, unknown> }) {
  return parsePicture(await ctx.rpc("picture.review", payload));
}

/** The pixels of reference pictures (ready pictures or style references of this campaign), in order; a missing object is skipped. */
export async function loadReferences(ctx: PictureJobContext, ids: string[]): Promise<FalReference[]> {
  const references: FalReference[] = [];
  for (const id of ids) {
    let path: string | null = null;
    try {
      const picture = await privatePicture(ctx, id);
      // MERGE_ROUND_2 decision 12: a dungeon level's painting (the whole level) is no reference for another picture
      const dungeon = !!picture.shot && typeof picture.shot === "object" && "dungeon" in picture.shot;
      path = picture.status === "ready" && !dungeon ? picture.storagePath : null;
    } catch (error) {
      if ((error as { code?: string })?.code !== "not_found") throw error;
      try {
        const style = await ctx.rpc("style.private", { styleId: id }) as Record<string, unknown>;
        path = typeof style.referencePath === "string" ? style.referencePath : null;
      } catch (inner) {
        if ((inner as { code?: string })?.code !== "not_found") throw inner;
      }
    }
    if (!path) continue;
    const object = await ctx.storage.get(path);
    if (object) references.push(object);
  }
  return references;
}

export type PictureJobOptions = {
  /** The server's fal key (fal models). */
  apiKey: string;
  /** The server's OpenAI key (GPT Image models); the same presence check as fal's: empty means «not configured». */
  openAIApiKey?: string;
  extraCostUsdMicros?: number;
  fetcher?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** MASK_COMPOSITE_1 Part 2: a token cut-out's edge — «pixel» (the default): alpha binarised (a keyed ground cut by its
   * measured key first) and the figure scaled to the token's size by a whole factor (token-edge.ts), stored beside the
   * model's full PNG (MERGE_ROUND_4 item 4); «model»: the old path, the model's PNG as it came and no token derived (kept
   * for the comparison; the server's RPG_TOKEN_EDGE=model). */
  tokenEdge?: "pixel" | "model";
};
type Drawn = { bytes: Uint8Array; contentType: "image/png" | "image/jpeg" | "image/webp"; width: number; height: number; model: string; endpoint: string; requestId: string | null; priceUsdMicros: number; elapsedMs: number;
  /** MERGE_ROUND_4 item 4: the token derived from the cut-out (the row keeps `bytes`, the model's full PNG). */
  token?: { bytes: Uint8Array; width: number; height: number; edge: TokenEdgeReport } };

/** One request to whichever provider serves the model: fal's queue or OpenAI's images API. The
 * price comes back with the picture (fal at its list price, OpenAI from the reply's usage), so the
 * ledger and the daily cap see both the same way. */
async function draw(model: string, prompt: string, composition: PictureComposition, references: FalReference[], options: PictureJobOptions, shot: unknown = null): Promise<Drawn> {
  // PICTURE_COMPOSER_1: a composed picture is drawn at the aspect the hand chose (kept in its private shot)
  const size = composedSizeOf(shot, model) ?? pictureSizeFor(model, composition);
  if (isOpenAIPictureModel(model)) {
    const [width, height] = FAL_SIZES[size];
    const result = await generateOpenAIImage(options.openAIApiKey ?? "", {
      model: model as OpenAIImageModelId, prompt, width, height, quality: "high", format: "jpeg", references: references.slice(0, maxReferencesFor(model)),
      // The app draws fights and wounds: the permissive moderation level the API offers; a block is still a refusal.
      moderation: "low",
    }, { fetcher: options.fetcher });
    return { ...result, requestId: null };
  }
  // MERGE_ROUND_2 decision 11: a token on a model that cuts out (Nano Banana 3) comes as a PNG on a transparent ground;
  // MERGE_ROUND_4 item 7: the painters a mask edit may take (Seedream 5.5, Nano Banana 3) return PNG whatever they draw
  const spec = falModel(model);
  const cutOut = composition === "token" && !!spec && "transparent" in spec;
  const result = await generateFalImage(options.apiKey, {
    model: model as FalImageModelId, prompt, size, format: cutOut || paintsPng(model) ? "png" : "jpeg", references: references.slice(0, maxReferencesFor(model)), ...(cutOut ? { transparent: true } : {}),
    ...(model === "fal-ai/flux-2-pro" && (composition === "portrait" || composition === "figure") ? { safetyTolerance: "4" as const } : {}),
  }, { fetcher: options.fetcher, sleep: options.sleep });
  // MASK_COMPOSITE_1 Part 2: the cut-out's edge (binarised alpha, whole-factor scaling); unreadable or empty: no token.
  // MERGE_ROUND_4 item 4: derived beside the model's PNG, which stays the row's picture
  const edged = cutOut && options.tokenEdge !== "model" && result.contentType === "image/png" ? tokenEdge(result.bytes) : null;
  return edged ? { ...result, token: { bytes: edged.png, width: edged.width, height: edged.height, edge: edged.report } } : result;
}

/** MERGE_ROUND_4 item 4: the token beside the cut-out — its file, then its metadata on the row's private shot (`tokenFile`,
 * by `picture.brief` while the row is «generating»; the prompt, references and caption as they are). A failure here
 * leaves the picture without a token (the grid draws the full picture, as for an old row) and is logged; the picture
 * itself is not failed for it. */
async function storeToken(ctx: PictureJobContext, picture: PrivatePicture, token: NonNullable<Drawn["token"]>): Promise<TokenFile | null> {
  try {
    const storagePath = tokenStoragePath(ctx.campaignId, picture.id);
    await ctx.storage.put(storagePath, token.bytes, "image/png");
    const tokenFile: TokenFile = { storagePath, contentType: "image/png", width: token.width, height: token.height, bytes: token.bytes.byteLength, sha256: ctx.sha256(token.bytes) };
    await briefPictureRow(ctx, { id: picture.id, prompt: picture.prompt, referenceIds: picture.referenceIds, shot: { ...(isRecord(picture.shot) ? picture.shot : {}), tokenFile } });
    return tokenFile;
  } catch (error) {
    ctx.log?.("picture_token_failed", { campaignId: ctx.campaignId, pictureId: picture.id, code: (error as { code?: string })?.code ?? "failed" });
    return null;
  }
}

/** The ladder after a content refusal: one softened re-submit on the same model, then — bounded, a third
 * and last request — another model without that checker: FLUX.2 [pro] hands the picture to the fast
 * [klein] (Stage V bench), GPT Image 2.5 Flare to Sunburst (polish 2: Flare refused the cut-forearm shot
 * twice in three, Sunburst never). Nothing else retries. */
export const refusalFallbackModel = (model: string): string | null =>
  model === "fal-ai/flux-2-pro" ? FAST_FAL_IMAGE_MODEL : model === "gpt-image-2.5-flare" ? "gpt-image-2.5-sunburst" : null;

export async function runPictureJob(ctx: PictureJobContext, pictureId: string, options: PictureJobOptions) {
  const started = Date.now();
  const log = ctx.log ?? (() => {});
  const picture = await privatePicture(ctx, pictureId);
  if (picture.status !== "queued") return picture;
  await updatePictureRow(ctx, { id: pictureId, status: "generating" });
  let costUsdMicros = options.extraCostUsdMicros ?? 0;
  try {
    const references: FalReference[] = picture.referenceIds.length ? await loadReferences(ctx, picture.referenceIds) : [];
    const model = picture.model;
    const call = (prompt: string, drawWith = model) => draw(drawWith, prompt, picture.composition, references, options, picture.shot);
    let result: Drawn;
    try {
      result = await call(picture.prompt);
    } catch (error) {
      if (!isContentRefusal(error)) throw error;
      // The checker refused the prompt itself: one re-submit with a softened description, never a loop.
      log("picture_content_refusal", { campaignId: ctx.campaignId, pictureId, model, detail: (error as { detail?: string }).detail ?? null });
      try {
        result = await call(softenPrompt(picture.prompt));
      } catch (second) {
        const fallback = refusalFallbackModel(model);
        if (!isContentRefusal(second) || !fallback) throw second;
        log("picture_fast_fallback", { campaignId: ctx.campaignId, pictureId, model, fallback, detail: (second as { detail?: string }).detail ?? null });
        result = await call(picture.prompt, fallback);
      }
    }
    costUsdMicros += result.priceUsdMicros;
    const storagePath = pictureStoragePath(ctx.campaignId, pictureId, result.contentType);
    await ctx.storage.put(storagePath, result.bytes, result.contentType);
    const tokenFile = result.token ? await storeToken(ctx, picture, result.token) : null;
    const ready = await updatePictureRow(ctx, {
      id: pictureId, status: "ready",
      output: { storagePath, contentType: result.contentType, width: result.width, height: result.height, bytes: result.bytes.byteLength, sha256: ctx.sha256(result.bytes) },
      costUsdMicros, ...(result.requestId ? { requestId: result.requestId } : {}), elapsedMs: Date.now() - started, model: result.model,
    });
    log("picture_ready", { campaignId: ctx.campaignId, pictureId, kind: picture.kind, model: result.model, endpoint: result.endpoint, references: references.length, ms: Date.now() - started, providerMs: result.elapsedMs, costUsdMicros,
      ...(result.token ? { tokenEdge: { way: result.token.edge.way, partialBefore: result.token.edge.before.partial, factor: result.token.edge.factor, size: result.token.edge.size, stored: !!tokenFile } } : {}) });
    return ready;
  } catch (error) {
    const code = (error as { code?: string })?.code ?? "failed";
    const detail = (error as { detail?: string })?.detail ?? null;
    // The shot's cost stays in the ledger even when the picture failed.
    const failed = await updatePictureRow(ctx, { id: pictureId, status: "failed", error: `${code}${detail ? `: ${detail}` : ""}`.slice(0, 200), costUsdMicros, elapsedMs: Date.now() - started });
    log("picture_failed", { campaignId: ctx.campaignId, pictureId, kind: picture.kind, code, detail, ms: Date.now() - started });
    return failed;
  }
}
