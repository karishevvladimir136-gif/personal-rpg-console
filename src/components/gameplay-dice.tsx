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

/** FIX_FROM_FLAGS_1 Part 3 (flag 10): the verdict is a word — «Natural 20» / «Natural 1» for the die's own extremes, else
 * hit / miss / success / failure; the total is said once, in the line under it (`Against`), never beside the word. */
function Verdict({ check }: { check: VisibleCheck }) {
  const { t } = useLanguage();
  const c = useCopy();
  const word = check.natural === "crit" ? c("Натуральная 20", "Natural 20") : check.natural === "fumble" ? c("Натуральная 1", "Natural 1")
    : check.kind === "attack" ? (check.success ? c("Попадание", "Hit") : c("Промах", "Miss")) : check.success ? t("Success") : t("Failure");
  return (
    <div className={`moment-verdict ${check.success ? "success" : "failure"}`} data-testid="card-word">
      <span className="moment-word">{word}</span>
    </div>
  );
}

/** FIX_FROM_FLAGS_1 Part 3 (flag 10): «total 10 vs DC 10» — the sum said once on the card (an attack: «vs AC»; no number
 * given: the difficulty in words). */
function Against({ check }: { check: VisibleCheck }) {
  const { t } = useLanguage();
  const c = useCopy();
  const words = check.difficulty ? t(difficultyLabels[check.difficulty]) : null;
  const against = check.dc !== null && check.dc !== undefined
    ? (check.kind === "attack" ? c(` против КД ${check.dc}`, ` vs AC ${check.dc}`) : c(` против СЛ ${check.dc}`, ` vs DC ${check.dc}`))
    : words ? ` · ${words}` : "";
  return (
    <p className="moment-against" data-testid="card-against">
      {c("итог", "total")} <b>{check.total}</b>{against}
    </p>
  );
}

/** The addends (what the hero brings) as chips, once — FIX_FROM_FLAGS_1 Part 3 (flag 10): no «Die: 1» line and no
 * «1 + 9 = 10» equation beside them; the die shows its number, the line under the word says the total. */
