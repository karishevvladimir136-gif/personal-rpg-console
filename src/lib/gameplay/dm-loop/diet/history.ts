// DM_PROMPT_DIET_1 Part D item 4 (P4, history): the conversation as ≈ 12k verbatim — the current scene and the one before
// — with the scene folds of this session before it and the session digest (the recaps) beside it. A scene ends where the
// party moves to another place, rests, lets more than an hour pass, or the session ends. The bookkeeper writes the
// fold of the scene its turn closed (100–150 words) through note_world (kind fact, key `fold`); the server keeps it as
// `scene_fold_NNNN`, append-only (a fold is never overwritten). The turn that closes a scene without its fold has its
// finish_turn refused once with the reason (reject one call, not the turn).
import type { RuntimeSource } from "../../server-contracts.ts";
import type { JsonObject } from "../../contracts.ts";
import type { DmLoopReceipt } from "../contracts.ts";
import { stableGameplayId } from "../../dice.ts";
import { estimateTokens } from "../tokens.ts";

export const HISTORY_VERBATIM_TOKENS = 12_000;
export const FOLD_KEY = "fold";
export const FOLD_PREFIX = "scene_fold_"; // never «fold_»: the digest's note folds use that prefix
export const FOLD_WORDS = { min: 60, max: 220 } as const;
export type SceneFold = { n: number; after: string; at: number; session: string | null; text: string };

export function foldsOf(privateState: JsonObject): SceneFold[] {
  const facts = privateState.fact;
  if (!facts || typeof facts !== "object" || Array.isArray(facts)) return [];
  const folds: SceneFold[] = [];
  for (const [key, raw] of Object.entries(facts)) {
    if (!key.startsWith(FOLD_PREFIX) || typeof raw !== "string") continue;
    try {
      const value = JSON.parse(raw) as Partial<SceneFold>;
      if (typeof value.text === "string" && typeof value.after === "string" && Number.isInteger(value.n))
        folds.push({ n: value.n!, after: value.after, at: Number(value.at) || 0, session: typeof value.session === "string" ? value.session : null, text: value.text });
    } catch { /* a broken note is not a fold */ }
  }
  return folds.sort((a, b) => a.n - b.n);
}
export const foldKey = (n: number) => `${FOLD_PREFIX}${String(n).padStart(4, "0")}`;

/** The verbatim window (rows after the second-to-last scene boundary, cut to the newest 12k), the folds before it. */
export function dietHistory(source: RuntimeSource, worldDay: (minutes: number) => string, verbatimTokens = HISTORY_VERBATIM_TOKENS): { blocks: string[]; dropped: string[]; used: number; rows: number; bodies: string[] } {
  // The snapshot's scenes in their order (as the merged page reads them); a row's place in it is its ordinal.
  const scenes = source.snapshot.scenes.map((row, index) => ({ ...row, sequence: index }));
  if (!scenes.length) return { blocks: [], dropped: [], used: 0, rows: 0, bodies: [] };
  const folds = foldsOf(source.privateState);
  const sequenceOf = new Map(scenes.map((row) => [row.id, row.sequence]));
  const boundaries = new Set<number>();
  for (const fold of folds) { const at = sequenceOf.get(stableGameplayId(fold.after, "scene:narration")); if (at !== undefined) boundaries.add(at); }
  for (let index = 1; index < scenes.length; index++) if (scenes[index].session_id !== scenes[index - 1].session_id) boundaries.add(scenes[index - 1].sequence);
  const ordered = [...boundaries].sort((a, b) => a - b);
  const last = scenes.at(-1)!.sequence;
  const closed = ordered.filter((at) => at < last);
  const start = closed.length >= 2 ? closed.at(-2)! : -Infinity;
  let window = scenes.filter((row) => row.sequence > start);
  let used = window.reduce((sum, row) => sum + estimateTokens(`[${row.role}] ${row.body}`) + 2, 0);
  const dropped: string[] = [];
  while (window.length > 1 && used > verbatimTokens) { used -= estimateTokens(`[${window[0].role}] ${window[0].body}`) + 2; window = window.slice(1); }
  if (window.length < scenes.length) dropped.push("older scenes before the verbatim window (folds and recaps keep them)");
  const firstShown = window[0]?.sequence ?? Infinity;
  const session = source.snapshot.publicState.current_session_id ?? null;
  const earlier = folds.filter((fold) => (fold.session === session || fold.session === null) && (sequenceOf.get(stableGameplayId(fold.after, "scene:narration")) ?? Infinity) < firstShown);
  const foldText = earlier.length ? `Scene folds of this session (the scenes before the verbatim window, oldest first):\n${earlier.map((fold) => `- (${worldDay(fold.at)}) ${fold.text}`).join("\n")}` : "";
  // One block a row (as the merged page's history): on the page as it was, a turn appends a block and the cached prefix holds.
  const rows = window.map((row) => `[${row.role}] ${row.body}`);
  const head = `${foldText ? `${foldText}\n\n` : ""}The current scene and the one before, verbatim (oldest first; public):`;
  const blocks = rows.length ? rows.map((text, index) => (index === 0 ? `${head}\n${text}` : text)) : foldText ? [foldText] : [];
  return { blocks, dropped, used: used + estimateTokens(foldText), rows: window.length, bodies: window.map((row) => row.body.replace(/\s+/g, " ").trim()) };
}

