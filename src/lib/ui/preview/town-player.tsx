"use client";

// ENGINE_TOWN_0 Part 1: the agent towns played back on our town renderer, from their records alone. The town map is the
// region renderer at town scale (ENGINE_2D_1/3A, unchanged) — or its painting, or its flat sketch — under the figure
// layer: each citizen a figure at its place at the cycle's end (energy as its ring; a citizen who left, an empty ring at
// its home; on the street while on the way), walking in a straight line from where it stood the cycle before (TWO_HANDS_1's
// walk has not landed). The cycle's words beside the figures, by line or in full; the light of the hour over all of it;
// the money ledger in the corner. A cycle a second; pause; scrub. Nothing is sent anywhere.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRegionRenderer, regionRect, type RegionRenderer } from "@/lib/live2d-gl/region-renderer";
import { townViewLayout, TOWN_PLACES, type TownPlaceId } from "@/lib/town-view/layout";
import { townLight, townRegionState, townView, type TownLine, type TownReplay, type TownView } from "@/lib/town-view/frame";
import s from "./town-player.module.css";

export type TownWorldLink = { id: string; label: string };
export type TownMode = "map" | "painting" | "sketch";

const KIND_WORD: Record<TownLine["kind"], string> = { say: "says", post: "posts", propose: "proposes", amend: "amends", object: "objects", leave: "leaves", outside: "writes outside" };
const ease = (p: number) => (p <= 0 ? 0 : p >= 0.6 ? 1 : 0.5 - Math.cos((p / 0.6) * Math.PI) / 2);
const firstLine = (text: string, max = 110) => {
  const one = text.replace(/\s+/g, " ").trim();
  const sentence = /^(.{20,}?[.!?…])(\s|$)/.exec(one)?.[1] ?? one;
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
};
const homeColour = (home: string) => (home === "north_house" ? "#d9a54a" : "#8fb3c9");

