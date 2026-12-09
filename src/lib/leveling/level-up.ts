// LEVELING_1 Part 2 item 3, the server's side of the «Level up» card (the player chooses the moment, as on Critical Role's
// fourth campaign): the card waits like the Roll button; pressing it sends the next game turn with the card's line
// (public.ts); the server recognises the line and takes the level here — the hit die rolled on the server through the real
// `level take` call, the turn's first receipt (a resume finds it: never rolled twice) — and the DM's opening message is
// what was taken, to be narrated. Never in the middle of a DM turn. Hooked into dm-loop/loop.ts and two-pass/runtime.ts
// beside CHECK_TURN_1's answer step.
import type { TurnLease } from "../gameplay/server-contracts.ts";
import type { TurnInput } from "../gameplay/contracts.ts";
import type { DmLoopCheckpoint, DmLoopReceipt, DmLoopReceiptResult, DmLoopToolCall } from "../gameplay/dm-loop/contracts.ts";
import { executeDmLoopTool, type ToolContext } from "../gameplay/dm-loop/execute.ts";
import type { ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { parseLevelUpLine } from "./public.ts";
import { LEVEL_UP_CALL } from "./tool.ts";

export type LevelUpStep = { pressed: boolean; receipt: DmLoopReceipt | null };

export const isLevelUpReceipt = (receipt: Pick<DmLoopReceipt, "call">) => receipt.call.name === "level" && receipt.call.id.startsWith(`${LEVEL_UP_CALL}:`);

export async function answerLevelUp(input: {
  turn: TurnInput; loop: DmLoopCheckpoint; shadow: ShadowState; lease: TurnLease; ctx: ToolContext;
  recordDmTool: (lease: TurnLease, position: number, call: DmLoopToolCall, result: DmLoopReceiptResult) => Promise<DmLoopReceipt>;
  live: (summary: string) => void;
}): Promise<LevelUpStep> {
  if (input.turn.mode !== "game") return { pressed: false, receipt: null };
  const line = parseLevelUpLine(input.turn.input);
  if (!line) return { pressed: false, receipt: null };
  const recorded = input.loop.receipts.find(isLevelUpReceipt) ?? null;
  if (recorded) return { pressed: true, receipt: recorded };
  const call: DmLoopToolCall = { id: `${LEVEL_UP_CALL}:${line.level}`, name: "level",
    arguments: { action: "take", level: line.level, picks: line.picks.map((pick) => ({ label: pick.label, option: pick.option })) } as DmLoopToolCall["arguments"] };
  const executed = executeDmLoopTool(input.shadow, call, input.ctx);
  const receipt = await input.recordDmTool(input.lease, input.loop.receipts.length, call, executed.result);
  input.loop.receipts.push(receipt);
  if (executed.result.ok && executed.result.player) input.live(executed.result.player);
  return { pressed: true, receipt };
}

const TEXT = {
  en: {
    taken: (summary: string) => `The player pressed «Level up» on their card: ${summary} Narrate the moment in a line or two as the story stands — a breath, a felt change, what the new strength is like in the hands — never a menu and no numbers beyond the card's; then go on from where the scene was.`,
    refused: (reason: string) => `(The player pressed «Level up», but the level could not be taken: ${reason} Say nothing of a level-up this turn.)`,
  },
  ru: {
    taken: (summary: string) => `Игрок нажал «Новый уровень» на своей карточке: ${summary} Расскажи этот миг в одну-две фразы, как стоит история — вдох, ощущение перемены, каково новое умение в руках, — без меню и без чисел сверх карточки; потом продолжай с того места, где была сцена.`,
    refused: (reason: string) => `(Игрок нажал «Новый уровень», но взять уровень не вышло: ${reason} В этом ходу о новом уровне ничего не говори.)`,
  },
} as const;

/** The DM's opening message after the card was pressed (before the player's own line), or null for an ordinary turn. */
export function levelUpOpening(step: LevelUpStep, base: string, ru: boolean): string | null {
  if (!step.pressed || !step.receipt) return null;
  const text = ru ? TEXT.ru : TEXT.en;
  const result = step.receipt.result;
  return `${result.ok ? text.taken(result.summary) : text.refused(result.reason)}\n\n${base}`;
}