/** What closed the scene in this turn's accepted calls (none: the scene goes on). */
export function sceneClosedBy(receipts: readonly DmLoopReceipt[], startPlace: string | null, placeNow: string | null): string | null {
  const ok = receipts.filter((row) => row.result.ok);
  if (placeNow && placeNow !== startPlace && ok.some((row) => row.call.name === "move_party")) return "the party moved to another place";
  if (ok.some((row) => row.call.name === "rest")) return "the party rested";
  if (ok.some((row) => row.call.name === "advance_time" && Number((row.call.arguments as Record<string, unknown>).minutes) > 60)) return "more than an hour passed";
  return null;
}
export const foldWritten = (receipts: readonly DmLoopReceipt[]) => receipts.some((row) => row.result.ok && row.call.name === "note_world" && (row.call.arguments as Record<string, unknown>).key === FOLD_KEY);

export const FOLD_LINE_EN = "A turn that moves the party to another place, rests, or lets more than an hour pass closes the scene: before finish_turn, write its fold — note_world kind fact, key fold, operation set, value 100–150 words: who was there, what happened, what changed, what is owed and to whom, with days and amounts.";
export const FOLD_LINE_RU = "Ход, в котором отряд переходит в другое место, отдыхает или проходит больше часа, закрывает сцену: до finish_turn запиши её свёртку — note_world kind fact, key fold, operation set, value 100–150 слов: кто был, что случилось, что изменилось, что и кому должны, с днями и суммами.";
export const foldRefusal = (why: string, ru: boolean) => ru
  ? `Ход закрыл сцену (${why === "the party moved to another place" ? "отряд перешёл в другое место" : why === "the party rested" ? "отряд отдохнул" : "прошло больше часа"}): сначала свёртка сцены — note_world kind fact, key fold, operation set, value 100–150 слов (кто был, что случилось, что изменилось, что и кому должны), — затем finish_turn снова.`
  : `This turn closed the scene (${why}): write its fold first — note_world kind fact, key fold, operation set, value 100–150 words (who was there, what happened, what changed, what is owed and to whom) — then finish_turn again.`;

/** The fold note: validated (words), numbered after the last, never overwriting one. */
export function foldNote(privateState: JsonObject, args: Record<string, unknown>, ctx: { operationId: string; worldMinutes: number; sessionId: string | null }):
  { ok: true; key: string; value: string; summary: string } | { ok: false; reason: string } {
  const text = typeof args.value === "string" ? args.value.replace(/\s+/g, " ").trim() : "";
  const words = text.split(" ").filter(Boolean).length;
  if (args.kind !== "fact" || args.operation !== "set") return { ok: false, reason: "A scene fold is note_world kind fact, operation set, key fold." };
  if (words < FOLD_WORDS.min || words > FOLD_WORDS.max) return { ok: false, reason: `A scene fold is 100–150 words; this one has ${words}.` };
  const folds = foldsOf(privateState);
  if (folds.some((fold) => fold.after === ctx.operationId)) return { ok: false, reason: "This turn's scene fold is written already; folds are never rewritten." };
  const n = (folds.at(-1)?.n ?? 0) + 1;
  return { ok: true, key: foldKey(n), value: JSON.stringify({ n, after: ctx.operationId, at: ctx.worldMinutes, session: ctx.sessionId, text } satisfies SceneFold), summary: `Scene fold ${n} written (${words} words)` };
}
