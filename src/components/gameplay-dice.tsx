"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createDicePlayback, type PlaybackPhase } from "@/lib/dice-preview";
import type { VisibleCheck } from "@/lib/gameplay/contracts";
import { checkAddends } from "@/lib/ui/turn-timeline";
import { useLanguage } from "./language-context";
import { useCopy } from "./registry/primitives";
import { Badge, Button } from "./ui";
import { DieRoll } from "./dice/die-roll";
import { sumText } from "./dice/die-model";
import { parseDiceFormula } from "./play-surface/dice-glyphs";
import turnStyles from "./registry/turn.module.css";

// The roll card as a moment in the story (polish group 2): the reason in words,
// the die and the number big, success or failure, the bonuses with their
// sources, advantage and why, the difficulty in words. The result is already
// recorded by the server; this presentation never rolls again.
// Fix run after session 2, stage C (items 43, 44): every addend of the total is visible — the die kept, the part
// that comes from the sheet and the worn items, each bonus of the fiction with its source — and the card waits
// for the player's tap only while its turn waits for the player (a saved card shows its result).

const checkKindLabels: Record<VisibleCheck["kind"], string> = {
  skill: "Skill check",
  attack: "Attack roll",
  save: "Saving throw",
  transform: "Transformation check",
};

const difficultyLabels: Record<NonNullable<VisibleCheck["difficulty"]>, string> = {
  easy: "an easy task",
  normal: "an ordinary task",
  hard: "a hard task",
  very_hard: "a very hard task",
  nearly_impossible: "a nearly impossible task",
};

export function momentTitle(check: VisibleCheck, t: (key: string) => string) {
  return check.reason?.trim() || t(checkKindLabels[check.kind]);
}

const signed = (value: number) => `${value >= 0 ? "+" : "−"}${Math.abs(value)}`;
/** Fix S3-pre 2.4 (row F-play-9): a sheet stat's key as a source («attack», «level») reads in the campaign's words. */
function sourceLabel(source: string, label: (phrase: string) => string): string {
  const capital = source.charAt(0).toLocaleUpperCase() + source.slice(1);
  const viaCapital = label(capital);
  return viaCapital !== capital ? viaCapital : label(source);
}

function Verdict({ check }: { check: VisibleCheck }) {
  const { t } = useLanguage();
  const c = useCopy();
  // CHECK_TURN_1: an attack's headline agrees with its band (HIT / MISS), not «Success».
  const word = check.natural === "crit" ? t("Critical!") : check.natural === "fumble" ? t("A natural one")
    : check.kind === "attack" ? (check.success ? c("Попадание", "Hit") : c("Промах", "Miss")) : check.success ? t("Success") : t("Failure");
  return (
    <div className={`moment-verdict ${check.success ? "success" : "failure"}`}>
      <span className="moment-word">{word}</span>
      <strong className="moment-total">{check.total}</strong>
    </div>
  );
}

/** The addends before the roll (what the hero brings), the die and the sum once it is revealed. */
function Breakdown({ check, revealed }: { check: VisibleCheck; revealed: boolean }) {
  const c = useCopy();
  const addends = checkAddends(check, c("лист и снаряжение", "sheet and gear"), { formula: c("формула", "formula"), cap: c("предел бонусов", "bonus cap") });
  const dice = check.advantage !== "normal"
    ? c(`Два куба: ${check.dice.join(" и ")} — взят ${check.advantage === "advantage" ? "больший" : "меньший"}, ${check.kept}`,
      `Two dice: ${check.dice.join(" and ")} — the ${check.advantage === "advantage" ? "higher" : "lower"} one counts, ${check.kept}`)
    : c(`Куб: ${check.kept}`, `Die: ${check.kept}`);
  return (
    <div className="moment-breakdown">
      {revealed && <p className={turnStyles.diceLine}>{dice}</p>}
      {addends.length > 0 && (
        <ul className={turnStyles.addends} aria-label={c("Что прибавляется к кубу", "What adds to the die")}>
          {addends.map((addend, index) => (
            <li key={index} className={turnStyles.addend}><b>{signed(addend.value)}</b><span className={turnStyles.addendSource}>{sourceLabel(addend.source, c.label)}</span></li>
          ))}
        </ul>
      )}
      {revealed && addends.length > 0 && (
        <p className={turnStyles.equation}>{`${check.kept} ${addends.map((addend) => `${addend.value >= 0 ? "+" : "−"} ${Math.abs(addend.value)}`).join(" ")} = ${check.total}`}</p>
      )}
    </div>
  );
}

