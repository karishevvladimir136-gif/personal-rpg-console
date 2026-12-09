// CHECK_TURN_1 Part 1: the turn ends on the check; the player rolls; the outcome is the next turn.
// The DM's `ask_check` names a check of the player's character and ends its turn there (finish_turn implied). The asking
// turn keeps the open check in its record (`dmLoop.meta.askedCheck`, projected on the public turn), so a save carries it
// and a load of the save made after the asking turn returns to the open check. The card's Roll button sends the next
// game turn with the check's answer line; the server recognises that line, rolls the check through the real `roll`
// (fair dice, a receipt, replay-safe) as the turn's first receipt, and the DM narrates the outcome from the result.
// Any other game line in the window withdraws the check (the DM is told) and is taken as a new turn. A council line
// (mode companion) leaves the check open; a council line may ask one too (the Roll button's answer is a game turn).
// Pure and client-safe: the server and the screen read the same rules here.
import type { PublicTurn, VisibleCheck } from "./contracts.ts";

export type AskedDifficulty = "easy" | "normal" | "hard" | "very_hard" | "nearly_impossible";

/** The open check as the asking turn records it: what the card shows before the roll, and the roll the answer runs. */
export type AskedCheck = {
  /** Stable per asking turn (its operation, «ask»). */
  id: string;
  actorId: string;
  actorName: string;
  kind: "skill" | "save";
  /** The moment in words, in the campaign language («Persuasion: get past the guard»). */
  reason: string;
  /** The sheet's words for the skill, when the DM named one. */
  skill: string | null;
  difficulty: AskedDifficulty | null;
  /** The number only when the DM gave one (`dc`); otherwise the card shows the words. */
  dc: number | null;
  /** The bonus the server read before the roll (the sheet, the gear, the fiction) and each part with its source. */
  modifier: number;
  addends: NonNullable<VisibleCheck["addends"]>;
  advantage: "normal" | "advantage" | "disadvantage";
  advantageReason: string | null;
  /** The `roll` call the answer turn runs (the ask's own arguments as `roll` takes them). */
  roll: Record<string, unknown>;
};

export type AskState = "open" | "answered" | "withdrawn";

type TurnLike = Pick<PublicTurn, "id" | "mode" | "status" | "input" | "created_at" | "canRetry"> & { askedCheck?: AskedCheck | null };

const DIE = "🎲";

/** The player's line the Roll button sends: the die and the check's reason. */
export function askAnswerLine(ask: Pick<AskedCheck, "reason">): string {
  return `${DIE} ${ask.reason.replace(/\s+/gu, " ").trim()}`;
}

/** Whether the player's line is the Roll button's answer to this check. */
export function isAskAnswer(input: string, ask: Pick<AskedCheck, "reason">): boolean {
  return input.replace(/\s+/gu, " ").trim() === askAnswerLine(ask);
}

/** A game turn after the asking turn closes its check: a committed one, one in flight, or a failed one that can be
 * retried. A cancelled turn or a failed one that changed nothing and cannot be retried does not. */
function closes(turn: TurnLike): boolean {
  if (turn.mode !== "game") return false;
  if (turn.status === "cancelled") return false;
  if (turn.status === "failed") return !!turn.canRetry;
  return true;
}

function chronological<T extends TurnLike>(turns: readonly T[]): T[] {
  return turns.map((turn, index) => ({ turn, index }))
    .sort((a, b) => (Date.parse(a.turn.created_at) || 0) - (Date.parse(b.turn.created_at) || 0) || a.index - b.index)
    .map((row) => row.turn);
}

const asks = (turn: TurnLike) => turn.status === "committed" && !!turn.askedCheck;

/** The asked check's state on the screen: open while no later game turn closed it; answered by the Roll button's turn;
 * withdrawn by any other game line (or by a later turn that asked a check of its own). `by` is the turn that closed it. */
export function askStateOf<T extends TurnLike>(turns: readonly T[], askingTurnId: string): { state: AskState; by: T | null } | null {
  const ordered = chronological(turns);
  const at = ordered.findIndex((turn) => turn.id === askingTurnId);
  const ask = at >= 0 && asks(ordered[at]) ? ordered[at].askedCheck! : null;
  if (!ask) return null;
  const by = ordered.slice(at + 1).find((turn) => closes(turn) || asks(turn)) ?? null;
  if (!by) return { state: "open", by: null };
  return { state: by.mode === "game" && isAskAnswer(by.input, ask) ? "answered" : "withdrawn", by };
}

/** The check the current game turn answers or withdraws: the latest committed turn before it that asked one (a story
 * turn or a council line), when no game turn closed it in between. Null when there is none (or the current turn is not
 * a game line). */
