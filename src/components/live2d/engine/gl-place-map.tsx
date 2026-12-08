"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { placeDiscPx, type PlaceTopDown } from "@/lib/live2d-gl/place-top-down";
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
    return { ref: row.ref, name: row.name, initials: row.initials, side: row.side, hero: row.hero, x: cell.x, y: cell.y, portrait: row.portrait, walking: !!walking && (cell.x !== row.x || cell.y !== row.y) };
  }), [place.tokens, walks, now]);
}

export default function GlPlaceMap({ place, sceneKey, onReady, onDrawn, onIntent, compact = false, things = null }: {
  place: PlaceTopDown;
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
  const discs = useDiscWalks(place);
  const hotspots: MapHotspot[] = place.hotspots;
  return (
    // one row (no initiative row above, no bar below): the grid takes the whole pane
    <div className={s.screen} data-compact="1" data-mode="place" data-testid="place-map" data-place-key={place.key} data-tokens-on-cells={JSON.stringify(place.tokens.map((row) => [row.ref, row.x, row.y, row.placedBy]))}
      data-in-sight={JSON.stringify((things ?? []).map((row) => [row.name, row.kind, row.x, row.y]))}>
      <div className={s.stage}>
        <GlBattleMap state={place.state} onReady={onReady} onDrawn={onDrawn} onIntent={() => {}} onHover={setHover} discs={discs} discPx={placeDiscPx(compact)} hotspots={hotspots} extraLabels={place.labels} things={things}
          onHotspot={(spot) => onIntent({ key: sceneKey, text: spot.intent })} />
        {hover && <div className={s.hover} data-testid="hover-cell" data-cell={`${hover.x},${hover.y}`}>({hover.x}, {hover.y}){hover.name && <> · <span data-testid="hover-name">{hover.name}</span></>}</div>}
        {!place.tokens.length && <div className={s.splitNote} role="status">{ru ? "Здесь никого нет." : "Nobody here."}</div>}
      </div>
    </div>
  );
}
