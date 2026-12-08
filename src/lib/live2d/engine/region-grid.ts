// VIEWS_1 Part 5: the town and region map's rulers — the map's art (5 : 3) cut into a 20 × 12 grid of squares, numbered
// from 0 along the top and left edges like the battle grid's rulers (MERGE_PLAY_2B Part 2), following the pan and zoom;
// the hover names the square under the pointer, «(x, y)». A reading aid on this device: the squares are not on record
// and the box takes no town address (the battle grid's «go to (7, 3)» stays the fight's and the place's).

export const REGION_GRID = { cols: 20, rows: 12 } as const;

/** The map art's rectangle on screen, in device pixels (region-renderer's `regionRect`). */
export type ArtRect = { x: number; y: number; w: number; h: number; dpr: number };
export type RegionRulers = { cell: number; xs: { x: number; at: number }[]; ys: { y: number; at: number }[] };

/** The square under a point (CSS pixels from the map's top-left corner), or null off the art. */
export function regionCellAt(rect: ArtRect, left: number, top: number): { x: number; y: number } | null {
  const u = (left * rect.dpr - rect.x) / rect.w;
  const v = (top * rect.dpr - rect.y) / rect.h;
  if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) return null;
  return { x: Math.floor(u * REGION_GRID.cols), y: Math.floor(v * REGION_GRID.rows) };
}

/** The rulers' numbers: each column's and row's centre in CSS pixels, only those inside the pane (a cell's margin). */
export function regionRulers(rect: ArtRect, size: { w: number; h: number }): RegionRulers {
  const cellW = rect.w / rect.dpr / REGION_GRID.cols;
  const cellH = rect.h / rect.dpr / REGION_GRID.rows;
  const left = rect.x / rect.dpr;
  const top = rect.y / rect.dpr;
  const xs = Array.from({ length: REGION_GRID.cols }, (_, x) => ({ x, at: left + (x + 0.5) * cellW })).filter((row) => row.at > -cellW && row.at < size.w + cellW);
  const ys = Array.from({ length: REGION_GRID.rows }, (_, y) => ({ y, at: top + (y + 0.5) * cellH })).filter((row) => row.at > -cellH && row.at < size.h + cellH);
  return { cell: Math.min(cellW, cellH), xs, ys };
}
