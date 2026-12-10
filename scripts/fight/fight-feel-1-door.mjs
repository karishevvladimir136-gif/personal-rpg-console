// FIGHT_FEEL_1 Part 4: the stage's door, loaded into the one paying process (node --import) and only there. From
// MERGE_PLAY_2's (scripts/engine/merge-play-2-door.mjs) with the stage's money rules made hard:
//   • the one door: every Anthropic request goes through OpenRouter's Messages door (the app's own, ANTHROPIC_PROVIDER=
//     openrouter), pinned to Anthropic — `provider: { order: ["anthropic"], allow_fallbacks: false }`; any other paid
//     door is answered here with a 402 and never leaves;
//   • the ceiling is hard: before every call its worst case — the body's tokens at the hour-long cache-write price (as
//     dmRequestReservation counts them) plus its output allowance at the output price — is checked against what is
//     left of FIGHT_FEEL_1_CEILING_USD after every line already in the ledger. When the whole allowance does not fit,
//     the call's `max_tokens` is lowered to what fits (the ledger line says so); below 8 000 tokens the call is refused;
//   • the part's cap: once this process has spent FIGHT_FEEL_1_PART_CAP_USD, no new call leaves;
//   • the stops: a 402, or a 429 whose body names `enforced_spend_limit_reached`, stops every later call (a ledger line
//     with `stop: true`);
//   • the ledger: one JSON line per call (the reply's usage, streamed or not, priced by the model's list price unless
//     OpenRouter names a cost), appended to FIGHT_FEEL_1_LEDGER.
// No key is read or written here: the key is the process's own environment, read by the app's door by name.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { anthropicDoorOf } from "../../src/lib/server/anthropic-endpoint.ts";

const LEDGER = process.env.FIGHT_FEEL_1_LEDGER;
const CEILING = Number(process.env.FIGHT_FEEL_1_CEILING_USD ?? 5);
const PART_CAP = Number(process.env.FIGHT_FEEL_1_PART_CAP_USD ?? CEILING);
const PART = process.env.FIGHT_FEEL_1_PART ?? "";
const MIN_OUTPUT = 8000;
// DM_PROMPT_DIET_1 (eval runs only, opt-in): FIGHT_FEEL_1_CACHE_5M=1 drops `ttl` from every cache_control (MERGE_ROUND_1's
// MERGE_PLAY_2_CACHE_5M: the same prompt, the same hits within a run, the five-minute write price; the ledger row says
// `cache5m`), and the input's worst case is priced at the five-minute write. FIGHT_FEEL_1_BYTES_PER_TOKEN (default 2) is
// the bound of bytes per token the worst case assumes (2.4 is MERGE_ROUND_3's measured floor for this content: the tools
// and the campaign's JSON; prose runs at 3.08).
const CACHE_5M = process.env.FIGHT_FEEL_1_CACHE_5M === "1";
const BYTES_PER_TOKEN = Math.max(1, Number(process.env.FIGHT_FEEL_1_BYTES_PER_TOKEN ?? 2));
const fiveMinutes = (value) => {
  if (Array.isArray(value)) { value.forEach(fiveMinutes); return value; }
  if (value && typeof value === "object") {
    if (value.cache_control && typeof value.cache_control === "object") delete value.cache_control.ttl;
    for (const key of Object.keys(value)) if (key !== "cache_control") fiveMinutes(value[key]);
  }
  return value;
};
if (!LEDGER) throw new Error("FIGHT_FEEL_1_LEDGER is not set");
const original = globalThis.fetch;
const lines = () => (existsSync(LEDGER) ? readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
let partSpent = 0;
let reserved = 0;
const write = (row) => {
  partSpent += row.usd ?? 0;
  const total = lines().reduce((sum, line) => sum + (line.usd ?? 0), 0) + (row.usd ?? 0);
  appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), part: PART, ...row, total: Number(total.toFixed(6)) }) + "\n");
};

// List prices per million tokens (src/lib/model-runtime/dm-models.ts; Haiku as the app prices it).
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
const refuse = (why) => new Response(JSON.stringify({ type: "error", error: { type: "billing_error", message: `fight-feel-1 door: ${why}` } }),
  { status: 402, headers: { "content-type": "application/json" } });

