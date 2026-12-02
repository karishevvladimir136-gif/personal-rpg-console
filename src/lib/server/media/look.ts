import "server-only";
// ENGINE_2D_3A Part 3 item 8: the server side of «The look of this world». Three
// candidates drawn on FLUX.2 [pro] with the server's FAL_KEY (never sent to a client),
// each stored at once in the campaign's private media as a style reference waiting to
// be picked; the pick names a candidate by id and saves it as the campaign's active
// style (the owner's words are its style text). No picture leaves fal but to here.
// MERGE_PLAY_2 a4.2 / a4.3: the pick also keeps the palette card and makes the map twin.
import { PersistenceError } from "../errors";
import { isUuid } from "../../persistence/validation";
import { FalImageError } from "../../visual-frame/fal-image";
import { parsePictureStyle } from "../../visual-frame/pictures";
import { styleStoragePath } from "../../visual-frame/picture-job";
import { LOOK_LABEL, LOOK_MODEL, LOOK_SEEDS, LOOK_SIZE, lookPrompt, lookPromptPlain, lookWords, type LookCandidates } from "../../visual-frame/look";
import { falImage } from "./fal-image-provider";
import { picturesContext } from "./pictures-store";
import { makeMapTwin, parseLookNumbers, storePaletteCard } from "./style-look";
import type { Schedule } from "./pictures-service";

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export async function lookCandidates(campaignId: string, value: unknown): Promise<LookCandidates> {
  const words = isRecord(value) ? lookWords(value.words) : null;
  if (!words) throw new PersistenceError("validation");
  const ctx = await picturesContext(campaignId);
  if (!process.env.FAL_KEY) throw new PersistenceError("not_configured");
  const prompt = lookPrompt(words);
  let made;
  try {
    made = await Promise.all(LOOK_SEEDS.map(async (seed) => {
      // one plain re-submit after a content-checker refusal (as the picture service does), never a loop
      const image = await falImage({ model: LOOK_MODEL, prompt, size: LOOK_SIZE, format: "jpeg", seed }).catch((error) => {
        if (error instanceof FalImageError && error.code === "validation") return falImage({ model: LOOK_MODEL, prompt: lookPromptPlain(words), size: LOOK_SIZE, format: "jpeg", seed });
        throw error;
      });
      const id = crypto.randomUUID();
      await ctx.storage.put(styleStoragePath(id, image.contentType), image.bytes, image.contentType);
      return { id, dataUrl: `data:${image.contentType};base64,${Buffer.from(image.bytes).toString("base64")}`, width: image.width, height: image.height, price: image.priceUsdMicros };
    }));
  } catch (error) {
    if (error instanceof PersistenceError) throw error;
    ctx.log?.("look_candidates_failed", { reason: error instanceof FalImageError ? error.code : "unknown" });
    throw new PersistenceError("unavailable");
  }
  const costUsdMicros = made.reduce((sum, row) => sum + row.price, 0);
  ctx.log?.("look_candidates", { campaignId, count: made.length, costUsdMicros });
  return { words, candidates: made.map(({ id, dataUrl, width, height }) => ({ id, dataUrl, width, height })), costUsdMicros };
}

/** The pick: the stored candidate becomes the campaign's active style, the owner's words its text.
 * MERGE_PLAY_2 a4.2 / a4.3: `look` — the palette and the mean saturation and value the browser computed from the picked
 * picture (palette.ts) — is kept as the style's palette card; then, after the response, the map twin is made once
 * (style-look.ts makeMapTwin; skipped without the server's fal key). */
export async function saveLook(campaignId: string, value: unknown, schedule?: Schedule) {
  const words = isRecord(value) ? lookWords(value.words) : null;
  if (!isRecord(value) || !words || !isUuid(value.candidateId)) throw new PersistenceError("validation");
  const look = value.look === undefined || value.look === null ? null : parseLookNumbers(value.look);
  if (value.look !== undefined && value.look !== null && !look) throw new PersistenceError("validation");
  const ctx = await picturesContext(campaignId);
  const storagePath = styleStoragePath(value.candidateId, "image/jpeg");
  const object = await ctx.storage.get(storagePath);
  if (!object) throw new PersistenceError("not_found");
  const label = value.language === "ru" ? LOOK_LABEL.ru : LOOK_LABEL.en;
  const style = parsePictureStyle(await ctx.rpc("style.save", { id: value.candidateId, scope: "campaign", preset: "custom", label, styleText: words,
    reference: { storagePath, sha256: ctx.sha256(object.bytes), contentType: object.contentType }, activate: true }));
  if (!style) throw new PersistenceError("unavailable");
  if (look) await storePaletteCard(ctx, style.id, look).catch(() => false);
  if (schedule && process.env.FAL_KEY) {
    const styleId = style.id;
    schedule(() => makeMapTwin(campaignId, { styleId, words, palette: look?.palette ?? null }));
  }
  return style;
}
