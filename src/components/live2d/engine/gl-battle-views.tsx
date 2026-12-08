"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { EngineBattleState } from "@/lib/live2d/engine/battle-state";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { FloorProjection, RoomPerson } from "@/lib/live2d-gl/effects-room";
import { GlBattleScreen, type BattleSplit, type CastAim } from "./gl-battle-screen";
import type { CellXY } from "@/lib/live2d/engine/cell-address";
import s from "./gl-battle-views.module.css";

const GlBattleRoom = dynamic(() => import("./gl-battle-room"), { ssr: false });

// EFFECTS_1 Part 3 item 6: two views, one key. A fight opens top-down (the grid, the TTRPG map); `V` — or the button —
// flips to the room (the scene at eye level) and back. On a screen wider than 1200 px the other view lives as a corner
// card, a quarter of the picture's width, and the same effect plays in both at once (one queue, each view its own
// clock from the moment it saw the turn). The text box and the ribbon are the surface's, not this picture's.

export type BattleRoom = { scene: EngineSceneState; people: RoomPerson[]; projection: FloorProjection };
export type BattleView = "grid" | "room";
/** The corner card is shown on screens wider than this (on narrower ones it would cover too much of the picture). */
export const CARD_MIN_WIDTH = 1200;

export function GlBattleViews({ battle, room, onReady, onDrawn, onIntent, onDraft, cast, effectClock = null, reducedMotion = null, initialView = "grid", markedCell = null, split = null }: {
  /** MERGE_PLAY_2B: null when the place has no scene to stand the room in (no sheet yet): the grid alone, no flip. */
  battle: EngineBattleState; room: BattleRoom | null;
  onReady: (renderer: string) => void; onDrawn: (key: string) => void; onIntent: (message: { key: string; text: string }) => void; onDraft: (text: string) => void;
  cast?: CastAim; effectClock?: number | null; reducedMotion?: boolean | null; initialView?: BattleView;
  /** MERGE_PLAY_2B: the cell the box names by its address («go to (7, 3)»), marked on the grid. */
  markedCell?: CellXY | null;
  /** MERGE_PLAY_2B amendment 11: a split the DM asked for, picked on the big grid. */
  split?: BattleSplit | null;
}) {
  const [view, setView] = useState<BattleView>(initialView);
  const [wide, setWide] = useState(false);
  const flip = useCallback(() => { if (room) setView((value) => (value === "grid" ? "room" : "grid")); }, [room]);
  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${CARD_MIN_WIDTH + 1}px)`);
    const read = () => setWide(query.matches);
    read(); query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.ctrlKey || event.metaKey || event.altKey || target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "v" || event.key === "V" || event.key === "м" || event.key === "М") { event.preventDefault(); flip(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip]);
  const ru = battle.language === "ru";
  const none = () => undefined;
  // the grid and the room keep their places in the tree while flipping on a wide screen (nothing restarts); a narrow
  // screen draws only the one on show
  const grid = (big: boolean) => (
    <div key="grid" className={big ? s.main : s.card} data-slot="grid" onClick={big ? undefined : flip} role={big ? undefined : "button"} aria-label={big ? undefined : (ru ? "Вид сверху" : "Top-down view")}>
      <GlBattleScreen state={battle} onReady={big ? onReady : none} onDrawn={big ? onDrawn : none} onIntent={onIntent} onDraft={onDraft} cast={cast} effectClock={effectClock} reducedMotion={reducedMotion} compact={!big} markedCell={big ? markedCell : null} split={big ? split : null} />
    </div>
  );
  const scene = (big: boolean) => room && (
    <div key="room" className={big ? s.main : s.card} data-slot="room" onClick={big ? undefined : flip} role={big ? undefined : "button"} aria-label={big ? undefined : (ru ? "Вид комнаты" : "Room view")}>
      <GlBattleRoom scene={room.scene} people={room.people} effects={battle.effects ?? []} projection={room.projection} drawnKey={battle.key}
        onReady={big ? onReady : undefined} onDrawn={big ? onDrawn : undefined} effectClock={effectClock} reducedMotion={reducedMotion} compact={!big} />
    </div>
  );
  return (
    <div className={s.views} data-view={view} data-card={wide ? "1" : "0"} data-testid="battle-views">
      {!room ? grid(true) : wide ? [grid(view === "grid"), scene(view === "room")] : view === "grid" ? grid(true) : scene(true)}
      {room && <button type="button" className={s.flip} data-testid="flip-view" aria-keyshortcuts="V" onClick={flip}
        title={ru ? "Переключить вид (V)" : "Flip the view (V)"}>{view === "grid" ? (ru ? "Комната · V" : "Room · V") : (ru ? "Сверху · V" : "Top-down · V")}</button>}
    </div>
  );
}
