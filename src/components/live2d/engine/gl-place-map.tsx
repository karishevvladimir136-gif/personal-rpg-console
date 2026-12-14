"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { paintingBand, placeDiscPx, type PlaceTopDown } from "@/lib/live2d-gl/place-top-down";
import { battleFieldKey, withBattlePainting, type BattlePainting } from "@/lib/live2d/engine/battle-state";
import { plateName } from "@/lib/map/plates";
import { lightBearer } from "@/lib/gameplay/things-in-sight";
import type { PlaceThing } from "@/lib/live2d-gl/sight-things";
import { battleCellAt, battleWalkCells, startWalk, walkAt, type Walk } from "@/lib/live2d/engine/walk";
import type { BattleHover, MapDisc, MapHotspot } from "./gl-battle-map";
import s from "./gl-battle-screen.module.css";

const GlBattleMap = dynamic(() => import("./gl-battle-map"), { ssr: false });

// VIEWS_1 Part 1: the Map tab — the place the party stands in, from above, on the fight's own top-down renderer (the grid,
// its rulers and zoom; no turn order, no action bar). The people are discs on their cells; a click on a hotspot's cells
// is the scene's own words for it; the hover says «(x, y) · name». When a person's cell changes, their disc walks there
// cell by cell along the free path (TWO_HANDS_1's walk, a quarter second a cell; reduced motion: no walk).

