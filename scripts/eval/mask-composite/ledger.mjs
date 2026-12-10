// MASK_COMPOSITE_1 Part 3: every paid call of the stage goes through `paid()` here. The call itself is the app's own code
// (editPictureByMask, runPictureJob, generateFalImage) with a metering fetch handed in: it sees each reply's status, fal's
// x-fal-* headers, the raw media, and the text of any refusal — never a request header, so never a key. Keys are read by
// name (FAL_KEY, OPENAI_API_KEY; pay.sh maps them from APP_FAL_KEY / APP_OPENAI_API_KEY into this one process), never
// printed, logged or written.
// Before a call: the model's terms on record (quoted in the progress file before its first call), no 402 in the ledger,
// the stage guard ($2.45 of Part 3's $2.5) and the part's cap, fewer than three failures of one kind in the part. After
// it: one ledger line — the endpoint, what went in, the seconds, the cost the app counted (fal: billed units × $1 for
// Nano Banana 3, the list price for Seedream; OpenAI: the reply's usage × the listed token prices), fal's balance before
// and after as a cross-check, and any refusal verbatim.
import { existsSync, mkdirSync, readFileSync, rmdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export const OUT = "docs/runs/mask-composite-1";
export const LEDGER = "docs/runs/mask-composite-1-ledger.json";
export const CEILING_USD = 3;
export const PART3_USD = 2.5;
export const GUARD_USD = 2.45;
/** The brief: the edit re-run on three models ≈ $0.20 each, the cut-outs ≈ $0.30; each cap leaves room for one re-run. */
export const PART_CAPS = { edit: 1.0, cut: 0.6 };

// ---- the terms, read 2026-12-10 before each model's first call (quoted in docs/runs/mask-composite-1-progress.md)
const FAL_TOS = "fal Terms of Service (Last Updated: September 8, 2026): «… for your own personal or internal business use.»; «Customer’s Confidential Information includes Customer Input and Output Content generated for Customer.»";
const falLine = (id, price) => ({ page: `https://fal.ai/models/${id}`, line: `page badge «Commercial use»; model API license_type "commercial", status "active"; ${price}; ${FAL_TOS}` });
const SEEDREAM_PRICE = "«Each output costs $0.03 at 1K or 1.5K … plus $0.012 per input image per output»";
const NANO_PRICE = "billing_unit \"units\", price 1 (fal bills its units at $1)";
const OPENAI_LINE = {
  page: "https://openai.com/policies/services-agreement/",
  line: "OpenAI Services Agreement (Updated December 1, 2025; Effective January 1, 2026) 4.1: «Customer: (a) retains all ownership rights in Input; and (b) owns all Output. OpenAI hereby assigns to Customer all OpenAI’s right, title, and interest, if any, in and to Output.» 4.2: «OpenAI will not use Customer Content to develop or improve the Services, unless Customer explicitly agrees to such use.» Prices as the app counts them: text input $5, image input $8, image output $30 per 1M tokens",
};
export const TERMS = {
  "google/nano-banana-3/edit": falLine("google/nano-banana-3/edit", NANO_PRICE),
  "bytedance/seedream/v5.5/edit": falLine("bytedance/seedream/v5.5/edit", SEEDREAM_PRICE),
  "gpt-image-2.6-sunburst": OPENAI_LINE,
};

export class Stop extends Error {}
const now = () => new Date().toISOString();
export const round6 = (value) => Math.round(value * 1e6) / 1e6;
export const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);
export const writeJson = (file, value) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value, null, 1) + "\n"); };
export const readLedger = () => readJson(LEDGER, []);
export const ledgerTotal = (rows = readLedger()) => round6(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0));
const partTotal = (part, rows) => round6(rows.filter((row) => row.part === part).reduce((sum, row) => sum + (row.usd ?? 0), 0));
function writeLedger(rows) {
  mkdirSync(path.dirname(LEDGER), { recursive: true });
  writeFileSync(LEDGER, rows.length ? "[\n" + rows.map((row) => JSON.stringify(row)).join(",\n") + "\n]\n" : "[]\n");
}
function withLock(fn) {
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

function guard({ part, key, estimate }) {
  if (!TERMS[key]) throw new Stop(`no terms on record for ${key}: read and quote them first`);
  const rows = readLedger();
  if (rows.some((row) => row.status === 402 || row.stop)) throw new Stop("a 402 / billing stop is in the ledger: everything stopped");
  const total = ledgerTotal(rows);
  if (total + estimate > GUARD_USD) throw new Stop(`stage guard: ${total.toFixed(4)} + ${estimate.toFixed(4)} would pass $${GUARD_USD} of Part 3's $${PART3_USD}`);
  const cap = PART_CAPS[part];
  const spent = partTotal(part, rows);
  if (cap !== undefined && spent + estimate > cap) throw new Stop(`part ${part} cap: ${spent.toFixed(4)} + ${estimate.toFixed(4)} would pass $${cap}`);
  const kinds = {};
  for (const row of rows.filter((r) => r.part === part && r.outcome !== "ok")) kinds[row.failure ?? "other"] = (kinds[row.failure ?? "other"] ?? 0) + 1;
  const three = Object.entries(kinds).find(([, n]) => n >= 3);
  if (three) throw new Stop(`part ${part}: three failures of one kind (${three[0]}) — the part stops`);
  return { first: !rows.some((row) => row.key === key && row.outcome === "ok") };
}

export const falKey = () => {
  const value = process.env.FAL_KEY;
  if (!value) throw new Stop("FAL_KEY is absent from this process");
  return value;
};
export const openAIKey = () => {
  const value = process.env.OPENAI_API_KEY;
  if (!value) throw new Stop("OPENAI_API_KEY is absent from this process");
  return value;
};
export async function falBalance() {
  try {
    const response = await fetch("https://rest.alpha.fal.ai/billing/user_balance", { headers: { Authorization: "Key " + falKey() }, signal: AbortSignal.timeout(20_000) });
    const value = Number(await response.text());
    return response.ok && Number.isFinite(value) ? value : null;
  } catch { return null; }
}

/** A fetch that records each reply: status, fal's x-fal-* headers, the media bytes, the text of a reply that is not OK
 * (a refusal, quoted verbatim), the usage of an OpenAI reply. Nothing of the request is kept but its URL's host and path. */
export function meteredFetch() {
  const seen = { replies: [], media: [], refusals: [], usage: null, status402: false };
  const fetcher = async (url, init) => {
    const response = await fetch(url, init);
    const href = new URL(String(url));
    const where = `${href.host}${href.pathname}`.slice(0, 160);
    const headers = Object.fromEntries([...response.headers].filter(([name]) => /^x-fal-/i.test(name)));
    seen.replies.push({ where, status: response.status, ...(Object.keys(headers).length ? { headers } : {}) });
    if (response.status === 402) seen.status402 = true;
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok) seen.refusals.push({ where, status: response.status, text: (await response.clone().text()).slice(0, 2000) });
    else if (type.startsWith("image/") || /fal\.media/.test(href.host)) seen.media.push({ where, contentType: type, bytes: new Uint8Array(await response.clone().arrayBuffer()) });
    else if (href.host === "api.openai.com") {
      try { seen.usage = (await response.clone().json())?.usage ?? null; } catch { /* not JSON */ }
    } else if (/\/requests\/[^/]+$/.test(href.pathname)) {
      try {
        const value = await response.clone().json();
        if (value?.has_nsfw_concepts?.some?.(Boolean)) seen.refusals.push({ where, status: response.status, text: JSON.stringify({ has_nsfw_concepts: value.has_nsfw_concepts }) });
      } catch { /* not JSON */ }
    }
    return response;
  };
  return { seen, fetcher };
}

