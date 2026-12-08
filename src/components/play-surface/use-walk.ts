"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import { live2dCrumbs, live2dView, parentChain, regionAnchorOf } from "@/lib/live2d/hierarchy";
import type { EngineBattleState } from "@/lib/live2d/engine/battle-state";
import { battleCellAt, battleWalkCells, refuseWalk, regionTravel, startWalk, townTravel, walkAt, type Verdict, type Walk } from "@/lib/live2d/engine/walk";
import type { SurfaceView } from "./surface-states";

// TWO_HANDS_1 Part 3: the walk on the surface. A «go» sentence sent → the figure sets out at once on the map that holds
// both places (the town's map when both are in one settlement, else the region's) while the DM writes; the record
// decides: the party there → the walk finishes and the place opens; the turn committed and the party still here (a
// short grace for the records to arrive) → the figure walks back. A move the records make without a click walks too (the record has already
// said, so the walk only finishes). In a fight, the hero's token walks its path cell by cell to the recorded cell.

type MapWalk = { walk: Walk; scale: "region" | "town"; anchorId: string | null; destination: string; settledAt: number | null; turnsAtStart: number };
const reducedMotion = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const GRACE_MS = 4000;

/** The map where two places meet and the marks they walk between (a place inside a mark walks from that mark). */
export function walkMapOf(tree: CampaignSnapshot, placements: readonly MapPlacement[], fromId: string, toId: string): { scale: "region" | "town"; anchorId: string | null; from: string; to: string } | null {
  const town = (id: string) => live2dCrumbs(tree, placements, id).filter((row) => row.level === "town" || row.level === "district")[0]?.anchorId ?? null;
  const markIn = (pins: readonly { locationId: string }[], id: string) =>
    pins.find((pin) => pin.locationId === id)?.locationId ?? parentChain(tree, id).find((row) => pins.some((pin) => pin.locationId === row.id))?.id ?? null;
  const a = town(fromId), b = town(toId);
  if (a && a === b) {
    const pins = live2dView(tree, placements, "town", a, null).pins;
    const from = fromId === a ? a : markIn(pins, fromId), to = toId === a ? a : markIn(pins, toId);
    return from && to && from !== to ? { scale: "town", anchorId: a, from, to } : null;
  }
  const anchorId = regionAnchorOf(tree, placements, toId);
  const pins = live2dView(tree, placements, "region", anchorId, null).pins;
  const from = markIn(pins, fromId), to = markIn(pins, toId);
  return from && to && from !== to ? { scale: "region", anchorId, from, to } : null;
}

/** MERGE_PLAY_2B: the battle state's effect queue already holds the hero's walk from that cell to this one. */
export const effectWalks = (battle: EngineBattleState, from: { x: number; y: number }, to: { x: number; y: number }) =>
  (battle.effects ?? []).some((row) => row.kind === "move" && !!row.from && "cell" in row.from && "cell" in row.to
    && row.from.cell[0] === from.x && row.from.cell[1] === from.y && row.to.cell[0] === to.x && row.to.cell[1] === to.y);

