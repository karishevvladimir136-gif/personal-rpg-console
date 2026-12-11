// MASK_COMPOSITE_1 Part 2 (the first caller of the mask edit): a seeded town whose plan changed in a part — a place built
// (a new lot), a place gone, a lot that became another kind — keeps its painting. The plan's record (its tiles and its lots'
// kinds and rects) rides on the painting's row; the next plan is compared with it tile by tile, the changed tiles and one
// tile round them are the mask, and the painting is edited only there (src/lib/visual-frame/picture-edit.ts, through the
// composite). A plan that changed in more than MAX_EDIT_SHARE of its tiles, or in none, is painted whole as before. Pure.
import type { Rgba } from "../dungeon/server/png.ts";
import type { Rect, TownPlan } from "./town-plan.ts";

/** What a plan painting's row keeps of its plan: the tiles and each lot's kind and rect. */
export type PlanRecord = { cols: number; rows: number; tiles: string[]; lots: { kind: string; rect: Rect }[] };
/** More than this share of the plan's tiles changed (the margin included): painted whole, not edited. */
export const MAX_EDIT_SHARE = 0.2;
/** Tiles of margin round every changed tile (the edit blends into what is kept). */
export const EDIT_MARGIN_TILES = 1;

export const planRecordOf = (plan: Pick<TownPlan, "cols" | "rows" | "tiles" | "lots">): PlanRecord =>
  ({ cols: plan.cols, rows: plan.rows, tiles: [...plan.tiles], lots: plan.lots.map((lot) => ({ kind: lot.kind, rect: { ...lot.rect } })) });

const isRect = (v: unknown): v is Rect => !!v && typeof v === "object" && ["x", "y", "w", "h"].every((k) => Number.isSafeInteger((v as Record<string, unknown>)[k]));
/** A plan record read back from a row's shot (null: none, or not one this reader takes). */
export function parsePlanRecord(value: unknown): PlanRecord | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (!Number.isSafeInteger(v.cols) || !Number.isSafeInteger(v.rows) || !Array.isArray(v.tiles) || !Array.isArray(v.lots)) return null;
  const cols = v.cols as number, rows = v.rows as number;
  if (v.tiles.length !== rows || v.tiles.some((row) => typeof row !== "string" || row.length !== cols)) return null;
  const lots = v.lots.filter((lot): lot is { kind: string; rect: Rect } => !!lot && typeof lot === "object" && typeof (lot as { kind?: unknown }).kind === "string" && isRect((lot as { rect?: unknown }).rect));
  return { cols, rows, tiles: v.tiles as string[], lots };
}

export type PlanEdit = { mask: Rgba; changedTiles: number; maskTiles: number; share: number; lots: { added: number; gone: number; changed: number } };
/** The mask of what changed between the painted plan and the new one, at `px` art pixels a tile: white where the tiles
 * differ or a lot was added, removed or changed its kind (its whole rect), with EDIT_MARGIN_TILES round them. Null when
 * the grids differ in size (paint whole). */
export function planEditMask(before: PlanRecord, after: PlanRecord, px: number): PlanEdit | null {
  if (before.cols !== after.cols || before.rows !== after.rows) return null;
  const { cols, rows } = after;
  const changed = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (before.tiles[y][x] !== after.tiles[y][x]) changed[y * cols + x] = 1;
  const key = (lot: { rect: Rect }) => `${lot.rect.x},${lot.rect.y},${lot.rect.w},${lot.rect.h}`;
  const old = new Map(before.lots.map((lot) => [key(lot), lot.kind])), now = new Map(after.lots.map((lot) => [key(lot), lot.kind]));
  const mark = (rect: Rect) => { for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) if (x >= 0 && y >= 0 && x < cols && y < rows) changed[y * cols + x] = 1; };
  let added = 0, gone = 0, kinds = 0;
  for (const lot of after.lots) { const was = old.get(key(lot)); if (was === undefined) { added++; mark(lot.rect); } else if (was !== lot.kind) { kinds++; mark(lot.rect); } }
  for (const lot of before.lots) if (!now.has(key(lot))) { gone++; mark(lot.rect); }
  const changedTiles = changed.reduce((sum, v) => sum + v, 0);
  const grown = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!changed[y * cols + x]) continue;
    for (let dy = -EDIT_MARGIN_TILES; dy <= EDIT_MARGIN_TILES; dy++) for (let dx = -EDIT_MARGIN_TILES; dx <= EDIT_MARGIN_TILES; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) grown[ny * cols + nx] = 1;
    }
  }
  const maskTiles = grown.reduce((sum, v) => sum + v, 0);
  const width = cols * px, height = rows * px, data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, on = grown[Math.floor(y / px) * cols + Math.floor(x / px)] ? 255 : 0;
    data[i] = data[i + 1] = data[i + 2] = on;
    data[i + 3] = 255;
  }
  return { mask: { width, height, data }, changedTiles, maskTiles, share: maskTiles / (cols * rows), lots: { added, gone, changed: kinds } };
}
/** Edit (not repaint) when some tiles changed and no more than MAX_EDIT_SHARE of the plan. */
export const editable = (edit: PlanEdit | null): edit is PlanEdit => !!edit && edit.changedTiles > 0 && edit.share <= MAX_EDIT_SHARE;
