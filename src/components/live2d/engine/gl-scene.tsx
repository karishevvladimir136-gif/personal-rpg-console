"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { createSceneRenderer, pickAt, sceneModel, scenePicks, sceneRect, type SceneRenderer, type SceneVariant } from "@/lib/live2d-gl/scene-renderer";
import { VIEW_ONE, type RectLayout } from "@/lib/live2d-gl/view";
import { placeLabels, zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { usePanZoom } from "./use-pan-zoom";
import { ZoomControls } from "./zoom-controls";
import s from "./gl-battle-map.module.css";

// ENGINE_2D_1 Part 2: a place on our own WebGL2 renderer — the painting with our
// light layer (a), or the place composed from the records (b). The canvas draws;
// the names, the hover note and the people's marks are text over it. A click on a
// hotspot hands back that hotspot's words from the state; nothing else is clickable.

/** (a) The ring the shader draws round a hotspot (radius 0.036 of the place's height), not its larger hit area. */
const visibleRing = (pick: { key: string; left: number; top: number; width: number; height: number }, rect: RectLayout) => {
  const r = (0.036 * rect.h) / rect.dpr + 3, cx = pick.left + pick.width / 2, cy = pick.top + pick.height / 2;
  return { key: pick.key, left: cx - r, top: cy - r, width: 2 * r, height: 2 * r };
};

export default function GlScene({ state, variant, onReady, onDrawn, onIntent, onHover }: {
  state: EngineSceneState;
  variant: SceneVariant;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
  /** ENGINE_2D_2 Part 5: the hotspot under the pointer (a spot sound plays for it). */
  onHover?: (key: string | null) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<SceneRenderer | null>(null);
  const callbacks = useRef({ onReady, onDrawn, onIntent });
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => { callbacks.current = { onReady, onDrawn, onIntent }; }, [onReady, onDrawn, onIntent]);
  const model = useMemo(() => sceneModel(state, variant), [state, variant]);
  // Part 5: pinch, wheel, drag and the buttons zoom and pan the place; a drag is never a click.
  const fit = useMemo(() => { if (!size) return null; const r = sceneRect(state, variant, model.composed, size.w, size.h, size.dpr, VIEW_ONE); return { w: r.w / size.dpr, h: r.h / size.dpr }; }, [size, state, variant, model]);
  const panZoom = usePanZoom(wrap, fit, `${state.title}|${variant}`);
  const zoom = panZoom.view.zoom;
  // The painting is drawn no finer than its own pixels: a finer canvas only costs time (software GL most of all).
  const dpr = size ? (model.composed || !state.picture ? size.dpr : Math.max(1, Math.min(size.dpr, (state.picture.width * 1.05 * zoom) / Math.max(1, size.w)))) : 1;
  const rect: RectLayout | null = useMemo(() => (size ? sceneRect(state, variant, model.composed, size.w, size.h, dpr, panZoom.view) : null), [size, state, variant, model, dpr, panZoom.view]);
  const picks = useMemo(() => (rect ? scenePicks(state, model.composed, rect) : []), [rect, state, model]);
  const byKey = useMemo(() => new Map(state.hotspots.map((row) => [row.key, row])), [state]);

  useEffect(() => {
    if (!canvas.current) return;
    let made: SceneRenderer | null = null;
    try { made = createSceneRenderer(canvas.current); } catch (error) { console.error(error); }
    if (!made) { queueMicrotask(() => setFailed("WebGL2 is not available in this browser.")); return; }
    renderer.current = made;
    callbacks.current.onReady(made.info);
    let frame = 0, last = 0, acked: string | null = null;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 48) return; // ~20 frames a second: flames, rain and flicker need no more
      last = now;
      const key = made.frame((now - start) / 1000);
      if (key && key !== acked) { acked = key; callbacks.current.onDrawn(key); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.destroy(); renderer.current = null; };
  }, []);

  useEffect(() => { renderer.current?.setScene(state, variant); queueMicrotask(() => { setPicked(null); setHover(null); }); }, [state, variant]);
  useEffect(() => { if (rect) renderer.current?.setRect(rect); }, [rect]);
  useEffect(() => { renderer.current?.setPointer(hover, picked); }, [hover, picked]);
  const hoverCallback = useRef(onHover);
  useEffect(() => { hoverCallback.current = onHover; }, [onHover]);
  useEffect(() => { hoverCallback.current?.(hover); }, [hover]);
  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight, dpr: window.devicePixelRatio || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const at = (event: React.PointerEvent | React.MouseEvent) => {
    const bounds = canvas.current!.getBoundingClientRect();
    return pickAt(picks, event.clientX - bounds.left, event.clientY - bounds.top);
  };
  // Part 5: the names of the things go where they cover no person (a figure, a person's ring) and no other name.
  const tokens = picks.filter((row) => byKey.get(row.key)?.kind === "person").map((row) => ({ key: row.key, left: row.left, top: row.top - 18, width: row.width, height: row.height + 18 }));
  const labels = size ? placeLabels(picks.filter((row) => { const h = byKey.get(row.key); return h && h.kind !== "person"; }).map((row) => ({
    key: row.key, text: byKey.get(row.key)!.label, x: row.left + row.width / 2, y: row.top + row.height / 2, r: Math.min(row.width, row.height) / 2,
  })), [...tokens, ...picks.map((row) => (model.composed || !rect ? row : visibleRing(row, rect))), zoomButtonsBox({ width: size.w, height: size.h })], { width: size.w, height: size.h }) : [];
  const tip = hover ? byKey.get(hover) : undefined;
  const tipBox = hover ? picks.find((row) => row.key === hover) : undefined;
  const figures = model.composed?.figures ?? [];
  const cssOfCell = (x: number, y: number) => (rect && model.composed ? { left: (rect.x + (x / model.composed.cols) * rect.w) / rect.dpr, top: (rect.y + (y / model.composed.rows) * rect.h) / rect.dpr, cell: rect.w / model.composed.cols / rect.dpr } : null);

  return (
    <div ref={wrap} className={s.wrap} data-tokens={JSON.stringify(tokens.map((row) => [Math.round(row.left), Math.round(row.top), Math.round(row.width), Math.round(row.height)]))} data-picks={JSON.stringify(picks.map((row) => { const h = byKey.get(row.key); return [Math.round(row.left + row.width / 2), Math.round(row.top + row.height / 2), h?.intent ?? ""]; }))}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.title} data-zoomed={zoom > 1.001}
        onPointerDown={panZoom.handlers.onPointerDown} onPointerUp={panZoom.handlers.onPointerUp} onPointerCancel={panZoom.handlers.onPointerCancel}
        onPointerMove={(event) => { panZoom.handlers.onPointerMove(event); const key = at(event); if (key !== hover) setHover(key); event.currentTarget.style.cursor = key ? "pointer" : "default"; }}
        onPointerLeave={() => setHover(null)}
        onClick={(event) => {
          if (panZoom.consumeDrag()) return;
          const key = at(event);
          const hotspot = key ? byKey.get(key) : undefined;
          if (!hotspot) return;
          setPicked(hotspot.key);
          callbacks.current.onIntent({ key: state.key, text: hotspot.intent });
        }} />
      {rect && (
        <div className={s.overlay} aria-hidden="true">
          {labels.map((row) => <span key={row.key} className={s.label} data-label={row.key} style={{ left: row.left, top: row.top, fontSize: row.fontPx, lineHeight: `${row.height}px` }}>{row.text}</span>)}
          {figures.map((row) => {
            const c = cssOfCell(row.x + 0.5, row.y);
            return c ? <span key={row.key} className={s.mark} style={{ left: c.left, top: c.top - 2, fontSize: 13 }} title={row.name}>{row.initials}</span> : null;
          })}
          {!model.composed && state.hotspots.filter((row) => row.kind === "person").map((row) => {
            const box = picks.find((pick) => pick.key === row.key);
            return box ? <span key={row.key} className={s.mark} style={{ left: box.left + box.width / 2, top: box.top + box.height / 2 - 7, fontSize: 13 }}>{row.label.split(/\s+/).map((word) => word[0] ?? "").join("").slice(0, 2).toUpperCase()}</span> : null;
          })}
          {tip && tipBox && (
            <span className={s.tip} style={{ left: Math.min(Math.max(8, tipBox.left + tipBox.width / 2), (size?.w ?? 0) - 8), top: tipBox.top + tipBox.height + 6 }}>
              <b>{tip.label}</b>{tip.note ? ` — ${tip.note}` : ""}{tip.approximate ? " · ≈" : ""}
            </span>
          )}
        </div>
      )}
      <ZoomControls panZoom={panZoom} ru={state.language === "ru"} />
      {failed && <div className={s.failed}>{failed}</div>}
    </div>
  );
}
