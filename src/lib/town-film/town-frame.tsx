"use client";

// TOWN_FILM_1 Part 1 item 1: one town on screen for the films — the town page's own frame (town-view's `townView` of
// the replay's frame, the layout seeded by the world's name, the region renderer for the map and the painting under the
// figures, the light of the hour) with the film's options: the camera as the renderer's view (camera.ts), TWO_HANDS_1's
// walk along the streets across the shot's cycles, a highlight, the place names as they first appear, the figures as
// rings with initials (the page's look) or as painted cut-outs (Part 2), and the words in the sheet's speech form beside
// the town — the citizens' own lines, whole, by name and cycle. Everything is a function of the props: the renderer
// seeks, nothing plays on its own.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRegionRenderer, regionRect, type RegionRenderer } from "@/lib/live2d-gl/region-renderer";
import { TOWN_PLACES, townViewLayout, type TownPlaceId } from "@/lib/town-view/layout";
import { townLight, townRegionState, townView, type TownLine, type TownReplay } from "@/lib/town-view/frame";
import { CAMERA_FULL, cameraBetween, filmWalkMs, townCameraRect, walkAlongStreets, type TownCamera } from "@/lib/town-view/camera";
import type { FilmManifest } from "./worlds";
import { excerptOf } from "./script";
import { cutoutStand, placePlates } from "./arrange";
import s from "./film.module.css";

export type FrameCamera = { kind: "full" } | { kind: "place"; id: string; zoom: number } | { kind: "citizen"; id: string; zoom: number };
export type TownFrameProps = {
  replay: TownReplay; world: string; mode: "painting" | "map";
  painting: { src: string; aspect: number | null } | null;
  /** A place state (a protected insert, Part 2) drawn in place of the painting: the same picture, one place changed. */
  placeState?: string | null;
  cycle: number; progress: number; secondsPerCycle: number; reveal: number;
  camera: FrameCamera; push?: { share: number } | null;
  speakers: "all" | "none" | string[]; lines?: number[]; keep?: number; fromCycle: number;
  excerpt?: Record<string, number[]>; firstSentences?: number; maxLines?: number;
  highlight: string[]; places: "all" | "visited" | "none";
  cutouts?: FilmManifest["citizens"] | null;
  /** The film's clock in seconds (the map's water and the walking poses). */
  clock: number;
  width: number; height: number; compact?: boolean; corner?: boolean; label?: string | null;
  onDrawn?: (world: string, ok: boolean) => void;
};

const KIND_WORD: Record<TownLine["kind"], string> = { say: "says", post: "posts", propose: "proposes", amend: "amends", object: "objects", leave: "leaves", outside: "writes outside" };
const homeColour = (home: string) => (home === "north_house" ? "#d9a54a" : "#8fb3c9");

/** The first cycle anyone stood at each place (the square: cycle 1, where every citizen begins). */
function firstVisits(replay: TownReplay): Record<string, number> {
  const out: Record<string, number> = { square: 1 };
  for (const f of replay.frames) for (const [id, at] of Object.entries(f.at)) if ((f.status[id] ?? "in_town") === "in_town" && out[at] === undefined) out[at] = f.cycle;
  return out;
}

