// LOOT_1 Part 2 item 4: the seeding call's one request to the campaign's DM model (a Claude model), through the app's
// Anthropic door (anthropic · bedrock · openrouter; the stage's paid runs go through OpenRouter pinned to Anthropic by
// the scripts' door preload). One answer, no retry; a failure is reported, never thrown — the place stays unseeded and
// the next turn there asks again. No "server-only": the proof scripts load it directly; it reads only server variables.
import { anthropicEndpoint } from "../server/anthropic-endpoint.ts";
import { dmModels, type DmModelSpec } from "../model-runtime/dm-models.ts";
import { LOOT_SEED_SYSTEM, lootSeedUser, type SeedRequest } from "./seed.ts";

const specOf = (model: string): DmModelSpec | undefined => (dmModels as Readonly<Record<string, DmModelSpec>>)[`anthropic/${model}`];
type Fetcher = typeof fetch;
/** The answer and the model's adaptive thinking (Opus 5.5 always thinks; effort is the only control). */
export const LOOT_SEED_MAX_TOKENS = 12000;
export const LOOT_SEED_DEFAULT_MODEL = "claude-opus-5-5";
export type LootSeedReply = { text: string; model: string; costUsd: number; inputTokens: number; outputTokens: number; error: string | null };

/** The campaign's DM model if it is a Claude model the door serves, else Opus 5.5 (the DM of every table since 10-22). */
export function seedModelFor(dmModelId: string | null | undefined): string {
  return dmModelId && /^claude-/.test(dmModelId) && specOf(dmModelId) ? dmModelId : LOOT_SEED_DEFAULT_MODEL;
}

export async function requestLootSeed(apiKey: string, model: string, request: SeedRequest,
  options: { fetcher?: Fetcher; timeoutMs?: number } = {}): Promise<LootSeedReply> {
  const empty = { text: "", model, costUsd: 0, inputTokens: 0, outputTokens: 0 };
  if (!apiKey) return { ...empty, error: "not_configured" };
  try {
    const door = anthropicEndpoint();
    const response = await (options.fetcher ?? fetch)(door.messagesUrl, {
      method: "POST",
      headers: door.headers(apiKey),
      body: JSON.stringify({ model: door.modelId(model), max_tokens: LOOT_SEED_MAX_TOKENS, output_config: { effort: "medium" },
        system: LOOT_SEED_SYSTEM, messages: [{ role: "user", content: lootSeedUser(request) }] }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 120_000),
    });
    const value = await response.json().catch(() => null) as { content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number; cost?: number }; error?: { type?: string; message?: string } } | null;
    if (!response.ok || !value) throw new Error(`HTTP ${response.status}${value?.error?.type ? `: ${value.error.type}` : ""}${value?.error?.message ? ` (${value.error.message.slice(0, 120)})` : ""}`);
    const text = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text ?? "").join("\n");
    const inputTokens = value.usage?.input_tokens ?? 0, outputTokens = value.usage?.output_tokens ?? 0;
    const price = specOf(model)?.price ?? { input: 4, output: 20 };
    const costUsd = typeof value.usage?.cost === "number" ? value.usage.cost : (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
    return { text, model, costUsd, inputTokens, outputTokens, error: null };
  } catch (error) {
    return { ...empty, error: String((error as Error)?.message ?? error).slice(0, 260) };
  }
}
