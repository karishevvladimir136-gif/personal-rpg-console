// In billionths of USD. Reserve maximum output plus one token per input
// byte with extra framing. Never spend an unverified charge twice.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { openRouterChatEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";
export const route = "openai/gpt-6.3-astra";
const scale = 1_000_000_000;
export const endpoint = openRouterChatEndpoint({}).url;

export function checkPrice(item) {
  const p = item?.pricing;
  if (item?.id !== route || !item.supported_parameters?.includes("tools") || !p ||
      !(Number(p.prompt) > 0 && +p.prompt <= 0.000008 && +p.completion > 0 && +p.completion <= 0.00004) ||
      !(Number(p.input_cache_write ?? p.prompt) <= 0.000012 && Number(p.input_cache_read ?? p.prompt) <= 0.000008) ||
      Number(p.request ?? 0) !== 0 || Number(p.internal_reasoning ?? 0) !== 0 ||
      (p.overrides ?? []).some(row => !(Number(row.min_prompt_tokens) >= 272000))) throw Error("unverified tariff");
}

export function bound(body) {
  const p = JSON.parse(body);
  const input = Buffer.byteLength(body) + 4096 + 32 * ((p.messages?.length ?? 0) + (p.tools?.length ?? 0));
  if (p.model !== route || p.provider?.allow_fallbacks !== false || !p.stream ||
      p.provider?.order?.join() !== "openai" || p.reasoning?.effort !== "low" ||
      !Number.isSafeInteger(p.max_tokens) || p.max_tokens <= 0 || p.max_tokens > 3000 ||
      input >= 260000 || p.plugins || p.web_search_options) throw Error("unexpected request");
  return (input * 12 + p.max_tokens * 40) * 1000;
}

export function meter(path, limitUSD, step, onEvent = () => {}) {
  const limit = Math.floor(Number(limitUSD) * scale);
  if (!Number.isSafeInteger(limit) || limit <= 0 || limit > 60 * scale) throw Error("invalid limit");
  const records = [];
  let pending = 0;
  function apply(row) {
    if (row.kind === "dispatch" && row.id === records.length + 1 && !pending &&
        Number.isSafeInteger(row.reserve) && row.reserve > 0) {
      records.push(row);
      pending = row.id;
    } else if (row.kind === "usage" && pending && pending === row.id &&
        Number.isSafeInteger(row.charge) && row.charge >= 0) {
      Object.assign(records.at(-1), row);
      pending = 0;
    } else throw Error("inconsistent meter");
  }
  if (existsSync(path)) for (const line of readFileSync(path, "utf8").split("\n").filter(Boolean)) apply(JSON.parse(line));
  const write = row => {
    appendFileSync(path, JSON.stringify(row) + "\n", { mode: 0o600, flush: true });
    apply(row);
    onEvent({ ...row });
  };
  const totals = () => {
    let paid = 0, held = 0;
    for (const r of records) if (r.charge == null) held += r.reserve; else paid += r.charge;
    return { calls: records.length, paid: paid / scale, held: held / scale, remaining: (limit - paid - held) / scale };
  };
  let stop = null;
  function reserve(body) {
    const cap = bound(body);
    if (pending || stop || totals().remaining < cap / scale || records.length >= 500) {
      stop ??= pending ? "unverified" : "budget";
      throw Error(stop);
    }
    write({ kind: "dispatch", id: records.length + 1, turn: step(), reserve: cap });
  }
  function accept(u) {
    const price = u?.providerCostUsd;
    if (!pending || !Number.isFinite(price) || price < 0) throw Error("missing or duplicated price");
    const charge = Math.round(price * scale);
    const max = records.at(-1).reserve;
    write({ kind: "usage", id: pending, charge, input: u.inputTokens, read: u.cacheReadTokens, write: u.cacheWriteTokens, output: u.outputTokens });
    if (charge > max) { stop = "tariff"; throw Error(stop); }
  }
  return { reserve, accept, totals, records, reason: () => stop ?? (pending ? "unverified" : null) };
}

// The application adapter validates chunks before any tool can change the world.
export function meteredModel(make, key, ledger, transport = fetch) {
  if (!key?.trim()) throw Error("missing router credential");
  const gateway = make({ apiKey: key, maxRetries: 0, timeoutMs: 145000, fetcher(url, init) {
    if (url !== endpoint || init.method !== "POST" || init.body.includes(key)) throw Error("route mismatch");
    const payload = JSON.parse(init.body);
    payload.provider.max_price = { prompt: 8, completion: 40, request: 0 };
    const body = JSON.stringify(payload);
    ledger.reserve(body);
    return transport(url, { ...init, body, redirect: "error" });
  } });
  return { ...gateway, async *stream(request) {
    let seen = false;
    try {
      for await (const event of gateway.stream(request)) {
        if (event.type === "usage") { ledger.accept(event.usage); seen = true; }
        yield event;
      }
    } catch (e) {
      if (!seen && e?.detail?.billedUsage) ledger.accept(e.detail.billedUsage);
      throw e;
    }
  } };
}