export function askBefore<T extends TurnLike>(turns: readonly T[], current: { operationId: string; mode: string; input: string }):
  { ask: AskedCheck; askingTurnId: string; answered: boolean } | null {
  if (current.mode !== "game") return null;
  const ordered = chronological(turns.filter((turn) => turn.id !== current.operationId));
  for (let index = ordered.length - 1; index >= 0; index--) {
    const turn = ordered[index];
    if (asks(turn)) return { ask: turn.askedCheck!, askingTurnId: turn.id, answered: isAskAnswer(current.input, turn.askedCheck!) };
    // a council line that asked nothing leaves the window open; the latest game turn without an ask closes it
    if (closes(turn)) return null;
  }
  return null;
}

const DIFFICULTY_RU: Record<AskedDifficulty, string> = { easy: "легко", normal: "обычно", hard: "трудно", very_hard: "очень трудно", nearly_impossible: "почти невозможно" };
const DIFFICULTY_EN: Record<AskedDifficulty, string> = { easy: "easy", normal: "normal", hard: "hard", very_hard: "very hard", nearly_impossible: "nearly impossible" };

/** The check's name on its result line: the skill the DM named, else the reason's head before a colon. */
function checkName(ask: Pick<AskedCheck, "skill" | "reason">): string {
  const skill = ask.skill?.trim();
  if (skill) return skill.charAt(0).toLocaleUpperCase() + skill.slice(1);
  const head = ask.reason.split(/[:—–]/u)[0]?.trim();
  return head || ask.reason.trim();
}

/** The roll's result as the DM reads it at the start of the outcome turn («Persuasion 23 against hard: success;
 * natural 20»): the standing check's total, the difficulty in words (the number when the DM gave one), the verdict. */
export function askResultLine(ask: Pick<AskedCheck, "skill" | "reason" | "difficulty" | "dc">,
  check: { total: number; success: boolean; natural?: "crit" | "fumble" | null; dc?: number | null }, language: "ru" | "en"): string {
  const ru = language === "ru";
  const against = ask.dc !== null ? String(ask.dc) : ask.difficulty ? (ru ? DIFFICULTY_RU : DIFFICULTY_EN)[ask.difficulty] : String(check.dc ?? "");
  const verdict = check.success ? (ru ? "успех" : "success") : (ru ? "провал" : "failure");
  const natural = check.natural === "crit" ? (ru ? "; натуральная 20" : "; natural 20") : check.natural === "fumble" ? (ru ? "; натуральная 1" : "; natural 1") : "";
  return `${checkName(ask)} ${check.total} ${ru ? "против" : "against"} ${against}: ${verdict}${natural}`;
}

/** The difficulty's words for the card (null: none was given). */
export function askDifficultyWords(difficulty: AskedDifficulty | null, ru: boolean): string | null {
  return difficulty ? (ru ? DIFFICULTY_RU : DIFFICULTY_EN)[difficulty] : null;
}

/** A recorded ask as the public turn carries it (anything else is ignored): the screen trusts only this shape. */
export function askedCheckOf(value: unknown): AskedCheck | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Partial<AskedCheck>;
  if (typeof row.id !== "string" || typeof row.actorId !== "string" || typeof row.reason !== "string" || !row.reason.trim()) return null;
  if (row.kind !== "skill" && row.kind !== "save") return null;
  return {
    id: row.id, actorId: row.actorId, actorName: typeof row.actorName === "string" ? row.actorName : "", kind: row.kind, reason: row.reason,
    skill: typeof row.skill === "string" ? row.skill : null,
    difficulty: typeof row.difficulty === "string" && row.difficulty in DIFFICULTY_EN ? row.difficulty as AskedDifficulty : null,
    dc: typeof row.dc === "number" ? row.dc : null,
    modifier: typeof row.modifier === "number" ? row.modifier : 0,
    addends: Array.isArray(row.addends) ? row.addends.filter((addend) => addend && typeof addend.source === "string" && typeof addend.value === "number") : [],
    advantage: row.advantage === "advantage" || row.advantage === "disadvantage" ? row.advantage : "normal",
    advantageReason: typeof row.advantageReason === "string" ? row.advantageReason : null,
    roll: row.roll && typeof row.roll === "object" && !Array.isArray(row.roll) ? row.roll as Record<string, unknown> : {},
  };
}

/** The check the screen holds open for the player: the latest asking turn's, while no game turn closed it («open»), or
 * while the Roll button's own turn is on its way («rolling»: the card keeps its dice turning until the outcome turn is
 * saved). Null otherwise — answered and told, withdrawn, or none asked. */
export function openAskOf<T extends TurnLike>(turns: readonly T[]): { ask: AskedCheck; askingTurnId: string; state: "open" | "rolling" } | null {
  const asking = chronological(turns).reverse().find(asks);
  if (!asking) return null;
  const state = askStateOf(turns, asking.id);
  if (!state) return null;
  if (state.state === "open") return { ask: asking.askedCheck!, askingTurnId: asking.id, state: "open" };
  const inFlight = state.by && state.by.status !== "committed" && state.by.status !== "failed" && state.by.status !== "cancelled";
  return state.state === "answered" && inFlight ? { ask: asking.askedCheck!, askingTurnId: asking.id, state: "rolling" } : null;
}
