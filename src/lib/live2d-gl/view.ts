// ENGINE_2D_1: where a place sits in the canvas — a grid (the battle map, the
// composed scene) or a picture (the painted scene, the region) — at a zoom and a
// pan the person chose (Part 5). Pure: the renderers and the click checks measure
// with the same numbers.
import { gridLayout, type GridLayout } from "./layout.ts";

/** The person's view: zoom ≥ 1 and a pan in CSS pixels from the centred place. */
export type View = { zoom: number; panX: number; panY: number };
export const VIEW_ONE: View = { zoom: 1, panX: 0, panY: 0 };
export const MAX_ZOOM = 4;

/** A grid at a view: the cell stays a whole number of device pixels (crisp art pixels), centred, then panned. */
export function gridView(widthCss: number, heightCss: number, dpr: number, cols: number, rows: number, view: View = VIEW_ONE): GridLayout {
  const base = gridLayout(widthCss, heightCss, dpr, cols, rows);
  const cell = Math.max(1, Math.floor(base.cell * view.zoom));
  return { ...base, cell, ox: Math.floor((base.width - cols * cell) / 2 + view.panX * dpr), oy: Math.floor((base.height - rows * cell) / 2 + view.panY * dpr) };
}

/** A rectangle of a given aspect (width / height) fitted inside the canvas, centred, at a view; device pixels. */
export type RectLayout = { width: number; height: number; dpr: number; x: number; y: number; w: number; h: number };
export function rectView(widthCss: number, heightCss: number, dpr: number, aspect: number, view: View = VIEW_ONE): RectLayout {
  const width = Math.max(1, Math.round(widthCss * dpr)), height = Math.max(1, Math.round(heightCss * dpr));
  const fit = Math.min(width / aspect, height);
  const h = Math.round(fit * view.zoom), w = Math.round(fit * aspect * view.zoom);
  return { width, height, dpr, w, h, x: Math.round((width - w) / 2 + view.panX * dpr), y: Math.round((height - h) / 2 + view.panY * dpr) };
}
/** VIEWS_1 Part 3 item 8: how much a contained picture of this aspect must grow to cover a box (1 when it already fits
 * exactly): the larger of the two ratios of the box's aspect and the picture's. */
export function coverZoom(widthCss: number, heightCss: number, aspect: number): number {
  const box = Math.max(1e-6, widthCss) / Math.max(1e-6, heightCss);
  return Math.max(box / aspect, aspect / box);
}
export const gridRect = (layout: GridLayout): RectLayout => ({ width: layout.width, height: layout.height, dpr: layout.dpr, x: layout.ox, y: layout.oy, w: layout.cols * layout.cell, h: layout.rows * layout.cell });

/** A point of the place (0..1) in CSS pixels from the canvas's top-left. */
export const placeToCss = (rect: RectLayout, u: number, v: number) => ({ left: (rect.x + u * rect.w) / rect.dpr, top: (rect.y + v * rect.h) / rect.dpr });
/** A point in CSS pixels from the canvas's top-left as a point of the place (0..1, may lie outside). */
export const cssToPlace = (rect: RectLayout, xCss: number, yCss: number) => ({ u: (xCss * rect.dpr - rect.x) / rect.w, v: (yCss * rect.dpr - rect.y) / rect.h });

/** Keep a zoomed place covering the canvas where it can: the pan is limited so no more than a margin of empty canvas shows. */
export function clampView(view: View, widthCss: number, heightCss: number, placeWCss: number, placeHCss: number, max = MAX_ZOOM): View {
  const zoom = Math.max(1, Math.min(max, view.zoom));
  const w = placeWCss * (zoom / Math.max(1e-6, view.zoom)), h = placeHCss * (zoom / Math.max(1e-6, view.zoom));
  const limitX = Math.max(0, (w - widthCss) / 2), limitY = Math.max(0, (h - heightCss) / 2);
  return { zoom, panX: Math.max(-limitX, Math.min(limitX, view.panX)), panY: Math.max(-limitY, Math.min(limitY, view.panY)) };
}

/** The thing under a point (CSS pixels): of the boxes that hold it, the smallest, else none. */
export function pickAt(picks: readonly { key: string; left: number; top: number; width: number; height: number }[], xCss: number, yCss: number): string | null {
  const hits = picks.filter((row) => xCss >= row.left && xCss <= row.left + row.width && yCss >= row.top && yCss <= row.top + row.height);
  return hits.sort((a, b) => a.width * a.height - b.width * b.height)[0]?.key ?? null;
}

/** The factor of one press of «+» or «−». */
export const ZOOM_STEP = 1.5;
/** MERGE_ROUND_1 item 6: the zoom steps of a view with a `stop` — the Town map, whose «fit» (zoom 1) is the whole map,
 * bands and all, and whose filled view (the cover zoom) is one step above it, never the minimum. «+» from below the
 * stop lands on it; «−» from above it lands on it, and from it on «fit». Without a stop: plain steps. */
export function zoomStepIn(zoom: number, stop = 1, max = MAX_ZOOM): number {
  if (stop > 1.001 && zoom < stop - 0.001) return Math.min(max, stop);
  return Math.min(max, zoom * ZOOM_STEP);
}
export function zoomStepOut(zoom: number, stop = 1): number {
  if (stop > 1.001 && zoom <= stop + 0.001) return 1;
  if (stop > 1.001 && zoom / ZOOM_STEP < stop) return stop;
  return Math.max(1, zoom / ZOOM_STEP);
}
