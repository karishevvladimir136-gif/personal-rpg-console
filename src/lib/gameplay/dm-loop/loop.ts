// dm-loop-v1: the turn runtime in which the DM model writes free narration and
// changes state only through validated tools (docs/TURN_LOOP.md).
//
//   begin (durable literal input) → claim (lease, pinned source)
//   → request → stream text + tool calls → execute against the shadow state
//   → receipts (persisted at once) → checkpoint (transcript + shadow delta)
//   → next request … until the model stops (or finish_turn)
//   → one atomic commit: narration scene + collapsed changes + private patches.
//
// A failure resumes from the last checkpoint: recorded receipts are replayed,
// dice are never rolled twice. Only lease/fence/revision violations and broken
// transport fail the turn; a rejected tool call just returns its reason.
import { createHash, randomInt } from "node:crypto";
import { dropRestatedRollAside, presentable, stripToolMarkup } from "./presentation.ts";
import type { PlaceThingChange } from "./place-things.ts";
import type { JsonObject as JsonObjectValue, PublicTurn, ResumeInput, TurnInput } from "../contracts.ts";
import type { RecordedCheck, RuntimeSource, TurnClaim, TurnStore } from "../server-contracts.ts";
import type { MemoryStore, SummaryProvider } from "../../memory/server-contracts.ts";
import { withUnifiedMemory } from "../../memory/unified-context.ts";
import { isDisplayedCheck, isShownCheck, recordServerRoll, stableGameplayId, withNatural } from "../dice.ts";
import { heroicInspiration, rerollsLeft, rerollsLeftFor, rollPauseAvailable } from "../reroll-allowance.ts";
import { companyOn, companyRequest, isPlayerCharacter, playerCharacterIds } from "./company.ts";
import { requireClaimTimeline, requireTurnTimeline } from "../timeline.ts";
import { requireRule, safeTurnFailure, TurnError } from "../turn-errors.ts";
import { DmError } from "../dm-errors.ts";
import { compileToolset } from "../../server/dm/model/schema-compiler.ts";
import type { DmMessage, DmModel, DmModelRequest, DmToolCall, DmUsage } from "../../server/dm/model/contracts.ts";
import { DmModelError } from "../../server/dm/model/contracts.ts";
import { dmModelSpec, dmUsageCost, OPENROUTER_ASTRA_MODEL } from "../../model-runtime/dm-models.ts";
import { dietArguments, dietMessages } from "./diet/runtime-hooks.ts";
import { singlePages } from "./compact-single.ts";
import { buildCouncilContext, buildDmLoopContext, COUNCIL_TOOLS, instructionsRu, suspectedLiteralLeaks } from "./context.ts";
import { parseDmOptions } from "./options.ts";
import { NUDGES_RU } from "./roles-ru.ts";
import { declaresAction, untoldRollsMessage, visibleRolls, type RollCheckInput, type RollCheckResult } from "./roll-check.ts";
import { cardTextOffsets, outcomeRefusal, outcomeRetryMessage, outcomeVerdicts, withoutOutOfGame, type OutcomeCard, type OutcomeVerdict } from "./roll-outcome.ts";
import { parseTimeCheckNote, timeCheckNote, timeWordsAgainstClock, TIME_CHECK_KEY } from "./time-words.ts";
import { advanceLedger, parseLedger, serializeLedger } from "./ledger.ts";
import { advanceMetrics, parseMetrics, serializeMetrics } from "./metrics.ts";
import { contentAfterTurn } from "./content-layer.ts";
import { TURN_CARD_KEY, turnCardFact } from "./turn-card.ts";
import { startTownSeed, townSeedAfterTurn, type TownSeedProvider } from "./town-seed.ts";
import { chooseDepth, EFFORT_ORDER, lowerEffort, parseDepthRange, parseDepthState, tensionSignals, type DepthRange } from "./depth.ts";
import { executeDmLoopTool, giveGear, recordOrder, storyMinuteOf } from "./execute.ts";
import { chip } from "./receipt-text.ts";
import { recordRerolled, rollToolOutput, type OwnRollIds } from "./standing-roll.ts";
import type { PublicProfile } from "../../persistence/contracts.ts";
import { dmLoopLimits as L, DM_LOOP_DEFAULT_LIMITS, turnCallCap } from "./limits.ts";
import { ShadowState } from "./shadow.ts";
import { dmLoopTools } from "./tools.ts";
import type { DungeonBase } from "../../live2d/dungeon/tool.ts";
import { closingQuestionStream, splitClosingQuestion } from "./closing-question.ts";
import { checkpointTool, commitDmTurn, UnconfirmedCommit } from "./turn-records.ts";
import { isUntoldFindsAsk, untoldFinds, untoldFindsAsk, untoldFindsRefusal } from "../../loot/told.ts";
import { isUntoldBlowsAsk, tellsAttack, untoldBlowsAsk, untoldBlowsOf, untoldBlowsRefusal } from "../../fight/told.ts";
import type { LootBase } from "../../loot/records.ts";
import type { Ledger } from "../../loot/ledger.ts";
import { DM_LOOP_RUNTIME, workOf, type DmLoopCheckpoint, type DmLoopLiveEvent, type DmLoopMeta, type DmLoopObservation,
  type DmLoopPin, type DmLoopReceipt, type DmLoopUsageEntry, type DmRuling } from "./contracts.ts";
import { CardPressRefused, checkMarks, correctCheck, correctedOutput, correctionsNote, rerollTarget, resolvedAtContinue, standingReceipts } from "./check-corrections.ts";
import { rerollableCards } from "../card-state.ts";
import { payStated, statedPaymentLine } from "./stated-payment.ts";
import { confirmedHeroHp, missingAttackNote, REVIEW, reviewBeforeFinish } from "./turn-review.ts";
import { agencyNote, playerChoice } from "./player-agency.ts";
import { applyWizardCompanion, wizardCompanionLine } from "./wizard-companion-step.ts";
import { inSightOf, settleInSight } from "../things-in-sight.ts";
import { answerAskedCheck, interruptedCheck, answerShown, answerUserText, askLast, askNarratedRefusal, askNarrateNow, askTail, askUntoldRefusal, isAnswerReceipt, mergeMeta, tailNarrates, type AnswerStep } from "./check-turn.ts";
import { answerLevelUp, levelUpOpening } from "../../leveling/level-up.ts";
import { searchFirst, searchFirstLine } from "./search-first.ts";
import { levelingAtTurnEnd } from "../../leveling/turn.ts";
import { storyWeaponsAtTurnEnd } from "../../fight/hooks.ts";

export { DM_LOOP_RUNTIME } from "./contracts.ts";

/** Fix S4 run 1 (items 3, 11r): what a command decides at the table before any claim. A withdrawal of a waiting card
 * and the owner's void of a rolled one are recorded at once (no DM call; the DM hears of them when the turn goes on);
 * a reroll must name a card that waits now and allows one — any other is refused with a reason and changes nothing
 * (never a failed turn). Null: the command goes on to the turn. */
export async function tableCommand(command: ResumeInput, current: PublicTurn,
  deps: { store: TurnStore; pinCorrection?: (text: string) => Promise<unknown> }): Promise<PublicTurn | null> {
  if (command.action === "withdraw" || command.action === "void") return correctCheck(deps.store, current, command, deps.pinCorrection);
  if (command.action === "reroll")
    requireRule(current.status === "awaiting_confirmation" && rerollableCards(current).some((check) => check.id === command.checkId));
  return null;
}

export type DmLoopDependencies = {
  /** Fix run B3 (item 60): the check that every roll the player saw is told (a cheap model; never fails the turn). */
  rollCheck?: (input: RollCheckInput) => Promise<RollCheckResult>;
  store: TurnStore;
  memory: MemoryStore;
  summaries: SummaryProvider;
  /** The model adapter for the pinned selection. */
  model: (pin: DmLoopPin) => DmModel;
  /** Resolve and pin the campaign's DM model — and, since stage 3, the
   * campaign's per-turn limits; since stage 4 the depth range and the
   * «important turn» flag — for this operation (read-first: a retry
   * returns the first pin even if the campaign settings changed). */
  pin: (claim: TurnClaim) => Promise<Pick<DmLoopPin, "providerId" | "modelId" | "effort" | "continuationEffort" | "limits" | "compactSingle"> &
    { depth?: DepthRange | null; boostNext?: boolean;
      /** Fix run A3: «Продолжение хода» — "lighter" runs the requests after a tool result one notch below the turn's depth. */
      continuation?: "same" | "lighter" }>;
  /** Stage 4 hooks after a commit (never block or fail the turn): the DM's
   * player-likes note, the used «important turn» flag. */
  afterCommit?: (event: { operationId: string; playerLikes: string | null; boostUsed: boolean;
    /** Fix run B2: the owner's standing out-of-game rule the DM recognised this turn (pinned as an owner fact). */
    ownerRule?: string | null;
    /** Fix run B2 (2): the turn ended a fight (its notes fold in the background). */
    combatEnded?: boolean;
    /** Fix S3-pre Part 3: the turn started a fight (its place's battle background is prepared in the background). */
    combatStarted?: boolean;
    /** MERGE_PLAY_2 a10: the places whose things the story changed (upsert_place things) — a new sheet revision each. */
    thingChanges?: PlaceThingChange[];
    /** DUNGEON_1: the levels and explorations this turn's dungeon calls changed, and what the turn read (the save names its revisions). */
    dungeon?: { before: DungeonBase | null; after: DungeonBase } | null;
    /** LOOT_1: the ledger the turn read and the ledger after its loot calls and the narration's naming (the save names the revision). */
    loot?: { before: LootBase; after: Ledger } | null;
    /** Polish item 21: real minutes of play this turn stands for (1–30), for the campaign's play time. */
    playMinutes: number;
    /** Polish 3 §4: the turn's literal input and the runtime source it started from (the state before the turn), for the snapshot. */
    input?: TurnInput; source?: RuntimeSource;
    /** Voice stage part 5: the committed narration, for the asynchronous quotable-line check. */
    narration?: string }) => Promise<void>;
  /** TOWN_SEED_1: the town seed's cheap-model reading of the hero's place (none: no seed; never fails the turn). */
  townSeed?: TownSeedProvider;
  /** DUNGEON_1: read the campaign's dungeon levels and explorations after the claim (absent: the dungeon tool refuses). */
  dungeon?: (source: RuntimeSource) => Promise<DungeonBase | null>;
  /** LOOT_1: read the campaign's loot ledger after the claim (absent: the loot tool refuses). */
  loot?: (source: RuntimeSource) => Promise<LootBase | null>;
  random?: (min: number, max: number) => number;
  observe?: (observation: DmLoopObservation) => void;
  /** Fix S4 run 1 (item 3): the owner's void of a roll, pinned as an owner fact the DM sees in every turn after. */
  pinCorrection?: (text: string) => Promise<unknown>;
  now?: () => number;
  /** Fix run A1: how often the lease is renewed while a request streams (tests shorten it). */
  heartbeatMs?: number;
};

export const dmLoopToolset = compileToolset(dmLoopTools);
const compactTools = singlePages(dmLoopToolset);
/** Fix run A3 (item 75): the party council's tools — notes, time, the close. */
export const dmCouncilToolset = compileToolset(dmLoopTools.filter((tool) => (COUNCIL_TOOLS as readonly string[]).includes(tool.name)));
/** The council thinks at medium (or the range's base when it is lower). */
export const COUNCIL_EFFORT = "medium" as const;

/** Fix run A1 (items 32, 56, 73): both providers count thinking against the output limit, and a
 * scene-closing turn at high or xhigh hit the old 6000 + allowance cap three times in session 2 —
 * each time the whole turn was lost. The cap is now one ceiling for every depth
 * (`dmLoopLimits.maxOutputTokens`, 32 000: what the lease allowed at ~95 tokens a second before the
 * heartbeat landed); the narration stays bounded by the prompt and `maxNarrationChars`. */