export function TownFrame(props: TownFrameProps) {
  const { replay, world, mode, painting, cycle, progress, secondsPerCycle, reveal, camera, speakers, highlight, width, height, compact = false } = props;
  const layout = useMemo(() => townViewLayout(world), [world]);
  const visits = useMemo(() => firstVisits(replay), [replay]);
  const k = Math.max(1, Math.min(replay.cycles, cycle));
  const view = useMemo(() => townView(replay, replay.frames[k - 1], layout), [replay, k, layout]);
  const before = useMemo(() => (k > 1 ? townView(replay, replay.frames[k - 2], layout) : null), [replay, k, layout]);
  const showPainting = mode === "painting" && Boolean(painting);
  const dpr = 1;
  const spot = (id: string) => layout.spots.find((row) => row.id === id) ?? null;

  // the figures where the walk has them: from where each stood at the end of the cycle before, along the streets
  const walkMs = filmWalkMs(secondsPerCycle), elapsed = progress * secondsPerCycle * 1000;
  // with cut-outs, the figures at a place stand in rows in front of it (cutoutStand); a ring keeps the page's own place
  const rowsOf = (v: typeof view | null) => {
    const out = new Map<string, { x: number; y: number }>();
    if (!v || !props.cutouts) return out;
    const groups = new Map<string, string[]>();
    for (const f of v.figures) if (f.state === "here" && f.at !== "street") groups.set(f.at, [...(groups.get(f.at) ?? []), f.id]);
    for (const [at, ids] of groups) { const p = spot(at); if (p) ids.forEach((id, i) => out.set(id, cutoutStand(p, i, ids.length, at === "square"))); }
    return out;
  };
  const rowsNow = rowsOf(view), rowsBefore = rowsOf(before);
  const occupied = new Set(view.figures.filter((f) => rowsNow.has(f.id)).map((f) => f.at));
  const figures = view.figures.map((fig) => {
    const old = before?.figures.find((row) => row.id === fig.id) ?? null;
    const oldAt = old ? rowsBefore.get(old.id) ?? old : null, nowAt = rowsNow.get(fig.id) ?? fig;
    const from = old && oldAt ? { x: oldAt.x, y: oldAt.y, spot: old.at === "street" ? null : spot(old.at) } : { x: 0.5, y: 0.5, spot: spot("square") };
    const to = { x: nowAt.x, y: nowAt.y, spot: fig.at === "street" ? null : spot(fig.at) };
    const at = progress >= 1 ? { x: to.x, y: to.y, walking: false, share: 1 } : walkAlongStreets(from, to, elapsed, walkMs);
    return { fig, x: at.x, y: at.y, walking: at.walking, facing: to.x < from.x ? -1 : 1, walkSeconds: elapsed / 1000 };
  });

  // the camera: full, a place, or a citizen followed; pushed in from full when asked
  let target: TownCamera = CAMERA_FULL;
  if (camera.kind === "place") { const p = spot(camera.id); if (p) target = { x: p.x, y: p.y - (props.cutouts ? 0 : 0.02), zoom: camera.zoom }; }
  if (camera.kind === "citizen") { const f = figures.find((row) => row.fig.id === camera.id); if (f) target = { x: f.x, y: f.y - 0.03, zoom: camera.zoom }; }
  const cam = props.push ? cameraBetween(CAMERA_FULL, target, props.push.share) : target;
  const aspect = showPainting ? painting!.aspect ?? 16 / 9 : 320 / 192;
  const rect = showPainting ? townCameraRect(width, height, dpr, aspect, cam, true) : regionRect(width, height, dpr);
  const unit = rect.h / dpr / 192; // css px per art pixel at this camera
  const css = (u: number, v: number) => ({ left: (rect.x + u * rect.w) / dpr, top: (rect.y + v * rect.h) / dpr });
  const box = { left: rect.x / dpr, top: rect.y / dpr, width: rect.w / dpr, height: rect.h / dpr };

  const ringSize = Math.max(compact ? 16 : 30, Math.min(compact ? 26 : 64, 7 * unit));
  const cutHeight = (rect.h / dpr) / (compact ? 7 : 9);
  const dim = highlight.length > 0;
  const placeFont = compact ? 13 : Math.max(20, Math.min(30, 4.4 * unit));

  // the map (map mode): our region renderer at town scale, drawn at the film's clock
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<RegionRenderer | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const onDrawn = props.onDrawn;
  useEffect(() => {
    if (showPainting || !canvas.current) return;
    let made: RegionRenderer | null = null;
    try { made = createRegionRenderer(canvas.current, { preserve: true }); } catch (error) { console.error(error); }
    if (!made) { onDrawn?.(world, false); return; }
    renderer.current = made;
    made.setState(townRegionState(layout, world));
    return () => { made?.destroy(); renderer.current = null; };
  }, [showPainting, layout, world, onDrawn]);
  const clock = props.clock;
  useEffect(() => {
    const made = renderer.current;
    if (showPainting || !made) return;
    made.setRect(rect);
    let frame = 0, live = true;
    const draw = () => {
      if (!live) return;
      const key = made.frame(clock);
      if (key) { setDrawn(`${key}:${clock.toFixed(3)}`); onDrawn?.(world, true); } else frame = requestAnimationFrame(draw);
    };
    draw();
    return () => { live = false; cancelAnimationFrame(frame); };
  }, [showPainting, clock, rect.x, rect.y, rect.w, rect.h, rect.width, rect.height, world, onDrawn]); // eslint-disable-line react-hooks/exhaustive-deps -- the rect by value

  // the light of the hour, crossfaded from the cycle before over the walk
  const light = townLight(k), lightBefore = townLight(Math.max(1, k - 1));
  const fade = Math.min(1, progress / 0.6);

  // the words: the shown cycle's lines of the chosen speakers (or exactly the chosen lines), revealed in order; `keep`
  // lines of the shot's earlier cycles stay above them
  const chosen = (line: TownLine) => (props.lines?.length ? props.lines.includes(line.seq) : speakers === "all" ? true : speakers === "none" ? false : speakers.includes(line.by));
  const nowLines = view.lines.filter(chosen).slice(0, props.maxLines ?? Infinity);
  const words = (line: TownLine) => {
    const keep = props.excerpt?.[String(line.seq)];
    if (keep) return excerptOf(line.text, keep);
    if (props.firstSentences) return excerptOf(line.text, Array.from({ length: props.firstSentences }, (_, i) => i));
    return line.text.replace(/\s+/g, " ").trim();
  };
  // line i of n appears at 4 % + i/n of the cycle's time on screen (evenly spaced, the first almost at once)
  const shown = nowLines.filter((_, i) => reveal >= 0.04 + (i / nowLines.length) * 0.88);
  const kept: { line: TownLine; cycle: number }[] = [];
  if (props.keep) {
    for (let c = Math.max(props.fromCycle, k - 12); c < k; c++) for (const line of replay.frames[c - 1].lines.filter(chosen).slice(0, props.maxLines ?? Infinity)) kept.push({ line, cycle: c });
  }
  const bubbles = [...kept.slice(-(props.keep ?? 0)), ...shown.map((line) => ({ line, cycle: k }))];
  if (props.lines?.length) bubbles.sort((a, b) => props.lines!.indexOf(a.line.seq) - props.lines!.indexOf(b.line.seq));
  const nameOf = (id: string) => replay.citizens.find((row) => row.id === id)?.name ?? id;
  const posOf = (id: string) => figures.find((row) => row.fig.id === id);
  // the column on the speaker's side, unless the speaker stands under that column (then the other one: never a bubble
  // over its own speaker)
  const COLUMN = { width: 660, margin: 36 };
  const sideOf = (id: string) => {
    const f = posOf(id), x = f ? css(f.x, f.y).left : width / 2;
    const side = x < width / 2 ? "left" : "right";
    const under = side === "left" ? x < COLUMN.margin + COLUMN.width + 24 : x > width - COLUMN.margin - COLUMN.width - 24;
    return under ? (side === "left" ? "right" : "left") : side;
  };
  const speaking = new Set(bubbles.map((row) => row.line.by));
  // the bubbles' heights are measured after they are drawn, then the leader lines are drawn to the speakers
  const stage = useRef<HTMLDivElement>(null);
  // the leader lines, placed after the bubbles are measured; `key`: the placement they belong to (the renderer waits for
  // every frame's `data-placed` to say its current placement is done)
  const [placed, setPlaced] = useState<{ key: string; leaders: { key: string; d: string }[] }>({ key: "", leaders: [] });
  // a column that would run past its foot drops its oldest bubbles (never cuts a line in half); measured, not guessed
  const bubbleKey = `${world}:${k}:${bubbles.map((b) => b.line.seq).join(",")}`;
  const [dropped, setDropped] = useState<{ key: string; left: number; right: number }>({ key: "", left: 0, right: 0 });
  const drop = dropped.key === bubbleKey ? dropped : { key: bubbleKey, left: 0, right: 0 };
  const leaderKey = `${world}:${k}:${bubbles.map((b) => b.line.seq).join(",")}:${Math.round(rect.x)}:${Math.round(rect.w)}:${figures.map((f) => `${f.x.toFixed(3)},${f.y.toFixed(3)}`).join(";")}`;
  useLayoutEffect(() => {
    const root = stage.current;
    if (!root) return;
    for (const side of ["left", "right"] as const) {
      const column = root.querySelector<HTMLElement>(`[data-column='${side}']`);
      if (column && column.scrollHeight > column.clientHeight + 1 && column.children.length > 1) { const next = { ...drop, [side]: drop[side] + 1 }; queueMicrotask(() => setDropped(next)); return; }
    }
    const origin = root.getBoundingClientRect();
    const next: { key: string; d: string }[] = [];
    for (const node of root.querySelectorAll<HTMLElement>("[data-bubble]")) {
      const id = node.dataset.by!, f = posOf(id);
      if (!f) continue;
      const r = node.getBoundingClientRect(), p = css(f.x, f.y);
      const edgeX = node.dataset.side === "left" ? r.right - origin.left : r.left - origin.left;
      const head = props.cutouts?.[id] && f.fig.state !== "left" ? cutHeight * 0.88 : ringSize / 2;
      next.push({ key: node.dataset.bubble!, d: `M ${p.left} ${p.top - head} L ${edgeX} ${r.top - origin.top + 26}` });
    }
    const key = `${leaderKey}:${drop.left}:${drop.right}`;
    if (placed.key !== key || JSON.stringify(next) !== JSON.stringify(placed.leaders)) queueMicrotask(() => setPlaced({ key, leaders: next }));
  }, [leaderKey, drop.left, drop.right]); // eslint-disable-line react-hooks/exhaustive-deps -- once per placement
  const leaders = placed.key === `${leaderKey}:${drop.left}:${drop.right}` ? placed.leaders : [];

  // the name plates, placed so none covers another (placePlates); the place names then go under the plates drawn there
  const plates = compact ? [] : placePlates(figures.map(({ fig, x, y, walking }) => {
    const cut = Boolean(props.cutouts?.[fig.id]) && fig.state !== "left";
    const lit = highlight.includes(fig.id) || speaking.has(fig.id);
    if (cut ? !(lit || !dim) : !lit) return null;
    const at = css(x, y);
    return { id: fig.id, at: fig.at, walking, name: fig.name, left: at.left, top: at.top + (cut ? 6 : ringSize / 2 + 2), lit, y };
  }));

  return (
    <div ref={stage} className={`${s.frame} ${compact ? s.compact : ""}`} style={{ width, height }} data-world={world} data-cycle={k} data-mode={showPainting ? "painting" : "map"} data-drawn={showPainting ? "painting" : drawn ?? ""}
      data-placed={placed.key === `${leaderKey}:${drop.left}:${drop.right}` ? "yes" : ""}>
      {showPainting ? (
        // eslint-disable-next-line @next/next/no-img-element -- the painting is a static preview file under the figures at the camera's rectangle
        <img className={s.painting} src={props.placeState ?? painting!.src} alt="" style={box} data-painting />
      ) : <canvas ref={canvas} className={s.canvas} style={{ width, height }} />}
      <div className={s.light} style={{ ...box, background: lightBefore.tint, opacity: Math.min(0.7, lightBefore.alpha) * (1 - fade) }} />
      <div className={s.light} style={{ ...box, background: light.tint, opacity: Math.min(0.7, light.alpha) * fade }} data-time={light.time} />
      {props.places !== "none" && view.places.filter((p) => props.places === "all" || (visits[p.id] ?? Infinity) <= k).map((place) => {
        const at = css(place.x, place.y);
        // a name the frame's edge would cut is left off (the camera has moved past it)
        if (at.top < placeFont * 1.2 || at.top > height - placeFont * 2.2 || at.left < 90 || at.left > width - 90) return null;
        const fresh = props.places === "visited" && visits[place.id] === k && place.id !== "square";
        // where cut-outs stand in rows, the name goes under the lowest of them (their feet, or a name plate drawn there)
        const crowd = occupied.has(place.id) ? Math.max(
          ...figures.filter((f) => f.fig.at === place.id && !f.walking).map((f) => css(f.x, f.y).top + 8),
          ...plates.filter((p) => p.at === place.id && !p.walking).map((p) => p.top + 30)) + 2 : null;
        if (crowd !== null && crowd > height - placeFont * 2.2) return null;
        return (
          <div key={place.id} className={`${s.place} ${fresh ? s.fresh : ""}`} data-place={place.id}
            style={{ left: at.left, top: crowd ?? at.top + (place.id === "square" ? -0.5 : 1.0) * placeFont, fontSize: placeFont, opacity: fresh ? Math.min(1, progress / 0.4) : 1 }}>
            {TOWN_PLACES[place.id as TownPlaceId]}
          </div>
        );
      })}
      {figures.map(({ fig, x, y, walking, facing, walkSeconds }) => {
        const at = css(x, y);
        const lit = highlight.includes(fig.id) || speaking.has(fig.id);
        const cut = props.cutouts?.[fig.id];
        const faded = dim && !highlight.includes(fig.id) && !speaking.has(fig.id);
        if (cut && fig.state !== "left") {
          const stepping = walking && Math.floor(walkSeconds) % 2 === 0;
          const pose = stepping ? cut.walk : cut.stand;
          const h = cutHeight, w = stepping ? (h * (cut.walkWidth ?? cut.width)) / (cut.walkHeight ?? cut.height) : (h * cut.width) / cut.height;
          return (
            // a speaking or highlighted figure steps in front of the row before it
            <div key={fig.id} className={`${s.cutout} ${faded ? s.cutFaded : ""}`} style={{ left: at.left, top: at.top, zIndex: lit && dim ? 1020 + Math.round(y * 300) : 10 + Math.round(y * 1000) }} data-figure={fig.id} data-at={fig.at}>
              <span className={s.shadow} style={{ width: w * 0.7, height: h * 0.09 }} />
              {/* eslint-disable-next-line @next/next/no-img-element -- a painted cut-out, a static preview file */}
              <img src={pose} alt="" style={{ width: w, height: h, transform: facing < 0 ? "scaleX(-1)" : undefined }} />
            </div>
          );
        }
        const r = ringSize / 2 - 2, c = 2 * Math.PI * r;
        return (
          <div key={fig.id} className={`${s.figure} ${lit ? s.lit : ""} ${faded ? s.faded : ""} ${fig.state === "on_the_way" ? s.way : ""}`}
            style={{ left: at.left, top: at.top, width: ringSize, height: ringSize, zIndex: 10 + Math.round(y * 1000) }} data-figure={fig.id} data-at={fig.at}>
            <svg viewBox={`0 0 ${ringSize} ${ringSize}`} width={ringSize} height={ringSize} aria-hidden>
              <circle cx={ringSize / 2} cy={ringSize / 2} r={r} fill={fig.state === "left" ? "none" : lit ? "#3b2b12" : "#1d1a17"} stroke="#3a332b" strokeWidth={2} />
              {fig.state !== "left" && <circle cx={ringSize / 2} cy={ringSize / 2} r={r} fill="none" stroke={homeColour(fig.home)} strokeWidth={Math.max(2.4, ringSize / 12)}
                strokeDasharray={`${(c * Math.max(0, Math.min(100, fig.energy))) / 100} ${c}`} transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`} />}
            </svg>
            <span className={s.initials} style={{ fontSize: Math.max(9, ringSize * 0.36) }}>{fig.initials}</span>
          </div>
        );
      })}
      {/* the name plates, above every figure (a figure in front never hides the name of one behind it), placed so none
          covers another: the speakers' and the highlighted first, then front to back; a plate that would overlap one
          already placed tries one step lower, else it is left off (the words and the captions name them) */}
      {plates.map((plate) => <span key={`plate-${plate.id}`} className={`${s.plate} ${s.plateLayer}`} style={{ left: plate.left, top: plate.top }} data-plate={plate.id}>{plate.name}</span>)}
      {!compact && leaders.length > 0 && (
        <svg className={s.leaders} width={width} height={height} aria-hidden>{leaders.map((row) => <path key={row.key} d={row.d} />)}</svg>
      )}
      {!compact && (["left", "right"] as const).map((side) => {
        const mine = bubbles.filter((row) => sideOf(row.line.by) === side).slice(drop[side]);
        if (!mine.length) return null;
        return (
          <div key={side} className={`${s.column} ${side === "left" ? s.columnLeft : s.columnRight}`} data-column={side}>
            {mine.map(({ line, cycle: c }) => (
              <div key={line.seq} className={`${s.speech} ${c < k ? s.kept : ""}`} data-bubble={line.seq} data-by={line.by} data-side={side}>
                <div className={s.speaker}><b>{nameOf(line.by)}</b>{line.kind !== "say" && <i> {KIND_WORD[line.kind]}{line.proposal ? ` ${line.proposal}` : ""}</i>}{line.to && <i> to {line.to}</i>}<span className={s.cycleTag}>c{c}</span></div>
                <div className={s.said}>«{words(line)}»</div>
              </div>
            ))}
          </div>
        );
      })}
      {props.corner !== false && (
        <div className={s.corner}>{props.label ? <><b>{props.label}</b> · </> : null}c{k} · day {light.day} · {light.clock}</div>
      )}
    </div>
  );
}
