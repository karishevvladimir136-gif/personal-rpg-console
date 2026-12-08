"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { createSceneRenderer, pickAt, sceneModel, scenePicks, sceneRect, type SceneRenderer, type SceneVariant } from "@/lib/live2d-gl/scene-renderer";
import { VIEW_ONE, type RectLayout } from "@/lib/live2d-gl/view";
import { placeLabels, zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { linkFallbackNote } from "@/lib/live2d-gl/link-guard";
import { tipPlace } from "@/lib/live2d-gl/tip-place";
import { usePanZoom } from "./use-pan-zoom";
import { ZoomControls } from "./zoom-controls";
import s from "./gl-battle-map.module.css";

// ENGINE_2D_1 Part 2: a place on our own WebGL2 renderer — the painting with our
// light layer (a), or the place composed from the records (b). The canvas draws;
// the names, the hover note and the people's marks are text over it. A click on a
// hotspot hands back that hotspot's words from the state; nothing else is clickable.
// MERGE_PLAY_2 a5 — quiet hotspots: at rest a hotspot is a small warm dot (4 px, the campaign accent, 60 %), or nothing
// while the text box has focus (`quietFocus`); its ring and its name come on hover, on a touch held still, and on keyboard
// focus (each hotspot is a button reachable by Tab; Enter picks it); a key in `pulse` pulses once when the list changes;
// `showAllHotspots` shows every ring and name, as before.

/** A finger held this long on a hotspot, without moving, shows its ring and name (and the click that ends it is no pick). */
const HOLD_MS = 450;
/** The default dot colour: the bronze of the interface (a campaign accent replaces it). */
const DEFAULT_ACCENT = "#c8a25a";

/** (a) The ring the shader draws round a hotspot (radius 0.036 of the place's height), not its larger hit area. */
const visibleRing = (pick: { key: string; left: number; top: number; width: number; height: number }, rect: RectLayout) => {
  const r = (0.036 * rect.h) / rect.dpr + 3, cx = pick.left + pick.width / 2, cy = pick.top + pick.height / 2;
  return { key: pick.key, left: cx - r, top: cy - r, width: 2 * r, height: 2 * r };
};

export default function GlScene({ state, variant, onReady, onDrawn, onIntent, onHover, showAllHotspots = false, pulse, quietFocus = false, accent = DEFAULT_ACCENT }: {
  state: EngineSceneState;
  variant: SceneVariant;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
  /** ENGINE_2D_2 Part 5: the hotspot under the pointer (a spot sound plays for it). */
  onHover?: (key: string | null) => void;
  /** MERGE_PLAY_2 a5: every hotspot's ring and name at rest (Settings → World style «Show all hotspots»). */
  showAllHotspots?: boolean;
  /** MERGE_PLAY_2 a5: hotspot keys to pulse once — each time the list changes (the things the DM named this turn). */
  pulse?: readonly string[];
  /** MERGE_PLAY_2 a5: true while the text box has focus — no dots at all (hover still rings). */
  quietFocus?: boolean;
  /** MERGE_PLAY_2 a5: the campaign accent (CSS hex) the dots are drawn in. */
  accent?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<SceneRenderer | null>(null);
  const callbacks = useRef({ onReady, onDrawn, onIntent });
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  // MERGE_PLAY_2 a5: the hotspot focused by the keyboard, and the one a finger holds
  const [focus, setFocus] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const hold = useRef<{ timer: number; key: string; x: number; y: number; fired: boolean } | null>(null);
  const pulseKey = (pulse ?? []).join("\u0001");
  const [pulsing, setPulsing] = useState<{ keys: string[]; nonce: number }>({ keys: [], nonce: 0 });
  useEffect(() => { if (pulseKey) queueMicrotask(() => setPulsing((was) => ({ keys: pulseKey.split("\u0001"), nonce: was.nonce + 1 }))); }, [pulseKey]);
  const [failed, setFailed] = useState<string | null>(null);
  // HOTFIX: the scene's program is slow to link on this device (or failed): the fallback frame, until it draws
  const [unlinked, setUnlinked] = useState(false);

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
    let frame = 0, last = 0, acked: string | null = null, fallback = false;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 48) return; // ~20 frames a second: flames, rain and flicker need no more
      last = now;
      const key = made.frame((now - start) / 1000);
      if (key && key !== acked) { acked = key; callbacks.current.onDrawn(key); }
      const status = made.status();
      if ((status === "slow" || status === "failed") !== fallback) { fallback = !fallback; setUnlinked(fallback); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.destroy(); renderer.current = null; };
  }, []);

  useEffect(() => { renderer.current?.setScene(state, variant); queueMicrotask(() => { setPicked(null); setHover(null); setFocus(null); setHeld(null); }); }, [state, variant]);
  useEffect(() => { if (rect) renderer.current?.setRect(rect); }, [rect]);
  // the active hotspot — under the pointer, else focused by the keyboard, else held by a finger — is ringed and named
  const active = hover ?? focus ?? held;
  useEffect(() => { renderer.current?.setPointer(active, picked); }, [active, picked]);
  useEffect(() => { renderer.current?.setShowAll(showAllHotspots); }, [showAllHotspots]);
  useEffect(() => () => { if (hold.current) window.clearTimeout(hold.current.timer); }, []);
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
  // MERGE_PLAY_2 a5: the names at rest only with «show all hotspots»; otherwise the active one's name is its tip.
  const tokens = picks.filter((row) => byKey.get(row.key)?.kind === "person").map((row) => ({ key: row.key, left: row.left, top: row.top - 18, width: row.width, height: row.height + 18 }));
  const labels = size && showAllHotspots ? placeLabels(picks.filter((row) => { const h = byKey.get(row.key); return h && h.kind !== "person"; }).map((row) => ({
    key: row.key, text: byKey.get(row.key)!.label, x: row.left + row.width / 2, y: row.top + row.height / 2, r: Math.min(row.width, row.height) / 2,
  })), [...tokens, ...picks.map((row) => (model.composed || !rect ? row : visibleRing(row, rect))), zoomButtonsBox({ width: size.w, height: size.h })], { width: size.w, height: size.h }) : [];
  const tip = active ? byKey.get(active) : undefined;
  const tipBox = active ? picks.find((row) => row.key === active) : undefined;
  // VIEWS_1 Part 2 item 6 (bug 9): the card flips to the left of the point when it would run past the right edge
  const tipAt = tip && tipBox && size ? tipPlace({ cx: tipBox.left + tipBox.width / 2, cy: tipBox.top + tipBox.height / 2, r: tipBox.height / 2, width: size.w, height: size.h,
    text: `${tip.label}${tip.note ? ` — ${tip.note}` : ""}` }) : null;
  const centre = (row: { left: number; top: number; width: number; height: number }) => ({ x: row.left + row.width / 2, y: row.top + row.height / 2 });
  const startHold = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
    const key = event.pointerType === "touch" ? at(event) : null;
    if (!key) return;
    const timer = window.setTimeout(() => { if (hold.current?.key === key) { hold.current.fired = true; setHeld(key); } }, HOLD_MS);
    hold.current = { timer, key, x: event.clientX, y: event.clientY, fired: false };
  };
  const moveHold = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (hold.current && !hold.current.fired && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > 8) { window.clearTimeout(hold.current.timer); hold.current = null; }
  };
  // a held hotspot keeps its ring and name a moment after the finger lifts
  const endHold = () => {
    if (!hold.current) return;
    window.clearTimeout(hold.current.timer);
    if (!hold.current.fired) { hold.current = null; return; }
    const key = hold.current.key;
    hold.current.timer = window.setTimeout(() => setHeld((was) => (was === key ? null : was)), 2500);
  };
  const pick = (key: string) => {
    const hotspot = byKey.get(key);
    if (!hotspot) return;
    setPicked(hotspot.key);
    callbacks.current.onIntent({ key: state.key, text: hotspot.intent });
  };
  const figures = model.composed?.figures ?? [];
  const cssOfCell = (x: number, y: number) => (rect && model.composed ? { left: (rect.x + (x / model.composed.cols) * rect.w) / rect.dpr, top: (rect.y + (y / model.composed.rows) * rect.h) / rect.dpr, cell: rect.w / model.composed.cols / rect.dpr } : null);

  return (
    <div ref={wrap} className={s.wrap} data-tokens={JSON.stringify(tokens.map((row) => [Math.round(row.left), Math.round(row.top), Math.round(row.width), Math.round(row.height)]))} data-picks={JSON.stringify(picks.map((row) => { const h = byKey.get(row.key); return [Math.round(row.left + row.width / 2), Math.round(row.top + row.height / 2), h?.intent ?? ""]; }))}>
      <canvas ref={canvas} className={s.canvas} aria-label={state.title} data-zoomed={zoom > 1.001}
        onPointerDown={(event) => { panZoom.handlers.onPointerDown(event); startHold(event); }}
        onPointerUp={(event) => { panZoom.handlers.onPointerUp(event); endHold(); }}
        onPointerCancel={(event) => { panZoom.handlers.onPointerCancel(event); endHold(); }}
        onPointerMove={(event) => { panZoom.handlers.onPointerMove(event); moveHold(event); if (event.pointerType === "touch") return; const key = at(event); if (key !== hover) setHover(key); event.currentTarget.style.cursor = key ? "pointer" : "default"; }}
        onPointerLeave={() => setHover(null)}
        onClick={(event) => {
          if (panZoom.consumeDrag()) return;
          // a touch held on a hotspot showed its ring and name: the release that ends it is not a pick
          if (hold.current?.fired) { hold.current = null; return; }
          if (held) setHeld(null);
          const key = at(event);
          if (key) pick(key);
        }} />
      {rect && (
        // MERGE_PLAY_2 a5: the quiet dots, and the one-time pulse of the things the DM named (CSS; reduced motion: a fade)
        <div className={s.overlay} aria-hidden="true" data-hotspots={showAllHotspots ? "all" : quietFocus ? "none" : "dots"}>
          {!showAllHotspots && !quietFocus && picks.filter((row) => row.key !== active && row.key !== picked).map((row) => {
            const c = centre(row);
            return <span key={row.key} className={s.dot} data-dot={row.key} style={{ left: c.x, top: c.y, background: accent }} />;
          })}
          {pulsing.keys.map((key) => {
            const row = picks.find((item) => item.key === key);
            if (!row) return null;
            const c = centre(row);
            return <span key={`${pulsing.nonce}-${key}`} className={s.pulse} data-pulse={key} style={{ left: c.x, top: c.y, borderColor: accent }} />;
          })}
        </div>
      )}
      {rect && (
        <div className={s.overlay} aria-hidden="true">
          {labels.map((row) => <span key={row.key} className={s.label} data-label={row.key} style={{ left: row.left, top: row.top, fontSize: row.fontPx, lineHeight: `${row.height}px` }}>{row.text}</span>)}
          {showAllHotspots && figures.map((row) => {
            const c = cssOfCell(row.x + 0.5, row.y);
            return c ? <span key={row.key} className={s.mark} style={{ left: c.left, top: c.top - 2, fontSize: 13 }} title={row.name}>{row.initials}</span> : null;
          })}
          {!model.composed && showAllHotspots && state.hotspots.filter((row) => row.kind === "person").map((row) => {
            const box = picks.find((pick) => pick.key === row.key);
            return box ? <span key={row.key} className={s.mark} style={{ left: box.left + box.width / 2, top: box.top + box.height / 2 - 7, fontSize: 13 }}>{row.label.split(/\s+/).map((word) => word[0] ?? "").join("").slice(0, 2).toUpperCase()}</span> : null;
          })}
          {tip && tipBox && tipAt && (
            <span className={s.tip} data-tip-side={tipAt.side} style={{ left: tipAt.left, right: tipAt.right, top: tipAt.top, transform: tipAt.transform }}>
              <b>{tip.label}</b>{tip.note ? ` — ${tip.note}` : ""}{tip.approximate ? " · ≈" : ""}
            </span>
          )}
        </div>
      )}
      {rect && (
        // MERGE_PLAY_2 a5: every hotspot is a button for the keyboard (Tab to it: its ring and name show; Enter picks it).
        // The pointer passes through to the canvas.
        <div className={s.keys}>
          {picks.map((row) => {
            const hotspot = byKey.get(row.key);
            if (!hotspot) return null;
            return <button key={row.key} type="button" className={s.key} data-hotspot={row.key} style={{ left: row.left, top: row.top, width: row.width, height: row.height }}
              aria-label={hotspot.note ? `${hotspot.label} — ${hotspot.note}` : hotspot.label}
              onFocus={() => setFocus(row.key)} onBlur={() => setFocus((was) => (was === row.key ? null : was))} onClick={() => pick(row.key)} />;
          })}
        </div>
      )}
      <ZoomControls panZoom={panZoom} ru={state.language === "ru"} />
      {failed && <div className={s.failed}>{failed}</div>}
      {!failed && unlinked && <div className={s.failed} data-fallback="link">{linkFallbackNote(state.language === "ru")}</div>}
    </div>
  );
}
