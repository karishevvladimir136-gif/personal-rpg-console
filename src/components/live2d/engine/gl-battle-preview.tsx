"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { acceptIntent } from "@/lib/live2d/engine/bridge";
import type { EngineBattleState } from "@/lib/live2d/engine/battle-state";
import { GlBattleScreen, type CastAim } from "./gl-battle-screen";
import { GlBattleViews, type BattleRoom, type BattleView } from "./gl-battle-views";
import { addressIntent } from "@/lib/live2d/engine/cell-address";
import { InitiativeCard } from "@/components/play-surface/initiative-card";
import { ChoiceChips } from "@/components/play-surface/choice-chips";
import { optionOfToken, splitAdd, splitLine, splitSentence, splitUsed, targetOfToken, type SplitCounts, type TurnChoice } from "@/components/play-surface/choice-model";
import type { BattleSplit } from "./gl-battle-screen";
import type { InitiativeEntry } from "@/components/play-surface/initiative-cards";
import s from "./engine.module.css";
import own from "./gl-battle-screen.module.css";

// EFFECTS_1: the preview host of the battle screen with its effects — the turns above (each plays its effects once when
// opened; «again» plays it again), the screen in the middle, the box under it. A click on a legal cell is the state's own
// words (accepted as ever); a click on the action bar or a target while aiming writes a draft. Nothing is sent.

/** `room`: the same fight in the room (EFFECTS_1 Part 3) — the views flip with V, and a wide screen shows the other as a card. */
export type EffectPreviewState = { id: string; label: string; state: EngineBattleState; cast?: CastAim; room?: BattleRoom;
  /** MERGE_PLAY_2B: the initiative card of the turn that opened the fight (the surface shows it in the ribbon, once). */
  initiative?: InitiativeEntry[] };

export function GlBattlePreview({ heading, note, states, initial, effectClock = null, reducedMotion = null, initialView = "grid", splitTotal = 0 }: {
  heading: string; note: string; states: EffectPreviewState[]; initial: number; effectClock?: number | null; reducedMotion?: boolean | null; initialView?: BattleView;
  /** MERGE_PLAY_2B amendment 11 (?split=N): the DM asked how to split N darts between the foes on the grid. */
  splitTotal?: number;
}) {
  const [index, setIndex] = useState(initial);
  const [replay, setReplay] = useState(0);
  const current = states[index].state;
  const currentRef = useRef(current);
  const [ready, setReady] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const [firstDrawMs, setFirstDrawMs] = useState<number | null>(null);
  const [action, setAction] = useState("");
  const [refused, setRefused] = useState(0);
  useEffect(() => { currentRef.current = current; }, [current]);
  const onDrawn = useCallback((key: string) => { setDrawn(key); setFirstDrawMs((value) => value ?? Math.round(performance.now())); }, []);
  const onIntent = useCallback((message: { key: string; text: string }) => {
    const text = acceptIntent(currentRef.current, message);
    if (text) setAction(text); else setRefused((value) => value + 1);
  }, []);
  const ru = current.language === "ru";
  // MERGE_PLAY_2B: «go to (7, 3)» typed in the box marks its cell (the bridge takes a cell by its address)
  const markedCell = addressIntent(current.reach, action)?.cell ?? null;
  const [folded, setFolded] = useState<string | null>(null);
  const initiative = states[index].initiative;
  // MERGE_PLAY_2B amendment 11: the split, as the surface keeps it (choice-chips.tsx) — the foes named as the options
  const foes = current.tokens.filter((row) => row.side === "foe" && !row.down).slice(0, 2);
  const choice: TurnChoice | null = splitTotal && foes.length >= 2 ? { options: foes.map((row) => row.name), split: splitTotal } : null;
  const [counts, setCounts] = useState<SplitCounts>({});
  const [sent, setSent] = useState<string | null>(null);
  const split: BattleSplit | null = choice ? { total: splitTotal, used: splitUsed(counts), line: splitLine(counts),
    lit: (token) => optionOfToken(choice, token) !== null, countOf: (token) => counts[targetOfToken(choice, token)] ?? 0,
    add: (token) => setCounts((prior) => splitAdd(prior, targetOfToken(choice, token), splitTotal)), send: () => setSent(splitSentence(counts, ru)) } : null;
  return (
    <main className={s.page} data-renderer="gl-battle-effects" data-ready={ready ?? ""} data-state-key={current.key} data-drawn-key={drawn ?? ""} data-first-draw-ms={firstDrawMs ?? ""}>
      <div className={s.wrap}>
        <header className={s.head}><h1>{heading}</h1><p>{note}</p></header>
        <nav className={s.rounds} aria-label={ru ? "Ходы" : "Turns"}>
          {states.map((row, i) => <button key={row.id} type="button" data-state={row.id} aria-pressed={i === index} onClick={() => { setIndex(i); setAction(""); }}>{row.label}</button>)}
          <button type="button" data-testid="replay" onClick={() => setReplay((value) => value + 1)}>{ru ? "↻ ещё раз" : "↻ again"}</button>
        </nav>
        {initiative && folded !== states[index].id && <InitiativeCard entries={initiative} sideColors={current.sideColors ?? null} reduced={!!reducedMotion} ru={ru} onFold={() => setFolded(states[index].id)} />}
        {choice && <ChoiceChips choice={choice} counts={counts} onPick={(option) => setCounts((prior) => splitAdd(prior, option, splitTotal))} onSend={() => setSent(splitSentence(counts, ru))} />}
        {sent && <p data-testid="split-sent" style={{ color: "#e7c47d", margin: "4px 0" }}>{sent}</p>}
        <div className={`${s.stage} ${own.frame}`} data-effects-total={current.effects?.length ?? 0}>
          {states[index].room
            ? <GlBattleViews key={`${states[index].id}:${replay}`} battle={current} room={states[index].room!} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} onDraft={setAction}
              cast={states[index].cast} effectClock={effectClock} reducedMotion={reducedMotion} initialView={initialView} markedCell={markedCell} split={split} />
            : <GlBattleScreen key={`${states[index].id}:${replay}`} state={current} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} onDraft={setAction} cast={states[index].cast}
              effectClock={effectClock} reducedMotion={reducedMotion} />}
        </div>
        <div className={s.status}>
          <span>{ru ? "Рендер" : "Renderer"}: <b>{ready ?? "…"}</b></span>
          <span>{current.title}</span>
          <span>{ru ? "Эффектов в очереди" : "Effects queued"}: <b>{current.effects?.length ?? 0}</b></span>
          {effectClock !== null && <span>{ru ? "Часы эффектов" : "Effects clock"}: <b>{effectClock} s</b></span>}
          {reducedMotion && <span>{ru ? "Без движения" : "Reduced motion"}</span>}
          <span>{drawn === current.key ? (ru ? "перерисовано" : "redrawn") : (ru ? "рисует…" : "drawing…")}</span>
          {refused > 0 && <span>{ru ? "Отклонено намерений" : "Intents refused"}: {refused}</span>}
        </div>
        <div className={s.box}>
          <label htmlFor="action-box">{ru ? "Действие" : "Action"}</label>
          <textarea id="action-box" data-testid="action-box" value={action} onChange={(event) => setAction(event.target.value)}
            placeholder={ru ? "Клик по клетке, цели или кнопке впишет сюда фразу; ДМ решает." : "A click on a cell, a target or a button writes a sentence here; the DM decides."} />
          <p className={s.note}>{ru ? "Предпросмотр: ничего не отправляется." : "Preview: nothing is sent."}</p>
        </div>
      </div>
    </main>
  );
}
