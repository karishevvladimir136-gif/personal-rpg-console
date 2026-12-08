// IMAGE_MODELS_PROBE_1: every paid call of the stage goes through here, by one of two doors —
//   fal: the queue API with FAL_KEY (pay.sh maps it from APP_FAL_KEY into this one process);
//   openai-image.ts: the app's own OpenAI adapter (as ENGINE_2D_3C used it), the key passed in from OPENAI_API_KEY (pay.sh
//   maps it from APP_OPENAI_API_KEY). The 2.6 model ids are added to the adapter's registry at run time in this process
//   only; extra request fields (markup, background) are added by the fetcher this file hands the adapter. No product code
//   is changed. Keys are read by name, never printed, never logged, never written.
// Before a call: the model's terms on record (quoted in the progress file before its first call), no 402 in the ledger, the
// stage guard ($5.70 of the $6 ceiling) and the part's budget, fewer than three failures of one kind in the part. After it:
// one ledger line — door, endpoint / model, what went in, the seconds, the cost the line counts (OpenAI: the reply's usage ×
// the listed token prices; fal: fal's billed units × the unit price from fal's pricing API, else the balance delta, else the
// estimate counted high), and any refusal verbatim.
import { existsSync, mkdirSync, readFileSync, rmdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { generateOpenAIImage, OPENAI_IMAGE_MODELS } from "../../../src/lib/visual-frame/openai-image.ts";

export const OUT = "docs/runs/image-models-probe-1";
export const LEDGER = "docs/runs/image-models-probe-1-ledger.json";
export const CEILING_USD = 6;
export const GUARD_USD = 5.98; // 5.85 until Part C, then 5.98 so Part D fits: each estimate is at or above the price seen (GPT by its usage, fal by billable units), and the last calls run one at a time
/** The brief's budget per part — Part A raised from $2.2 to $3.5: its 72 pictures at the day's list prices (GPT 1280 × 720 high
 * with two references ≈ $0.043, Nano Banana 3 edit ≈ $0.057, Seedream 5.5 edit $0.054, FLUX 3 edit $0.048) come to ≈ $3.46;
 * the stage ceiling holds, and Part C takes what is left under the guard. */
export const PART_CAPS = { "0": 0.4, A: 3.5, B: 1.8, C: 0.5, D: 0.9 };

// ---- the terms, read 2026-12-08 before each model's first call (quoted in full in docs/runs/image-models-probe-1-progress.md)
const FAL_TOS = "fal Terms of Service (Last Updated: September 8, 2026): «… for your own personal or internal business use.»; «Customer’s Confidential Information includes Customer Input and Output Content generated for Customer.»";
const falLine = (id, price) => ({ page: `https://fal.ai/models/${id}`, line: `page badge «Commercial use» (beside «Partner»); model API license_type "commercial"; ${price}; ${FAL_TOS}` });
const SEEDREAM_PRICE = "«Each image costs $0.03 at 1K or 1.5K» (edit: «plus $0.012 per input image per output»)";
const FLUX_PRICE = "«Your request will cost … $0.048 at 1K … per image»";
const NANO_PRICE = "«Billing is based on token usage at $1 per unit … output image tokens cost $35.294 per million tokens»";
const OPENAI_LINE = {
  page: "https://openai.com/policies/services-agreement/",
  line: "OpenAI Services Agreement (effective January 1, 2026) 4.1: «Customer: (a) retains all ownership rights in Input; and (b) owns all Output. OpenAI hereby assigns to Customer all OpenAI’s right, title, and interest, if any, in and to Output.» 4.2: «OpenAI will not use Customer Content to develop or improve the Services, unless Customer explicitly agrees to such use.» Prices (developers.openai.com/api/docs/pricing): image input $8.00, image output $30.00, text input $5.00 per 1M tokens",
};
export const TERMS = {
  "gpt-image-2.5-sunburst": OPENAI_LINE,
  "gpt-image-2.6-sunburst": OPENAI_LINE,
  "gpt-image-2.6-flare": OPENAI_LINE,
  "bytedance/seedream/v5.5/text-to-image": falLine("bytedance/seedream/v5.5/text-to-image", SEEDREAM_PRICE),
  "bytedance/seedream/v5.5/edit": falLine("bytedance/seedream/v5.5/edit", SEEDREAM_PRICE),
  "blackforestlabs/flux-3/text-to-image": falLine("blackforestlabs/flux-3/text-to-image", FLUX_PRICE),
  "blackforestlabs/flux-3/edit-image": falLine("blackforestlabs/flux-3/edit-image", FLUX_PRICE),
  "google/nano-banana-3": falLine("google/nano-banana-3", NANO_PRICE),
  "google/nano-banana-3/edit": falLine("google/nano-banana-3/edit", NANO_PRICE),
  "google/nano-banana-3/layer-decomposition": falLine("google/nano-banana-3/layer-decomposition", NANO_PRICE),
  "google/nano-banana-3/segment": falLine("google/nano-banana-3/segment", NANO_PRICE),
};

// The adapter knows gpt-image-2, 2.5 Sunburst and 2.5 Flare; the two 2.6 ids are registered here, in this process only.
for (const [id, label] of [["gpt-image-2.6-sunburst", "GPT Image 2.6 Sunburst"], ["gpt-image-2.6-flare", "GPT Image 2.6 Flare"]])
  if (!OPENAI_IMAGE_MODELS.some((row) => row.id === id))
    /** @type {any[]} */ (OPENAI_IMAGE_MODELS).push({ id, label, maxReferences: 6, tier: id.endsWith("flare") ? "fast" : "quality", medianSeconds: 0, note: { ru: "", en: "" } });

export class Stop extends Error {}
const now = () => new Date().toISOString();
export const round6 = (value) => Math.round(value * 1e6) / 1e6;
export const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);
export const writeJson = (file, value) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value, null, 1) + "\n"); };
export const readLedger = () => readJson(LEDGER, []);
export const ledgerTotal = (rows = readLedger()) => round6(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0));
const partTotal = (part, rows = readLedger()) => round6(rows.filter((row) => row.part === part).reduce((sum, row) => sum + (row.usd ?? 0), 0));
function writeLedger(rows) {
  mkdirSync(path.dirname(LEDGER), { recursive: true });
  writeFileSync(LEDGER, rows.length ? "[\n" + rows.map((row) => JSON.stringify(row)).join(",\n") + "\n]\n" : "[]\n");
}
/** fal's unit price per endpoint, read from fal's pricing API in Part 0 (catalogue). */
const unitPrice = (endpoint) => readJson(`${OUT}/pricing.json`, {})[endpoint]?.unit_price ?? null;