export function TownPlayer({ worlds, world, initialCycle, mode: initialMode, play: initialPlay, speed: initialSpeed, words: initialWords, capture, bare = false }: {
  worlds: TownWorldLink[]; world: string; initialCycle: number | null; mode: TownMode; play: boolean; speed: number; words: "line" | "full"; capture: boolean;
  /** The town alone (no figures, words, light or corner): the sketch the painter is given. */
  bare?: boolean;
}) {
  const [replay, setReplay] = useState<TownReplay | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [t, setT] = useState(1.99);
  const [playing, setPlaying] = useState(initialPlay);
  const [speed, setSpeed] = useState(initialSpeed);
  const [mode, setMode] = useState<TownMode>(initialMode);
  const [words, setWords] = useState<"line" | "full">(initialWords);
  const [painting, setPainting] = useState<"unknown" | "yes" | "no">("unknown");
  const [drawn, setDrawn] = useState<string | null>(null);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const layout = useMemo(() => townViewLayout(world), [world]);

  useEffect(() => {
    let live = true;
    fetch(`/preview/town/${world}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))).then((value: TownReplay) => {
      if (!live) return;
      setReplay(value);
      const start = Math.max(1, Math.min(value.cycles, initialCycle ?? 1));
      setT(start + 0.99);
    }).catch((error) => live && setFailed(String(error)));
    const image = new Image();
    image.onload = () => live && setPainting("yes");
    image.onerror = () => live && setPainting("no");
    image.src = `/preview/town/${world}-painting.jpg`;
    return () => { live = false; };
  }, [world, initialCycle]);

  const cycles = replay?.cycles ?? 1;
  const k = Math.max(1, Math.min(cycles, Math.floor(t)));
  const p = Math.min(1, t - k);
  const view: TownView | null = useMemo(() => (replay ? townView(replay, replay.frames[k - 1], layout) : null), [replay, k, layout]);
  const before: TownView | null = useMemo(() => (replay && k > 1 ? townView(replay, replay.frames[k - 2], layout) : null), [replay, k, layout]);

  // playback: a cycle a second (× speed); the walk takes the first 60 % of the cycle
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing || !replay) { last.current = null; return; }
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last.current === null ? 0 : (now - last.current) / 1000;
      last.current = now;
      setT((value) => { const next = value + dt * speed; if (next >= replay.cycles + 0.999) { setPlaying(false); return replay.cycles + 0.99; } return next; });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, replay, speed]);

  // the capture's seek (scripts/engine-town/shoot.mjs): a float cycle, deterministic
  const seek = useCallback((value: number) => { setPlaying(false); setT(value); }, []);
  useEffect(() => { (window as unknown as { __townSeek?: (v: number) => void }).__townSeek = seek; }, [seek]);

  // the town map on our renderer (map and sketch modes)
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
  useEffect(() => {
    if (!canvas.current || !showMap) return;
    let made: RegionRenderer | null = null;
    try { made = createRegionRenderer(canvas.current, { sketch: mode === "sketch", preserve: true }); } catch (error) { console.error(error); }
    if (!made) { queueMicrotask(() => setFailed("WebGL2 is not available in this browser.")); return; }
    renderer.current = made;
    made.setState(townRegionState(layout, world));
    let frame = 0, acked: string | null = null, lastDraw = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - lastDraw < 48) return;
      lastDraw = now;
      const key = made.frame(mode === "sketch" ? 0 : (now - start) / 1000);
      if (key && key !== acked) { acked = key; setDrawn(key); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.destroy(); renderer.current = null; };
  }, [layout, world, mode, showMap]);
  const rect = useMemo(() => (size ? regionRect(size.w, size.h, size.dpr) : null), [size]);
  useEffect(() => { if (rect) renderer.current?.setRect(rect); }, [rect, showMap, mode]);
  const css = (u: number, v: number) => (rect ? { left: (rect.x + u * rect.w) / rect.dpr, top: (rect.y + v * rect.h) / rect.dpr } : { left: 0, top: 0 });
  const box = rect ? { left: rect.x / rect.dpr, top: rect.y / rect.dpr, width: rect.w / rect.dpr, height: rect.h / rect.dpr } : null;

  const light = townLight(k);
  const alpha = light.alpha;
  const scale = rect ? rect.w / rect.dpr / 320 : 1;
  const figureSize = Math.max(16, Math.min(30, 7 * scale));

  const speakersAt = new Map<string, TownLine[]>();
  for (const line of view?.lines ?? []) {
    const fig = view!.figures.find((row) => row.id === line.by);
    const key = fig?.state === "on_the_way" ? "street" : line.at;
    speakersAt.set(key, [...(speakersAt.get(key) ?? []), line]);
  }
  // the blocks' real heights, measured after they are drawn, place them the second time without overlap
  const measureKey = `${k}:${words}:${box?.width ?? 0}:${[...speakersAt.keys()].join(",")}`;
  useLayoutEffect(() => {
    const stage = wrap.current;
    if (!stage) return;
    const next: Record<string, number> = {};
    for (const node of stage.querySelectorAll<HTMLOListElement>("ol[data-words]")) next[`${k}:${node.dataset.words}:${words}`] = node.offsetHeight;
    if (Object.entries(next).some(([key, h]) => heights[key] !== h)) queueMicrotask(() => setHeights((old) => ({ ...old, ...next })));
  }, [measureKey]); // eslint-disable-line react-hooks/exhaustive-deps -- measured once per cycle, words mode and width
  if (failed) return <main className={s.page}><p className={s.fail}>Town preview: {failed}</p></main>;
  const label = replay?.label ?? world;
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

  return (
    <main className={`${s.page} ${capture ? s.capture : ""}`} data-world={world} data-cycle={k} data-ready={replay ? "yes" : ""} data-drawn={drawn ?? ""} data-mode={showMap ? mode : "painting"} data-painting={painting}>
      {!capture && (
        <header className={s.head}>
          <h1>The town, replayed · {label}</h1>
          <nav className={s.worlds} aria-label="Worlds">
            {worlds.map((row) => <a key={row.id} href={`?set=town&world=${row.id}&mode=${mode}`} aria-current={row.id === world ? "page" : undefined}>{row.label}</a>)}
          </nav>
        </header>
      )}
      <section className={s.body}>
        <div className={s.stage} ref={wrap}>
          {showMap ? <canvas ref={canvas} className={s.canvas} /> : box && (
            // eslint-disable-next-line @next/next/no-img-element -- the painting is a static preview file drawn under the figure layer at the map's frame
            <img className={s.painting} src={`/preview/town/${world}-painting.jpg`} alt={`The painted town of ${world}`} style={box} />
          )}
          {!bare && box && <div className={s.light} style={{ ...box, background: light.tint, opacity: Math.max(0, Math.min(0.7, alpha)) }} data-time={light.time} />}
          {!bare && view && rect && view.places.map((place) => {
            const at = css(place.x, place.y);
            return (
              <div key={place.id} className={s.place} style={{ left: at.left, top: at.top + (place.id === "square" ? -6 : 9) * scale }} data-place={place.id}>
                <b>{TOWN_PLACES[place.id as TownPlaceId]}</b>
                <span>{place.state}</span>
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
        {!capture && (
          <aside className={s.side}>
            <div className={s.controls}>
              <button type="button" onClick={() => { if (k >= cycles) setT(1); setPlaying((v) => !v); }} data-control="play">{playing ? "Pause" : "Play"}</button>
              <button type="button" onClick={() => seek(Math.max(1, k - 1) + 0.99)} aria-label="Previous cycle">‹</button>
              <button type="button" onClick={() => seek(Math.min(cycles, k + 1) + 0.99)} aria-label="Next cycle">›</button>
              <label>Speed <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>{[0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v}×</option>)}</select></label>
              <input type="range" min={1} max={cycles} value={k} onChange={(event) => seek(Number(event.target.value) + 0.99)} aria-label="Cycle" data-control="scrub" />
              <div className={s.modes}>
                {(["map", "painting", "sketch"] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} disabled={m === "painting" && painting === "no"}>{m}</button>)}
                {(["line", "full"] as const).map((w) => <button key={w} type="button" aria-pressed={words === w} onClick={() => setWords(w)}>words: {w === "line" ? "by line" : "in full"}</button>)}
              </div>
            </div>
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
