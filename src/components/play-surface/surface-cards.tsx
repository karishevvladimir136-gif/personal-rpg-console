"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useCopy, useSubjectImage } from "../registry/primitives";
import { DieFace } from "./die-face";
import type { ChangeCardData, DamageCardData, RollCardData, TurnCard, Verdict } from "./turn-cards";
import { bonusLine } from "./turn-cards";
import type { SpeechLine } from "./ribbon-model";
import k from "./surface-cards.module.css";

// MERGE_PLAY_2 amendments 7 and 9: what the turn's record shows at the picture's edge — the roll card (the actor, the
// check's name, the bonuses spelled out, the target in the corner, one large die, the sum line, the verdict in its
// colour), the DM's one line, the damage card with its dice in their own shapes, the record changes (gained, lost, hurt,
// healed) — and the turn toast, and the people's speech lines by their figures. All drawn from the public record
// (turn-cards.ts, ribbon-model.ts); nothing here rolls, and nothing private is read.

export const DEFAULT_ACCENT = "#c8a25a";
const accentStyle = (accent: string | null | undefined) => ({ "--card-accent": accent || DEFAULT_ACCENT }) as CSSProperties;

function useVerdictWord() {
  const c = useCopy();
  return (verdict: Verdict) => ({
    hit: c("Попадание", "Hit"), miss: c("Промах", "Miss"), success: c("Успех", "Success"), failure: c("Провал", "Failure"), critical: c("Крит!", "Critical!"),
  })[verdict];
}

/** A sheet stat's key read in the campaign's words (as the classic card does: «Strength», «attack», «level»). */
function useSource() {
  const c = useCopy();
  return (source: string) => {
    const capital = source.charAt(0).toLocaleUpperCase() + source.slice(1);
    const viaCapital = c.label(capital);
    return viaCapital !== capital ? viaCapital : c.label(source);
  };
}

function Portrait({ actorId, name, initials }: { actorId: string; name: string; initials: string }) {
  const image = useSubjectImage(actorId ? { kind: "entity", id: actorId } : null);
  return (
    <span className={k.portrait} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image.url ? <img src={image.url} alt="" title={name} /> : <span>{initials}</span>}
    </span>
  );
}

export function RollCard({ card, accent }: { card: RollCardData; accent?: string | null }) {
  const c = useCopy();
  const verdictWord = useVerdictWord();
  const source = useSource();
  const kind = { attack: c("Атака", "Attack"), skill: c("Проверка", "Check"), save: c("Спасбросок", "Saving throw"), transform: c("Превращение", "Transformation") }[card.checkKind];
  const title = card.title ?? kind;
  const bonuses = bonusLine(card.bonuses, source);
  const natural = card.natural === "crit" ? "crit" : card.natural === "fumble" ? "fumble" : null;
  return (
    <section className={k.card} style={accentStyle(accent)} data-testid="roll-card" data-verdict={card.verdict} data-natural={natural ?? ""} aria-label={`${card.actorName} · ${title}: ${card.total}, ${verdictWord(card.verdict)}`}>
      <header className={k.head}>
        <Portrait actorId={card.actorId} name={card.actorName} initials={card.initials} />
        <span className={k.who}>
          <span className={k.actor}>{card.actorName}</span>
          <b className={k.title}>{title}</b>
        </span>
        {card.target && (
          <span className={k.target} title={card.target.label === "AC" ? c("Класс доспеха цели", "The target's armour class") : c("Сложность", "Difficulty class")}>
            <small>{card.target.label === "AC" ? c("КД", "AC") : c("СЛ", "DC")}</small>{card.target.value}
          </span>
        )}
      </header>
      {bonuses && <p className={k.bonuses}>{bonuses}</p>}
      <div className={k.body}>
        <span className={k.dice}>
          <DieFace sides={card.die.sides} value={card.die.value} size={76} tone={natural} />
          {card.die.other !== null && <span className={k.otherDie} title={c("второй куб (не взят)", "the other die (not kept)")}><DieFace sides={20} value={card.die.other} size={44} /></span>}
        </span>
        <span className={k.result}>
          <b className={k.verdict} data-verdict={card.verdict} data-natural={natural ?? ""}>{verdictWord(card.verdict)}</b>
          <span className={k.sum}>{card.sumLine}</span>
          {card.natural === "fumble" && <span className={k.small}>{c("чистая единица", "a natural 1")}</span>}
          {card.natural === "crit" && <span className={k.small}>{c("чистая двадцатка", "a natural 20")}</span>}
        </span>
      </div>
    </section>
  );
}

