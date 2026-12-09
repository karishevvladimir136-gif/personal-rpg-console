"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useCopy, useSubjectImage, type SubjectRef } from "../registry/primitives";
import { DieRoll, useTumble } from "../dice/die-roll";
import { DifficultyBlock } from "../gameplay-dice";
import type { ChangeCardData, DamageCardData, Fresh, RollCardData, TurnCard, Verdict } from "./turn-cards";
import { bonusLine } from "./turn-cards";
import type { SpeechLine } from "./ribbon-model";
import k from "./surface-cards.module.css";

// MERGE_PLAY_2 amendments 7 and 9: what the turn's record shows at the picture's edge — the roll card (the actor, the
// check's name, the bonuses spelled out, the target in the corner, one large die, the sum line, the verdict in its
// colour), the DM's one line, the damage card with its dice in their own shapes, the record changes (gained, lost, hurt,
// healed) — and the turn toast, and the people's speech lines by their figures. All drawn from the public record
// (turn-cards.ts, ribbon-model.ts); nothing here rolls, and nothing private is read.

export const DEFAULT_ACCENT = "#c8a25a";
/** MERGE_PLAY_2B (amendment 9 continued): the sides' colours a natural 20 (party) or a natural 1 (foe, dimmed) lights. */
export type CardSides = { party: string; foe: string } | null;
const DEFAULT_SIDES = { party: "#64a998", foe: "#c9563f" };
const accentStyle = (accent: string | null | undefined, sides?: CardSides) => ({ "--card-accent": accent || DEFAULT_ACCENT,
  "--crit-party": sides?.party ?? DEFAULT_SIDES.party, "--crit-foe": sides?.foe ?? DEFAULT_SIDES.foe }) as CSSProperties;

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

export function RollCard({ card, accent, sides }: { card: RollCardData; accent?: string | null; sides?: CardSides }) {
  const c = useCopy();
  const verdictWord = useVerdictWord();
  const source = useSource();
  const kind = { attack: c("Атака", "Attack"), skill: c("Проверка", "Check"), save: c("Спасбросок", "Saving throw"), transform: c("Превращение", "Transformation") }[card.checkKind];
  const title = card.title ?? kind;
  const bonuses = bonusLine(card.bonuses, source);
  const natural = card.natural === "crit" ? "crit" : card.natural === "fumble" ? "fumble" : null;
  // MERGE_PLAY_2B: a natural 20 or 1 reads in capitals; the card's frame and corners carry the side's colour.
  const verdict = natural === "crit" ? c("КРИТИЧЕСКИЙ УСПЕХ", "CRITICAL SUCCESS") : natural === "fumble" ? c("КРИТИЧЕСКИЙ ПРОВАЛ", "CRITICAL FAILURE") : verdictWord(card.verdict);
  // CHECK_TURN_1 Part 2: the die tumbles once when the card first comes up on this page, then settles on the record's number.
  const { rolling } = useTumble(card.key, !!(card as Fresh).fresh);
  return (
    <section className={k.card} style={accentStyle(accent, sides)} data-testid="roll-card" data-verdict={card.verdict} data-natural={natural ?? ""} aria-label={`${card.actorName} · ${title}: ${card.total}, ${verdict}`}>
      {natural && ["tl", "tr", "bl", "br"].map((corner) => <i key={corner} className={k.corner} data-corner={corner} aria-hidden="true" />)}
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
          <DieRoll dice={[{ sides: card.die.sides, value: card.die.value }]} rolling={rolling} tone={rolling ? null : natural} size={76} />
          {card.die.other !== null && <span className={k.otherDie} title={c("второй куб (не взят)", "the other die (not kept)")}><DieRoll dice={[{ sides: 20, value: card.die.other }]} rolling={rolling} tone="dropped" size={44} /></span>}
        </span>
        {/* CHECK_TURN_1: the verdict and the sum wait for the die to settle */}
        <span className={k.result} data-hold={rolling ? "1" : undefined}>
          <b className={k.verdict} data-verdict={card.verdict} data-natural={natural ?? ""} data-testid="roll-verdict">{verdict}</b>
          <span className={k.sum}>{card.sumLine}</span>
          {card.natural === "fumble" && <span className={k.small}>{c("чистая единица", "a natural 1")}</span>}
          {card.natural === "crit" && <span className={k.small}>{c("чистая двадцатка", "a natural 20")}</span>}
        </span>
      </div>
      {/* PLAY_4_FIXES_2 item 7: the difficulty's words stay beside the DC in the corner (an attack's AC has none) */}
      {card.target?.label !== "AC" && <DifficultyBlock difficulty={card.difficulty ?? null} dc={null} />}
      {/* FIX_PLAY_1: a ruling's three lines, the card's «Outcome:» line, or the DM's silence on it — never a silent pass. */}
      {card.ruling && (card.ruling.check || card.ruling.cost || card.ruling.ceiling) && (
        <dl className={k.ruling} data-testid="card-ruling">
          {card.ruling.check && <><dt>{c("Проверка", "Check")}</dt><dd>{card.ruling.check}</dd></>}
          {card.ruling.cost && <><dt>{c("Цена", "Cost")}</dt><dd>{card.ruling.cost}</dd></>}
          {card.ruling.ceiling && <><dt>{c("Предел", "Ceiling")}</dt><dd>{card.ruling.ceiling}</dd></>}
        </dl>
      )}
      {card.outcome && <p className={k.outcome} data-testid="card-outcome"><b>{c("Исход:", "Outcome:")}</b> {card.outcome}</p>}
      {card.untold && <p className={k.untold} role="note" data-testid="roll-untold">{c("Ведущий не сказал, чем кончился этот бросок", "The DM did not say what came of this roll")}</p>}
    </section>
  );
}