/** CHECK_TURN_1 Part 2: the difficulty in its own block — the words large; the number only when the DM gave one (and the
 * campaign shows it: `dc` is null otherwise). */
export function DifficultyBlock({ difficulty, dc }: { difficulty: VisibleCheck["difficulty"] | null | undefined; dc: number | null | undefined }) {
  const { t } = useLanguage();
  const c = useCopy();
  if (!difficulty && (dc === null || dc === undefined)) return null;
  const words = difficulty ? t(difficultyLabels[difficulty]) : null;
  return (
    <div className="moment-dc" data-testid="card-difficulty">
      <small>{c("Сложность", "Difficulty")}</small>
      {words && <b>{words}</b>}
      {dc !== null && dc !== undefined && <span className="moment-dc-number">{t("DC {value}", { value: dc })}</span>}
    </div>
  );
}

/** CHECK_TURN_1 Part 2: the verdict across the card; a natural 20 or 1 is its own word, and the card flashes once. */
function VerdictBand({ check }: { check: VisibleCheck }) {
  const c = useCopy();
  const word = check.natural === "crit" ? c("КРИТИЧЕСКИЙ УСПЕХ", "CRITICAL SUCCESS") : check.natural === "fumble" ? c("КРИТИЧЕСКИЙ ПРОВАЛ", "CRITICAL FAILURE")
    : check.kind === "attack" ? (check.success ? c("ПОПАДАНИЕ", "HIT") : c("ПРОМАХ", "MISS")) : check.success ? c("УСПЕХ", "SUCCESS") : c("ПРОВАЛ", "FAILURE");
  return <div className="moment-band" data-natural={check.natural ?? undefined} data-success={check.success ? "1" : "0"} data-testid="card-verdict">{word}</div>;
}

type Damage = { formula?: string | null; dice?: readonly number[] | null; modifier?: number | null; total: number; type?: string | null };
/** The damage the check carried (an attack's hit, a save's harm): its dice in their shape, rolled together, and the sum. */
function DamageDice({ damage, rolling }: { damage: Damage; rolling: boolean }) {
  const c = useCopy();
  const parsed = parseDiceFormula(damage.formula ?? null);
  const dice = damage.dice ?? [];
  if (!dice.length) return null;
  const modifier = damage.modifier ?? parsed?.modifier ?? 0;
  return (
    <div className="moment-damage" data-testid="card-damage">
      <small>{c("Урон", "Damage")}{damage.type ? ` · ${damage.type}` : ""}</small>
      <DieRoll dice={dice.map((value) => ({ sides: parsed?.sides ?? null, value }))} rolling={rolling} tone="damage" size={54} />
      <span className="moment-sum">{sumText(dice, modifier, damage.total)}</span>
    </div>
  );
}

/** The answer cards that already fell on this page (CHECK_TURN_1): a re-render or the Story re-opened shows them settled. */
const autoRolled = new Set<string>();

