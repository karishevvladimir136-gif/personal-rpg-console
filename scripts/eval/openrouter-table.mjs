// Opt-in DM trial. No owner database, dotenv preload, background work or transcript files.
import { randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { createInterface } from "node:readline";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";
import { dmModelSpec } from "../../src/lib/model-runtime/dm-models.ts";
import { anthropicEndpoint, servedOf } from "../../src/lib/server/anthropic-endpoint.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";

const dm = { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" };
const route = "anthropic/claude-opus-5.5";
const endpoint = anthropicEndpoint({ ANTHROPIC_PROVIDER: "openrouter" }).messagesUrl;
const { price } = dmModelSpec(dm.providerId, dm.modelId);
const inputRate = Math.max(price.input, price.cacheRead, price.cacheWrite, price.cacheWrite1h);
const maxOutput = 8192;
const usage = "Usage: node --experimental-transform-types scripts/eval/openrouter-table.mjs --go --cap USD [--env-file PATH]\n" +
  "USD 0.01–5.00. Estimated session cap at local list prices. Set a provider limit for a hard ceiling.";
class Stop extends Error {}
function requireSafe(ok, message) { if (!ok) throw new Stop(message); }

export function tableOptions(args) {
  let go = false, amount, file;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--go" && !go) go = true;
    else if (args[i] === "--cap" && amount === undefined) amount = args[++i];
    else if (args[i] === "--env-file" && file === undefined) {
      file = args[++i];
      requireSafe(file?.trim() && !file.startsWith("-"), usage);
    } else throw new Stop(usage);
  }
  requireSafe(go && /^[0-5](?:\.\d{1,2})?$/.test(amount) && Number(amount) > 0 && Number(amount) <= 5, usage);
  return { cap: Math.round(Number(amount) * 1e6), file };
}

// An explicit file replaces environment lookup. Only the two supported single-line entries
// are parsed. Nothing from the file is applied to the environment.
export function routerKey(file, env, read = readFileSync) {
  const values = file ? parseEnv(read(file, "utf8").split(/\r?\n/)
    .filter(line => /^\s*(?:export\s+)?(?:APP_)?OPENROUTER_API_KEY\s*=/.test(line)).join("\n")) : env;
  const key = values.OPENROUTER_API_KEY?.trim() || values.APP_OPENROUTER_API_KEY?.trim();
  requireSafe(key && /^[A-Za-z0-9._-]+$/.test(key), "Set OPENROUTER_API_KEY or APP_OPENROUTER_API_KEY.");
  return key;
}

// Same server-only shim as the existing live harnesses, scoped to loading the adapter.
async function adapter() {
  const hook = registerHooks({ resolve(specifier, context, nextResolve) {
    return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true }
      : nextResolve(specifier, context);
  } });
  try {
    const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
    const { sseEvents } = await import("../../src/lib/server/dm/model/transport.ts");
    return { createDmModel, sseEvents };
  } finally { hook.deregister(); }
}

async function totals(wire) {
  const { sseEvents } = await adapter();
  const counts = {};
  let started = false, finished = false;
  for await (const event of sseEvents(new Response(wire).body)) {
    if (!event.data || event.data === "[DONE]") continue;
    const data = JSON.parse(event.data);
    requireSafe(data.type !== "error" && !finished, "OpenRouter stream error.");
    if (data.type === "message_start") {
      const { servedModel, upstream } = servedOf(data.message);
      requireSafe(!started && servedModel === dm.modelId && (!upstream || upstream.toLowerCase() === "anthropic"),
        "Unexpected served model or provider.");
      started = true;
      Object.assign(counts, data.message.usage);
    }
    if (data.type === "message_delta") {
      requireSafe(started, "Invalid usage order.");
      Object.assign(counts, data.usage);
    }
    if (data.type === "message_stop") finished = true;
  }
  const { input_tokens: fresh, cache_read_input_tokens: read = 0, cache_creation_input_tokens: written = 0,
    output_tokens: output, cost } = counts;
  requireSafe(started && finished, "Incomplete OpenRouter stream.");
  requireSafe([fresh, read, written, output].every(n => Number.isSafeInteger(n) && n >= 0) &&
    fresh + read + written > 0 && output > 0 && (cost === undefined || (Number.isFinite(cost) && cost >= 0)),
    "Incomplete OpenRouter usage.");
  return { input: fresh + read + written, output, reported: Math.ceil((cost ?? 0) * 1e6) };
}