export function DamageCard({ card, accent }: { card: DamageCardData; accent?: string | null }) {
  const c = useCopy();
  const faces = card.faces.length ? card.faces : [{ sides: null, value: card.total }];
  // MERGE_PLAY_2B: a critical's doubled dice as two rows — the dice rolled, and their double under them.
  const rows = card.critical && faces.length >= 2 && faces.length % 2 === 0 ? [faces.slice(0, faces.length / 2), faces.slice(faces.length / 2)] : [faces];
  const size = rows[0].length > 3 ? 44 : faces.length > 1 ? 52 : 60;
  // CHECK_TURN_1 Part 2: several dice of one formula roll together, then sum.
  const { rolling } = useTumble(card.key, !!(card as Fresh).fresh);
  return (
    <section className={`${k.card} ${k.damageCard}`} style={accentStyle(accent)} data-testid="damage-card" aria-label={c(`Урон: ${card.total}`, `Damage: ${card.total}`)}>
      <header className={k.damageHead}>
        <span className={k.actor}>{card.actorName}</span>
        <b className={k.title}>{c("Урон", "Damage")}{card.damageType ? ` · ${card.damageType}` : ""}</b>
      </header>
      <div className={k.body}>
        <span className={k.faceRows}>
          {rows.map((row, at) => (
            <span key={at} className={k.faceRow} data-testid="damage-row">
              <DieRoll dice={row} rolling={rolling} tone="damage" size={size} />
            </span>
          ))}
        </span>
        <span className={k.result} data-hold={rolling ? "1" : undefined}>
          <b className={k.damage}>{c(`${card.total} урона`, `${card.total} damage`)}</b>
          {card.sumLine && <span className={`${k.sum} ${k.damageSum}`}>{card.sumLine}</span>}
          {card.critical && <span className={k.small}>{c("крит: кости вдвойне", "critical: dice doubled")}</span>}
        </span>
      </div>
    </section>
  );
}

/** What a change card's undo does, when the record allows one (a thing's last revision). */
export type ChangeUndo = { label: string; run: () => void; busy?: boolean };

/** LOOT_1 item 12: the thing's own picture beside a «gained» line, when the item has one (nothing otherwise). */
function ChangeThumb({ subject }: { subject: SubjectRef }) {
  const image = useSubjectImage(subject);
  if (!image.url) return null;
  // Accepted, short-lived authenticated URLs; next/image cannot proxy them (as the inventory's own cells).
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={k.changeThumb} src={image.url} alt="" data-testid="change-thumb" />;
}

