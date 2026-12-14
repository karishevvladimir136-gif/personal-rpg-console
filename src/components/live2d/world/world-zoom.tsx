"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { approachScale, partyFocus } from "./party-focus";
import { PartyScene, PlaceLayer } from "./place-layer";
import type { EngineRegionState } from "@/lib/live2d/engine/region-state";
import type { PublicWorld } from "@/lib/world/sheet-public";
import { placeIntent } from "@/lib/live2d/intents";
import { createRegionRenderer, MAP_ART, regionPicks, type RegionRenderer } from "@/lib/live2d-gl/region-renderer";
import { createWorldRenderer, type WorldRenderer } from "@/lib/live2d-gl/world-renderer";
import { fogProbe, knownField, realmLabels, WORLD_ART, WORLD_LENSES, worldBox, worldMarks, worldPicks, type WorldLens } from "@/lib/live2d-gl/world-raster";
import { clipOf, townLot, zoomLayout, zoomOf, ZOOM_LEVELS, type Patch, type ZoomLevel } from "@/lib/live2d-gl/world-zoom";
import { pickAt, placeToCss, rectView, type RectLayout } from "@/lib/live2d-gl/view";
import { placeLabels, zoomButtonsBox, type Box, type LabelRequest } from "@/lib/live2d-gl/labels";
import { linkFallbackNote } from "@/lib/live2d-gl/link-guard";
import g from "../engine/gl-battle-map.module.css";
import s from "./world-zoom.module.css";

// WORLD_1 Part 3: the Map page's world → region → town as one continuous zoom. Three of our renderers stand in one pane
// — the world's chain (world-renderer.ts) and the region's twice (the region, the town; region-renderer.ts, untouched) —
// each drawn where the map above holds it (world-zoom.ts): the region grows out of its box on the world, the town out of
// its lot on the region. The wheel, a pinch and the buttons move one number; it rests on a whole level. In the corner
// the inset: the party's region at the world level, the world at the region level, the region at the town level —
// the map that is not on screen, drawn by its own renderer. A click on a mark writes its travel intent; nothing is
// recorded here.