globalThis.fetch = async function guarded(input, init = {}) {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
  const door = anthropicDoorOf(url.href)?.provider ?? null;
  const openrouter = door === "openrouter" && url.pathname.endsWith("/messages") && method === "POST";
  if (!openrouter) {
    if (door || url.hostname === "api.openai.com" || url.hostname.endsWith("fal.run")) {
      write({ door: url.hostname, refused: true, usd: 0, note: "not this stage's door" });
      return refuse("only OpenRouter, pinned to Anthropic, is this stage's door");
    }
    return original(input, init);
  }
  const all = lines();
  const spent = all.reduce((sum, row) => sum + (row.usd ?? 0), 0);
  if (all.some((row) => row.stop)) { write({ door: "openrouter", refused: true, usd: 0, note: "stopped earlier (402 or the spend limit)" }); return refuse("stopped earlier"); }
  if (partSpent >= PART_CAP) { write({ door: "openrouter", refused: true, usd: 0, note: `the part's cap: ${partSpent.toFixed(4)} ≥ ${PART_CAP}` }); return refuse("the part's cap is reached"); }
  const raw = typeof init.body === "string" ? init.body : new TextDecoder().decode(init.body);
  const body = JSON.parse(raw);
  body.provider = { order: ["anthropic"], allow_fallbacks: false };
  if (CACHE_5M) { fiveMinutes(body.system); fiveMinutes(body.messages); fiveMinutes(body.tools); }
  const p = priceOf(body.model);
  const inputWorst = ((Buffer.byteLength(raw, "utf8") / BYTES_PER_TOKEN + 2048) * Math.max(p.input, CACHE_5M ? p.write5m : p.write1h)) / 1e6;
  const left = CEILING - spent - reserved - inputWorst;
  const asked = Number(body.max_tokens ?? 0);
  const fits = Math.floor((left * 1e6) / p.output);
  let lowered = null;
  if (fits < Math.min(asked, MIN_OUTPUT)) {
    write({ door: "openrouter", model: body.model, refused: true, usd: 0, note: `the ceiling: ${spent.toFixed(4)} spent + ${reserved.toFixed(4)} open + ${inputWorst.toFixed(4)} input worst leaves ${fits} output tokens` });
    return refuse("the stage's ceiling is reached");
  }
  if (fits < asked) { lowered = fits; body.max_tokens = fits; if (body.thinking?.budget_tokens >= fits) body.thinking.budget_tokens = Math.max(1024, fits - 2048); }
  const reservation = inputWorst + (Number(body.max_tokens) * p.output) / 1e6;
  reserved += reservation;
  const release = () => { reserved = Math.max(0, reserved - reservation); };
  const started = Date.now();
  let response;
  try { response = await original(input, { ...init, body: JSON.stringify(body) }); } catch (error) { release(); throw error; }
  const base = { door: "openrouter", endpoint: url.pathname, model: body.model, stream: !!body.stream, effort: body.output_config?.effort ?? null, pinned: body.provider, status: response.status,
    maxTokens: asked, ...(lowered !== null ? { loweredTo: lowered } : {}), ...(CACHE_5M ? { cache5m: true } : {}) };
  if (response.status === 402) { release(); write({ ...base, usd: 0, stop: true, note: "402 from OpenRouter" }); return response; }
  if (response.status === 429) {
    const text = await response.text();
    release();
    const stop = text.includes("enforced_spend_limit_reached");
    write({ ...base, usd: 0, ...(stop ? { stop: true } : {}), note: `429${stop ? ": enforced_spend_limit_reached" : ""}` });
    return new Response(text, { status: 429, statusText: response.statusText, headers: response.headers });
  }
  if (!response.ok || !response.body) { release(); write({ ...base, usd: 0, ms: Date.now() - started, note: "no reply body" }); return response; }
  if (!body.stream) {
    const text = await response.text();
    let value = null; try { value = JSON.parse(text); } catch { /* not JSON */ }
    const usage = value?.usage ?? {};
    release();
    write({ ...base, ms: Date.now() - started, usage, provider: value?.provider ?? null, usd: Number((usage.cost ?? tokenUsd(body.model, usage)).toFixed(6)), priced: usage.cost !== undefined ? "openrouter" : "list" });
    return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  // A stream: one copy to the app, one read here for the usage (message_start, message_delta). MERGE_ROUND_3 Part 3: the
  // row is written (and the reservation released) at `message_stop`, when the usage is whole — not when the connection
  // closes, which can come later than the next request (the loss fight's bookkeeper was refused on the writer's still-open
  // reservation, and the process ended before either row was written).
  const [mine, theirs] = response.body.tee();
  void (async () => {
    const usage = {}; let provider = null, buffer = "", written = false;
    const done = () => {
      if (written) return;
      written = true;
      release();
      write({ ...base, ms: Date.now() - started, usage, provider, usd: Number((usage.cost ?? tokenUsd(body.model, usage)).toFixed(6)), priced: usage.cost !== undefined ? "openrouter" : "list" });
    };
    const reader = mine.getReader(), decoder = new TextDecoder();
    try {
      for (;;) {
        const { done: end, value } = await reader.read();
        if (end) break;
        buffer += decoder.decode(value, { stream: true });
        let at;
        while ((at = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, at).trim(); buffer = buffer.slice(at + 1);
          if (!line.startsWith("data:")) continue;
          let event; try { event = JSON.parse(line.slice(5)); } catch { continue; }
          if (event.type === "message_start") { Object.assign(usage, event.message?.usage ?? {}); provider = event.message?.provider ?? provider; }
          if (event.type === "message_delta" && event.usage) Object.assign(usage, event.usage);
          if (event.provider) provider = event.provider;
          if (event.type === "message_stop") done();
        }
      }
    } catch { /* the app's copy decides */ }
    done();
  })();
  return new Response(theirs, { status: response.status, statusText: response.statusText, headers: response.headers });
};
