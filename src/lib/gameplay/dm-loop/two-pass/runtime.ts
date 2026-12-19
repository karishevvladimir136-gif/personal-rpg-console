// The writer + bookkeeper turn runtime (polish 3 §2, from the bake-off of
// docs/stages/DM_ARCH.md, variants C and D): the same durable turn as dm-loop-v1
// (begin → claim → checkpoints → one atomic commit, the same store, the same tools
// and validators), played in two passes by two models:
//
//   writer     — the full dossier with the writer role, the player's input, the roll
//                tool only; streams the narration and closes with a private <ledger>;
//   bookkeeper — its own role, the dossier's living part, tail and «now», the
//                narration, the ledger and the rolls; makes every record with
//                today's tools and finish_turn. The narration is canon.
//
// The turn row is a dm-loop-v1 turn (the store, the SQL and the player's screen see
// no difference); the pin carries the bookkeeper, the bookkeeper's conversation
// follows the writer's in the one transcript after a marker message. A campaign
// chooses the split in its DM settings (`split`); `runCampaignTurn` dispatches a
// turn to this runtime or to the default loop by the campaign's choice, and a
// resume by the turn's own pin.
import { createHash } from "node:crypto";
import { dropRestatedRollAside, presentable } from "../presentation.ts";
import { payStated, statedPaymentLine } from "../stated-payment.ts";
import { applyWizardCompanion, wizardCompanionLine } from "../wizard-companion-step.ts";
import { inSightOf, settleInSight } from "../../things-in-sight.ts";
import type { JsonObject as JsonObjectValue, PublicTurn, ResumeInput, TurnInput } from "../../contracts.ts";
import type { RecordedCheck, RuntimeSource, TurnClaim } from "../../server-contracts.ts";
import { withUnifiedMemory } from "../../../memory/unified-context.ts";
import { isDisplayedCheck, isShownCheck, recordServerRoll, stableGameplayId, withNatural } from "../../dice.ts";
import { requireClaimTimeline, requireTurnTimeline } from "../../timeline.ts";
import { requireRule, safeTurnFailure, TurnError } from "../../turn-errors.ts";
import { DmError } from "../../dm-errors.ts";
import { compileToolset } from "../../../server/dm/model/schema-compiler.ts";
import { acceptedCheckNotes, forReplay, protectCheckRound, writerDefinition } from "./check-handoff.ts";
import type { DmEffort, DmMessage, DmModel, DmModelRequest, DmProviderId, DmToolCall } from "../../../server/dm/model/contracts.ts";
import { DmModelError } from "../../../server/dm/model/contracts.ts";
import { dmModelSpec, dmUsageCost } from "../../../model-runtime/dm-models.ts";
import { buildDmLoopContext, instructionsRu, suspectedLiteralLeaks } from "../context.ts";
import { NUDGES_RU } from "../roles-ru.ts";
import { untoldRollsMessage, visibleRolls, type RollCheckResult } from "../roll-check.ts";
import { advanceLedger, parseLedger, serializeLedger } from "../ledger.ts";
import { advanceMetrics, parseMetrics, serializeMetrics } from "../metrics.ts";
import { contentAfterTurn } from "../content-layer.ts";
import { TURN_CARD_KEY, turnCardFact } from "../turn-card.ts";
import { startTownSeed, townSeedAfterTurn } from "../town-seed.ts";
import { parseDmOptions } from "../options.ts";
import { chooseDepth, lowerEffort, parseDepthRange, parseDepthState, tensionSignals } from "../depth.ts";
import { ledgerCheckState, ledgerChip, ledgerCorrectionMessage, type LedgerCheckResult, type LedgerCheckState } from "../ledger-check.ts";
import { executeDmLoopTool, giveGear, recordOrder, storyMinuteOf } from "../execute.ts";
import { confirmedHeroHp, missingAttackNote, REVIEW, reviewBeforeFinish } from "../turn-review.ts";
import { agencyNote, playerChoice } from "../player-agency.ts";
import { chip } from "../receipt-text.ts";
import { recordRerolled, rollToolOutput } from "../standing-roll.ts";
import type { PublicProfile } from "../../../persistence/contracts.ts";
import { dmLoopLimits as L, DM_LOOP_DEFAULT_LIMITS, turnCallCap } from "../limits.ts";
import { ShadowState } from "../shadow.ts";
import { dmLoopTools } from "../tools.ts";
import { WRITER_TOOLS } from "../writer-guidance.ts";
import { closingQuestionStream, splitClosingQuestion } from "../closing-question.ts";
import { checkpointTool, commitDmTurn, UnconfirmedCommit } from "../turn-records.ts";
import type { DmSplit } from "../settings.ts";
import { DM_LOOP_RUNTIME, workOf, type DmLoopCheckpoint, type DmLoopLiveEvent, type DmLoopMeta, type DmLoopObservation,
  type DmLoopPin, type DmLoopReceipt, type DmLoopUsageEntry } from "../contracts.ts";
import { cardLinesOf, continuation, declaredLine, dmOutputCap, executeDmLoopTurn, heroIdOf, heroOfSource, joinText, leaseHeartbeat, narrationNames, outcomeCardsOf, pausesForPlayer, plainCutMessage, retriableRejection, retryClaimable, rollTextOffsets, shiftedOffsets, tableCommand, type DmLoopDependencies } from "../loop.ts";
import { outcomeRetryMessage, outcomeVerdicts, withoutOutOfGame } from "../roll-outcome.ts";

/** Fix run A6: what the writer is sent after a request the output cap cut (the loop's CUT_BY_CAP, with the ledger). */
export const WRITER_CUT_BY_CAP = "Your last message ran into the output limit and was cut off. Pick up exactly where it stopped — the text so far has already reached the player, so nothing needs repeating — bring the narration to its end, then close with the ledger. The limit is still close: spend little of it on thinking.";
import { parseTimeCheckNote, timeCheckNote, timeWordsAgainstClock, TIME_CHECK_KEY } from "../time-words.ts";
import { companyOn, companyRequest } from "../company.ts";
import { answerAskedCheck, interruptedCheck, answerShown, answerUserText, askLast, askNarratedRefusal, askTail, askUntoldRefusal, mergeMeta, tailNarrates } from "../check-turn.ts";
import { answerLevelUp, levelUpOpening } from "../../../leveling/level-up.ts";
import { searchFirst, searchFirstLine } from "../search-first.ts";
import { levelingAtTurnEnd } from "../../../leveling/turn.ts";
import { storyWeaponsAtTurnEnd } from "../../../fight/hooks.ts";
import { untoldFinds, untoldFindsAsk, isUntoldFindsAsk } from "../../../loot/told.ts";
import { isUntoldBlowsAsk, untoldBlowsAsk, untoldBlowsOf } from "../../../fight/told.ts";
import type { OwnRollIds } from "../standing-roll.ts";
import { dietArguments, dietAfterTurn, dietBookkeeperToolset, dietIntercept, dietMessages, dietWriterToolset } from "../diet/runtime-hooks.ts";
import { BOOKKEEPER_MARKER, bookkeeperBrief, bookkeeperSystem, createLedgerGate, rejectedCallsMessage, splitLedger, writerSystem } from "./prompts.ts";
import { CardPressRefused, checkMarks, correctedOutput, correctionsNote, rerollTarget, resolvedAtContinue, standingReceipts } from "../check-corrections.ts";

export const TWO_PASS_RUNTIME = "dm-loop-v1/two-pass" as const;

export type BookkeeperSelection = { providerId: DmProviderId; modelId: string; effort: DmEffort };
export type TwoPassBookkeeper = BookkeeperSelection & { model: DmModel };

export type TwoPassDependencies = DmLoopDependencies & {
  /** The bookkeeper of a new turn: its selection and (the bench, the tests) its adapter. A resumed
   * turn takes the selection from its pin; the adapter then comes from `bookkeeperModel`. */
  bookkeeper?: TwoPassBookkeeper | BookkeeperSelection;
  /** The adapter for a pinned bookkeeper selection (the app). */
  bookkeeperModel?: (selection: BookkeeperSelection) => DmModel;
  /** Fix run A6: the ledger checker (Haiku in the app; a fake in tests) — absent: no check. */
  ledgerCheck?: (input: { narration: string; ledger: string; receipts: DmLoopReceipt[]; language: "ru" | "en"; state?: LedgerCheckState }) => Promise<LedgerCheckResult>;
};

