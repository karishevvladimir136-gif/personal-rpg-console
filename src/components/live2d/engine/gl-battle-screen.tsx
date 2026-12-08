"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { EngineBattleState, EngineToken } from "@/lib/live2d/engine/battle-state";
import { areaCells, type EffectArea } from "@/lib/live2d/engine/effects";
import type { BattleAim } from "@/lib/live2d-gl/battle-renderer";
import { weaponOf } from "@/lib/live2d-gl/figures";
import type { BattleHover } from "./gl-battle-map";
import { MarkGlyphIcon } from "./gl-battle-glyph";
import type { CellXY } from "@/lib/live2d/engine/cell-address";
import s from "./gl-battle-screen.module.css";

const GlBattleMap = dynamic(() => import("./gl-battle-map"), { ssr: false });

// EFFECTS_1 Part 2 item 4: the battle screen's form, as a tabletop map is laid out (the owner: «не придумывать велосипед»)
// — the grid in the middle; the turn order as a row of small tokens along the top; for the hero's turn the action bar
// along the bottom (move · attack · cast · item · end); the name of the thing under the pointer; while aiming an attack
// or a spell, the range ring round the hero and the spell's area template under the pointer. A click while aiming
// writes a sentence into the box as a draft — the DM decides; nothing here is a legal intent of the state, and nothing
// is sent.

export type CastAim = { name: string | null; rangeFeet: number; area: EffectArea | null };
type Mode = "move" | "attack" | "cast";
const SIDE_COLOUR = { party: "#3a9b93", foe: "#c0452f", other: "#8f8573" } as const;

/** The range of the hero's attack by the weapon the class word gives (a bow 80 ft; a blade, a staff, an axe: reach 5 ft). */
const attackFeet = (hero: EngineToken | undefined) => (weaponOf(hero?.role) === "bow" ? 80 : 5);

/** MERGE_PLAY_2B amendment 11: the player's split (darts, healing) picked on the grid — the targets light, each click on a
 * figure adds one to it («3 · 2»), Enter sends the split as the sentence. */
export type BattleSplit = {
  total: number; used: number; line: string;
  lit: (token: { name: string; initials: string }) => boolean;
  countOf: (token: { name: string; initials: string }) => number;
  add: (token: { name: string; initials: string }) => void;
  send: () => void;
};

