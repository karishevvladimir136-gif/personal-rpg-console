// Compute the private documents before commit. The SQL transaction checks revisions
// and updates both automatic save points before anyone can see the new inventory.
import type { RuntimeSource, TurnClaim, RecordedCheck, TurnStore } from "../server-contracts.ts";
import type { DmLoopDependencies } from "./loop.ts";
import type { ShadowState } from "./shadow.ts";
import { placeThingChanges } from "./place-things.ts";
import { recordTurnEffects } from "./fight-effects.ts";
import type { DmLoopCheckpoint, DmLoopPin, DmLoopObservation, DmLoopReceipt } from "./contracts.ts";
import { dungeonSave } from "../../live2d/dungeon/tool.ts";
import { savePayload } from "../../live2d/dungeon/records.ts";
import { dmLoopLimits } from "./limits.ts";
import { publicFinds } from "../../loot/told.ts";
import { lootSave } from "../../loot/tool.ts";
import { lootSavePayload } from "../../loot/records.ts";
import { TurnError, safeTurnFailure } from "../turn-errors.ts";
import { requireTurnTimeline } from "../timeline.ts";
import { DmError } from "../dm-errors.ts";

/** Keep the materialized result of a call alongside its durable receipt. A
 * retry skips that call even if the RPC never returned to this process. */
type RecordTool = NonNullable<TurnStore["recordDmTool"]>;
export function checkpointTool(record: RecordTool, loop: DmLoopCheckpoint, shadow: ShadowState): RecordTool {
  return (lease, position, call, result) => record(lease, position, call, result, {
    shadow: shadow.delta(), meta: loop.meta, diagnostics: loop.diagnostics, pin: loop.pin,
  });
}

export function turnRecords(informed: RuntimeSource, source: RuntimeSource, operationId: string, receipts: DmLoopReceipt[], narration: string, deferred: ReturnType<typeof publicFinds>["deferred"]) {
  // A store might be unavailable when resuming a paused turn. Never commit the
  // inventory half of a receipt, nor silently drop a recorded change to a level.
  const changedLoot = receipts.some(({ call, result }) => {
    if (!result.ok) return false;
    const ops = call.name === "loot" ? result.value.ops : result.value.lootOps;
    return Array.isArray(ops) && ops.length > 0;
  });
  if (changedLoot && !informed.loot) throw new DmError("unavailable", true);
  if (informed.dungeon === undefined && receipts.some(({ call, result }) => call.name === "dungeon" && result.ok))
    throw new DmError("unavailable", true);
  const dungeon = dungeonSave(informed.dungeon, receipts);
  const loot = lootSave(informed.loot, receipts, narration, source.snapshot, operationId, dungeon?.after.levels, source);
  if (loot && deferred.size) {
    loot.after = { ...loot.after, things: loot.after.things.map((thing) => {
      const pending = deferred.get(thing.key);
      if (!pending) return thing;
      const before = loot.before.ledger.things.find((row) => row.key === thing.key);
      if (pending.unseen && thing.status === "found" && before?.status === "seeded") return before;
      return { ...thing, told: Math.max(before?.told ?? 0, Math.min(thing.told, pending.told)) };
    }) };
  }
  const documents = {
    ...(dungeon ? { dungeon: savePayload(operationId, dungeon.before, dungeon.after) } : {}),
    ...(loot ? { loot: lootSavePayload(operationId, loot.before, loot.after) } : {}),
  };
  return { dungeon, loot, documents: dungeon || loot ? documents : undefined };
}

const combatAction = (receipts: DmLoopReceipt[], action: string) => receipts.some((receipt) => receipt.call.name === "combat" && receipt.result.ok &&
  (typeof receipt.call.arguments === "object" && receipt.call.arguments !== null ? (receipt.call.arguments as { action?: unknown }).action === action : false));
export function combatEnded(receipts: DmLoopReceipt[]): boolean {
  return combatAction(receipts, "end");
}
export function combatStarted(receipts: DmLoopReceipt[]): boolean {
  return combatAction(receipts, "start");
}

export class UnconfirmedCommit extends TurnError {}

/** The two DM modes share a single commit boundary. Effects are projected before
 * the write, the live status and best-effort consumers only see the result. */
