"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EngineRegionState } from "@/lib/live2d/engine/region-state";
import { createRegionRenderer, MAP_ART, partyPoint, regionPicks, regionRect, type RegionRenderer } from "@/lib/live2d-gl/region-renderer";
import { coverZoom, MAX_ZOOM, pickAt } from "@/lib/live2d-gl/view";
import { placeLabels, zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { linkFallbackNote } from "@/lib/live2d-gl/link-guard";
import { REGION_GRID, regionCellAt, regionRulers } from "@/lib/live2d/engine/region-grid";
import { usePanZoom } from "./use-pan-zoom";
import { ZoomControls } from "./zoom-controls";
import s from "./gl-battle-map.module.css";

// ENGINE_2D_1 Part 3: the region map — or a settlement's map at town scale — on our
// own WebGL2 renderer. The canvas draws marks, routes, the party and the invented land;
// names are text over it. A click on a mark hands back its place intent; a settlement's
// mark, once clicked, also offers its own map (the page opens it; nothing is recorded).
// MERGE_PLAY_2 a6: what the player sees is the (b) render (roofs, streets, the square, the land); when the state carries the
// map's painting, it fades in over the (b) render once loaded (1 s; reduced motion: cut). The colour-coded sketch is never
// shown here — only the offscreen sketch export draws it, for the painter.
// VIEWS_1 Part 5: the battle grid's rulers along the top and left edges here too — the map's 20 × 12 squares, numbered,
// following the pan and zoom; the hover says the square, «(x, y)» (region-grid.ts: a reading aid, not on record).

/** VIEWS_1 Part 3: the hero on the town or region map — a disc at the party's point (a portrait, or the initial). */
export type RegionHeroDisc = { name: string; initials: string; portrait: string | null };
/** MAPS_2 Part 2 items 6–7: the discs on the current stop are 32 px, side by side (the hero in the middle); the hero's
 * ring is gold, a companion's the party's colour. */
export const REGION_DISC_PX = 32;
const PARTY_RING = "#3a9b93", HERO_RING = "#d9b45a";

export default function GlRegion({ state, onReady, onDrawn, onIntent, onOpen, fill = false, hero = null, companions = null, sideColor = null }: {
  state: EngineRegionState;
  /** VIEWS_1 Part 3 item 8: the map opens covering its pane (no bands); a drag reaches the edges. MERGE_ROUND_1 item 6:
   * «fit» shows the whole map with its bands; the filled view is a zoom step above it. */
  fill?: boolean;
  /** VIEWS_1 Part 3 item 7: the hero's token on the stop the party stands at. */
  hero?: RegionHeroDisc | null;
  /** MAPS_2 Part 2 item 6: the companions present, beside the hero on the stop. */
  companions?: readonly RegionHeroDisc[] | null;
  /** The party's colour from the campaign's palette (the companions' rings), when it gives one. */
  sideColor?: string | null;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
  onOpen: (anchorId: string) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<RegionRenderer | null>(null);
  const callbacks = useRef({ onReady, onDrawn, onIntent });
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [cell, setCell] = useState<{ x: number; y: number } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // HOTFIX: the map's program is slow to link on this device (or failed): the fallback frame, until it draws
  const [unlinked, setUnlinked] = useState(false);
  useEffect(() => { callbacks.current = { onReady, onDrawn, onIntent }; }, [onReady, onDrawn, onIntent]);
  // Part 5: pinch, wheel, drag and the buttons zoom and pan the map; a drag is never a click.
  // VIEWS_1 Part 3 item 8: with `fill`, the map opens covering the pane (the art's aspect kept; the overflow is a drag away).
  // MERGE_ROUND_1 item 6: «fit» (zoom 1) is the whole map, bands and all; the filled view is the zoom a step above it,
  // where the map opens — never the minimum.
  const cover = size && fill ? coverZoom(size.w, size.h, MAP_ART.width / MAP_ART.height) : 1;
  const fit = useMemo(() => { if (!size) return null; const r = regionRect(size.w, size.h, size.dpr); return { w: r.w / size.dpr, h: r.h / size.dpr }; }, [size]);
  const panZoom = usePanZoom(wrap, fit, state.anchorId, { start: cover, max: MAX_ZOOM * cover });
  const rect = useMemo(() => (size ? regionRect(size.w, size.h, size.dpr, panZoom.view) : null), [size, panZoom.view]);
  const picks = useMemo(() => (rect ? regionPicks(state, rect) : []), [rect, state]);
  const byId = useMemo(() => new Map(state.marks.map((row) => [row.locationId, row])), [state]);

  useEffect(() => {
    if (!canvas.current) return;
    let made: RegionRenderer | null = null;
    try { made = createRegionRenderer(canvas.current); } catch (error) { console.error(error); }
    if (!made) { queueMicrotask(() => setFailed("WebGL2 is not available in this browser.")); return; }
    renderer.current = made;
    callbacks.current.onReady(made.info);
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMotion = () => made.setReducedMotion(!!motion?.matches);
    onMotion();
    motion?.addEventListener?.("change", onMotion);
    let frame = 0, last = 0, acked: string | null = null, fallback = false;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 48) return;
      last = now;
      const key = made.frame((now - start) / 1000);
      if (wrap.current && wrap.current.dataset.look !== made.look()) wrap.current.dataset.look = made.look();
      if (key && key !== acked) { acked = key; callbacks.current.onDrawn(key); }
      const status = made.status();
      if ((status === "slow" || status === "failed") !== fallback) { fallback = !fallback; setUnlinked(fallback); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); motion?.removeEventListener?.("change", onMotion); made.destroy(); renderer.current = null; };
  }, []);
  useEffect(() => { renderer.current?.setState(state); queueMicrotask(() => { setPicked(null); setHover(null); }); }, [state]);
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
  const ru = state.language === "ru";
  // Part 5: the names go below, above or beside their marks — never over a mark or the party.
  const party = rect ? partyPoint(state) : null;
  const scale = rect ? rect.w / MAP_ART.width / rect.dpr : 1;
  const partyBox = rect && party ? [{ key: "party", left: (rect.x + party.x * rect.w) / rect.dpr - 3 * scale, top: (rect.y + party.y * rect.h) / rect.dpr - 16 * scale, width: 14 * scale, height: 16 * scale }] : [];
  // VIEWS_1 Part 3: the hero's disc stands on the party's point, a little above the stop's mark; MAPS_2 Part 2: 32 px,
  // the companions present beside it (alternately right and left), and the walker figure is not drawn under them
  const heroPx = REGION_DISC_PX;
  const heroBox = rect && party && hero ? { left: (rect.x + party.x * rect.w) / rect.dpr - heroPx / 2, top: (rect.y + party.y * rect.h) / rect.dpr - heroPx - 6 * scale, size: heroPx } : null;
  if (heroBox) partyBox.push({ key: "hero", left: heroBox.left, top: heroBox.top, width: heroPx, height: heroPx });
  const companionBoxes = heroBox ? (companions ?? []).slice(0, 6).map((row, i) => {
    const step = Math.floor(i / 2) + 1, side = i % 2 === 0 ? 1 : -1;
    return { row, left: heroBox.left + side * step * (heroPx + 2), top: heroBox.top };
  }) : [];
  for (const [i, box] of companionBoxes.entries()) partyBox.push({ key: `companion-${i}`, left: box.left, top: box.top, width: heroPx, height: heroPx });
  const discsShown = !!heroBox;
  useEffect(() => { renderer.current?.setFigure(!discsShown); }, [discsShown]);
  const labels = size ? placeLabels(picks.map((row) => {
    const mark = byId.get(row.key)!;
    return { key: row.key, text: `${mark.way ? "→ " : ""}${mark.name}${mark.knowledge === "rumoured" ? " ?" : ""}`, x: row.left + row.width / 2, y: row.top + row.height / 2, r: row.height / 2 };
  }), [...picks, ...partyBox, zoomButtonsBox({ width: size.w, height: size.h }),
    // VIEWS_1 Part 5: the rulers' bands along the top and left edges
    { key: "ruler-top", left: 0, top: 0, width: size.w, height: 18 }, { key: "ruler-left", left: 0, top: 0, width: 18, height: size.h }], { width: size.w, height: size.h }) : [];
  const chosen = picked ? byId.get(picked) : undefined;
  const chosenBox = picked ? picks.find((row) => row.key === picked) : undefined;
  const tip = hover ? byId.get(hover) : undefined;
  const known = { visited: ru ? "посещено" : "visited", known: ru ? "известно" : "known", rumoured: ru ? "слух" : "rumoured",
    // TOWN_SEED_1: a place of the town seed — heard of, or named in the story since
    heard_of: ru ? "слышал" : "heard of", named: ru ? "названо" : "named" };
  const rulers = rect && size ? regionRulers(rect, size) : null;
  const tipBox = tip ? picks.find((row) => row.key === tip.locationId) : undefined;
  const tipCell = rect && tipBox ? regionCellAt(rect, tipBox.left + tipBox.width / 2, tipBox.top + tipBox.height / 2) : null;

  return (
    <div ref={wrap} className={s.wrap} data-fill={fill ? "1" : "0"} data-rulers={rulers ? `${REGION_GRID.cols}x${REGION_GRID.rows}` : ""} data-cover={cover.toFixed(3)} data-party-at={state.party.at ?? ""} data-hero-disc={heroBox ? JSON.stringify([Math.round(heroBox.left + heroPx / 2), Math.round(heroBox.top + heroPx / 2)]) : ""} data-walker={discsShown ? "0" : "1"} data-disc-px={heroPx} data-tokens={JSON.stringify(partyBox.map((row) => [Math.round(row.left), Math.round(row.top), Math.round(row.width), Math.round(row.height)]))} data-picks={JSON.stringify(picks.map((row) => [Math.round(row.left + row.width / 2), Math.round(row.top + row.height / 2), byId.get(row.key)?.intent ?? ""]))}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.title} data-zoomed={panZoom.view.zoom > 1.001}
        onPointerDown={panZoom.handlers.onPointerDown} onPointerUp={panZoom.handlers.onPointerUp} onPointerCancel={panZoom.handlers.onPointerCancel}
        onPointerMove={(event) => {
          panZoom.handlers.onPointerMove(event); const key = at(event); if (key !== hover) setHover(key); event.currentTarget.style.cursor = key ? "pointer" : "default";
          const bounds = event.currentTarget.getBoundingClientRect();
          const next = rect ? regionCellAt(rect, event.clientX - bounds.left, event.clientY - bounds.top) : null;
          if (next?.x !== cell?.x || next?.y !== cell?.y) setCell(next);
        }}
        onPointerLeave={() => { setHover(null); setCell(null); }}
        onClick={(event) => {
          if (panZoom.consumeDrag()) return;
          const key = at(event);
          const mark = key ? byId.get(key) : undefined;
          if (!mark) { setPicked(null); return; }
          setPicked(mark.locationId);
          callbacks.current.onIntent({ key: state.key, text: mark.intent });
        }} />
      {rect && (
        <div className={s.overlay} aria-hidden="true">
          {labels.map((row) => <span key={row.key} className={s.label} data-label={row.key} style={{ left: row.left, top: row.top, fontSize: row.fontPx, lineHeight: `${row.height}px`, opacity: byId.get(row.key)?.knowledge === "rumoured" ? 0.75 : 1 }}>{row.text}</span>)}
          {heroBox && hero && (
            <span className={s.disc} data-testid="region-hero" data-portrait={hero.portrait ? "1" : "0"} title={hero.name} style={{ left: heroBox.left, top: heroBox.top, width: heroPx, height: heroPx, fontSize: 15, borderColor: HERO_RING,
              background: hero.portrait ? `center / cover no-repeat url(${JSON.stringify(hero.portrait)})` : PARTY_RING }}>{!hero.portrait && hero.initials}</span>
          )}
          {companionBoxes.map(({ row, left, top }, i) => (
            <span key={`companion-${i}`} className={s.disc} data-testid="region-companion" data-portrait={row.portrait ? "1" : "0"} title={row.name} style={{ left, top, width: heroPx, height: heroPx, fontSize: 15, borderColor: sideColor ?? PARTY_RING,
              background: row.portrait ? `center / cover no-repeat url(${JSON.stringify(row.portrait)})` : PARTY_RING }}>{!row.portrait && row.initials}</span>
          ))}
          {rulers && <RegionRulerStrips rulers={rulers} />}
          {tip && tipBox && !chosen && (
            // MERGE_PLAY_2B: the mark's name on hover; VIEWS_1 Part 5: with its square, as the rulers number it
            <span className={s.tip} data-testid="map-hover" data-mark={tip.locationId} data-cell={tipCell ? `${tipCell.x},${tipCell.y}` : ""} data-knowledge={tip.seeded ?? tip.knowledge} style={{ left: Math.min(Math.max(90, tipBox.left + tipBox.width / 2), (size?.w ?? 0) - 90), top: tipBox.top + tipBox.height + 20 }}>
              <b>{tip.name}</b>{tipCell ? ` · (${tipCell.x}, ${tipCell.y})` : ""} · {known[tip.seeded ?? tip.knowledge]}{tip.approximate ? (ru ? " · положение примерное" : " · position approximate") : ""}
            </span>
          )}
          {cell && !tip && <span className={s.cellReadout} data-testid="map-cell" data-cell={`${cell.x},${cell.y}`}>({cell.x}, {cell.y})</span>}
        </div>
      )}
      {chosen?.opens && chosenBox && (
        <button type="button" className={s.open} data-open={chosen.locationId} style={{ left: chosenBox.left + chosenBox.width / 2, top: chosenBox.top - 6 }} onClick={() => onOpen(chosen.locationId)}>
          {ru ? "Карта поселения" : "Settlement map"} ⌂
        </button>
      )}
      <ZoomControls panZoom={panZoom} ru={ru} />
      {failed && <div className={s.failed}>{failed}</div>}
      {!failed && unlinked && <div className={s.failed} data-fallback="link">{linkFallbackNote(ru)}</div>}
    </div>
  );
}

/** The rulers' strips over the map's top and left edges (the numbers on a dark band, never under a mark's name: the
 * labels avoid the edges' boxes as they avoid the zoom buttons). */
function RegionRulerStrips({ rulers }: { rulers: ReturnType<typeof regionRulers> }) {
  const band = 18;
  const fontSize = Math.max(7, Math.min(10, Math.round(rulers.cell * 0.5)));
  return (
    <>
      <div className={`${s.rulerTop} ${s.rulerBand}`} style={{ left: 0, height: band, fontSize }} data-testid="region-ruler-top" data-ruler-cells={rulers.xs.length}>
        {rulers.xs.map((row) => <span key={row.x} style={{ left: row.at }}>{row.x}</span>)}
      </div>
      <div className={`${s.rulerLeft} ${s.rulerBand}`} style={{ top: band, width: band, fontSize }} data-testid="region-ruler-left" data-ruler-cells={rulers.ys.length}>
        {rulers.ys.map((row) => <span key={row.y} style={{ top: row.at - band }}>{row.y}</span>)}
      </div>
    </>
  );
}