function Breakdown({ check }: { check: VisibleCheck }) {
  const c = useCopy();
  const addends = checkAddends(check, c("лист и снаряжение", "sheet and gear"), { formula: c("формула", "formula"), cap: c("предел бонусов", "bonus cap") });
  if (!addends.length) return null;
  return (
    <div className="moment-breakdown">
      <ul className={turnStyles.addends} aria-label={c("Что прибавляется к кубу", "What adds to the die")} data-testid="card-addends">
        {addends.map((addend, index) => (
          <li key={index} className={turnStyles.addend}><b>{signed(addend.value)}</b><span className={turnStyles.addendSource}>{sourceLabel(addend.source, c.label)}</span></li>
        ))}
      </ul>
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

export function GameplayCheck({ check, ready = check.interactive, footer = null, ruling = null, autoRoll = false }: {
  check: VisibleCheck;
  /** CHECK_TURN_1: the player already pressed Roll on the asked check — the die falls at once, no second tap. */
  autoRoll?: boolean;
  /** The die waits for the player's tap (the turn waits for the player); a saved card shows its result. */
  ready?: boolean;
  /** Small actions at the card's foot (the allowed reroll, the withdrawal, the owner's void). */
  footer?: ReactNode;
  /** FIX_PLAY_1 Part 1: the first sentence the DM told after the card. FIX_FROM_FLAGS_1 Part 3 (flag 10): it stays in the
   * turn's prose and leaves the card's face (ROLL_CHECK_1 reads it from the record); accepted and not shown. */
  outcome?: string | null;
  /** FIX_PLAY_1 Part 2 (amendment 15-cont): a ruling's three lines — the check, its cost, its ceiling; FIX_FROM_FLAGS_1
   * Part 3 (flag 10): folded under «how it was ruled», closed, labelled to the player. */
  ruling?: { check: string; cost: string; ceiling: string } | null;
}) {
  const { t, language } = useLanguage();
  const c = useCopy();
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
      markSeen(seenKey(check));
      playback.current?.play(window.matchMedia("(prefers-reduced-motion: reduce)").matches, !ready);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [autoRoll, ready, check]);
  // FIX_FROM_FLAGS_1 Part 3 (flag 9): the tumble plays on the card's first view — an unseen card (this device has not had it
  // on screen yet) tumbles the first time it is on screen, whether its turn arrived now or was read back after a reload or
  // from another page; then it is marked seen. Reduced motion: it is marked seen and stays settled.
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = card.current;
    const key = seenKey(check);
    if (!element || ready || autoRoll || wasSeen(key) || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return;
      observer.disconnect();
      markSeen(key);
      playback.current?.play(window.matchMedia("(prefers-reduced-motion: reduce)").matches, true);
    }, { threshold: [0.5] });
    observer.observe(element);
    return () => observer.disconnect();
  }, [check, ready, autoRoll]);
  const revealed = phase === "revealed";
  const rolling = phase === "rolling";
  const keptAt = check.dice.indexOf(check.kept);
  const twoDice = check.advantage !== "normal" && check.dice.length > 1;
  const damage = (check as VisibleCheck & { damage?: Damage | null }).damage ?? null;
  const tone = revealed ? check.natural ?? null : null;
  return (
    <section ref={card} className={`gameplay-check moment-card ${revealed ? (check.success ? "success" : "failure") : "pending"} ${revealed && check.natural ? check.natural : ""}`}
      aria-label={momentTitle(check, t)} data-phase={phase} data-natural={revealed ? check.natural ?? "" : ""}>
      <div className="moment-head">
        <span className="eyebrow">{check.actorName} · {t(checkKindLabels[check.kind])}</span>
        <h4 className="moment-title">{momentTitle(check, t)}</h4>
        {tapped && revealed && <span className="moment-rolled" data-testid="card-rolled">✓ {language === "ru" ? "Брошено" : "Rolled"}</span>}
      </div>
      <div className="moment-body">
        <span className="moment-die-col">
          {/* FIX_FROM_FLAGS_1 Part 3 (flag 9): the die itself is the button — the roll while the card waits, the replay after */}
          <button type="button" className="gameplay-die moment-die" disabled={rolling}
            onClick={() => (phase === "ready" ? reveal() : reveal(true))}
            aria-label={phase === "ready" ? t("Roll the die") : c("Показать бросок ещё раз", "Replay the roll")}
            title={phase === "ready" ? t("Roll the die") : c("Показать бросок ещё раз", "Replay the roll")} data-testid="card-die">
            <DieRoll dice={(twoDice ? check.dice : [check.kept]).map((value) => ({ sides: 20, value: phase === "ready" ? null : value }))}
              dropped={twoDice ? (keptAt === 0 ? 1 : 0) : null} rolling={rolling} tone={tone} size={twoDice ? 96 : 116} />
          </button>
        </span>
        <div className="moment-side">
          {revealed ? (
            <div role="status" aria-live="polite">
              <Verdict check={check} />
              <Against check={check} />
            </div>
          ) : (
            <p className="muted moment-hint">{phase === "rolling" ? t("Rolling…") : t("The die is cast on the server; tap it to see how it fell.")}</p>
          )}
          <Breakdown check={check} />
          {!revealed && <DifficultyBlock difficulty={check.difficulty} dc={check.dc} />}
          {check.advantage !== "normal" && (
            <div className="moment-tags">
              <Badge>{[t(check.advantage === "advantage" ? "Advantage" : "Disadvantage"), check.advantageReason?.trim()].filter(Boolean).join(": ")}</Badge>
            </div>
          )}
        </div>
      </div>
      {revealed && <VerdictBand check={check} />}
      {(revealed || rolling) && damage && <DamageDice damage={damage} rolling={rolling} />}
      {ruling && (ruling.check || ruling.cost || ruling.ceiling) && (
        <details className="moment-how" data-testid="card-ruling">
          <summary>{c("как это решено", "how it was ruled")}</summary>
          <dl className="moment-ruling">
            {ruling.check && <><dt>{c("Что бросаешь", "Your roll")}</dt><dd>{ruling.check}</dd></>}
            {ruling.cost && <><dt>{c("Чего стоит", "What it costs you")}</dt><dd>{ruling.cost}</dd></>}
            {ruling.ceiling && <><dt>{c("Самое большее", "The most it can give")}</dt><dd>{ruling.ceiling}</dd></>}
          </dl>
        </details>
      )}
      {!revealed && phase === "ready" && (
        <Button primary onClick={() => reveal()}>{t("Roll the die")}</Button>
      )}
      {(revealed || footer) && (
        <div className="moment-foot">
          {revealed && <button type="button" className="text-link moment-replay" onClick={() => reveal(true)}>{t("Replay presentation")}</button>}
          {footer}
        </div>
      )}
    </section>
  );
}

// FIX_FROM_FLAGS_1 Part 3 (flag 9): the cards this device has had on screen — the «unseen» mark is the absence of the card's
// key here (the check and its roll number: a reroll is a new roll to see). Kept to the latest 600.
const SEEN_KEY = "rpg-seen-checks-v1";
const seenKey = (check: Pick<VisibleCheck, "id" | "rollNumber">) => `${check.id}:${check.rollNumber ?? 1}`;
let seenCache: string[] | null = null;
function seenList(): string[] {
  if (seenCache) return seenCache;
  try { const raw = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]"); seenCache = Array.isArray(raw) ? raw.filter((row): row is string => typeof row === "string") : []; }
  catch { seenCache = []; }
  return seenCache;
}
export function wasSeen(key: string): boolean {
  return typeof window === "undefined" || seenList().includes(key);
}
export function markSeen(key: string) {
  if (typeof window === "undefined" || wasSeen(key)) return;
  seenCache = [...seenList(), key].slice(-600);
  try { window.localStorage.setItem(SEEN_KEY, JSON.stringify(seenCache)); } catch { /* this page only */ }
}