export function dmOutputCap(): number {
  return L.maxOutputTokens;
}

/** Fix run A1: one model request writes nothing while it streams, so the claimant renews its lease
 * every minute meanwhile (migration 72, `lease_heartbeat`). A renewal that fails never stops the
 * request: the next fenced write (a receipt, a checkpoint, the commit) decides. */
export const LEASE_HEARTBEAT_MS = 60_000;
export function leaseHeartbeat(store: TurnStore, lease: TurnClaim["lease"], everyMs = LEASE_HEARTBEAT_MS): () => void {
  const renew = store.renewLease;
  if (typeof renew !== "function") return () => {};
  const timer = setInterval(() => { renew.call(store, lease).catch(() => { /* the fence decides at the next write */ }); }, everyMs);
  (timer as { unref?: () => void }).unref?.();
  return () => clearInterval(timer);
}

/** Fix run B2 (2): whether a turn's accepted records ended a fight. */
/** Item 44 (the owner's decision, the DM option «Броски спутников»): a displayed check pauses the turn for the
 * player's dice (fix S3-pre A-37: while a reroll or Heroic Inspiration is available) only when it is the hero's, or a companion's while the player rolls for
 * the companions; by default the DM rolls for them and their roll shows as a chip in place, without a pause. */
export function pausesForPlayer(source: RuntimeSource, check: RecordedCheck): boolean {
  const values = source.snapshot.settings.values;
  if (!isDisplayedCheck(source, check)) return false;
  // Multi-hero 1: at a company table each player character's roll is their own player's card, and it waits while
  // that player has an allowed reroll left or that character holds Heroic Inspiration.
  if (companyOn(source.dmOptions)) {
    const actor = source.snapshot.entities.find((row) => row.id === check.actorId);
    if (!isPlayerCharacter(actor, source.runtime.configuration?.controlledEntityIds ?? [], true)) return false;
    return rollPauseAvailable(rerollsLeftFor(values, source.runtime.turns, source.snapshot.publicState.current_session_id ?? null, check.actorId), heroicInspiration(actor), true);
  }
  const hero = source.snapshot.entities.find((row) => row.kind === "player");
  const heroRoll = check.actorId === hero?.id;
  if (!heroRoll && parseDmOptions(source.dmOptions).companionRolls !== "player") return false;
  // Fix S3-pre A-37 (the owner, 18:15): the pause holds only while a reroll or Heroic Inspiration is available.
  return rollPauseAvailable(rerollsLeft(values, source.runtime.turns, source.snapshot.publicState.current_session_id ?? null), heroicInspiration(hero), heroRoll);
}
/** Fix S3-pre 2: the hero of the turn's campaign (the «every roll told» check marks the hero's own rolls). Multi-hero 1:
 * at a company table, every player character's. */
export function heroIdOf(source: RuntimeSource): OwnRollIds {
  if (companyOn(source.dmOptions)) return playerCharacterIds(source.snapshot.entities.filter((row) => row.campaign_id === source.snapshot.campaign.id),
    source.runtime.configuration?.controlledEntityIds ?? []);
  return source.snapshot.entities.find((row) => row.kind === "player" && row.campaign_id === source.snapshot.campaign.id)?.id ?? null;
}
/** PLAY_4_FIXES_2 item 4: whose purse a stated payment comes from — the controlled player character. */
export function heroOfSource(source: RuntimeSource): string | null {
  const ids = source.runtime.configuration?.controlledEntityIds ?? [];
  const rows = source.snapshot.entities.filter((row) => row.kind === "player" && row.campaign_id === source.snapshot.campaign.id);
  return (rows.find((row) => ids.includes(row.id)) ?? rows[0])?.id ?? null;
}
/** Fix S3-pre 2: the player's line when it declares an action a roll may decide (a game turn; a council line never). */
export function declaredLine(input: { mode: string; input: string }): string {
  return input.mode === "game" && declaresAction(input.input) ? input.input : "";
}

export { combatEnded, combatStarted } from "./turn-records.ts";

/** Fix run A3: the limits past which a turn is named as expensive (the owner panel flags it too). */
export const EXPENSIVE_TURN = { costUsd: 1, requests: 4, outputTokens: 32_000 } as const;
/** A turn over $1, over four requests or over 32 000 output tokens, with what made it so: rolls that came
 * one request each instead of bundled, a long chain of continuations, deep thinking, a cut by the output
 * cap, rejected records sent back. Null for an ordinary turn. */
export function expensiveTurn(loop: Pick<DmLoopCheckpoint, "usage" | "requests" | "transcript" | "diagnostics" | "pin">): Extract<DmLoopCheckpoint["diagnostics"][number], { kind: "expensive_turn" }> | null {
  const costUsd = Number(loop.usage.reduce((sum, entry) => sum + entry.costUsd, 0).toFixed(4));
  const outputTokens = loop.usage.reduce((sum, entry) => sum + entry.outputTokens, 0);
  if (costUsd <= EXPENSIVE_TURN.costUsd && loop.requests <= EXPENSIVE_TURN.requests && outputTokens <= EXPENSIVE_TURN.outputTokens) return null;
  const causes: string[] = [];
  const rollOnly = loop.transcript.filter((m) => m.role === "assistant" && m.toolCalls.length > 0 && m.toolCalls.every((call) => call.name === "roll")).length;
  if (rollOnly >= 2) causes.push(`rolls not bundled: ${rollOnly} requests ended on rolls alone`);
  if (loop.requests > EXPENSIVE_TURN.requests) causes.push(`a long continuation chain: ${loop.requests} requests`);
  if (loop.pin && (loop.pin.effort === "xhigh" || loop.pin.effort === "max")) causes.push(`deep thinking (${loop.pin.effort})`);
  if (loop.diagnostics.some((row) => row.kind === "cut_continued")) causes.push("a request cut by the output cap");
  if (loop.diagnostics.some((row) => row.kind === "records_retry_asked")) causes.push("rejected records sent back");
  if (outputTokens > EXPENSIVE_TURN.outputTokens) causes.push(`${outputTokens} output tokens`);
  const inputTokens = loop.usage.reduce((sum, entry) => sum + entry.inputTokens, 0);
  const cacheRead = loop.usage.reduce((sum, entry) => sum + entry.cacheReadTokens, 0);
  if (inputTokens > 0 && cacheRead / inputTokens < 0.6) causes.push(`a low cache share (${(cacheRead / inputTokens).toFixed(2)})`);
  if (!causes.length) causes.push("a large context");
  return { kind: "expensive_turn", costUsd, requests: loop.requests, outputTokens, latencyMs: loop.usage.reduce((sum, entry) => sum + entry.latencyMs, 0), causes };
}

/** Fix run A1 (items 56, 73): what the loop sends after a request the output cap cut. The cut tool
 * call is dropped by the adapter (never sent to the provider again); the model continues once from
 * the complete part. */
/** Fix run A1: the request after a cut, refused by the provider (a stage A probe lost a fight turn on an HTTP 400
 * there): the cut message goes back once as plain text and calls, without its provider-native blocks (its thinking).
 * Returns whether it changed the transcript — only when the transcript ends with the cut note. */
export function plainCutMessage(transcript: DmMessage[], note: string): boolean {
  const last = transcript.at(-1);
  if (last?.role !== "user" || last.text !== note) return false;
  for (let at = transcript.length - 1; at >= 0; at--) {
    const message = transcript[at];
    if (message.role !== "assistant") continue;
    if (!message.native) return false;
    transcript[at] = { ...message, native: null };
    return true;
  }
  return false;
}
export const CUT_BY_CAP = "Your last message ran into the output limit and was cut off. Pick up exactly where it stopped — the text so far has already reached the player, so nothing needs repeating — bring the narration to its end, then send the final bookkeeping message with finish_turn. The limit is still close: spend little of it on thinking.";

const WRAP_UP = "The tool budget of this turn is used up. Finish the narration now with what was accepted; make no further tool calls.";

/** Tools that only record what the narration already said (the instructions'
 * "bookkeeping"); a call that decides an outcome is never among them. */
const BOOKKEEPING_TOOLS = new Set(["upsert_character", "upsert_place", "advance_time", "move_party", "rest",
  "note_character", "note_world", "holding"]);
const TIME_TOOLS = new Set(["advance_time", "move_party", "rest"]);

/** Stage 3 §4: GPT‑6 Astra at medium records its bookkeeping one call per
 * request and then spends a request of its own on `finish_turn`. The
 * instructions make time passing the last bookkeeping call, so a message of
 * accepted bookkeeping that closes with time passing — written after the
 * narration — is the turn's final message, and the loop folds the
 * `finish_turn` round into it. Any rejected call, any deciding call (a roll,
 * money, a transfer, a claim, combat) or a message without time keeps the
 * conversation open. */
export function foldsFinish(calls: DmToolCall[], receipts: DmLoopReceipt[]): boolean {
  if (!calls.length || !calls.some((call) => TIME_TOOLS.has(call.name))) return false;
  return calls.every((call) => {
    const receipt = receipts.find((row) => row.call.id === call.id);
    if (!receipt || !receipt.result.ok) return false;
    // Stage 4 §3: a time receipt that lists off-screen plans now due keeps the
    // conversation open, so the DM advances them in the same turn.
    if (TIME_TOOLS.has(call.name) && Array.isArray((receipt.result.value as { duePlans?: unknown }).duePlans)) return false;
    // Findings S3: so does a plan of this message that came due in its time passing (written first).
    if (call.name === "note_world" && (receipt.result.value as { cameDue?: unknown }).cameDue) return false;
    if (BOOKKEEPING_TOOLS.has(call.name)) return true;
    const action = receipt.call.arguments.action;
    if (call.name === "item") return action === "create";
    if (call.name === "quest") return action === "create" || action === "update" || action === "complete" || action === "fail";
    return false;
  });
}
const NARRATE_NOW = "The player has not seen any narration yet. Write the narration of this turn now, as text, in the campaign language, based on the accepted tool results. No more tool calls are needed.";

/** What goes between the text of one request and the next: nothing after a
 * dash (a sentence interrupted by a roll continues), a paragraph break after a
 * finished sentence, a space otherwise. The live stream emits the same. */
