// WORLD_1 Part 3: one continuous zoom world → region → town. One number says where the reader is: 0 the whole world,
// 1 the party's region (the box on the world, grown to the pane), 2 the town (its lot on the region, grown to the
// pane). Between the whole numbers each map is drawn where the map above it holds it, so the region grows out of its
// box and the town out of its lot. Pure: the canvases, the names and the click checks measure with the same numbers.
import { rectView, type RectLayout } from "./view.ts";

export type ZoomLevel = "world" | "region" | "town";
export const ZOOM_LEVELS: ZoomLevel[] = ["world", "region", "town"];
/** A piece of a map, 0..1 of it: the region's box on the world, the town's lot on the region. */
export type Patch = { x: number; y: number; w: number; h: number };
/** The town's lot on the region: an eighth of the map around the town's mark, kept inside it. */
export const TOWN_LOT = 1 / 8;
export function townLot(mark: { x: number; y: number }): Patch {
  const at = (v: number) => Math.max(0, Math.min(1 - TOWN_LOT, v - TOWN_LOT / 2));
  return { x: at(mark.x), y: at(mark.y), w: TOWN_LOT, h: TOWN_LOT };
}

export const levelOf = (z: number): ZoomLevel => (z < 0.5 ? "world" : z < 1.5 ? "region" : "town");
export const zoomOf = (level: ZoomLevel): number => ZOOM_LEVELS.indexOf(level);

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How much of each map shows at a zoom: the map below fades in over the last stretch of the way down to it. */
export function zoomOpacity(z: number): Record<ZoomLevel, number> {
  return { world: 1 - smooth(0.78, 1, z), region: smooth(0.4, 0.8, z) * (1 - smooth(1.8, 2, z)), town: smooth(1.4, 1.8, z) };
}

/** One axis of a zoom about its still point: from (offset a0, size s0) to (a1, s1), the size growing evenly in ratio. */
function axis(a0: number, s0: number, a1: number, s1: number, t: number): { at: number; size: number } {
  if (Math.abs(s1 - s0) < 1e-6) return { at: a0 + (a1 - a0) * t, size: s0 };
  const size = s0 * Math.pow(s1 / s0, t), still = (a0 - a1) / (s1 - s0);
  return { at: a0 + still * (s0 - size), size };
}
const between = (from: RectLayout, to: RectLayout, t: number): RectLayout => {
  const x = axis(from.x, from.w, to.x, to.w, t), y = axis(from.y, from.h, to.y, to.h, t);
  return { ...from, x: x.at, y: y.at, w: x.size, h: y.size };
};
/** The map that holds a patch at `inner`: the patch's rectangle grown back to the whole map. */
const around = (inner: RectLayout, patch: Patch): RectLayout => { const w = inner.w / patch.w, h = inner.h / patch.h; return { ...inner, w, h, x: inner.x - patch.x * w, y: inner.y - patch.y * h }; };
/** A patch of the map at `outer`. */
const within = (outer: RectLayout, patch: Patch): RectLayout => ({ ...outer, x: outer.x + patch.x * outer.w, y: outer.y + patch.y * outer.h, w: patch.w * outer.w, h: patch.h * outer.h });
export type ZoomLayout = { z: number; level: ZoomLevel; rects: Record<ZoomLevel, RectLayout>; opacity: Record<ZoomLevel, number> };
/** Where the three maps stand in the pane at a zoom. `aspect`: each map's width / height; `box`: the region on the
 * world; `lot`: the town on the region (null — no town to fall into: the zoom ends at the region). */
export function zoomLayout(pane: { w: number; h: number; dpr: number }, aspect: { world: number; map: number }, box: Patch, lot: Patch | null, zoom: number): ZoomLayout {
  const z = Math.max(0, Math.min(lot ? 2 : 1, zoom));
  const worldFit = rectView(pane.w, pane.h, pane.dpr, aspect.world), mapFit = rectView(pane.w, pane.h, pane.dpr, aspect.map);
  let region: RectLayout;
  if (z <= 1) region = within(between(worldFit, around(mapFit, box), z), box);
  else region = between(mapFit, around(mapFit, lot!), z - 1);
  const world = around(region, box), town = within(region, lot ?? { x: 0, y: 0, w: 1, h: 1 });
  return { z, level: levelOf(z), rects: { world, region, town }, opacity: zoomOpacity(z) };
}

/** A map's rectangle in its canvas as a CSS `inset(...)` clip, CSS pixels (the canvas paints its own dark surround
 * outside the map; a map standing inside another shows only itself). */
export function clipOf(rect: RectLayout): string {
  const px = (v: number) => `${Math.max(0, v / rect.dpr).toFixed(1)}px`;
  return `inset(${px(rect.y)} ${px(rect.width - rect.x - rect.w)} ${px(rect.height - rect.y - rect.h)} ${px(rect.x)})`;
}