type Size = { w: number; h: number; dpr: number };
const ASPECT = { world: WORLD_ART.width / WORLD_ART.height, map: MAP_ART.width / MAP_ART.height };
const INSET_WIDTH = 208;
/** The map the inset shows at a level (null: there is no other map). */
const insetOf = (level: ZoomLevel, max: number): ZoomLevel | null => (level === "world" ? (max >= 1 ? "region" : null) : level === "region" ? "world" : "region");
const scoped = (scope: ZoomLevel, key: string | null) => (key?.startsWith(`${scope}:`) ? key.slice(scope.length + 1) : null);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function WorldZoom({ world, region, town, language, start = "world", onIntent, onLevel }: {
  world: PublicWorld;
  /** The party's region and the settlement it is in, as the region renderer draws them; null — the zoom ends above. */
  region: EngineRegionState | null;
  town: EngineRegionState | null;
  language: "ru" | "en";
  start?: ZoomLevel;
  onIntent: (text: string) => void;
  onLevel?: (level: ZoomLevel) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const worldCanvas = useRef<HTMLCanvasElement>(null), regionCanvas = useRef<HTMLCanvasElement>(null), townCanvas = useRef<HTMLCanvasElement>(null);
  const insetBox = useRef<HTMLButtonElement>(null), insetCanvas = useRef<HTMLCanvasElement>(null);
  const max = region ? (town ? 2 : 1) : 0;
  const [size, setSize] = useState<Size | null>(null);
  const [z, setZ] = useState(() => Math.min(max, zoomOf(start)));
  const [settled, setSettled] = useState(true);
  const [lens, setLens] = useState<WorldLens>("land");
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState<"none" | "webgl" | "link">("none");
  const target = useRef(Math.min(max, zoomOf(start))), zNow = useRef(Math.min(max, zoomOf(start)));
  const box = useMemo(() => worldBox(world), [world]);
  const lot = useMemo<Patch | null>(() => {
    if (!region || !town) return null;
    return townLot(region.marks.find((row) => row.locationId === town.anchorId) ?? region.marks.find((row) => row.party) ?? { x: 0.5, y: 0.5 });
  }, [region, town]);
  const place = useContext(PartyScene);
  const focus = useMemo(() => partyFocus(region, town), [region, town]);
  const [opened, setOpened] = useState<{ key: string; at: ZoomLevel; from: ZoomLevel } | null>(null);
  const [locating, setLocating] = useState(false);
  const [back, setBack] = useState<{ level: ZoomLevel; picked: string | null } | null>(null);
  const enter = useRef<HTMLButtonElement>(null);
  const locate = useRef<HTMLButtonElement>(null);
  const placeOpen = opened !== null && opened.key === place?.key && focus?.canEnter === true &&
    opened.from === start && opened.at === focus.level && settled && z === zoomOf(opened.at) && !!size;
  useEffect(() => { target.current = zoomOf(start); }, [start]);
  const live = useRef({ world, region, town, lens, size, box, lot, max, hover, picked, onLevel, placeOpen });
  useEffect(() => { live.current = { world, region, town, lens, size, box, lot, max, hover, picked, onLevel, placeOpen }; });

  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight, dpr: window.devicePixelRatio || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // one loop draws the three maps and the inset
  useEffect(() => {
    let worldMap: WorldRenderer | null = null;
    try { worldMap = worldCanvas.current ? createWorldRenderer(worldCanvas.current) : null; } catch (error) { console.error(error); }
    if (!worldMap) { queueMicrotask(() => setNote("webgl")); return; }
    const made: { world: WorldRenderer; region: RegionRenderer | null; town: RegionRenderer | null } = { world: worldMap, region: null, town: null };
    const canvases = { world: worldCanvas.current!, region: regionCanvas.current, town: townCanvas.current };
    const dead = { region: false, town: false };
    const applied: { world: PublicWorld | null; region: EngineRegionState | null; town: EngineRegionState | null } = { world: null, region: null, town: null };
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const lower = (layer: "region" | "town") => {
      const canvas = canvases[layer];
      if (made[layer] || dead[layer] || !canvas) return;
      try { made[layer] = createRegionRenderer(canvas); } catch (error) { console.error(error); }
      if (!made[layer]) dead[layer] = true; else made[layer].setReducedMotion(!!motion?.matches);
    };
    const paintInset = (source: HTMLCanvasElement, rect: RectLayout, layer: ZoomLevel, level: ZoomLevel, at: typeof live.current) => {
      const canvas = insetCanvas.current, frame = insetBox.current;
      if (!canvas || !frame) return;
      const aspect = layer === "world" ? ASPECT.world : ASPECT.map, dpr = rect.dpr;
      const w = Math.round(INSET_WIDTH * dpr), h = Math.round((INSET_WIDTH / aspect) * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; canvas.style.width = `${INSET_WIDTH}px`; canvas.style.height = `${Math.round(INSET_WIDTH / aspect)}px`; }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h, 0, 0, w, h);
      // where the reader is on the map above: the region's box on the world, the town's lot on the region
      const patch = level === "region" ? at.box : level === "town" ? at.lot : null;
      if (patch) {
        const pw = Math.max(8 * dpr, patch.w * w), ph = Math.max(6 * dpr, patch.h * h), px = (patch.x + patch.w / 2) * w - pw / 2, py = (patch.y + patch.h / 2) * h - ph / 2;
        ctx.lineWidth = 2 * dpr; ctx.strokeStyle = "#14110e"; ctx.strokeRect(px - dpr, py - dpr, pw + 2 * dpr, ph + 2 * dpr);
        ctx.strokeStyle = "#f7d661"; ctx.strokeRect(px, py, pw, ph);
      }
      frame.dataset.inset = `${level}:${layer}`;
    };
    let frame = 0, last = 0, wasMoving: boolean | null = null, shown = -1, level: ZoomLevel | null = null, fallback = false, worldDrawn = false;
    const began = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const at = live.current, root = wrap.current;
      if (!at.size || !root || at.placeOpen) return;
      target.current = clamp(target.current, 0, at.max);
      const gap = target.current - zNow.current, moving = Math.abs(gap) > 0.002;
      if (!moving && now - last < 48) return;
      const dt = last === 0 ? 16 : now - last;
      last = now;
      zNow.current = approachScale(zNow.current, target.current, dt, !!motion?.matches);
      const layout = zoomLayout(at.size, ASPECT, at.box, at.lot, zNow.current);
      // the maps below are made after the world's first picture: the region, then (once it links) the town
      if (at.region && (worldDrawn || target.current > 0)) lower("region");
      if (at.town && (made.region?.status() === "linked" || target.current > 1)) lower("town");
      if (applied.world !== at.world) { made.world.setWorld(at.world); applied.world = at.world; }
      made.world.setLens(at.lens);
      made.world.setBoxShown(layout.z < 0.3);
      made.world.setPointer(scoped("world", at.hover), scoped("world", at.picked));
      for (const layer of ["region", "town"] as const) {
        const renderer = made[layer], state = at[layer];
        if (!renderer || !state) continue;
        if (applied[layer] !== state) { renderer.setState(state); applied[layer] = state; }
        renderer.setPointer(scoped(layer, at.hover), scoped(layer, at.picked));
      }
      const source = moving ? null : insetOf(layout.level, at.max);
      const seconds = (now - began) / 1000;
      let slow = false;
      for (const layer of ZOOM_LEVELS) {
        const canvas = canvases[layer], renderer = made[layer];
        if (!canvas) continue;
        // every map is drawn whole, fitted to the pane; the zoom moves and scales its canvas (so a frame of the picture
        // that arrives late is never out of step with its place), cut to the map itself
        const fit = rectView(at.size.w, at.size.h, at.size.dpr, layer === "world" ? ASPECT.world : ASPECT.map), rect = layout.rects[layer], scale = rect.w / fit.w;
        const visible = layout.opacity[layer] > 0.004;
        canvas.style.opacity = visible ? layout.opacity[layer].toFixed(3) : "0";
        canvas.style.transform = `translate(${((rect.x - fit.x * scale) / fit.dpr).toFixed(2)}px, ${((rect.y - fit.y * scale) / fit.dpr).toFixed(2)}px) scale(${scale.toFixed(5)})`;
        canvas.style.clipPath = layer === "world" ? "none" : clipOf(fit);
        if (!renderer || (!visible && source !== layer)) continue;
        renderer.setRect(fit);
        const key = layer === "world" ? made.world.frame() : (renderer as RegionRenderer).frame(seconds);
        const status = renderer.status();
        if (visible && (status === "slow" || status === "failed")) slow = true;
        if (!key) continue;
        root.dataset[`${layer}Drawn`] = key;
        if (layer === "world" && !worldDrawn) { worldDrawn = true; root.dataset.worldFirstMs = String(Math.round(performance.now())); }
        if (source === layer && !visible) paintInset(canvas, fit, layer, layout.level, at);
      }
      if (insetBox.current) {
        const ready = !!source && insetBox.current.dataset.inset === `${layout.level}:${source}`;
        insetBox.current.style.opacity = ready ? "1" : "0";
        insetBox.current.style.pointerEvents = ready ? "auto" : "none";
        insetBox.current.dataset.ready = ready ? "1" : "0";
      }
      const quantum = Math.round(layout.z * 100) / 100;
      if (quantum !== shown) { shown = quantum; setZ(quantum); }
      if (moving !== wasMoving) { wasMoving = moving; setSettled(!moving); }
      if (layout.level !== level) { level = layout.level; at.onLevel?.(level); }
      if (slow !== fallback) { fallback = slow; setNote(slow ? "link" : "none"); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.world.destroy(); made.region?.destroy(); made.town?.destroy(); };
  }, []);

  // the wheel moves the zoom and rests on a whole level; at either end the page scrolls as usual
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    let timer = 0;
    const onWheel = (event: WheelEvent) => {
      const next = clamp(target.current - event.deltaY * 0.0016, 0, live.current.max);
      if (next === target.current) return;
      event.preventDefault();
      target.current = next;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { target.current = Math.round(target.current); }, 420);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => { window.clearTimeout(timer); element.removeEventListener("wheel", onWheel); };
  }, []);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ span: number; z: number; moved: boolean } | null>(null);
  const spread = () => { const [a, b] = [...pointers.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const release = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (pinch.current && pointers.current.size < 2) target.current = Math.round(target.current);
  };

  const ru = language === "ru";
  const layout = useMemo(() => (size ? zoomLayout(size, ASPECT, box, lot, z) : null), [size, box, lot, z]);
  const level = layout?.level ?? "world";
  const marks = useMemo(() => worldMarks(world), [world]);
  const markOf = useMemo(() => new Map(marks.map((row) => [row.key, row])), [marks]);
  const state = level === "region" ? region : level === "town" ? town : null;
  const placeOf = useMemo(() => new Map((state?.marks ?? []).map((row) => [row.locationId, row])), [state]);
  const known = useMemo(() => knownField(world), [world]);
  const picks = useMemo(() => {
    if (!layout) return [];
    if (level !== "world") return state ? regionPicks(state, layout.rects[level]) : [];
    const rect = layout.rects.world, at = placeToCss(rect, box.x, box.y), w = (box.w * rect.w) / rect.dpr, h = (box.h * rect.h) / rect.dpr;
    // the party's region: its box is a way in (a mark inside it is the smaller box and wins the click)
    const own = max >= 1 ? [{ key: "box", left: at.left - 4, top: at.top - 4, width: Math.max(22, w + 8), height: Math.max(22, h + 8) }] : [];
    return [...worldPicks(marks, rect), ...own];
  }, [layout, level, state, marks, box, max]);
  const insetSource = insetOf(level, max);
  // the inset takes the bottom-left corner, or the top-right when fewer marks lie under it there
  const insetArea = useMemo<(Box & { key: string; corner: "bottom-left" | "top-right" }) | null>(() => {
    if (!size || !insetSource) return null;
    const width = INSET_WIDTH + 2, height = Math.round(INSET_WIDTH / (insetSource === "world" ? ASPECT.world : ASPECT.map)) + 2;
    const spots = [{ corner: "bottom-left" as const, left: 8, top: size.h - 8 - height }, { corner: "top-right" as const, left: size.w - 8 - width, top: 8 }];
    const under = (spot: { left: number; top: number }) => picks.filter((row) => row.left < spot.left + width && spot.left < row.left + row.width && row.top < spot.top + height && spot.top < row.top + row.height).length;
    const spot = under(spots[1]) < under(spots[0]) ? spots[1] : spots[0];
    return { key: "inset", corner: spot.corner, left: spot.left - 6, top: spot.top - 6, width: width + 12, height: height + 12 };
  }, [size, insetSource, picks]);
  const edges = (area: Size): (Box & { key: string })[] => [zoomButtonsBox({ width: area.w, height: area.h }), { key: "levels", left: 0, top: 0, width: Math.min(area.w, 620), height: 46 }, ...(insetArea ? [insetArea] : [])];

  // the names: by rank at the world level (realm > capital > town > river), the marks' own below; only at rest
  let realms: { key: string; text: string; left: number; top: number; fontPx: number }[] = [];
  let labels: ReturnType<typeof placeLabels> = [];
  if (layout && size && settled) {
    if (level === "world") {
      const rect = layout.rects.world, cell = rect.w / rect.dpr / world.grid.cols, scale = rect.w / WORLD_ART.width / rect.dpr;
      const named = realmLabels(world).map((row) => {
        const at = placeToCss(rect, row.x, row.y), fontPx = clamp((0.7 * row.span * cell) / (row.text.length * 0.95), 13, 26), width = row.text.length * fontPx * 0.95;
        return { key: row.key, text: row.text, left: at.left, top: at.top, fontPx, box: { key: row.key, left: at.left - width / 2, top: at.top - fontPx * 0.65, width, height: fontPx * 1.3 } };
      }).filter((row) => row.left > 0 && row.top > 0 && row.left < size.w && row.top < size.h);
      realms = named;
      const drawn = marks.map((row) => { const at = placeToCss(rect, row.x, row.y), r = (row.rank === 0 ? 3.5 : 2.5) * scale; return { key: row.key, left: at.left - r, top: at.top - r, width: 2 * r, height: 2 * r, row }; });
      const requests: LabelRequest[] = drawn.map(({ row, left, top, width }) => ({ key: row.key, text: `${row.name}${row.knowledge === "rumoured" ? " ?" : ""}`, x: left + width / 2, y: top + width / 2, r: width / 2, fontPx: row.rank === 0 ? 14 : 13 }));
      world.rivers.forEach((river, i) => {
        const middle = river.path[Math.floor(river.path.length / 2)];
        // a river is named where its middle is known land
        if (!middle || (known[middle.r * world.grid.cols + middle.c] ?? 0) < 0.5) return;
        const at = placeToCss(rect, (middle.c + 0.5) / world.grid.cols, (middle.r + 0.5) / world.grid.rows);
        requests.push({ key: `river:${i}`, text: river.name, x: at.left, y: at.top, r: 3 });
      });
      labels = placeLabels(requests, [...drawn, ...named.map((row) => row.box), ...edges(size)], { width: size.w, height: size.h });
    } else if (state) {
      labels = placeLabels(picks.map((row) => {
        const mark = placeOf.get(row.key)!;
        return { key: row.key, text: `${mark.way ? "→ " : ""}${mark.name}${mark.knowledge === "rumoured" ? " ?" : ""}`, x: row.left + row.width / 2, y: row.top + row.height / 2, r: row.height / 2 };
      }), [...picks, ...edges(size)], { width: size.w, height: size.h });
    }
  }
  const go = (next: number) => {
    target.current = clamp(next, 0, max);
    setPicked(null);
    setHover(null);
    setLocating(false);
    setBack(null);
  };
  const findParty = () => {
    if (!focus) return;
    if (level !== focus.level) setBack({ level, picked });
    target.current = zoomOf(focus.level);
    setHover(null);
    setPicked(focus.mark ? `${focus.level}:${focus.mark}` : null);
    setLocating(true);
  };
  const origin = focus && level === focus.level && layout && settled
    ? placeToCss(layout.rects[level], focus.point.x, focus.point.y) : null;
  const closePlace = () => {
    setOpened(null);
    setLocating(true);
    requestAnimationFrame(() => enter.current?.focus({ preventScroll: true }));
  };
  const at = (event: React.PointerEvent | React.MouseEvent) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return pickAt(picks, event.clientX - bounds.left, event.clientY - bounds.top);
  };
  const words = { visited: ru ? "посещено" : "visited", known: ru ? "известно" : "known", rumoured: ru ? "слух" : "rumoured" };
  const lensWord: Record<WorldLens, string> = { land: ru ? "Земли" : "Land", realms: ru ? "Державы" : "Realms", danger: ru ? "Опасность" : "Danger" };
  const levelWord: Record<ZoomLevel, string> = { world: world.name || (ru ? "Мир" : "World"), region: region?.title || (ru ? "Край" : "Region"), town: town?.title || (ru ? "Город" : "Town") };
  const insetWord = insetSource === "world" ? `${ru ? "Мир" : "The world"}: ${levelWord.world}` : insetSource ? `${level === "world" ? (ru ? "Ваш край" : "Your region") : (ru ? "Край" : "The region")}: ${levelWord.region}` : "";
  // the note under a hovered or clicked mark
  const noted = hover ?? picked;
  const notedKey = noted && scoped(level, noted);
  const notedBox = notedKey ? picks.find((row) => row.key === notedKey) : undefined;
  let tip: React.ReactNode = null;
  if (notedKey && notedBox && level === "world" && markOf.has(notedKey)) {
    const mark = markOf.get(notedKey)!, realm = world.realms.find((row) => row.id === mark.realmId);
    const kind = mark.rank === 0 ? (ru ? `столица${realm ? ` — ${realm.name}` : ""}` : `capital${realm ? ` of ${realm.name}` : ""}`) : mark.rank === 1 ? (ru ? "город" : "town") : (ru ? "место" : "site");
    tip = <><b>{mark.name}</b> · {kind} · {words[mark.knowledge]}{mark.line ? ` · ${mark.line}` : ""}</>;
  } else if (notedKey && notedBox && level === "world" && notedKey === "box") {
    tip = <><b>{levelWord.region}</b> · {ru ? "ваш край — нажмите, чтобы приблизить" : "your region — click to zoom in"}</>;
  } else if (notedKey && notedBox && placeOf.has(notedKey)) {
    const mark = placeOf.get(notedKey)!;
    tip = <><b>{mark.name}</b> · {words[mark.knowledge]}</>;
  }
  // for the headless check: where the fog lies and where the land is known, in the pane (the world level only)
  const probe = useMemo(() => {
    if (!layout || level !== "world") return "";
    const spots = fogProbe(world), css = (spot: { x: number; y: number } | null) => { if (!spot) return null; const at = placeToCss(layout.rects.world, spot.x, spot.y); return [Math.round(at.left), Math.round(at.top)]; };
    return JSON.stringify({ fog: css(spots.fog), clear: css(spots.clear) });
  }, [layout, level, world]);
  const pickedKey = picked && scoped(level, picked);
  const opens = level === "region" && town && pickedKey === town.anchorId ? picks.find((row) => row.key === pickedKey) : undefined;

  return (
    <div ref={wrap} className={s.wrap} data-testid="world-zoom" data-level={level} data-z={z.toFixed(2)} data-settled={settled ? "1" : "0"} data-max={max} data-lens={lens} data-labels={labels.length + realms.length} data-probe={probe}
      data-picks={JSON.stringify(picks.map((row) => { const mark = markOf.get(row.key); return [Math.round(row.left + row.width / 2), Math.round(row.top + row.height / 2), row.key, level === "world" ? mark?.knowledge ?? "" : placeOf.get(row.key)?.knowledge ?? "", level === "world" ? mark?.rank ?? -1 : -1]; }))}>
      <div inert={placeOpen} className={s.layers}>
      <canvas ref={worldCanvas} className={s.layer} data-layer="world" aria-label={levelWord.world} />
      <canvas ref={regionCanvas} className={s.layer} data-layer="region" style={{ opacity: 0 }} aria-hidden="true" />
      <canvas ref={townCanvas} className={s.layer} data-layer="town" style={{ opacity: 0 }} aria-hidden="true" />
      <div ref={surface} className={s.surface}
        onPointerDown={(event) => { pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); pinch.current = pointers.current.size === 2 ? { span: spread() || 1, z: target.current, moved: false } : null; }}
        onPointerMove={(event) => {
          if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pinch.current && pointers.current.size === 2) {
            // two fingers: apart is in, together is out
            target.current = clamp(pinch.current.z + Math.log2(spread() / pinch.current.span) * 0.6, 0, max);
            pinch.current.moved = true;
            return;
          }
          const key = at(event), next = key ? `${level}:${key}` : null;
          if (next !== hover) setHover(next);
          event.currentTarget.style.cursor = key ? "pointer" : "default";
        }}
        onPointerUp={release} onPointerCancel={release} onPointerLeave={() => setHover(null)}
        onClick={(event) => {
          if (!settled) return;
          setLocating(false);
          setBack(null);
          if (pinch.current?.moved) { pinch.current = null; return; }
          const key = at(event);
          if (!key) { setPicked(null); return; }
          if (level === "world" && key === "box") { go(1); return; }
          const text = level === "world" ? (markOf.has(key) ? placeIntent(markOf.get(key)!.name, language) : null) : placeOf.get(key)?.intent ?? null;
          if (!text) return;
          setPicked(`${level}:${key}`);
          onIntent(text);
        }} />
      <div className={s.overlay} aria-hidden="true">
        {origin && locating && <span aria-hidden="true" className={s.partyFocus} style={{ left: origin.left, top: origin.top }} />}
        {realms.map((row) => <span key={row.key} className={s.realm} data-realm={row.key} style={{ left: row.left, top: row.top, fontSize: row.fontPx }}>{row.text}</span>)}
        {labels.map((row) => {
          const mark = level === "world" ? markOf.get(row.key) : undefined;
          const faint = (level === "world" ? mark?.knowledge : placeOf.get(row.key)?.knowledge) === "rumoured";
          return <span key={row.key} className={s.label} data-label={row.key} data-rank={mark?.rank ?? ""} data-kind={row.key.startsWith("river:") ? "river" : "place"} style={{ left: row.left, top: row.top, fontSize: row.fontPx, lineHeight: `${row.height}px`, opacity: faint ? 0.8 : 1 }}>{row.text}</span>;
        })}
        {tip && notedBox && size && <span className={s.tip} data-testid="world-tip" data-mark={notedKey ?? ""} style={{ left: clamp(notedBox.left + notedBox.width / 2, 110, size.w - 110), top: notedBox.top + notedBox.height + 22 }}>{tip}</span>}
      </div>
      {opens && <button type="button" className={s.open} data-open-town="1" style={{ left: opens.left + opens.width / 2, top: opens.top - 6 }} onClick={() => go(2)}>{ru ? "Карта поселения" : "Settlement map"} ⌂</button>}
      <nav className={s.levels} aria-label={ru ? "Уровни карты" : "Map levels"}>
        {ZOOM_LEVELS.filter((row) => zoomOf(row) <= max).map((row) => <button key={row} type="button" data-level-go={row} aria-pressed={level === row} onClick={() => go(zoomOf(row))}>{levelWord[row]}</button>)}
        {focus && <button type="button" ref={locate} data-find-party="" disabled={!settled} onClick={findParty}>
          ◎ {ru ? "Отряд" : "Party"}
        </button>}
        {origin && focus?.canEnter && place && <button type="button" ref={enter} data-open-place="" onClick={() => setOpened({ key: place.key, at: level, from: start })}>
          {ru ? "Осмотреться" : "Look around"}
        </button>}
        {back && origin && <button type="button" data-return-level={back.level} onClick={() => {
          go(zoomOf(back.level)); setPicked(back.picked); locate.current?.focus({ preventScroll: true });
        }}>← {levelWord[back.level]}</button>}
        {level === "world" && <span className={s.gap} aria-hidden="true" />}
        {level === "world" && WORLD_LENSES.map((row) => <button key={row} type="button" data-lens-go={row} aria-pressed={lens === row} onClick={() => setLens(row)}>{lensWord[row]}</button>)}
      </nav>
      <button ref={insetBox} type="button" className={s.inset} data-testid="world-inset" data-corner={insetArea?.corner ?? "bottom-left"} style={{ opacity: 0, pointerEvents: "none" }} aria-label={insetWord}
        onClick={() => go(insetSource === "world" ? 0 : 1)}>
        <canvas ref={insetCanvas} />
        <span>{insetWord}</span>
      </button>
      <div className={g.zoom} data-zoom={z.toFixed(2)}>
        <button type="button" aria-label={ru ? "Отдалить" : "Zoom out"} disabled={z <= 0.001} onClick={() => go(Math.ceil(zNow.current - 1 - 1e-3))}>−</button>
        <button type="button" aria-label={ru ? "Приблизить" : "Zoom in"} disabled={z >= max - 0.001} onClick={() => go(Math.floor(zNow.current + 1 + 1e-3))}>+</button>
      </div>
      {note === "webgl" && <div className={s.failed}>{ru ? "WebGL2 в этом браузере недоступен." : "WebGL2 is not available in this browser."}</div>}
      {note === "link" && <div className={s.failed} data-fallback="link">{linkFallbackNote(ru)}</div>}
      </div>
      {placeOpen && origin && place && <PlaceLayer scene={place} origin={origin} back={levelWord[level]} close={closePlace} onIntent={onIntent} />}
    </div>
  );
}
