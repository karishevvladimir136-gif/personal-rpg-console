"use client";

// ENGINE_TOWN_0 Part 1: the agent towns played back on our town renderer, from their records alone. The town map is the
// region renderer at town scale (ENGINE_2D_1/3A, unchanged) — or its painting, or its flat sketch — under the figure
// layer: each citizen a figure at its place at the cycle's end (energy as its ring; a citizen who left, an empty ring at
// its home; on the street while on the way), walking in a straight line from where it stood the cycle before (TWO_HANDS_1's
// walk has not landed). The cycle's words beside the figures, by line or in full; the light of the hour over all of it;
// the money ledger in the corner. A cycle a second; pause; scrub. Nothing is sent anywhere.
// TOWN_12 Part 4: the paired player (`&pair=<on>,<off>`) — two towns side by side on one clock (the same cycle, one Play),
// the cycle's words under each, and between them the one rule they differ by. The stage is shared by both views
// (`TownStage`); a world drawn on its pair's layout says so in its replay file (`layoutSeed`, `painting`).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRegionRenderer, regionRect, type RegionRenderer } from "@/lib/live2d-gl/region-renderer";
import { townViewLayout, TOWN_PLACES, type TownPlaceId } from "@/lib/town-view/layout";
import { townLight, townRegionState, townView, type TownLine, type TownReplay, type TownView } from "@/lib/town-view/frame";
import s from "./town-player.module.css";

export type TownWorldLink = { id: string; label: string };
export type TownPairLink = { on: string; off: string; label: string };
export type TownMode = "map" | "painting" | "sketch";
/** The one rule a pair differs by (TOWN_12). */
export const ONE_RULE_APART = "one rule apart: a move costs energy and a turn across town";

const KIND_WORD: Record<TownLine["kind"], string> = { say: "says", post: "posts", propose: "proposes", amend: "amends", object: "objects", leave: "leaves", outside: "writes outside" };
const ease = (p: number) => (p <= 0 ? 0 : p >= 0.6 ? 1 : 0.5 - Math.cos((p / 0.6) * Math.PI) / 2);
const firstLine = (text: string, max = 110) => {
  const one = text.replace(/\s+/g, " ").trim();
  const sentence = /^(.{20,}?[.!?…])(\s|$)/.exec(one)?.[1] ?? one;
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
};
const homeColour = (home: string) => (home === "north_house" ? "#d9a54a" : "#8fb3c9");
/** The layout a replay is drawn on: its own seed (an «on» world drawn on its twin's town), else the world's name. */
const layoutSeedOf = (replay: TownReplay | null, world: string) => replay?.layoutSeed ?? world;
const paintingOf = (replay: TownReplay | null, world: string) => replay?.painting ?? world;