// Integer microdollars. Reserve a token per UTF-8 byte plus framing at the highest input
// rate and the entire output allowance. Keep the hold on error and block all later requests.
export function tableMeter(cap, send) {
  requireSafe(Number.isSafeInteger(cap) && cap > 0 && cap <= 5e6, usage);
  let held = 0, calls = 0, input = 0, output = 0, failure, pending = false;
  const fetcher = async (url, init) => {
    if (failure) throw failure;
    try {
      requireSafe(!pending && url === endpoint && init.method === "POST", "Unexpected request.");
      pending = true;
      const body = JSON.parse(init.body);
      requireSafe(body.model === route && body.stream === true && Number.isSafeInteger(body.max_tokens) &&
        body.max_tokens > 0 && !body.models && !body.plugins, "Unexpected model request.");
      body.provider = { order: ["anthropic"], allow_fallbacks: false };
      body.max_tokens = Math.min(body.max_tokens, maxOutput);
      const raw = JSON.stringify(body);
      const reserve = Math.ceil((Buffer.byteLength(raw) + 2048) * inputRate + body.max_tokens * price.output);
      requireSafe(held + reserve <= cap, "Session cap reached. Next request was not sent.");
      held += reserve;
      calls++;
      const response = await send(endpoint, { ...init, body: raw, redirect: "error" });
      requireSafe(response.ok, "OpenRouter HTTP " + response.status + ".");
      const wire = await response.text();
      const result = await totals(wire);
      const estimate = Math.max(result.reported, Math.ceil(result.input * inputRate + result.output * price.output));
      held += estimate - reserve;
      input += result.input;
      output += result.output;
      requireSafe(estimate <= reserve && result.output <= body.max_tokens, "Usage exceeded the reservation.");
      pending = false;
      return new Response(wire, { headers: { "content-type": "text/event-stream" } });
    } catch (error) {
      failure = error instanceof Stop ? error : new Stop("OpenRouter request or stream failed.");
      throw failure;
    }
  };
  return { fetcher, check() { if (failure) throw failure; }, stats: () => ({ held, cap, calls, input, output }) };
}

const usd = n => "$" + (n / 1e6).toFixed(6);
function summary({ held, cap, calls, input, output }) {
  return "OpenRouter · " + calls + " requests · " + input + " in / " + output + " out · estimate + holds " +
    usd(held) + " / " + usd(cap);
}

// Print only player-facing results. No draft, private records, raw errors or full DTOs.
export async function playTable(model, lines, write, afterTurn) {
  const { gateCampaign, opening } = await import("./brass-gate.mjs");
  const { runDmLoopTurn, resumeDmLoopTurn } = await import("../../src/lib/gameplay/dm-loop/loop.ts");
  const c = await gateCampaign();
  try {
    await c.settings.save({ expectedRevision: (await c.settings.read()).revision,
      runtime: "dm-loop-v1", dmTurn: dm, split: null });
    const deps = () => c.deps(model, { random: randomInt, observe: () => {} });
    write("Вторая смена · Вы играете за Ладу, землемера. /quit — выйти без сохранения.");
    write(opening);
    let pending, asked;
    const shown = new Set();
    for await (const line of lines) {
      const text = line.trim();
      if (text === "/quit") break;
      if (!text) continue;
      if (pending && text !== "/continue") { write("/continue — принять бросок, /quit — выйти."); continue; }
      if (!pending && text.startsWith("/") && !(asked && text === "/roll")) {
        write("Введите действие или /quit."); continue;
      }
      const input = pending ?? await c.input(text === "/roll" ? askAnswerLine(asked) : text);
      const turn = pending ? await resumeDmLoopTurn({ commandId: randomUUID(), campaignId: c.cid,
        operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await deps())
        : await runDmLoopTurn(input, await deps());
      afterTurn();
      requireSafe(["committed", "awaiting_confirmation"].includes(turn.status), "Turn failed. Session stopped.");
      for (const check of turn.checks ?? []) if (!shown.has(check.id)) {
        shown.add(check.id);
        write((check.reason ?? check.actorName) + " · " + check.total + (check.success ? " · успех" : " · неудача"));
      }
      pending = turn.status === "awaiting_confirmation" ? input : null;
      if (pending) { write("/continue — принять бросок, /quit — выйти."); continue; }
      const read = await c.f.runtime(c.cid, "play");
      const saved = read.turns.find(row => row.id === input.operationId);
      requireSafe(saved && saved.narration === turn.narration, "Saved narration mismatch. Session stopped.");
      if (turn.narration) write(turn.narration);
      asked = turn.askedCheck;
      if (asked) write(asked.reason + " · /roll — бросить кубик или введите другое действие.");
    }
  } finally { await c.f.db.close(); }
}

async function main(args) {
  const { cap, file } = tableOptions(args);
  requireSafe(process.env.RPG_DM_FAKE_MODEL !== "1", "Disable RPG_DM_FAKE_MODEL to play live.");
  const apiKey = routerKey(file, process.env);
  process.env.ANTHROPIC_PROVIDER = "openrouter";
  const { createDmModel } = await adapter();
  const meter = tableMeter(cap, fetch);
  const model = createDmModel(dm, { apiKey, fetcher: meter.fetcher, maxRetries: 0, timeoutMs: 180_000 });
  const write = text => process.stdout.write(text.replaceAll(apiKey, "[redacted]").replace(/[^\P{Cc}\n\t]/gu, "") + "\n");
  write("OpenRouter · " + route + " · Anthropic only · up to " + maxOutput + " output tokens per request.");
  write("Estimated cap " + usd(cap) + " at local list prices. The provider determines the actual charge.");
  const lines = createInterface({ input: process.stdin, output: process.stdout, crlfDelay: Infinity });
  try {
    await playTable(model, lines, write, () => { meter.check(); write(summary(meter.stats())); });
  } finally {
    lines.close();
    write(summary(meter.stats()));
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write((error instanceof Stop ? error.message : "Cannot run the table. Check setup and file access.") + "\n");
    process.exitCode = 1;
  });
}
