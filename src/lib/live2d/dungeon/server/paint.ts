// DUNGEON_1 Part 3: the level's painting — our own sketch (sketch.ts) repainted by the place painter for maps, through the
// app's fal adapter, fitted onto the level's grid; and the fog-cut picture the client may see.
// The caller passes the key (the server's FAL_KEY, or a script's) — nothing here reads the environment or logs it.
// One painting per sketch: the sketch's hash names it, so the same laid level is never painted twice; a level that grows
// a room gets a new sketch and, when asked, a new painting. A failed painter leaves the level drawn in ink on the canvas.
// MERGE_ROUND_2 decision 11/12: the painter is Seedream 5.5 edit over the sketch (the sketch alone as the reference, at
// Seedream's smallest size for the sketch's aspect: $0.042 a painting) in place of Nano Banana Pro ($0.15); and the
// painting in play (paintDungeonWith) is a picture row of the campaign — its cost on the row, so the pictures' daily cap
// counts it and refuses it when spent. The row is a ledger line only: its shot marks it a dungeon's (`shot.dungeon`), its
// composition is no anchor a screen shows, and the one door for pixels to a client stays the fog-cut (cutPainting).
import { createHash, randomUUID } from "node:crypto";
import { generateFalImage, falImagePriceUsdMicros, falOutputSize, FalImageError, type FalImageModelId } from "../../../visual-frame/fal-image.ts";
import { createPictureRow, updatePictureRow, type PictureJobContext } from "../../../visual-frame/picture-job.ts";
import { activeStyle, capRemaining, parsePictureBoard, styleTextFor } from "../../../visual-frame/pictures.ts";
import type { Level } from "../level.ts";
import type { Exploration } from "../explore.ts";
import { dungeonView } from "../view.ts";
import { ASPECT_SIZE, fitPainting, fogCut, levelSketch, paintPrompt, type SketchFrame } from "../sketch.ts";
import { decodePng, encodePng } from "./png.ts";

export const DUNGEON_PAINTER: FalImageModelId = "bytedance/seedream/v5.5/text-to-image";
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

/** A painting paid for but not usable (fal answered, the picture could not be read): the price rides on the error. */
export class DungeonPaintingError extends Error {
  priceUsdMicros: number;
  constructor(message: string, priceUsdMicros: number) { super(message); this.priceUsdMicros = priceUsdMicros; }
}

export type Painting = { png: Uint8Array; width: number; height: number; key: string; model: string; priceUsdMicros: number; elapsedMs: number; requestId: string | null };
/** One painting of the sketch (one call, no retry); fitted onto the grid at PAINTED_PX a cell, as PNG. */
export async function paintLevel(falKey: string, sketch: LevelSketch, options: { fetcher?: typeof fetch; timeoutMs?: number; sleep?: (ms: number) => Promise<void> } = {}): Promise<Painting> {
  const made = await generateFalImage(falKey, { model: DUNGEON_PAINTER, prompt: sketch.prompt, size: ASPECT_SIZE[sketch.frame.aspect], format: "png",
    references: [{ bytes: sketch.png, contentType: "image/png" }] }, { fetcher: options.fetcher, timeoutMs: options.timeoutMs ?? 180_000, sleep: options.sleep });
  const decoded = made.contentType === "image/png" ? decodePng(made.bytes) : null;
  if (!decoded) throw new DungeonPaintingError("dungeon_painting_unreadable", made.priceUsdMicros);
  const fitted = fitPainting(decoded, sketch.frame, PAINTED_PX);
  return { png: encodePng(fitted), width: fitted.width, height: fitted.height, key: sketch.key, model: made.model, priceUsdMicros: made.priceUsdMicros,
    elapsedMs: made.elapsedMs, requestId: made.requestId };
}
/** What a painting is expected to cost before it is asked for (a budget guard's figure): Seedream at the size it draws
 * the sketch's aspect, the sketch as its one reference. */
export function paintingPriceUsdMicros(frame: SketchFrame) {
  const [width, height] = falOutputSize(DUNGEON_PAINTER, ASPECT_SIZE[frame.aspect]);
  return falImagePriceUsdMicros(DUNGEON_PAINTER, width, height, 1);
}

/** The painting as the party may see it: cells never seen cut out (colour and alpha), as PNG. */
export function cutPainting(paintingPng: Uint8Array, level: Level, exploration: Exploration): Uint8Array | null {
  const painting = decodePng(paintingPng);
  if (!painting || painting.width !== level.grid.cols * PAINTED_PX || painting.height !== level.grid.rows * PAINTED_PX) return null;
  return encodePng(fogCut(painting, level.grid, dungeonView(level, exploration, "en").fog));
}

// ---- MERGE_ROUND_2 decision 12: the painting in play ----

/** On by default: off only when the server says so (RPG_DUNGEON_PAINT = 0, off, false or no) or holds no fal key. */
export function dungeonPaintOn(env: { RPG_DUNGEON_PAINT?: string; FAL_KEY?: string }) {
  return !!env.FAL_KEY && !["0", "off", "false", "no"].includes((env.RPG_DUNGEON_PAINT ?? "").trim().toLowerCase());
}

