// WORLD_1 Part 2: one build of the world sheet — ask, read, assemble, and ask again with what does not hold (twice at
// most; the last round leaves off a river of the model's own that still cannot flow and says so on the sheet).
// Pure: the model is a function handed in, so the same code runs on the campaign's DM model and on a scripted one.

import { assembleSheet, type AssembleOptions, type WorldIssue } from "./assemble.ts";
import { readDraftReply, worldBuildRequest, worldRepairRequest, type WorldBuildSource } from "./prompt.ts";
import type { WorldDraft, WorldSheet } from "./sheet.ts";

export type WorldTextModel = (request: { system: string; user: string; maxOutputTokens: number }) => Promise<{
  text: string; usage: { inputTokens: number; outputTokens: number } | null; costUsdMicros: number; model: string | null; refusal: string | null;
  /** The reply stopped at the output limit (the JSON is unfinished). */
  cut?: boolean;
}>;

/** The first paid build (Opus 5.5, medium effort) was cut at 16 000: the model's thinking shares the limit with the
 * answer, and the two took 14–16 thousand tokens. The limit is a ceiling, not what a build costs. */
export const WORLD_BUILD_OUTPUT_TOKENS = 40_000;
export const WORLD_BUILD_ROUNDS = 3;

export type WorldBuildRound = { round: number; ms: number; chars: number; inputTokens: number; outputTokens: number; costUsdMicros: number; issues: string[]; error: string | null };
export type WorldBuildResult = {
  sheet: WorldSheet | null; issues: WorldIssue[]; rounds: WorldBuildRound[];
  costUsdMicros: number; elapsedMs: number; model: string | null; error: string | null;
};

/** Builds the sheet from the campaign's words. Never throws: a failed call or a draft that never holds is a result. */
export async function buildWorldSheet(model: WorldTextModel, source: WorldBuildSource, options: Omit<AssembleOptions, "fixed" | "lenient">,
  limits: { rounds?: number; maxOutputTokens?: number; budgetUsdMicros?: number } = {}): Promise<WorldBuildResult> {
  const started = Date.now(), rounds: WorldBuildRound[] = [];
  const maxRounds = Math.max(1, limits.rounds ?? WORLD_BUILD_ROUNDS);
  let draft: WorldDraft | null = null, issues: WorldIssue[] = [], cost = 0, modelId: string | null = null, error: string | null = null;
  for (let round = 1; round <= maxRounds; round++) {
    if (limits.budgetUsdMicros !== undefined && cost >= limits.budgetUsdMicros) { error = "budget"; break; }
    const request = round === 1 ? worldBuildRequest(source) : worldRepairRequest(source, draft, issues);
    const at = Date.now();
    let reply: Awaited<ReturnType<WorldTextModel>>;
    try { reply = await model({ ...request, maxOutputTokens: limits.maxOutputTokens ?? WORLD_BUILD_OUTPUT_TOKENS }); }
    catch (failure) {
      error = String((failure as Error)?.message ?? failure).slice(0, 160);
      rounds.push({ round, ms: Date.now() - at, chars: 0, inputTokens: 0, outputTokens: 0, costUsdMicros: 0, issues: [], error });
      break;
    }
    cost += reply.costUsdMicros; modelId = reply.model ?? modelId;
    const row: WorldBuildRound = { round, ms: Date.now() - at, chars: reply.text.length, inputTokens: reply.usage?.inputTokens ?? 0, outputTokens: reply.usage?.outputTokens ?? 0, costUsdMicros: reply.costUsdMicros, issues: [], error: null };
    rounds.push(row);
    if (reply.refusal) { error = row.error = reply.refusal; break; }
    const read = readDraftReply(reply.text);
    if (!read) {
      issues = [reply.cut ? { code: "reply.cut", message: "The reply was cut off before the JSON ended. Answer with the JSON object at once and keep every sentence short." }
        : { code: "reply.json", message: "The reply was not one JSON object in the shape asked for." }];
      row.issues = issues.map((issue) => issue.code); error = row.error = reply.cut ? "cut" : "unparsable";
      continue;
    }
    error = null; draft = read.draft;
    const built = assembleSheet(read.draft, { ...options, fixed: source.fixed, lenient: round === maxRounds });
    if (built.sheet) {
      if (read.mended) built.sheet.settled.push(`${read.mended} rows of the map were a character or two off and were squared.`);
      return { sheet: built.sheet, issues: [], rounds, costUsdMicros: cost, elapsedMs: Date.now() - started, model: modelId, error: null };
    }
    issues = built.issues; row.issues = issues.map((issue) => issue.code);
  }
  return { sheet: null, issues, rounds, costUsdMicros: cost, elapsedMs: Date.now() - started, model: modelId, error: error ?? "inconsistent" };
}
