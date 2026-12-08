// MERGE_PLAY_2 (from TWO_HANDS_1's door, with the OpenAI image door added for the eye-level painter): loaded into the one
// server process of the sandbox app (node --import), and only there. It changes no app
// code and no request but one field: every Anthropic request through OpenRouter (the app's own door, ANTHROPIC_PROVIDER=
// openrouter) is pinned to Anthropic — `provider: { order: ["anthropic"], allow_fallbacks: false }`. And it keeps the
// stage's money rules for every paid call this process makes:
//   • the ledger: one JSON line per call (OpenRouter messages — the usage of the reply, streamed or not, priced by the
//     model's list price unless OpenRouter names a cost; fal queue submissions — the endpoint's list price), appended to
//     TWO_HANDS_LEDGER (a file outside the repo; the report's ledger is made from it);
//   • the guard: once the ledger reaches TWO_HANDS_GUARD_USD (10), no new paid call leaves — the request is answered here
//     with a 402 and a line in the ledger says so; any 402 from a provider stops every later paid call the same way;
//   • nothing else: no key is read or written here; the keys are the process's own environment.
// MERGE_ROUND_1 (eval runs only): MERGE_PLAY_2_CACHE_5M=1 sends every cache breakpoint with the default five-minute
// lifetime instead of the app's hour (`ttl` dropped) — the same prompt, the same cache hits within a run, half the write
// price; the ledger row says so (`cache5m`).
import { appendFileSync, existsSync, readFileSync } from "node:fs";
// The app's own door helper names the hosts (the only file that may): which door a URL goes through.
import { anthropicDoorOf } from "../../src/lib/server/anthropic-endpoint.ts";

const LEDGER = process.env.MERGE_PLAY_2_LEDGER;
const GUARD = Number(process.env.MERGE_PLAY_2_GUARD_USD ?? 8);
const CACHE_5M = process.env.MERGE_PLAY_2_CACHE_5M === "1";
/** Drops `ttl` from every cache_control in the body (system blocks, tools, message parts). */
const fiveMinutes = (value) => {
  if (Array.isArray(value)) { value.forEach(fiveMinutes); return value; }
  if (value && typeof value === "object") {
    if (value.cache_control && typeof value.cache_control === "object") delete value.cache_control.ttl;
    for (const key of Object.keys(value)) if (key !== "cache_control") fiveMinutes(value[key]);
  }
  return value;
};
if (!LEDGER) throw new Error("MERGE_PLAY_2_LEDGER is not set");
const original = globalThis.fetch;
const lines = () => (existsSync(LEDGER) ? readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
let spent = lines().reduce((sum, row) => sum + (row.usd ?? 0), 0);
let stopped = lines().some((row) => row.stop);
const write = (row) => { spent += row.usd ?? 0; appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), ...row, total: Number(spent.toFixed(6)) }) + "\n"); };