export function textSeparator(previous: string, next: string): string {
  if (!previous.trim() || !next.trim()) return "";
  const end = previous.replace(/\s+$/, "").at(-1) ?? "";
  // A sentence interrupted by a roll («…тянет ставню —» → «— и петля скрипит») continues on the same line.
  if (/[—–-]/.test(end)) return "";
  // A finished sentence followed by a line of dialogue («…не больше.» → «— Выстрелишь…»)
  // is a new paragraph: the speaker must be clear (polish item 23, turn 28).
  if (/[.!?…»"”)\]*_]/.test(end) || /\n$/.test(previous) || /^\s*\n/.test(next)) return "\n\n";
  return " ";
}

/** The text to append after `previous` for the next request's `next`: the
 * separator plus `next` without its leading whitespace (and without a second
 * dash when both sides carry one). */
export function continuation(previous: string, next: string): string {
  if (!next.trim()) return "";
  if (!previous.trim()) return next;
  const separator = textSeparator(previous, next);
  let body = next.replace(/^\s+/, "");
  if (separator === "" && /[—–-]$/.test(previous.replace(/\s+$/, "")) && /^[—–-]/.test(body)) body = body.replace(/^[—–-]\s*/, "");
  return separator + body;
}

export function joinText(previous: string, next: string): string {
  if (!next.trim()) return previous;
  if (!previous.trim()) return next;
  return `${previous.replace(/\s+$/, "")}${continuation(previous, next)}`;
}

/** Stage C (the turn on screen): where in the told text each accepted roll was made — the text of the assistant
 * messages up to the one that called it, joined the way the loop joins them. Computed from the transcript at the commit,
 * so a paused and continued turn keeps it; the saved turn shows each roll in its place. Receipt position → offset. */
export function rollTextOffsets(transcript: { role: string; text?: string; toolCalls?: { id: string }[] }[], receipts: DmLoopReceipt[]): Record<string, number> {
  const out: Record<string, number> = {};
  // CHECK_TURN_1: the answer turn's roll of the asked check stands before its text (the outcome is told after it).
  for (const receipt of receipts) if (receipt.result.ok && isAnswerReceipt(receipt)) out[String(receipt.position)] = 0;
  let text = "";
  for (const message of transcript) {
    if (message.role !== "assistant") continue;
    text = joinText(text, splitClosingQuestion(message.text ?? "").text);
    for (const call of message.toolCalls ?? []) {
      const receipt = receipts.find((row) => row.call.id === call.id);
      if (receipt && receipt.result.ok && receipt.call.name === "roll") out[String(receipt.position)] = text.length;
    }
  }
  return out;
}

/** FIX_PLAY_1 Part 1: the roll cards the player saw this turn (a displayed check: a roll, or an attack of the fight), each
 * where it stands in the told text, with its card line for the retry's note. A withdrawn or voided card is not one.
 * MERGE_ROUND_4 item 8: `shown` — every card the screen shows, a foe's attack too (the cards' «Outcome:» lines at the
 * turn's end; a foe's card is `quiet`: never a retry, never the «not told» line); each attack card reads its own blow. */
export function outcomeCardsOf(source: RuntimeSource, loop: Pick<DmLoopCheckpoint, "receipts" | "diagnostics" | "transcript">,
  checks: readonly RecordedCheck[], options: { shown?: boolean } = {}): { cards: OutcomeCard[]; lines: Map<string, string> } {
  const receipts = standingReceipts(loop.receipts, loop.diagnostics).filter((receipt) => receipt.result.ok && receipt.result.check &&
    (receipt.call.name === "roll" || (receipt.call.name === "combat" && receipt.call.arguments.action === "attack")) &&
    (options.shown ? isShownCheck(source, receipt.result.check) : isDisplayedCheck(source, receipt.result.check)));
  if (!receipts.length) return { cards: [], lines: new Map() };
  const offsets = cardTextOffsets(loop.transcript, new Map(receipts.map((receipt) => [receipt.call.id, receipt.position])), joinText);
  const shown = new Map(visibleRolls(receipts, heroIdOf(source), [...checks], loop.diagnostics).map((row) => [row.position, row.line]));
  const lines = new Map<string, string>();
  const cards = receipts.map((receipt): OutcomeCard => {
    const check = (receipt.result.ok ? receipt.result.check : null)!;
    const args = receipt.call.arguments as Record<string, unknown>;
    const target = typeof args.targetRef === "string" ? source.snapshot.entities.find((row) => row.id === args.targetRef)?.name ?? args.targetRef : null;
    lines.set(check.id, shown.get(receipt.position) ?? check.reason ?? "");
    // Both the encounter hook and the ordinary attack tool can hand the finish to the player.
    const value: Record<string, unknown> = receipt.result.ok ? receipt.result.value : {};
    const damage = value.damage as { playerMoment?: unknown } | null | undefined;
    const asked = check.kind === "attack" && [value.killingBlow, value.playerMoment, damage?.playerMoment].some(v => typeof v === "string");
    return { checkId: check.id, at: isAnswerReceipt(receipt) ? 0 : offsets.get(receipt.position) ?? Number.MAX_SAFE_INTEGER, title: check.reason ?? "",
      extra: [typeof args.weapon === "string" ? args.weapon : "", target ?? ""].filter(Boolean),
      ...attackCardBlow(source, receipt, check), ...(isDisplayedCheck(source, check) ? {} : { quiet: true }),
      ...(asked ? { asked: true } : {}) };
  });
  return { cards, lines };
}

/** MERGE_ROUND_4 item 8: an attack card's own blow (its direction: at the hero, or at someone else) for its «Outcome:»
 * line; a roll that is no attack has none. */
function attackCardBlow(source: RuntimeSource, receipt: DmLoopReceipt, check: RecordedCheck): Pick<OutcomeCard, "blow"> {
  if (check.kind !== "attack") return {};
  const args = receipt.call.arguments as Record<string, unknown>;
  const value = (receipt.result.ok && receipt.result.value && typeof receipt.result.value === "object" ? receipt.result.value : {}) as Record<string, unknown>;
  const entityOf = (ref: unknown) => (typeof ref === "string" ? source.snapshot.entities.find((row) => row.id === ref || row.name.toLocaleLowerCase() === ref.trim().toLocaleLowerCase()) ?? null : null);
  const damage = value.damage && typeof value.damage === "object" ? value.damage as Record<string, unknown> : null;
  const target = entityOf(args.targetRef) ?? entityOf(value.target) ?? entityOf(damage?.target);
  const targetName = target?.name ?? (typeof value.target === "string" ? value.target : typeof args.targetRef === "string" ? args.targetRef : null);
  const heroId = heroOfSource(source);
  const hero = heroId ? source.snapshot.entities.find((row) => row.id === heroId) ?? null : null;
  const weapon = [args.weapon, value.weapon, check.reason?.split(":")[0]].filter((w): w is string => typeof w === "string").join(" ");
  const people = source.snapshot.entities.filter((row) => row.kind !== "faction").map((row) => ({ id: row.id, name: row.name }));
  const attack = { atHero: !!hero && (target?.id === hero.id || targetName === hero.name), target: targetName, weapon, people };
  return { blow: (sentence: string) => tellsAttack(sentence, attack) };
}

/** FIX_PLAY_1: what the cards carry beside the check — the first sentence told after each (its «Outcome:» line), the cards
 * the DM never told (the interface line), the rulings (amendment 15-cont: check, cost, ceiling, from the roll's call). */
export function cardLinesOf(verdicts: readonly OutcomeVerdict[], receipts: readonly DmLoopReceipt[]): NonNullable<DmLoopMeta["cardLines"]> | null {
  const outcome = Object.fromEntries(verdicts.filter((row) => row.told && row.sentence).map((row) => [row.checkId, row.sentence!]));
  // MERGE_ROUND_4 item 8: a foe's card never carries the «not told» line (the player rolls none of it)
  const untold = verdicts.filter((row) => !row.told && !row.quiet).map((row) => row.checkId);
  const ruling: Record<string, DmRuling> = {};
  for (const receipt of receipts) {
    const check = receipt.result.ok ? receipt.result.check : null;
    const value = (receipt.call.arguments as { ruling?: unknown }).ruling;
    if (!check || receipt.call.name !== "roll" || !value || typeof value !== "object") continue;
    const row = value as Record<string, unknown>;
    const text = (key: string) => (typeof row[key] === "string" ? (row[key] as string).replace(/\s+/gu, " ").trim().slice(0, 160) : "");
    if (text("check") || text("cost") || text("ceiling")) ruling[check.id] = { check: text("check"), cost: text("cost"), ceiling: text("ceiling") };
  }
  const out = { ...(Object.keys(outcome).length ? { outcome } : {}), ...(untold.length ? { untold } : {}), ...(Object.keys(ruling).length ? { ruling } : {}) };
  return Object.keys(out).length ? out : null;
}

/** FIX_PLAY_1 Part 2 item 6: the rolls' places in the text after the out-of-game notes left it. */
export function shiftedOffsets(textAt: Record<string, number>, shift: ((offset: number) => number) | null): Record<string, number> {
  if (!shift) return textAt;
  return Object.fromEntries(Object.entries(textAt).map(([key, offset]) => [key, shift(offset)]));
}

/** A reroll (the player's allowed one) replaces the check after the receipt was recorded; the model always reads the
 * roll that stands — its dice, verdict, natural label and hint — with the replaced rolls as history (fix S4 11k).
 * Fix S4 run 1 (items 3, 11r): a card withdrawn or voided at the table reads so from then on (the receipt is unchanged). */
function toolOutput(receipt: DmLoopReceipt, checks: RecordedCheck[], loop: DmLoopCheckpoint, heroId: OwnRollIds): string {
  const corrected = receipt.result.ok ? correctedOutput(checkMarks(loop.diagnostics), receipt.result.check?.id) : null;
  return corrected ?? rollToolOutput(receipt, checks, loop.diagnostics, heroId);
}

/** Tool results are re-rendered from receipts for every request. */
function renderedTranscript(loop: DmLoopCheckpoint, checks: RecordedCheck[], heroId: OwnRollIds): DmMessage[] {
  return loop.transcript.map((message) => {
    if (message.role !== "tool_results") return message;
    return { role: "tool_results", results: message.results.map((entry) => {
      const receipt = loop.receipts.find((row) => row.call.id === entry.callId);
      return receipt ? { callId: entry.callId, output: toolOutput(receipt, checks, loop, heroId), isError: !receipt.result.ok } : entry;
    }) };
  });
}

/** Turn metadata for a folded finish: no scene kinds, the characters this
 * turn introduced or updated in focus, no player moment. */
function implicitMeta(receipts: DmLoopReceipt[]): DmLoopMeta {
  const spotlight = receipts.flatMap((receipt) => {
    if (!receipt.result.ok || receipt.call.name !== "upsert_character") return [];
    const id = receipt.result.value.id;
    return typeof id === "string" ? [id] : [];
  });
  return { sceneKinds: [], spotlight: [...new Set(spotlight)], playerMoment: false, playerMomentReason: null };
}

/** Does the narration name this person? Russian names decline, so the match is
 * on a stem at a word start («Мокей» matches «Мокея», «Марта» matches «Марте»). */
export function narrationNames(narration: string, name: string): boolean {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 2);
  if (!words.length) return false;
  const lower = narration.toLocaleLowerCase();
  return words.some((word) => {
    const w = word.toLocaleLowerCase();
    const stem = w.length >= 6 ? w.slice(0, -2) : w.length >= 4 ? w.slice(0, -1) : w;
    const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}])${escaped}`, "u").test(lower);
  });
}

/** FIX_PLAY_1: the summary of a finish_turn refused because a roll's outcome is not told (the retry as a refused call). */
const OUTCOME_REFUSED = "finish_turn: the roll's outcome is not told";
/** LOOT_1 (told.ts): the summary of a finish_turn refused because the things a loot call laid out are not told. */
const FINDS_REFUSED = "finish_turn: the things laid out are not told";
/** DM_PROMPT_DIET_1 D′ fix 4 (fight/told.ts): the summary of a finish_turn refused because a party member's blow is not told. */
const BLOWS_REFUSED = "finish_turn: the party's own blow is not told";
const PENDING_OUTCOME = "The player saw the roll but not what came of it. Narrate the outcome of that roll now, as text, in the campaign language, within the accepted result. Then finish the turn.";
/** Item 5: a model that stops after the narration without finish_turn loses the scene kinds, the
 * tension and the refusal hint; it is asked once for the closing bookkeeping. */
const FINISH_NOW = "The narration is complete but the turn is not closed. Reconcile its actual arrival, elapsed minutes, inventory, quest and combat changes with accepted receipts. Record missing changes (move_party for arrival, not just upsert_place), without repeating accepted calls or inventing facts. Then finish_turn with sceneKinds, spotlight, nextTension and, when someone refused the hero, npcRefused. No more narration text.";
/** Polish 3 §3: a rejected call the server sends back for a retry — a record call whose fix is in the
 * reason (a field name, a reference, a kind, a currency name). A deciding call the state refused (money
 * the hero does not have, an item they do not hold, a claim already paid) is the story's business: the
 * model adapts the narration, as the role says, and is not asked to resend it. */
export function retriableRejection(call: { name: string; arguments: Record<string, unknown> }): boolean {
  if (BOOKKEEPING_TOOLS.has(call.name) || call.name === "quest" || call.name === "combat") return true;
  if (call.name === "item") return call.arguments.action === "create" || call.arguments.action === "modify";
  return false;
}
/** Polish 3 §3: the message that sends rejected bookkeeping calls back once with the server's reasons.
 * MERGE_PLAY_2B (found on the fixture turns): when the same round has just asked for a roll's untold outcome, the retry
 * note must not forbid the text — «no more narration text» after «narrate the outcome» left the natural 1 and the
 * tempering untold (the model obeys the last note). */
export function rejectedCallsMessage(rejected: { name: string; reason: string }[], options: { outcomePending?: boolean; findsPending?: boolean; blowsPending?: boolean } = {}): string {
  const close = options.outcomePending ? "tell the outcome of the roll as text, as asked above, then finish_turn again"
    : options.findsPending ? "tell the things laid out as text, as asked above, then finish_turn again"
    : options.blowsPending ? "tell the blow as text, as asked above, then finish_turn again" : "then finish_turn again; no more narration text";
  return `The server rejected ${rejected.length === 1 ? "one call" : `${rejected.length} calls`} of your last message. Fix each as the reason says and resend them in your next message, ${close}:\n` +
    rejected.map((row) => `- ${row.name}: ${row.reason}`).join("\n");
}

function parseArguments(call: DmToolCall): Record<string, unknown> {
  try {
    const parsed = JSON.parse(call.arguments || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function executeDmLoopTurn(claim: TurnClaim, deps: DmLoopDependencies, command: ResumeInput | null): Promise<PublicTurn> {
  const { store, memory } = deps;
  requireRule(typeof store.recordDmTool === "function");
  const { source, lease } = claim;
  const input = claim.turn.input;
  const operationId = input.operationId;
  const checkpoint = structuredClone(claim.turn.checkpoint);
  const loop = checkpoint.dmLoop;
  const observe = deps.observe ?? (() => {});
  const live = (event: DmLoopLiveEvent) => observe({ type: "live", operationId, event });
  const now = deps.now ?? (() => performance.now());
  const random = deps.random ?? randomInt;
  try {
    requireRule(claim.runtimeIdentity === DM_LOOP_RUNTIME && loop && loop.schemaVersion === 1 &&
      (input.mode === "game" || input.mode === "companion") && input.expectedRevision === source.runtime.revision);
    // A campaign that was never configured for the old mechanics profile still
    // has a hero: the hero is controlled and present, nothing else is assumed.
    if (!source.runtime.configuration) {
      const hero = source.snapshot.entities.find((row) => row.kind === "player" && row.campaign_id === input.campaignId);
      requireRule(hero);
      source.runtime.configuration = { profile: "console-basic-v1", controlledEntityIds: [hero.id],
        presentEntityIds: [hero.id], nearbyStorageIds: [], safeLocationIds: [], itemRules: [] };
    }
    if (command?.action === "reroll") {
      // Fix S4 run 1 (item 11r): the reroll touches only the card it names, and only while that card waits; any other
      // is refused and the turn is released as it was (never a failed turn).
      const check = rerollTarget(source, checkpoint.checks, loop.diagnostics, command.checkId, loop.receipts);
      if (!check) { await store.checkpoint(lease, checkpoint, "awaiting_confirmation"); throw new CardPressRefused(); }
      // Fix S3-pre B-1: the rerolled die decides its own natural label and verdict (BG3).
      const replacement = withNatural(recordServerRoll(operationId, check, check.modifier, check.rollNumber + 1, random));
      checkpoint.checks = await store.reroll(lease, command, replacement);
      // Fix S4 11k: the replaced roll stays as history under the one that stands (the receipt keeps the first as recorded).
      recordRerolled(loop.diagnostics, check, replacement, checkpoint.checks);
      await store.checkpoint(lease, checkpoint, "awaiting_confirmation");
      return store.getPublic(input.campaignId, operationId);
    }
    if (command?.action === "continue") {
      requireRule(checkpoint.checks.some((row) => isDisplayedCheck(source, row)));
      // Fix S4 run 1: this pause's cards are resolved (never shown waiting again), and the DM hears of any card the
      // table withdrew or voided while the turn waited.
      const resolved = resolvedAtContinue(source, checkpoint.checks, loop.diagnostics);
      const note = correctionsNote(checkpoint.checks, loop.diagnostics, instructionsRu(source) ? "ru" : "en");
      if (resolved) loop.diagnostics.push(resolved);
      if (note) { loop.diagnostics.push(note.mark); loop.transcript.push({ role: "user", text: note.text }); }
      checkpoint.dmLoop = loop;
      await store.checkpoint(lease, checkpoint, "generating");
    }
    // A talk with a companion is an ordinary turn, but not in the middle of a fight.
    if (input.mode === "companion") {
      if (source.runtime.encounters.some((row) => row.status === "active")) throw new DmError("validation");
    }
    live({ type: "status", status: "generating" });
    if (!loop.pin) {
      const selected = await deps.pin(claim);
      // Depth per scene (stage 4 §7): the level of this turn inside the
      // campaign's range, from the server's signals and the DM's hint of the
      // previous turn, with hysteresis; stored with the pin, so a retry keeps it.
      const range = parseDepthRange(selected.depth ?? null);
      const lastLoopTurn = [...source.runtime.turns].reverse().find((turn) => turn.status === "committed" && turn.nextTension !== undefined && turn.id !== operationId);
      const signal = tensionSignals(source, input, lastLoopTurn?.nextTension ?? null);
      const chosen = chooseDepth(range, selected.effort, parseDepthState(source.privateState), signal, !!selected.boostNext);
      // Fix run A3: a council line thinks at medium (or lower when the range's base is lower), never deep.
      const councilEffort = EFFORT_ORDER.indexOf(range?.min ?? selected.effort) < EFFORT_ORDER.indexOf(COUNCIL_EFFORT) ? (range?.min ?? selected.effort) : COUNCIL_EFFORT;
      const depth = input.mode === "companion" ? { ...chosen, effort: councilEffort, reason: "a council line (light call)" } : chosen;
      // Fix run A3: a lighter continuation is one notch below this turn's depth (xhigh → high, high → medium).
      const continuationEffort = selected.continuation === "lighter" ? lowerEffort(depth.effort) : selected.continuationEffort;
      loop.pin = { providerId: selected.providerId, modelId: selected.modelId, effort: depth.effort,
        ...(selected.compactSingle && input.mode !== "companion" ? { compactSingle: true as const } : {}),
        ...(continuationEffort && continuationEffort !== depth.effort ? { continuationEffort } : {}),
        ...(range && depth.effort !== selected.effort ? { baseEffort: selected.effort } : {}),
        runtime: DM_LOOP_RUNTIME, privacy: "single-narrator", limits: { ...(selected.limits ?? DM_LOOP_DEFAULT_LIMITS) },
        ...(range ? { depth: { min: range.min, max: range.max, tension: depth.tension, reason: depth.reason,
          // FIX_S4 item 6: a council line thinks light and never spends «⚡»; the flag waits for the next story turn.
          boosted: !!selected.boostNext && input.mode !== "companion", streak: depth.streak } } : {}) };
      if (range) loop.diagnostics.push({ kind: "depth", effort: depth.effort, tension: depth.tension, reason: depth.reason });
      // The execution profile already knows the route. Persist its single-DM
      // layout before network I/O too, even if the first response is lost.
      if (selected.modelId === OPENROUTER_ASTRA_MODEL) await store.checkpoint(lease, checkpoint, "generating");
    }
    const pin = loop.pin;
    // Operations pinned before stage 3 carry no limits: the defaults apply to them.
    const limits = pin.limits ?? DM_LOOP_DEFAULT_LIMITS;
    const spec = dmModelSpec(pin.providerId, pin.modelId);
    if (!spec) throw new DmError("configuration");
    const model = deps.model(pin);
    let informed: RuntimeSource = source;
    // Fix run A3: the council reads the scene and the last exchanges only — no memory retrieval.
    if (input.mode !== "companion") try {
      // Memory query rewriting (plan §11): explicit questions with the names of
      // the scene's participants, mentioned entities and the open journal.
      informed = await withUnifiedMemory(source, input, memory, true, buildDmLoopContext(source, input).memoryQuery);
    } catch (error) {
      if (error instanceof DmError && error.code === "conflict") throw error;
      informed = source; // An unavailable Memory index never blocks play; current state and Canon stay.
    }
    // DUNGEON_1: the dungeon records as the turn begins (an unavailable store leaves the dungeon tool refusing, never the turn).
    if (deps.dungeon && input.mode !== "companion") { const read = await deps.dungeon(source).catch(() => undefined); if (read !== undefined) informed = { ...informed, dungeon: read }; }
    // LOOT_1: the ledger as the turn begins (DM-private; never in the council).
    if (deps.loot && input.mode !== "companion") { const read = await deps.loot(source).catch(() => undefined); if (read !== undefined) informed = { ...informed, loot: read }; }
    const narrationSceneId = stableGameplayId(operationId, "scene:narration");
    // Polish item 14: the first word is measured from the player's send (the durable begin), whatever request it comes in.
    const sentAt = Date.parse(claim.turn.public.created_at) || Date.now();
    const shadow = ShadowState.restore(source, operationId, loop.shadow);
    const recordDmTool = checkpointTool(store.recordDmTool, loop, shadow);
    const council = input.mode === "companion";
    const context = council ? buildCouncilContext(informed, input) : buildDmLoopContext(informed, input, { compactSingle: !!pin.compactSingle });
    const language: "ru" | "en" = source.snapshot.settings.values.language === "ru" ? "ru" : "en";
    // Fix run B4: the server's nudges in the instructions' language (compared by text on a resume, so chosen once).
    const N = instructionsRu(source) ? { CUT_BY_CAP: NUDGES_RU.CUT_BY_CAP, WRAP_UP: NUDGES_RU.WRAP_UP, NARRATE_NOW: NUDGES_RU.NARRATE_NOW,
      PENDING_OUTCOME: NUDGES_RU.PENDING_OUTCOME, FINISH_NOW: NUDGES_RU.FINISH_NOW } : { CUT_BY_CAP, WRAP_UP, NARRATE_NOW, PENDING_OUTCOME, FINISH_NOW };
    const lastHint = [...source.runtime.turns].reverse().find((turn) => turn.status === "committed" && turn.nextTension !== undefined && turn.id !== operationId)?.nextTension ?? null;
    const turnTension = pin.depth?.tension ?? tensionSignals(source, input, lastHint).tension;
    const showDc = !!(source.snapshot.settings.values as { showDc?: boolean }).showDc;
    // TOWN_SEED_1: when the hero's place waits for the town seed, its cheap-model request goes out with the turn.
    const townSeedStart = deps.townSeed && !parseDmOptions(source.dmOptions).pureSimulation ? startTownSeed(deps.townSeed, source.snapshot, language, input.input) : null;
    // Polish item 1: a displayed check whose outcome the model has not narrated
    // yet — on a resume, read from the transcript (text after the roll's results?).
    const outcomeAsked = () => loop.diagnostics.some((row) => row.kind === "outcome_asked");
    let outcomePending = (() => {
      // Fix S4 run 1: a withdrawn card's outcome is never asked for (its roll did not happen).
      const displayed = new Set(standingReceipts(loop.receipts, loop.diagnostics).filter((r) => r.result.ok && r.result.check && isDisplayedCheck(source, r.result.check)).map((r) => r.call.id));
      if (!displayed.size) return false;
      let last = -1;
      loop.transcript.forEach((message, index) => { if (message.role === "tool_results" && message.results.some((r) => displayed.has(r.callId))) last = index; });
      return last >= 0 && !loop.transcript.slice(last + 1).some((message) => message.role === "assistant" && message.text.trim());
    })();
    const persist = async (status: "generating" | "awaiting_confirmation") => {
      loop.shadow = shadow.delta();
      checkpoint.dmLoop = loop;
      await store.checkpoint(lease, checkpoint, status);
    };
    const diagnostic = (entry: DmLoopCheckpoint["diagnostics"][number]) => {
      loop.diagnostics.push(entry);
      observe({ type: "diagnostic", operationId, diagnostic: entry });
    };
    // CHECK_TURN_1: a turn after a check the last turn asked for — the Roll button's line rolls it here, on the server,
    // as the turn's first receipt (a resume finds it: never rolled twice), and the DM's opening message is the result;
    // any other line withdraws it, and the DM hears so before the line.
    const ru = instructionsRu(source);
    const reviewedImplicitly = () => loop.transcript.some(m => m.role === "user" && m.text.startsWith(REVIEW));
    const answer: AnswerStep = await answerAskedCheck({ source, turn: input, loop, checks: checkpoint.checks, shadow, lease, recordDmTool, diagnostic: (entry) => diagnostic(entry),
      ctx: { input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon, loot: informed.loot },
      pauses: (check) => pausesForPlayer(source, check),
      live: (check, summary) => live({ type: "tool", name: "roll", ok: true, summary, ...(check ? { check } : {}) }) });
    if (answer.pause) {
      await persist("awaiting_confirmation");
      live({ type: "status", status: "awaiting_confirmation" });
      return store.getPublic(input.campaignId, operationId);
    }
    if (answerShown(source, answer) && !loop.transcript.some((message) => message.role === "assistant" && message.text.trim())) outcomePending = true;
    // PLAY_4_FIXES_2 item 4: a payment the player's own deed makes («I count two coppers into his palm») is paid here, on the
    // server, before the DM's first word (a resume finds the receipt); the DM's opening says it is paid.
    const paid = await payStated({ source, turn: input, loop, shadow, lease, recordDmTool, heroId: heroOfSource(source),
      ctx: { input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon },
      live: (receipt) => { if (receipt.result.ok && receipt.result.player) live({ type: "tool", name: "money", ok: true, summary: receipt.result.player, action: String(receipt.call.arguments.action ?? "") }); } });
    const paidLine = paid ? `${statedPaymentLine(paid, ru)}\n\n` : "";
    // PLAY_4_FIXES_2 item 6: the companion the player set in the wizard's hero step, written to the record once.
    const companionReceipt = await applyWizardCompanion({ source, turn: input, loop, shadow, lease, recordDmTool, heroId: heroOfSource(source),
      ctx: { input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon } });
    const companionLine = companionReceipt ? `${wizardCompanionLine(companionReceipt, ru)}\n\n` : "";
    // LEVELING_1: the «Level up» card's line — the level is taken here, on the server (the hit die rolled), as a receipt.
    const levelUp = await answerLevelUp({ turn: input, loop, shadow, lease, recordDmTool, live: (summary) => live({ type: "tool", name: "level", ok: true, summary }),
      ctx: { input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon } });
    // MERGE_ROUND_3 decision 8: a search (the answer to a search check, or a plain search) is laid out by the server here.
    const beforeSearch = loop.receipts.length;
    const searched = await searchFirst({ source, turn: input, loop, shadow, lease, recordDmTool, answer,
      ctx: { input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon, loot: informed.loot } });
    if (searched?.result.ok && searched.position === beforeSearch) live({ type: "tool", name: "loot", ok: true, summary: searched.result.summary });
    const answered = answerUserText(answer, context.user, checkpoint.checks, loop.diagnostics, heroIdOf(source), ru, language) ?? context.user;
    // MERGE_ROUND_3: the server steps before the DM's first word, in order — the stated payment, the wizard's companion, the
    // level taken on the card, the search; the opening carries each one's line around the player's (or the card's) line.
    const opening = `${companionLine}${paidLine}${levelUpOpening(levelUp, answered, ru) ?? answered}${searched ? `\n\n${searchFirstLine(searched, ru)}` : ""}`;
    // (A card the table withdrew while the answer waited put its note first: the opening goes before it.)
    if (!loop.transcript.some((message) => message.role === "assistant" || (message.role === "user" && message.text === opening))) {
      loop.transcript.unshift({ role: "user", text: opening });
      // Fix run A5 (item 85): every budget drop reaches the log with its layer (it was in the checkpoint only).
      for (const layer of context.layers)
        if (layer.dropped.length || layer.usedTokens > layer.budgetTokens) {
          const entry = { kind: "dossier_budget" as const, layer: layer.layer, budgetTokens: layer.budgetTokens, usedTokens: layer.usedTokens, dropped: layer.dropped };
          loop.diagnostics.push(entry);
          observe({ type: "diagnostic", operationId, diagnostic: entry });
        }
    }
    /** CHECK_TURN_1: ask_check calls of this request whose reply went on narrating after them (call id → characters). */
    const askNarrated = new Map<string, number>();
    /** Execute the calls of one assistant message; recorded ones are replayed. */
    const executeCalls = async (calls: DmToolCall[]) => {
      let pause = false;
      // Stage C (item 53): the pause names what the DM does now (dice, records, a lookup) — kinds only.
      const work = workOf(calls.filter((call) => !loop.receipts.some((row) => row.call.id === call.id)).map((call) => call.name));
      if (work.length) live({ type: "working", tools: work });
      for (const call of askLast(recordOrder(calls))) {
        const prior = loop.receipts.find((row) => row.call.id === call.id);
        if (prior) {
          const check = command?.action === "retry" ? interruptedCheck(loop, prior, checkpoint.checks) : null;
          if (check && isDisplayedCheck(source, check)) {
            outcomePending = true;
            if (pausesForPlayer(source, check)) pause = true;
          }
          continue;
        }
        const toolCall = { id: call.id, name: call.name, arguments: dietArguments(context, parseArguments(call), shadow) as DmLoopReceipt["call"]["arguments"] };
        // Time passing is written first; the other calls keep the minute they had in the model's order.
        shadow.recordAt = storyMinuteOf(call, calls, loop.receipts, shadow.worldMinutes);
        // FIX_PLAY_1 Part 4: the one retry of Part 1 as a refused finish_turn — while a card the player sees stands with no
        // sentence after it that tells it, the turn does not close (once a turn; a second miss is accepted with the line).
        const battleReview = call.name === "finish_turn" && loop.text.trim() && !loop.diagnostics.some((row) => row.kind === "blow_untold" || row.kind === "model_refusal")
          ? untoldBlowsOf(shadow, standingReceipts(loop.receipts, loop.diagnostics), stripToolMarkup(loop.text)) : [];
        const untold = call.name === "finish_turn" && loop.text.trim() && !loop.diagnostics.some((row) => row.kind === "outcome_retry" || row.kind === "model_refusal")
          ? (() => { const { cards, lines } = outcomeCardsOf(source, loop, checkpoint.checks);
            // After unrelated prose, use the specific combat correction with the target and die.
            // Cards with no following prose retain their usual immediate outcome request.
            const combatReview = battleReview.length > 0 || loop.diagnostics.some(d => d.kind === "blow_untold");
            const rows = outcomeVerdicts(stripToolMarkup(loop.text), cards, language).filter((row, i) =>
              !row.told && !(combatReview && cards[i].blow && !row.last));
            return rows.length ? { rows, lines } : null; })() : null;
        if (untold) diagnostic({ kind: "outcome_retry", cards: untold.rows.map((row) => row.checkId), last: untold.rows.filter((row) => row.last).length, refused: true });
        const refusal = untold ? outcomeRefusal(instructionsRu(source) ? "ru" : "en", untold.rows.map((row) => untold.lines.get(row.checkId) ?? "")) : null;
        // LOOT_1 (told.ts): the things this turn's loot calls laid out and the narration never told — refused once a turn.
        const finds = !refusal && call.name === "finish_turn" && !loop.diagnostics.some((row) => row.kind === "loot_untold")
          ? untoldFinds(loop.receipts, stripToolMarkup(loop.text)) : null;
        if (finds?.refuse) diagnostic({ kind: "loot_untold", things: finds.untold });
        const findsRefusal = finds?.refuse ? untoldFindsRefusal(instructionsRu(source) ? "ru" : "en", finds.untold) : null;
        // DM_PROMPT_DIET_1 D′ fix 4 (fight/told.ts): a party member's blow the narration never told (no hit, no miss) — refused once a turn.
        const blows = !refusal && !findsRefusal ? battleReview : [];
        if (blows.length) diagnostic({ kind: "blow_untold", blows: blows.map((row) => row.line), refused: true });
        const blowsRefusal = blows.length ? untoldBlowsRefusal(instructionsRu(source) ? "ru" : "en", blows.map((row) => row.line)) : null;
        // CHECK_TURN_1: an ask whose reply went on narrating after it is refused once (the text after it is not kept); an ask
        // while a roll the player saw stands untold waits for that outcome.
        const askRefusal = call.name !== "ask_check" ? null : askNarrated.has(call.id) ? askNarratedRefusal(askNarrated.get(call.id)!, ru)
          : outcomePending ? askUntoldRefusal(ru) : null;
        const executed = refusal ? { result: { ok: false as const, ...refusal, summary: OUTCOME_REFUSED } }
          : findsRefusal ? { result: { ok: false as const, ...findsRefusal, summary: FINDS_REFUSED } }
          : blowsRefusal ? { result: { ok: false as const, ...blowsRefusal, summary: BLOWS_REFUSED } }
          : askRefusal ? { result: askRefusal }
          : executeDmLoopTool(shadow, toolCall, { input, narration: reviewedImplicitly() ? "" : loop.text, checks: checkpoint.checks, random,
            narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon, loot: informed.loot });
        shadow.recordAt = null;
        if (executed.meta) loop.meta = mergeMeta(loop.meta, executed.meta);
        const receipt = await recordDmTool(lease, loop.receipts.length, toolCall, executed.result);
        loop.receipts.push(receipt);
        if (executed.result.ok && executed.result.check) {
          checkpoint.checks.push(executed.result.check);
          const check = executed.result.check;
          if (pausesForPlayer(source, check)) pause = true;
          if (isDisplayedCheck(source, check)) outcomePending = true;
          // MERGE_ROUND_4 item 8: a foe's attack card is shown, never the player's to roll — resolved as it is recorded (it
          // never waits at a pause, never takes a reroll)
          else if (isShownCheck(source, check)) diagnostic({ kind: "checks_resolved", ids: [check.id] });
        }
        if (loop.receipts.length === limits.toolCallsPerTurn) diagnostic({ kind: "record_batch", calls: loop.receipts.length });
        if (loop.receipts.length === turnCallCap(limits)) diagnostic({ kind: "tool_cap_reached", calls: loop.receipts.length });
        observe({ type: "tool_receipt", operationId, receipt });
        // The player's stream carries only what the hero would notice, in the campaign language.
        if (receipt.result.ok && receipt.result.player)
          live({ type: "tool", name: call.name, ok: true, summary: receipt.result.player, ...(typeof toolCall.arguments.action === "string" ? { action: toolCall.arguments.action } : {}),
            ...(executed.counter ? { counter: executed.counter } : {}) });
        if (call.name === "finish_turn" && executed.meta?.playerMoment) live({ type: "moment", reason: executed.meta.playerMomentReason ?? null });
      }
      return pause;
    };
    // Fix run A1: the request after a cut by the output cap (one level lower), and the note that goes
    // after the results of a cut message's complete calls.
    let cutRecovery = loop.diagnostics.some((row) => row.kind === "cut_continued") && loop.transcript.at(-1)?.role === "user" &&
      (loop.transcript.at(-1) as { text?: string }).text === N.CUT_BY_CAP;
    let pendingCutNote = false;
    // Fix run B3 (item 60): the request loop runs again once when the check finds a roll the player saw untold.
    for (;;) {
      for (;;) {
        const last = loop.transcript.at(-1);
        if (last?.role === "assistant" && last.toolCalls.length &&
          last.toolCalls.some((call) => !loop.receipts.some((row) => row.call.id === call.id) ||
            !loop.transcript.some((m) => m.role === "tool_results" && m.results.some((r) => r.callId === call.id)))) {
          const pause = await executeCalls(last.toolCalls);
          let outcomeAskedNow = false;
          loop.transcript.push({ role: "tool_results", results: last.toolCalls.map((call) => {
            const receipt = loop.receipts.find((row) => row.call.id === call.id)!;
            return { callId: call.id, output: toolOutput(receipt, checkpoint.checks, loop, heroIdOf(source)), isError: !receipt.result.ok };
          }) });
          if (pendingCutNote) {
            pendingCutNote = false;
            shadow.finished = false;
            loop.transcript.push({ role: "user", text: N.CUT_BY_CAP });
          }
          // finish_turn ends the turn once narration exists; a model that calls it
          // before writing (Opus tends to put text last) is asked for the text.
          if (shadow.finished && !loop.text.trim() && !loop.transcript.some((row) => row.role === "assistant" && splitClosingQuestion(row.text).question)) {
            shadow.finished = false;
            loop.transcript.push({ role: "user", text: loop.meta?.askedCheck ? askNarrateNow(ru) : N.NARRATE_NOW });
          } else if (shadow.finished && outcomePending && !outcomeAsked()) {
            // Polish item 1: the turn ended on a roll with no narration after it; ask once for the outcome.
            shadow.finished = false;
            diagnostic({ kind: "outcome_asked" });
            loop.transcript.push({ role: "user", text: N.PENDING_OUTCOME });
            outcomeAskedNow = true;
          }
          // LOOT_1 (told.ts): a finish_turn refused in this round for untold finds is followed by its own note, as the roll's
          // outcome is (the refusal alone was answered with a bare finish_turn on the live search).
          const findsRefused = last.toolCalls.some((call) => loop.receipts.some((row) => row.call.id === call.id && !row.result.ok && row.result.summary === FINDS_REFUSED));
          const findsUntold = findsRefused ? loop.diagnostics.find((row) => row.kind === "loot_untold") : undefined;
          if (!pause && findsUntold?.kind === "loot_untold") {
            shadow.finished = false;
            loop.transcript.push({ role: "user", text: untoldFindsAsk(instructionsRu(source) ? "ru" : "en", findsUntold.things) });
          }
          // DM_PROMPT_DIET_1 D′ fix 4: so is a finish_turn refused for a party member's untold blow
          const blowsRefused = last.toolCalls.some((call) => loop.receipts.some((row) => row.call.id === call.id && !row.result.ok && row.result.summary === BLOWS_REFUSED));
          const blowsUntold = blowsRefused ? loop.diagnostics.find((row) => row.kind === "blow_untold") : undefined;
          if (!pause && blowsUntold?.kind === "blow_untold") {
            shadow.finished = false;
            loop.transcript.push({ role: "user", text: untoldBlowsAsk(instructionsRu(source) ? "ru" : "en", blowsUntold.blows, "dm") });
          }
          // The OpenAI habit of a finish_turn round of its own is folded into the
          // final bookkeeping message (stage 3 §4); Opus batches finish_turn itself.
          if (!shadow.finished && !pause && pin.providerId === "openai" && loop.text.trim() && foldsFinish(last.toolCalls, loop.receipts)) {
            const review = !reviewedImplicitly() && reviewBeforeFinish(shadow, input.input, loop.text, loop.receipts, ru);
            if (review) loop.transcript.push({ role: "user", text: review });
            else {
              shadow.finished = true;
              loop.meta ??= implicitMeta(loop.receipts);
              diagnostic({ kind: "implicit_finish", calls: last.toolCalls.length });
            }
          }
          // Polish 3 §3: every rejected record call of a message goes back once with the server's
          // reason (the bake-off's misses: a field name, a faction that does not exist, a clock as text).
          if (!pause && loop.text.trim() && !loop.diagnostics.some((row) => row.kind === "records_retry_asked") &&
            loop.requests < limits.modelRequestsPerTurn - 1 && loop.receipts.length < turnCallCap(limits)) {
            const rejected = last.toolCalls.flatMap((call) => {
              const receipt = loop.receipts.find((row) => row.call.id === call.id);
              return receipt && !receipt.result.ok && !playerChoice(receipt.result.reason) && retriableRejection(receipt.call) ? [{ name: call.name, reason: receipt.result.reason }] : [];
            });
            if (rejected.length) {
              diagnostic({ kind: "records_retry_asked", calls: rejected.map((row) => row.name) });
              // FIX_PLAY_1: a finish_turn refused in this round for an untold roll is the same ask as «narrate the outcome»,
              // so the note must not forbid the text either.
              const outcomeRefusedNow = last.toolCalls.some((call) => loop.receipts.some((row) => row.call.id === call.id && !row.result.ok && row.result.summary === OUTCOME_REFUSED));
              loop.transcript.push({ role: "user", text: rejectedCallsMessage(rejected, { outcomePending: outcomeAskedNow || outcomeRefusedNow, findsPending: findsRefused, blowsPending: blowsRefused }) });
              shadow.finished = false;
            }
          }
          await persist(pause ? "awaiting_confirmation" : "generating");
          if (pause) {
            live({ type: "status", status: "awaiting_confirmation" });
            return store.getPublic(input.campaignId, operationId);
          }
          if (shadow.finished) break;
          continue;
        }
        if (shadow.finished) break;
        if (loop.requests >= limits.modelRequestsPerTurn) {
          diagnostic({ kind: "request_cap_reached", requests: loop.requests });
          await persist("generating"); // (the commit keeps the checkpoint as last persisted)
          break;
        }
        const lastRequest = loop.requests === limits.modelRequestsPerTurn - 1 || loop.receipts.length >= turnCallCap(limits);
        if (lastRequest && last?.role !== "user") loop.transcript.push({ role: "user", text: N.WRAP_UP });
        // Requests after the first (continuations after tool results) may run at
        // the pinned continuation effort (stage 2b §3).
        // Fix run A3: a request that answers «narrate the outcome» or «narrate now» thinks at the turn's own depth — on the
        // lighter continuation the stage A probe's fight twice answered it with a bare finish_turn, the rolls never told.
        const lastAsk = loop.transcript.at(-1);
        // FIX_PLAY_1: a finish_turn refused for an untold roll asks the same as «narrate the outcome» — at the same depth.
        const narrationAsked = lastAsk?.role === "user" ? lastAsk.text === N.PENDING_OUTCOME || lastAsk.text === N.NARRATE_NOW || lastAsk.text === askNarrateNow(ru) || isUntoldFindsAsk(lastAsk.text) || isUntoldBlowsAsk(lastAsk.text)
          : lastAsk?.role === "tool_results" && lastAsk.results.some((result) => result.isError
            && loop.receipts.some((row) => row.call.id === result.callId && !row.result.ok && (row.result.summary === OUTCOME_REFUSED || row.result.summary === FINDS_REFUSED || row.result.summary === BLOWS_REFUSED)));
        const planned = loop.requests > 0 && pin.continuationEffort && !narrationAsked ? pin.continuationEffort : pin.effort;
        // Fix run A1: the request after a cut thinks one level lower (the plan is made; long thinking cut it).
        const effort = cutRecovery ? lowerEffort(planned) : planned;
        // Cache-safe depth (stage 4 §7): on OpenAI the request-level effort stays the
        // campaign's configured level and the chosen one travels as an update item.
        const anchor = pin.providerId === "openai" && pin.baseEffort ? pin.baseEffort : pin.effort;
        const built: DmModelRequest = { system: context.system, messages: dietMessages(context, renderedTranscript(loop, checkpoint.checks, heroIdOf(source))),
          toolset: council ? dmCouncilToolset : context.compactSingle
            ? compactTools(context.compactSingle === "fight", loop.receipts, input.input) : dmLoopToolset, effort, ...(effort !== anchor ? { turnEffort: anchor } : {}),
          maxOutputTokens: Math.min(dmOutputCap(), spec.maxOutputTokens), operationId, cacheKey: input.campaignId, cacheTurn: true };
        // Multi-hero 1: a company table's request speaks of the company (company.ts); any other goes as it is built.
        const request = companyOn(source.dmOptions) ? companyRequest(built) : built;
        const requestBytes = new TextEncoder().encode(JSON.stringify(request.system) + JSON.stringify(request.messages)).length;
        observe({ type: "request_started", operationId, request: loop.requests + 1, requestBytes, cachedPrefixBytes: context.cachedPrefixBytes,
          layers: context.system.map((block, index) => ({ bytes: new TextEncoder().encode(block.text).length,
            hash: createHash("sha256").update(block.text).digest("hex").slice(0, 12),
            tokens: context.layers[index]?.usedTokens ?? 0, budgetTokens: context.layers[index]?.budgetTokens ?? 0 })) });
        const started = now();
        let firstTextMs: number | null = null;
        let firstWordMs: number | null = null;
        let roundText = "";
        const closing = closingQuestionStream((text) => live({ type: "text", text }));
        // A text part that follows a tool call inside the same message is joined
        // like the text of a new request: a paragraph break after a finished
        // sentence, nothing after an interrupted one (polish, item 23 and the Мокей turn).
        let partStart = true;
        // CHECK_TURN_1: where this request's ask_check came in its text; what it writes after it is held back from the stream.
        let askAt: number | null = null;
        const toolCalls: DmToolCall[] = [];
        let usage: DmUsage | null = null;
        const recordUsage = (counts: DmUsage, reason: string, calls: number) => {
          const entry: DmLoopUsageEntry = { providerId: pin.providerId, modelId: pin.modelId, effort, ...counts,
            costUsd: dmUsageCost(spec, counts), latencyMs: Math.round(now() - started), toolCalls: calls,
            firstTextMs, firstWordMs, requestBytes };
          loop.usage.push(entry);
          loop.requests++;
          observe({ type: "request_finished", operationId, request: loop.requests, usage: entry, stop: reason });
          return entry;
        };
        let stop: Extract<Awaited<ReturnType<DmModel["stream"]>> extends AsyncIterable<infer E> ? E : never, { type: "stop" }> | null = null;
        const stopHeartbeat = leaseHeartbeat(store, lease, deps.heartbeatMs);
        try {
          // FIX_S4 11o: a tool call written as text never reaches the story.
          for await (const event of presentable(model.stream(request))) {
            if (event.type === "text_delta") {
              if (firstTextMs === null) firstTextMs = Math.round(now() - started);
              if (firstWordMs === null && event.text.trim() && !loop.text.trim() && !roundText.trim() &&
                !loop.usage.some((entry) => entry.firstWordMs != null)) firstWordMs = Math.max(0, Date.now() - sentAt);
              if (askAt !== null) { roundText += event.text; continue; }
              if (event.text.trim()) outcomePending = false;
              // The live stream gets exactly what the saved narration will have
              // between this request's text and the previous one (joinText).
              if (partStart && roundText.trim()) {
                const piece = continuation(roundText, event.text);
                roundText += piece;
                if (piece.trim()) partStart = false;
                if (piece) closing.push(piece);
              } else {
                const fresh = !roundText.trim();
                roundText += event.text;
                const piece = fresh ? continuation(loop.text, roundText) : event.text;
                if (piece.trim()) partStart = false;
                if (piece) closing.push(piece);
              }
            } else if (event.type === "tool_call") {
              partStart = true;
              if (event.name === "ask_check" && askAt === null) askAt = roundText.length;
              toolCalls.push({ id: event.id, name: event.name, arguments: event.arguments });
            } else if (event.type === "usage") {
              usage = event.usage;
            } else if (event.type === "stop") {
              stop = event;
            }
          }
        } catch (error) {
          if (error instanceof DmModelError) {
            // Fix run A1 (item 32c): the provider's own reason (secrets filtered by the adapter) reaches the log.
            diagnostic({ kind: "provider_error", errorKind: error.kind, httpStatus: error.detail.httpStatus ?? null,
              providerCode: error.detail.providerCode ?? null, message: error.message.slice(0, 300) });
            if (error.detail.billedUsage) {
              // Keep the charge and the pre-request state together. A manual
              // retry starts from the same checked dice, with no partial calls.
              recordUsage(error.detail.billedUsage, "failed", 0);
              await persist("generating");
              throw new DmError("provider", error.kind === "retryable_transport" && loop.requests < limits.modelRequestsPerTurn);
            }
            // After a top-up or key repair the player can resume the pinned
            // answer, including any roll already confirmed on this operation.
            if (error.kind === "not_configured") throw new DmError("configuration", pin.modelId === OPENROUTER_ASTRA_MODEL);
            // The router always rebuilds plain messages. Removing native
            // replay data would resend the identical rejected request.
            if (error.kind === "provider_rejected" && pin.modelId !== OPENROUTER_ASTRA_MODEL && cutRecovery &&
              !loop.diagnostics.some((row) => row.kind === "cut_plain_retry") &&
              plainCutMessage(loop.transcript, N.CUT_BY_CAP)) {
              diagnostic({ kind: "cut_plain_retry" });
              await persist("generating");
              continue;
            }
            if (error.kind === "provider_rejected" || error.kind === "fatal") throw new DmError("provider", false);
            throw new DmError("provider", true);
          }
          throw new DmError("provider", true);
        } finally {
          stopHeartbeat();
        }
        requireRule(stop);
        closing.finish();
        if (!usage && pin.modelId === OPENROUTER_ASTRA_MODEL) throw new DmError("provider");
        const entry = recordUsage(usage ?? { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0,
          reasoningTokens: null }, stop.reason, toolCalls.length);
        cutRecovery = false;
        const cut = stop.reason === "max_tokens";
        // CHECK_TURN_1: the text after the ask is never kept — a line of narration that went on is refused once with the
        // reason (the call is not executed), a short line («Roll.») is only left out.
        if (askAt !== null) {
          const { kept, tail } = askTail(roundText, askAt);
          if (tail.trim()) {
            const chars = tail.replace(/\s+/gu, " ").trim().length;
            const refused = tailNarrates(tail) && !loop.diagnostics.some((row) => row.kind === "ask_narrated" && row.refused);
            diagnostic({ kind: "ask_narrated", chars, refused });
            if (refused) for (const call of toolCalls) if (call.name === "ask_check") askNarrated.set(call.id, chars);
            roundText = kept;
          }
        }
        // A request the cap cut before it wrote anything leaves no assistant message (an empty one is invalid).
        if (roundText.trim() || toolCalls.length) loop.transcript.push({ role: "assistant", text: roundText, toolCalls, native: stop.native });
        loop.text = joinText(loop.text, splitClosingQuestion(roundText).text);
        await persist("generating");
        if (stop.reason === "refusal") { diagnostic({ kind: "model_refusal", providerReason: stop.providerReason }); break; }
        if (cut) {
          diagnostic({ kind: "max_tokens", outputTokens: entry.outputTokens });
          // Fix run A1 (items 32, 56, 73): a cut never fails the turn. Once per turn the model continues from
          // the complete part (after the results of its complete calls, when it made any), one level lower.
          if (!loop.diagnostics.some((row) => row.kind === "cut_continued") && loop.requests < limits.modelRequestsPerTurn) {
            diagnostic({ kind: "cut_continued", toolCalls: toolCalls.length });
            cutRecovery = true;
            if (!toolCalls.length) {
              loop.transcript.push({ role: "user", text: N.CUT_BY_CAP });
              await persist("generating");
              continue;
            }
            pendingCutNote = true;
          }
        }
        if (!toolCalls.length) {
          if (outcomePending && !outcomeAsked() && loop.requests < limits.modelRequestsPerTurn) {
            diagnostic({ kind: "outcome_asked" });
            loop.transcript.push({ role: "user", text: N.PENDING_OUTCOME });
            await persist("generating");
            continue;
          }
          // Some providers end with plain prose after recording e.g. time. Review a missing
          // handoff once here too, while there is still room to record it.
          if (!shadow.finished && loop.receipts.length && !reviewedImplicitly() && loop.requests < limits.modelRequestsPerTurn &&
            loop.receipts.length < turnCallCap(limits) && stop.reason === "end") {
            const review = reviewBeforeFinish(shadow, input.input, loop.text, loop.receipts, ru);
            if (review) {
              loop.transcript.push({ role: "user", text: review });
              await persist("generating");
              continue;
            }
          }
          // Otherwise ask a text-only turn for bookkeeping, and preserve implicit closure for existing receipts.
          if (!shadow.finished && !loop.receipts.length && loop.text.trim() && stop.reason !== "max_tokens" && loop.requests < limits.modelRequestsPerTurn &&
            !loop.diagnostics.some((row) => row.kind === "finish_asked")) {
            diagnostic({ kind: "finish_asked" });
            loop.transcript.push({ role: "user", text: N.FINISH_NOW });
            await persist("generating");
            continue;
          }
          break;
        }
      }
      // FIX_PLAY_1 Part 1: the roll's outcome is told, or the turn is not accepted — the structural check decides
      // (roll-outcome.ts): a card with no sentence after it that names its subject or its outcome gets one retry carrying
      // the reason; the retry's prose lands after the card. A second miss is accepted with the interface line (at the commit).
      if (loop.text.trim() && loop.requests < limits.modelRequestsPerTurn &&
        !loop.diagnostics.some((row) => row.kind === "outcome_retry" || row.kind === "model_refusal")) {
        const { cards, lines } = outcomeCardsOf(source, loop, checkpoint.checks);
        const askedBlow = loop.diagnostics.some(d => d.kind === "blow_untold");
        const untold = outcomeVerdicts(stripToolMarkup(loop.text), cards, language).filter((row, i) => !row.told && !(askedBlow && cards[i].blow && !row.last));
        if (untold.length) {
          diagnostic({ kind: "outcome_retry", cards: untold.map((row) => row.checkId), last: untold.filter((row) => row.last).length });
          loop.transcript.push({ role: "user", text: outcomeRetryMessage(instructionsRu(source) ? "ru" : "en", untold.map((row) => lines.get(row.checkId) ?? ""), "dm") });
          shadow.finished = false;
          await persist("generating");
          continue;
        }
      }
      if (!deps.rollCheck || loop.diagnostics.some((row) => row.kind === "rolls_checked") || loop.requests >= limits.modelRequestsPerTurn || !loop.text.trim()) break;
      // CHECK_TURN_1: a turn that ends on the asked check has its declared action in the check itself.
      if (loop.meta?.askedCheck) break;
      // Fix S3-pre 2: the fight's attack cards count; the hero's own rolls are marked; the player's declared actions are read.
      const standing = standingReceipts(loop.receipts, loop.diagnostics);
      const rolls = visibleRolls(standing, heroIdOf(source), checkpoint.checks, loop.diagnostics);
      const declared = answer.asked?.answered ? "" : declaredLine(input);
      if (!rolls.length && !declared) break;
      const check = await deps.rollCheck({ narration: loop.text, rolls: rolls.map((roll) => roll.line), language, ...(declared ? { playerInput: declared } : {}),
        heroRolls: rolls.flatMap((roll, index) => (roll.hero ? [index + 1] : [])) })
        .catch((error: unknown): RollCheckResult => ({ untold: [], undeclared: [], costUsdMicros: 0, error: String((error as Error)?.message ?? error).slice(0, 120) }));
      const undeclared = check.undeclared ?? [];
      // FIX_PLAY_1 Part 1: the Haiku check stays as a second opinion and never decides alone — its untold rolls are
      // recorded (and where it disagrees with the structure), and only the declared actions it found go back to the DM.
      const toldIds = new Set(outcomeVerdicts(stripToolMarkup(loop.text), outcomeCardsOf(source, loop, checkpoint.checks).cards, language).filter((row) => row.told).map((row) => row.checkId));
      const disagreed = check.untold.filter((n) => { const receipt = standing.find((row) => row.position === rolls[n - 1]?.position); return !!receipt && receipt.result.ok && !!receipt.result.check && toldIds.has(receipt.result.check.id); }).length;
      diagnostic({ kind: "rolls_checked", rolls: rolls.length, untold: check.untold.length, undeclared: undeclared.length, costUsd: check.costUsdMicros / 1_000_000, error: check.error,
        ...(disagreed ? { disagreed } : {}) });
      if (!undeclared.length) { await persist("generating"); break; }
      loop.transcript.push({ role: "user", text: untoldRollsMessage(instructionsRu(source) ? "ru" : "en", [], "dm", undeclared) });
      shadow.finished = false;
      await persist("generating");
    }
    // MERGE_PLAY_2 a4: a closing aside that only restates a roll the story told is not kept.
    const question = loop.transcript.flatMap((message) => message.role === "assistant" ? [splitClosingQuestion(message.text).question] : []).filter(Boolean).at(-1);
    let narration = dropRestatedRollAside(stripToolMarkup(loop.text).trim());
    if (!narration && !question) {
      diagnostic({ kind: "empty_narration" });
      await persist("generating");
      throw new DmError("provider", true);
    }
    // FIX_PLAY_1 Part 2 item 6: an out-of-game note is never prose — it leaves the narration for an interface line under it
    // (never when it is the whole answer); the rolls' places in the text move with it.
    const offTable = withoutOutOfGame(narration);
    if (offTable.notes.length && offTable.text.trim()) narration = offTable.text;
    if (narration.length > L.maxNarrationChars) narration = `${narration.slice(0, L.maxNarrationChars - 1)}…`;
    // FIX_PLAY_1 Part 1: the cards' last word — each told card's first sentence after it (its «Outcome:» line), each untold
    // one the interface line (the retry was spent), each ruling's three lines.
    // MERGE_ROUND_4 item 8: every shown card, a foe's attack too, with its own line
    const finalVerdicts = outcomeVerdicts(stripToolMarkup(loop.text), outcomeCardsOf(source, loop, checkpoint.checks, { shown: true }).cards, language);
    const cardLines = cardLinesOf(finalVerdicts, standingReceipts(loop.receipts, loop.diagnostics));
    if (cardLines?.untold?.length) diagnostic({ kind: "outcome_untold", cards: cardLines.untold });
    const leakCheck = suspectedLiteralLeaks(informed, input, narration);
    for (const leak of leakCheck.leaks) diagnostic({ kind: "suspected_leak", detail: leak });
    for (const detail of leakCheck.selfDisclosures) diagnostic({ kind: "self_disclosure", detail });
    // Stage 4 bookkeeping of the server: the attention ledger, the resistance
    // metrics and the depth state are private facts the commit carries.
    const controlledIds = new Set(shadow.runtime.configuration?.controlledEntityIds ?? []);
    const companionIds = shadow.snapshot.entities.filter((row) => row.kind === "companion" && controlledIds.has(row.id)).map((row) => row.id);
    const openThreadIds = shadow.snapshot.quests.filter((row) => row.status === "open").map((row) => row.id);
    const ledger = advanceLedger(parseLedger(source.privateState), { sessionId: shadow.snapshot.publicState.current_session_id ?? null,
      companionIds, openThreadIds, spotlight: loop.meta?.spotlight ?? [], threads: loop.meta?.threads ?? [] });
    shadow.setPrivate("fact", "ledger", serializeLedger(ledger));
    const partyNames = new Set(shadow.snapshot.entities.filter((row) => row.kind === "player" || controlledIds.has(row.id)).map((row) => row.name));
    const metrics = advanceMetrics(parseMetrics(source.privateState), loop.receipts, loop.meta, partyNames,
      shadow.snapshot.entities.filter((row) => row.kind === "player" || controlledIds.has(row.id)).map((row) => ({ hp: row.hp, maxHp: row.max_hp })));
    shadow.setPrivate("fact", "metrics", serializeMetrics(metrics.metrics));
    // TOWN_SEED_1: the town seed of the place the turn ended at (with a seed provider), a place added to a seeded town
    // given its turn in the plan, and the heard-of places the narration named (before the content layer's step, so a
    // seeded place gets its kind drawn with the rest). Never fails the turn.
    if (!parseDmOptions(source.dmOptions).pureSimulation) {
      const seeded = await townSeedAfterTurn({ provider: deps.townSeed ?? null, started: townSeedStart, shadow, before: source.snapshot, narration, operationId, language,
        ctx: { input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: 0, limits, language, tension: turnTension, receipts: [], showDc } });
      if (seeded) diagnostic(seeded);
    }
    // DM_LAYER_2: the content layer's step — the place visited, a new place's kind drawn by the dice, the empty-seed flag
    // (logged, never blocked). A campaign without a seed table, and a pure simulation, has none.
    const contentReport = parseDmOptions(source.dmOptions).pureSimulation ? null : contentAfterTurn({ before: source, store: shadow, operationId, random, publicText: narration });
    if (contentReport && (contentReport.doors.length || contentReport.drawn.length || contentReport.violation))
      diagnostic({ kind: "content_layer", doors: contentReport.doors, drawn: contentReport.drawn, violation: contentReport.violation });
    if (pin.depth) shadow.setPrivate("fact", "depth_state", JSON.stringify({ tension: pin.depth.tension, effort: pin.effort, streak: pin.depth.streak ?? 0 }));
    // MERGE_ROUND_3 Part 4: the «this turn» card's queue — what was on the card and what waited, with its age — for the next
    // turn (from the source this turn's context was built from; a failure here never fails the turn).
    try { shadow.setPrivate("fact", TURN_CARD_KEY, turnCardFact(source, operationId, input.mode === "game" ? input.input : "")); } catch { /* the card's ages restart */ }
    // Polish 3 §7: the time words against the clock the turn started at; a mismatch is one line in the next turn's tail.
    const timeNote = timeCheckNote(operationId, timeWordsAgainstClock(narration, source.runtime.worldMinutes));
    if (timeNote) { shadow.setPrivate("fact", TIME_CHECK_KEY, timeNote); diagnostic({ kind: "time_words", detail: timeNote }); }
    else if (parseTimeCheckNote(source.privateState)) shadow.setPrivate("fact", TIME_CHECK_KEY, "");
    // Polish (the Мокей turn): a person recorded ahead of the story stays out of
    // the player's chips and codex until the narration names them or they are
    // present; people met this turn get their chip now.
    // (The receipts are already persisted and the commit compares them, so the
    // people's chips travel in the turn's meta, never in a receipt.)
    const present = new Set(shadow.runtime.configuration?.presentEntityIds ?? []);
    const met: NonNullable<DmLoopMeta["met"]> = [];
    const createdIds = new Set(loop.receipts.flatMap((receipt) =>
      receipt.result.ok && receipt.call.name === "upsert_character" && receipt.result.value.created === true ? [String(receipt.result.value.id)] : []));
    for (const entity of shadow.snapshot.entities) {
      if (entity.campaign_id !== shadow.campaignId || entity.kind === "faction" || entity.kind === "player") continue;
      const created = createdIds.has(entity.id);
      if (!created && !entity.public_profile?.unmet) continue;
      const known = present.has(entity.id) || controlledIds.has(entity.id) || narrationNames(narration, entity.name);
      if (known) {
        if (entity.public_profile?.unmet) {
          const { unmet: _unmet, ...rest } = entity.public_profile;
          void _unmet;
          shadow.apply({ family: "entities", id: entity.id, expectedRevision: entity.revision, values: { public_profile: rest as unknown as JsonObjectValue } });
        }
        met.push({ id: entity.id, name: entity.name, player: chip.person(language, entity.kind, entity.name) });
      } else if (created) {
        const profile: PublicProfile = { ...(entity.public_profile ?? {}), unmet: true };
        shadow.apply({ family: "entities", id: entity.id, expectedRevision: entity.revision, values: { public_profile: profile as unknown as JsonObjectValue } });
      }
    }
    if (met.length) {
      loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), met };
      for (const person of met) live({ type: "tool", name: "meet", ok: true, summary: person.player });
    }
    // PLAY_4_FIXES_2 item 5: the things in sight as the turn keeps them — the people on record the narration names in the
    // scene, «moving» only where the story says so, an unmoved thing at its last bearing while the party stays.
    const sightBefore = inSightOf(source.runtime.turns.filter((turn) => turn.status === "committed" && turn.mode === "game" && turn.id !== operationId).at(-1)?.inSight);
    const settled = settleInSight({ said: loop.meta?.inSight ?? null, last: sightBefore, narration,
      people: shadow.snapshot.entities.filter((row) => row.campaign_id === shadow.campaignId && row.kind !== "faction" && row.kind !== "player")
        .map((row) => ({ id: row.id, name: row.name, present: present.has(row.id), party: controlledIds.has(row.id) })),
      partyMoved: loop.receipts.some((receipt) => receipt.result.ok && receipt.call.name === "move_party")
        || shadow.snapshot.publicState.current_location_id !== source.snapshot.publicState.current_location_id,
      fight: (shadow.runtime.encounters ?? []).some((row) => row.status === "active") });
    const sightChanged = !!settled.things && JSON.stringify(settled.things) !== JSON.stringify(loop.meta?.inSight ?? null);
    if (sightChanged) loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), inSight: settled.things };
    const textAt = shiftedOffsets(rollTextOffsets(loop.transcript, loop.receipts), offTable.notes.length && narration === offTable.text ? offTable.shift : null);
    if (Object.keys(textAt).length) loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), textAt };
    if (cardLines) loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), cardLines };
    const confirmedNotes = [confirmedHeroHp(shadow, loop.receipts, language === "ru"), missingAttackNote(shadow, loop.receipts, language === "ru"),
      agencyNote(loop.receipts, narration, language === "ru")]
      .filter((s): s is string => !!s);
    const tableNotes = offTable.notes.length && narration === offTable.text ? offTable.notes : [];
    if (confirmedNotes.length || tableNotes.length) loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)),
      outOfGame: [...confirmedNotes, ...tableNotes] };
    // DM_PROMPT_DIET_1 D′ fix 1: a weapon the story put in a foe's hands is on its body (never fails a turn).
    try {
      const added = storyWeaponsAtTurnEnd(shadow, narration, (id, gear) => giveGear(shadow, shadow.entity(id)!, gear),
        source.runtime.encounters.filter((row) => row.status === "active").map((row) => row.id));
      if (added.length) diagnostic({ kind: "foe_weapon_added", added });
    } catch { /* the story's weapon never fails a turn */ }
    // LEVELING_1: the first visit locks a place's band; the turn carries the player's bar and card.
    const leveling = levelingAtTurnEnd(shadow, operationId);
    if (leveling) loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), leveling };
    // Fix run A3 (owner: «ход за 2,5 доллара — это треш»): a turn over $1, over four requests or over 32 000
    // output tokens is named with its cause in the log and the report.
    const expensive = expensiveTurn(loop);
    if (expensive) diagnostic(expensive);
    // The commit keeps the checkpoint as last persisted: the leak diagnostics and the people met must be in it.
    if (met.length || sightChanged || expensive || Object.keys(textAt).length || cardLines || loop.meta?.outOfGame || loop.meta?.leveling || loop.diagnostics.some((row) => row.kind === "suspected_leak" || row.kind === "self_disclosure" || row.kind === "time_words" || row.kind === "outcome_untold" || row.kind === "foe_weapon_added")) await persist("generating");
    return await commitDmTurn({ claim, deps, informed, shadow, loop, checks: checkpoint.checks, pin, narration, question, sentAt });
  } catch (error) {
    // Fix S4 run 1: a refused card press already released the turn unchanged; it answers, it does not fail the turn.
    if (error instanceof UnconfirmedCommit) throw error;
    if (error instanceof CardPressRefused) throw new TurnError("validation");
    const safe = safeTurnFailure(error);
    observe({ type: "failure", operationId, code: safe.code, retryable: safe.retryable,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error && error.stack ? error.stack.split("\n").slice(0, 4).join("\n") : null });
    live({ type: "status", status: "failed" });
    try { return await store.fail(lease, safe.code, safe.retryable); }
    catch { throw new TurnError(safe.code, safe.retryable); }
  }
}
const execute = executeDmLoopTurn;

export async function runDmLoopTurn(input: TurnInput, deps: DmLoopDependencies): Promise<PublicTurn> {
  const current = requireTurnTimeline(await deps.store.begin(input, DM_LOOP_RUNTIME), input.campaignId, input.operationId, input.timeline);
  if (["committed", "cancelled", "awaiting_confirmation"].includes(current.status) ||
    (current.status === "failed" && !current.canRetry)) return current;
  const claim = await deps.store.claim(input.campaignId, input.operationId);
  if (claim) requireClaimTimeline(claim, input.campaignId, input.operationId, input.timeline);
  return requireTurnTimeline(claim ? await execute(claim, deps, null)
    : await deps.store.getPublic(input.campaignId, input.operationId), input.campaignId, input.operationId, input.timeline);
}

/** May a retry command claim this turn? A failed turn when the server offers a retry; a pending or
 * generating one always, because the claim decides: a live lease returns the turn unchanged, an
 * expired one (its claimant went silent — the public turn then shows `canRetry`) is taken over
 * and resumed from the last checkpoint. */
export function retryClaimable(turn: PublicTurn): boolean {
  return turn.status === "failed" ? turn.canRetry : turn.status === "pending" || turn.status === "generating";
}

export async function resumeDmLoopTurn(command: ResumeInput, deps: DmLoopDependencies): Promise<PublicTurn> {
  const current = requireTurnTimeline(await deps.store.getPublic(command.campaignId, command.operationId),
    command.campaignId, command.operationId, command.timeline);
  // Fix S4 run 1: a withdrawal, a void (also of a committed turn's roll) and a reroll's card are decided first.
  const decided = await tableCommand(command, current, deps);
  if (decided) return requireTurnTimeline(decided, command.campaignId, command.operationId, command.timeline);
  if (["committed", "cancelled"].includes(current.status)) return current;
  if (command.action === "cancel") return deps.store.cancel(command);
  requireRule(command.action === "retry" ? retryClaimable(current) : current.status === "awaiting_confirmation");
  const claim = await deps.store.claim(command.campaignId, command.operationId);
  if (claim) requireClaimTimeline(claim, command.campaignId, command.operationId, command.timeline);
  return requireTurnTimeline(claim ? await execute(claim, deps, command)
    : await deps.store.getPublic(command.campaignId, command.operationId), command.campaignId, command.operationId, command.timeline);
}