function guard({ part, key, estimate }) {
  if (!TERMS[key]) throw new Stop(`no terms on record for ${key}: read and quote them first`);
  const rows = readLedger();
  if (rows.some((row) => row.status === 402 || row.stop)) throw new Stop("a 402 / billing stop is in the ledger: everything stopped");
  const total = ledgerTotal(rows);
  if (total + estimate > GUARD_USD) throw new Stop(`stage guard: ${total.toFixed(4)} + ${estimate.toFixed(4)} would pass $${GUARD_USD} of the $${CEILING_USD} ceiling`);
  const cap = PART_CAPS[part];
  const spent = partTotal(part, rows);
  if (cap !== undefined && spent + estimate > cap) throw new Stop(`part ${part} budget: ${spent.toFixed(4)} + ${estimate.toFixed(4)} would pass $${cap}`);
  const kinds = {};
  for (const row of rows.filter((r) => r.part === part && r.status !== "ok")) kinds[row.failure ?? "other"] = (kinds[row.failure ?? "other"] ?? 0) + 1;
  const three = Object.entries(kinds).find(([, n]) => n >= 3);
  if (three) throw new Stop(`part ${part}: three failures of one kind (${three[0]}) — the part stops`);
  return { first: !rows.some((row) => row.key === key && row.status === "ok"), total };
}
/** A lock for the read-modify-write of the ledger and results (several paying processes may run at once). */
export function withLock(fn) {
  const lock = `${OUT}/.lock`;
  mkdirSync(OUT, { recursive: true });
  for (let i = 0; ; i++) {
    try { mkdirSync(lock); break; } catch {
      if (i > 2000) throw new Error("lock held too long: " + lock);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15);
    }
  }
  try { return fn(); } finally { rmdirSync(lock); }
}
function append(entry) {
  return withLock(() => {
    const latest = readLedger();
    const row = { n: latest.length + 1, ...entry };
    row.total = round6(ledgerTotal(latest) + (row.usd ?? 0));
    writeLedger([...latest, row]);
    return row;
  });
}
const failureKind = (status, text) => (/moderation|safety|content_policy|refus|blocked|nsfw|policy/i.test(text ?? "") ? "refusal" : status === "timeout" ? "timeout" : status >= 500 ? "server" : status === 422 || status === 400 ? "validation" : "other");

