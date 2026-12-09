"use client";

import { useState } from "react";
import { levelUpLine, picksValid, type PublicLeveling } from "@/lib/leveling/public";
import { barRatio } from "@/lib/leveling/view";
import { useCopy } from "../registry/primitives";
import l from "./level-up.module.css";

// LEVELING_1 Part 2: the level on the play screen. The bar fills by XP between the story's beats (the beat decides; the
// bar shows); when a level is earned the card waits — like the Roll card — until the player chooses the moment. The
// card shows the hit die the server will roll, the level's features as the DM named them, and the choices; «Level up»
// sends the next game turn with the card's line, the server takes the level (the die rolled, the sheet written) and
// the DM tells it. Never mid-turn: the button waits while a turn is on its way.

const signed = (value: number) => (value < 0 ? `− ${Math.abs(value)}` : `+ ${value}`);

export function LevelBar({ leveling }: { leveling: PublicLeveling }) {
  const c = useCopy();
  const ratio = barRatio(leveling);
  const last = leveling.recent.at(-1);
  const label = c(`Уровень ${leveling.level}`, `Level ${leveling.level}`);
  return (
    <div className={l.bar} data-testid="level-bar" data-level={leveling.level} data-earned={leveling.earned}>
      <div className={l.barTop}>
        <span><b>{leveling.heroName}</b> · {label}</span>
        <span className={l.num}>{leveling.next === null ? c("предел кампании", "campaign cap") : `${leveling.xp} / ${leveling.next} ${c("опыта", "XP")}`}</span>
      </div>
      <div className={l.tube} role="meter" aria-label={c("Опыт до следующего уровня", "XP to the next level")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}>
        <i className={l.fill} style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
      {last && <p className={l.recent}>{signed(last.xp)} — {last.why}</p>}
    </div>
  );
}

export function LevelUpCard({ leveling, busy, taking = false, onTake }: {
  leveling: PublicLeveling; busy: boolean;
  /** The card's turn is on its way (also after a reload). */
  taking?: boolean;
  onTake: (line: string) => void;
}) {
  const c = useCopy();
  const card = leveling.card;
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<number | null>(null);
  if (!card) return null;
  const waiting = taking || sent === card.level;
  const picks = card.choices.flatMap((choice) => (picked[choice.label] ? [{ label: choice.label, option: picked[choice.label] }] : []));
  const ready = picksValid(card, picks);
  const take = () => {
    if (busy || waiting || !ready) return;
    setSent(card.level);
    onTake(levelUpLine(card.level, picks, c.ru ? "ru" : "en"));
  };
  return (
    <section className={l.card} data-testid="level-up-card" data-level={card.level} data-waiting={waiting ? "1" : undefined}
      aria-label={c(`Новый уровень: ${card.level}`, `Level up: ${card.level}`)}>
      <div className={l.head}>
        <span className={l.eyebrow}>{c("Новый уровень", "Level up")} · {leveling.heroName}</span>
        <h4 className={l.title}>{c(`Уровень ${card.level}`, `Level ${card.level}`)}</h4>
      </div>
      <p className={l.hp} data-testid="level-up-hp">{c("Хиты", "Hit points")}: d{card.hitDie} {card.con ? signed(card.con) : ""} {c("(бросок на сервере)", "(rolled on the server)")}</p>
      {card.features.length > 0 && <ul className={l.features} data-testid="level-up-features">{card.features.map((feature, index) => <li key={index}>{feature}</li>)}</ul>}
      {card.choices.map((choice) => (
        <fieldset key={choice.label} className={l.choice} data-testid="level-up-choice">
          <legend>{choice.label}</legend>
          <div className={l.options}>
            {choice.options.map((option) => (
              <button key={option} type="button" className={l.option} aria-pressed={picked[choice.label] === option} disabled={waiting}
                onClick={() => setPicked((prior) => ({ ...prior, [choice.label]: option }))}>{option}</button>
            ))}
          </div>
        </fieldset>
      ))}
      <button type="button" className={l.take} data-testid="level-up-take" disabled={busy || waiting || !ready} onClick={take}>
        {waiting ? c("Уровень берётся…", "Taking the level…") : c("Повысить уровень", "Level up")}
      </button>
      {!waiting && <small className={l.note}>{c("Когда захочешь — карточка подождёт.", "Whenever you like — the card waits.")}</small>}
    </section>
  );
}
