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
import { plateName } from "@/lib/map/plates";
import { blockBox, cellBlocks } from "@/lib/live2d-gl/battle-shapes";
import { usePanZoom } from "./use-pan-zoom";
import { ZoomControls } from "./zoom-controls";
import type { CellXY } from "@/lib/live2d/engine/cell-address";
import { COMPASS_ARROW, COMPASS_DEGREES, type PlaceThing } from "@/lib/live2d-gl/sight-things";
import { SightGlyph } from "./sight-glyph";
import s from "./gl-battle-map.module.css";

// ENGINE_2D_0 Part C: the battle map on our own WebGL2 renderer, inside the page.
// The canvas draws the pixels; the names and labels are text over it (readable,
// selectable, translated by the page). A click on a lit cell hands back that
// cell's intent from the state; anything else does nothing.

/** EFFECTS_1: what is under the pointer — a person, a feature, or a bare cell — for the screen's hover name and its aim. */
export type BattleHover = { kind: "token" | "feature" | "cell"; name: string | null; x: number; y: number; tokenId: string | null };

/** MERGE_PLAY_2B: the rulers' margin along the map's top and left edges, CSS pixels (none on the corner card). */
export const RULER_PX = 18;

/** VIEWS_1 Part 1: a person on the place's top-down — a disc on their cell (a portrait disc, or the initial in the side's
 * colour), drawn over the canvas so it follows the zoom; `walking` while TWO_HANDS_1's walk carries it cell by cell. */
export type MapDisc = { ref: string; name: string; initials: string; side: "party" | "other" | "foe"; hero: boolean; x: number; y: number; portrait: string | null; walking?: boolean;
  /** FIX_FROM_FLAGS_1 Part 2 (flag 1b): the person's cut-out figure, standing on the cell (else the disc with the face). */
  cutout?: string | null; lit?: boolean };
/** VIEWS_1 Part 1: a hotspot of the place on the grid — the cells a click on it takes and the scene's own words for it. */
export type MapHotspot = { key: string; label: string; intent: string; cells: readonly (readonly [number, number])[] };
const DISC_COLOUR = { party: "#3a9b93", foe: "#c0452f", other: "#a08a5e" } as const;