/** The writer's one tool and the bookkeeper's fifteen. */
/** The writer's tools: the dice, and (fix run B2) recall — a read of the private notes, nothing recorded. */
// DUNGEON_1: and the dungeon walk — what the torch shows decides the next sentence. WORLD_1: and a page of the world sheet.
// CHECK_TURN_1: and ask_check — the writer ends its story on the player's check (the bookkeeper still records the turn).
export const isWriterTool = (name: string) => WRITER_TOOLS.includes(name);
export const writerToolset = compileToolset(dmLoopTools.filter((tool) => isWriterTool(tool.name)).map(writerDefinition));
export const bookkeeperToolset = compileToolset(dmLoopTools.filter((tool) => tool.name !== "roll" && tool.name !== "ask_check"));

/** Bench observations of the split, reported through `observe` beside the loop's own. The
 * ledger travels on `writer_finished` for the server's private consumers only (never the player). */
export type TwoPassObservation =
  | { type: "two_pass"; operationId: string; event: "writer_finished"; atMs: number; requests: number; ledgerFound: boolean; ledgerChars: number; narrationChars: number; ledger: string }
  | { type: "two_pass"; operationId: string; event: "bookkeeper_finished"; atMs: number; requests: number; calls: number; rejected: number; finished: boolean };

const WRAP_UP = "The tool budget of this turn is used up. Send no further tool calls except finish_turn.";
const RECORDS_NOW = "No records were made yet. Send the records the narration and the ledger call for now, as tool calls, and finish_turn in the same message as the time call.";
const PENDING_OUTCOME = "The player saw the roll but not what came of it. Narrate the outcome of that roll now, as text, in the campaign language, within the result you received. Then close with the ledger.";
const LEDGER_NOW = "The narration is complete but the ledger is missing. Send the ledger now — the private <ledger> … </ledger> block with the headings that apply (items, money, debts and promises, people, places, time, plans, combat, secrets, the player, scene) — and nothing else: no more narration, no rolls.";

/** Polish 3 §2: a Fable writer is pinned to high (xhigh is where its cost and wait double). */
export const FABLE_WRITER_EFFORT: DmEffort = "high";
const FABLE_MODEL = "claude-fable-5-1";

