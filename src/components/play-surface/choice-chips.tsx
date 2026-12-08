"use client";

import { useCallback, useState } from "react";
import { useCopy } from "../registry/primitives";
import { chipAction, choiceOf, optionOfToken, splitAdd, splitLine, splitSentence, splitUsed, targetOfToken, type SplitCounts, type TurnChoice } from "./choice-model";
import type { BattleSplit } from "../live2d/engine/gl-battle-screen";
import s from "./play-surface.module.css";

// MERGE_PLAY_2B amendment 11: the DM asked one question and resolved nothing; the options are chips in the ribbon. A chip
// puts its option in the box (a click never sends) — except a yes / no of a resource question, which sends its answer at
// once (MERGE_ROUND_1 item 8). A split (darts, healing): each chip or each click on a figure adds one
// to that target («3 · 2»); Enter on the picture, or «Send», sends the split as the sentence.

/** The split as the battle grid takes it (BattleSplit): which figures light, their counts, a click, Enter. */
export type ChoiceSplit = BattleSplit;

/** The top turn's choice and its split, kept per turn (a new turn starts empty). */
export function useTurnChoice(turn: { id: string; status: string; choice?: unknown } | null, onWrite: (text: string) => void, onSend: (text: string) => void, ru: boolean) {
  const [state, setState] = useState<{ turnId: string; counts: SplitCounts } | null>(null);
  const turnId = turn?.id ?? "";
  const choice = turn && turn.status === "committed" ? choiceOf(turn.choice) : null;
  const counts: SplitCounts = state && state.turnId === turnId ? state.counts : {};
  const total = choice?.split ?? 0;
  const add = useCallback((target: string) => {
    setState((prior) => ({ turnId, counts: splitAdd(prior && prior.turnId === turnId ? prior.counts : {}, target, total) }));
  }, [turnId, total]);
  const sentence = splitSentence(counts, ru);
  const send = useCallback(() => { if (sentence) onSend(sentence); }, [sentence, onSend]);
  const split: ChoiceSplit | null = choice && total ? {
    total, used: splitUsed(counts), line: splitLine(counts), send,
    // the figures an option names light; when no option names one, every figure but the party's may be picked
    lit: (token) => optionOfToken(choice, token) !== null,
    countOf: (token) => counts[targetOfToken(choice, token)] ?? 0,
    add: (token) => add(targetOfToken(choice, token)),
  } : null;
  // MERGE_ROUND_1 item 8: a yes / no chip sends at once; a split counts; any other chip writes its option into the box
  const pick = (option: string) => {
    if (!choice) return;
    const action = chipAction(choice, option);
    if (action.kind === "add") add(action.option);
    else if (action.kind === "send") onSend(action.text);
    else onWrite(action.text);
  };
  const chips = choice ? <ChoiceChips choice={choice} counts={counts} onPick={pick} onSend={send} /> : null;
  return { choice, split, chips };
}

export function ChoiceChips({ choice, counts, onPick, onSend }: { choice: TurnChoice; counts: SplitCounts; onPick: (option: string) => void; onSend: () => void }) {
  const c = useCopy();
  const total = choice.split ?? 0;
  const used = splitUsed(counts);
  return (
    <div className={s.choice} role="group" aria-label={choice.ask ?? c("Твой выбор", "Your choice")} data-testid="choice-chips" data-split={total || ""} data-ask={choice.ask ? "yes-no" : undefined}>
      {/* FIX_PLAY_1 (amendment 15-cont): the question before a roll whose cost is a resource — the action named, yes / no */}
      {choice.ask && <span className={s.choiceAsk} data-testid="choice-ask">{choice.ask}</span>}
      {choice.options.map((option) => (
        <button key={option} type="button" className={s.choiceChip} data-testid="choice-chip" data-option={option} onClick={() => onPick(option)}
          disabled={total > 0 && used >= total}>
          {option}{(counts[option] ?? 0) > 0 && <b className={s.choiceCount}>{counts[option]}</b>}
        </button>
      ))}
      {total > 0 && (
        <span className={s.choiceSplit}>
          <span data-testid="split-line">{splitLine(counts) || "—"}</span>
          <small>{c(`${used} из ${total}`, `${used} of ${total}`)}</small>
          <button type="button" className={s.choiceSend} data-testid="split-send" disabled={!used} onClick={onSend}
            title={c("Отправить раздел (Enter на картине)", "Send the split (Enter on the picture)")}>{c("Отправить", "Send")}</button>
        </span>
      )}
    </div>
  );
}
