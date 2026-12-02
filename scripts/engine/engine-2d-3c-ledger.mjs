// ENGINE_2D_3C: every paid call of this stage goes into one ledger ($8 ceiling, guard at $7), marked by its door:
//   fal — through fal-ledger.mjs (FAL_KEY in this process only: the session maps the environment's APP_FAL_KEY into it);
//   openai-image.ts — the app's own OpenAI door (pure; the key is passed by this script from APP_OPENAI_API_KEY; one
//   request per picture, no retry; the price is the reply's own usage × OPENAI_IMAGE_PRICE).
// A licence line is on record before each model's first call (fal: per model page; OpenAI: the Services Agreement's line
// on output, once). A 402 from fal, or a quota / billing refusal from OpenAI, stops everything.
import { configureLedger, LICENCES, readLedger, ledgerTotal, Stop, GUARD_USD } from "./fal-ledger.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { generateOpenAIImage, openAIImageReserveUsdMicros } from "../../src/lib/visual-frame/openai-image.ts";

export const STAGE_LEDGER = "docs/runs/engine-2d-3c-ledger.json";
configureLedger({ ledger: STAGE_LEDGER, ceiling: 8, guard: 7, lock: true });

// The fal pages read again before this stage's first call (2026-12-02).
LICENCES["fal-ai/nano-banana-pro"] = { page: "https://fal.ai/models/fal-ai/nano-banana-pro", line: "«License: Commercial use enabled through fal.ai» (page table; badge «Commercial use»); «Watermarking: SynthID digital watermarking on all outputs»; «Your request will cost $0.15 per image» (read 2026-12-02)" };
LICENCES["fal-ai/nano-banana-pro/edit"] = { page: "https://fal.ai/models/fal-ai/nano-banana-pro/edit", line: "«License: Commercial use permitted» (page table; badge «Commercial use»); «Watermarking: SynthID digital watermarking on all outputs»; «$0.15 per edit» (read 2026-12-02)" };
LICENCES["openrouter/router/vision"] = { page: "https://fal.ai/models/openrouter/router/vision", line: "«Commercial use» (page badge); «Powered by OpenRouter»; billed by fal at the provider's token price (the reply carries usage.cost) (read 2026-12-02)" };

/** OpenAI's usage terms line for generated images (the API is under the Services Agreement), read 2026-12-02. */
export const OPENAI_TERMS = {
  page: "https://openai.com/policies/services-agreement/",
  line: "OpenAI Services Agreement (APIs; effective January 1, 2026), 4.1: «Customer: (a) retains all ownership rights in Input; and (b) owns all Output. OpenAI hereby assigns to Customer all OpenAI's right, title, and interest, if any, in and to Output.»",
};

const writeRows = (rows) => {
  mkdirSync(path.dirname(STAGE_LEDGER), { recursive: true });
  writeFileSync(STAGE_LEDGER, rows.length ? "[\n" + rows.map((row) => JSON.stringify(row)).join(",\n") + "\n]\n" : "[]\n");
};
const round6 = (value) => Math.round(value * 1e6) / 1e6;

/** Whether the OpenAI door can run here (the key is in this process's environment). */
export const openAIKeyPresent = () => !!process.env.APP_OPENAI_API_KEY;

/**
 * One OpenAI picture through openai-image.ts: guard (the door's own reserve, counted high), the call, one ledger line with
 * the reply's usage and its exact price.
 * @param {{ input: import("../../src/lib/visual-frame/openai-image.ts").OpenAIImageInput, purpose: string, inputSize: string }} call
 */
export async function openAIImageCall(call) {
  const key = process.env.APP_OPENAI_API_KEY;
  if (!key) throw new Stop("APP_OPENAI_API_KEY is absent: the GPT columns say «not run»");
  const rows = readLedger();
  if (rows.some((row) => row.status === 402 || row.status === "quota")) throw new Stop("a 402 / quota refusal is in the ledger: everything stopped");
  const reserve = round6(openAIImageReserveUsdMicros(call.input) / 1e6);
  const total = ledgerTotal(rows);
  if (total + reserve > GUARD_USD) throw new Stop(`guard: ${total.toFixed(4)} + ${reserve.toFixed(4)} (reserve) would pass $${GUARD_USD}`);
  const first = !rows.some((row) => row.door === "openai-image.ts");
  const entry = { at: new Date().toISOString(), door: "openai-image.ts", endpoint: (call.input.references?.length ? "/v1/images/edits" : "/v1/images/generations"), model: call.input.model,
    purpose: call.purpose, input: call.inputSize, size: `${call.input.width}×${call.input.height}`, quality: call.input.quality, reserve: `$${reserve} (openAIImageReserveUsdMicros, counted high)`,
    price: "text input $5 / image input $8 / image output $30 per million tokens (OPENAI_IMAGE_PRICE)", ...(first ? { licence: OPENAI_TERMS.line, licencePage: OPENAI_TERMS.page } : {}) };
  const finish = (extra) => {
    const latest = readLedger();
    const row = { n: latest.length + 1, ...entry, ...extra };
    row.total = round6(ledgerTotal(latest) + (row.usd ?? 0));
    writeRows([...latest, row]);
    return row;
  };
  const started = Date.now();
  let result;
  try {
    result = await generateOpenAIImage(key, call.input);
  } catch (error) {
    const detail = String(error?.detail ?? error?.message ?? "").slice(0, 300);
    const code = error?.code ?? "error";
    const quota = /insufficient_quota|billing|quota/i.test(detail);
    // a timeout may have been generated and billed: counted at the reserve; a refusal before generation is not billed
    const usd = code === "timeout" ? reserve : 0;
    finish({ status: quota ? "quota" : code, usd, error: detail, note: code === "timeout" ? "timed out; counted as billed at the reserve" : "refused or failed before a picture; not billed" });
    if (quota) throw new Stop("OpenAI quota / billing refusal: everything stops");
    throw error;
  }
  const usd = round6(result.priceUsdMicros / 1e6);
  const row = finish({ status: "ok", usage: result.usage, usd, costFrom: "the reply's usage × OPENAI_IMAGE_PRICE", seconds: Math.round((Date.now() - started) / 100) / 10 });
  return { result, ledger: row };
}

export const ledgerByDoor = (rows = readLedger()) => {
  const out = {};
  for (const row of rows) {
    const door = row.door ?? "fal";
    const key = `${door} ${row.model ?? row.endpoint}`;
    out[key] ??= { door, endpoint: row.model ? `${row.endpoint} (${row.model})` : row.endpoint, calls: 0, refused: 0, usd: 0 };
    out[key].calls++;
    if (row.status !== "ok") out[key].refused++;
    out[key].usd = round6(out[key].usd + (row.usd ?? 0));
  }
  return Object.values(out);
};

export * from "./fal-ledger.mjs";

