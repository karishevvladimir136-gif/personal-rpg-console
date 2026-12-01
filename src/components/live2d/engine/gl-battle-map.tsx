"use client";

import { useEffect, useRef, useState } from "react";
import type { EngineBattleState } from "@/lib/live2d/engine/battle-state";
import { createBattleRenderer, type BattleRenderer } from "@/lib/live2d-gl/battle-renderer";
import { cellAtPoint, cellCentreCss, gridLayout, type GridLayout } from "@/lib/live2d-gl/layout";
import s from "./gl-battle-map.module.css";

// ENGINE_2D_0 Part C: the battle map on our own WebGL2 renderer, inside the page.
// The canvas draws the pixels; the names and labels are text over it (readable,
// selectable, translated by the page). A click on a lit cell hands back that
// cell's intent from the state; anything else does nothing.

export default function GlBattleMap({ state, onReady, onDrawn, onIntent }: {
  state: EngineBattleState;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<BattleRenderer | null>(null);
  const callbacks = useRef({ onReady, onDrawn, onIntent });
  const pointer = useRef<{ hover: { x: number; y: number } | null; picked: { x: number; y: number } | null }>({ hover: null, picked: null });
  const [layout, setLayout] = useState<GridLayout | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => { callbacks.current = { onReady, onDrawn, onIntent }; }, [onReady, onDrawn, onIntent]);

  useEffect(() => {
    if (!canvas.current) return;
    let made: BattleRenderer | null = null;
    try { made = createBattleRenderer(canvas.current); } catch (error) { console.error(error); }
    if (!made) { queueMicrotask(() => setFailed("WebGL2 is not available in this browser.")); return; }
    renderer.current = made;
    callbacks.current.onReady(made.info);
    let frame = 0, last = 0, acked: string | null = null;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 32) return; // ~30 frames a second is enough for water and fire
      last = now;
      const key = made.frame((now - start) / 1000);
      if (key && key !== acked) { acked = key; callbacks.current.onDrawn(key); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.destroy(); renderer.current = null; };
  }, []);

  useEffect(() => {
    pointer.current = { hover: null, picked: null };
    renderer.current?.setState(state);
    renderer.current?.setPointer(null, null);
  }, [state]);

  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const measure = () => {
      const next = gridLayout(element.clientWidth, element.clientHeight, window.devicePixelRatio || 1, state.grid.cols, state.grid.rows);
      renderer.current?.setLayout(next);
      setLayout(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [state.grid.cols, state.grid.rows]);

  const cellOf = (event: React.PointerEvent | React.MouseEvent) => {
    if (!layout || !canvas.current) return null;
    const bounds = canvas.current.getBoundingClientRect();
    return cellAtPoint(layout, event.clientX - bounds.left, event.clientY - bounds.top);
  };
  const legal = (cell: { x: number; y: number } | null) => (cell ? state.reach.find((row) => row.x === cell.x && row.y === cell.y) ?? null : null);

  const labelled = new Set<string>();
  const labels = state.features.filter((row) => row.kind !== "light" && row.cells.length > 0).filter((row) => {
    const at = `${row.cells[0][0]},${row.cells[0][1]}`;
    if (labelled.has(at)) return false;
    labelled.add(at);
    return true;
  });

  return (
    <div ref={wrap} className={s.wrap}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.language === "ru" ? "Карта боя" : "Battle map"}
        onPointerMove={(event) => {
          const move = legal(cellOf(event));
          const hover = move ? { x: move.x, y: move.y } : null;
          if (hover?.x !== pointer.current.hover?.x || hover?.y !== pointer.current.hover?.y) {
            pointer.current = { ...pointer.current, hover };
            renderer.current?.setPointer(hover, pointer.current.picked);
          }
          event.currentTarget.style.cursor = move ? "pointer" : "default";
        }}
        onClick={(event) => {
          const move = legal(cellOf(event));
          if (!move) return;
          pointer.current = { ...pointer.current, picked: { x: move.x, y: move.y } };
          renderer.current?.setPointer(pointer.current.hover, pointer.current.picked);
          callbacks.current.onIntent({ key: state.key, text: move.intent });
        }} />
      {layout && (
        <div className={s.overlay} aria-hidden="true">
          {labels.map((row) => {
            const at = cellCentreCss(layout, row.cells[0][0], row.cells[0][1]);
            return <span key={row.key} className={s.label} style={{ left: at.left - at.size / 2 + 2, top: at.top - at.size / 2 - Math.max(11, at.size * 0.3) - 2, fontSize: Math.max(13, at.size * 0.26) }}>{row.label}</span>;
          })}
          {state.tokens.map((row) => {
            const at = cellCentreCss(layout, row.x, row.y);
            // ENGINE_2D_1 Part 4: the two-letter mark rides above the figure's head, never on it.
            return <span key={row.id} className={s.mark} style={{ left: at.left, top: at.top - at.size / 2 + 3, fontSize: 13 }} title={row.name}>{row.initials}</span>;
          })}
        </div>
      )}
      {failed && <div className={s.failed}>{failed}</div>}
    </div>
  );
}
