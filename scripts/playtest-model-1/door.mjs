// PLAYTEST_MODEL_1: the run's own model calls (the player, the tally) through OpenRouter's Messages door, pinned to
// Anthropic with no fallbacks — the same pin the app's door preload puts on the app's calls
// (scripts/engine/merge-play-2-door.mjs). The door's host, headers and model ids come from the app's one helper
// (src/lib/server/anthropic-endpoint.ts); its key is read by name (APP_OPENROUTER_API_KEY) in this process only and
// never printed or written. Every call is a line in this run's ledger (a file outside the repo); before every call the guard
// reads both ledgers — the app's and this one — and refuses once the stage's ceiling would be passed. A 402 stops every
// later call. A refusal (stop_reason «refusal») is returned as it came, to be quoted verbatim.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { anthropicApiKey, anthropicEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";

// the app's helper on the OpenRouter door, with this run's key under the door's own key name
const doorEnv = () => ({ ANTHROPIC_PROVIDER: "openrouter", OPENROUTER_API_KEY: process.env.APP_OPENROUTER_API_KEY ?? "" });
export const MODELS = { opus: "claude-opus-5-5", haiku: "claude-haiku-5-5" };
// List prices per million tokens, as the app's door preload prices them (cache writes at the five-minute lifetime).
const PRICE = {
  [MODELS.opus]: { input: 4, output: 20, write: 5, read: 0.2 },
  [MODELS.haiku]: { input: 0.1, output: 0.5, write: 0.125, read: 0.01 },
};
const lines = (file) => (file && existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const usdOf = (rows) => rows.reduce((sum, row) => sum + (row.usd ?? 0), 0);

export function createDoor({ ledger, appLedger, ceiling, part }) {
  const spent = () => ({ app: usdOf(lines(appLedger)), run: usdOf(lines(ledger)) });
  const stopped = () => [...lines(appLedger), ...lines(ledger)].some((row) => row.stop);
  return {
    spent,
    /** One Messages call; `reserve` is the most this call may cost (checked against what is left of the ceiling). */
    async ask({ model, system, messages, maxTokens = 1200, reserve = 0.2, label = "", extra = {} }) {
      const door = anthropicEndpoint(doorEnv()), key = anthropicApiKey(doorEnv());
      if (!key) throw new Error("APP_OPENROUTER_API_KEY is not set (by name)");
      const slug = door.modelId(model);
      const now = spent();
      if (stopped()) throw Object.assign(new Error("stopped after a 402"), { stop: true });
      if (now.app + now.run + reserve > ceiling) throw Object.assign(new Error(`ceiling: ${(now.app + now.run).toFixed(4)} spent + ${reserve} reserved > ${ceiling}`), { ceiling: true });
      const body = { model: slug, max_tokens: maxTokens, system, messages, ...extra, provider: { order: ["anthropic"], allow_fallbacks: false } };
      const started = Date.now();
      let response, text = "";
      for (let attempt = 1; ; attempt++) {
        response = await fetch(door.messagesUrl, { method: "POST", headers: door.headers(key),
          body: JSON.stringify(body), signal: AbortSignal.timeout(240_000) }).catch((error) => ({ ok: false, status: 0, text: async () => String(error?.message ?? error) }));
        text = await response.text();
        if (response.status === 429 || response.status === 0 || response.status >= 500) {
          appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), part, label, model: slug, status: response.status, usd: 0, note: `retry ${attempt}: ${text.slice(0, 160)}` }) + "\n");
          if (attempt < 4) { await new Promise((done) => setTimeout(done, 5000 * attempt)); continue; }
        }
        break;
      }
      if (response.status === 402) {
        appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), part, label, model: slug, status: 402, usd: 0, stop: true, note: text.slice(0, 300) }) + "\n");
        throw Object.assign(new Error("402 from OpenRouter: the stage stops"), { stop: true });
      }
      let value = null; try { value = JSON.parse(text); } catch { /* not JSON */ }
      if (!response.ok || !value) {
        appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), part, label, model: slug, status: response.status, usd: 0, note: text.slice(0, 300) }) + "\n");
        throw new Error(`HTTP ${response.status}: ${text.slice(0, 300)}`);
      }
      const u = value.usage ?? {}, p = PRICE[model];
      const listUsd = ((u.input_tokens ?? 0) * p.input + (u.output_tokens ?? 0) * p.output + (u.cache_creation_input_tokens ?? 0) * p.write + (u.cache_read_input_tokens ?? 0) * p.read) / 1e6;
      const usd = Number((u.cost ?? listUsd).toFixed(6));
      appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), part, label, model: slug, status: response.status, ms: Date.now() - started, provider: value.provider ?? null,
        pinned: body.provider, usage: { input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0 },
        usd, priced: u.cost !== undefined ? "openrouter" : "list", stopReason: value.stop_reason ?? null }) + "\n");
      const out = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("");
      return { text: out, stopReason: value.stop_reason ?? null, usd, usage: u };
    },
  };
}
