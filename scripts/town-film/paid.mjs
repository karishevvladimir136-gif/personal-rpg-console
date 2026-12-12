// TOWN_FILM_1 Part 2: every paid call of the stage goes through here, and through the app's own doors only — pictures
// by `generateFalImage` (src/lib/visual-frame/fal-image.ts), music by `generateFalMusic` (src/lib/audio/fal-music.ts),
// both imported, not edited. FAL_KEY is in this one process's environment (scripts/engine-town/keyed.mjs
// FAL_KEY=APP_FAL_KEY -- node …), read by name, never printed; `.env.local` is never read or written.
// Before a call: the endpoint's licence line is on record (quoted from its fal page on the day, before its first call),
// no 402 is in the ledger, and the running total plus this call's list price stays under the guard ($11 of the $14
// ceiling). After it: one line in the ledger (docs/runs/town-film-1-ledger.json), the price as the door counts it,
// the refusal verbatim when there is one. A 402 stops everything.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { FalImageError, falImagePriceUsdMicros, generateFalImage } from "../../src/lib/visual-frame/fal-image.ts";
import { FalMusicError, generateFalMusic } from "../../src/lib/audio/fal-music.ts";
import { musicPriceUsdMicros } from "../../src/lib/audio/models.ts";

export const LEDGER = "docs/runs/town-film-1-ledger.json";
export const CEILING_USD = 14;
export const GUARD_USD = 11;

/** The licence line and the price each model's fal page shows, read 2026-12-12 before the model's first call. */
export const LICENCES = {
  "fal-ai/nano-banana-pro/edit": {
    page: "https://fal.ai/models/fal-ai/nano-banana-pro/edit",
    line: "«License: Commercial use permitted» (and «Watermarking: SynthID digital watermarking on all outputs»)",
    price: "«Your request will cost $0.15 per image. … 4K outputs will be charged at double the standard rate.» Resolution options «1K, 2K, 4K»",
  },
  "fal-ai/lyria3/pro": {
    page: "https://fal.ai/models/fal-ai/lyria3/pro",
    line: "«Commercial use» (page badge)",
    price: "«Your request will cost $0.08 per audio.»",
  },
};

export class Stop extends Error {}
const now = () => new Date().toISOString();
const round = (usd) => Math.round(usd * 1e6) / 1e6;
export function readLedger() { return existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, "utf8")) : []; }
export const ledgerTotal = (rows = readLedger()) => round(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0));
/** One entry per line, so a diff of the ledger is one line per paid call. */
function writeLedger(rows) {
  mkdirSync(dirname(LEDGER), { recursive: true });
  writeFileSync(LEDGER, rows.length ? "[\n" + rows.map((row) => JSON.stringify(row)).join(",\n") + "\n]\n" : "[]\n");
}
/** Adds facts found after the call (the cut's report, the composite's) to that call's line. */
export function annotate(n, extra) {
  const rows = readLedger();
  const row = rows.find((r) => r.n === n);
  if (!row) throw new Error(`no ledger line ${n}`);
  Object.assign(row, extra);
  writeLedger(rows);
}

const key = () => {
  const value = process.env.FAL_KEY;
  if (!value) throw new Stop("FAL_KEY is absent from this process: stop (the stage's money rule)");
  return value;
};

function guard(endpoint, estimateUsd) {
  const licence = LICENCES[endpoint];
  if (!licence) throw new Stop(`no licence line on record for ${endpoint}: read and quote it first`);
  const rows = readLedger();
  if (rows.some((row) => row.status === 402)) throw new Stop("a 402 is in the ledger: everything stopped");
  const total = ledgerTotal(rows);
  if (total + estimateUsd > GUARD_USD) throw new Stop(`guard: $${total.toFixed(4)} + $${estimateUsd.toFixed(4)} would pass $${GUARD_USD}`);
  return { licence, first: !rows.some((row) => row.endpoint === endpoint && row.status === "ok") };
}

function record(entry) {
  const rows = readLedger();
  const row = { n: rows.length + 1, ...entry };
  row.total = round(ledgerTotal(rows) + (row.usd ?? 0));
  writeLedger([...rows, row]);
  return row;
}

const isPaymentRequired = (error) => typeof error?.detail === "string" && /^HTTP 402\b/.test(error.detail);
/** Rejected by the queue's validation before any work (a 400/422 within the first seconds): not billed. Anything else —
 * a refusal after the worker ran (the content checker's 422 comes after the run) — is counted as billed. */