type DiscWalk = { walk: Walk; ref: string };
const reducedMotion = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The discs as they stand now: the record's cells, or — while a walk plays — the walk's cell. */
function useDiscWalks(place: PlaceTopDown): MapDisc[] {
  const [walks, setWalks] = useState<DiscWalk[]>([]);
  const [now, setNow] = useState(0);
  const last = useRef<Map<string, { x: number; y: number }> | null>(null);
  useEffect(() => {
    const before = last.current;
    last.current = new Map(place.tokens.map((row) => [row.ref, { x: row.x, y: row.y }]));
    if (!before) return;
    const started = Date.now();
    const next: DiscWalk[] = [];
    for (const token of place.tokens) {
      const from = before.get(token.ref);
      if (!from || (from.x === token.x && from.y === token.y)) continue;
      const others = place.tokens.filter((row) => row.ref !== token.ref).map((row) => ({ ...row, id: row.ref }));
      const cells = battleWalkCells({ grid: place.state.grid, features: place.state.features, tokens: others }, token.ref, from, { x: token.x, y: token.y });
      next.push({ ref: token.ref, walk: startWalk({ scale: "battle", from: `${from.x},${from.y}`, to: `${token.x},${token.y}`, now: started, cells, reducedMotion: reducedMotion() }) });
    }
    if (next.length) queueMicrotask(() => { setWalks(next); setNow(started); });
  }, [place]);
  useEffect(() => {
    if (!walks.length) return;
    let frame = 0, lastTick = 0;
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (time - lastTick < 45) return;
      lastTick = time;
      const at = Date.now();
      setNow(at);
      if (walks.every((row) => walkAt(row.walk, at, "arrived").phase === "arrived")) setWalks([]);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [walks]);
  return useMemo(() => place.tokens.map((row): MapDisc => {
    const walking = walks.find((item) => item.ref === row.ref);
    const cell = walking?.walk.cells ? battleCellAt(walking.walk.cells, walkAt(walking.walk, now, "arrived").share) : { x: row.x, y: row.y };
    return { ref: row.ref, name: row.name, initials: row.initials, side: row.side, hero: row.hero, x: cell.x, y: cell.y, portrait: row.portrait, cutout: row.cutout ?? null, walking: !!walking && (cell.x !== row.x || cell.y !== row.y) };
  }), [place.tokens, walks, now]);
}

/** FIX_FROM_FLAGS_1 Part 2 (flag 6): the place's painting under the grid — its floor band (paintingBand), cut to the grid's
 * cells (64 px a cell), handed to the renderer as the field's painting: it replaces the tile board (the ground, the brick
 * walls, the crate glyphs) once it loads; the grid stays as quiet lines, the names as plates, the people as tokens. */
function usePaintingUnder(picture: { url: string; width: number; height: number } | null | undefined, place: PlaceTopDown): BattlePainting | null {
  const [made, setMade] = useState<{ for: string; painting: BattlePainting } | null>(null);
  const fieldKey = battleFieldKey(place.state);
  const band = paintingBand(place);
  const want = picture ? `${picture.url}|${fieldKey}|${band.y0.toFixed(4)}` : null;
  useEffect(() => {
    if (!picture || !want) return;
    let alive = true, url: string | null = null;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (!alive) return;
      const cols = place.state.grid.cols, rows = place.state.grid.rows, cell = 64;
      const canvas = document.createElement("canvas");
      canvas.width = cols * cell; canvas.height = rows * cell;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const sy = band.y0 * image.naturalHeight, sh = (band.y1 - band.y0) * image.naturalHeight;
      ctx.drawImage(image, 0, sy, image.naturalWidth, sh, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setMade({ for: want, painting: { url, width: canvas.width, height: canvas.height, key: fieldKey } });
      }, "image/png");
    };
    image.src = picture.url;
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
    // the band and the grid are read through `want` (the picture, the field and the band)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);
  return made && made.for === want ? made.painting : null;
}

export default function GlPlaceMap({ place, sceneKey, onReady, onDrawn, onIntent, compact = false, things: observations = null, painting = null, inspect, highlight, onFocusCell }: {
  inspect?: (key: string | null) => void;
  highlight?: string | null;
  onFocusCell?: (key: string | null) => void;
  place: PlaceTopDown;
  /** FIX_FROM_FLAGS_1 Part 2 (flag 6): the place's painting (the scene's), drawn under the grid when there is one. */
  painting?: { url: string; width: number; height: number } | null;
  /** MAPS_2 Part 3: the latest turn's things in sight on their cells (sight-things.ts); they come and go with the turns. */
  things?: readonly PlaceThing[] | null;
  /** The Story rail's copy: smaller discs (placeDiscPx). */
  compact?: boolean;
  /** The scene state's key: a hotspot click is that state's intent (the surface accepts it against the scene). */
  sceneKey: string;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
}) {
  const ru = place.state.language === "ru";
  const [hover, setHover] = useState<BattleHover | null>(null);
  const standing = useDiscWalks(place);
  // In Story the public bearer already has a token. The plan should not invent a second
  // pool of light on the nearest free cell. A dropped lamp uses its own bearing again.
  const carried = new Map<string, string>();
  for (const thing of observations ?? []) {
    if (!inspect || thing.kind !== "light" || !thing.carriedBy) continue;
    const bearer = lightBearer(place.tokens, thing.carriedBy);
    if (bearer?.entityId) carried.set(thing.key, bearer.ref);
  }
  const lit = new Set(carried.values());
  const discs = lit.size ? standing.map((disc) => lit.has(disc.ref) ? { ...disc, lit: true } : disc) : standing;
  const things = lit.size ? observations?.filter((thing) => !carried.has(thing.key)) : observations;
  const hotspots: MapHotspot[] = place.hotspots;
  const [overlap, setOverlap] = useState<{ place: string; keys: string[] } | null>(null);
  const targets = [
    ...place.tokens.map((t) => ({ key: t.hotspot ?? t.entityId ?? t.ref, name: t.name, cells: [[t.x,t.y]] })),
    ...(things ?? []).map((t) => ({ key: t.key, name: t.name, cells: [[t.x,t.y]] })),
    ...hotspots.map((t) => ({ key: t.key, name: t.label, cells: t.cells })),
  ];
  const at = (x: number, y: number) => [...new Set(targets.filter((t) => t.cells.some(([a,b]) => a === x && b === y)).map((t) => t.key))];
  const holder = highlight ? place.tokens.find((t) => t.ref === carried.get(highlight)) : undefined;
  const chosen = holder ? [holder.x, holder.y] : targets.find((t) => t.key === highlight)?.cells[0];
  const options = overlap?.place === place.key ? targets.filter((t, i) => overlap.keys.includes(t.key) && targets.findIndex((a) => a.key === t.key) === i) : [];
  const under = usePaintingUnder(painting, place);
  const state = useMemo(() => withBattlePainting(place.state, under), [place.state, under]);
  // FIX_FROM_FLAGS_1 Part 2 (flag 8): every named thing of the place in a list beside the map — its plate's name and its
  // full line (the map carries only the plates)
  const [listOpen, setListOpen] = useState(false);
  const named = useMemo(() => {
    const rows = [...place.hotspots.map((row) => ({ key: row.key, text: row.label })), ...place.labels.map((row) => ({ key: row.key, text: row.text })),
      ...place.state.features.filter((row) => row.label && row.kind !== "light").map((row) => ({ key: row.key, text: row.label }))];
    const seen = new Set<string>();
    return rows.filter((row) => { const id = row.text.trim().toLocaleLowerCase(); if (!id || seen.has(id)) return false; seen.add(id); return true; });
  }, [place]);
  return (
    // one row (no initiative row above, no bar below): the grid takes the whole pane
    <div className={s.screen} data-compact="1" data-mode="place" data-testid="place-map" data-place-key={place.key} data-under={under ? "painting" : "board"} data-tokens-on-cells={JSON.stringify(place.tokens.map((row) => [row.ref, row.x, row.y, row.placedBy]))}
      data-in-sight={JSON.stringify((observations ?? []).map((row) => [row.name, row.kind, row.x, row.y]))}>
      <div className={s.stage}>
        <GlBattleMap state={state} onReady={onReady} onDrawn={onDrawn} onIntent={() => {}} onHover={(row) => { setHover(row); onFocusCell?.(row ? at(row.x, row.y)[0] ?? null : null); }}
          markedCell={chosen ? { x: chosen[0], y: chosen[1] } : null}
          onMapCell={inspect ? (x, y) => {
            const keys = at(x,y);
            setOverlap(keys.length > 1 ? { place: place.key, keys } : null);
            inspect(keys.length === 1 ? keys[0] : null);
          } : undefined} discs={discs} discPx={placeDiscPx(compact)} hotspots={hotspots} extraLabels={place.labels} things={things}
          onHotspot={(spot) => onIntent({ key: sceneKey, text: spot.intent })} />
        {inspect && options.length > 1 && <div className={s.targetPicker} role="group" aria-label={ru ? "Выбери цель" : "Choose target"}>
          {options.map((t) => <button type="button" key={t.key} onClick={() => { inspect(t.key); setOverlap(null); }}>{t.name}</button>)}
          <button type="button" aria-label={ru ? "Закрыть" : "Close"} onClick={() => setOverlap(null)}>×</button>
        </div>}
        {hover && <div className={s.hover} data-testid="hover-cell" data-cell={`${hover.x},${hover.y}`}>({hover.x}, {hover.y}){hover.name && <> · <span data-testid="hover-name">{hover.name}</span></>}</div>}
        {!place.tokens.length && <div className={s.splitNote} role="status">{ru ? "Здесь никого нет." : "Nobody here."}</div>}
        {!inspect && named.length > 0 && (
          <div className={s.thingList} data-open={listOpen ? "1" : "0"} data-testid="place-things">
            <button type="button" className={s.thingListToggle} aria-expanded={listOpen} onClick={() => setListOpen((open) => !open)}
              title={ru ? "Всё названное здесь" : "Everything named here"}>{ru ? "Здесь" : "Here"} · {named.length}</button>
            {listOpen && (
              <ul>
                {named.map((row) => <li key={row.key}><b>{plateName(row.text, ru ? "ru" : "en")}</b>{row.text.trim() !== plateName(row.text, ru ? "ru" : "en") && <span> — {row.text}</span>}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
