import "server-only";
import { PersistenceError } from "../errors";
import { isUuid } from "../../persistence/validation";
import { activeStyle, type PictureStyle } from "../../visual-frame/pictures";
import { loadReferences } from "../../visual-frame/picture-job";
import { decodePaletteCard, encodePaletteCard } from "../../visual-frame/palette-card";
import { isUnit, paletteWords, parsePalette, type LookStats, type StyleLook, type Swatch } from "../../visual-frame/palette";
import { lookMapPrompt, lookMapPromptPlain, MAP_TWIN_MODEL, styleMapPath, stylePalettePath } from "../../visual-frame/look";
import { FalImageError, generateFalImage, isContentRefusal, sniffImage, type FalReference } from "../../visual-frame/fal-image";
import { boardOf, picturesContext, type PicturesContext } from "./pictures-store";

// MERGE_PLAY_2 a4.1–a4.3: the campaign style as the painters and the surface read it — the palette card (the eight
// swatches and the reference's mean saturation and value, computed once by the browser when the look is picked) and the
// map twin (the same world from above, made once after the pick) beside the style picture in the private media bucket.
// Nothing here reaches a client but the numbers; the twin's paid call runs after the response with the server's FAL_KEY.

const BUCKET = "rpg-media";
const log = (event: string, data: Record<string, unknown>) => console.info(JSON.stringify({ event, ...data }));
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** The files beside a style's reference (one listing). */
async function styleFiles(ctx: PicturesContext, styleId: string): Promise<Set<string>> {
  const response = await ctx.client.storage.from(BUCKET).list(`styles/${styleId}`, { limit: 20 });
  if (response.error) return new Set();
  return new Set((response.data ?? []).map((row) => row.name));
}

/** The look of a style: its palette card read back, whether its map twin exists. Null without a card. */
export async function styleLookOf(ctx: PicturesContext, style: Pick<PictureStyle, "id" | "hasReference">): Promise<StyleLook | null> {
  if (!style.hasReference) return null;
  const files = await styleFiles(ctx, style.id);
  if (!files.has("palette.png")) return null;
  const object = await ctx.storage.get(stylePalettePath(style.id)).catch(() => null);
  const card = object ? decodePaletteCard(object.bytes) : null;
  return card ? { styleId: style.id, palette: card.palette, saturation: card.saturation, value: card.value, mapTwin: files.has("map.jpg") } : null;
}

export type StyleLookAnswer = { styleId: string | null; look: StyleLook | null; needsPalette: boolean };
/** What the surface reads: the active style's look; `needsPalette` — a reference with no card yet (a style uploaded in
 * Settings, or one from before this stage): the browser computes it once from the reference and posts it. */
export async function readStyleLook(campaignId: string): Promise<StyleLookAnswer> {
  const ctx = await picturesContext(campaignId);
  const style = activeStyle(await boardOf(ctx));
  if (!style?.hasReference) return { styleId: style?.id ?? null, look: null, needsPalette: false };
  const look = await styleLookOf(ctx, style);
  return { styleId: style.id, look, needsPalette: !look };
}

/** The numbers as the browser posts them: { palette (≤ 8 swatches), saturation, value }; else null. */
export function parseLookNumbers(value: unknown): ({ palette: Swatch[] } & LookStats) | null {
  if (!isRecord(value)) return null;
  const palette = parsePalette(value.palette);
  if (!palette || !isUnit(value.saturation) || !isUnit(value.value)) return null;
  return { palette, saturation: value.saturation, value: value.value };
}

/** Keeps a style's palette card (once: a card already there stays). */
export async function storePaletteCard(ctx: PicturesContext, styleId: string, look: { palette: Swatch[] } & LookStats) {
  const files = await styleFiles(ctx, styleId);
  if (files.has("palette.png")) return false;
  await ctx.storage.put(stylePalettePath(styleId), encodePaletteCard(look.palette, look), "image/png");
  return true;
}

/** The lazy path: the browser computed the active style's numbers from its reference; kept once. */
export async function saveStyleLook(campaignId: string, value: unknown): Promise<StyleLookAnswer> {
  const numbers = parseLookNumbers(value);
  if (!isRecord(value) || !isUuid(value.styleId) || !numbers) throw new PersistenceError("validation");
  const ctx = await picturesContext(campaignId);
  const style = activeStyle(await boardOf(ctx));
  if (!style?.hasReference || style.id !== value.styleId) throw new PersistenceError("conflict");
  await storePaletteCard(ctx, style.id, numbers).catch(() => false);
  const look = await styleLookOf(ctx, style);
  log("style_palette_saved", { campaignId, styleId: style.id, ok: !!look, path: "lazy" });
  return { styleId: style.id, look, needsPalette: !look };
}

/** The active style's reference pixels, for the same-origin door the browser computes the palette from. */
export async function activeStyleReference(campaignId: string): Promise<FalReference> {
  const ctx = await picturesContext(campaignId);
  const style = activeStyle(await boardOf(ctx));
  if (!style?.hasReference) throw new PersistenceError("not_found");
  const [reference] = await loadReferences(ctx, [style.id]);
  if (!reference) throw new PersistenceError("not_found");
  return reference;
}

/** A style's map twin, when it has one. */
export async function mapTwinOf(ctx: PicturesContext, styleId: string): Promise<FalReference | null> {
  const object = await ctx.storage.get(styleMapPath(styleId)).catch(() => null);
  return object && sniffImage(object.bytes) ? object : null;
}

/** a4.2: the map twin of a picked look — the same world seen from above as a painted map, the same look words and
 * palette, the chosen landscape as the one reference; Nano Banana Pro edit, one call (one plain re-submit after a
 * content-checker refusal, never a loop). Made once per style; a failure leaves the landscape as the map painter's
 * reference and says nothing. */
export async function makeMapTwin(campaignId: string, input: { styleId: string; words: string; palette: Swatch[] | null }) {
  const started = Date.now();
  const apiKey = process.env.FAL_KEY ?? "";
  if (!apiKey) return;
  try {
    const ctx = await picturesContext(campaignId);
    if ((await styleFiles(ctx, input.styleId)).has("map.jpg")) return;
    const [reference] = await loadReferences(ctx, [input.styleId]);
    if (!reference) return;
    const prompt = lookMapPrompt(input.words, paletteWords(input.palette));
    const ask = (text: string) => generateFalImage(apiKey, { model: MAP_TWIN_MODEL, prompt: text, size: "landscape_16_9", format: "jpeg", references: [reference] });
    const image = await ask(prompt).catch((error) => { if (isContentRefusal(error)) return ask(lookMapPromptPlain(input.words)); throw error; });
    await ctx.storage.put(styleMapPath(input.styleId), image.bytes, image.contentType);
    log("look_map_twin", { campaignId, styleId: input.styleId, ok: true, ms: Date.now() - started, providerMs: image.elapsedMs, costUsdMicros: image.priceUsdMicros, model: image.model });
  } catch (error) {
    log("look_map_twin", { campaignId, styleId: input.styleId, ok: false, ms: Date.now() - started, error: error instanceof FalImageError ? `${error.code}${error.detail ? `: ${error.detail}` : ""}`.slice(0, 200) : String((error as Error)?.message ?? error).slice(0, 200) });
  }
}