export async function commitDmTurn({ claim, deps, informed, shadow, loop, checks, pin, narration, question, sentAt }: {
  claim: TurnClaim; deps: DmLoopDependencies; informed: RuntimeSource; shadow: ShadowState;
  loop: DmLoopCheckpoint; checks: RecordedCheck[]; pin: DmLoopPin; narration: string; question?: string | null; sentAt: number;
}) {
  const { source, lease } = claim;
  const { input } = claim.turn;
  const { operationId } = input;
  const { store } = deps;
  const observe = (event: DmLoopObservation) => {
    try { deps.observe?.(event); } catch { /* transport failure cannot reverse a committed turn */ }
  };
  // MERGE_PLAY_2B: a fight turn's effects (EFFECTS_1's bridge over the committed records), kept with the encounter
  try { recordTurnEffects(source, shadow, Date.now()); } catch { /* a drawing never fails a turn */ }
  const limit = dmLoopLimits.maxNarrationChars - (question ? question.length + 2 : 0);
  if (narration.length > limit) narration = narration.slice(0, limit - 1).trimEnd() + "…";
  const { extra, deferred } = publicFinds(loop.receipts, narration, limit);
  const tail = extra + (question ? (narration || extra ? "\n\n" : "") + question : "");
  narration += tail;
  const records = turnRecords(informed, source, operationId, loop.receipts, narration, deferred);
  const result = await store.commit(lease, {
    ...(records.documents ? { documents: records.documents } : {}),
    narration, visualDescription: "",
    resolution: { changes: shadow.orderedChanges(), worldMinutes: shadow.worldMinutes,
      configuration: shadow.runtime.configuration, outcomes: [] },
    privatePatches: shadow.privatePatches, checks, guidanceProposal: null,
    dmLoop: { receipts: loop.receipts, meta: loop.meta, usage: loop.usage, requests: loop.requests },
  });
  // A load can land after SQL commits but before its reply arrives. Check the
  // current public projection under the original fence before acknowledging
  // success or scheduling side effects. A committed lease cannot be failed.
  if (result.status === "committed" && input.timeline) {
    try {
      requireTurnTimeline(result, input.campaignId, operationId, input.timeline);
      const published = requireTurnTimeline(await store.getPublic(input.campaignId, operationId),
        input.campaignId, operationId, input.timeline);
      if (published.status !== "committed" || published.committedRevision !== result.committedRevision)
        throw new TurnError("conflict");
    } catch (error) {
      const safe = safeTurnFailure(error);
      throw new UnconfirmedCommit(safe.code, safe.retryable);
    }
  }
  if (result.status === "committed" && tail) observe({ type: "live", operationId, event: { type: "text", text: tail } });
  observe({ type: "live", operationId, event: { type: "status", status: result.status === "committed" ? "committed" : "failed" } });
  if (result.status === "committed") {
    const inputTokens = loop.usage.reduce((sum, entry) => sum + entry.inputTokens, 0);
    observe({ type: "turn_finished", operationId, effort: pin.effort, depthReason: pin.depth?.reason ?? null,
      firstWordMs: loop.usage.find((entry) => entry.firstWordMs != null)?.firstWordMs ?? null,
      turnMs: Math.max(0, Date.now() - sentAt), requests: loop.requests,
      cacheReadShare: inputTokens > 0 ? Number((loop.usage.reduce((sum, entry) => sum + entry.cacheReadTokens, 0) / inputTokens).toFixed(3)) : null,
      costUsd: Number(loop.usage.reduce((sum, entry) => sum + entry.costUsd, 0).toFixed(5)), toolCalls: loop.receipts.length });
  }
  if (result.status === "committed" && deps.afterCommit) {
    // Real minutes this turn stands for: since the previous committed turn, at most 30 (a pause is not play).
    const previous = source.runtime.turns.filter((turn) => turn.status === "committed" && turn.id !== operationId)
      .map((turn) => Date.parse(turn.updated_at)).filter((ms) => Number.isFinite(ms));
    const since = previous.length ? Math.max(...previous) : Date.parse(claim.turn.public.created_at) || Date.now();
    const playMinutes = Math.max(1, Math.min(30, Math.round((Date.now() - since) / 60000)));
    try { await deps.afterCommit({ operationId, playerLikes: loop.meta?.playerLikes ?? null, ownerRule: loop.meta?.ownerRule ?? null, combatEnded: combatEnded(loop.receipts), combatStarted: combatStarted(loop.receipts), thingChanges: placeThingChanges(loop.receipts), dungeon: records.dungeon, loot: records.loot, boostUsed: !!pin.depth?.boosted, playMinutes, input, source: claim.source, narration }); }
    catch { /* a note or a flag never fails a committed turn */ }
  }
  return result;
}
