// TOWN_SEED_1 Part 1: the town seed's one request to the cheap model (Haiku 5.5, as the roll and quotable checks),
// through the app's Anthropic door. No thinking, one answer, no retry; a failure is reported, never thrown — the turn
// or the opening stands without a seed, and the next turn in that place asks again.
import { anthropicEndpoint } from "../../server/anthropic-endpoint.ts";
import { QUOTABLE_MODEL, QUOTABLE_PRICE_PER_MILLION } from "./quotable.ts";
import { parseTownSeed, TOWN_SEED_SYSTEM, townSeedUser, type TownSeedAnswer, type TownSeedRequest } from "./town-seed.ts";

type Fetcher = typeof fetch;
export const TOWN_SEED_MAX_TOKENS = 1600;

export async function requestTownSeed(apiKey: string, request: TownSeedRequest,
  options: { fetcher?: Fetcher; timeoutMs?: number } = {}): Promise<TownSeedAnswer> {
  if (!apiKey) return { seed: null, costUsdMicros: 0, inputTokens: 0, outputTokens: 0, error: "not_configured" };
  try {
    const door = anthropicEndpoint();
    const response = await (options.fetcher ?? fetch)(door.messagesUrl, {
      method: "POST",
      headers: door.headers(apiKey),
      body: JSON.stringify({ model: door.modelId(QUOTABLE_MODEL), max_tokens: TOWN_SEED_MAX_TOKENS, thinking: { type: "disabled" },
        output_config: { effort: "low" }, system: TOWN_SEED_SYSTEM, messages: [{ role: "user", content: townSeedUser(request) }] }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });
    const value = await response.json().catch(() => null) as { content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number }; error?: { type?: string } } | null;
    if (!response.ok || !value) throw new Error(`HTTP ${response.status}${value?.error?.type ? `: ${value.error.type}` : ""}`);
    const text = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text ?? "").join("\n");
    const inputTokens = value.usage?.input_tokens ?? 0, outputTokens = value.usage?.output_tokens ?? 0;
    const costUsdMicros = Math.round(inputTokens * QUOTABLE_PRICE_PER_MILLION.input + outputTokens * QUOTABLE_PRICE_PER_MILLION.output);
    const parsed = parseTownSeed(text, request.known);
    return { seed: parsed.seed, costUsdMicros, inputTokens, outputTokens, error: parsed.readable ? null : "unreadable" };
  } catch (error) {
    return { seed: null, costUsdMicros: 0, inputTokens: 0, outputTokens: 0, error: String((error as Error)?.message ?? error).slice(0, 120) };
  }
}