function parseArguments(call: DmToolCall): Record<string, unknown> {
  try {
    const parsed = JSON.parse(call.arguments || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** Fix S4 11k: the model reads the roll that stands, the replaced rolls as history (standing-roll.ts, one rule with the single loop).
 * Fix S4 run 1 (items 3, 11r): a card withdrawn or voided at the table reads so from then on (the receipt is unchanged). */
function toolOutput(receipt: DmLoopReceipt, checks: RecordedCheck[], history: { diagnostics: DmLoopCheckpoint["diagnostics"]; heroId: OwnRollIds }): string {
  const corrected = receipt.result.ok ? correctedOutput(checkMarks(history.diagnostics), receipt.result.check?.id) : null;
  return corrected ?? rollToolOutput(receipt, checks, history.diagnostics, history.heroId);
}

function rendered(messages: DmMessage[], receipts: DmLoopReceipt[], checks: RecordedCheck[], history: { diagnostics: DmLoopCheckpoint["diagnostics"]; heroId: OwnRollIds }): DmMessage[] {
  return messages.map((message) => {
    if (message.role === "assistant") return forReplay(message);
    if (message.role !== "tool_results") return message;
    return { role: "tool_results", results: message.results.map((entry) => {
      const receipt = receipts.find((row) => row.call.id === entry.callId);
      return receipt ? { callId: entry.callId, output: toolOutput(receipt, checks, history), isError: !receipt.result.ok } : entry;
    }) };
  });
}

function implicitMeta(receipts: DmLoopReceipt[]): DmLoopMeta {
  const spotlight = receipts.flatMap((receipt) => {
    if (!receipt.result.ok || receipt.call.name !== "upsert_character") return [];
    const id = receipt.result.value.id;
    return typeof id === "string" ? [id] : [];
  });
  return { sceneKinds: [], spotlight: [...new Set(spotlight)], playerMoment: false, playerMomentReason: null };
}

/** Where the bookkeeper's conversation starts in the one transcript (−1: not yet). */
export function bookkeeperStart(transcript: DmMessage[]): number {
  return transcript.findIndex((message) => message.role === "user" && message.text.startsWith(BOOKKEEPER_MARKER));
}

/** The writer's effort for a selection: the depth rule applies to any writer but Fable, which is pinned to high. */
export function writerEffort(modelId: string, chosen: DmEffort): DmEffort {
  return modelId === FABLE_MODEL ? FABLE_WRITER_EFFORT : chosen;
}

export async function executeTwoPassTurn(claim: TurnClaim, deps: TwoPassDependencies, command: ResumeInput | null): Promise<PublicTurn> {
  const { store, memory } = deps;
  requireRule(typeof store.recordDmTool === "function");
  const { source, lease } = claim;
  const input = claim.turn.input;
  const operationId = input.operationId;
  const checkpoint = structuredClone(claim.turn.checkpoint);
  const loop = checkpoint.dmLoop;
  const observe = deps.observe ?? (() => {});
  const live = (event: DmLoopLiveEvent) => observe({ type: "live", operationId, event });
  const twoPass = (event: TwoPassObservation) => observe(event as unknown as DmLoopObservation);
  const now = deps.now ?? (() => performance.now());
  const random = deps.random ?? ((min: number, max: number) => min + Math.floor(Math.random() * (max - min)));
  /** Fix S4 11k: what the tool results need to show the roll that stands with its history. */
  const rolled = () => ({ diagnostics: loop?.diagnostics ?? [], heroId: heroIdOf(source) });
  try {
    requireRule(claim.runtimeIdentity === DM_LOOP_RUNTIME && loop && loop.schemaVersion === 1 &&
      (input.mode === "game" || input.mode === "companion") && input.expectedRevision === source.runtime.revision);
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
    if (input.mode === "companion" && source.runtime.encounters.some((row) => row.status === "active")) throw new DmError("validation");
    live({ type: "status", status: "generating" });
    if (!loop.pin) {
      const selected = await deps.pin(claim);
      const bookkeeper = deps.bookkeeper;
      requireRule(bookkeeper);
      // The depth rule (stage 4 §7) applies to the writer only; the bookkeeper runs at its fixed effort.
      const fable = selected.modelId === FABLE_MODEL;
      const range = fable ? null : parseDepthRange(selected.depth ?? null);
      const lastLoopTurn = [...source.runtime.turns].reverse().find((turn) => turn.status === "committed" && turn.nextTension !== undefined && turn.id !== operationId);
      const signal = tensionSignals(source, input, lastLoopTurn?.nextTension ?? null);
      const depth = chooseDepth(range, writerEffort(selected.modelId, selected.effort), parseDepthState(source.privateState), signal, !fable && !!selected.boostNext);
      const turnEffort = writerEffort(selected.modelId, depth.effort);
      // Fix run A6 (A3): a lighter continuation runs the writer's requests after a roll one notch below the turn.
      const continuationEffort = selected.continuation === "lighter" ? writerEffort(selected.modelId, lowerEffort(turnEffort)) : undefined;
      loop.pin = { providerId: selected.providerId, modelId: selected.modelId, effort: turnEffort,
        ...(continuationEffort && continuationEffort !== turnEffort ? { continuationEffort } : {}),
        ...(range && depth.effort !== selected.effort ? { baseEffort: selected.effort } : {}),
        runtime: DM_LOOP_RUNTIME, privacy: "single-narrator", limits: { ...(selected.limits ?? DM_LOOP_DEFAULT_LIMITS) },
        ...(range ? { depth: { min: range.min, max: range.max, tension: depth.tension, reason: depth.reason,
          // FIX_S4 item 6: a council line never spends «⚡» (the single loop's rule).
          boosted: !!selected.boostNext && input.mode !== "companion", streak: depth.streak } } : {}),
        bookkeeper: { providerId: bookkeeper.providerId, modelId: bookkeeper.modelId, effort: bookkeeper.effort } };
      if (range) loop.diagnostics.push({ kind: "depth", effort: depth.effort, tension: depth.tension, reason: depth.reason });
    }
    const pin = loop.pin;
    requireRule(pin.bookkeeper);
    const limits = pin.limits ?? DM_LOOP_DEFAULT_LIMITS;
    const writerSpec = dmModelSpec(pin.providerId, pin.modelId);
    const bookkeeperSpec = dmModelSpec(pin.bookkeeper.providerId, pin.bookkeeper.modelId);
    if (!writerSpec || !bookkeeperSpec) throw new DmError("configuration");
    const writer = deps.model(pin);
    const bookkeeperModel = deps.bookkeeperModel?.(pin.bookkeeper) ?? (deps.bookkeeper && "model" in deps.bookkeeper ? deps.bookkeeper.model : null);
    if (!bookkeeperModel) throw new DmError("configuration");
    const bookkeeper = bookkeeperModel;
    let informed: RuntimeSource = source;
    try {
      informed = await withUnifiedMemory(source, input, memory, true, buildDmLoopContext(source, input).memoryQuery);
    } catch (error) {
      if (error instanceof DmError && error.code === "conflict") throw error;
      informed = source;
    }
    // DUNGEON_1: the dungeon records as the turn begins (an unavailable store leaves the dungeon tool refusing, never the turn).
    if (deps.dungeon && input.mode !== "companion") { const read = await deps.dungeon(source).catch(() => undefined); if (read !== undefined) informed = { ...informed, dungeon: read }; }
    // LOOT_1: the ledger as the turn begins; the writer may search (what is found decides the next sentence).
    if (deps.loot && input.mode !== "companion") { const read = await deps.loot(source).catch(() => undefined); if (read !== undefined) informed = { ...informed, loot: read }; }
    const narrationSceneId = stableGameplayId(operationId, "scene:narration");
    const sentAt = Date.parse(claim.turn.public.created_at) || Date.now();
    const shadow = ShadowState.restore(source, operationId, loop.shadow);
    const recordDmTool = checkpointTool(store.recordDmTool, loop, shadow);
    // Polish 3 §2: the writer's layers are the loop's own with the writer role (the voice slot,
    // the doctrine, the style, the approved cards and the append-only history included).
    const context = buildDmLoopContext(informed, input, { role: "writer" });
    // DM_PROMPT_DIET_1 P5/P1: the writer's toolset of the turn (null: as it was); the bookkeeper's is chosen at its first request.
    const writerTools = dietWriterToolset(context);
    let bookkeeperTools: ReturnType<typeof dietBookkeeperToolset> | undefined;
    const language: "ru" | "en" = source.snapshot.settings.values.language === "ru" ? "ru" : "en";
    const languageName = language === "ru" ? "Russian" : "English";
    const lastHint = [...source.runtime.turns].reverse().find((turn) => turn.status === "committed" && turn.nextTension !== undefined && turn.id !== operationId)?.nextTension ?? null;
    const turnTension = pin.depth?.tension ?? tensionSignals(source, input, lastHint).tension;
    const showDc = !!(source.snapshot.settings.values as { showDc?: boolean }).showDc;
    // TOWN_SEED_1: when the hero's place waits for the town seed, its cheap-model request goes out with the turn.
    const townSeedStart = deps.townSeed && !parseDmOptions(source.dmOptions).pureSimulation ? startTownSeed(deps.townSeed, source.snapshot, language, input.input) : null;
    const persist = async (status: "generating" | "awaiting_confirmation") => {
      loop.shadow = shadow.delta();
      checkpoint.dmLoop = loop;
      await store.checkpoint(lease, checkpoint, status);
    };
    const diagnostic = (entry: DmLoopCheckpoint["diagnostics"][number]) => {
      loop.diagnostics.push(entry);
      observe({ type: "diagnostic", operationId, diagnostic: entry });
    };
    // CHECK_TURN_1: the answer to the check the last turn asked for (check-turn.ts, the single loop's rule).
    const ru = instructionsRu(source);
    const reviewedImplicitly = () => loop.transcript.some(m => m.role === "user" && m.text.startsWith(REVIEW));
    const answer = await answerAskedCheck({ source, turn: input, loop, checks: checkpoint.checks, shadow, lease, recordDmTool, diagnostic: (entry) => diagnostic(entry),
      ctx: { input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon, loot: informed.loot },
      pauses: (check) => pausesForPlayer(source, check),
      live: (check, summary) => live({ type: "tool", name: "roll", ok: true, summary, ...(check ? { check } : {}) }) });
    if (answer.pause) {
      await persist("awaiting_confirmation");
      live({ type: "status", status: "awaiting_confirmation" });
      return store.getPublic(input.campaignId, operationId);
    }
    // PLAY_4_FIXES_2 items 4 and 6, as the single loop has them: the payment the player's own words make is paid before the
    // writer's first word, and the companion set in the wizard is written to the record once (each a receipt of its own).
    const stepCtx = () => ({ input, checks: checkpoint.checks, random, narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon });
    const paid = await payStated({ source, turn: input, loop, shadow, lease, recordDmTool, heroId: heroOfSource(source), ctx: stepCtx(),
      live: (receipt) => { if (receipt.result.ok && receipt.result.player) live({ type: "tool", name: "money", ok: true, summary: receipt.result.player, action: String(receipt.call.arguments.action ?? "") }); } });
    const companionReceipt = await applyWizardCompanion({ source, turn: input, loop, shadow, lease, recordDmTool, heroId: heroOfSource(source), ctx: stepCtx() });
    // LEVELING_1: the «Level up» card's line — the level is taken here, on the server (the hit die rolled), as a receipt.
    const levelUp = await answerLevelUp({ turn: input, loop, shadow, lease, recordDmTool, live: (summary) => live({ type: "tool", name: "level", ok: true, summary }),
      ctx: stepCtx() });
    // MERGE_ROUND_3 decision 8: a search (the answer to a search check, or a plain search) is laid out by the server here.
    const beforeSearch = loop.receipts.length;
    const searched = await searchFirst({ source, turn: input, loop, shadow, lease, recordDmTool, answer, ctx: { ...stepCtx(), loot: informed.loot } });
    if (searched?.result.ok && searched.position === beforeSearch) live({ type: "tool", name: "loot", ok: true, summary: searched.result.summary });
    const answered = answerUserText(answer, context.user, checkpoint.checks, loop.diagnostics, heroIdOf(source), ru, language) ?? context.user;
    // MERGE_ROUND_3: the companion's and the payment's lines, then the level taken on the card (or the player's line), then
    // what the server's search laid out.
    const opening = `${companionReceipt ? `${wizardCompanionLine(companionReceipt, ru)}\n\n` : ""}${paid ? `${statedPaymentLine(paid, ru)}\n\n` : ""}${levelUpOpening(levelUp, answered, ru) ?? answered}${searched ? `\n\n${searchFirstLine(searched, ru)}` : ""}`;
    if (!loop.transcript.some((message) => message.role === "assistant" || (message.role === "user" && message.text === opening))) {
      loop.transcript.unshift({ role: "user", text: opening });
      for (const layer of context.layers)
        if (layer.dropped.length || layer.usedTokens > layer.budgetTokens)
          loop.diagnostics.push({ kind: "dossier_budget", layer: layer.layer, budgetTokens: layer.budgetTokens, usedTokens: layer.usedTokens, dropped: layer.dropped });
    }
    const asked = (kind: DmLoopCheckpoint["diagnostics"][number]["kind"]) => loop.diagnostics.some((row) => row.kind === kind);
    let outcomePending = answerShown(source, answer) && !loop.transcript.some((message) => message.role === "assistant" && message.text.trim());
    /** CHECK_TURN_1: the writer's ask_check calls whose message went on narrating after them (call id → characters). */
    const askNarrated = new Map<string, number>();
    const executeCalls = async (calls: DmToolCall[], phase: "writer" | "bookkeeper") => {
      let pause = false;
      // Stage C (item 53): the writer's pause names its dice; the bookkeeper's pass already reads «записывает».
      const work = phase === "writer" ? workOf(calls.filter((call) => !loop.receipts.some((row) => row.call.id === call.id)).map((call) => call.name)) : [];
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
        // DM_PROMPT_DIET_1 item 6: a handle in a reference field is resolved to its record's ID before the call runs.
        const toolCall = { id: call.id, name: call.name, arguments: dietArguments(context, parseArguments(call), shadow) as DmLoopReceipt["call"]["arguments"] };
        // The writer may only roll; the bookkeeper never rolls (their toolsets say so; this guards a stray call).
        // DM_PROMPT_DIET_1 P5/P1: the turn's own toolsets when the diet chose them.
        const allowed = phase === "writer" ? (writerTools ? writerTools.names.includes(call.name) : isWriterTool(call.name))
          : (bookkeeperTools ? bookkeeperTools.names.includes(call.name) : call.name !== "roll" && call.name !== "ask_check");
        const askRefusal = phase !== "writer" || call.name !== "ask_check" ? null : askNarrated.has(call.id) ? askNarratedRefusal(askNarrated.get(call.id)!, ru)
          : outcomePending ? askUntoldRefusal(ru) : null;
        // Time passing is written first; the other calls keep the minute they had in the model's order.
        shadow.recordAt = storyMinuteOf(call, calls, loop.receipts, shadow.worldMinutes);
        // DM_PROMPT_DIET_1 item 4: the scene fold (note_world key fold) and the scene's close without one.
        const dieted = allowed && !askRefusal ? dietIntercept({ context, phase, name: call.name, args: toolCall.arguments as Record<string, unknown>, shadow, receipts: loop.receipts,
          startPlace: source.snapshot.publicState.current_location_id ?? null, operationId, ru }) : null;
        const executed = askRefusal ? { result: askRefusal } : dieted ? { result: dieted } : allowed ? executeDmLoopTool(shadow, toolCall, { input, narration: reviewedImplicitly() ? "" : loop.text, checks: checkpoint.checks, random,
          narrationSceneId, toolCalls: loop.receipts.length, limits, language, tension: turnTension, receipts: loop.receipts, showDc, dungeon: informed.dungeon, loot: informed.loot })
          : { result: { ok: false as const, reason: `The ${phase} has no tool "${call.name}".`, hint: null, summary: `${call.name}: not available in this pass` } };
        shadow.recordAt = null;
        if ("meta" in executed && executed.meta) loop.meta = mergeMeta(loop.meta, executed.meta);
        // The writer's ask ends the story, not the turn: the bookkeeper still records it and closes it.
        if (phase === "writer" && call.name === "ask_check") shadow.finished = false;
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
        if (receipt.result.ok && receipt.result.player)
          live({ type: "tool", name: call.name, ok: true, summary: receipt.result.player, ...(typeof toolCall.arguments.action === "string" ? { action: toolCall.arguments.action } : {}),
            ...("counter" in executed && executed.counter ? { counter: executed.counter } : {}) });
        if (call.name === "finish_turn" && "meta" in executed && executed.meta?.playerMoment) live({ type: "moment", reason: executed.meta.playerMomentReason ?? null });
      }
      return pause;
    };
    /** Recover parser state from durable assistant deltas, including partial tags.
     * A failed request never poisons its retry. Only join already public text. */
    const writerTranscript = () => {
      const gate = createLedgerGate();
      const at = bookkeeperStart(loop.transcript);
      let visible = "", question: string | null = null;
      const messages = (at >= 0 ? loop.transcript.slice(0, at) : loop.transcript).map((message) => {
        if (message.role !== "assistant") return message;
        const split = splitClosingQuestion(gate.push(message.text));
        const text = split.text;
        if (split.question) question = split.question;
        visible = joinText(visible, text);
        return { ...message, text };
      });
      return { gate, messages, question, finish: () => gate.result(visible + gate.flush()) };
    };
    const bookkeeperText = () => writerTranscript().finish();
    /** One model request of either pass; returns what came back. */
    // Fix run A6: the writer's request after a cut by the output cap thinks one notch lower (as the loop's).
    // Fix run B4: the writer's nudges in the instructions' language (compared by text, so chosen once per turn).
    const WN = instructionsRu(source) ? { CUT: NUDGES_RU.WRITER_CUT_BY_CAP, OUTCOME: NUDGES_RU.WRITER_PENDING_OUTCOME, LEDGER: NUDGES_RU.LEDGER_NOW }
      : { CUT: WRITER_CUT_BY_CAP, OUTCOME: PENDING_OUTCOME, LEDGER: LEDGER_NOW };
    let writerCut = false;
    const request = async (phase: "writer" | "bookkeeper", messages: DmMessage[], firstRound: boolean) => {
      const model = phase === "writer" ? writer : bookkeeper;
      const spec = phase === "writer" ? writerSpec : bookkeeperSpec;
      // Fix run A6: the writer's continuations (after a roll) take the pinned continuation depth (A3).
      // Fix run A3: «narrate the outcome» is answered at the turn's own depth (the lighter one skipped the narration).
      // DM_PROMPT_DIET_1 D′ fix 4: the note on a party member's untold blow asks the same — at the same depth.
      const asksOutcome = (() => { const lastAsk = messages.at(-1); return lastAsk?.role === "user" && (lastAsk.text === WN.OUTCOME || isUntoldBlowsAsk(lastAsk.text) || isUntoldFindsAsk(lastAsk.text)); })();
      const writerEffort = !firstRound && pin.continuationEffort && !asksOutcome ? pin.continuationEffort : pin.effort;
      const effort = phase === "writer" ? (writerCut ? lowerEffort(writerEffort) : writerEffort) : pin.bookkeeper!.effort;
      writerCut = false;
      // DM_PROMPT_DIET_1 P5: the bookkeeper's tools are chosen once a turn, on the writer's narration and ledger.
      if (phase === "bookkeeper" && bookkeeperTools === undefined) { const text = bookkeeperText(); bookkeeperTools = dietBookkeeperToolset(context, informed, `${text.narration}\n${text.ledger}`); }
      const system = phase === "writer" ? writerSystem(context) : bookkeeperSystem(context, languageName, bookkeeperText(), bookkeeperTools?.names);
      const built: DmModelRequest = { system, messages: dietMessages(context, messages),
        toolset: phase === "writer" ? writerTools?.toolset ?? writerToolset : bookkeeperTools?.toolset ?? bookkeeperToolset, effort,
        maxOutputTokens: dmOutputCap(), operationId, cacheKey: input.campaignId, cacheTurn: true };
      // Multi-hero 1: a company table's request speaks of the company (company.ts); any other goes as it is built.
      const body = companyOn(source.dmOptions) ? companyRequest(built) : built;
      const requestBytes = new TextEncoder().encode(JSON.stringify(body.system) + JSON.stringify(body.messages)).length;
      observe({ type: "request_started", operationId, request: loop.requests + 1, requestBytes,
        cachedPrefixBytes: system.filter((block) => block.cache).reduce((sum, block) => sum + new TextEncoder().encode(block.text).length, 0),
        layers: system.map((block, index) => ({ bytes: new TextEncoder().encode(block.text).length,
          hash: createHash("sha256").update(block.text).digest("hex").slice(0, 12),
          tokens: phase === "writer" ? context.layers[index]?.usedTokens ?? 0 : 0, budgetTokens: phase === "writer" ? context.layers[index]?.budgetTokens ?? 0 : 0 })) });
      const started = now();
      let firstTextMs: number | null = null;
      let firstWordMs: number | null = null;
      let roundText = "";
      let shownRound = "";
      const closing = closingQuestionStream((text) => live({ type: "text", text }));
      let partStart = true;
      // CHECK_TURN_1: once the writer asked for the check (in this request or an earlier one), what it writes after is
      // held from the player; only the ledger of it is kept.
      const askedBefore = phase === "writer" && !!loop.meta?.askedCheck;
      let askAt: number | null = askedBefore ? 0 : null;
      const gate = phase === "writer" ? writerTranscript().gate : createLedgerGate();
      const toolCalls: DmToolCall[] = [];
      let usage: DmLoopUsageEntry | null = null;
      let stop: Extract<Awaited<ReturnType<DmModel["stream"]>> extends AsyncIterable<infer E> ? E : never, { type: "stop" }> | null = null;
      const show = (text: string) => {
        if (!text) return;
        if (partStart && shownRound.trim()) {
          const piece = continuation(shownRound, text);
          shownRound += piece;
          if (piece.trim()) partStart = false;
          if (piece) closing.push(piece);
        } else {
          const fresh = !shownRound.trim();
          shownRound += text;
          const piece = fresh ? continuation(loop.text, shownRound) : text;
          if (piece.trim()) partStart = false;
          if (piece) closing.push(piece);
        }
      };
      const stopHeartbeat = leaseHeartbeat(store, lease, deps.heartbeatMs);
      try {
        // FIX_S4 11o: a tool call written as text never reaches the story (the writer's and the bookkeeper's text alike).
        for await (const event of presentable(model.stream(body))) {
          if (event.type === "text_delta") {
            if (firstTextMs === null) firstTextMs = Math.round(now() - started);
            roundText += event.text;
            if (phase !== "writer") continue; // the bookkeeper's text never reaches the player
            if (askAt !== null) continue;
            const visible = gate.push(event.text);
            if (visible.trim() && firstWordMs === null && firstRound && !loop.text.trim() && !shownRound.trim() &&
              !loop.usage.some((entry) => entry.firstWordMs != null)) firstWordMs = Math.max(0, Date.now() - sentAt);
            if (visible.trim()) outcomePending = false;
            show(visible);
          } else if (event.type === "tool_call") {
            if (phase === "writer" && event.name === "ask_check" && askAt === null) askAt = roundText.length;
            partStart = true;
            toolCalls.push({ id: event.id, name: event.name, arguments: event.arguments });
          } else if (event.type === "usage") {
            usage = { providerId: spec.providerId, modelId: spec.modelId, effort, ...event.usage,
              costUsd: dmUsageCost(spec, event.usage), latencyMs: 0, firstTextMs, requestBytes, toolCalls: 0 };
          } else if (event.type === "stop") {
            stop = event;
          }
        }
      } catch (error) {
        // A broken stream after text reached the player: what was shown stays shown; the retry
        // (below) or the player's «Повторить» continues from the checkpoint.
        if (error instanceof DmModelError) {
          diagnostic({ kind: "provider_error", errorKind: error.kind, httpStatus: error.detail.httpStatus ?? null,
            providerCode: error.detail.providerCode ?? null, message: error.message.slice(0, 300) });
          if (error.kind === "not_configured") throw new DmError("configuration");
          // Fix run A1/A6: the writer's request after a cut, refused — the cut message goes back once as plain text.
          if (phase === "writer" && error.kind === "provider_rejected" && !asked("cut_plain_retry") && plainCutMessage(loop.transcript, WN.CUT)) {
            diagnostic({ kind: "cut_plain_retry" });
            await persist("generating");
            stopHeartbeat();
            writerCut = true;
            return request(phase, rendered(loop.transcript, loop.receipts, checkpoint.checks, rolled()), firstRound);
          }
          if (error.kind === "provider_rejected" || error.kind === "fatal") throw new DmError("provider", false);
          throw new DmError("provider", true);
        }
        throw new DmError("provider", true);
      } finally {
        stopHeartbeat();
      }
      requireRule(stop);
      const entry: DmLoopUsageEntry = { ...(usage ?? { providerId: spec.providerId, modelId: spec.modelId, effort,
        inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: null, costUsd: 0,
        firstTextMs, requestBytes }), latencyMs: Math.round(now() - started), toolCalls: toolCalls.length, firstTextMs, firstWordMs };
      loop.usage.push(entry);
      loop.requests++;
      observe({ type: "request_finished", operationId, request: loop.requests, usage: entry, stop: stop.reason });
      // CHECK_TURN_1: the writer's text after its ask is not kept — its ledger is; a narration that went on is refused once.
      if (askAt !== null) {
        const { kept, tail } = askTail(roundText, askAt);
        const split = splitLedger(tail);
        const chars = split.narration.replace(/\s+/gu, " ").trim().length;
        if (chars) {
          const refused = !askedBefore && tailNarrates(split.narration) && !loop.diagnostics.some((row) => row.kind === "ask_narrated" && row.refused);
          diagnostic({ kind: "ask_narrated", chars, refused });
          if (refused) for (const call of toolCalls) if (call.name === "ask_check") askNarrated.set(call.id, chars);
        }
        if (tail.trim()) roundText = split.found ? `${kept}\n\n<ledger>${split.ledger}</ledger>` : kept;
      }
      // Fix run A6: a request the cap cut before it wrote anything leaves no (invalid) empty assistant message.
      if (roundText.trim() || toolCalls.length) {
        const complete = phase === "writer" && !askedBefore && (stop.reason === "tool_use" || stop.reason === "end");
        loop.transcript.push(protectCheckRound({ role: "assistant", text: roundText, toolCalls, native: stop.native }, complete));
      }
      closing.finish();
      return { toolCalls, stop, roundText, shownRound: splitClosingQuestion(shownRound).text };
    };
    /** Polish 3 §3: rejected record calls of the last message go back once with their reasons. */
    const retryRejected = async (calls: DmToolCall[]) => {
      const rejected = calls.flatMap((call) => {
        const receipt = loop.receipts.find((row) => row.call.id === call.id);
        return receipt && !receipt.result.ok && !playerChoice(receipt.result.reason) && retriableRejection(receipt.call) ? [{ name: call.name, reason: receipt.result.reason }] : [];
      });
      if (!rejected.length || asked("records_retry_asked")) return false;
      const bookkeeperRequests = loop.transcript.slice(Math.max(0, bookkeeperStart(loop.transcript))).filter((m) => m.role === "assistant").length;
      if (bookkeeperRequests >= limits.modelRequestsPerTurn - 1 || loop.receipts.length >= turnCallCap(limits)) return false;
      diagnostic({ kind: "records_retry_asked", calls: rejected.map((row) => row.name) });
      loop.transcript.push({ role: "user", text: rejectedCallsMessage(rejected) });
      shadow.finished = false;
      return true;
    };

    // ---- The writer's pass -------------------------------------------------
    let markerAt = bookkeeperStart(loop.transcript);
    if (markerAt < 0) {
      // Live parser state is reconstructed before each continuation, even across a pause.
      for (;;) {
        const part = loop.transcript;
        const last = part.at(-1);
        // A resume can land just after the accepted check was checkpointed, before its brief was built.
        if (last?.role === "tool_results" && loop.meta?.askedCheck && acceptedCheckNotes(part, loop.receipts)) break;
        if (last?.role === "assistant" && last.toolCalls.length &&
          last.toolCalls.some((call) => !loop.receipts.some((row) => row.call.id === call.id) ||
            !part.some((m) => m.role === "tool_results" && m.results.some((r) => r.callId === call.id)))) {
          const pause = await executeCalls(last.toolCalls, "writer");
          loop.transcript.push({ role: "tool_results", results: last.toolCalls.map((call) => {
            const receipt = loop.receipts.find((row) => row.call.id === call.id)!;
            return { callId: call.id, output: toolOutput(receipt, checkpoint.checks, rolled()), isError: !receipt.result.ok };
          }) });
          await persist(pause ? "awaiting_confirmation" : "generating");
          if (pause) {
            live({ type: "status", status: "awaiting_confirmation" });
            return store.getPublic(input.campaignId, operationId);
          }
          // CHECK_TURN_1: the story ends on the accepted ask — the writer sends its ledger if it has not, and nothing more.
          if (loop.meta?.askedCheck && last.toolCalls.some((call) => call.name === "ask_check" && loop.receipts.some((row) => row.call.id === call.id && row.result.ok))) {
            const soFar = bookkeeperText();
            if (soFar.found || acceptedCheckNotes(part, loop.receipts) || asked("ledger_asked") || !loop.text.trim()) break;
            diagnostic({ kind: "ledger_asked" });
            loop.transcript.push({ role: "user", text: WN.LEDGER });
            await persist("generating");
          }
          continue;
        }
        const writerRequests = part.filter((m) => m.role === "assistant").length;
        if (writerRequests >= limits.modelRequestsPerTurn) { diagnostic({ kind: "request_cap_reached", requests: loop.requests }); break; }
        if (writerRequests === limits.modelRequestsPerTurn - 1 && last?.role !== "user")
          loop.transcript.push({ role: "user", text: "This is the last request of the turn: finish the narration now and close with the ledger; no more rolls." });
        // Polish 3 §2: a retryable transport failure of a continuation (after a dice pause, after the
        // ledger request) is retried once before the turn fails; the first request fails as today.
        let round: Awaited<ReturnType<typeof request>>;
        try {
          round = await request("writer", rendered(loop.transcript, loop.receipts, checkpoint.checks, rolled()), writerRequests === 0);
        } catch (error) {
          const retryable = error instanceof DmError && error.code === "provider" && error.retryable;
          const alreadyRetried = loop.diagnostics.some((row) => row.kind === "writer_retried" && row.request === writerRequests + 1);
          if (!retryable || writerRequests === 0 || alreadyRetried) throw error;
          diagnostic({ kind: "writer_retried", request: writerRequests + 1 });
          await persist("generating");
          round = await request("writer", rendered(loop.transcript, loop.receipts, checkpoint.checks, rolled()), false);
        }
        loop.text = joinText(loop.text, round.shownRound);
        await persist("generating");
        if (round.stop.reason === "refusal") { diagnostic({ kind: "model_refusal", providerReason: round.stop.providerReason }); break; }
        if (round.stop.reason === "max_tokens") {
          diagnostic({ kind: "max_tokens", outputTokens: loop.usage.at(-1)?.outputTokens ?? 0 });
          // Fix run A6 (as A1): a cut never fails the turn — once, the writer continues from the complete part.
          if (!asked("cut_continued") && writerRequests + 1 < limits.modelRequestsPerTurn) {
            diagnostic({ kind: "cut_continued", toolCalls: round.toolCalls.length });
            writerCut = true;
            if (!round.toolCalls.length) {
              loop.transcript.push({ role: "user", text: WN.CUT });
              await persist("generating");
              continue;
            }
          }
        }
        if (!round.toolCalls.length) {
          if (outcomePending && !asked("outcome_asked") && writerRequests + 1 < limits.modelRequestsPerTurn) {
            diagnostic({ kind: "outcome_asked" });
            loop.transcript.push({ role: "user", text: WN.OUTCOME });
            await persist("generating");
            continue;
          }
          // Polish 3 §2: a missing ledger is asked for once, as the loop asks for finish_turn.
          const soFar = bookkeeperText();
          if (!soFar.found && loop.text.trim() && !asked("ledger_asked") && round.stop.reason !== "max_tokens" && writerRequests + 1 < limits.modelRequestsPerTurn) {
            diagnostic({ kind: "ledger_asked" });
            loop.transcript.push({ role: "user", text: WN.LEDGER });
            await persist("generating");
            continue;
          }
          // FIX_PLAY_1 Part 1: the structural check decides (roll-outcome.ts) — a card the story does not tell after it
          // gets one continuation carrying the reason (no new ledger); a second miss is the interface line at the commit.
          if (!asked("outcome_retry") && !asked("model_refusal") && writerRequests + 1 < limits.modelRequestsPerTurn) {
            const { cards, lines } = outcomeCardsOf(source, loop, checkpoint.checks);
            const untold = outcomeVerdicts(soFar.narration, cards, language).filter((row) => !row.told);
            if (untold.length) {
              diagnostic({ kind: "outcome_retry", cards: untold.map((row) => row.checkId), last: untold.filter((row) => row.last).length });
              loop.transcript.push({ role: "user", text: outcomeRetryMessage(instructionsRu(source) ? "ru" : "en", untold.map((row) => lines.get(row.checkId) ?? ""), "writer") });
              await persist("generating");
              continue;
            }
          }
          // DM_PROMPT_DIET_1 D′ fix 4 (fight/told.ts): a party member's blow the story never told (no hit, no miss) gets one
          // continuation (no new ledger); the turn is never refused for it.
          if (!asked("blow_untold") && !asked("model_refusal") && writerRequests + 1 < limits.modelRequestsPerTurn) {
            const blows = untoldBlowsOf(shadow, standingReceipts(loop.receipts, loop.diagnostics), soFar.narration);
            if (blows.length) {
              diagnostic({ kind: "blow_untold", blows: blows.map((row) => row.line) });
              loop.transcript.push({ role: "user", text: untoldBlowsAsk(instructionsRu(source) ? "ru" : "en", blows.map((row) => row.line), "writer") });
              await persist("generating");
              continue;
            }
          }
          // Give the writer one repair within the existing budget. A late
          // bookkeeper find or a second miss uses the shared public line.
          if (!asked("loot_untold") && !loop.meta?.askedCheck && !asked("model_refusal") &&
              writerRequests + 1 < limits.modelRequestsPerTurn && !writerTranscript().gate.closed) {
            const finds = untoldFinds(loop.receipts, soFar.narration);
            if (finds.refuse) {
              diagnostic({ kind: "loot_untold", things: finds.untold });
              const ru = instructionsRu(source);
              const note = untoldFindsAsk(ru ? "ru" : "en", finds.untold);
              loop.transcript.push({ role: "user", text: note + (ru
                ? " Только продолжение рассказа. Без вызовов инструментов и повторного реестра."
                : " Continue in public prose only. No tool calls or second ledger.") });
              await persist("generating");
              continue;
            }
          }
          // Fix run B3 (item 60): every roll the player saw is told — checked in code before the bookkeeper; one
          // continuation (no new ledger) when the story skipped one. FIX_PLAY_1: a second opinion now — only the declared
          // actions it finds go back; its untold rolls are recorded.
          if (deps.rollCheck && !asked("rolls_checked") && !loop.meta?.askedCheck && writerRequests + 1 < limits.modelRequestsPerTurn) {
            // Fix S3-pre 2: the fight's attacks count, the hero's own rolls are marked, the player's declared actions are read.
            const rolls = visibleRolls(standingReceipts(loop.receipts, loop.diagnostics), heroIdOf(source), checkpoint.checks, loop.diagnostics);
            const declared = answer.asked?.answered ? "" : declaredLine(input);
            if (rolls.length || declared) {
              const check = await deps.rollCheck({ narration: soFar.narration, rolls: rolls.map((roll) => roll.line), language, ...(declared ? { playerInput: declared } : {}),
                heroRolls: rolls.flatMap((roll, index) => (roll.hero ? [index + 1] : [])) })
                .catch((error: unknown): RollCheckResult => ({ untold: [], undeclared: [], costUsdMicros: 0, error: String((error as Error)?.message ?? error).slice(0, 120) }));
              const undeclared = check.undeclared ?? [];
              const standing = standingReceipts(loop.receipts, loop.diagnostics);
              const toldIds = new Set(outcomeVerdicts(soFar.narration, outcomeCardsOf(source, loop, checkpoint.checks).cards, language).filter((row) => row.told).map((row) => row.checkId));
              const disagreed = check.untold.filter((n) => { const receipt = standing.find((row) => row.position === rolls[n - 1]?.position); return !!receipt && receipt.result.ok && !!receipt.result.check && toldIds.has(receipt.result.check.id); }).length;
              diagnostic({ kind: "rolls_checked", rolls: rolls.length, untold: check.untold.length, undeclared: undeclared.length, costUsd: check.costUsdMicros / 1_000_000, error: check.error,
                ...(disagreed ? { disagreed } : {}) });
              await persist("generating");
              if (undeclared.length) {
                loop.transcript.push({ role: "user", text: untoldRollsMessage(instructionsRu(source) ? "ru" : "en", [], "writer", undeclared) });
                await persist("generating");
                continue;
              }
            }
          }
          break;
        }
      }
      // The writer's whole text (the narration plus the ledger) is in the assistant messages.
      const split = bookkeeperText();
      loop.text = split.narration;
      if (split.clipped) diagnostic({ kind: "ledger_clipped", chars: split.ledger.length });
      if (!loop.text.trim() && !writerTranscript().question) {
        diagnostic({ kind: "empty_narration" });
        await persist("generating");
        throw new DmError("provider", true);
      }
      // Fix S4 run 1: a withdrawn or voided roll is not the bookkeeper's to record.
      const rolls = standingReceipts(loop.receipts, loop.diagnostics).filter((receipt) => receipt.call.name === "roll");
      // Only the bookkeeper receives private check notes. The checker, live observer and replay keep the ordinary ledger.
      const notes = loop.meta?.askedCheck && !split.found ? acceptedCheckNotes(loop.transcript, loop.receipts) : null;
      const brief = bookkeeperBrief({ playerInput: input.input, narration: loop.text, ledger: notes ?? split.ledger, found: !!notes || split.found, rolls,
        checks: checkpoint.checks.map((row) => ({ id: row.id, total: row.total, success: row.success, dice: [...row.dice] })) });
      // Once transferred into the private brief no second copy of the pending notes is needed.
      for (const message of loop.transcript) if (message.role === "assistant" && "pendingCheckNotes" in message) delete message.pendingCheckNotes;
      loop.transcript.push({ role: "user", text: brief });
      markerAt = loop.transcript.length - 1;
      await persist("generating");
      // The text is complete: the player may read and type; the composer holds the send until the commit.
      live({ type: "status", status: "recording" });
      twoPass({ type: "two_pass", operationId, event: "writer_finished", atMs: Math.max(0, Date.now() - sentAt),
        requests: loop.transcript.slice(0, markerAt).filter((m) => m.role === "assistant").length,
        ledgerFound: !!notes || split.found, ledgerChars: (notes ?? split.ledger).length, narrationChars: loop.text.length, ledger: split.ledger });
    } else {
      // Re-project older checkpoints too. A previous version could have saved
      // a second ledger block as part of the displayed narration.
      loop.text = bookkeeperText().narration;
      live({ type: "status", status: "recording" });
    }

    // ---- The bookkeeper's pass --------------------------------------------
    const bookkeeperPart = () => loop.transcript.slice(markerAt);
    const runBookkeeper = async () => { for (;;) {
      const part = bookkeeperPart();
      const last = part.at(-1);
      if (last?.role === "assistant" && last.toolCalls.length &&
        last.toolCalls.some((call) => !loop.receipts.some((row) => row.call.id === call.id) ||
          !part.some((m) => m.role === "tool_results" && m.results.some((r) => r.callId === call.id)))) {
        await executeCalls(last.toolCalls, "bookkeeper");
        loop.transcript.push({ role: "tool_results", results: last.toolCalls.map((call) => {
          const receipt = loop.receipts.find((row) => row.call.id === call.id)!;
          return { callId: call.id, output: toolOutput(receipt, checkpoint.checks, rolled()), isError: !receipt.result.ok };
        }) });
        const retrying = await retryRejected(last.toolCalls);
        await persist("generating");
        if (retrying) continue;
        if (shadow.finished) break;
        continue;
      }
      if (shadow.finished) break;
      const requests = part.filter((m) => m.role === "assistant").length;
      if (requests >= limits.modelRequestsPerTurn) { diagnostic({ kind: "request_cap_reached", requests: loop.requests }); break; }
      const lastRequest = requests === limits.modelRequestsPerTurn - 1 || loop.receipts.length >= turnCallCap(limits);
      if (lastRequest && last?.role !== "user") loop.transcript.push({ role: "user", text: WRAP_UP });
      const round = await request("bookkeeper", rendered(bookkeeperPart(), loop.receipts, checkpoint.checks, rolled()), false);
      await persist("generating");
      if (round.stop.reason === "refusal") { diagnostic({ kind: "model_refusal", providerReason: round.stop.providerReason }); break; }
      if (round.stop.reason === "max_tokens") diagnostic({ kind: "max_tokens", outputTokens: loop.usage.at(-1)?.outputTokens ?? 0 });
      if (!round.toolCalls.length) {
        const bookkeeperReceipts = loop.receipts.filter((receipt) => !isWriterTool(receipt.call.name));
        if (bookkeeperReceipts.length && !reviewedImplicitly() && !lastRequest && round.stop.reason === "end") {
          const review = reviewBeforeFinish(shadow, input.input, loop.text, loop.receipts, ru);
          if (review) {
            loop.transcript.push({ role: "user", text: review });
            await persist("generating");
            continue;
          }
        }
        if (!bookkeeperReceipts.length && round.stop.reason !== "max_tokens" && !asked("finish_asked")) {
          diagnostic({ kind: "finish_asked" });
          loop.transcript.push({ role: "user", text: RECORDS_NOW });
          await persist("generating");
          continue;
        }
        break;
      }
    } };
    await runBookkeeper();
    // Fix run A6: the ledger checker — the story against the records; one correcting bookkeeper call;
    // what still does not match becomes the owner's chip. Never fails the turn.
    if (deps.ledgerCheck && !asked("ledger_checked")) {
      const ledgerText = bookkeeperText().ledger;
      const check = () => deps.ledgerCheck!({ narration: loop.text, ledger: ledgerText, receipts: loop.receipts, language,
        state: ledgerCheckState({ snapshot: shadow.snapshot, runtime: shadow.runtime }) }).catch((error: unknown) =>
        ({ misses: [], usage: null, costUsdMicros: 0, elapsedMs: 0, error: String((error as Error)?.message ?? error).slice(0, 120) }));
      const first = await check();
      diagnostic({ kind: "ledger_checked", misses: first.misses.map((miss) => miss.event), costUsd: first.costUsdMicros / 1_000_000, error: first.error });
      let remaining = first.misses;
      if (first.misses.length && bookkeeperPart().filter((m) => m.role === "assistant").length < limits.modelRequestsPerTurn) {
        loop.transcript.push({ role: "user", text: ledgerCorrectionMessage(first.misses) });
        shadow.finished = false;
        await persist("generating");
        await runBookkeeper();
        const second = await check();
        diagnostic({ kind: "ledger_checked", misses: second.misses.map((miss) => miss.event), costUsd: second.costUsdMicros / 1_000_000, error: second.error });
        remaining = second.error ? first.misses : second.misses;
      }
      if (remaining.length) {
        diagnostic({ kind: "ledger_unrecorded", chips: remaining.map((miss) => ledgerChip(language, miss)) });
        for (const miss of remaining) live({ type: "tool", name: "ledger_check", ok: false, summary: ledgerChip(language, miss) });
      }
      await persist("generating");
    }
    if (!loop.meta) { loop.meta = implicitMeta(loop.receipts); if (loop.receipts.some((r) => !isWriterTool(r.call.name))) diagnostic({ kind: "implicit_finish", calls: loop.receipts.length }); }
    twoPass({ type: "two_pass", operationId, event: "bookkeeper_finished", atMs: Math.max(0, Date.now() - sentAt),
      requests: bookkeeperPart().filter((m) => m.role === "assistant").length,
      calls: loop.receipts.filter((r) => !isWriterTool(r.call.name)).length, rejected: loop.receipts.filter((r) => !isWriterTool(r.call.name) && !r.result.ok).length,
      finished: shadow.finished });

    // ---- The commit: the default loop's own tail ----------------------------
    // MERGE_PLAY_2 a4: a closing aside that only restates a roll the story told is not kept.
    let narration = dropRestatedRollAside(loop.text.trim());
    // FIX_PLAY_1 Part 2 item 6: an out-of-game note leaves the narration for an interface line under it.
    const offTable = withoutOutOfGame(narration);
    const moved = offTable.notes.length > 0 && !!offTable.text.trim();
    if (moved) narration = offTable.text;
    if (narration.length > L.maxNarrationChars) narration = `${narration.slice(0, L.maxNarrationChars - 1)}…`;
    // FIX_PLAY_1 Part 1: each told card's «Outcome:» line, each untold one's interface line, each ruling's three lines.
    // MERGE_ROUND_4 item 8: every shown card, a foe's attack too, with its own line
    const cardLines = cardLinesOf(outcomeVerdicts(loop.text, outcomeCardsOf(source, loop, checkpoint.checks, { shown: true }).cards, language), standingReceipts(loop.receipts, loop.diagnostics));
    if (cardLines?.untold?.length) diagnostic({ kind: "outcome_untold", cards: cardLines.untold });
    const leakCheck = suspectedLiteralLeaks(informed, input, narration);
    for (const leak of leakCheck.leaks) diagnostic({ kind: "suspected_leak", detail: leak });
    for (const detail of leakCheck.selfDisclosures) diagnostic({ kind: "self_disclosure", detail });
    const controlledIds = new Set(shadow.runtime.configuration?.controlledEntityIds ?? []);
    const companionIds = shadow.snapshot.entities.filter((row) => row.kind === "companion" && controlledIds.has(row.id)).map((row) => row.id);
    const openThreadIds = shadow.snapshot.quests.filter((row) => row.status === "open").map((row) => row.id);
    const ledger = advanceLedger(parseLedger(source.privateState), { sessionId: shadow.snapshot.publicState.current_session_id ?? null,
      companionIds, openThreadIds, spotlight: loop.meta?.spotlight ?? [], threads: loop.meta?.threads ?? [] });
    shadow.setPrivate("fact", "ledger", serializeLedger(ledger));
    // DM_PROMPT_DIET_1 item 6: the handles the page used, kept with this turn's new records numbered.
    dietAfterTurn(context, shadow, source);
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
    // PLAY_4_FIXES_2 item 5, as the single loop has it: the things in sight as the turn keeps them.
    const sightBefore = inSightOf(source.runtime.turns.filter((turn) => turn.status === "committed" && turn.mode === "game" && turn.id !== operationId).at(-1)?.inSight);
    const settled = settleInSight({ said: loop.meta?.inSight ?? null, last: sightBefore, narration,
      people: shadow.snapshot.entities.filter((row) => row.campaign_id === shadow.campaignId && row.kind !== "faction" && row.kind !== "player")
        .map((row) => ({ id: row.id, name: row.name, present: present.has(row.id), party: controlledIds.has(row.id) })),
      partyMoved: loop.receipts.some((receipt) => receipt.result.ok && receipt.call.name === "move_party")
        || shadow.snapshot.publicState.current_location_id !== source.snapshot.publicState.current_location_id,
      fight: (shadow.runtime.encounters ?? []).some((row) => row.status === "active") });
    if (settled.things && JSON.stringify(settled.things) !== JSON.stringify(loop.meta?.inSight ?? null))
      loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), inSight: settled.things };
    // Stage C: each of the writer's rolls in its place in the told text (the writer's messages; the ledger comes last).
    const textAt = shiftedOffsets(rollTextOffsets(writerTranscript().messages, loop.receipts), moved ? offTable.shift : null);
    if (Object.keys(textAt).length) loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), textAt };
    if (cardLines) loop.meta = { ...(loop.meta ?? implicitMeta(loop.receipts)), cardLines };
    const confirmedNotes = [confirmedHeroHp(shadow, loop.receipts, language === "ru"), missingAttackNote(shadow, loop.receipts, language === "ru"),
      agencyNote(loop.receipts, narration, language === "ru")]
      .filter((s): s is string => !!s);
    const tableNotes = moved ? offTable.notes : [];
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
    await persist("generating");
    return await commitDmTurn({ claim, deps, informed, shadow, loop, checks: checkpoint.checks, pin, narration, question: writerTranscript().question, sentAt });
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

