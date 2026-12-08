import "server-only";
import { boardOf, picturesContext } from "../../../server/media/pictures-store";
import { capRemaining, styleTextFor } from "../../../visual-frame/pictures";
import { readDungeon } from "./store";
import { cutPainting, paintLevel, sketchFor } from "./paint";

// DUNGEON_1 Part 3: the level's painting in the app. The painting is kept with the campaign's media under the sketch's
// hash; GET hands out only the fog-cut copy (cells never seen are gone, colour and all); POST asks the painter once for
// the current sketch. Painting in play is opt-in (RPG_DUNGEON_PAINT=1 on the server, with its FAL_KEY and the pictures'
// daily cap left): unset, the map stays drawn on the canvas and nothing is spent.
const pathOf = (ownerId: string, campaignId: string, locationId: string, key: string) => `${ownerId}/${campaignId}/dungeon/${locationId}/${key}.png`;

async function levelOf(campaignId: string, locationId: string) {
  const ctx = await picturesContext(campaignId);
  const base = await readDungeon(ctx.ownerId, campaignId);
  const level = base.levels.find((row) => row.locationId === locationId) ?? null;
  const exploration = base.explorations.find((row) => row.locationId === locationId) ?? null;
  return { ctx, level, exploration };
}

/** The fog-cut painting of a level the party knows, or null (not painted for this sketch, or nothing known yet). */
export async function readDungeonPainting(campaignId: string, locationId: string): Promise<Uint8Array | null> {
  const { ctx, level, exploration } = await levelOf(campaignId, locationId);
  if (!level || !exploration) return null;
  const board = await boardOf(ctx);
  const stored = await ctx.storage.get(pathOf(ctx.ownerId, campaignId, locationId, sketchFor(level, styleTextFor(board, "")).key));
  return stored ? cutPainting(stored.bytes, level, exploration) : null;
}

export type PaintAnswer = { status: "painted" | "kept" | "off" | "cap" | "none" | "failed"; priceUsdMicros?: number };
/** Paint the level's current sketch once (no retry); «kept» when this sketch already has its painting. */
export async function paintDungeonLevel(campaignId: string, locationId: string): Promise<PaintAnswer> {
  if (process.env.RPG_DUNGEON_PAINT !== "1" || !process.env.FAL_KEY) return { status: "off" };
  const { ctx, level } = await levelOf(campaignId, locationId);
  if (!level || !level.areas.length) return { status: "none" };
  const board = await boardOf(ctx);
  const sketch = sketchFor(level, styleTextFor(board, ""));
  const path = pathOf(ctx.ownerId, campaignId, locationId, sketch.key);
  if (await ctx.storage.get(path)) return { status: "kept" };
  if (!capRemaining(board)) return { status: "cap" };
  try {
    const painting = await paintLevel(process.env.FAL_KEY, sketch);
    await ctx.storage.put(path, painting.png, "image/png");
    ctx.log?.("dungeon_painted", { campaignId, locationId, key: sketch.key, model: painting.model, priceUsdMicros: painting.priceUsdMicros, elapsedMs: painting.elapsedMs });
    return { status: "painted", priceUsdMicros: painting.priceUsdMicros };
  } catch (error) {
    ctx.log?.("dungeon_paint_failed", { campaignId, locationId, reason: String((error as Error)?.message ?? error).slice(0, 160) });
    return { status: "failed" };
  }
}
