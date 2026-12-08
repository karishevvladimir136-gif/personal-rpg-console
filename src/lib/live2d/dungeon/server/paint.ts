// DUNGEON_1 Part 3: the level's painting — our own sketch (sketch.ts) repainted by the place painter for maps (Nano Banana
// Pro edit, through the app's fal adapter), fitted onto the level's grid; and the fog-cut picture the client may see.
// The caller passes the key (the server's FAL_KEY, or a script's) — nothing here reads the environment or logs it.
// One painting per sketch: the sketch's hash names it, so the same laid level is never painted twice; a level that grows
// a room gets a new sketch and, when asked, a new painting. A failed painter leaves the level drawn in ink on the canvas.
import { createHash } from "node:crypto";
import { generateFalImage, falImagePriceUsdMicros, FAL_SIZES, type FalImageModelId } from "../../../visual-frame/fal-image.ts";
import type { Level } from "../level.ts";
import type { Exploration } from "../explore.ts";
import { dungeonView } from "../view.ts";
import { ASPECT_SIZE, fitPainting, fogCut, levelSketch, paintPrompt, type SketchFrame } from "../sketch.ts";
import { decodePng, encodePng } from "./png.ts";

export const DUNGEON_PAINTER: FalImageModelId = "fal-ai/nano-banana-pro";
/** Pixels a cell in the stored painting (fitted): 60 cells → 1440 px. */
export const PAINTED_PX = 24;

export type LevelSketch = { png: Uint8Array; frame: SketchFrame; key: string; prompt: string };
export function sketchFor(level: Level, style = ""): LevelSketch {
  const { image, frame } = levelSketch(level, 16);
  const png = encodePng(image);
  const prompt = paintPrompt(level, style);
  const key = createHash("sha256").update(png).update(prompt).digest("hex").slice(0, 24);
  return { png, frame, key, prompt };
}

export type Painting = { png: Uint8Array; width: number; height: number; key: string; model: string; priceUsdMicros: number; elapsedMs: number; requestId: string | null };
/** One painting of the sketch (one call, no retry); fitted onto the grid at PAINTED_PX a cell, as PNG. */
export async function paintLevel(falKey: string, sketch: LevelSketch, options: { fetcher?: typeof fetch; timeoutMs?: number } = {}): Promise<Painting> {
  const made = await generateFalImage(falKey, { model: DUNGEON_PAINTER, prompt: sketch.prompt, size: ASPECT_SIZE[sketch.frame.aspect], format: "png",
    references: [{ bytes: sketch.png, contentType: "image/png" }] }, { fetcher: options.fetcher, timeoutMs: options.timeoutMs ?? 180_000 });
  const decoded = made.contentType === "image/png" ? decodePng(made.bytes) : null;
  if (!decoded) throw new Error("dungeon_painting_unreadable");
  const fitted = fitPainting(decoded, sketch.frame, PAINTED_PX);
  return { png: encodePng(fitted), width: fitted.width, height: fitted.height, key: sketch.key, model: made.model, priceUsdMicros: made.priceUsdMicros,
    elapsedMs: made.elapsedMs, requestId: made.requestId };
}
/** What a painting is expected to cost before it is asked for (a budget guard's figure). */
export function paintingPriceUsdMicros(frame: SketchFrame) {
  const [width, height] = FAL_SIZES[ASPECT_SIZE[frame.aspect]];
  return falImagePriceUsdMicros(DUNGEON_PAINTER, width, height, 1);
}

/** The painting as the party may see it: cells never seen cut out (colour and alpha), as PNG. */
export function cutPainting(paintingPng: Uint8Array, level: Level, exploration: Exploration): Uint8Array | null {
  const painting = decodePng(paintingPng);
  if (!painting || painting.width !== level.grid.cols * PAINTED_PX || painting.height !== level.grid.rows * PAINTED_PX) return null;
  return encodePng(fogCut(painting, level.grid, dungeonView(level, exploration, "en").fog));
}