export function GameplayCheck({ check, ready = check.interactive, footer = null, outcome = null, ruling = null, autoRoll = false }: {
  check: VisibleCheck;
  /** CHECK_TURN_1: the player already pressed Roll on the asked check — the die falls at once, no second tap. */
  autoRoll?: boolean;
  /** The die waits for the player's tap (the turn waits for the player); a saved card shows its result. */
  ready?: boolean;
  /** A small action under the card (the allowed reroll). */
  footer?: ReactNode;
  /** FIX_PLAY_1 Part 1: the first sentence the DM told after the card — the card's «Outcome:» line. */
  outcome?: string | null;
  /** FIX_PLAY_1 Part 2 (amendment 15-cont): a ruling's three lines on the card — the check, its cost, its ceiling. */
  ruling?: { check: string; cost: string; ceiling: string } | null;
}) {
  const { t, language } = useLanguage();
  const [phase, setPhase] = useState<PlaybackPhase>(ready ? "ready" : "revealed");
  // MERGE_PLAY_2B (amendment 9 continued): the card the player tapped flips to «✓ Rolled» once its die has fallen.
  const [tapped, setTapped] = useState(false);
  // The turn went on without the tap («Дальше»): the result is told, so the card shows it.
  const [wasReady, setWasReady] = useState(ready);
  if (wasReady !== ready) {
    setWasReady(ready);
    if (!ready && phase === "ready") setPhase("revealed");
  }
  const playback = useRef<ReturnType<typeof createDicePlayback> | null>(null);
  useEffect(() => {
    const controller = createDicePlayback({ initialPhase: ready ? "ready" : "revealed", onPhase: setPhase });
    playback.current = controller;
    return () => { controller.dispose(); playback.current = null; };
  }, [check.id, check.rollNumber, ready]);
  const reveal = (replay = false) => {
    if (!replay) setTapped(true);
    return playback.current?.play(window.matchMedia("(prefers-reduced-motion: reduce)").matches, replay);
  };
  useEffect(() => {
    // CHECK_TURN_1: the Roll button was the tap. A card that waits falls at once; a saved one (the outcome turn this page
    // watched arrive) tumbles once and settles — never again on this page.
    if (!autoRoll || autoRolled.has(check.id)) return;
    const frame = window.requestAnimationFrame(() => {
      autoRolled.add(check.id);
      playback.current?.play(window.matchMedia("(prefers-reduced-motion: reduce)").matches, !ready);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [autoRoll, ready, check.id, check.rollNumber]);
  const revealed = phase === "revealed";
  const rolling = phase === "rolling";
  const keptAt = check.dice.indexOf(check.kept);
  const twoDice = check.advantage !== "normal" && check.dice.length > 1;
  const damage = (check as VisibleCheck & { damage?: Damage | null }).damage ?? null;
  return (
    <section className={`gameplay-check moment-card ${revealed ? (check.success ? "success" : "failure") : "pending"} ${revealed && check.natural ? check.natural : ""}`}
      aria-label={momentTitle(check, t)}>
      <div className="moment-head">
        <span className="eyebrow">{check.actorName} · {t(checkKindLabels[check.kind])}</span>
        <h4 className="moment-title">{momentTitle(check, t)}</h4>
        {tapped && revealed && <span className="moment-rolled" data-testid="card-rolled">✓ {language === "ru" ? "Брошено" : "Rolled"}</span>}
      </div>
      <div className="moment-body">
        <span className="moment-die-col">
          <button type="button" className="gameplay-die moment-die" disabled={phase !== "ready"}
            onClick={() => reveal()} aria-label={t("Roll the die")}>
            <DieRoll dice={(twoDice ? check.dice : [check.kept]).map((value) => ({ sides: 20, value: phase === "ready" ? null : value }))}
              dropped={twoDice ? (keptAt === 0 ? 1 : 0) : null} rolling={rolling} tone={revealed ? check.natural ?? null : null} size={twoDice ? 92 : 104} />
          </button>
          {revealed && <span className="moment-sum" data-testid="card-sum">{sumText([check.kept], check.modifier, check.total)}</span>}
        </span>
        <div className="moment-side">
          {revealed ? (
            <div role="status" aria-live="polite">
              <Verdict check={check} />
            </div>
          ) : (
            <p className="muted moment-hint">{phase === "rolling" ? t("Rolling…") : t("The die is cast on the server; tap it to see how it fell.")}</p>
          )}
          <Breakdown check={check} revealed={revealed} />
          <DifficultyBlock difficulty={check.difficulty} dc={check.dc} />
          <div className="moment-tags">
            {check.advantage !== "normal" && (
              <Badge>{[t(check.advantage === "advantage" ? "Advantage" : "Disadvantage"), check.advantageReason?.trim()].filter(Boolean).join(": ")}</Badge>
            )}
          </div>
        </div>
      </div>
      {revealed && <VerdictBand check={check} />}
      {(revealed || rolling) && damage && <DamageDice damage={damage} rolling={rolling} />}
      {ruling && (ruling.check || ruling.cost || ruling.ceiling) && (
        <dl className="moment-ruling" data-testid="card-ruling">
          {ruling.check && <><dt>{language === "ru" ? "Проверка" : "Check"}</dt><dd>{ruling.check}</dd></>}
          {ruling.cost && <><dt>{language === "ru" ? "Цена" : "Cost"}</dt><dd>{ruling.cost}</dd></>}
          {ruling.ceiling && <><dt>{language === "ru" ? "Предел" : "Ceiling"}</dt><dd>{ruling.ceiling}</dd></>}
        </dl>
      )}
      {revealed && outcome && (
        <p className="moment-outcome" data-testid="card-outcome"><b>{language === "ru" ? "Исход:" : "Outcome:"}</b> {outcome}</p>
      )}
      {!revealed && phase === "ready" && (
        <Button primary onClick={() => reveal()}>{t("Roll the die")}</Button>
      )}
      {revealed && check.interactive && (
        <button type="button" className="text-link moment-replay" onClick={() => reveal(true)}>{t("Replay presentation")}</button>
      )}
      {footer}
    </section>
  );
}