export function useWalk(input: { tree: CampaignSnapshot; placements: readonly MapPlacement[]; currentId: string | null; busy: boolean; committed: number; battle: EngineBattleState | null }) {
  const { tree, placements, currentId, busy, committed, battle } = input;
  const [mapWalk, setMapWalk] = useState<MapWalk | null>(null);
  const [now, setNow] = useState(0);
  const previous = useRef({ currentId, committed });
  const inside = (id: string | null, place: string) => !!id && (id === place || parentChain(tree, id).some((row) => row.id === place));

  /** A «go» sentence was sent: the figure sets out at once; the records decide where it ends. */
  const start = (destination: string) => {
    if (!currentId || inside(currentId, destination)) return;
    const map = walkMapOf(tree, placements, currentId, destination);
    if (!map) return;
    const at = Date.now();
    setMapWalk({ walk: startWalk({ scale: map.scale, from: map.from, to: map.to, now: at, reducedMotion: reducedMotion() }), scale: map.scale, anchorId: map.anchorId, destination, settledAt: null, turnsAtStart: committed });
    setNow(at);
  };

  // The records move the party (with or without a click); a new turn is committed (the move's turn is over).
  useEffect(() => {
    const before = previous.current;
    previous.current = { currentId, committed };
    const at = Date.now();
    if (before.currentId !== currentId && before.currentId && currentId) {
      queueMicrotask(() => setMapWalk((walking) => {
        if (walking && inside(currentId, walking.destination)) return walking;
        const map = walkMapOf(tree, placements, before.currentId!, currentId);
        return map ? { walk: startWalk({ scale: map.scale, from: map.from, to: map.to, now: at, reducedMotion: reducedMotion() }), scale: map.scale, anchorId: map.anchorId, destination: currentId, settledAt: at, turnsAtStart: committed } : null;
      }));
      queueMicrotask(() => setNow(at));
    }
    if (!busy) queueMicrotask(() => setMapWalk((walking) => (walking && walking.settledAt === null && committed > walking.turnsAtStart ? { ...walking, settledAt: at } : walking)));
  });

  const verdict: Verdict = !mapWalk ? "pending" : inside(currentId, mapWalk.destination) ? "arrived"
    : busy || mapWalk.settledAt === null || now - mapWalk.settledAt < GRACE_MS ? "pending" : "refused";
  const at = mapWalk ? walkAt(mapWalk.walk, now, verdict) : null;
  useEffect(() => {
    if (!mapWalk || !at) return;
    if (verdict === "refused" && !mapWalk.walk.back) queueMicrotask(() => setMapWalk((walking) => (walking ? { ...walking, walk: refuseWalk(walking.walk, Date.now()) } : walking)));
    if (at.phase === "arrived" || at.phase === "back") queueMicrotask(() => setMapWalk(null));
  }, [mapWalk, at, verdict]);

  // The hero's token in a fight: from its last cell to the recorded one, along the path.
  const [battleWalk, setBattleWalk] = useState<{ walk: Walk; heroId: string } | null>(null);
  const lastHero = useRef<{ fight: string; id: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const hero = battle?.tokens.find((row) => row.hero) ?? null;
    const fight = battle ? `${battle.title}|${battle.grid.cols}x${battle.grid.rows}` : "";
    const last = lastHero.current;
    lastHero.current = hero && battle ? { fight, id: hero.id, x: hero.x, y: hero.y } : null;
    if (!battle || !hero || !last || last.fight !== fight || last.id !== hero.id || (last.x === hero.x && last.y === hero.y)) return;
    // MERGE_PLAY_2B: the turn's effects carry this walk (EFFECTS_1's `move`, played along the same path): one walk, not two
    if (effectWalks(battle, last, hero)) return;
    const cells = battleWalkCells(battle, hero.id, { x: last.x, y: last.y }, { x: hero.x, y: hero.y });
    const started = Date.now();
    queueMicrotask(() => { setBattleWalk({ walk: startWalk({ scale: "battle", from: `${last.x},${last.y}`, to: `${hero.x},${hero.y}`, now: started, cells, reducedMotion: reducedMotion() }), heroId: hero.id }); setNow(started); });
  }, [battle]);
  const battleAt = battleWalk ? walkAt(battleWalk.walk, now, "arrived") : null;
  useEffect(() => { if (battleAt?.phase === "arrived") queueMicrotask(() => setBattleWalk(null)); }, [battleAt]);

  // One frame a little under every 50 ms while anything walks.
  const walking = !!mapWalk || !!battleWalk;
  useEffect(() => {
    if (!walking) return;
    let frame = 0, last = 0;
    const tick = (time: number) => { frame = requestAnimationFrame(tick); if (time - last >= 45) { last = time; setNow(Date.now()); } };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [walking]);

  const view: SurfaceView | null = mapWalk ? { kind: "map", scale: mapWalk.scale, anchorId: mapWalk.anchorId } : null;
  const travel = useMemo(() => {
    if (!mapWalk || !at) return null;
    // waiting at the mark: a small idle — the figure sways a little short of the mark and back
    const share = Math.max(0, at.share - at.idle * 0.03);
    return mapWalk.scale === "region" ? regionTravel(mapWalk.walk, share) : townTravel(mapWalk.walk, share, mapWalk.anchorId ?? "");
  }, [mapWalk, at]);
  const walkedBattle = useMemo(() => {
    if (!battle || !battleWalk || !battleAt || !battleWalk.walk.cells) return battle;
    const cell = battleCellAt(battleWalk.walk.cells, battleAt.share);
    const index = battleWalk.walk.cells.indexOf(cell);
    return { ...battle, key: `${battle.key}w${index}`, reach: [], tokens: battle.tokens.map((row) => (row.id === battleWalk.heroId ? { ...row, x: cell.x, y: cell.y } : row)) };
  }, [battle, battleWalk, battleAt]);
  return { start, view, travel, phase: at?.phase ?? (battleAt ? "walking" : null), share: at?.share ?? battleAt?.share ?? null, destination: mapWalk?.destination ?? null, walkedBattle };
}
