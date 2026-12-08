"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EngineRegionState } from "@/lib/live2d/engine/region-state";
import { createRegionRenderer, MAP_ART, partyPoint, regionPicks, regionRect, type RegionRenderer } from "@/lib/live2d-gl/region-renderer";
import { pickAt } from "@/lib/live2d-gl/view";
import { placeLabels, zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { linkFallbackNote } from "@/lib/live2d-gl/link-guard";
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

export default function GlRegion({ state, onReady, onDrawn, onIntent, onOpen }: {
  state: EngineRegionState;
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
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // HOTFIX: the map's program is slow to link on this device (or failed): the fallback frame, until it draws
  const [unlinked, setUnlinked] = useState(false);
  useEffect(() => { callbacks.current = { onReady, onDrawn, onIntent }; }, [onReady, onDrawn, onIntent]);
  // Part 5: pinch, wheel, drag and the buttons zoom and pan the map; a drag is never a click.
  const fit = useMemo(() => { if (!size) return null; const r = regionRect(size.w, size.h, size.dpr); return { w: r.w / size.dpr, h: r.h / size.dpr }; }, [size]);
  const panZoom = usePanZoom(wrap, fit, state.anchorId);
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
  const labels = size ? placeLabels(picks.map((row) => {
    const mark = byId.get(row.key)!;
    return { key: row.key, text: `${mark.way ? "→ " : ""}${mark.name}${mark.knowledge === "rumoured" ? " ?" : ""}`, x: row.left + row.width / 2, y: row.top + row.height / 2, r: row.height / 2 };
  }), [...picks, ...partyBox, zoomButtonsBox({ width: size.w, height: size.h })], { width: size.w, height: size.h }) : [];
  const chosen = picked ? byId.get(picked) : undefined;
  const chosenBox = picked ? picks.find((row) => row.key === picked) : undefined;
  const tip = hover ? byId.get(hover) : undefined;
  const known = { visited: ru ? "посещено" : "visited", known: ru ? "известно" : "known", rumoured: ru ? "слух" : "rumoured" };

  return (
    <div ref={wrap} className={s.wrap} data-tokens={JSON.stringify(partyBox.map((row) => [Math.round(row.left), Math.round(row.top), Math.round(row.width), Math.round(row.height)]))} data-picks={JSON.stringify(picks.map((row) => [Math.round(row.left + row.width / 2), Math.round(row.top + row.height / 2), byId.get(row.key)?.intent ?? ""]))}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.title} data-zoomed={panZoom.view.zoom > 1.001}
        onPointerDown={panZoom.handlers.onPointerDown} onPointerUp={panZoom.handlers.onPointerUp} onPointerCancel={panZoom.handlers.onPointerCancel}
        onPointerMove={(event) => { panZoom.handlers.onPointerMove(event); const key = at(event); if (key !== hover) setHover(key); event.currentTarget.style.cursor = key ? "pointer" : "default"; }}
        onPointerLeave={() => setHover(null)}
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
          {tip && !chosen && (() => { const box = picks.find((row) => row.key === tip.locationId)!; return (
            // MERGE_PLAY_2B: the region's and the town's hover is the mark's name only (no cell address off the battle grid)
            <span className={s.tip} data-testid="map-hover" data-mark={tip.locationId} style={{ left: Math.min(Math.max(90, box.left + box.width / 2), (size?.w ?? 0) - 90), top: box.top + box.height + 20 }}>
              <b>{tip.name}</b> · {known[tip.knowledge]}{tip.approximate ? (ru ? " · положение примерное" : " · position approximate") : ""}
            </span>
          ); })()}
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
