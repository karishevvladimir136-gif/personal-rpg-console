"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { createSceneRenderer, pickAt, sceneModel, scenePicks, sceneRect, type SceneRenderer, type SceneVariant } from "@/lib/live2d-gl/scene-renderer";
import type { RectLayout } from "@/lib/live2d-gl/view";
import s from "./gl-battle-map.module.css";

// ENGINE_2D_1 Part 2: a place on our own WebGL2 renderer — the painting with our
// light layer (a), or the place composed from the records (b). The canvas draws;
// the names, the hover note and the people's marks are text over it. A click on a
// hotspot hands back that hotspot's words from the state; nothing else is clickable.

export default function GlScene({ state, variant, onReady, onDrawn, onIntent }: {
  state: EngineSceneState;
  variant: SceneVariant;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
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
  // The painting is drawn no finer than its own pixels: a finer canvas only costs time (software GL most of all).
  const dpr = size ? (model.composed || !state.picture ? size.dpr : Math.max(1, Math.min(size.dpr, (state.picture.width * 1.05) / Math.max(1, size.w)))) : 1;
  const rect: RectLayout | null = useMemo(() => (size ? sceneRect(state, variant, model.composed, size.w, size.h, dpr) : null), [size, state, variant, model, dpr]);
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
  const tip = hover ? byKey.get(hover) : undefined;
  const tipBox = hover ? picks.find((row) => row.key === hover) : undefined;
  const figures = model.composed?.figures ?? [];
  const cssOfCell = (x: number, y: number) => (rect && model.composed ? { left: (rect.x + (x / model.composed.cols) * rect.w) / rect.dpr, top: (rect.y + (y / model.composed.rows) * rect.h) / rect.dpr, cell: rect.w / model.composed.cols / rect.dpr } : null);

  return (
    <div ref={wrap} className={s.wrap} data-picks={JSON.stringify(picks.map((row) => { const h = byKey.get(row.key); return [Math.round(row.left + row.width / 2), Math.round(row.top + row.height / 2), h?.intent ?? ""]; }))}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.title}
        onPointerMove={(event) => { const key = at(event); if (key !== hover) setHover(key); event.currentTarget.style.cursor = key ? "pointer" : "default"; }}
        onPointerLeave={() => setHover(null)}
        onClick={(event) => {
          const key = at(event);
          const hotspot = key ? byKey.get(key) : undefined;
          if (!hotspot) return;
          setPicked(hotspot.key);
          callbacks.current.onIntent({ key: state.key, text: hotspot.intent });
        }} />
      {rect && (
        <div className={s.overlay} aria-hidden="true">
          {picks.map((row) => {
            const h = byKey.get(row.key);
            if (!h || h.kind === "person") return null;
            const half = Math.min((size?.w ?? 0) / 2, h.label.length * 3.6 + 6);
            const left = Math.min(Math.max(row.left + row.width / 2, half), (size?.w ?? 0) - half);
            return <span key={row.key} className={s.label} style={{ left, top: Math.max(16, row.top - 4), transform: "translate(-50%, -100%)", fontSize: 13 }}>{h.label}</span>;
          })}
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
      {failed && <div className={s.failed}>{failed}</div>}
    </div>
  );
}
