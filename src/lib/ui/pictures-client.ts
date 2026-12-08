// Client transport of the Stage V picture board: the server decides and draws,
// the client reads projections and asks for pictures by action.
import { readJson } from "../persistence/client.ts";
import { parsePictureBoard, type PictureBoard } from "../visual-frame/pictures.ts";
import { kmeansPalette, referenceStats, type LookStats, type StyleLook, type Swatch } from "../visual-frame/palette.ts";

export type PicturesAction =
  | "pictures.frame" | "pictures.anchor" | "pictures.autopilot" | "pictures.restyle" | "pictures.settings"
  | "pictures.style.save" | "pictures.style.activate" | "pictures.style.clear" | "pictures.hide"
  | "pictures.profile.save" | "pictures.profile.draft"
  /** Fix S3-accept Е1: the «Судьбы» cards' missing portraits, one batch. */
  | "pictures.fates" | "pictures.opening"
  /** MAPS_2 Part 2: the open fight's foe kinds without a token picture. */
  | "pictures.kinds"
  /** ENGINE_2D_3A: «The look of this world» — three candidates from the owner's words; the pick saved as the campaign style. */
  | "pictures.look.candidates" | "pictures.look.save"
  /** PICTURE_COMPOSER_1: a picture composed by hand from the scene's records. */
  | "pictures.compose";
export type PicturesTransport = {
  board: (campaignId: string) => Promise<PictureBoard>;
  send: (action: PicturesAction, campaignId: string, input: unknown) => Promise<unknown>;
};
export const defaultPicturesTransport: PicturesTransport = {
  board: async (campaignId) => {
    const board = parsePictureBoard(await readJson(`/api/visual-frame?action=pictures&campaignId=${encodeURIComponent(campaignId)}`));
    if (!board) throw new Error("unavailable");
    return board;
  },
  send: (action, campaignId, input) =>
    readJson("/api/visual-frame", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, campaignId, input }) }),
};

/** MERGE_PLAY_2 a4.1 / a4.3: a picture's palette (eight swatches, k-means) and its mean saturation and value, computed
 * in the browser on a canvas (≤ 512 px wide) — the numbers the server keeps as the style's palette card. Same-origin or
 * data URLs only (a storage-host URL would taint the canvas). Null when the picture cannot be read. */
export async function lookFromImage(src: string, maxWidth = 512): Promise<({ palette: Swatch[] } & LookStats) | null> {
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = src;
    await image.decode();
    const width = Math.max(1, Math.min(maxWidth, image.naturalWidth)), height = Math.max(1, Math.round((image.naturalHeight * width) / Math.max(1, image.naturalWidth)));
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    const palette = kmeansPalette(pixels, width, height);
    return palette.length ? { palette, ...referenceStats(pixels, width, height) } : null;
  } catch {
    return null;
  }
}

export type StyleLookAnswer = { styleId: string | null; look: StyleLook | null; needsPalette: boolean };
/** The campaign style's look as the play surface reads it (numbers only; see src/app/api/place/[action]). */
export const readStyleLook = (campaignId: string) => readJson<StyleLookAnswer>(`/api/place/look?campaignId=${encodeURIComponent(campaignId)}`);
/** A style with a reference and no palette card: computed once here from the reference (same-origin door) and kept. */
export async function computeStyleLook(campaignId: string, styleId: string): Promise<StyleLookAnswer | null> {
  const numbers = await lookFromImage(`/api/place/style?campaignId=${encodeURIComponent(campaignId)}`);
  if (!numbers) return null;
  return readJson<StyleLookAnswer>("/api/place/look", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ campaignId, input: { styleId, ...numbers } }) });
}

/** Reads a chosen image file as a data URL for a style reference (bounded size). */
export function readImageAsDataUrl(file: Blob, maxBytes = 5_000_000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) { reject(new Error("too_large")); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("unreadable"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}