export async function runTwoPassTurn(input: TurnInput, deps: TwoPassDependencies): Promise<PublicTurn> {
  const current = requireTurnTimeline(await deps.store.begin(input, DM_LOOP_RUNTIME), input.campaignId, input.operationId, input.timeline);
  if (["committed", "cancelled", "awaiting_confirmation"].includes(current.status) ||
    (current.status === "failed" && !current.canRetry)) return current;
  const claim = await deps.store.claim(input.campaignId, input.operationId);
  if (claim) requireClaimTimeline(claim, input.campaignId, input.operationId, input.timeline);
  return requireTurnTimeline(claim ? await executeTwoPassTurn(claim, deps, null)
    : await deps.store.getPublic(input.campaignId, input.operationId), input.campaignId, input.operationId, input.timeline);
}

export async function resumeTwoPassTurn(command: ResumeInput, deps: TwoPassDependencies): Promise<PublicTurn> {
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
  return requireTurnTimeline(claim ? await executeTwoPassTurn(claim, deps, command)
    : await deps.store.getPublic(command.campaignId, command.operationId), command.campaignId, command.operationId, command.timeline);
}

// ---- The campaign's choice ---------------------------------------------------
export type CampaignTurnDependencies = TwoPassDependencies & {
  /** The campaign's DM settings choice at the turn's start: null — today's loop. */
  split: DmSplit | null;
};

