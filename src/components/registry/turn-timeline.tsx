"use client";

import { useOwnerMode } from "@/lib/ui/owner-mode";
import { useEffect, useState, type ReactNode } from "react";
import { Dices } from "lucide-react";
import type { PublicTurn, ResumeInput, VisibleCheck } from "@/lib/gameplay/contracts";
import { StoryText } from "../narration-names";
import { cardState, rerollableCards, voidable, waitingCards } from "@/lib/gameplay/card-state";
import {
  buildTurnTimeline,
  pauseWords,
  rollLines,
  shownStatus,
  type LiveTrace,
  type TimelineItem,
  type TurnPause,
} from "@/lib/ui/turn-timeline";
import { GameplayCheck } from "../gameplay-dice";
import { askDifficultyWords } from "@/lib/gameplay/asked-check";
import { arrivedOnPage } from "../dice/die-roll";
import { untoldLine } from "@/lib/gameplay/dm-loop/roll-outcome";
import { useCopy } from "./primitives";
import t from "./turn.module.css";

/** True once `key` has not changed for `ms` while `active` (the stream went quiet in the middle of a turn). */
function useQuiet(key: string, active: boolean, ms = 1600) {
  const [quietKey, setQuietKey] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setQuietKey(key), ms);
    return () => window.clearTimeout(timer);
  }, [key, active, ms]);
  return active && quietKey === key;
}

/** One roll made for the player by the DM: who, what, the number and the outcome, in place in the story. */
export function RollChip({ who, text, tone }: { who: string | null; text: string; tone: "success" | "failure" | null }) {
  return (
    <div className={t.chip} data-tone={tone ?? undefined}>
      <Dices size={15} aria-hidden="true" className={t.chipIcon} />
      <span className={t.chipLine}>{who && <strong className={t.chipWho}>{who}</strong>}{who ? " · " : ""}{text}</span>
    </div>
  );
}

/** The named pause of a running turn; `action` sits next to the words («Дальше» at the player's roll). */
export function TurnPauseLine({ pause, action, note }: { pause: TurnPause; action?: ReactNode; note?: ReactNode }) {
  const c = useCopy();
  return (
    <div className={t.pause} data-kind={pause.kind} role="status" aria-live="polite">
      <span className={t.pauseMark} aria-hidden="true" />
      <span className={t.pauseWords}>{pauseWords(pause, c.ru ? "ru" : "en")}</span>
      {action}
      {note && <span className={t.pauseNote}>{note}</span>}
    </div>
  );
}

/** Fix S4 run 1 (item 3): a card withdrawn at the table is gone — one quiet line keeps its place in the story. */
function WithdrawnCard({ check }: { check: VisibleCheck }) {
  const c = useCopy();
  const reason = check.withdrawn?.reason?.trim();
  const who = check.withdrawn?.by === "dm" ? c("ведущим", "by the DM") : c("тобой", "by you");
  return (
    <div className={t.withdrawn} role="note">
      <span>{c(`Проверка снята за столом (${who}): `, `Check withdrawn at the table (${who}): `)}{check.reason?.trim() || c("проверка", "a check")}</span>
      {reason && <span className={t.pendingNote}>{reason}</span>}
    </div>
  );
}

