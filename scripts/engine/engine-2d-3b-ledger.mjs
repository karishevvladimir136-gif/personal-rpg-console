// ENGINE_2D_3B: every paid call of this stage goes through here — fal only, with
// FAL_KEY from this process's environment (the session maps the cloud
// environment's fal key into this one process; no app process ever holds it, and
// nothing is written to .env.local). ENGINE_2D_2's ledger module with this stage's
// own file and limits (that module is shared with ENGINE_2D_3A, which runs in
// parallel; this one is 3B's alone). Before a call: the endpoint's licence line
// must be on record (read on its fal page on 2026-12-01, before its first call
// here), and the running total plus this call's price must stay under the guard
// ($13 of the $15 ceiling). After it: one line in the ledger (endpoint, input
// size, units, cost from fal's response where it gives one, else fal's listed
// price × units counted high; the running total). A 402 stops everything.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

export const LEDGER = "docs/runs/engine-2d-3b-ledger.json";
export const CEILING_USD = 15;
export const GUARD_USD = 13;

/** The licence line each model's fal page shows, read again on 2026-12-01 for this stage, before the model's first call here. */
export const LICENCES = {
  "fal-ai/nano-banana-pro/edit": { page: "https://fal.ai/models/fal-ai/nano-banana-pro/edit", line: "«License: Commercial use permitted» (page table; badge «Commercial use»; «Watermarking: SynthID digital watermarking on all outputs»)" },
  "fal-ai/flux-2/flash/edit": { page: "https://fal.ai/models/fal-ai/flux-2/flash/edit", line: "«Commercial use» (page badge; licenseType \"commercial\")" },
  "fal-ai/flux-2-pro/edit": { page: "https://fal.ai/models/fal-ai/flux-2-pro/edit", line: "«Commercial use» (page badge; licenseType \"commercial\")" },
  "fal-ai/nano-banana-pro": { page: "https://fal.ai/models/fal-ai/nano-banana-pro", line: "«License: Commercial use enabled through fal.ai» (page table; badge «Commercial use»)" },
  "openrouter/router/vision": { page: "https://fal.ai/models/openrouter/router/vision", line: "«Commercial use» (page badge; licenseType \"commercial\"); powered by OpenRouter, billed by fal at the provider's token price (the reply carries usage.cost)" },
};

const now = () => new Date().toISOString();
export function readLedger() {
  if (!existsSync(LEDGER)) return [];
  return JSON.parse(readFileSync(LEDGER, "utf8"));
}
/** One entry per line, so a diff of the ledger is one line per paid call. */
function writeLedger(rows) {
  mkdirSync(path.dirname(LEDGER), { recursive: true });
  writeFileSync(LEDGER, rows.length ? "[\n" + rows.map((row) => JSON.stringify(row)).join(",\n") + "\n]\n" : "[]\n");
}
export const ledgerTotal = (rows = readLedger()) => Math.round(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0) * 1e6) / 1e6;

export class Stop extends Error {}

const key = () => {
  const value = process.env.FAL_KEY;
  if (!value) throw new Stop("FAL_KEY is absent from this process: stop (the stage's money rule)");
  return value;
};

