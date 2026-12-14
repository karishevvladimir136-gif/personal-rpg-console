// CHECK_TURN_1 Part 1, the server's side of the check that ends the turn (asked-check.ts holds the rules both sides read):
//   * the asking turn — a reply that goes on after ask_check is refused once with the reason (the text after the call is
//     not kept either way), like the «told before the roll» refusal of finish_turn;
//   * the answer turn — the Roll button's line: the asked check is rolled by the server through the real `roll` as the
//     turn's first receipt (fair dice, a receipt, never rolled twice on a resume), and the DM's opening message is the
//     result («Persuasion 23 against hard: success; natural 20») instead of the player's line; any other game line
//     withdraws the check and the DM is told so before the line.
// Shared by the single loop (loop.ts) and the writer/bookkeeper split (two-pass/runtime.ts).
import { checkMarks, closedCheck } from "./check-corrections.ts";
import type { RecordedCheck, RuntimeSource, TurnLease } from "../server-contracts.ts";
import type { TurnInput, VisibleCheck } from "../contracts.ts";
import { askBefore, askResultLine, type AskedCheck } from "../asked-check.ts";
import { isDisplayedCheck, visibleChecks } from "../dice.ts";
import type { DmLoopCheckpoint, DmLoopDiagnostic, DmLoopMeta, DmLoopReceipt, DmLoopReceiptResult, DmLoopToolCall } from "./contracts.ts";
import { ASK_ROLL_CALL, ASK_TAIL_CHARS, executeDmLoopTool, hiddenDcKey, type ToolContext } from "./execute.ts";
import { ShadowState } from "./shadow.ts";
import { rollToolOutput, type OwnRollIds } from "./standing-roll.ts";

/** The answer turn's own roll call: the asked check's `roll`, named by the ask; a hidden DC's number (PLAY_4_FIXES_2
 * item 7: kept out of the public turn) comes back from its private fact. */
export function answerRollCall(ask: AskedCheck, hiddenDc: number | null = null): DmLoopToolCall {
  const args = structuredClone(ask.roll) as DmLoopToolCall["arguments"];
  return { id: `${ASK_ROLL_CALL}:${ask.id}`, name: "roll", arguments: hiddenDc !== null && args.dc === undefined ? { ...args, dc: hiddenDc } : args };
}
/** Whether a receipt is the answer turn's roll of the asked check (made by the server, never by the model). */
export function isAnswerReceipt(receipt: Pick<DmLoopReceipt, "call">): boolean {
  return receipt.call.name === "roll" && receipt.call.id.startsWith(`${ASK_ROLL_CALL}:`);
}

/** The turn meta after one more call's meta: the asked check stays whichever of ask_check and finish_turn came last, and
 * a choice gives way to it (the turn ends on the check, not on chips). */
export function mergeMeta(previous: DmLoopMeta | null | undefined, next: DmLoopMeta): DmLoopMeta {
  if (next.askedCheck && previous)
    return { ...previous, spotlight: [...new Set([...previous.spotlight, ...next.spotlight])], askedCheck: next.askedCheck, choice: null };
  const askedCheck = next.askedCheck ?? previous?.askedCheck ?? null;
  return askedCheck ? { ...next, askedCheck, choice: null } : next;
}