/** The turn as one timeline: the told text, each roll in its place, the continuation, then the named pause. */
export function TurnTimeline({ turn, trace, label, heroId, party, companionRolls = "dm", rollsWait = false, rerollCount = null, running = false, recording = false, busy, onCommand, continueAction, canVoid = false, part = "all" }: {
  turn: PublicTurn;
  /** FIX_FROM_FLAGS_1 Part 1: a split turn (turn-layout.tsx) shows its roll cards beside the told text — «cards» is the wide
   * column's part (the cards, the dice on their way, the roll chips), «text» the prose column's (the told text, the
   * asked line, the out-of-game notes, the pause); «all» is the one timeline, each roll in its place. */
  part?: "all" | "cards" | "text";
  trace: LiveTrace | null;
  /** The narration's eyebrow («Ведущий»; the game screen hides it). */
  label: string;
  heroId: string | null;
  party: string[];
  companionRolls?: "dm" | "player";
  /** The campaign's dice settings make the player's rolls wait for the player. */
  rollsWait?: boolean;
  /** Fix S3-pre A-37: the session's rerolls left of its allowance, shown on the hero's card while the turn waits.
   * Fix S4 run 1 (item 11r): `left: null` — unlimited (the card says so). */
  rerollCount?: { left: number; of: number } | { left: null; of: null } | null;
  /** Fix S4 run 1 (item 3): this turn's rolled cards offer the owner's «Void this roll» (the latest story turn). */
  canVoid?: boolean;
  /** The player's «Дальше» or reroll for this turn is running. */
  running?: boolean;
  /** The composer knows the records are being written (the stream said so). */
  recording?: boolean;
  busy: boolean;
  onCommand: (action: ResumeInput["action"], checkId?: string | null) => void;
  /** «Дальше» while the turn waits for the player's roll. */
  continueAction?: ReactNode;
}) {
  const c = useCopy();
  const ownerMode = useOwnerMode().on;
  // A failed or cancelled turn changed nothing: its provisional text and rolls are not shown.
  const told = turn.status === "failed" || turn.status === "cancelled" ? null : trace;
  const shown = shownStatus(turn, told, running);
  const status = recording && shown !== "committed" && shown !== "failed" && shown !== "cancelled" ? "recording" : shown;
  // A paused turn after a reload or a restart: the server's told text when this page has no stream of it.
  const text = turn.narration ?? (told?.view.text || turn.told) ?? "";
  const telling = status === "generating" || status === "pending";
  const quiet = useQuiet(`${told?.view.text.length ?? 0}:${told?.view.changes.length ?? 0}:${status}`, telling && !!text.trim());
  const built = buildTurnTimeline({
    text, rolls: rollLines(turn, told), checks: turn.checks, heroId, party, companionRolls, status,
    idle: quiet, working: told?.view.working, rollsWait, language: c.ru ? "ru" : "en",
  });
  const items = part === "all" ? built.items : built.items.filter((item) => (item.kind === "text") === (part === "text"));
  const pause = part === "cards" ? null : built.pause;
  const awaiting = status === "awaiting_confirmation";
  // Fix S4 run 1 (items 3, 11r): only the cards of this pause wait; a card resolved at an earlier pause, withdrawn or
  // voided never shows «Roll the die» again, and each waiting card has its own reroll, named by its title.
  const waiting = awaiting ? waitingCards(turn) : [];
  const rerollable = awaiting && rerollableCards(turn).length > 0;
  const withdrawnOnly = awaiting && !waiting.length && turn.checks.some((check) => check.withdrawn);
  const lastText = [...items].reverse().find((item) => item.kind === "text")?.key;
  const caretOn = telling && !quiet && !pause && items.at(-1)?.kind === "text";
  if (!items.length && !pause) return null;
  const card = (check: VisibleCheck, key: string) => {
    const state = cardState(turn, check);
    if (state === "withdrawn") return <WithdrawnCard key={key} check={check} />;
    const live = awaiting && state === "waiting";
    const title = check.reason?.trim() || c("проверка", "the check");
    const hero = check.actorId === heroId;
    const footer = live ? (
      <>
        {check.canReroll && !check.bundledDamage && (
          <button type="button" className={`text-link ${t.reroll}`} disabled={busy} onClick={() => onCommand("reroll", check.id)}>
            {c(`Запросить разрешённый переброс — ${title}`, `Request an allowed reroll — ${title}`)}
          </button>
        )}
        {/* Fix S4 run 1 (11k's gap): a roll that carried its damage takes no reroll — a new die would not redo the damage. */}
        {check.bundledDamage && (
          <span className={t.rerollCount} role="note">{c("Без переброса: урон этого броска уже нанесён, новый кубик его не переиграет.", "No reroll here: this roll's damage is already dealt, and a new die would not redo it.")}</span>
        )}
        {rerollCount && hero && (
          <span className={t.rerollCount}>{rerollCount.left === null ? c("перебросов: без ограничений", "Rerolls left: unlimited")
            : c(`перебросов осталось ${rerollCount.left} из ${rerollCount.of}`, `Rerolls left: ${rerollCount.left} of ${rerollCount.of}`)}</span>
        )}
        {/* The owner's objection: the card goes, the turn goes on without it (the DM is told). */}
        <button type="button" className={`text-link ${t.reroll}`} disabled={busy} onClick={() => onCommand("withdraw", check.id)}>
          {c("Снять эту проверку", "Withdraw this check")}
        </button>
      </>
    ) : state === "voided" ? (
      <span className={t.rerollCount} role="note">{c("Отменён владельцем: этого броска не было (поправка в записи).", "Voided by the owner: this roll did not happen (a correction in the record).")}</span>
    ) : canVoid && ownerMode && hero && voidable(turn, check) ? (
      // FIX_FROM_FLAGS_1 Part 3 (flag 10): the owner's correction, a small link at the card's foot, in owner mode only
      <button type="button" className={`text-link ${t.reroll}`} disabled={busy} onClick={() => onCommand("void", check.id)} data-testid="card-void">
        {c("Отменить этот бросок", "Void this roll")}
      </button>
    ) : null;
    // FIX_PLAY_1 Part 1: the card's «Outcome:» line, its ruling, and — when the DM never told what came of it — the
    // interface line under it (never a silent pass).
    const lines = turn.cardLines ?? null;
    const untold = state === "resolved" && !!lines?.untold?.includes(check.id);
    // CHECK_TURN_1: the outcome turn's first card is the check the player rolled with the Roll button — it falls at once.
    const answered = turn.mode === "game" && turn.input.startsWith("🎲 ") && turn.checks[0]?.id === check.id && arrivedOnPage(turn.created_at);
    const shownCard = <GameplayCheck key={key} check={check} ready={live && check.interactive} footer={footer} autoRoll={answered}
      outcome={state === "resolved" ? lines?.outcome?.[check.id] ?? null : null} ruling={lines?.ruling?.[check.id] ?? null} />;
    if (!untold) return shownCard;
    return (
      <div key={key} className={t.cardWithNote}>
        {shownCard}
        <p className={t.untold} role="note" data-testid="roll-untold">{untoldLine(c.ru)}</p>
      </div>
    );
  };
  const render = (item: TimelineItem) => {
    switch (item.kind) {
      case "text":
        return (
          <div key={item.key} className={`prose ${t.text}`}>
            <StoryText text={item.text} />{caretOn && item.key === lastText && <span className={t.caret} aria-hidden="true" />}
          </div>
        );
      case "card":
        return card(item.check, item.key);
      case "pending":
        return (
          <div key={item.key} className={t.pending}>
            <Dices size={18} aria-hidden="true" />
            <span className={t.pendingTitle}>{item.title}</span>
            <span className={t.pendingNote}>{c("куб брошен — карточка сейчас появится", "the die is cast — the card is on its way")}</span>
          </div>
        );
      case "chip":
        return <RollChip key={item.key} who={item.who} text={item.text} tone={item.tone} />;
    }
  };
  if (part === "cards") return <div className={`gameplay-turn-cards ${t.timeline}`} data-testid="turn-cards">{items.map(render)}</div>;
  return (
    <article className="gameplay-narration">
      <span className="eyebrow">{label}</span>
      <div className={t.timeline}>
        {items.map(render)}
        {/* CHECK_TURN_1: the turn ended on the hero's check — the line stays in the Story (the card is in the ribbon). */}
        {turn.status === "committed" && turn.askedCheck && (
          <p className={t.asked} role="note" data-testid="asked-line">
            🎲 {c("Проверка", "Check")}: {turn.askedCheck.reason}
            {(turn.askedCheck.dc !== null || turn.askedCheck.difficulty) && <> · {[askDifficultyWords(turn.askedCheck.difficulty, c.ru), turn.askedCheck.dc !== null ? c(`СЛ ${turn.askedCheck.dc}`, `DC ${turn.askedCheck.dc}`) : null].filter(Boolean).join(", ")}</>}
          </p>
        )}
        {/* FIX_PLAY_1 Part 2 item 6: the DM's out-of-game notes are not prose — an interface line under it, grey, labelled. */}
        {!!turn.outOfGame?.length && (
          <div className={t.offTable} role="note" data-testid="out-of-game">
            <span className={t.offTableLabel}>{c("Вне игры", "Out of game")}</span>
            {turn.outOfGame.map((note, index) => <span key={index} className={t.offTableNote}>{note}</span>)}
          </div>
        )}
        {pause && (
          <TurnPauseLine pause={pause} action={awaiting ? continueAction : null}
            note={withdrawnOnly ? c("Проверку сняли — «Дальше» продолжит ход без неё.", "The check was withdrawn — «Onward» goes on without it.")
              : rerollable ? c("Правила кампании дают здесь переброс; новый куб заменит этот.", "The campaign's rules grant a reroll here; the new die replaces this one.") : null} />
        )}
      </div>
    </article>
  );
}