export type DungeonPaintAnswer = { status: "painted" | "kept" | "painting" | "off" | "cap" | "none" | "failed"; priceUsdMicros?: number };
/** The sketches being painted in this server process (by their storage path): a second ask answers «painting». */
const inFlight = new Set<string>();

/** Paint a level's current sketch once (no retry), as a picture row of the campaign under the daily cap: «kept» when this
 * sketch already has its painting, «cap» when the day's pictures are spent (nothing asked of the painter). The row records
 * the model, the cost (a painting fal charged for that could not be read too) and the painting's path; its error says a
 * code only, never the level. `pathOf`: where the sketch's painting is kept — under the campaign's pictures (the picture
 * table takes no other path for a row's pixels); `legacyPathOf`: where DUNGEON_1's opt-in paintings were kept (read, never
 * written: a sketch painted there is «kept»). */
export async function paintDungeonWith(deps: { ctx: PictureJobContext; timeline: () => Promise<{ timelineId: string; epoch: number } | null>; falKey: string;
  fetcher?: typeof fetch; sleep?: (ms: number) => Promise<void>; timeoutMs?: number },
  input: { locationId: string; level: Level; pathOf: (key: string) => string; legacyPathOf?: (key: string) => string }): Promise<DungeonPaintAnswer> {
  const { ctx } = deps;
  if (!deps.falKey) return { status: "off" };
  if (!input.level.areas.length) return { status: "none" };
  const board = parsePictureBoard(await ctx.rpc("read"));
  if (!board) return { status: "failed" };
  const sketch = sketchFor(input.level, styleTextFor(board, ""));
  const path = input.pathOf(sketch.key);
  if (inFlight.has(path)) return { status: "painting" };
  if (await ctx.storage.get(path) || (input.legacyPathOf && await ctx.storage.get(input.legacyPathOf(sketch.key)))) return { status: "kept" };
  if (!capRemaining(board)) return { status: "cap" };
  const timeline = await deps.timeline();
  if (!timeline) return { status: "none" };
  inFlight.add(path);
  const started = Date.now();
  const pictureId = randomUUID();
  let created = false, costUsdMicros = 0;
  try {
    try {
      await createPictureRow(ctx, { id: pictureId, kind: "anchor", subjectKind: "location", subjectId: input.locationId, composition: "battle", timeline, tier: "quality", trigger: "manual",
        model: DUNGEON_PAINTER, styleVersionId: activeStyle(board)?.id ?? null, shot: { dungeon: { locationId: input.locationId, key: sketch.key } }, prompt: sketch.prompt, referenceIds: [] });
      created = true;
    } catch (error) {
      // the picture SQL refuses a row past the cap too (two asks at once): nothing is painted then
      const after = parsePictureBoard(await ctx.rpc("read").catch(() => null));
      ctx.log?.("dungeon_paint_failed", { campaignId: ctx.campaignId, locationId: input.locationId, pictureId: null, reason: String((error as Error)?.message ?? error).slice(0, 160), costUsdMicros: 0 });
      return { status: after && !capRemaining(after) ? "cap" : "failed" };
    }
    await updatePictureRow(ctx, { id: pictureId, status: "generating" });
    const painting = await paintLevel(deps.falKey, sketch, { fetcher: deps.fetcher, sleep: deps.sleep, timeoutMs: deps.timeoutMs });
    costUsdMicros = painting.priceUsdMicros;
    await ctx.storage.put(path, painting.png, "image/png");
    await updatePictureRow(ctx, { id: pictureId, status: "ready", output: { storagePath: path, contentType: "image/png", width: painting.width, height: painting.height, bytes: painting.png.byteLength,
      sha256: ctx.sha256(painting.png) }, costUsdMicros, ...(painting.requestId ? { requestId: painting.requestId } : {}), elapsedMs: Date.now() - started, model: painting.model });
    ctx.log?.("dungeon_painted", { campaignId: ctx.campaignId, locationId: input.locationId, key: sketch.key, pictureId, model: painting.model, priceUsdMicros: costUsdMicros, elapsedMs: painting.elapsedMs });
    return { status: "painted", priceUsdMicros: costUsdMicros };
  } catch (error) {
    if (error instanceof DungeonPaintingError) costUsdMicros = error.priceUsdMicros;
    const code = error instanceof FalImageError ? error.code : error instanceof DungeonPaintingError ? error.message : String((error as { code?: string })?.code ?? "failed");
    if (created) await updatePictureRow(ctx, { id: pictureId, status: "failed", error: code.slice(0, 60), costUsdMicros, elapsedMs: Date.now() - started }).catch(() => {});
    ctx.log?.("dungeon_paint_failed", { campaignId: ctx.campaignId, locationId: input.locationId, pictureId, reason: String((error as Error)?.message ?? error).slice(0, 160), costUsdMicros });
    return { status: "failed", ...(costUsdMicros ? { priceUsdMicros: costUsdMicros } : {}) };
  } finally {
    inFlight.delete(path);
  }
}
