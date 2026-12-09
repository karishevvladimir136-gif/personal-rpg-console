import "server-only";
import { boardOf, picturesContext } from "../../../server/media/pictures-store";
import { readCampaign } from "../../../server/repository";
import { styleTextFor } from "../../../visual-frame/pictures";
import { readDungeon } from "./store";
import { cutPainting, dungeonPaintOn, paintDungeonWith, sketchFor, type DungeonPaintAnswer } from "./paint";

// DUNGEON_1 Part 3: the level's painting in the app. The painting is kept with the campaign's media under the sketch's
// hash; GET hands out only the fog-cut copy (cells never seen are gone, colour and all); POST asks the painter once for
// the current sketch.
// MERGE_ROUND_2 decision 12: painting in play is on by default (Seedream over the level's own sketch, paint.ts) — off when
// the server sets RPG_DUNGEON_PAINT=0 (or off/false/no) or holds no FAL_KEY; then the map stays drawn on the canvas and
// nothing is spent. Each painting is a picture row of the campaign: its cost counts toward the pictures' daily cap, and
// a spent cap refuses it (paintDungeonWith). A new painting is kept under the campaign's pictures (the only place the
// picture table takes a row's pixels); a painting DUNGEON_1 kept at its own path is still read. The fog-cut is as it was.
const pathOf = (campaignId: string, locationId: string, key: string) => `${campaignId}/pictures/dungeon/${locationId}/${key}.png`;
const legacyPathOf = (ownerId: string, campaignId: string, locationId: string, key: string) => `${ownerId}/${campaignId}/dungeon/${locationId}/${key}.png`;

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
  const key = sketchFor(level, styleTextFor(board, "")).key;
  const stored = (await ctx.storage.get(pathOf(campaignId, locationId, key))) ?? (await ctx.storage.get(legacyPathOf(ctx.ownerId, campaignId, locationId, key)));
  return stored ? cutPainting(stored.bytes, level, exploration) : null;
}

export type PaintAnswer = DungeonPaintAnswer;
/** Paint the level's current sketch once (no retry); «kept» when this sketch already has its painting. */
export async function paintDungeonLevel(campaignId: string, locationId: string): Promise<PaintAnswer> {
  if (!dungeonPaintOn({ RPG_DUNGEON_PAINT: process.env.RPG_DUNGEON_PAINT, FAL_KEY: process.env.FAL_KEY })) return { status: "off" };
  const { ctx, level } = await levelOf(campaignId, locationId);
  if (!level) return { status: "none" };
  return paintDungeonWith({ ctx, falKey: process.env.FAL_KEY ?? "", timeline: () => readCampaign(campaignId).then((snapshot) => snapshot.timeline ?? null) },
    { locationId, level, pathOf: (key) => pathOf(campaignId, locationId, key), legacyPathOf: (key) => legacyPathOf(ctx.ownerId, campaignId, locationId, key) });
}