export function ChangeCard({ card, undo, thumb }: { card: ChangeCardData; undo?: ChangeUndo | null; thumb?: SubjectRef | null }) {
  const c = useCopy();
  const mark = { gained: "+", lost: "−", hurt: "♥", healed: "♥", changed: "•", pending: "…" }[card.tone];
  const word = { gained: c("получено", "gained"), lost: c("потеряно", "lost"), hurt: c("ранен", "hurt"), healed: c("лечение", "healed"),
    changed: c("изменено", "changed"), pending: c("ещё не записано", "not recorded yet") }[card.tone];
  return (
    <div className={k.change} data-testid="change-card" data-tone={card.tone}>
      <span className={k.changeMark} aria-label={word}>{mark}</span>
      {thumb && <ChangeThumb subject={thumb} />}
      <span className={k.changeText}>
        {card.tone === "pending" && <small className={k.pendingWord}>{c("ещё не записано", "not recorded yet")}</small>}
        {card.text}
      </span>
      {undo && <button type="button" className={k.undo} data-testid="change-undo" disabled={undo.busy} onClick={undo.run} title={undo.label}>{c("Отменить", "Undo")}</button>}
    </div>
  );
}

/** MERGE_PLAY_2B amendment 12: the turn's record changes as one collapsed line «3 changes» that opens into their cards. */
export function ChangesCard({ cards, undoOf, thumbOf }: { cards: readonly ChangeCardData[]; undoOf?: (card: ChangeCardData) => ChangeUndo | null;
  thumbOf?: (card: ChangeCardData) => SubjectRef | null }) {
  const c = useCopy();
  const [open, setOpen] = useState(false);
  if (!cards.length) return null;
  const n = cards.length;
  const pending = cards.filter((card) => card.tone === "pending").length;
  const label = c(`${n} ${plural(n, "изменение", "изменения", "изменений")}`, `${n} ${n === 1 ? "change" : "changes"}`);
  return (
    <div className={k.changes} data-testid="changes-card" data-open={open ? "1" : "0"} data-count={n}>
      <button type="button" className={k.changesHead} aria-expanded={open} onClick={() => setOpen((value) => !value)} data-testid="changes-toggle">
        <span>{label}{!open && <small className={k.changesPeek}> · {peek(cards)}</small>}</span>
        {pending > 0 && <small className={k.pendingWord}>{c(`${pending} ещё не записано`, `${pending} not recorded yet`)}</small>}
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && <div className={k.changesList}>{cards.map((card) => <ChangeCard key={card.key} card={card} undo={undoOf?.(card) ?? null} thumb={thumbOf?.(card) ?? null} />)}</div>}
    </div>
  );
}
/** The collapsed line's glance at what changed (amendment 12 (4): «+ vial, + key …»). */
const peek = (cards: readonly ChangeCardData[]) => {
  const mark = { gained: "+", lost: "−", hurt: "♥", healed: "♥", changed: "", pending: "…" };
  const short = (text: string) => { const bare = text.replace(/^[^:]{1,24}:\s*/u, ""); return bare.length > 26 ? `${bare.slice(0, 25)}…` : bare; };
  return `${cards.slice(0, 2).map((card) => `${mark[card.tone]}${mark[card.tone] ? " " : ""}${short(card.text)}`).join(", ")}${cards.length > 2 ? " …" : ""}`;
};
const plural = (n: number, one: string, few: string, many: string) => {
  const ten = n % 10, hundred = n % 100;
  return ten === 1 && hundred !== 11 ? one : ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? few : many;
};

/** The cards of the latest turn at the picture's edge, in the record's order (the record changes gathered into one
 * changes card at the end); folded by the reader for this turn. */
export function SurfaceCards({ cards, accent, sides, onClose, undoOf, thumbOf }: { cards: readonly TurnCard[]; accent?: string | null; sides?: CardSides; onClose?: () => void;
  undoOf?: (card: ChangeCardData) => ChangeUndo | null; thumbOf?: (card: ChangeCardData) => SubjectRef | null }) {
  const c = useCopy();
  if (!cards.length) return null;
  const changes = cards.filter((card): card is ChangeCardData => card.kind === "change");
  return (
    <div className={k.strip} data-testid="turn-cards" role="region" aria-label={c("Броски и изменения хода", "The turn's rolls and changes")}>
      {onClose && <button type="button" className={k.close} onClick={onClose} aria-label={c("Убрать карточки", "Put the cards away")}>×</button>}
      {cards.map((card) => {
        switch (card.kind) {
          case "roll": return <RollCard key={card.key} card={card} accent={accent} sides={sides} />;
          case "damage": return <DamageCard key={card.key} card={card} accent={accent} />;
          case "line": return <p key={card.key} className={k.line} data-testid="card-line">{card.text}</p>;
          case "change": return null;
        }
      })}
      <ChangesCard cards={changes} undoOf={undoOf} thumbOf={thumbOf} />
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