/** The bookkeeper selection of a split (its fixed effort: the selection's reasoning, else high). */
export function bookkeeperOf(split: DmSplit): BookkeeperSelection {
  return { providerId: split.bookkeeper.providerId as DmProviderId, modelId: split.bookkeeper.modelId,
    effort: (split.bookkeeper.reasoning ?? "high") as DmEffort };
}

/** Which runtime a claimed turn plays on: a pinned turn by its pin (a retry keeps the pair,
 * whatever the settings say now), a new turn by the campaign's choice. */
function isSplitTurn(claim: TurnClaim, split: DmSplit | null): boolean {
  const pin: DmLoopPin | null = claim.turn.checkpoint.dmLoop?.pin ?? null;
  if (pin) return !!pin.bookkeeper;
  // Fix run A6 (A3, item 75): a council line is the loop's light call on a split campaign too — it records
  // only notes and time, so it needs no bookkeeper.
  if (claim.turn.input.mode === "companion") return false;
  return !!split;
}

function twoPassDeps(deps: CampaignTurnDependencies): TwoPassDependencies {
  return { ...deps, ...(deps.split && !deps.bookkeeper ? { bookkeeper: bookkeeperOf(deps.split) } : {}) };
}

/** Runs a dm-loop-v1 turn on the campaign's runtime: the split when the settings say so, today's loop otherwise. */
export async function runCampaignTurn(input: TurnInput, deps: CampaignTurnDependencies): Promise<PublicTurn> {
  const current = requireTurnTimeline(await deps.store.begin(input, DM_LOOP_RUNTIME), input.campaignId, input.operationId, input.timeline);
  if (["committed", "cancelled", "awaiting_confirmation"].includes(current.status) ||
    (current.status === "failed" && !current.canRetry)) return current;
  const claim = await deps.store.claim(input.campaignId, input.operationId);
  if (claim) requireClaimTimeline(claim, input.campaignId, input.operationId, input.timeline);
  const played = claim ? (isSplitTurn(claim, deps.split) ? await executeTwoPassTurn(claim, twoPassDeps(deps), null) : await executeDmLoopTurn(claim, deps, null))
    : await deps.store.getPublic(input.campaignId, input.operationId);
  return requireTurnTimeline(played, input.campaignId, input.operationId, input.timeline);
}

export async function resumeCampaignTurn(command: ResumeInput, deps: CampaignTurnDependencies): Promise<PublicTurn> {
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
  const played = claim ? (isSplitTurn(claim, deps.split) ? await executeTwoPassTurn(claim, twoPassDeps(deps), command) : await executeDmLoopTurn(claim, deps, command))
    : await deps.store.getPublic(command.campaignId, command.operationId);
  return requireTurnTimeline(played, command.campaignId, command.operationId, command.timeline);
}
