"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SIDE_COLORS, type EngineBattleState } from "@/lib/live2d/engine/battle-state";
import { createBattleRenderer, type BattleRenderer } from "@/lib/live2d-gl/battle-renderer";
import { cellAtPoint, cellCentreCss, gridLayout, type GridLayout } from "@/lib/live2d-gl/layout";
import { gridView } from "@/lib/live2d-gl/view";
import { zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { placeFeatureLabels } from "@/lib/live2d-gl/battle-labels";
import { blockBox, cellBlocks } from "@/lib/live2d-gl/battle-shapes";
import { usePanZoom } from "./use-pan-zoom";
import { ZoomControls } from "./zoom-controls";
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
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // ENGINE_2D_3B: no grid but the lines round the legal moves; the button shows the whole grid, faint.
  const [gridAll, setGridAll] = useState(false);
  useEffect(() => { renderer.current?.setGrid(gridAll); }, [gridAll]);
  // Part 5: pinch, wheel, drag and the buttons zoom and pan the grid; a drag is never a click.
  const fit = useMemo(() => { if (!size) return null; const base = gridLayout(size.w, size.h, size.dpr, state.grid.cols, state.grid.rows); return { w: (base.cols * base.cell) / size.dpr, h: (base.rows * base.cell) / size.dpr }; }, [size, state.grid.cols, state.grid.rows]);
  const panZoom = usePanZoom(wrap, fit, `${state.grid.cols}x${state.grid.rows}`);
  const layout: GridLayout | null = useMemo(() => (size ? gridView(size.w, size.h, size.dpr, state.grid.cols, state.grid.rows, panZoom.view) : null), [size, state.grid.cols, state.grid.rows, panZoom.view]);
  useEffect(() => { if (layout) renderer.current?.setLayout(layout); }, [layout]);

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
      if (now - last < 32) return; // ~30 frames a second is enough for water and fire (the renderer skips a frame while the last is still being drawn)
      last = now;
      const key = made.frame((now - start) / 1000);
      if (key && key !== acked) { acked = key; if (wrap.current) { wrap.current.dataset.look = made.look(); wrap.current.dataset.pictured = String(made.pictured()); wrap.current.dataset.px = String(made.px()); } callbacks.current.onDrawn(key); }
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
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight, dpr: window.devicePixelRatio || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const cellOf = (event: React.PointerEvent | React.MouseEvent) => {
    if (!layout || !canvas.current) return null;
    const bounds = canvas.current.getBoundingClientRect();
    return cellAtPoint(layout, event.clientX - bounds.left, event.clientY - bounds.top);
  };
  const legal = (cell: { x: number; y: number } | null) => (cell ? state.reach.find((row) => row.x === cell.x && row.y === cell.y) ?? null : null);

  const labelled = new Set<string>();
  const features = state.features.filter((row) => row.kind !== "light" && row.cells.length > 0).filter((row) => {
    const at = `${row.cells[0][0]},${row.cells[0][1]}`;
    if (labelled.has(at)) return false;
    labelled.add(at);
    return true;
  });
  // ENGINE_2D_3B Part 1: a feature's name goes beside the feature — above, below, right or left of its block of cells,
  // never on them, on no token and on no other name (battle-labels.ts).
  // ENGINE_2D_3B Part 2: a figure is as wide as its cell and stands three quarters of a cell above it; its two-letter
  // mark sits beside it at head height — to the right, or to the left when another figure stands there.
  const taken = new Set(state.tokens.map((row) => `${row.x},${row.y}`));
  const featureCells = new Set(state.features.flatMap((row) => row.cells.map(([x, y]) => `${x},${y}`)));
  const marks = layout ? state.tokens.map((row) => {
    const at = cellCentreCss(layout, row.x, row.y), width = row.initials.length * 9 + 8, height = 17;
    const blocked = (dx: number) => taken.has(`${row.x + dx},${row.y}`) || taken.has(`${row.x + dx},${row.y - 1}`);
    const busy = (dx: number) => blocked(dx) || featureCells.has(`${row.x + dx},${row.y}`) || featureCells.has(`${row.x + dx},${row.y - 1}`);
    // to the right unless a figure or a feature is there and the left is free; never over another figure if a side is clear
    const right = !busy(1) || (busy(-1) && (!blocked(1) || blocked(-1)));
    const left = right ? at.left + at.size / 2 + 1 : at.left - at.size / 2 - 1 - width;
    return { id: row.id, name: row.name, initials: row.initials, side: row.side, left: Math.max(0, Math.min((size?.w ?? width) - width, left)), top: Math.max(0, at.top - at.size / 2 - (row.down || row.portrait ? 0 : at.size * 0.45) - height / 2), width, height };
  }) : [];
  const tokenBoxes = layout ? state.tokens.flatMap((row, i) => {
    const at = cellCentreCss(layout, row.x, row.y), rise = row.down ? 0 : row.portrait ? at.size * 0.3 : at.size * 0.75;
    return [{ key: `token-${row.id}`, left: at.left - at.size / 2, top: at.top - at.size / 2 - rise, width: at.size, height: at.size + rise },
      { key: `mark-${row.id}`, left: marks[i].left, top: marks[i].top, width: marks[i].width, height: marks[i].height }];
  }) : [];
  const gridButtonBox = size ? { left: 0, top: size.h - 56, width: 56, height: 56 } : null;
  const labels = layout && size && gridButtonBox ? placeFeatureLabels(features.map((row) => ({
    key: row.key, text: row.label,
    blocks: cellBlocks(row.cells).map((block) => { const box = blockBox(block), a = cellCentreCss(layout, box.x0, box.y0); return { left: a.left - a.size / 2, top: a.top - a.size / 2, width: (box.x1 - box.x0) * a.size, height: (box.y1 - box.y0) * a.size }; }),
  })), [...tokenBoxes, zoomButtonsBox({ width: size.w, height: size.h }), gridButtonBox], { width: size.w, height: size.h }) : [];

  return (
    <div ref={wrap} className={s.wrap} data-grid={gridAll ? "all" : "reach"} data-tokens={JSON.stringify(tokenBoxes.map((row) => [Math.round(row.left), Math.round(row.top), Math.round(row.width), Math.round(row.height)]))}
      data-picks={layout ? JSON.stringify(state.reach.map((row) => { const at = cellCentreCss(layout, row.x, row.y); return [Math.round(at.left), Math.round(at.top), row.intent]; })) : "[]"}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.language === "ru" ? "Карта боя" : "Battle map"} data-zoomed={panZoom.view.zoom > 1.001}
        onPointerDown={panZoom.handlers.onPointerDown} onPointerUp={panZoom.handlers.onPointerUp} onPointerCancel={panZoom.handlers.onPointerCancel}
        onPointerMove={(event) => {
          panZoom.handlers.onPointerMove(event);
          const move = legal(cellOf(event));
          const hover = move ? { x: move.x, y: move.y } : null;
          if (hover?.x !== pointer.current.hover?.x || hover?.y !== pointer.current.hover?.y) {
            pointer.current = { ...pointer.current, hover };
            renderer.current?.setPointer(hover, pointer.current.picked);
          }
          event.currentTarget.style.cursor = move ? "pointer" : "default";
        }}
        onClick={(event) => {
          if (panZoom.consumeDrag()) return;
          const move = legal(cellOf(event));
          if (!move) return;
          pointer.current = { ...pointer.current, picked: { x: move.x, y: move.y } };
          renderer.current?.setPointer(pointer.current.hover, pointer.current.picked);
          callbacks.current.onIntent({ key: state.key, text: move.intent });
        }} />
      {layout && (
        <div className={s.overlay} aria-hidden="true">
          {labels.map((row) => <span key={row.key} className={s.label} data-label={row.key} style={{ left: row.left, top: row.top, fontSize: row.fontPx, lineHeight: `${row.height}px` }}>{row.text}</span>)}
          {marks.map((row) => <span key={row.id} className={s.side} data-mark={row.id} style={{ left: row.left, top: row.top, width: row.width, height: row.height, lineHeight: `${row.height}px`, fontSize: 13,
            // MERGE_PLAY_2 (owner decision 3): the mark's edge in its side's colour, the campaign's when it gives them
            ...(row.side === "party" || row.side === "foe" ? { boxShadow: `inset 0 -2px 0 ${(state.sideColors ?? DEFAULT_SIDE_COLORS)[row.side]}` } : {}) }} title={row.name}>{row.initials}</span>)}
        </div>
      )}
      <button type="button" className={s.grid} data-testid="grid-toggle" aria-pressed={gridAll} title={state.language === "ru" ? "Сетка целиком" : "Whole grid"} aria-label={state.language === "ru" ? "Сетка целиком" : "Whole grid"} onClick={() => setGridAll((value) => !value)}>#</button>
      <ZoomControls panZoom={panZoom} ru={state.language === "ru"} />
      {failed && <div className={s.failed}>{failed}</div>}
    </div>
  );
}
