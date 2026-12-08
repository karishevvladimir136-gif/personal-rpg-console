"use client";

import type { PanZoom } from "./use-pan-zoom";
import s from "./gl-battle-map.module.css";

/** ENGINE_2D_1 Part 5: − / + / ⟲ over a canvas — the same zoom as a pinch or the wheel, for anyone. MERGE_PLAY_2B
 * (EFFECTS_1 amendment 2): «fit» takes the view back to the whole field; it stays in its place, quiet at zoom 1.
 * MERGE_ROUND_1 item 6: the steps pass through the view's stop (the Town map's filled view, one step above «fit»). */
export function ZoomControls({ panZoom, ru }: { panZoom: PanZoom; ru: boolean }) {
  const zoom = panZoom.view.zoom;
  return (
    <div className={s.zoom} data-zoom={zoom.toFixed(2)} data-pan={`${Math.round(panZoom.view.panX)},${Math.round(panZoom.view.panY)}`}>
      <button type="button" aria-label={ru ? "Отдалить" : "Zoom out"} disabled={zoom <= 1.001} onClick={panZoom.stepOut}>−</button>
      <button type="button" aria-label={ru ? "Приблизить" : "Zoom in"} disabled={zoom >= panZoom.max - 0.01} onClick={panZoom.stepIn}>+</button>
      <button type="button" className={s.fit} data-testid="zoom-fit" aria-label={ru ? "Весь план" : "Fit the whole field"} title={ru ? "Весь план" : "Fit the whole field"} disabled={zoom <= 1.001} onClick={panZoom.reset}>{ru ? "весь" : "fit"}</button>
    </div>
  );
}