async function falJson(url, init = {}) {
  const response = await fetch(url, { ...init, redirect: "error", headers: { Authorization: "Key " + key(), "Content-Type": "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(60_000) });
  const text = await response.text();
  let value = null;
  try { value = JSON.parse(text); } catch { /* not JSON */ }
  return { status: response.status, value, text };
}

/** The balance fal reports for this key (USD), or null when it cannot be read. */
export async function falBalance() {
  try {
    const response = await fetch("https://rest.alpha.fal.ai/billing/user_balance", { headers: { Authorization: "Key " + key() }, signal: AbortSignal.timeout(20_000) });
    const value = Number(await response.text());
    return response.ok && Number.isFinite(value) ? value : null;
  } catch { return null; }
}

/** fal's listed unit price for an endpoint: { unit_price, unit }. The pricing API answers 429 now and then (ENGINE_2D_3A
 * shares the key and runs beside this stage): asked again up to five times; if it still gives no price, the price it
 * listed when this stage began (read through this same call on 2026-12-01, below) is used and the ledger line says so. */
export const LISTED_AT_START = {
  "fal-ai/nano-banana-pro/edit": { unit_price: 0.15, unit: "images" }, "fal-ai/nano-banana-pro": { unit_price: 0.15, unit: "images" },
  "fal-ai/flux-2/flash/edit": { unit_price: 0.005, unit: "processed megapixels" }, "fal-ai/flux-2-pro/edit": { unit_price: 0.03, unit: "processed megapixels" },
  "openrouter/router/vision": { unit_price: 0.01, unit: "units" },
};
const priceCache = new Map();
export async function falPrice(endpoint) {
  if (priceCache.has(endpoint)) return priceCache.get(endpoint);
  for (let attempt = 0; attempt < 5; attempt++) {
    const { status, value } = await falJson(`https://api.fal.ai/v1/models/pricing?endpoint_id=${encodeURIComponent(endpoint)}`);
    const row = status === 200 ? value?.prices?.find((item) => item.endpoint_id === endpoint) : null;
    if (row) { priceCache.set(endpoint, row); return row; }
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  const kept = LISTED_AT_START[endpoint];
  if (!kept) throw new Stop(`no listed price for ${endpoint}`);
  return { ...kept, endpoint_id: endpoint, from: "the price listed at the stage's start (the pricing API gave none now)" };
}

/**
 * One paid call: guard, submit to fal's queue, poll, fetch the result, ledger line.
 * @param {{ endpoint: string, input: object, purpose: string, inputSize: string, units: number, unitsNote: string, timeoutMs?: number }} call
 *   `units`: the billed units counted high (processed megapixels rounded up per image, images, seconds, router units).
 */
export async function falCall(call) {
  const licence = LICENCES[call.endpoint];
  if (!licence) throw new Stop(`no licence line on record for ${call.endpoint}: read and quote it first`);
  const rows = readLedger();
  if (rows.some((row) => row.status === 402)) throw new Stop("a 402 is in the ledger: everything stopped");
  const price = await falPrice(call.endpoint);
  const estimate = Math.round(price.unit_price * call.units * 1e6) / 1e6;
  const total = ledgerTotal(rows);
  if (total + estimate > GUARD_USD) throw new Stop(`guard: ${total.toFixed(4)} + ${estimate.toFixed(4)} would pass $${GUARD_USD}`);
  const first = !rows.some((row) => row.endpoint === call.endpoint);
  const started = Date.now();
  const entry = { n: rows.length + 1, at: now(), endpoint: call.endpoint, purpose: call.purpose, input: call.inputSize, units: `${call.units} ${price.unit} (${call.unitsNote})`,
    price: `$${price.unit_price} per ${price.unit.replace(/s$/, "")}${price.from ? ` — ${price.from}` : ""}`, ...(first ? { licence: licence.line, licencePage: licence.page } : {}) };
  const finish = (extra) => {
    const latest = readLedger();
    const row = { ...entry, n: latest.length + 1, ...extra };
    row.total = Math.round((ledgerTotal(latest) + (row.usd ?? 0)) * 1e6) / 1e6;
    writeLedger([...latest, row]);
    return row;
  };
  const submitted = await falJson(`https://queue.fal.run/${call.endpoint}`, { method: "POST", body: JSON.stringify(call.input) });
  if (submitted.status === 402) { finish({ status: 402, usd: 0, error: submitted.text.slice(0, 200) }); throw new Stop("402 from fal: everything stops"); }
  if (submitted.status >= 400 || !submitted.value?.request_id) {
    // Rejected before any work: not billed (the queue's validation reply).
    finish({ status: submitted.status, usd: 0, error: (submitted.text || "").slice(0, 300), note: "rejected at submit, not billed" });
    throw new Error(`submit ${submitted.status}: ${submitted.text.slice(0, 300)}`);
  }
  const id = submitted.value.request_id;
  const statusUrl = submitted.value.status_url, resultUrl = submitted.value.response_url;
  const deadline = Date.now() + (call.timeoutMs ?? 300_000);
  for (;;) {
    const status = await falJson(statusUrl + "?logs=0");
    if (status.value?.status === "COMPLETED") break;
    if (status.status >= 400 && status.status !== 202) break;
    if (Date.now() > deadline) { finish({ status: "timeout", requestId: id, usd: estimate, note: "timed out while queued or running; counted as billed" }); throw new Error("timeout " + id); }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  const result = await falJson(resultUrl);
  if (result.status === 402) { finish({ status: 402, requestId: id, usd: 0 }); throw new Stop("402 from fal: everything stops"); }
  const reported = typeof result.value?.usage?.cost === "number" ? result.value.usage.cost : null;
  const ok = result.status === 200 && result.value && !result.value.detail;
  const usd = ok ? (reported ?? estimate) : 0;
  const row = finish({ status: ok ? "ok" : result.status, requestId: id, usd, costFrom: reported !== null ? "fal's response (usage.cost)" : "fal's listed price × units counted high", seconds: Math.round((Date.now() - started) / 100) / 10,
    ...(ok ? {} : { error: result.text.slice(0, 300) }) });
  if (!ok) throw new Error(`result ${result.status}: ${result.text.slice(0, 300)}`);
  return { value: result.value, ledger: row };
}

/** Download a fal media file (no credentials sent to the CDN). */
export async function fetchMedia(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !(parsed.hostname === "fal.media" || parsed.hostname.endsWith(".fal.media") || (parsed.hostname === "storage.googleapis.com" && parsed.pathname.startsWith("/falserverless/"))))
    throw new Error("not a fal media url");
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error("media " + response.status);
  return new Uint8Array(await response.arrayBuffer());
}

export const dataUri = (bytes, type) => `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
/** Processed megapixels of a FLUX.2 edit, counted high: every input picture and the output, each rounded up to whole megapixels. */
export const processedMp = (sizes) => sizes.reduce((sum, [w, h]) => sum + Math.max(1, Math.ceil((w * h) / (1024 * 1024))), 0);
