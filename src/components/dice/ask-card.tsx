"use client";

import { useState, useRef } from "react";
import { askAnswerLine, type AskedCheck } from "@/lib/gameplay/asked-check";
import { DifficultyBlock } from "../gameplay-dice";
import { useCopy } from "../registry/primitives";
import { DieRoll } from "./die-roll";
import a from "./ask-card.module.css";

// CHECK_TURN_1 Part 1: the turn ended on the hero's check; this card holds it until the player rolls. It shows the check
// before the roll — who, what for, the bonus and where each part comes from, the difficulty in words (the number only
// when the DM gave one), advantage — and one button. «Roll» sends the next game turn with the check's answer line; the
// server rolls it (fair dice, a receipt) and the DM tells the outcome. Writing anything else instead withdraws the check.
// The dice turn while that turn is on its way; the outcome turn's card settles them on the server's number.

const signed = (value: number) => (value < 0 ? `− ${Math.abs(value)}` : `+ ${value}`);

export function AskCard({ ask, busy, rolling = false, onRoll }: {
  ask: AskedCheck; busy: boolean;
  /** The Roll button's turn is on its way (also after a reload): the dice turn until the outcome turn is saved. */
  rolling?: boolean;
  onRoll: (line: string) => Promise<void> | void;
}) {
  const c = useCopy();
  const [thrown, setThrown] = useState<string | null>(null);
  const waiting = rolling || thrown === ask.id;
  const two = ask.advantage !== "normal";
  const kind = ask.kind === "save" ? c("Спасбросок", "Saving throw") : c("Проверка", "Check");
  const sending = useRef(false);
  const roll = async () => {
    if (busy || waiting || sending.current) return;
    sending.current = true;
    setThrown(ask.id);
    try {
      await onRoll(askAnswerLine(ask));
    } finally {
      // A rejected, stale or unstarted action must leave a usable button. Server state keeps real rolls spinning.
      sending.current = false;
      setThrown(null);
    }
  };
  return (
    <section className={a.card} data-testid="ask-card" data-ask={ask.id} data-waiting={waiting ? "1" : undefined} aria-label={`${kind}: ${ask.reason}`}>
      <div className={a.head}>
        <span className={a.eyebrow}>{kind} · {ask.actorName}</span>
        <h4 className={a.title}>{ask.reason}</h4>
      </div>
      <div className={a.body}>
        <DieRoll dice={two ? [{ sides: 20, value: null }, { sides: 20, value: null }] : [{ sides: 20, value: null }]}
          waiting={waiting} size={two ? 70 : 86} label={c("к20, ещё не брошен", "d20, not rolled yet")} />
        <div className={a.side}>
          <p className={a.bonus} data-testid="ask-bonus">d20 {ask.modifier ? signed(ask.modifier) : ""}</p>
          {ask.addends.length > 0 && (
            <ul className={a.addends} data-testid="ask-addends">
              {ask.addends.map((addend, index) => <li key={index}><b>{signed(addend.value)}</b> {addend.source}</li>)}
            </ul>
          )}
          <DifficultyBlock difficulty={ask.difficulty} dc={ask.dc} />
          {two && (
            <p className={a.advantage} data-testid="ask-advantage">
              {[ask.advantage === "advantage" ? c("Преимущество", "Advantage") : c("Помеха", "Disadvantage"), ask.advantageReason?.trim()].filter(Boolean).join(": ")}
            </p>
          )}
        </div>
      </div>
      <button type="button" className={a.roll} data-testid="ask-roll" disabled={busy || waiting} onClick={roll}>
        {waiting ? c("Куб летит…", "The die is rolling…") : c("Бросить", "Roll")}
      </button>
      {!waiting && <small className={a.note}>{c("Бросок сохранит черновик. Если отправишь другое действие, проверка снимется.", "Rolling keeps your draft. Sending another action withdraws the check.")}</small>}
    </section>
  );
}
