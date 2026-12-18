// DM_PROMPT_DIET_1 Part D: the diet's named hooks in the two-pass runtime (two-pass/runtime.ts) — the toolsets of the
// turn (P5, P1), a call's handles resolved before it runs and a tool's answer told in handles (item 6), the scene fold
// written by the bookkeeper and the finish_turn that closes a scene without one refused once (item 4), and the handles
// kept at the turn's end.
import type { RuntimeSource } from "../../server-contracts.ts";
import type { DmLoopReceipt, DmLoopReceiptResult } from "../contracts.ts";
import type { DmMessage } from "../../../server/dm/model/contracts.ts";
import type { DmLoopContext } from "../context.ts";
import type { ShadowState } from "../shadow.ts";
import { dietBookkeeperTools, toolsetOf } from "./tools.ts";
import { FOLD_KEY, foldNote, foldRefusal, foldWritten, sceneClosedBy } from "./history.ts";
import { handlesOf, handleWrites, resolveHandles, withHandles } from "./handles.ts";
import { SCENE_BASE_KEY } from "./scene-base.ts";

/** The writer's toolset this turn (null: the merged page's). */
export function dietWriterToolset(context: DmLoopContext) {
  const names = context.diet?.writerTools;
  return names ? { names, toolset: toolsetOf(names, true) } : null;
}
/** The bookkeeper's toolset this turn, chosen once on the writer's text (null: the merged page's). */
export function dietBookkeeperToolset(context: DmLoopContext, source: RuntimeSource, writerText: string) {
  const names = context.diet ? dietBookkeeperTools(source, context.diet.settings, writerText) : null;
  return names ? { names, toolset: toolsetOf(names) } : null;
}
/** A call's arguments with the page's handles resolved (a local key of the turn wins over a handle spelled the same). */
export function dietArguments<T extends Record<string, unknown>>(context: DmLoopContext, args: T, shadow: ShadowState): T {
  const handles = context.combatHandles ?? context.diet?.handles;
  return handles ? resolveHandles(args, handles, (key) => shadow.localKeys.has(key)) : args;
}
/** The tool answers the model reads, with the known records named by their handles. */
export function dietMessages(context: DmLoopContext, messages: DmMessage[]): DmMessage[] {
  const handles = context.combatHandles ?? context.diet?.handles;
  if (!handles) return messages;
  return messages.map((message) => message.role === "tool_results"
    ? { ...message, results: message.results.map((result) => ({ ...result, output: withHandles(result.output, handles) })) } : message);
}

/** The fold and the scene's close: a result in place of the executor's, or null (the call runs as it is). */
export function dietIntercept(input: { context: DmLoopContext; phase: "writer" | "bookkeeper"; name: string; args: Record<string, unknown>; shadow: ShadowState;
  receipts: readonly DmLoopReceipt[]; startPlace: string | null; operationId: string; ru: boolean }): DmLoopReceiptResult | null {
  const { context, phase, name, args, shadow } = input;
  if (!context.diet?.settings.history || phase !== "bookkeeper") return null;
  if (name === "note_world" && args.key === FOLD_KEY) {
    const written = foldNote(shadow.source.privateState, args, { operationId: input.operationId, worldMinutes: shadow.now, sessionId: shadow.snapshot.publicState.current_session_id ?? null });
    if (!written.ok) return { ok: false, reason: written.reason, hint: null, summary: "note_world fold: refused" };
    shadow.setPrivate("fact", written.key, written.value);
    return { ok: true, value: { key: written.key }, summary: written.summary, check: null, player: null };
  }
  if (name === "finish_turn") {
    const closed = sceneClosedBy(input.receipts, input.startPlace, shadow.snapshot.publicState.current_location_id ?? null);
    const askedBefore = input.receipts.some((row) => !row.result.ok && row.call.name === "finish_turn" && /scene|сцен/iu.test(row.result.reason) && /fold|свёртк/iu.test(row.result.reason));
    if (closed && !foldWritten(input.receipts) && !askedBefore) return { ok: false, reason: foldRefusal(closed, input.ru), hint: null, summary: "finish_turn: the scene's fold first" };
  }
  return null;
}

/** At the turn's end: the handles the page used, with this turn's new records numbered, kept in the record; and the scene's
 * baseline, when this turn opened a scene (MERGE_ROUND_4 Part 2 item 3: the next turn's scene tier is this turn's). */
export function dietAfterTurn(context: DmLoopContext, shadow: ShadowState, source: RuntimeSource) {
  if (context.diet?.sceneBase) shadow.setPrivate("fact", SCENE_BASE_KEY, context.diet.sceneBase);
  if (!context.diet?.handles) return;
  const after = handlesOf({ snapshot: shadow.snapshot, runtime: shadow.runtime, privateState: source.privateState });
  for (const write of handleWrites(after, source.privateState)) shadow.setPrivate("fact", write.key, write.value);
}