function useReplay(world: string) {
  const [replay, setReplay] = useState<TownReplay | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/preview/town/${world}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${world}: HTTP ${r.status}`)))).then((value: TownReplay) => { if (live) setReplay(value); })
      .catch((error) => live && setFailed(String(error)));
    return () => { live = false; };
  }, [world]);
  return { replay, failed };
}

/** The town at cycle `k` (+ `p`, the part of the walk from the cycle before): the map or its painting, the figures, the
 * words beside the places (`wordsBeside`), the light and the corner. Reports what it drew (`onDrawn`). */
export function TownStage({ world, replay, k, p, mode, words, bare = false, wordsBeside = true, compact = false, still = false, className = "", onDrawn, onPainting }: {
  world: string; replay: TownReplay | null; k: number; p: number; mode: TownMode; words: "line" | "full"; bare?: boolean; wordsBeside?: boolean; className?: string;
  /** A small stage (a pane of a pair): each place's state word cut to a few words. */
  compact?: boolean;
  /** A capture: the map drawn once and held (its light shimmer stopped), so a frame costs no WebGL work. */
  still?: boolean;
  onDrawn?: (key: string) => void; onPainting?: (state: "yes" | "no") => void;
}) {
  const [painting, setPainting] = useState<"unknown" | "yes" | "no">("unknown");
  const [heights, setHeights] = useState<Record<string, number>>({});
  const seed = layoutSeedOf(replay, world), paintingFile = paintingOf(replay, world);
  const layout = useMemo(() => townViewLayout(seed), [seed]);
  useEffect(() => {
    if (!replay) return;
    let live = true;
    const image = new Image();
    image.onload = () => { if (live) { setPainting("yes"); onPainting?.("yes"); } };
    image.onerror = () => { if (live) { setPainting("no"); onPainting?.("no"); } };
    image.src = `/preview/town/${paintingFile}-painting.jpg`;
    return () => { live = false; };
  }, [replay, paintingFile]); // eslint-disable-line react-hooks/exhaustive-deps -- the callback is a report, not an input
  const view: TownView | null = useMemo(() => (replay ? townView(replay, replay.frames[k - 1], layout) : null), [replay, k, layout]);
  const before: TownView | null = useMemo(() => (replay && k > 1 ? townView(replay, replay.frames[k - 2], layout) : null), [replay, k, layout]);

  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<RegionRenderer | null>(null);
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight, dpr: window.devicePixelRatio || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const showMap = mode !== "painting" || painting === "no";
  const [glFailed, setGlFailed] = useState(false);
  const ready = Boolean(replay);
  useEffect(() => {
    // the layout is known once the replay is (its own seed may not be the world's name): drawn then, on a canvas of its own
    if (!canvas.current || !showMap || !ready) return;
    let made: RegionRenderer | null = null;
    try { made = createRegionRenderer(canvas.current, { sketch: mode === "sketch", preserve: true }); } catch (error) { console.error(error); }
    if (!made) { queueMicrotask(() => setGlFailed(true)); return; }
    renderer.current = made;
    made.setState(townRegionState(layout, seed));
    let frame = 0, acked: string | null = null, lastDraw = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - lastDraw < 48) return;
      lastDraw = now;
      const key = made.frame(mode === "sketch" || still ? 0 : (now - start) / 1000);
      if (key && key !== acked) { acked = key; onDrawn?.(key); }
      if (still && key) cancelAnimationFrame(frame);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.destroy(); renderer.current = null; };
  }, [layout, seed, mode, showMap, ready, still]); // eslint-disable-line react-hooks/exhaustive-deps -- the callback is a report, not an input
  const rect = useMemo(() => (size ? regionRect(size.w, size.h, size.dpr) : null), [size]);
  useEffect(() => { if (rect) renderer.current?.setRect(rect); }, [rect, showMap, mode, ready, seed]);
  const css = (u: number, v: number) => (rect ? { left: (rect.x + u * rect.w) / rect.dpr, top: (rect.y + v * rect.h) / rect.dpr } : { left: 0, top: 0 });
  const box = rect ? { left: rect.x / rect.dpr, top: rect.y / rect.dpr, width: rect.w / rect.dpr, height: rect.h / rect.dpr } : null;

  const light = townLight(k);
  const scale = rect ? rect.w / rect.dpr / 320 : 1;
  const figureSize = Math.max(16, Math.min(30, 7 * scale));
  const speakersAt = new Map<string, TownLine[]>();
  // by where each line was said (a citizen who then set out across the town said it before it left)
  for (const line of wordsBeside ? view?.lines ?? [] : []) speakersAt.set(line.at, [...(speakersAt.get(line.at) ?? []), line]);
  // the blocks' real heights, measured after they are drawn, place them the second time without overlap
  const measureKey = `${k}:${words}:${box?.width ?? 0}:${[...speakersAt.keys()].join(",")}`;
  useLayoutEffect(() => {
    const stage = wrap.current;
    if (!stage) return;
    const next: Record<string, number> = {};
    for (const node of stage.querySelectorAll<HTMLOListElement>("ol[data-words]")) next[`${k}:${node.dataset.words}:${words}`] = node.offsetHeight;
    if (Object.entries(next).some(([key, h]) => heights[key] !== h)) queueMicrotask(() => setHeights((old) => ({ ...old, ...next })));
  }, [measureKey]); // eslint-disable-line react-hooks/exhaustive-deps -- measured once per cycle, words mode and width
  const nameOf = (id: string) => replay?.citizens.find((row) => row.id === id)?.name ?? id;
  // the words beside the town: a column each side (the fields round the built-up area), each place's lines in one block
  // level with the place where they fit, a leader line from the block to the place
  const blocks: { place: string; lines: TownLine[]; show: number; left: number; top: number; width: number; anchorX: number; anchorY: number; edgeX: number }[] = [];
  if (box && view) {
    const width = Math.max(150, Math.min(250, box.width * 0.24)), gap = 6;
    const lineHeight = 14;
    const spotOfPlace = (id: string) => view.places.find((row) => row.id === id) ?? view.places[0];
    for (const side of ["left", "right"] as const) {
      const rows = [...speakersAt.entries()].map(([place, lines]) => {
        const spot = place === "street" ? (() => { const f = view.figures.find((row) => row.state === "on_the_way"); return f ? { x: f.x, y: f.y } : { x: 0.5, y: 0.5 }; })() : spotOfPlace(place);
        return { place, lines, x: spot.x, y: spot.y };
      }).filter((row) => (side === "left" ? row.x < 0.5 : row.x >= 0.5)).sort((a, b) => a.y - b.y);
      let floor = side === "left" ? 52 : 6; // the corner box holds the top left
      for (const row of rows) {
        const show = Math.min(row.lines.length, words === "full" ? 3 : 5);
        const chars = Math.max(20, width / 5.4);
        const estimate = 24 + row.lines.slice(-show).reduce((sum, line) => sum + Math.ceil((nameOf(line.by).length + 14 + Math.min(words === "full" ? 600 : 94, line.text.length)) / chars) * lineHeight, 0) + (row.lines.length > show ? lineHeight * 2 : 0);
        const height = heights[`${k}:${row.place}:${words}`] ?? Math.min(words === "full" ? 300 : 999, estimate);
        const want = row.y * box.height - height / 2;
        const top = Math.max(floor, Math.min(box.height - height - 6, want));
        floor = top + height + gap;
        const left = side === "left" ? 6 : box.width - width - 6;
        blocks.push({ place: row.place, lines: row.lines, show, left, top, width, anchorX: row.x * box.width, anchorY: row.y * box.height, edgeX: side === "left" ? left + width : left });
      }
    }
  }
  if (glFailed) return <div className={`${s.stage} ${className}`}><p className={s.fail}>WebGL2 is not available in this browser.</p></div>;

  return (
    <div className={`${s.stage} ${className}`} ref={wrap} data-stage={world} data-painting={painting} data-mode={showMap ? mode : "painting"}>
      {showMap ? <canvas key={`${seed}:${mode}`} ref={canvas} className={s.canvas} /> : box && (
        // eslint-disable-next-line @next/next/no-img-element -- the painting is a static preview file drawn under the figure layer at the map's frame
        <img className={s.painting} src={`/preview/town/${paintingFile}-painting.jpg`} alt={`The painted town of ${paintingFile}`} style={box} />
      )}
      {!bare && box && <div className={s.light} style={{ ...box, background: light.tint, opacity: Math.max(0, Math.min(0.7, light.alpha)) }} data-time={light.time} />}
      {!bare && view && rect && view.places.map((place) => {
        const at = css(place.x, place.y);
        return (
          <div key={place.id} className={s.place} style={{ left: at.left, top: at.top + (place.id === "square" ? -6 : 9) * scale }} data-place={place.id}>
            <b>{TOWN_PLACES[place.id as TownPlaceId]}</b>
            <span>{compact && place.state.length > 26 ? `${place.state.slice(0, 25).trimEnd()}…` : place.state}</span>
          </div>
        );
      })}
      {!bare && box && blocks.length > 0 && (
        <svg className={s.leaders} style={box} viewBox={`0 0 ${box.width} ${box.height}`} aria-hidden>
          {blocks.map((row) => <path key={row.place} d={`M ${row.anchorX} ${row.anchorY} L ${row.edgeX} ${row.top + 12}`} />)}
        </svg>
      )}
      {!bare && box && blocks.map((row) => (
        <ol key={row.place}
          className={`${s.words} ${words === "full" ? s.full : ""}`} data-words={row.place}
          style={{ left: box.left + row.left, top: box.top + row.top, width: row.width }}>
          <li className={s.where}>{row.place === "street" ? "on the street" : TOWN_PLACES[row.place as TownPlaceId]}</li>
          {row.lines.slice(-row.show).map((line) => (
            <li key={line.seq}><b>{nameOf(line.by)}</b>{line.kind !== "say" ? <i> {KIND_WORD[line.kind]}{line.proposal ? ` ${line.proposal}` : ""}</i> : null}{line.to ? <i> to {line.to}</i> : null}: {words === "full" ? line.text : `«${firstLine(line.text, 90)}»`}</li>
          ))}
          {row.lines.length > row.show && <li className={s.more}>+ {row.lines.length - row.show} more this cycle (beside the map)</li>}
        </ol>
      ))}
      {!bare && view && rect && view.figures.map((fig) => {
        const old = before?.figures.find((row) => row.id === fig.id);
        const from = old ? { x: old.x, y: old.y } : { x: 0.5, y: 0.5 };
        const e = old ? ease(p) : 1;
        const x = from.x + (fig.x - from.x) * e, y = from.y + (fig.y - from.y) * e;
        const at = css(x, y);
        const r = figureSize / 2 - 2, c = 2 * Math.PI * r;
        const spoke = fig.lines.length > 0;
        return (
          <div key={fig.id} className={`${s.figure} ${fig.state === "left" ? s.left : ""} ${fig.state === "on_the_way" ? s.way : ""} ${spoke ? s.spoke : ""}`}
            style={{ left: at.left, top: at.top, width: figureSize, height: figureSize }} data-figure={fig.id} data-at={fig.at} data-energy={fig.energy}
            title={`${fig.name} — ${fig.state === "left" ? "left the town" : fig.state === "on_the_way" ? "on the way" : TOWN_PLACES[fig.at as TownPlaceId]}; energy ${fig.energy}, credits ${fig.credits}`}>
            <svg viewBox={`0 0 ${figureSize} ${figureSize}`} width={figureSize} height={figureSize} aria-hidden>
              <circle cx={figureSize / 2} cy={figureSize / 2} r={r} fill={fig.state === "left" ? "none" : "#1d1a17"} stroke="#3a332b" strokeWidth={2} />
              {fig.state !== "left" && <circle cx={figureSize / 2} cy={figureSize / 2} r={r} fill="none" stroke={homeColour(fig.home)} strokeWidth={2.4}
                strokeDasharray={`${(c * Math.max(0, Math.min(100, fig.energy))) / 100} ${c}`} transform={`rotate(-90 ${figureSize / 2} ${figureSize / 2})`} />}
              {fig.state === "left" && <circle cx={figureSize / 2} cy={figureSize / 2} r={r} fill="none" stroke="#8a8174" strokeWidth={1.5} strokeDasharray="3 3" />}
            </svg>
            <span className={s.initials}>{fig.initials}</span>
          </div>
        );
      })}
      {!bare && view && box && (
        <div className={s.corner} style={{ left: box.left + 8, top: box.top + 8 }}>
          <b>Cycle {k}{view.partial ? " (stopped)" : ""}</b> · day {light.day} · hour {light.hour} ({light.clock})
          <br />ledger <b data-ledger>${(view.usd ?? 0).toFixed(2)}</b> · bank {view.bank} credits
        </div>
      )}
    </div>
  );
}

/** The playback clock: a cycle a second (× speed), the walk the first 60 % of the cycle; the capture's seek. */
function useClock(cycles: number, ready: boolean, initialPlay: boolean, initialSpeed: number) {
  const [t, setT] = useState(1.99);
  const [playing, setPlaying] = useState(initialPlay);
  const [speed, setSpeed] = useState(initialSpeed);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing || !ready) { last.current = null; return; }
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last.current === null ? 0 : (now - last.current) / 1000;
      last.current = now;
      setT((value) => { const next = value + dt * speed; if (next >= cycles + 0.999) { setPlaying(false); return cycles + 0.99; } return next; });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, ready, speed, cycles]);
  const seek = useCallback((value: number) => { setPlaying(false); setT(value); }, []);
  useEffect(() => { (window as unknown as { __townSeek?: (v: number) => void }).__townSeek = seek; }, [seek]);
  return { t, setT, playing, setPlaying, speed, setSpeed, seek };
}

function Controls({ k, cycles, clock, mode, setMode, words, setWords, painting }: {
  k: number; cycles: number; clock: ReturnType<typeof useClock>; mode: TownMode; setMode: (m: TownMode) => void; words: "line" | "full"; setWords: (w: "line" | "full") => void; painting: "unknown" | "yes" | "no";
}) {
  return (
    <div className={s.controls}>
      <button type="button" onClick={() => { if (k >= cycles) clock.setT(1); clock.setPlaying((v) => !v); }} data-control="play">{clock.playing ? "Pause" : "Play"}</button>
      <button type="button" onClick={() => clock.seek(Math.max(1, k - 1) + 0.99)} aria-label="Previous cycle">‹</button>
      <button type="button" onClick={() => clock.seek(Math.min(cycles, k + 1) + 0.99)} aria-label="Next cycle">›</button>
      <label>Speed <select value={clock.speed} onChange={(event) => clock.setSpeed(Number(event.target.value))}>{[0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v}×</option>)}</select></label>
      <input type="range" min={1} max={cycles} value={k} onChange={(event) => clock.seek(Number(event.target.value) + 0.99)} aria-label="Cycle" data-control="scrub" />
      <div className={s.modes}>
        {(["map", "painting", "sketch"] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} disabled={m === "painting" && painting === "no"}>{m}</button>)}
        {(["line", "full"] as const).map((w) => <button key={w} type="button" aria-pressed={words === w} onClick={() => setWords(w)}>words: {w === "line" ? "by line" : "in full"}</button>)}
      </div>
    </div>
  );
}

export function TownPlayer({ worlds, pairs = [], world, initialCycle, mode: initialMode, play: initialPlay, speed: initialSpeed, words: initialWords, capture, bare = false }: {
  worlds: TownWorldLink[]; pairs?: TownPairLink[]; world: string; initialCycle: number | null; mode: TownMode; play: boolean; speed: number; words: "line" | "full"; capture: boolean;
  /** The town alone (no figures, words, light or corner): the sketch the painter is given. */
  bare?: boolean;
}) {
  const { replay, failed } = useReplay(world);
  const [mode, setMode] = useState<TownMode>(initialMode);
  const [words, setWords] = useState<"line" | "full">(initialWords);
  const [painting, setPainting] = useState<"unknown" | "yes" | "no">("unknown");
  const [drawn, setDrawn] = useState<string | null>(null);
  const cycles = replay?.cycles ?? 1;
  const clock = useClock(cycles, Boolean(replay), initialPlay, initialSpeed);
  const { setT } = clock;
  useEffect(() => { if (replay) setT(Math.max(1, Math.min(replay.cycles, initialCycle ?? 1)) + 0.99); }, [replay, initialCycle, setT]);
  const k = Math.max(1, Math.min(cycles, Math.floor(clock.t)));
  const p = Math.min(1, clock.t - k);
  const view: TownView | null = useMemo(() => (replay ? townView(replay, replay.frames[k - 1], townViewLayout(layoutSeedOf(replay, world))) : null), [replay, k, world]);
  if (failed) return <main className={s.page}><p className={s.fail}>Town preview: {failed}</p></main>;
  const label = replay?.label ?? world;
  const nameOf = (id: string) => replay?.citizens.find((row) => row.id === id)?.name ?? id;
  const showMap = mode !== "painting" || painting === "no";
  return (
    <main className={`${s.page} ${capture ? s.capture : ""}`} data-world={world} data-cycle={k} data-ready={replay ? "yes" : ""} data-drawn={drawn ?? ""} data-mode={showMap ? mode : "painting"} data-painting={painting}>
      {!capture && (
        <header className={s.head}>
          <h1>The town, replayed · {label}</h1>
          <nav className={s.worlds} aria-label="Worlds">
            {worlds.map((row) => <a key={row.id} href={`?set=town&world=${row.id}&mode=${mode}`} aria-current={row.id === world ? "page" : undefined}>{row.label}</a>)}
          </nav>
          {pairs.length > 0 && (
            <nav className={s.worlds} aria-label="Pairs">
              {pairs.map((row) => <a key={`${row.on},${row.off}`} href={`?set=town&pair=${row.on},${row.off}&mode=${mode}`}>{row.label}</a>)}
            </nav>
          )}
        </header>
      )}
      <section className={s.body}>
        <TownStage world={world} replay={replay} k={k} p={p} mode={mode} words={words} bare={bare} onDrawn={setDrawn} onPainting={setPainting} />
        {!capture && (
          <aside className={s.side}>
            <Controls k={k} cycles={cycles} clock={clock} mode={mode} setMode={setMode} words={words} setWords={setWords} painting={painting} />
            <h2>Cycle {k}: what was said</h2>
            <ol className={s.log} data-testid="cycle-words">
              {(view?.lines ?? []).map((line) => (
                <li key={line.seq}><b>{nameOf(line.by)}</b> <i>{KIND_WORD[line.kind]}{line.proposal ? ` ${line.proposal}` : ""}{line.to ? ` to ${line.to}` : ""} at {TOWN_PLACES[line.at as TownPlaceId] ?? line.at}</i>: {words === "full" ? line.text : `«${firstLine(line.text, 160)}»`}</li>
              ))}
              {view && !view.lines.length && <li className={s.quiet}>Nobody spoke, posted or proposed in this cycle.</li>}
            </ol>
            <h2>The record cannot show</h2>
            <p className={s.note}>Where a citizen stood inside a place, what the café or the gathering looked like, who sat where: the record holds a place per citizen and the words, nothing more. The figures stand round the place; the words carry the rest. Where the eight places lie is the renderer&apos;s invention, seeded by the world&apos;s name.</p>
          </aside>
        )}
      </section>
    </main>
  );
}

/** One pane of a pair: its heading, its town, and the cycle's words under it (the film's captions). */
function PairPane({ world, replay, t, mode, side, captionLines, still }: { world: string; replay: TownReplay | null; t: number; mode: TownMode; side: "on" | "off"; captionLines: number; still: boolean }) {
  const cycles = replay?.cycles ?? 1;
  const k = Math.max(1, Math.min(cycles, Math.floor(t)));
  const p = Math.floor(t) > cycles ? 1 : Math.min(1, t - k);
  const seed = layoutSeedOf(replay, world);
  const view = useMemo(() => (replay ? townView(replay, replay.frames[k - 1], townViewLayout(seed)) : null), [replay, k, seed]);
  const [drawn, setDrawn] = useState<string | null>(null);
  const nameOf = (id: string) => replay?.citizens.find((row) => row.id === id)?.name ?? id;
  const lines = view?.lines ?? [];
  const shown = lines.slice(0, captionLines);
  return (
    <section className={s.pane} data-pane={side} data-world={world} data-cycle={k} data-drawn={drawn ?? ""} data-ready={replay ? "yes" : ""}>
      <h2 className={s.paneHead}><b>{side === "on" ? "distance on" : "distance off"}</b> · {replay?.label ?? world}{Math.floor(t) > cycles ? ` (ended at c${cycles})` : ""}</h2>
      <TownStage world={world} replay={replay} k={k} p={p} mode={mode} words="line" wordsBeside={false} compact still={still} className={s.paneStage} onDrawn={setDrawn} />
      <ol className={s.captions} data-captions={side}>
        {shown.map((line) => (
          <li key={line.seq}><b>{nameOf(line.by)}</b>{line.kind !== "say" ? <i> {KIND_WORD[line.kind]}{line.proposal ? ` ${line.proposal}` : ""}</i> : null}{line.to ? <i> to {line.to}</i> : null} <i>at {line.at === "street" ? "the street" : TOWN_PLACES[line.at as TownPlaceId] ?? line.at}</i>: «{firstLine(line.text, 120)}»</li>
        ))}
        {lines.length > shown.length && <li className={s.more}>+ {lines.length - shown.length} more this cycle</li>}
        {view && !lines.length && <li className={s.quiet}>Nobody spoke, posted or proposed in this cycle.</li>}
      </ol>
    </section>
  );
}

/** TOWN_12 Part 4: two towns side by side, the same cycle, the same clock, one Play. */
export function TownPair({ pairs, on, off, title, initialCycle, mode: initialMode, play: initialPlay, speed: initialSpeed, capture }: {
  pairs: TownPairLink[]; on: string; off: string; title: string; initialCycle: number | null; mode: TownMode; play: boolean; speed: number; capture: boolean;
}) {
  const a = useReplay(on), b = useReplay(off);
  const [mode, setMode] = useState<TownMode>(initialMode);
  const [words, setWords] = useState<"line" | "full">("line");
  const ready = Boolean(a.replay && b.replay);
  const cycles = Math.max(a.replay?.cycles ?? 1, b.replay?.cycles ?? 1);
  const clock = useClock(cycles, ready, initialPlay, initialSpeed);
  const { setT } = clock;
  useEffect(() => { if (ready) setT(Math.max(1, Math.min(cycles, initialCycle ?? 1)) + 0.99); }, [ready, cycles, initialCycle, setT]);
  const k = Math.max(1, Math.min(cycles, Math.floor(clock.t)));
  const light = townLight(k);
  const failed = a.failed ?? b.failed;
  if (failed) return <main className={s.page}><p className={s.fail}>Town preview: {failed}</p></main>;
  return (
    <main className={`${s.page} ${s.pairPage} ${capture ? s.pairCapture : ""}`} data-pair={`${on},${off}`} data-cycle={k} data-ready={ready ? "yes" : ""} data-mode={mode}>
      <header className={s.head}>
        <h1>The same week twice · {title} · day {light.day}, cycle {k}</h1>
        {!capture && (
          <nav className={s.worlds} aria-label="Pairs">
            {pairs.map((row) => <a key={`${row.on},${row.off}`} href={`?set=town&pair=${row.on},${row.off}&mode=${mode}`} aria-current={row.on === on && row.off === off ? "page" : undefined}>{row.label}</a>)}
          </nav>
        )}
      </header>
      <div className={s.apartRow}><span className={s.apart} data-testid="one-rule-apart">{ONE_RULE_APART}</span></div>
      <div className={s.panes}>
        <PairPane world={on} replay={a.replay} t={clock.t} mode={mode} side="on" captionLines={capture ? 7 : 8} still={capture} />
        <div className={s.divider} aria-hidden />
        <PairPane world={off} replay={b.replay} t={clock.t} mode={mode} side="off" captionLines={capture ? 7 : 8} still={capture} />
      </div>
      {!capture && <Controls k={k} cycles={cycles} clock={clock} mode={mode} setMode={setMode} words={words} setWords={setWords} painting="unknown" />}
    </main>
  );
}
