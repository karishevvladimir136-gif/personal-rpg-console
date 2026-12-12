// TOWN_FILM_1 Part 1 item 1: two options of the town's frame for the films — a camera and the walk along the streets.
// The camera is the renderer's own view (view.ts `rectView` with a zoom and a pan), not a CSS transform: every layer that
// places itself by the rectangle (the painting, the figures, the names, the words) moves with it, and text stays text at
// its own size. Zoom is allowed only on a painting (≤ 2.5× — the 2K painting holds it); on the 320 × 192 map art the
// camera is always full. The walk is TWO_HANDS_1's (walk.ts: the town walk's time and its eased share) along the
// streets (frame.ts `walkPoint`: in to the square and out again unless both places stand on one street). Pure.
import { clampView, rectView, type RectLayout } from "../live2d-gl/view.ts";
import { walkShare, WALK_MS } from "../live2d/engine/walk.ts";
import { walkPoint } from "./frame.ts";
import type { TownSpot } from "./layout.ts";

export const TOWN_CAMERA_MAX_ZOOM = 2.5;
export type TownCamera = { x: number; y: number; zoom: number };
export const CAMERA_FULL: TownCamera = { x: 0.5, y: 0.5, zoom: 1 };

/** The town's rectangle (device pixels) under a camera: the picture fitted to the box at zoom 1 (its own aspect), then
 * zoomed about the focus (0..1 of the town) and panned so the focus is in the middle — held so no empty box shows where
 * the zoomed picture can cover it. `zoomable` false (the map art): zoom 1, no pan. */
export function townCameraRect(widthCss: number, heightCss: number, dpr: number, aspect: number, camera: TownCamera, zoomable: boolean): RectLayout {
  const base = rectView(widthCss, heightCss, dpr, aspect);
  if (!zoomable) return base;
  const zoom = Math.max(1, Math.min(TOWN_CAMERA_MAX_ZOOM, camera.zoom));
  const w = (base.w / dpr) * zoom, h = (base.h / dpr) * zoom;
  // clampView takes the picture's size at the view's own zoom (the zoomed size), and holds the pan so it still covers the box
  const view = clampView({ zoom, panX: w * (0.5 - camera.x), panY: h * (0.5 - camera.y) }, widthCss, heightCss, w, h, TOWN_CAMERA_MAX_ZOOM);
  return rectView(widthCss, heightCss, dpr, aspect, view);
}

/** A camera on its way from one framing to another (0..1, eased). */
export function cameraBetween(a: TownCamera, b: TownCamera, share: number): TownCamera {
  const s = share <= 0 ? 0 : share >= 1 ? 1 : share < 0.5 ? 2 * share * share : 1 - Math.pow(-2 * share + 2, 2) / 2;
  return { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, zoom: a.zoom + (b.zoom - a.zoom) * s };
}

/** How long a figure's walk across the town takes in a film whose cycle lasts `cycleSeconds`: TWO_HANDS_1's town walk
 * (1.5 s), never more than 60 % of the cycle (the page's own rule), so it has arrived before the cycle ends. */
export const filmWalkMs = (cycleSeconds: number) => Math.min(WALK_MS.town, cycleSeconds * 1000 * 0.6);

type Spot = Pick<TownSpot, "x" | "y" | "ring" | "angle">;
/** Where a figure is `elapsedMs` into its walk from where it stood (at place `from`) to where it stands (at place `to`):
 * along the streets between the two places, its standing offset round each place carried over; on one place, a short
 * step from one standing point to the other. Eased as TWO_HANDS_1's walk. */
export function walkAlongStreets(from: { x: number; y: number; spot: Spot | null }, to: { x: number; y: number; spot: Spot | null }, elapsedMs: number, durationMs: number): { x: number; y: number; walking: boolean; share: number } {
  const share = walkShare({ startedAt: 0, durationMs }, elapsedMs);
  const walking = share > 0 && share < 1;
  if (!from.spot || !to.spot || (from.spot.x === to.spot.x && from.spot.y === to.spot.y)) {
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, walking: walking && Math.hypot(to.x - from.x, to.y - from.y) > 0.002, share };
  }
  const street = walkPoint(from.spot, to.spot, share);
  const ox = (from.x - from.spot.x) * (1 - share) + (to.x - to.spot.x) * share, oy = (from.y - from.spot.y) * (1 - share) + (to.y - to.spot.y) * share;
  return { x: street.x + ox, y: street.y + oy, walking, share };
}
