// NANO3_PROBE_1: every paid call of the stage goes through here — fal only (the route Part 0 chose: fal lists
// google/nano-banana-3 on 2026-12-08), FAL_KEY in this one process (mapped from the environment's APP_FAL_KEY by the
// session's wrapper; read by name, never printed, never logged, never written). Its own ledger, ceiling and guard; it
// imports nothing from the older stages' ledgers, so no call of this stage can land in theirs.
// Before a call: the endpoint's licence line on record (quoted on its fal page before the first call), the guard (the
// running total plus this call's estimate counted high must stay under $2.85 of the $3 ceiling), a 402 anywhere stops
// everything. After it: one ledger line — the endpoint, what went in, fal's billing headers if the reply carries them,
// the balance fal reports before and after (the key is shared with other sessions: a delta is ours only when nothing else
// spent at that moment), and the cost the line counts (fal's billed units where given, else the balance delta where it is
// plausible, else the estimate counted high).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const LEDGER = "docs/runs/nano3-probe-1-ledger.json";
export const CEILING_USD = 3;
export const GUARD_USD = 2.85;

/** fal's own words for each endpoint, read 2026-12-08 before its first call (the model page and the model API). */
const NB3_LINE = (id) => `«Commercial use» (page badge on https://fal.ai/models/${id}; the model API: license_type "commercial"); fal's Terms of Service (Last Updated September 8, 2026) quoted in docs/runs/nano3-probe-1-progress.md`;
export const LICENCES = Object.fromEntries(
  ["google/nano-banana-3", "google/nano-banana-3/edit", "google/nano-banana-3/layer-decomposition", "google/nano-banana-3/segment", "google/nano-banana-3/dense-perception"]
    .map((id) => [id, { page: `https://fal.ai/models/${id}`, line: NB3_LINE(id) }]),
);
/** fal's listed price, 2026-12-08: «Billing is based on token usage at $1 per unit. Input text and image tokens cost $1.764
 * per million tokens; output text and reasoning tokens cost $8.823 per million tokens; output image tokens cost $35.294
 * per million tokens.» (pricing API: unit_price 1, unit "units"). */
export const RATES = { inputPerM: 1.764, textOutPerM: 8.823, imageOutPerM: 35.294 };

export class Stop extends Error {}
const now = () => new Date().toISOString();
const round6 = (value) => Math.round(value * 1e6) / 1e6;
export const readLedger = () => (existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, "utf8")) : []);
export const ledgerTotal = (rows = readLedger()) => round6(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0));
function writeLedger(rows) {
  mkdirSync(path.dirname(LEDGER), { recursive: true });
  writeFileSync(LEDGER, rows.length ? "[\n" + rows.map((row) => JSON.stringify(row)).join(",\n") + "\n]\n" : "[]\n");
}