const TEXT = {
  en: {
    narrateNow: "The turn ends on the check you asked for, but the player has not seen any narration yet. Write the narration up to the moment of the check now, as text, in the campaign language, and stop there: its outcome comes after the player's roll. No tool calls.",
    narrated: (chars: number) => `ask_check is the turn's last word, but the reply went on after it (${chars} characters): that tells the outcome before the roll, and that text is not kept. Call ask_check again as the very last thing, with no text after it — or, if no roll is needed after all, say what happens.`,
    answered: (line: string, record: string) => `The player rolled the check your last turn asked for; the card shows it: ${line}. The roll's record: ${record}\nTell now what comes of it, within that result, then the next moment, and end on the next question: one or two paragraphs in all. The numbers stay on the card.`,
    untoldFirst: "A roll the player saw this turn has no outcome told yet. Tell it first in the text, then ask for the check as the very last thing.",
    refused: (reason: string) => `(The check your last turn asked for could not be rolled: ${reason} It is withdrawn; the player pressed Roll. Say what happens without it.)`,
    withdrawn: (reason: string) => `(The check your last turn asked for — «${reason}» — was not rolled: the player wrote this instead. It is withdrawn; take the line as the new turn.)`,
  },
  ru: {
    narrateNow: "Ход кончается на проверке, которую ты попросил, но игрок ещё не видел рассказа. Напиши рассказ до момента проверки сейчас, текстом, на языке кампании, и остановись: исход будет после броска игрока. Без инструментов.",
    narrated: (chars: number) => `ask_check — последнее слово хода, а ответ продолжился после него (${chars} знаков): так исход сказан до броска, и этот текст не сохранён. Вызови ask_check ещё раз самым последним, без текста после него — или, если бросок всё-таки не нужен, скажи, что происходит.`,
    answered: (line: string, record: string) => `Игрок бросил проверку, которую просил твой прошлый ход; карточка её показывает: ${line}. Запись броска: ${record}\nСкажи сейчас, что из неё вышло, в границах этого результата, потом следующий момент, и закончи следующим вопросом: всего один-два абзаца. Числа остаются на карточке.`,
    untoldFirst: "У броска, который игрок видел в этом ходу, исход ещё не сказан. Сначала скажи его текстом, потом попроси проверку самым последним.",
    refused: (reason: string) => `(Проверку, которую просил твой прошлый ход, бросить не удалось: ${reason} Она снята; игрок нажал «Бросить». Скажи, что происходит, без неё.)`,
    withdrawn: (reason: string) => `(Проверку, которую просил твой прошлый ход, — «${reason}» — не бросили: игрок написал вот это. Проверка снята; прими эту строку как новый ход.)`,
  },
} as const;

/** The nudge when a turn ends on ask_check before any narration. */
export const askNarrateNow = (ru: boolean) => (ru ? TEXT.ru : TEXT.en).narrateNow;

/** The refusal of an ask_check while a roll the player saw this turn stands untold (the same message rolled it, say). */
export function askUntoldRefusal(ru: boolean): DmLoopReceiptResult {
  return { ok: false, reason: (ru ? TEXT.ru : TEXT.en).untoldFirst, hint: null, summary: "ask_check: a shown roll untold" };
}
/** The calls of one message in the order they are recorded, ask_check last (the turn's last word, after the rolls
 * and the bookkeeping of its own message). */
export function askLast<T extends { name: string }>(calls: readonly T[]): T[] {
  return [...calls.filter((call) => call.name !== "ask_check"), ...calls.filter((call) => call.name === "ask_check")];
}

/** What a reply wrote after its ask_check call: the text kept (before the call) and the tail (after it). */
export function askTail(text: string, callAt: number | undefined): { kept: string; tail: string } {
  if (callAt === undefined || callAt >= text.length) return { kept: text, tail: "" };
  return { kept: text.slice(0, callAt).replace(/\s+$/u, ""), tail: text.slice(callAt) };
}
/** Whether a tail after ask_check is narration that went on (a short line — «Roll for it.» — is only left out). */
export const tailNarrates = (tail: string) => tail.replace(/\s+/gu, " ").trim().length > ASK_TAIL_CHARS;
/** The refusal of an ask_check whose reply went on narrating (the call is not executed). */
export function askNarratedRefusal(chars: number, ru: boolean): DmLoopReceiptResult {
  return { ok: false, reason: (ru ? TEXT.ru : TEXT.en).narrated(chars), hint: null, summary: "ask_check: the reply went on after it" };
}

/** The card the stream shows while the answer turn runs (before the committed record reaches the screen). */
export function liveCheckOf(source: RuntimeSource, check: RecordedCheck): VisibleCheck | null {
  return visibleChecks(source, [check])[0] ?? null;
}

export type AnswerStep = {
  /** The check the previous turn asked for, when this turn answers or withdraws it. */
  asked: ReturnType<typeof askBefore>;
  /** The answer's receipt (this turn's or a resumed one's). */
  receipt: DmLoopReceipt | null;
  /** The rolled check waits for the player (an allowed reroll or Heroic Inspiration): the turn pauses before the DM. */
  pause: boolean;
};

/** A batch may stop after the die is durable but before the tool results and
 * the confirmation pause are checkpointed. Never re-execute that die. */
export function interruptedCheck(loop: DmLoopCheckpoint, receipt: DmLoopReceipt, checks: RecordedCheck[]) {
  const id = receipt.result.ok ? receipt.result.check?.id : null;
  if (!id || closedCheck(checkMarks(loop.diagnostics), id)) return null;
  if (loop.transcript.some((message) => message.role === "tool_results" &&
      message.results.some((result) => result.callId === receipt.call.id))) return null;
  return checks.find((check) => check.id === id) ?? null;
}

