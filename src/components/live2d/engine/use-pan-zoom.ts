"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { clampView, MAX_ZOOM, VIEW_ONE, zoomStepIn, zoomStepOut, type View } from "@/lib/live2d-gl/view";

// ENGINE_2D_1 Part 5: pinch-zoom and pan on our renderer's canvases. Two fingers
// pinch about their midpoint; one finger or the mouse drags once zoomed in; the wheel
// zooms about the pointer; the − / + / ⟲ buttons do the same for anyone. A drag or a
// pinch is never a click: `consumeDrag()` tells the click handler to ignore it.

type Point = { x: number; y: number };
export type PanZoom = {
  view: View;
  setZoom: (zoom: number, about?: Point) => void;
  /** «fit»: zoom 1 — the whole place (with the Town map's bands). */
  reset: () => void;
  /** The «+» and «−» presses (MERGE_ROUND_1 item 6: through the view's stop, when it has one). */
  stepIn: () => void;
  stepOut: () => void;
  /** The deepest zoom. */
  max: number;
  /** True once after a gesture that moved the view (the click that ends it is not a pick). */
  consumeDrag: () => boolean;
  handlers: {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: React.PointerEvent<HTMLElement>) => void;
  };
};

/** `place`: the place's size in CSS pixels at zoom 1 (to keep a zoomed place covering the canvas). MERGE_ROUND_1 item 6:
 * `start` — the zoom a view opens at and returns to on a new `resetKey` (the Town map's filled view; 1 elsewhere), and
 * the stop the «+» / «−» steps pass through; `max` — the deepest zoom. */
export function usePanZoom(element: RefObject<HTMLElement | null>, place: { w: number; h: number } | null, resetKey: unknown,
  { start = 1, max = MAX_ZOOM }: { start?: number; max?: number } = {}): PanZoom {
  const [view, setView] = useState<View>(VIEW_ONE);
  // the view the reader has not moved yet follows `start` (it is known once the pane is measured)
  const touched = useRef(false);
  const startRef = useRef(start);
  const maxRef = useRef(max);
  useEffect(() => { maxRef.current = max; }, [max]);
  const viewRef = useRef(view);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{ start: Map<number, Point>; view: View; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const placeRef = useRef(place);
  useEffect(() => { placeRef.current = place; }, [place]);
  useEffect(() => { viewRef.current = view; }, [view]);

  const apply = (next: View, byReader = true) => {
    const box = element.current;
    const fit = placeRef.current;
    const clamped = box && fit ? clampView(next, box.clientWidth, box.clientHeight, fit.w * next.zoom, fit.h * next.zoom, maxRef.current) : { ...next, zoom: Math.max(1, Math.min(maxRef.current, next.zoom)) };
    if (byReader) touched.current = true;
    viewRef.current = clamped;
    setView(clamped);
  };
  /** Zoom to `zoom` keeping the place's point under `about` (CSS pixels from the canvas's top-left) where it is, or moving it to `to`. */
  const zoomAbout = (from: View, zoom: number, about: Point, to: Point = about): View => {
    const box = element.current;
    if (!box) return from;
    const z = Math.max(1, Math.min(maxRef.current, zoom));
    const cx = box.clientWidth / 2, cy = box.clientHeight / 2;
    return { zoom: z, panX: to.x - cx - (about.x - cx - from.panX) * (z / from.zoom), panY: to.y - cy - (about.y - cy - from.panY) * (z / from.zoom) };
  };
  const wheelRef = useRef<(event: WheelEvent) => void>(() => {});
  useEffect(() => {
    wheelRef.current = (event: WheelEvent) => {
      const box = element.current;
      if (!box) return;
      event.preventDefault();
      const bounds = box.getBoundingClientRect();
      const at = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      apply(zoomAbout(viewRef.current, viewRef.current.zoom * Math.exp(-event.deltaY * 0.0015), at));
    };
  });

  useEffect(() => { queueMicrotask(() => { touched.current = false; const next = { ...VIEW_ONE, zoom: startRef.current }; viewRef.current = next; setView(next); }); }, [resetKey]);
  useEffect(() => {
    startRef.current = start;
    if (!touched.current) queueMicrotask(() => { if (!touched.current) apply({ ...VIEW_ONE, zoom: start }, false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `apply` reads refs only; the start view follows `start`
  }, [start]);
  useEffect(() => {
    const box = element.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => wheelRef.current(event);
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [element]);

  const local = (event: React.PointerEvent<HTMLElement>): Point => {
    const bounds = element.current!.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };
  const begin = () => { gesture.current = { start: new Map(pointers.current), view: viewRef.current, moved: false }; };
  const handlers: PanZoom["handlers"] = {
    onPointerDown: (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      pointers.current.set(event.pointerId, local(event));
      if (pointers.current.size === 1) dragged.current = false;
      begin();
    },
    onPointerMove: (event) => {
      if (!pointers.current.has(event.pointerId)) return;
      pointers.current.set(event.pointerId, local(event));
      const g = gesture.current;
      if (!g) return;
      const ids = [...pointers.current.keys()];
      if (ids.length >= 2 && g.start.has(ids[0]) && g.start.has(ids[1])) {
        const [a0, b0] = [g.start.get(ids[0])!, g.start.get(ids[1])!], [a, b] = [pointers.current.get(ids[0])!, pointers.current.get(ids[1])!];
        const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y) || 1, d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 }, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        g.moved = true; dragged.current = true;
        apply(zoomAbout(g.view, g.view.zoom * (d / d0), mid0, mid));
        return;
      }
      const start = g.start.get(event.pointerId), now = pointers.current.get(event.pointerId)!;
      if (!start) return;
      const dx = now.x - start.x, dy = now.y - start.y;
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      if (g.view.zoom <= 1.001) return; // nothing to pan at zoom 1: the page scrolls instead
      g.moved = true; dragged.current = true;
      element.current?.setPointerCapture?.(event.pointerId);
      apply({ ...g.view, panX: g.view.panX + dx, panY: g.view.panY + dy });
    },
    onPointerUp: (event) => { pointers.current.delete(event.pointerId); if (pointers.current.size) begin(); else gesture.current = null; },
    onPointerCancel: (event) => { pointers.current.delete(event.pointerId); if (pointers.current.size) begin(); else gesture.current = null; },
  };
  return {
    view,
    setZoom: (zoom, about) => { const box = element.current; apply(zoomAbout(viewRef.current, zoom, about ?? { x: (box?.clientWidth ?? 0) / 2, y: (box?.clientHeight ?? 0) / 2 })); },
    reset: () => apply(VIEW_ONE),
    stepIn: () => { const box = element.current; apply(zoomAbout(viewRef.current, zoomStepIn(viewRef.current.zoom, startRef.current, maxRef.current), { x: (box?.clientWidth ?? 0) / 2, y: (box?.clientHeight ?? 0) / 2 })); },
    stepOut: () => { const box = element.current; apply(zoomAbout(viewRef.current, zoomStepOut(viewRef.current.zoom, startRef.current), { x: (box?.clientWidth ?? 0) / 2, y: (box?.clientHeight ?? 0) / 2 })); },
    max,
    consumeDrag: () => { const was = dragged.current; dragged.current = false; return was; },
    handlers,
  };
}
