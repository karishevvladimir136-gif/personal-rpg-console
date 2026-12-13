"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FIGURE_SHARE_OF_PICTURE } from "@/lib/pictures/figure-size";
import { plateName } from "@/lib/map/plates";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { PlaceToken } from "@/lib/live2d-gl/place-top-down";
import { pickAt, placeToCss, rectView, VIEW_ONE } from "@/lib/live2d-gl/view";
import { placeLabels, zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { tipPlace } from "@/lib/live2d-gl/tip-place";
import { usePanZoom } from "./use-pan-zoom";
import { ZoomControls } from "./zoom-controls";
import s from "./gl-battle-map.module.css";

// VIEWS_1 Part 2: the Scene tab once the place is painted — the painting, still. No GL at all: an <img>, and over it in the
// DOM the hotspots as GlScene shows them (a quiet dot at rest; the ring, the name and the card on hover, focus or a held
// finger; every ring with «show all hotspots»; the one-time pulse of the things the DM named), and a token for each person
// present, standing at their composition cell's point on the painting (the same cell the Map tab puts them on). The
// scene is the state of the place, not the event: nothing here moves.

const HOLD_MS = 450;
const DEFAULT_ACCENT = "#c8a25a";
const RING_SHARE = 0.036; // the ring's radius, a share of the painting's height (GlScene's)
const TOKEN_COLOUR = { party: "#3a9b93", other: "#a08a5e" } as const;

export default function PaintedScene({ state, tokens, onReady, onDrawn, onIntent, showAllHotspots = false, pulse, quietFocus = false, accent = DEFAULT_ACCENT }: {
  state: EngineSceneState & { picture: NonNullable<EngineSceneState["picture"]> };
  tokens: readonly PlaceToken[];
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
  showAllHotspots?: boolean;
  pulse?: readonly string[];
  quietFocus?: boolean;
  accent?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const hold = useRef<{ timer: number; key: string; x: number; y: number; fired: boolean } | null>(null);
  const callbacks = useRef({ onReady, onDrawn, onIntent });
  useEffect(() => { callbacks.current = { onReady, onDrawn, onIntent }; }, [onReady, onDrawn, onIntent]);
  useEffect(() => { callbacks.current.onReady("painting-still"); }, []);
  const pulseKey = (pulse ?? []).join("\u0001");
  const [pulsing, setPulsing] = useState<{ keys: string[]; nonce: number }>({ keys: [], nonce: 0 });
  useEffect(() => { if (pulseKey) queueMicrotask(() => setPulsing((was) => ({ keys: pulseKey.split("\u0001"), nonce: was.nonce + 1 }))); }, [pulseKey]);
  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  // the state on screen is drawn once its painting has loaded (a new state with the same painting is drawn at once)
  const url = state.picture.url;
  useEffect(() => { if (loaded === url) callbacks.current.onDrawn(state.key); }, [loaded, url, state.key]);
  useEffect(() => { queueMicrotask(() => { setPicked(null); setHover(null); setFocus(null); setHeld(null); }); }, [state.key]);
  useEffect(() => () => { if (hold.current) window.clearTimeout(hold.current.timer); }, []);

  const aspect = state.picture.width / state.picture.height;
  const fit = useMemo(() => { if (!size) return null; const r = rectView(size.w, size.h, 1, aspect, VIEW_ONE); return { w: r.w, h: r.h }; }, [size, aspect]);
  const panZoom = usePanZoom(wrap, fit, `${state.title}|still`);
  const rect = useMemo(() => (size ? rectView(size.w, size.h, 1, aspect, panZoom.view) : null), [size, aspect, panZoom.view]);
  const byKey = useMemo(() => new Map(state.hotspots.map((row) => [row.key, row])), [state]);
  const ringR = rect ? RING_SHARE * rect.h + 3 : 0;
  // FIX_FROM_FLAGS_1 Part 2 (flag 1a): the pins at rest as on the rail's thumbnail — rings 10–16 px with the painting's
  // height (1.4 %), hidden until the pointer is over a painting that has more than eight of them
  const pinPx = rect ? Math.round(Math.max(10, Math.min(16, rect.h * 0.014))) : 12;
  const crowded = state.hotspots.filter((row) => row.kind !== "person").length > 8;
  const hitR = rect ? Math.max(22, 0.04 * rect.h) : 22;
  const picks = useMemo(() => (rect ? state.hotspots.map((row) => { const at = placeToCss(rect, row.x, row.y); return { key: row.key, left: at.left - hitR, top: at.top - hitR, width: 2 * hitR, height: 2 * hitR }; }) : []), [rect, state.hotspots, hitR]);
  const centre = (row: { left: number; top: number; width: number; height: number }) => ({ x: row.left + row.width / 2, y: row.top + row.height / 2 });
  const active = hover ?? focus ?? held;
  // the people: a disc standing at their point (its foot on the point), the initial or the portrait; the hero ringed gold
  const tokenPx = rect ? Math.max(26, Math.min(44, Math.round(rect.h * 0.055))) : 30;
  const figurePx = rect ? Math.round(rect.h * FIGURE_SHARE_OF_PICTURE) : 80;
  const people = rect ? tokens.map((row) => { const at = placeToCss(rect, row.point.x, row.point.y); return { ...row, left: at.left - tokenPx / 2, top: at.top - tokenPx - 4, cx: at.left, cy: at.top }; }) : [];
  const obstacles = [...people.map((row) => (row.cutout ? { key: `t-${row.ref}`, left: row.cx - figurePx * 0.25, top: row.cy - figurePx, width: figurePx * 0.5, height: figurePx + 18 }
    : { key: `t-${row.ref}`, left: row.left, top: row.top, width: tokenPx, height: tokenPx + 4 })),
    ...picks.map((row) => { const c = centre(row); return { key: row.key, left: c.x - ringR, top: c.y - ringR, width: 2 * ringR, height: 2 * ringR }; })];
  const labels = size && showAllHotspots ? placeLabels(picks.filter((row) => byKey.get(row.key)?.kind !== "person").map((row) => ({
    key: row.key, text: byKey.get(row.key)!.label, x: row.left + row.width / 2, y: row.top + row.height / 2, r: ringR,
  })), [...obstacles, zoomButtonsBox({ width: size.w, height: size.h })], { width: size.w, height: size.h }) : [];
  const tip = active ? byKey.get(active) : undefined;
  const tipBox = active ? picks.find((row) => row.key === active) : undefined;
  const tipText = tip ? `${tip.label}${tip.note ? ` — ${tip.note}` : ""}` : "";
  const tipAt = tip && tipBox && size ? tipPlace({ cx: centre(tipBox).x, cy: centre(tipBox).y, r: ringR, width: size.w, height: size.h, text: tipText }) : null;

  const at = (event: React.PointerEvent | React.MouseEvent) => {
    const bounds = wrap.current!.getBoundingClientRect();
    return pickAt(picks, event.clientX - bounds.left, event.clientY - bounds.top);
  };
  const pick = (key: string) => {
    const hotspot = byKey.get(key);
    if (!hotspot) return;
    setPicked(hotspot.key);
    callbacks.current.onIntent({ key: state.key, text: hotspot.intent });
  };
  const startHold = (event: React.PointerEvent<HTMLElement>) => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
    const key = event.pointerType === "touch" ? at(event) : null;
    if (!key) return;
    const timer = window.setTimeout(() => { if (hold.current?.key === key) { hold.current.fired = true; setHeld(key); } }, HOLD_MS);
    hold.current = { timer, key, x: event.clientX, y: event.clientY, fired: false };
  };
  const endHold = () => {
    if (!hold.current) return;
    window.clearTimeout(hold.current.timer);
    if (!hold.current.fired) { hold.current = null; return; }
    const key = hold.current.key;
    hold.current.timer = window.setTimeout(() => setHeld((was) => (was === key ? null : was)), 2500);
  };
  const ringed = (key: string) => showAllHotspots || key === active || key === picked;

  return (
    <div ref={wrap} className={s.wrap} data-testid="painted-scene" data-still="1" data-loaded={loaded === url ? "1" : "0"}
      data-picks={JSON.stringify(picks.map((row) => { const h = byKey.get(row.key); return [Math.round(row.left + row.width / 2), Math.round(row.top + row.height / 2), h?.intent ?? ""]; }))}
      data-scene-tokens={JSON.stringify(people.map((row) => [row.ref, Math.round(row.cx), Math.round(row.cy), row.placedBy]))}
      // MAPS_2 Part 4: each hotspot's point on the painting (0..1) and whether it is «approx.» — the pins pass's answer, read
      // by the headless check against a fixture with a known answer
      data-hotspot-points={JSON.stringify(state.hotspots.map((row) => [row.key, row.x, row.y, row.approximate ? 1 : 0]))}
      style={{ overflow: "hidden" }}>
      <div className={s.surface} style={{ touchAction: panZoom.view.zoom > 1.001 ? "none" : "pan-y" }}
      onPointerDown={(event) => { panZoom.handlers.onPointerDown(event); startHold(event); }}
      onPointerUp={(event) => { panZoom.handlers.onPointerUp(event); endHold(); }}
      onPointerCancel={(event) => { panZoom.handlers.onPointerCancel(event); endHold(); }}
      onPointerMove={(event) => {
        panZoom.handlers.onPointerMove(event);
        if (hold.current && !hold.current.fired && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > 8) { window.clearTimeout(hold.current.timer); hold.current = null; }
        if (event.pointerType === "touch") return;
        const key = at(event);
        if (key !== hover) setHover(key);
        event.currentTarget.style.cursor = key ? "pointer" : "default";
      }}
      onPointerLeave={() => setHover(null)}
      onClick={(event) => {
        if (panZoom.consumeDrag()) return;
        if (hold.current?.fired) { hold.current = null; return; }
        if (held) setHeld(null);
        const key = at(event);
        if (key) pick(key);
      }}>
      {rect && (
        // eslint-disable-next-line @next/next/no-img-element -- the place's own painting, same origin, drawn as it is (no optimiser in between)
        <img src={url} alt={state.title} draggable={false} data-testid="scene-painting"
          onLoad={() => setLoaded(url)} onError={() => setFailed(true)}
          style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, maxWidth: "none", userSelect: "none", pointerEvents: "none" }} />
      )}
      </div>
      {rect && (
        <div className={s.overlay} aria-hidden="true" data-hotspots={showAllHotspots ? "all" : quietFocus ? "none" : "dots"}
          data-crowded={crowded ? "1" : "0"} style={{ "--pin": `${pinPx}px` } as CSSProperties}>
          {picks.map((row) => {
            const c = centre(row);
            const approx = byKey.get(row.key)?.approximate ? "1" : "0";
            if (ringed(row.key)) return <span key={row.key} className={s.ring} data-ring={row.key} data-approx={approx} style={{ left: c.x - ringR, top: c.y - ringR, width: 2 * ringR, height: 2 * ringR, borderColor: accent, borderStyle: approx === "1" ? "dashed" : undefined }} />;
            return quietFocus ? null : <span key={row.key} className={s.dot} data-dot={row.key} data-approx={approx} style={{ left: c.x, top: c.y }} />;
          })}
          {pulsing.keys.map((key) => {
            const row = picks.find((item) => item.key === key);
            if (!row) return null;
            const c = centre(row);
            return <span key={`${pulsing.nonce}-${key}`} className={s.pulse} data-pulse={key} style={{ left: c.x, top: c.y, borderColor: accent }} />;
          })}
          {people.map((row) => row.cutout ? (
            // FIX_FROM_FLAGS_1 Part 2 (flag 1b): a cut-out stands on its point — about a ninth of the picture's height, as
            // in the film — with a soft shadow at its feet and its name on a plate under them
            <span key={row.ref} className={s.cutout} data-scene-token={row.ref} data-cutout="1" data-hero={row.hero ? "1" : "0"} title={row.name}
              style={{ left: row.cx, top: row.cy, height: figurePx }}>
              <span className={s.cutoutShadow} aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element -- the cut-out through the pictures' own door */}
              <img src={row.cutout} alt="" draggable={false} />
              <span className={s.cutoutPlate}>{plateName(row.name, state.language === "ru" ? "ru" : "en")}</span>
            </span>
          ) : (
            <span key={row.ref} className={s.disc} data-scene-token={row.ref} data-hero={row.hero ? "1" : "0"} title={row.name}
              style={{ left: row.left, top: row.top, width: tokenPx, height: tokenPx, fontSize: Math.round(tokenPx * 0.48),
                borderColor: row.hero ? "#d9b45a" : TOKEN_COLOUR[row.side], background: row.portrait ? `center / cover no-repeat url(${JSON.stringify(row.portrait)})` : TOKEN_COLOUR[row.side] }}>
              {!row.portrait && row.initials}
            </span>
          ))}
          {labels.map((row) => <span key={row.key} className={s.label} data-label={row.key} style={{ left: row.left, top: row.top, fontSize: row.fontPx, lineHeight: `${row.height}px` }}>{row.text}</span>)}
          {tip && tipAt && (
            <span className={s.tip} data-tip-side={tipAt.side} style={{ left: tipAt.left, right: tipAt.right, top: tipAt.top, transform: tipAt.transform }}>
              <b>{tip.label}</b>{tip.note ? ` — ${tip.note}` : ""}{tip.approximate ? <i data-approx="1">{state.language === "ru" ? " · примерно" : " · approx."}</i> : ""}
            </span>
          )}
        </div>
      )}
      {rect && (
        <div className={s.keys}>
          {picks.map((row) => {
            const hotspot = byKey.get(row.key);
            if (!hotspot) return null;
            return <button key={row.key} type="button" className={s.key} data-hotspot={row.key} style={{ left: row.left, top: row.top, width: row.width, height: row.height }}
              aria-label={hotspot.note ? `${hotspot.label} — ${hotspot.note}` : hotspot.label}
              onFocus={() => setFocus(row.key)} onBlur={() => setFocus((was) => (was === row.key ? null : was))} onClick={(event) => { event.stopPropagation(); pick(row.key); }} />;
          })}
        </div>
      )}
      <ZoomControls panZoom={panZoom} ru={state.language === "ru"} />
      {failed && <div className={s.failed}>{state.language === "ru" ? "Картина не загрузилась." : "The painting did not load."}</div>}
    </div>
  );
}