export default function GlBattleMap({ state, onReady, onDrawn, onIntent, onHover, onPick, aim = null, aiming = false, effectClock = null, reducedMotion = null, bare = false, markedCell = null, darts = null,
  discs = null, discPx = null, hotspots = null, onHotspot, onMapCell, extraLabels = null, things = null }: {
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
  /** VIEWS_1 Part 1: the people as discs over the grid (the place's top-down; the state itself then carries no tokens). */
  discs?: readonly MapDisc[] | null;
  /** MAPS_2 Part 2 item 7: a disc's size in CSS pixels from the cell's (40 px on the place from above); absent: the cell's,
   * a little inset. */
  discPx?: ((cell: number) => number) | null;
  /** VIEWS_1 Part 1: the place's hotspots on their cells — a click on one is the scene's own intent (`onHotspot`). */
  hotspots?: readonly MapHotspot[] | null;
  onHotspot?: (hotspot: MapHotspot) => void;
  onMapCell?: (x: number, y: number) => void;
  /** VIEWS_1 Part 1: names of things with no feature of their own on the grid (an opening in a wall), beside their cells. */
  extraLabels?: readonly { key: string; text: string; cells: readonly (readonly [number, number])[] }[] | null;
  /** MAPS_2 Part 3: the things in sight (the latest turn's finish_turn inSight) as transient markers on their cells. */
  things?: readonly PlaceThing[] | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  // MERGE_PLAY_2B: the canvas sits inside the rulers' margin (the numbers are never over the painting)
  const field = useRef<HTMLDivElement>(null);
  const ruler = bare ? 0 : RULER_PX;
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<BattleRenderer | null>(null);
  const requestedKey = useRef(state.key);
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
      // Story leaves the plan mounted for zoom and state acknowledgements. Draw one
      // frame per new state behind the painting, then pause its hidden shader passes.
      if (acked === requestedKey.current && wrap.current?.closest("[inert]")) return;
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
    requestedKey.current = state.key;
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
  /** VIEWS_1: the hotspot whose cells hold this cell (a person's own cell first). */
  const hotspotAt = (cell: { x: number; y: number } | null) => (cell && hotspots?.length
    ? hotspots.find((row) => row.cells.length === 1 && row.cells[0][0] === cell.x && row.cells[0][1] === cell.y)
      ?? hotspots.find((row) => row.cells.some(([x, y]) => x === cell.x && y === cell.y)) ?? null
    : null);
  const thingAt = (cell: { x: number; y: number } | null): BattleHover | null => {
    if (!cell) return null;
    const token = state.tokens.find((row) => row.x === cell.x && row.y === cell.y);
    if (token) return { kind: "token", name: token.name, x: cell.x, y: cell.y, tokenId: token.id };
    const disc = discs?.find((row) => row.x === cell.x && row.y === cell.y);
    if (disc) return { kind: "token", name: disc.name, x: cell.x, y: cell.y, tokenId: disc.ref };
    const sight = things?.find((row) => row.x === cell.x && row.y === cell.y);
    if (sight) return { kind: "feature", name: sight.heard ? `${sight.name} · ${state.language === "ru" ? "слышно" : "heard"}` : sight.name, x: cell.x, y: cell.y, tokenId: null };
    const spot = hotspotAt(cell);
    if (spot) return { kind: "feature", name: spot.label, x: cell.x, y: cell.y, tokenId: null };
    const feature = featureAt(state.features, cell.x, cell.y);
    return { kind: feature ? "feature" : "cell", name: feature?.label ?? null, x: cell.x, y: cell.y, tokenId: null };
  };

  const inspected = onMapCell && layout && markedCell ? cellCentreCss(layout, markedCell.x, markedCell.y) : null;
  const labelled = new Set<string>();
  const features = [...state.features.filter((row) => row.kind !== "light" && row.cells.length > 0 && row.label), ...(extraLabels ?? []).map((row) => ({ key: row.key, label: row.text, cells: row.cells }))].filter((row) => {
    const at = `${row.cells[0][0]},${row.cells[0][1]}`;
    if (labelled.has(at)) return false;
    labelled.add(at);
    return true;
  });
  // ENGINE_2D_3B Part 1: a feature's name goes beside the feature — above, below, right or left of its block of cells,
  // never on them, on no token and on no other name (battle-labels.ts).
  // ENGINE_2D_3B Part 2: a figure is as wide as its cell and stands three quarters of a cell above it; its two-letter
  // mark sits beside it at head height — to the right, or to the left when another figure stands there.
  const taken = new Set([...state.tokens, ...(discs ?? [])].map((row) => `${row.x},${row.y}`));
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
  // VIEWS_1 Part 1: each disc on its cell — the cell's size, a little inset; never under a name
  const discBoxes = layout && discs ? discs.map((row) => {
    const at = cellCentreCss(layout, row.x, row.y), size = discPx ? Math.round(discPx(at.size)) : Math.max(14, Math.round(at.size * 0.84));
    // The plan shares a shallow pane with the illustration on a phone. A large
    // upright cutout must still be distinguishable from the person one cell over.
    const visible = onMapCell ? Math.min(size, Math.max(20, Math.round(at.size * 1.15))) : size;
    return { ...row, left: at.left - visible / 2, top: at.top - visible / 2, size: visible };
  }) : [];
  for (const row of discBoxes) {
    const upright = row.cutout && onMapCell;
    const rise = upright ? row.size * 1.05 : 0;
    const caption = upright && row.size >= 28 ? 26 : 0;
    tokenBoxes.push({ key: `disc-${row.ref}`, left: row.left, top: row.top - rise, width: row.size, height: row.size + rise + caption });
  }
  // The DOM figure can extend well above its logical cell. Use the same inspection
  // path as a grid click, including the chooser when several objects share the cell.
  const inspectAt = (x: number, y: number, name: string) => onMapCell && (
    <button type="button" className={s.inspect} aria-label={name} aria-pressed={markedCell?.x === x && markedCell?.y === y}
      onClick={() => onMapCell(x, y)}
      onPointerEnter={() => onHover?.(thingAt({ x, y }))} onPointerLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(thingAt({ x, y }))} onBlur={() => onHover?.(null)} />
  );
  // MAPS_2 Part 3: each thing in sight on its cell — a marker of its kind (a boat on water), its name under it, and for a
  // thing past the grid's edge the arrow and the distance; never under a feature's name
  // Each thing's name under its marker; things side by side (a boat and the people aboard) take turns above and below,
  // a row further out when both are taken, so no name hides another or a marker.
  const thingBoxes = (() => {
    if (!layout || !things) return [];
    const marks = things.map((row) => {
      const at = cellCentreCss(layout, row.x, row.y), px = Math.round(Math.max(18, Math.min(40, at.size * 0.92)));
      return { row, at, px, box: { left: at.left - px / 2, top: at.top - px / 2, width: px, height: px } };
    });
    type Box = { left: number; top: number; width: number; height: number };
    const hit = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
    const taken: Box[] = onMapCell ? [...tokenBoxes] : [];
    return marks.map(({ row, at, px, box }) => {
      const text = row.beyond ? `${row.name} · ${COMPASS_ARROW[row.beyond.direction]} ${row.beyond.feet} ${state.language === "ru" ? "фт" : "ft"}` : row.name;
      const width = Math.min(260, Math.max(px, Math.round(text.length * 7.2 + 12))), height = 18;
      const left = Math.max(0, Math.min((size?.w ?? width) - width, at.left - width / 2));
      const below = at.top + px / 2 + 1, above = at.top - px / 2 - 1 - height;
      const tops = [below, above, below + height + 1, above - height - 1, below + 2 * (height + 1), above - 2 * (height + 1)]
        .filter((top) => top >= 0 && top + height <= (size?.h ?? Infinity));
      const label = tops.map((top) => ({ left, top, width, height })).find((cand) => !taken.some((was) => hit(cand, was)) && !marks.some((mark) => hit(cand, mark.box)))
        ?? { left, top: below, width, height };
      taken.push(label);
      return { ...row, text, size: px, left: box.left, top: box.top, label };
    });
  })();
  for (const row of thingBoxes) tokenBoxes.push({ key: `thing-${row.key}`, left: row.left, top: row.top, width: row.size, height: row.size }, { key: `thing-label-${row.key}`, ...row.label });
  const gridButtonBox = size ? { left: 0, top: size.h - 56, width: 56, height: 56 } : null;
  // FIX_FROM_FLAGS_1 Part 2 (flag 8): a record's sentence is never written across the map — its plate is two words at most
  // (plates.ts), the full line on hover (and in the place's list beside the map).
  const fullOf = new Map(features.map((row) => [row.key, row.label]));
  const labels = layout && size && gridButtonBox ? placeFeatureLabels(features.map((row) => ({
    key: row.key, text: plateName(row.label, state.language === "ru" ? "ru" : "en"), fontPx: onMapCell ? 15 : undefined,
    blocks: cellBlocks(row.cells).map((block) => { const box = blockBox(block), a = cellCentreCss(layout, box.x0, box.y0); return { left: a.left - a.size / 2, top: a.top - a.size / 2, width: (box.x1 - box.x0) * a.size, height: (box.y1 - box.y0) * a.size }; }),
  })), [...tokenBoxes, zoomButtonsBox({ width: size.w, height: size.h }), gridButtonBox], { width: size.w, height: size.h }) : [];

  return (
    <div ref={wrap} className={s.wrap} data-grid={gridAll ? "all" : "reach"} data-effects={playing} data-begun={begun} data-reduced={reduced ? "1" : "0"} data-glyphs={glyphs.length} data-portraits={JSON.stringify(state.tokens.filter((row) => row.portrait).map((row) => [row.id, row.portrait!.key, row.portrait!.shape ?? ""]))} data-things={JSON.stringify(thingBoxes.map((row) => [row.name, row.kind, row.x, row.y, row.water ?? "", row.beyond ? row.beyond.feet : 0, row.moving ? 1 : 0]))}
      data-marked={markedKey} data-rulers={ruler ? "1" : "0"}
      data-discs={JSON.stringify(discBoxes.map((row) => [row.ref, row.x, row.y, Math.round(row.left + row.size / 2 + ruler), Math.round(row.top + row.size / 2 + ruler), row.portrait ? 1 : 0]))}
      data-hotspot-cells={hotspots ? JSON.stringify(hotspots.map((row) => [row.key, row.cells.map(([x, y]) => `${x},${y}`).join(" ")])) : undefined}
      data-grid-box={layout ? JSON.stringify([layout.ox / layout.dpr + ruler, layout.oy / layout.dpr + ruler, layout.cell / layout.dpr]) : ""} data-tokens={JSON.stringify(tokenBoxes.map((row) => [Math.round(row.left + ruler), Math.round(row.top + ruler), Math.round(row.width), Math.round(row.height)]))}
      data-picks={layout ? JSON.stringify(state.reach.map((row) => { const at = cellCentreCss(layout, row.x, row.y); return [Math.round(at.left + ruler), Math.round(at.top + ruler), row.intent]; })) : "[]"}>
      {ruler > 0 && layout && size && <Rulers layout={layout} size={size} ruler={ruler} cols={state.grid.cols} rows={state.grid.rows} />}
      <div ref={field} className={s.field} style={{ left: ruler, top: ruler }}>
      <canvas ref={canvas} className={s.canvas} aria-label={onMapCell ? (state.language === "ru" ? "План места" : "Place plan") : (state.language === "ru" ? "Карта боя" : "Battle map")} data-zoomed={panZoom.view.zoom > 1.001}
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
          event.currentTarget.style.cursor = move || (aiming && thing) || (onMapCell && thing && thing.kind !== "cell") || (!aiming && hotspotAt(at)) ? "pointer" : "default";
        }}
        onPointerLeave={() => { if (hoverRef.current) { hoverRef.current = ""; onHover?.(null); } }}
        onClick={(event) => {
          if (panZoom.consumeDrag()) return;
          if (aiming) { const thing = thingAt(cellOf(event)); if (thing) onPick?.(thing); return; }
          const cell = cellOf(event);
          if (onMapCell && cell) { onMapCell(cell.x, cell.y); return; }
          const move = legal(cell);
          if (!move) {
            // VIEWS_1: a hotspot's cell is the hotspot — the same words as a click on it in the scene
            const spot = hotspotAt(cell);
            if (spot && cell) {
              pointer.current = { ...pointer.current, picked: { x: cell.x, y: cell.y } };
              renderer.current?.setPointer(pointer.current.hover, pointer.current.picked);
              onHotspot?.(spot);
            }
            return;
          }
          pointer.current = { ...pointer.current, picked: { x: move.x, y: move.y } };
          renderer.current?.setPointer(pointer.current.hover, pointer.current.picked);
          callbacks.current.onIntent({ key: state.key, text: move.intent });
        }} />
      {layout && (
        <div className={s.overlay} aria-hidden={!onMapCell} data-inspect={!!onMapCell}>
          {inspected && <span className={s.cellFocus} aria-hidden="true"
            style={{ left: inspected.left, top: inspected.top, width: inspected.size, height: inspected.size }} />}
          {thingBoxes.map((row) => (
            <span key={row.key} className={s.sight} data-thing={row.key} data-kind={row.kind} data-moving={row.moving ? "1" : "0"} data-water={row.water ?? ""} data-beyond={row.beyond ? `${row.beyond.direction} ${row.beyond.feet}` : ""} data-heard={row.heard ?? undefined}
              data-cell={`${row.x},${row.y}`} title={row.text} style={{ left: row.left, top: row.top, width: row.size, height: row.size }}>
              {row.water === "own" && <span className={s.sightWater} />}
              {inspectAt(row.x, row.y, row.text)}
              <SightGlyph kind={row.kind} size={Math.round(row.size * (row.heard ? 0.9 : 0.72))} turn={row.heard ? COMPASS_DEGREES[row.heard] : 0} />
            </span>
          ))}
          {thingBoxes.map((row) => <span key={`label-${row.key}`} className={s.sightLabel} data-thing-label={row.key} style={{ left: row.label.left, top: row.label.top, width: row.label.width, height: row.label.height, lineHeight: `${row.label.height}px` }}>{row.text}</span>)}
          {discBoxes.map((row) => row.cutout ? (
            <span key={`disc-${row.ref}`} className={s.cutout} data-disc={row.ref} data-lamp={row.lit || undefined} data-cutout="1" data-side={row.side} data-hero={row.hero ? "1" : "0"} data-walking={row.walking ? "1" : "0"} title={row.name}
              style={{ left: row.left + row.size / 2, top: row.top + row.size * 0.85, height: Math.round(row.size * 1.9) }}>
              <span className={s.cutoutShadow} aria-hidden="true" />
              {inspectAt(row.x, row.y, row.name)}
              {/* eslint-disable-next-line @next/next/no-img-element -- the cut-out through the pictures' own door */}
              <img src={row.cutout} alt="" draggable={false} />
              {row.size >= 28 && <span className={s.cutoutPlate}>{plateName(row.name, state.language === "ru" ? "ru" : "en")}</span>}
            </span>
          ) : (
            <span key={`disc-${row.ref}`} className={s.disc} data-disc={row.ref} data-lamp={row.lit || undefined} data-side={row.side} data-hero={row.hero ? "1" : "0"} data-walking={row.walking ? "1" : "0"} title={row.name}
              style={{ left: row.left, top: row.top, width: row.size, height: row.size, fontSize: Math.max(13, Math.round(row.size * 0.5)),
                borderColor: row.hero ? "#d9b45a" : row.side === "party" || row.side === "foe" ? (state.sideColors ?? DEFAULT_SIDE_COLORS)[row.side] : DISC_COLOUR.other,
                background: row.portrait ? `center / cover no-repeat url(${JSON.stringify(row.portrait)})` : DISC_COLOUR[row.side] }}>
              {inspectAt(row.x, row.y, row.name)}
              {!row.portrait && row.initials}
            </span>
          ))}
          {labels.map((row) => {
            const cell = onMapCell && features.find((feature) => feature.key === row.key)?.cells[0];
            return <span key={row.key} className={s.label} data-label={row.key} data-full={fullOf.get(row.key) ?? row.text} title={fullOf.get(row.key) ?? row.text}
            style={{ left: row.left, top: row.top, width: row.width, height: row.height, fontSize: onMapCell ? 13 : row.fontPx, lineHeight: `${row.height - 2}px` }}>
              {row.text}{cell && hotspotAt({ x: cell[0], y: cell[1] }) && inspectAt(cell[0], cell[1], fullOf.get(row.key) ?? row.text)}
            </span>;
          })}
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