const failureKind = (text) => (/moderation|safety|content_policy|refus|blocked|nsfw|policy/i.test(text ?? "") ? "refusal" : /timeout/i.test(text ?? "") ? "timeout" : /geometry|unreadable/i.test(text ?? "") ? "geometry" : "other");

/**
 * One paid call: guard, the balance before, the app's own code with the metering fetch, the balance after, one ledger line.
 * `run(fetcher)` returns { outcome: "ok" | "failed", priceUsdMicros, error?, detail? }.
 * @param {{ part: "edit" | "cut", key: string, estimate: number, purpose: string, input: string }} call
 * @param {(fetcher: typeof fetch) => Promise<{ outcome: string, priceUsdMicros: number, error?: string, detail?: object }>} run
 */
export async function paid(call, run) {
  const { first } = guard(call);
  const fal = call.key !== "gpt-image-2.6-sunburst";
  const balanceBefore = fal ? await falBalance() : null;
  const started = Date.now();
  const { seen, fetcher } = meteredFetch();
  let result;
  try {
    result = await run(fetcher);
  } catch (error) {
    if (error instanceof Stop && !seen.replies.length) throw error; // nothing was asked: no ledger line
    result = { outcome: "failed", priceUsdMicros: 0, error: String(error?.message ?? error).slice(0, 400) };
  }
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  const balanceAfter = fal ? await falBalance() : null;
  const delta = balanceBefore !== null && balanceAfter !== null ? round6(balanceBefore - balanceAfter) : null;
  // the cost the app counted; with none (a failure before the price), fal's balance delta, else the estimate counted high
  const counted = result.priceUsdMicros ? result.priceUsdMicros / 1e6 : null;
  const reachedModel = seen.replies.some((reply) => reply.status < 400);
  const usd = round6(counted ?? (delta !== null && delta > 0 ? delta : reachedModel ? call.estimate : 0));
  const entry = {
    at: now(), part: call.part, key: call.key, purpose: call.purpose, input: call.input, estimate: call.estimate, seconds,
    outcome: result.outcome, usd, usdSource: counted !== null ? "app" : delta !== null && delta > 0 ? "balance" : reachedModel ? "estimate" : "none",
    ...(balanceBefore !== null ? { falBalanceBefore: balanceBefore, falBalanceAfter: balanceAfter, falDelta: delta } : {}),
    ...(seen.usage ? { usage: seen.usage } : {}),
    replies: seen.replies.filter((reply) => reply.status !== 200 || reply.headers).slice(0, 12),
    ...(seen.refusals.length ? { refusals: seen.refusals } : {}),
    ...(result.outcome !== "ok" ? { failure: failureKind(`${result.error ?? ""} ${seen.refusals.map((r) => r.text).join(" ")}`), error: result.error ?? null } : {}),
    ...(first ? { terms: TERMS[call.key].line, termsPage: TERMS[call.key].page } : {}),
    ...(seen.status402 ? { status: 402, stop: true } : {}),
  };
  const row = append(entry);
  if (seen.status402) throw new Stop("402: everything stops");
  return { row, result, seen };
}
