"use client";

import type { PanZoom } from "./use-pan-zoom";
import s from "./gl-battle-map.module.css";

/** ENGINE_2D_1 Part 5: − / + / ⟲ over a canvas — the same zoom as a pinch or the wheel, for anyone. */
export function ZoomControls({ panZoom, ru }: { panZoom: PanZoom; ru: boolean }) {
  const zoom = panZoom.view.zoom;
  return (
    <div className={s.zoom} data-zoom={zoom.toFixed(2)} data-pan={`${Math.round(panZoom.view.panX)},${Math.round(panZoom.view.panY)}`}>
      <button type="button" aria-label={ru ? "Отдалить" : "Zoom out"} disabled={zoom <= 1.001} onClick={() => panZoom.setZoom(zoom / 1.5)}>−</button>
      <button type="button" aria-label={ru ? "Приблизить" : "Zoom in"} disabled={zoom >= 3.99} onClick={() => panZoom.setZoom(zoom * 1.5)}>+</button>
      {zoom > 1.001 && <button type="button" aria-label={ru ? "Весь план" : "Whole view"} onClick={panZoom.reset}>⟲</button>}
    </div>
  );
}
