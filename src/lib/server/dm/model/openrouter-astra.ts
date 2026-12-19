import "server-only";
import { OPENROUTER_ASTRA_MAX_OUTPUT, OPENROUTER_ASTRA_MODEL } from "../../../model-runtime/dm-models.ts";
import {
  DmModelError, type DmMessage, type DmModel, type DmModelEvent, type DmModelOptions,
  type DmModelRequest, type DmToolCall, type DmUsage,
} from "./contracts.ts";
import { openRouterChatEndpoint } from "../../anthropic-endpoint.ts";
import { promptLayers, routerSession } from "./prompt-layers.ts";
import { errorKindForStatus, retryAfterMs, sseEvents, transportFailure, withRetries } from "./transport.ts";

const ROUTE = `openai/${OPENROUTER_ASTRA_MODEL}`;

function chatMessage(message: DmMessage): Record<string, unknown>[] {
  if (message.role === "user") return [{ role: "user", content: message.text }];
  if (message.role === "tool_results") return message.results.map(result => ({
    role: "tool", tool_call_id: result.callId, content: result.isError ? `ERROR: ${result.output}` : result.output,
  }));
  // Rebuild from the checkpoint. Do not replay hidden reasoning, other models'
  // native items or text the server discarded after an interactive roll.
  return [{ role: "assistant", content: message.text || null,
    ...(message.toolCalls.length ? { tool_calls: message.toolCalls.map(call => ({
      id: call.id, type: "function", function: { name: call.name, arguments: call.arguments },
    })) } : {}) }];
}

/** The evaluated model uses normal JSON Schema with omittable optional fields.
 * The server still validates each call against the full neutral schema. */
export function openRouterAstraRequestBody(request: DmModelRequest) {
  if (request.effort !== "low" || (request.turnEffort && request.turnEffort !== "low") ||
      !Number.isSafeInteger(request.maxOutputTokens) || request.maxOutputTokens <= 0)
    throw new DmModelError("not_configured", "OpenRouter Astra requires low effort and a positive output allowance");
  const session = request.cacheKey && routerSession(ROUTE, request.cacheKey);
  const { stable, volatile } = promptLayers(request.system);
  const tools = request.toolset?.anthropic.map(tool => ({ type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.input_schema, strict: false } }));
  return {
    model: ROUTE, provider: { order: ["openai"], allow_fallbacks: false, require_parameters: true },
    stream: true, stream_options: { include_usage: true }, reasoning: { effort: "low", exclude: true },
    max_tokens: Math.min(request.maxOutputTokens, OPENROUTER_ASTRA_MAX_OUTPUT),
    ...(session ? { session_id: session, prompt_cache_key: session } : {}),
    ...(tools?.length ? { tools, tool_choice: "auto" } : {}),
    messages: [
      ...stable.map(content => ({ role: "system", content })),
      ...(volatile ? [{ role: "system", content: volatile }] : []),
      ...request.messages.flatMap(chatMessage),
    ],
  };
}

type TokenCounts = {
  prompt_tokens: number; completion_tokens: number; cost: number;
  prompt_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number };
  completion_tokens_details?: { reasoning_tokens?: number };
};
type ToolPart = { index: number; id?: string; type?: string; function?: { name?: string; arguments?: string } };
type Chunk = {
  model?: string; provider?: string; usage?: TokenCounts; error?: unknown;
  choices?: Array<{ index: number; error?: unknown; finish_reason?: string;
    delta?: { content?: string; refusal?: string; tool_calls?: ToolPart[] } }>;
};

function reject(reason: string): never {
  // Only static reasons reach diagnostics. Never echo the response or error body.
  throw new DmModelError("fatal", `OpenRouter Astra: ${reason}`);
}

function normalizedUsage(counts: TokenCounts, cap: number): DmUsage {
  const { prompt_tokens: inputTokens, completion_tokens: outputTokens, cost: providerCostUsd } = counts;
  const cacheReadTokens = counts.prompt_tokens_details?.cached_tokens ?? 0;
  const cacheWriteTokens = counts.prompt_tokens_details?.cache_write_tokens ?? 0;
  const reasoningTokens = counts.completion_tokens_details?.reasoning_tokens ?? null;
  if (![inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens ?? 0]
    .every(n => Number.isSafeInteger(n) && n >= 0) || inputTokens < 1 || outputTokens > cap ||
    cacheReadTokens + cacheWriteTokens > inputTokens || (reasoningTokens ?? 0) > outputTokens ||
    !Number.isFinite(providerCostUsd) || providerCostUsd < 0) reject("missing or invalid usage or charge");
  return { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens, providerCostUsd };
}

function appendTool(calls: Map<number, DmToolCall>, part: ToolPart) {
  if (!Number.isSafeInteger(part.index) || part.index < 0 || (part.type && part.type !== "function"))
    reject("invalid tool index or type");
  const call = calls.get(part.index) ?? { id: "", name: "", arguments: "" };
  if (part.id != null) {
    if (typeof part.id !== "string" || (call.id && call.id !== part.id)) reject("inconsistent tool ID");
    call.id = part.id;
  }
  const fn = part.function;
  if (fn?.name != null) {
    if (typeof fn.name !== "string") reject("invalid tool name");
    call.name += fn.name;
  }
  if (fn?.arguments != null) {
    if (typeof fn.arguments !== "string") reject("invalid tool arguments");
    call.arguments += fn.arguments;
  }
  calls.set(part.index, call);
}