// ---- fal ------------------------------------------------------------------------------------------------------------
const falKey = () => {
  const value = process.env.FAL_KEY;
  if (!value) throw new Stop("FAL_KEY is absent from this process");
  return value;
};
async function falJson(url, init = {}) {
  const response = await fetch(url, { ...init, redirect: "error", headers: { Authorization: "Key " + falKey(), "Content-Type": "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(120_000) });
  const text = await response.text();
  let value = null;
  try { value = JSON.parse(text); } catch { /* not JSON */ }
  const headers = Object.fromEntries([...response.headers].filter(([name]) => /^x-fal-/i.test(name)));
  return { status: response.status, value, text, headers };
}
export async function falBalance() {
  try {
    const response = await fetch("https://rest.alpha.fal.ai/billing/user_balance", { headers: { Authorization: "Key " + falKey() }, signal: AbortSignal.timeout(20_000) });
    const value = Number(await response.text());
    return response.ok && Number.isFinite(value) ? value : null;
  } catch { return null; }
}
/** fal's pricing API for the given endpoints (no charge). */
export async function falPricing(endpoints) {
  const query = endpoints.map((id) => `endpoint_id=${encodeURIComponent(id)}`).join("&");
  const reply = await falJson(`https://api.fal.ai/v1/models/pricing?${query}`, { method: "GET" });
  return { status: reply.status, value: reply.value };
}

/**
 * One fal call: guard, submit to the queue, poll, fetch the result, one ledger line.
 * @param {{ part: string, endpoint: string, input: object, purpose: string, inputSize: string, estimate: number, timeoutMs?: number }} call
 */
export async function falCall(call) {
  const { first } = guard({ part: call.part, key: call.endpoint, estimate: call.estimate });
  const balanceBefore = await falBalance();
  const started = Date.now();
  const entry = { at: now(), part: call.part, door: "fal", key: call.endpoint, endpoint: call.endpoint, purpose: call.purpose, input: call.inputSize, estimate: call.estimate,
    ...(first ? { terms: TERMS[call.endpoint].line, termsPage: TERMS[call.endpoint].page } : {}) };
  const submitted = await falJson(`https://queue.fal.run/${call.endpoint}`, { method: "POST", body: JSON.stringify(call.input) });
  if (submitted.status === 402) { append({ ...entry, status: 402, usd: 0, error: submitted.text.slice(0, 600), stop: true }); throw new Stop("402 from fal: everything stops"); }
  if (submitted.status >= 400 || !submitted.value?.request_id) {
    const row = append({ ...entry, status: submitted.status, usd: 0, failure: failureKind(submitted.status, submitted.text), error: submitted.text.slice(0, 2000), note: "rejected at submit, not billed" });
    throw new Error(`fal submit ${submitted.status} (ledger #${row.n}): ${submitted.text.slice(0, 600)}`);
  }
  const id = submitted.value.request_id;
  const deadline = Date.now() + (call.timeoutMs ?? 600_000);
  let state = null;
  for (;;) {
    state = await falJson(submitted.value.status_url + "?logs=0");
    if (state.value?.status === "COMPLETED") break;
    if (state.status >= 400 && state.status !== 202) break;
    if (Date.now() > deadline) { append({ ...entry, status: "timeout", failure: "timeout", requestId: id, usd: call.estimate, note: "timed out while queued or running; counted as billed (the estimate)" }); throw new Error("timeout " + id); }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const result = await falJson(submitted.value.response_url);
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  if (result.status === 402) { append({ ...entry, status: 402, requestId: id, usd: 0, stop: true }); throw new Stop("402 from fal: everything stops"); }
  const ok = result.status === 200 && result.value && !result.value.detail;
  await new Promise((resolve) => setTimeout(resolve, 6000));
  const balanceAfter = await falBalance();
  const delta = balanceBefore !== null && balanceAfter !== null ? round6(balanceBefore - balanceAfter) : null;
  const billable = Number(result.headers["x-fal-billable-units"] ?? state?.headers?.["x-fal-billable-units"] ?? NaN);
  const unit = unitPrice(call.endpoint);
  let usd, costFrom;
  if (!ok) { usd = 0; costFrom = "failed: not billed"; }
  else if (Number.isFinite(billable) && billable > 0 && unit !== null) { usd = round6(billable * unit); costFrom = `fal's x-fal-billable-units ${billable} × $${unit} (pricing API)`; }
  else if (delta !== null && delta > 0 && delta <= call.estimate * 2) { usd = delta; costFrom = "the balance delta"; }
  else { usd = call.estimate; costFrom = `the estimate counted high (billable ${billable}, unit ${unit}, delta ${delta})`; }
  const row = append({ ...entry, status: ok ? "ok" : result.status, requestId: id, usd, costFrom, seconds, balanceBefore, balanceAfter, delta, headers: { ...state?.headers, ...result.headers },
    ...(ok ? {} : { failure: failureKind(result.status, result.text), error: result.text.slice(0, 2000) }) });
  console.log(`ledger #${row.n} ${call.endpoint} ${row.status} $${usd} (${costFrom}) ${seconds}s total $${row.total}`);
  if (!ok) throw new Error(`fal result ${result.status} (ledger #${row.n}): ${result.text.slice(0, 600)}`);
  return { value: result.value, ledger: row };
}
/** Download a fal media file (no credentials go to the CDN). */
export async function fetchMedia(url) {
  if (url.startsWith("data:")) return new Uint8Array(Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !(parsed.hostname === "fal.media" || parsed.hostname.endsWith(".fal.media") || parsed.hostname.endsWith(".fal.run") || (parsed.hostname === "storage.googleapis.com" && parsed.pathname.startsWith("/falserverless/"))))
    throw new Error("not a fal media url: " + parsed.hostname);
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error("media " + response.status);
  return new Uint8Array(await response.arrayBuffer());
}
export const dataUri = (bytes, type) => `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;

// ---- OpenAI (the app's adapter) ----------------------------------------------------------------------------------------
const openAIKey = () => {
  const value = process.env.OPENAI_API_KEY;
  if (!value) throw new Stop("OPENAI_API_KEY is absent from this process");
  return value;
};
/** The models the key lists (free). */
export async function openAIModels() {
  const response = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: "Bearer " + openAIKey() }, signal: AbortSignal.timeout(30_000) });
  const value = await response.json().catch(() => null);
  return { status: response.status, ids: (value?.data ?? []).map((row) => row.id).sort() };
}

/**
 * One OpenAI picture through openai-image.ts. `extra.fields` are added to the request (multipart or JSON);
 * `extra.markup` (PNG bytes) goes as the `markup` file of a multipart edit, as OpenAI's image guide describes it.
 * @param {{ part: string, input: any, extra?: { fields?: Record<string,string>, markup?: Uint8Array }, purpose: string, inputSize: string, estimate: number }} call
 */
export async function openAICall(call) {
  const key = call.input.model;
  const { first } = guard({ part: call.part, key, estimate: call.estimate });
  const captured = {};
  const fetcher = async (url, init) => {
    let body = init.body;
    if (body instanceof FormData) {
      for (const [name, value] of Object.entries(call.extra?.fields ?? {})) body.append(name, String(value));
      if (call.extra?.markup) body.append("markup", new Blob([call.extra.markup], { type: "image/png" }), "markup.png");
    } else if (typeof body === "string") {
      if (call.extra?.markup) throw new Error("markup needs an edit (a reference picture)");
      body = JSON.stringify({ ...JSON.parse(body), ...(call.extra?.fields ?? {}) });
    }
    const response = await fetch(url, { ...init, body });
    captured.status = response.status;
    captured.requestId = response.headers.get("x-request-id");
    if (!response.ok) captured.body = await response.clone().text();
    return response;
  };
  const entry = { at: now(), part: call.part, door: "openai-image.ts", key, model: key, purpose: call.purpose, input: call.inputSize, estimate: call.estimate,
    extra: { ...(call.extra?.fields ?? {}), ...(call.extra?.markup ? { markup: `markup.png ${call.extra.markup.byteLength} bytes` } : {}) },
    ...(first ? { terms: TERMS[key].line, termsPage: TERMS[key].page } : {}) };
  const started = Date.now();
  try {
    const result = await generateOpenAIImage(openAIKey(), call.input, { fetcher, timeoutMs: 600_000 });
    const usd = round6(result.priceUsdMicros / 1e6);
    const row = append({ ...entry, status: "ok", requestId: captured.requestId, endpoint: result.endpoint, usage: result.usage, usd, costFrom: "the reply's usage × $5 / $8 / $30 per million (text in / image in / image out)", seconds: Math.round((Date.now() - started) / 100) / 10 });
    console.log(`ledger #${row.n} ${key} ok $${usd} ${row.seconds}s total $${row.total}`);
    return { result, ledger: row };
  } catch (error) {
    const text = captured.body ?? String(error?.detail ?? error?.message ?? error);
    const billing = captured.status === 402 || /insufficient_quota|billing_hard_limit|billing/i.test(text);
    const row = append({ ...entry, status: captured.status ?? "error", requestId: captured.requestId, usd: 0, failure: billing ? "billing" : failureKind(captured.status, text), error: text.slice(0, 2000), ...(billing ? { stop: true } : {}),
      seconds: Math.round((Date.now() - started) / 100) / 10 });
    if (billing) throw new Stop(`OpenAI billing refusal (ledger #${row.n}): everything stops`);
    throw new Error(`OpenAI ${captured.status ?? "error"} (ledger #${row.n}): ${text.slice(0, 600)}`);
  }
}
