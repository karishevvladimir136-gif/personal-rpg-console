"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SIDE_COLORS, type EngineBattleState } from "@/lib/live2d/engine/battle-state";
import { createBattleRenderer, type BattleAim, type BattleRenderer } from "@/lib/live2d-gl/battle-renderer";
import { featureAt } from "@/lib/live2d-gl/battle-shapes";
import { MarkGlyphIcon } from "./gl-battle-glyph";
import { cellAtPoint, cellCentreCss, gridLayout, type GridLayout } from "@/lib/live2d-gl/layout";
import { gridView } from "@/lib/live2d-gl/view";
import { zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { linkFallbackNote } from "@/lib/live2d-gl/link-guard";
import { placeFeatureLabels } from "@/lib/live2d-gl/battle-labels";
import { blockBox, cellBlocks } from "@/lib/live2d-gl/battle-shapes";
import { usePanZoom } from "./use-pan-zoom";
import { ZoomControls } from "./zoom-controls";
import type { CellXY } from "@/lib/live2d/engine/cell-address";
import s from "./gl-battle-map.module.css";

// ENGINE_2D_0 Part C: the battle map on our own WebGL2 renderer, inside the page.
// The canvas draws the pixels; the names and labels are text over it (readable,
// selectable, translated by the page). A click on a lit cell hands back that
// cell's intent from the state; anything else does nothing.

/** EFFECTS_1: what is under the pointer — a person, a feature, or a bare cell — for the screen's hover name and its aim. */
export type BattleHover = { kind: "token" | "feature" | "cell"; name: string | null; x: number; y: number; tokenId: string | null };

/** MERGE_PLAY_2B: the rulers' margin along the map's top and left edges, CSS pixels (none on the corner card). */
export const RULER_PX = 18;

export default function GlBattleMap({ state, onReady, onDrawn, onIntent, onHover, onPick, aim = null, aiming = false, effectClock = null, reducedMotion = null, bare = false, markedCell = null, darts = null }: {
  state: EngineBattleState;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
  /** EFFECTS_1: the thing under the pointer changed. */
  onHover?: (hover: BattleHover | null) => void;
  /** EFFECTS_1: a click while aiming (an attack, a spell): the cell and who stands there; a move is not made. */
  onPick?: (hover: BattleHover) => void;
  /** EFFECTS_1: the range ring and area template to draw while aiming. */
  aim?: BattleAim | null;
  aiming?: boolean;
  /** EFFECTS_1: hold the effects' clock at this many seconds into the newest turn (screenshots); null: live. */
  effectClock?: number | null;
  /** EFFECTS_1: reduced motion forced on or off; null: the person's system setting. */
  reducedMotion?: boolean | null;
  /** EFFECTS_1: the map alone (a corner card): no grid switch, no zoom buttons. */
  bare?: boolean;
  /** MERGE_PLAY_2B: the cell the box names by its address («go to (7, 3)»), marked as a click would mark it. */
  markedCell?: CellXY | null;
  /** MERGE_PLAY_2B amendment 11: a split picked on the grid — each figure's count and whether an option names it (lit). */
  darts?: Record<string, { count: number; lit: boolean }> | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  // MERGE_PLAY_2B: the canvas sits inside the rulers' margin (the numbers are never over the painting)
  const field = useRef<HTMLDivElement>(null);
  const ruler = bare ? 0 : RULER_PX;
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<BattleRenderer | null>(null);
  const callbacks = useRef({ onReady, onDrawn, onIntent });
  const pointer = useRef<{ hover: { x: number; y: number } | null; picked: { x: number; y: number } | null }>({ hover: null, picked: null });
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // HOTFIX: the field's program is slow to link on this device (or failed): the fallback frame, until it draws
  const [unlinked, setUnlinked] = useState(false);
  // MERGE_PLAY_2B: the grid is always on in battle (quiet lines); the # button only makes the lines heavier.
  const [gridAll, setGridAll] = useState(false);
  useEffect(() => { renderer.current?.setGrid(gridAll); }, [gridAll]);
  // Part 5: pinch, wheel, drag and the buttons zoom and pan the grid; a drag is never a click.
  const fit = useMemo(() => { if (!size) return null; const base = gridLayout(size.w, size.h, size.dpr, state.grid.cols, state.grid.rows); return { w: (base.cols * base.cell) / size.dpr, h: (base.rows * base.cell) / size.dpr }; }, [size, state.grid.cols, state.grid.rows]);
  const panZoom = usePanZoom(field, fit, `${state.grid.cols}x${state.grid.rows}`);
  const layout: GridLayout | null = useMemo(() => (size ? gridView(size.w, size.h, size.dpr, state.grid.cols, state.grid.rows, panZoom.view) : null), [size, state.grid.cols, state.grid.rows, panZoom.view]);
  useEffect(() => { if (layout) renderer.current?.setLayout(layout); }, [layout]);

  useEffect(() => { callbacks.current = { onReady, onDrawn, onIntent }; }, [onReady, onDrawn, onIntent]);
  // EFFECTS_1: the aim, the held clock, reduced motion (the system's, unless the page forces it)
  useEffect(() => { renderer.current?.setAim(aim); }, [aim]);
  useEffect(() => { renderer.current?.setEffectClock(effectClock); }, [effectClock]);
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setSystemReduced(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  const reduced = reducedMotion ?? systemReduced;
  useEffect(() => { renderer.current?.setReduced(reduced); }, [reduced]);
  // the marks whose moment has not come yet (a burning mark waits for the fireball to land), and how many effects play
  const [waitingMarks, setWaitingMarks] = useState<string>("");
  const [walking, setWalking] = useState<string>("");
  const [playing, setPlaying] = useState(0);
  const [begun, setBegun] = useState(0);
  const settings = useRef({ aim, effectClock, reduced });
  useEffect(() => { settings.current = { aim, effectClock, reduced }; }, [aim, effectClock, reduced]);

  useEffect(() => {
    if (!canvas.current) return;
    let made: BattleRenderer | null = null;
    try { made = createBattleRenderer(canvas.current); } catch (error) { console.error(error); }
    if (!made) { queueMicrotask(() => setFailed("WebGL2 is not available in this browser.")); return; }
    renderer.current = made;
    made.setAim(settings.current.aim); made.setEffectClock(settings.current.effectClock); made.setReduced(settings.current.reduced);
    callbacks.current.onReady(made.info);
    let frame = 0, last = 0, acked: string | null = null, marksSeen = "", playingSeen = -1, walkSeen = "", begunSeen = -1, fallback = false;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 32) return; // ~30 frames a second is enough for water and fire (the renderer skips a frame while the last is still being drawn)
      last = now;
      const key = made.frame((now - start) / 1000);
      if (key && key !== acked) { acked = key; if (wrap.current) { wrap.current.dataset.look = made.look(); wrap.current.dataset.pictured = String(made.pictured()); wrap.current.dataset.px = String(made.px()); } callbacks.current.onDrawn(key); }
      const fx = made.effects(), marks = fx.waitingMarks.join(" ");
      if (marks !== marksSeen) { marksSeen = marks; setWaitingMarks(marks); }
      if (fx.playing !== playingSeen) { playingSeen = fx.playing; setPlaying(fx.playing); }
      if (fx.begun !== begunSeen) { begunSeen = fx.begun; setBegun(fx.begun); }
      const walks = fx.walking.join(" ");
      if (walks !== walkSeen) { walkSeen = walks; setWalking(walks); }
      const status = made.status();
      if ((status === "slow" || status === "failed") !== fallback) { fallback = !fallback; setUnlinked(fallback); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.destroy(); renderer.current = null; };
  }, []);

  useEffect(() => {
    pointer.current = { hover: null, picked: null };
    renderer.current?.setState(state);
    renderer.current?.setPointer(null, null);
  }, [state]);
  // MERGE_PLAY_2B: a typed address marks its cell (a click's own mark); clearing the box clears it
  const markedKey = markedCell ? `${markedCell.x},${markedCell.y}` : "";
  useEffect(() => {
    const [x, y] = markedKey ? markedKey.split(",").map(Number) : [NaN, NaN];
    pointer.current = { ...pointer.current, picked: markedKey ? { x, y } : null };
    renderer.current?.setPointer(pointer.current.hover, pointer.current.picked);
  }, [markedKey, state]);

  useEffect(() => {
    const element = field.current;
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
  const hoverRef = useRef<string>("");
  const thingAt = (cell: { x: number; y: number } | null): BattleHover | null => {
    if (!cell) return null;
    const token = state.tokens.find((row) => row.x === cell.x && row.y === cell.y);
    if (token) return { kind: "token", name: token.name, x: cell.x, y: cell.y, tokenId: token.id };
    const feature = featureAt(state.features, cell.x, cell.y);
    return { kind: feature ? "feature" : "cell", name: feature?.label ?? null, x: cell.x, y: cell.y, tokenId: null };
  };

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
  // EFFECTS_1: a figure's condition marks — small glyphs in a row under its initials, while the condition is on record
  // (and once its effect has reached its moment)
  const held = new Set(waitingMarks.split(" ").filter(Boolean));
  // a figure walking has its name held back until it arrives (the name stands at the record's cell)
  const walkingIds = new Set(walking.split(" ").filter(Boolean));
  const glyphs = layout ? state.tokens.flatMap((row, i) => (walkingIds.has(row.id) ? [] : row.marks ?? []).filter((glyph) => !held.has(`${row.id}:${glyph}`)).map((glyph, n) => {
    const px = 17, box = marks[i];
    return { id: row.id, glyph, size: px, left: Math.max(0, Math.min((size?.w ?? px) - px, box.left + n * (px + 1))), top: box.top + box.height + 1 };
  })) : [];
  const tokenBoxes = layout ? state.tokens.flatMap((row, i) => {
    const at = cellCentreCss(layout, row.x, row.y), rise = row.down ? 0 : row.portrait ? at.size * 0.3 : at.size * 0.75;
    return [{ key: `token-${row.id}`, left: at.left - at.size / 2, top: at.top - at.size / 2 - rise, width: at.size, height: at.size + rise },
      { key: `mark-${row.id}`, left: marks[i].left, top: marks[i].top, width: marks[i].width, height: marks[i].height }];
  }).concat(glyphs.map((row) => ({ key: `glyph-${row.id}-${row.glyph}`, left: row.left, top: row.top, width: row.size, height: row.size }))) : [];
  const gridButtonBox = size ? { left: 0, top: size.h - 56, width: 56, height: 56 } : null;
  const labels = layout && size && gridButtonBox ? placeFeatureLabels(features.map((row) => ({
    key: row.key, text: row.label,
    blocks: cellBlocks(row.cells).map((block) => { const box = blockBox(block), a = cellCentreCss(layout, box.x0, box.y0); return { left: a.left - a.size / 2, top: a.top - a.size / 2, width: (box.x1 - box.x0) * a.size, height: (box.y1 - box.y0) * a.size }; }),
  })), [...tokenBoxes, zoomButtonsBox({ width: size.w, height: size.h }), gridButtonBox], { width: size.w, height: size.h }) : [];

  return (
    <div ref={wrap} className={s.wrap} data-grid={gridAll ? "all" : "reach"} data-effects={playing} data-begun={begun} data-reduced={reduced ? "1" : "0"} data-glyphs={glyphs.length}
      data-marked={markedKey} data-rulers={ruler ? "1" : "0"}
      data-grid-box={layout ? JSON.stringify([layout.ox / layout.dpr + ruler, layout.oy / layout.dpr + ruler, layout.cell / layout.dpr]) : ""} data-tokens={JSON.stringify(tokenBoxes.map((row) => [Math.round(row.left + ruler), Math.round(row.top + ruler), Math.round(row.width), Math.round(row.height)]))}
      data-picks={layout ? JSON.stringify(state.reach.map((row) => { const at = cellCentreCss(layout, row.x, row.y); return [Math.round(at.left + ruler), Math.round(at.top + ruler), row.intent]; })) : "[]"}>
      {ruler > 0 && layout && size && <Rulers layout={layout} size={size} ruler={ruler} cols={state.grid.cols} rows={state.grid.rows} />}
      <div ref={field} className={s.field} style={{ left: ruler, top: ruler }}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.language === "ru" ? "Карта боя" : "Battle map"} data-zoomed={panZoom.view.zoom > 1.001}
        onPointerDown={panZoom.handlers.onPointerDown} onPointerUp={panZoom.handlers.onPointerUp} onPointerCancel={panZoom.handlers.onPointerCancel}
        onPointerMove={(event) => {
          panZoom.handlers.onPointerMove(event);
          const at = cellOf(event);
          const thing = thingAt(at);
          const said = thing ? `${thing.kind}:${thing.x},${thing.y}` : "";
          if (said !== hoverRef.current) { hoverRef.current = said; onHover?.(thing); }
          const move = aiming ? null : legal(at);
          const hover = move ? { x: move.x, y: move.y } : null;
          if (hover?.x !== pointer.current.hover?.x || hover?.y !== pointer.current.hover?.y) {
            pointer.current = { ...pointer.current, hover };
            renderer.current?.setPointer(hover, pointer.current.picked);
          }
          event.currentTarget.style.cursor = move || (aiming && thing) ? "pointer" : "default";
        }}
        onPointerLeave={() => { if (hoverRef.current) { hoverRef.current = ""; onHover?.(null); } }}
        onClick={(event) => {
          if (panZoom.consumeDrag()) return;
          if (aiming) { const thing = thingAt(cellOf(event)); if (thing) onPick?.(thing); return; }
          const move = legal(cellOf(event));
          if (!move) return;
          pointer.current = { ...pointer.current, picked: { x: move.x, y: move.y } };
          renderer.current?.setPointer(pointer.current.hover, pointer.current.picked);
          callbacks.current.onIntent({ key: state.key, text: move.intent });
        }} />
      {layout && (
        <div className={s.overlay} aria-hidden="true">
          {labels.map((row) => <span key={row.key} className={s.label} data-label={row.key} style={{ left: row.left, top: row.top, fontSize: row.fontPx, lineHeight: `${row.height}px` }}>{row.text}</span>)}
          {darts && marks.map((row) => darts[row.id] ? (
            <span key={`dart-${row.id}`} className={s.dart} data-dart-of={row.id} data-lit={darts[row.id].lit ? "1" : "0"} data-count={darts[row.id].count}
              style={{ left: row.left + row.width + 2, top: row.top - 2 }}>{darts[row.id].count > 0 ? darts[row.id].count : ""}</span>) : null)}
          {marks.map((row) => <span key={row.id} className={s.side} data-mark={row.id} data-lit={darts?.[row.id]?.lit ? "1" : undefined} style={{ left: row.left, top: row.top, width: row.width, height: row.height, lineHeight: `${row.height}px`, fontSize: 13,
            visibility: walkingIds.has(row.id) ? "hidden" : undefined,
            // MERGE_PLAY_2 (owner decision 3): the mark's edge in its side's colour, the campaign's when it gives them
            ...(row.side === "party" || row.side === "foe" ? { boxShadow: `inset 0 -2px 0 ${(state.sideColors ?? DEFAULT_SIDE_COLORS)[row.side]}` } : {}) }} title={row.name}>{row.initials}</span>)}
          {glyphs.map((row) => <span key={`${row.id}:${row.glyph}`} className={s.glyph} data-glyph-of={row.id} data-glyph={row.glyph} style={{ left: row.left, top: row.top, width: row.size, height: row.size }}><MarkGlyphIcon glyph={row.glyph} size={row.size - 2} ru={state.language === "ru"} /></span>)}
        </div>
      )}
      </div>
      {!bare && <button type="button" className={s.grid} data-testid="grid-toggle" aria-pressed={gridAll} title={state.language === "ru" ? "Сетка ярче" : "Heavier grid"} aria-label={state.language === "ru" ? "Сетка ярче" : "Heavier grid"} onClick={() => setGridAll((value) => !value)}>#</button>}
      {!bare && <ZoomControls panZoom={panZoom} ru={state.language === "ru"} />}
      {failed && <div className={s.failed}>{failed}</div>}
      {!failed && unlinked && <div className={s.failed} data-fallback="link">{linkFallbackNote(state.language === "ru")}</div>}
    </div>
  );
}

/** MERGE_PLAY_2B (EFFECTS_1 amendment 2): numbers every cell along the top and left edges, faint, in the map's margin —
 * the same numbers the hover shows, the combat tool takes and the box accepts («go to (7, 3)»); they follow the zoom. */
function Rulers({ layout, size, ruler, cols, rows }: { layout: GridLayout; size: { w: number; h: number }; ruler: number; cols: number; rows: number }) {
  const cell = layout.cell / layout.dpr;
  const fontSize = Math.max(7, Math.min(10, Math.round(cell * 0.5)));
  const inside = (at: number, end: number) => at > -cell && at < end + cell;
  const xs = Array.from({ length: cols }, (_, x) => ({ x, at: cellCentreCss(layout, x, 0).left })).filter((row) => inside(row.at, size.w));
  const ys = Array.from({ length: rows }, (_, y) => ({ y, at: cellCentreCss(layout, 0, y).top })).filter((row) => inside(row.at, size.h));
  return (
    <>
      <div className={s.rulerTop} style={{ left: ruler, height: ruler, fontSize }} data-testid="ruler-top" data-ruler-cells={xs.length} aria-hidden="true">
        {xs.map((row) => <span key={row.x} style={{ left: row.at }}>{row.x}</span>)}
      </div>
      <div className={s.rulerLeft} style={{ top: ruler, width: ruler, fontSize }} data-testid="ruler-left" data-ruler-cells={ys.length} aria-hidden="true">
        {ys.map((row) => <span key={row.y} style={{ top: row.at }}>{row.y}</span>)}
      </div>
    </>
  );
}