const rejectedAtSubmit = (error, started) => typeof error?.detail === "string" && /^HTTP (400|422)\b/.test(error.detail) && Date.now() - started < 5_000;

/**
 * One picture through the app's door. `input` is the door's FalImageInput (model, prompt, size, format, references,
 * resolution); `inputSize` says in words what was sent.
 */
export async function paintCall({ purpose, input, inputSize }) {
  const endpoint = input.references?.length ? `${input.model}/edit` : input.model;
  const listed = falImagePriceUsdMicros(input.model, 1024, 1024, input.references?.length ?? 0) / 1e6;
  const { licence, first } = guard(endpoint, listed);
  const started = Date.now();
  const entry = { at: now(), door: "generateFalImage (src/lib/visual-frame/fal-image.ts)", endpoint, purpose, input: inputSize,
    resolution: input.resolution ?? "1K", price: `$${listed} per image (the door's list price; ${licence.price})`, ...(first ? { licence: licence.line, licencePage: licence.page } : {}) };
  try {
    const made = await generateFalImage(key(), input, { timeoutMs: 400_000 });
    const usd = made.priceUsdMicros / 1e6;
    const row = record({ ...entry, status: "ok", requestId: made.requestId, usd, costFrom: "the door's price (falChargedUsdMicros)", seconds: Math.round((Date.now() - started) / 100) / 10,
      out: `${made.width}×${made.height} ${made.contentType}` });
    return { ...made, ledger: row };
  } catch (error) {
    if (isPaymentRequired(error)) { record({ ...entry, status: 402, usd: 0, error: error.detail }); throw new Stop("402 from fal: everything stops"); }
    const billed = !(error instanceof FalImageError && rejectedAtSubmit(error, started));
    record({ ...entry, status: error instanceof FalImageError ? error.code : "error", usd: billed ? listed : 0, refusal: error?.detail ?? String(error?.message ?? error),
      note: billed ? "failed after submit: counted as billed" : "rejected at submit, not billed", seconds: Math.round((Date.now() - started) / 100) / 10 });
    throw error;
  }
}

/** One track through the app's music door. */
export async function musicCall({ purpose, request }) {
  const endpoint = request.model;
  const listed = musicPriceUsdMicros(request.model, request.seconds) / 1e6;
  const { licence, first } = guard(endpoint, listed);
  const started = Date.now();
  const entry = { at: now(), door: "generateFalMusic (src/lib/audio/fal-music.ts)", endpoint, purpose, input: `prompt ${request.prompt.length} chars; asked for ${request.seconds} s in words`,
    price: `$${listed} per track (the door's list price; ${licence.price})`, ...(first ? { licence: licence.line, licencePage: licence.page } : {}) };
  try {
    const made = await generateFalMusic(key(), request, { timeoutMs: 600_000 });
    const usd = made.priceUsdMicros / 1e6;
    const row = record({ ...entry, status: "ok", requestId: made.requestId, usd, costFrom: "the door's price (musicPriceUsdMicros)", seconds: Math.round((Date.now() - started) / 100) / 10,
      out: `${made.contentType}, ${made.bytes.byteLength} bytes` });
    return { ...made, ledger: row };
  } catch (error) {
    if (isPaymentRequired(error)) { record({ ...entry, status: 402, usd: 0, error: error.detail }); throw new Stop("402 from fal: everything stops"); }
    const billed = !(error instanceof FalMusicError && rejectedAtSubmit(error, started));
    record({ ...entry, status: error instanceof FalMusicError ? error.code : "error", usd: billed ? listed : 0, refusal: error?.detail ?? String(error?.message ?? error),
      note: billed ? "failed after submit: counted as billed" : "rejected at submit, not billed", seconds: Math.round((Date.now() - started) / 100) / 10 });
    throw error;
  }
}

/** fal's balance for this key (USD), or null when it cannot be read — before and after each batch, as a cross-check. */
export async function falBalance() {
  try {
    const response = await fetch("https://rest.alpha.fal.ai/billing/user_balance", { headers: { Authorization: "Key " + key() }, signal: AbortSignal.timeout(20_000) });
    const value = Number(await response.text());
    return response.ok && Number.isFinite(value) ? value : null;
  } catch { return null; }
}