/** The answer turn's first step: roll the asked check (once — a resume finds its receipt) through the real `roll`, as
 * receipt 0; record the check; say whether it pauses for the player. A withdrawal records its mark. */
export async function answerAskedCheck(input: {
  source: RuntimeSource; turn: TurnInput; loop: DmLoopCheckpoint; checks: RecordedCheck[]; shadow: ShadowState; lease: TurnLease;
  ctx: ToolContext; recordDmTool: (lease: TurnLease, position: number, call: DmLoopToolCall, result: DmLoopReceiptResult) => Promise<DmLoopReceipt>;
  pauses: (check: RecordedCheck) => boolean; diagnostic: (entry: DmLoopDiagnostic) => void;
  live: (check: VisibleCheck | null, summary: string) => void;
}): Promise<AnswerStep> {
  const { source, turn, loop } = input;
  const asked = askBefore(source.runtime.turns, { operationId: turn.operationId, mode: turn.mode, input: turn.input });
  if (!asked) return { asked, receipt: null, pause: false };
  const recorded = loop.receipts.find(isAnswerReceipt) ?? null;
  if (!asked.answered) {
    if (!loop.diagnostics.some((row) => row.kind === "ask_withdrawn")) input.diagnostic({ kind: "ask_withdrawn", askingTurnId: asked.askingTurnId });
    return { asked, receipt: null, pause: false };
  }
  if (recorded) {
    // The die and its receipt are durable before the pause is acknowledged.
    // On a lost RPC response, recover the actual die and offer that same card.
    const result = recorded.result;
    if (result.ok && result.check && !loop.diagnostics.some((row) => row.kind === "ask_answered")) {
      const check = input.checks.find((row) => row.id === result.check?.id);
      if (!check) throw new Error("Missing recorded answer check");
      input.diagnostic({ kind: "ask_answered", askingTurnId: asked.askingTurnId, checkId: check.id });
      const confirmed = closedCheck(checkMarks(loop.diagnostics), check.id);
      if (!confirmed && result.player) input.live(liveCheckOf(source, check), result.player);
      return { asked, receipt: recorded, pause: !confirmed && input.pauses(check) };
    }
    return { asked, receipt: recorded, pause: false };
  }
  const hidden = Number(input.shadow.privateValue("fact", hiddenDcKey(asked.ask.id)));
  const call = answerRollCall(asked.ask, Number.isInteger(hidden) && hidden > 0 ? hidden : null);
  const executed = executeDmLoopTool(input.shadow, call, input.ctx);
  const receipt = await input.recordDmTool(input.lease, loop.receipts.length, call, executed.result);
  loop.receipts.push(receipt);
  let pause = false;
  if (executed.result.ok && executed.result.check) {
    const check = executed.result.check;
    input.checks.push(check);
    input.diagnostic({ kind: "ask_answered", askingTurnId: asked.askingTurnId, checkId: check.id });
    if (executed.result.player) input.live(liveCheckOf(source, check), executed.result.player);
    pause = input.pauses(check);
  } else {
    input.diagnostic({ kind: "ask_withdrawn", askingTurnId: asked.askingTurnId });
  }
  return { asked, receipt, pause };
}

/** The DM's opening message of a turn after an asked check: the result in place of the Roll button's line, the refusal
 * when the roll could not be made, or the withdrawal before the player's own line. Null: the turn is an ordinary one. */
export function answerUserText(step: AnswerStep, contextUser: string, checks: readonly RecordedCheck[], diagnostics: readonly DmLoopDiagnostic[],
  heroId: OwnRollIds, ru: boolean, language: "ru" | "en"): string | null {
  const text = ru ? TEXT.ru : TEXT.en;
  if (!step.asked) return null;
  if (!step.asked.answered) return `${text.withdrawn(step.asked.ask.reason)}\n\n${contextUser}`;
  const receipt = step.receipt;
  if (!receipt) return null;
  if (!receipt.result.ok) return `${text.refused(receipt.result.reason)}\n\n${contextUser}`;
  const recorded = receipt.result.check;
  const check = recorded ? checks.find((row) => row.id === recorded.id) ?? recorded : null;
  if (!check) return null;
  return text.answered(askResultLine(step.asked.ask, check, language), rollToolOutput(receipt, checks, diagnostics, heroId));
}

/** Whether the answer's card is shown to the player (its outcome must then be told). */
export function answerShown(source: RuntimeSource, step: AnswerStep): boolean {
  const check = step.receipt?.result.ok ? step.receipt.result.check : null;
  return !!check && isDisplayedCheck(source, check);
}
