import "server-only";
import { anthropicApiKey, anthropicEndpoint } from "./anthropic-endpoint";
import { QUOTABLE_MODEL, QUOTABLE_PRICE_PER_MILLION } from "../gameplay/dm-loop/quotable";
import { fakeDmModelEnabled } from "./dm/model/fake";

// WIZARD_POLISH_1: one small Haiku 5.5 call with a JSON answer (the opening's hour when no word names it; the journal's
// first page at the opening). The same door, model and price as the quotable-line and roll checks; no thinking, low
// effort (the roll check's finding: a thinking budget eats a short answer). One request, no retry; never throws.
export type HaikuUsage = { inputTokens: number; outputTokens: number };
export type HaikuAnswer = { text: string; usage: HaikuUsage | null; costUsdMicros: number; error: string | null; elapsedMs: number };
type Fetcher = typeof fetch;

export const haikuCostUsdMicros = (usage: HaikuUsage) =>
  Math.round(usage.inputTokens * QUOTABLE_PRICE_PER_MILLION.input + usage.outputTokens * QUOTABLE_PRICE_PER_MILLION.output);

export async function haikuJson(request: { system: string; user: string; maxTokens?: number },
  options: { apiKey?: string; fetcher?: Fetcher; timeoutMs?: number } = {}): Promise<HaikuAnswer> {
  const started = Date.now();
  // The sandbox's stand-in DM has no key and makes no call.
  if (fakeDmModelEnabled()) return { text: "", usage: null, costUsdMicros: 0, error: "stand_in", elapsedMs: 0 };
  const apiKey = options.apiKey ?? anthropicApiKey();
  if (!apiKey) return { text: "", usage: null, costUsdMicros: 0, error: "not_configured", elapsedMs: 0 };
  try {
    const door = anthropicEndpoint();
    const response = await (options.fetcher ?? fetch)(door.messagesUrl, {
      method: "POST",
      headers: door.headers(apiKey),
      body: JSON.stringify({ model: door.modelId(QUOTABLE_MODEL), max_tokens: request.maxTokens ?? 900, thinking: { type: "disabled" },
        output_config: { effort: "low" }, system: request.system, messages: [{ role: "user", content: request.user }] }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });
    const value = await response.json().catch(() => null) as { content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number }; error?: { type?: string } } | null;
    if (!response.ok || !value) throw new Error(`HTTP ${response.status}${value?.error?.type ? `: ${value.error.type}` : ""}`);
    const text = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text ?? "").join("\n");
    const usage = { inputTokens: value.usage?.input_tokens ?? 0, outputTokens: value.usage?.output_tokens ?? 0 };
    return { text, usage, costUsdMicros: haikuCostUsdMicros(usage), error: null, elapsedMs: Date.now() - started };
  } catch (error) {
    return { text: "", usage: null, costUsdMicros: 0, error: String((error as Error)?.message ?? error).slice(0, 120), elapsedMs: Date.now() - started };
  }
}

/** The first JSON object of a model's answer; null when there is none. */
export function firstJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(text.slice(start, end + 1));
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}