export function DamageCard({ card, accent }: { card: DamageCardData; accent?: string | null }) {
  const c = useCopy();
  const faces = card.faces.length ? card.faces : [{ sides: null, value: card.total }];
  const size = faces.length > 3 ? 44 : faces.length > 1 ? 52 : 60;
  return (
    <section className={`${k.card} ${k.damageCard}`} style={accentStyle(accent)} data-testid="damage-card" aria-label={c(`Урон: ${card.total}`, `Damage: ${card.total}`)}>
      <header className={k.damageHead}>
        <span className={k.actor}>{card.actorName}</span>
        <b className={k.title}>{c("Урон", "Damage")}{card.damageType ? ` · ${card.damageType}` : ""}</b>
      </header>
      <div className={k.body}>
        <span className={k.faceRow}>
          {faces.map((face, index) => <DieFace key={index} sides={face.sides} value={face.value} size={size} tone="damage" />)}
        </span>
        <span className={k.result}>
          <b className={k.damage}>{c(`${card.total} урона`, `${card.total} damage`)}</b>
          {card.sumLine && <span className={`${k.sum} ${k.damageSum}`}>{card.sumLine}</span>}
          {card.critical && <span className={k.small}>{c("крит: кости вдвойне", "critical: dice doubled")}</span>}
        </span>
      </div>
    </section>
  );
}

export function ChangeCard({ card }: { card: ChangeCardData }) {
  const c = useCopy();
  const mark = { gained: "+", lost: "−", hurt: "♥", healed: "♥" }[card.tone];
  const word = { gained: c("получено", "gained"), lost: c("потеряно", "lost"), hurt: c("ранен", "hurt"), healed: c("лечение", "healed") }[card.tone];
  return (
    <div className={k.change} data-testid="change-card" data-tone={card.tone}>
      <span className={k.changeMark} aria-label={word}>{mark}</span>
      <span>{card.text}</span>
    </div>
  );
}

/** The cards of the latest turn at the picture's edge, in the record's order; folded by the reader for this turn. */
export function SurfaceCards({ cards, accent, onClose }: { cards: readonly TurnCard[]; accent?: string | null; onClose?: () => void }) {
  const c = useCopy();
  if (!cards.length) return null;
  return (
    <div className={k.strip} data-testid="turn-cards" role="region" aria-label={c("Броски и изменения хода", "The turn's rolls and changes")}>
      {onClose && <button type="button" className={k.close} onClick={onClose} aria-label={c("Убрать карточки", "Put the cards away")}>×</button>}
      {cards.map((card) => {
        switch (card.kind) {
          case "roll": return <RollCard key={card.key} card={card} accent={accent} />;
          case "damage": return <DamageCard key={card.key} card={card} accent={accent} />;
          case "line": return <p key={card.key} className={k.line} data-testid="card-line">{card.text}</p>;
          case "change": return <ChangeCard key={card.key} card={card} />;
        }
      })}
    </div>
  );
}

/** «Your turn, Bren» at the picture's edge when the initiative reaches the hero: a few seconds, once per turn. */
export function TurnToast({ toast }: { toast: { key: string; name: string } | null }) {
  const c = useCopy();
  const [gone, setGone] = useState<string | null>(null);
  const key = toast?.key ?? null;
  useEffect(() => {
    if (!key) return;
    const timer = window.setTimeout(() => setGone(key), 4500);
    return () => window.clearTimeout(timer);
  }, [key]);
  if (!toast || gone === toast.key) return null;
  return (
    <div className={k.toast} data-testid="turn-toast" role="status" aria-live="assertive" key={toast.key}>
      {c(`Твой ход, ${toast.name}`, `Your turn, ${toast.name}`)}
    </div>
  );
}

/** §6 item 2: a short speech line by each speaker's figure (the full line is in the ribbon); it fades after a while. */
export function SpeechLines({ lines, place, turnKey }: { lines: readonly SpeechLine[]; place: (line: SpeechLine) => { left: number; top: number } | null; turnKey: string }) {
  if (!lines.length) return null;
  return (
    <div className={k.speechLayer} aria-hidden="true">
      {lines.map((line) => {
        const at = place(line);
        if (!at) return null;
        return (
          <span key={`${turnKey}:${line.key}`} className={k.speech} data-testid="speech-line" data-speaker={line.key} title={line.full}
            style={{ left: at.left, top: at.top }}>
            <b>{line.name}</b> {line.short}
          </span>
        );
      })}
    </div>
  );
}