// List prices per million tokens (docs/MODELS.md; Sonnet and Haiku as the app prices them, vision.ts) and per image.
const TOKENS = {
  "claude-opus-5.5": { input: 4, output: 20, write5m: 5, write1h: 8, read: 0.2 },
  "claude-sonnet-5.5": { input: 2, output: 10, write5m: 2.5, write1h: 4, read: 0.2 },
  "claude-haiku-5.5": { input: 0.1, output: 0.5, write5m: 0.125, write1h: 0.2, read: 0.01 },
};
const priceOf = (model) => TOKENS[Object.keys(TOKENS).find((key) => String(model).replace(/^anthropic\//, "").replace(/-(\d)-(\d)/, "-$1.$2").startsWith(key)) ?? "claude-opus-5.5"];
const tokenUsd = (model, usage) => {
  const p = priceOf(model);
  const w1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const w5m = (usage.cache_creation_input_tokens ?? 0) - w1h;
  return ((usage.input_tokens ?? 0) * p.input + (usage.output_tokens ?? 0) * p.output + w5m * p.write5m + w1h * p.write1h + (usage.cache_read_input_tokens ?? 0) * p.read) / 1e6;
};
const FAL = { "fal-ai/nano-banana-pro/edit": 0.15, "fal-ai/nano-banana-pro": 0.15, "fal-ai/flux-2-pro": 0.03, "fal-ai/flux-2-pro/edit": 0.03, "fal-ai/flux-2/klein/9b": 0.011, "fal-ai/flux-2/klein/9b/edit": 0.011 };

const refuse = (why) => new Response(JSON.stringify({ type: "error", error: { type: "billing_error", message: `merge-play-2 guard: ${why}` }, detail: `merge-play-2 guard: ${why}` }), { status: 402, headers: { "content-type": "application/json" } });

globalThis.fetch = async function guarded(input, init = {}) {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
  const door = anthropicDoorOf(url.href)?.provider ?? null;
  const openrouter = door === "openrouter" && url.pathname.endsWith("/messages") && method === "POST";
  const falSubmit = url.hostname === "queue.fal.run" && method === "POST";
  // the app's OpenAI image door (gpt-image-2.5-sunburst for the scenes at eye level; amendment 1)
  const openaiImage = url.hostname === "api.openai.com" && url.pathname.startsWith("/v1/images/") && method === "POST";
  if (!openrouter && !falSubmit && !openaiImage) {
    if (door === "anthropic" || door === "bedrock" || url.hostname === "api.openai.com") {
      write({ door: url.hostname, refused: true, usd: 0, note: "not this stage's door" });
      return refuse("only OpenRouter (pinned), fal and the OpenAI image door are this stage's doors");
    }
    return original(input, init);
  }
  // Next runs more than one worker: the ledger file, not this process's own count, is the truth before every paid call.
  const all = lines();
  spent = all.reduce((sum, row) => sum + (row.usd ?? 0), 0);
  stopped = stopped || all.some((row) => row.stop);
  if (stopped || spent >= GUARD) {
    write({ door: url.hostname, endpoint: url.pathname, refused: true, usd: 0, note: stopped ? "stopped after a 402" : `guard: ${spent.toFixed(4)} ≥ ${GUARD}` });
    return refuse(stopped ? "stopped after a 402" : "the guard is reached");
  }
  const started = Date.now();
  if (openaiImage) {
    // one request per picture, no retry (openai-image.ts); priced from the reply's own usage × the app's OPENAI_IMAGE_PRICE
    const response = await original(input, init);
    const text = await response.text();
    let value = null; try { value = JSON.parse(text); } catch { /* not JSON */ }
    const u = value?.usage ?? {};
    const imageIn = u.input_tokens_details?.image_tokens ?? 0;
    const textIn = u.input_tokens_details?.text_tokens ?? Math.max(0, (u.input_tokens ?? 0) - imageIn);
    const usd = (textIn * 5 + imageIn * 8 + (u.output_tokens ?? 0) * 30) / 1e6;
    if (response.status === 402) { stopped = true; write({ door: "openai", endpoint: url.pathname, usd: 0, stop: true, status: 402, note: "402 from OpenAI" }); }
    else write({ door: "openai", endpoint: url.pathname, status: response.status, ms: Date.now() - started, usage: u, usd: Number(usd.toFixed(6)), priced: "the reply's usage × OPENAI_IMAGE_PRICE (5 / 8 / 30 per million)" });
    return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  if (openrouter) {
    const body = JSON.parse(typeof init.body === "string" ? init.body : new TextDecoder().decode(init.body));
    body.provider = { order: ["anthropic"], allow_fallbacks: false };
    if (CACHE_5M) { fiveMinutes(body.system); fiveMinutes(body.tools); fiveMinutes(body.messages); }
    const response = await original(input, { ...init, body: JSON.stringify(body) });
    const base = { door: "openrouter", endpoint: url.pathname, model: body.model, stream: !!body.stream, effort: body.output_config?.effort ?? null, pinned: body.provider, status: response.status, ...(CACHE_5M ? { cache5m: true } : {}) };
    if (response.status === 402) { stopped = true; write({ ...base, usd: 0, stop: true, note: "402 from OpenRouter" }); return response; }
    if (!response.ok || !response.body) { write({ ...base, usd: 0, ms: Date.now() - started, note: "no reply body" }); return response; }
    if (!body.stream) {
      const text = await response.text();
      let value = null; try { value = JSON.parse(text); } catch { /* not JSON */ }
      const usage = value?.usage ?? {};
      write({ ...base, ms: Date.now() - started, usage, provider: value?.provider ?? null, usd: Number((usage.cost ?? tokenUsd(body.model, usage)).toFixed(6)), priced: usage.cost !== undefined ? "openrouter" : "list" });
      return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });
    }
    // A stream: one copy to the app, one read here for the usage (message_start, message_delta).
    const [mine, theirs] = response.body.tee();
    void (async () => {
      const usage = {}; let provider = null, buffer = "";
      const reader = mine.getReader(), decoder = new TextDecoder();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let at;
          while ((at = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, at).trim(); buffer = buffer.slice(at + 1);
            if (!line.startsWith("data:")) continue;
            let event; try { event = JSON.parse(line.slice(5)); } catch { continue; }
            if (event.type === "message_start") { Object.assign(usage, event.message?.usage ?? {}); provider = event.message?.provider ?? provider; }
            if (event.type === "message_delta" && event.usage) Object.assign(usage, event.usage);
            if (event.provider) provider = event.provider;
          }
        }
      } catch { /* the app's copy decides */ }
      write({ ...base, ms: Date.now() - started, usage, provider, usd: Number((usage.cost ?? tokenUsd(body.model, usage)).toFixed(6)), priced: usage.cost !== undefined ? "openrouter" : "list" });
    })();
    return new Response(theirs, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  // fal: the queue submission is the paid call; the status polls and the result are free.
  const endpoint = url.pathname.replace(/^\//, "");
  const response = await original(input, init);
  if (response.status === 402) { stopped = true; write({ door: "fal", endpoint, usd: 0, stop: true, status: 402, note: "402 from fal" }); return response; }
  const price = FAL[endpoint];
  write({ door: "fal", endpoint, status: response.status, ms: Date.now() - started, usd: response.ok ? price ?? 0.2 : 0, priced: price !== undefined ? "list" : "unknown endpoint: counted at $0.20", note: response.ok ? "submitted" : "refused at submit (no charge)" });
  return response;
};