const key = () => {
  const value = process.env.FAL_KEY;
  if (!value) throw new Stop("FAL_KEY is absent from this process: stop (the stage's money rule)");
  return value;
};
async function falJson(url, init = {}) {
  const response = await fetch(url, { ...init, redirect: "error", headers: { Authorization: "Key " + key(), "Content-Type": "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(90_000) });
  const text = await response.text();
  let value = null;
  try { value = JSON.parse(text); } catch { /* not JSON */ }
  // only fal's own billing and request headers are kept (never a request header: the key is in none of these)
  const headers = Object.fromEntries([...response.headers].filter(([name]) => /^x-fal-/i.test(name)));
  return { status: response.status, value, text, headers };
}

/** The balance fal reports for this key (USD), or null. */
export async function falBalance() {
  try {
    const response = await fetch("https://rest.alpha.fal.ai/billing/user_balance", { headers: { Authorization: "Key " + key() }, signal: AbortSignal.timeout(20_000) });
    const value = Number(await response.text());
    return response.ok && Number.isFinite(value) ? value : null;
  } catch { return null; }
}

/** The high estimate of one call for the guard: `images` output pictures at `tokensPerImage`, the thinking counted high. */
export function estimateUsd({ images = 1, tokensPerImage = 1400, thinkingTokens = 8000, inputImages = 1 }) {
  return round6((images * tokensPerImage * RATES.imageOutPerM + thinkingTokens * RATES.textOutPerM + (inputImages * 1800 + 2000) * RATES.inputPerM) / 1e6);
}

/**
 * One paid call: guard, submit to fal's queue, poll, fetch the result, ledger line.
 * @param {{ endpoint: string, input: object, purpose: string, inputSize: string, estimate: number, timeoutMs?: number }} call
 */
export async function falCall(call) {
  const licence = LICENCES[call.endpoint];
  if (!licence) throw new Stop(`no licence line on record for ${call.endpoint}: read and quote it first`);
  const rows = readLedger();
  if (rows.some((row) => row.status === 402)) throw new Stop("a 402 is in the ledger: everything stopped");
  const total = ledgerTotal(rows);
  if (total + call.estimate > GUARD_USD) throw new Stop(`guard: ${total.toFixed(4)} + ${call.estimate.toFixed(4)} would pass $${GUARD_USD}`);
  const first = !rows.some((row) => row.endpoint === call.endpoint && row.status === "ok");
  const balanceBefore = await falBalance();
  const started = Date.now();
  const entry = { at: now(), door: "fal", endpoint: call.endpoint, purpose: call.purpose, input: call.inputSize, estimate: call.estimate,
    price: "$1 per unit (token-billed: $1.764 / M input, $8.823 / M text+thinking out, $35.294 / M image out)", ...(first ? { licence: licence.line, licencePage: licence.page } : {}) };
  const finish = (extra) => {
    const latest = readLedger();
    const row = { n: latest.length + 1, ...entry, ...extra };
    row.total = round6(ledgerTotal(latest) + (row.usd ?? 0));
    writeLedger([...latest, row]);
    return row;
  };
  const submitted = await falJson(`https://queue.fal.run/${call.endpoint}`, { method: "POST", body: JSON.stringify(call.input) });
  if (submitted.status === 402) { finish({ status: 402, usd: 0, error: submitted.text.slice(0, 200) }); throw new Stop("402 from fal: everything stops"); }
  if (submitted.status >= 400 || !submitted.value?.request_id) {
    finish({ status: submitted.status, usd: 0, error: (submitted.text || "").slice(0, 300), note: "rejected at submit, not billed" });
    throw new Error(`submit ${submitted.status}: ${submitted.text.slice(0, 300)}`);
  }
  const id = submitted.value.request_id;
  const deadline = Date.now() + (call.timeoutMs ?? 600_000);
  let state = null;
  for (;;) {
    state = await falJson(submitted.value.status_url + "?logs=0");
    if (state.value?.status === "COMPLETED") break;
    if (state.status >= 400 && state.status !== 202) break;
    if (Date.now() > deadline) { finish({ status: "timeout", requestId: id, usd: call.estimate, note: "timed out while queued or running; counted as billed (the estimate)" }); throw new Error("timeout " + id); }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const result = await falJson(submitted.value.response_url);
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  if (result.status === 402) { finish({ status: 402, requestId: id, usd: 0 }); throw new Stop("402 from fal: everything stops"); }
  const ok = result.status === 200 && result.value && !result.value.detail;
  // fal updates the balance a moment after the result; one read after 8 s
  await new Promise((resolve) => setTimeout(resolve, 8000));
  const balanceAfter = await falBalance();
  const delta = balanceBefore !== null && balanceAfter !== null ? round6(balanceBefore - balanceAfter) : null;
  const billable = Number(result.headers["x-fal-billable-units"] ?? state?.headers?.["x-fal-billable-units"] ?? NaN);
  let usd, costFrom;
  if (!ok) { usd = 0; costFrom = "failed: not billed"; }
  else if (Number.isFinite(billable) && billable > 0) { usd = round6(billable); costFrom = "fal's x-fal-billable-units × $1"; }
  else if (delta !== null && delta > 0 && delta <= call.estimate * 1.5) { usd = delta; costFrom = "the balance delta (no other spend seen in the window)"; }
  else { usd = call.estimate; costFrom = `the estimate counted high (balance delta ${delta})`; }
  const row = finish({ status: ok ? "ok" : result.status, requestId: id, usd, costFrom, seconds, balanceBefore, balanceAfter, delta,
    headers: { ...state?.headers, ...result.headers }, ...(ok ? {} : { error: result.text.slice(0, 400) }) });
  console.log(`ledger #${row.n} ${call.endpoint} ${row.status} $${usd} (${costFrom}) ${seconds}s total $${row.total}`);
  if (!ok) throw new Error(`result ${result.status}: ${result.text.slice(0, 400)}`);
  return { value: result.value, ledger: row };
}

/** Download a fal media file (no credentials sent to the CDN). */
export async function fetchMedia(url) {
  if (url.startsWith("data:")) return new Uint8Array(Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !(parsed.hostname === "fal.media" || parsed.hostname.endsWith(".fal.media") || (parsed.hostname === "storage.googleapis.com" && parsed.pathname.startsWith("/falserverless/"))))
    throw new Error("not a fal media url: " + parsed.hostname);
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error("media " + response.status);
  return new Uint8Array(await response.arrayBuffer());
}
export const dataUri = (bytes, type) => `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