async function* parseStream(body: ReadableStream<Uint8Array>, cap: number, meter: { usage?: DmUsage }): AsyncGenerator<DmModelEvent> {
  let modelSeen = false, providerSeen = false, done = false, refused = false;
  let finish: string | undefined;
  const calls = new Map<number, DmToolCall>();
  let afterTools = "";
  for await (const { data } of sseEvents(body)) {
    if (data.trim() === "[DONE]") { done = true; break; }
    let chunk: Chunk;
    try { chunk = JSON.parse(data); } catch { reject("invalid stream event"); }
    if (!chunk) reject("upstream stream error");
    if (chunk.model != null) {
      if (chunk.model !== ROUTE) reject("wrong served model");
      modelSeen = true;
    }
    if (chunk.provider != null) {
      if (typeof chunk.provider !== "string" || chunk.provider.toLowerCase() !== "openai") reject("wrong upstream provider");
      providerSeen = true;
    }
    if (chunk.usage) {
      if (!modelSeen || !providerSeen || meter.usage) reject("unverified or duplicate usage record");
      meter.usage = normalizedUsage(chunk.usage, cap);
    }
    if (chunk.error || (chunk.choices && !Array.isArray(chunk.choices))) reject("upstream stream error");
    for (const choice of chunk.choices ?? []) {
      if (!modelSeen || !providerSeen || !choice || choice.index !== 0 || choice.error)
        reject("unverified or unexpected choice");
      const delta = choice.delta;
      if (finish) {
        // The final metering packet can repeat the previous finish marker
        // with an empty assistant delta. It must carry no new generation.
        if (chunk.usage && chunk.choices?.length === 1 && choice.finish_reason === finish &&
            (!delta || Object.entries(delta).every(([k, v]) =>
              (k === "role" && (v == null || v === "assistant")) ||
              (k === "content" && (v == null || v === ""))))) continue;
        reject("unexpected choice after finish");
      }
      if (delta?.refusal) refused = true;
      if (delta?.content != null) {
        if (typeof delta.content !== "string") reject("invalid text delta");
        // Hold anything following the first call until the engine has seen
        // ask_check. Otherwise it could stream an outcome before the roll.
        if (calls.size) afterTools += delta.content;
        else if (delta.content && !refused) yield { type: "text_delta", text: delta.content };
      }
      for (const part of delta?.tool_calls ?? []) appendTool(calls, part);
      if (choice.finish_reason != null) finish = choice.finish_reason;
    }
  }
  if (!done) throw new DmModelError("retryable_transport", "OpenRouter Astra: stream ended before [DONE]");
  const { usage } = meter;
  if (!usage || !finish || !["stop", "length", "tool_calls", "content_filter"].includes(finish))
    reject("incomplete response, charge or finish marker");
  const reason = refused || finish === "content_filter" ? "refusal"
    : finish === "length" ? "max_tokens" : finish === "tool_calls" ? "tool_use" : "end";
  // A partial or unmetered command must never reach the engine. A truncation
  // keeps the visible text and lets the existing cut-recovery path continue.
  if (reason === "tool_use") {
    const ordered = Array.from({ length: calls.size }, (_, index) => calls.get(index));
    if (!ordered.length || ordered.some(call => !call?.id || !call.name || !call.arguments) ||
        new Set(ordered.map(call => call?.id)).size !== ordered.length) reject("incomplete or duplicate tool call");
    for (const call of ordered) yield { type: "tool_call", ...call! };
    if (afterTools && !refused) yield { type: "text_delta", text: afterTools };
  } else if (reason === "end" && calls.size) reject("unexpected tool call on text completion");
  yield { type: "usage", usage };
  yield { type: "stop", reason, providerReason: finish,
    native: { providerId: "openai", modelId: OPENROUTER_ASTRA_MODEL, items: [] } };
}

export function createOpenRouterAstraDmModel(options: DmModelOptions = {}): DmModel {
  async function* attempt(request: DmModelRequest, signal: AbortSignal): AsyncGenerator<DmModelEvent> {
    const endpoint = openRouterChatEndpoint();
    const key = (options.apiKey ?? endpoint.apiKey).trim();
    if (!key) throw new DmModelError("not_configured", `${endpoint.keyName} is not set on the server`);
    const payload = openRouterAstraRequestBody(request);
    const response = await (options.fetcher ?? fetch)(endpoint.url, {
      method: "POST", redirect: "error", signal,
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new DmModelError(response.status === 402 ? "not_configured" : errorKindForStatus(response.status),
      `OpenRouter Astra request failed with HTTP ${response.status}`,
      { httpStatus: response.status, retryAfterMs: retryAfterMs(response.headers) });
    if (!response.body) reject("response has no body");
    // A disconnect or malformed command can follow a valid charge. Preserve
    // that charge on the error without releasing any pending tool calls.
    const meter: { usage?: DmUsage } = {};
    try {
      yield* parseStream(response.body, payload.max_tokens, meter);
    } catch (error) {
      if (!meter.usage) throw error;
      const failure = transportFailure(error, request.signal);
      throw new DmModelError(failure.kind, failure.message, { ...failure.detail, billedUsage: meter.usage });
    }
  }
  // A timeout or gateway error might already have incurred a charge.
  return { providerId: "openai", modelId: OPENROUTER_ASTRA_MODEL,
    stream: request => withRetries(signal => attempt(request, signal), { ...options, maxRetries: 0 }, request.signal) };
}