export function GlBattleScreen({ state, onReady, onDrawn, onIntent, onDraft, cast, effectClock = null, reducedMotion = null, compact = false, markedCell = null, split = null }: {
  state: EngineBattleState;
  onReady: (renderer: string) => void;
  onDrawn: (key: string) => void;
  onIntent: (message: { key: string; text: string }) => void;
  /** A sentence for the box, half-written by a click on the action bar or a target. */
  onDraft: (text: string) => void;
  cast?: CastAim;
  effectClock?: number | null;
  reducedMotion?: boolean | null;
  /** The corner card: the map alone, no bars. */
  compact?: boolean;
  /** MERGE_PLAY_2B: the cell the box names by its address. */
  markedCell?: CellXY | null;
  /** MERGE_PLAY_2B amendment 11: a split the DM asked the player for. */
  split?: BattleSplit | null;
}) {
  const ru = state.language === "ru";
  const splitting = !!split && !compact;
  const sendRef = useRef(split?.send ?? null);
  useEffect(() => { sendRef.current = split?.send ?? null; }, [split]);
  useEffect(() => {
    if (!splitting) return;
    // Enter on the picture (no text field focused) sends the split as the sentence.
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key !== "Enter" || event.repeat || event.shiftKey || (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT" || target.isContentEditable))) return;
      event.preventDefault();
      sendRef.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [splitting]);
  const [mode, setMode] = useState<Mode>("move");
  const [hover, setHover] = useState<BattleHover | null>(null);
  const hero = state.tokens.find((row) => row.hero);
  const spell: CastAim = cast ?? { name: null, rangeFeet: 60, area: { shape: "circle", feet: 20, origin: "point" } };
  const feetPerCell = state.grid.feetPerCell;
  const active = state.heroToAct ? mode : "move";
  // the ring round the hero and the template under the pointer, while aiming
  const aim: BattleAim | null = useMemo(() => {
    if (!hero || active === "move") return null;
    const feet = active === "attack" ? attackFeet(hero) : spell.rangeFeet;
    const ring = { x: hero.x, y: hero.y, cells: feet / feetPerCell + 0.5 };
    const inRange = hover && Math.hypot(hover.x - hero.x, hover.y - hero.y) <= ring.cells;
    const area = active === "cast" && spell.area && hover && inRange ? areaCells(spell.area, [hero.x, hero.y], [hover.x, hover.y], state.grid) : null;
    return { ring, area };
  }, [hero, active, hover, spell.rangeFeet, spell.area, feetPerCell, state.grid]);
  const order = (state.order ?? state.tokens.map((row) => row.id)).map((id) => state.tokens.find((row) => row.id === id)).filter((row): row is EngineToken => !!row);

  const pick = (thing: BattleHover) => {
    if (splitting && split) {
      const token = thing.kind === "token" ? state.tokens.find((row) => row.id === thing.tokenId) : null;
      if (token && !token.hero) split.add(token);
      return;
    }
    if (active === "attack") {
      if (thing.kind !== "token" || thing.tokenId === hero?.id) return;
      onDraft(ru ? `Атакую: ${thing.name}.` : `I attack ${thing.name}.`);
    } else if (active === "cast") {
      const what = spell.name ? (ru ? `«${spell.name}»` : spell.name) : ru ? "заклинание" : "a spell";
      const where = thing.kind === "token" ? (ru ? `в ${thing.name}` : `at ${thing.name}`) : ru ? `в клетку (${thing.x}, ${thing.y})` : `at cell (${thing.x}, ${thing.y})`;
      onDraft(ru ? `Читаю ${what} ${where}.` : `I cast ${what} ${where}.`);
    }
    setMode("move");
  };
  const buttons: { id: Mode | "item" | "end"; label: string }[] = [
    { id: "move", label: ru ? "Ход" : "Move" }, { id: "attack", label: ru ? "Атака" : "Attack" }, { id: "cast", label: ru ? "Заклинание" : "Cast" },
    { id: "item", label: ru ? "Предмет" : "Item" }, { id: "end", label: ru ? "Конец хода" : "End turn" },
  ];

  return (
    <div className={s.screen} data-compact={compact ? "1" : "0"} data-mode={active}>
      {!compact && (
        <ol className={s.order} aria-label={ru ? "Очерёдность" : "Turn order"} data-testid="turn-order">
          {order.map((row) => (
            <li key={row.id} className={s.chip} data-side={row.side} data-active={row.active ? "1" : "0"} data-down={row.down ? "1" : "0"} data-hero={row.hero ? "1" : "0"} title={row.name}
              style={{ borderColor: SIDE_COLOUR[row.side], backgroundImage: row.portrait ? `url(${row.portrait.url})` : undefined }}>
              {!row.portrait && <span>{row.initials}</span>}
              {(row.marks ?? []).slice(0, 2).map((glyph) => <i key={glyph} className={s.chipMark}><MarkGlyphIcon glyph={glyph} size={11} ru={ru} /></i>)}
            </li>
          ))}
        </ol>
      )}
      <div className={s.stage}>
        <GlBattleMap state={state} onReady={onReady} onDrawn={onDrawn} onIntent={onIntent} onHover={setHover} onPick={pick} aim={splitting ? null : aim} aiming={splitting || active !== "move"}
          effectClock={effectClock} reducedMotion={reducedMotion} bare={compact} markedCell={markedCell}
          darts={splitting && split ? Object.fromEntries(state.tokens.filter((row) => !row.hero).map((row) => [row.id, { count: split.countOf(row), lit: split.lit(row) }])) : null} />
        {splitting && split && (
          <div className={s.splitNote} data-testid="split-note" role="status">
            {ru ? `Раздел: ${split.line || "—"} (${split.used} из ${split.total}) · щелчок по цели добавляет · Enter — отправить`
              : `Split: ${split.line || "—"} (${split.used} of ${split.total}) · click a target to add one · Enter sends`}
          </div>
        )}
        {/* MERGE_PLAY_2B (EFFECTS_1 amendment 2): the hover says the cell's address and what stands there — «(x, y) · name» */}
        {!compact && hover && <div className={s.hover} data-testid="hover-cell" data-cell={`${hover.x},${hover.y}`}>({hover.x}, {hover.y}){hover.name && <> · <span data-testid="hover-name">{hover.name}</span></>}</div>}
      </div>
      {!compact && state.heroToAct && (
        <div className={s.bar} role="toolbar" aria-label={ru ? "Действия героя" : "The hero's actions"} data-testid="action-bar">
          {buttons.map((row) => (
            <button key={row.id} type="button" data-action={row.id} aria-pressed={row.id === active}
              onClick={() => {
                if (row.id === "item") { setMode("move"); onDraft(ru ? "Использую предмет: " : "I use an item: "); }
                else if (row.id === "end") { setMode("move"); onDraft(ru ? "Заканчиваю ход." : "I end my turn."); }
                else setMode(row.id === active ? "move" : row.id);
              }}>{row.label}</button>
          ))}
          {active !== "move" && <span className={s.aimNote}>{active === "attack" ? (ru ? `досягаемость ${attackFeet(hero)} фт — выберите цель` : `reach ${attackFeet(hero)} ft — pick a target`)
            : (ru ? `${spell.name ?? "заклинание"}: ${spell.rangeFeet} фт — выберите точку` : `${spell.name ?? "a spell"}: ${spell.rangeFeet} ft — pick a point`)}</span>}
        </div>
      )}
    </div>
  );
}
