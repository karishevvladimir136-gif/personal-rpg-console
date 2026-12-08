// IMAGE_MODELS_PROBE_1: the one process that pays. Run only through pay.sh (a clean environment with FAL_KEY and
// OPENAI_API_KEY passed by name). A picture that exists is never paid for again (results.json, by tag).
//   pay.sh catalogue                          OpenAI's model list for the key, fal's pricing API and balance (no charge)
//   pay.sh part0 <model>                      one 1K picture from a text prompt
//   pay.sh a <model> <place> <seed>           Part A: the sketch + the style picture, the place's prompt (prompts.json)
//   pay.sh b <way> <place>                    Part B: a way of marking (markup-sunburst | markup-flare | flux-boxes | nano-marks)
//   pay.sh c <place> [mode]                   Part C: Nano Banana 3's layers of 3C's Sunburst painting
//   pay.sh cut <model> <subject>              Part D: a cut-out on a transparent background
//   pay.sh edit <model>                       Part D: the one object edit
//   pay.sh balance
// <model>: gpt25s, gpt26s, gpt26f, nano3, seedream55, flux3. Prompts and marks are made with no key (prompts.mjs).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataUri, falBalance, falCall, falPricing, fetchMedia, ledgerTotal, openAICall, openAIModels, OUT, readJson, Stop, withLock, writeJson } from "./ledger.mjs";
import { sniffImage } from "../../../src/lib/visual-frame/fal-image.ts";

const RESULTS = `${OUT}/results.json`;
const typeOf = (file) => (file.endsWith(".png") ? "image/png" : "image/jpeg");
const extOf = (type) => (type.includes("jpeg") || type.includes("jpg") ? "jpg" : type.includes("webp") ? "webp" : "png");
export const MODELS = {
  gpt25s: { door: "openai", model: "gpt-image-2.5-sunburst", label: "GPT Image 2.5 Sunburst" },
  gpt26s: { door: "openai", model: "gpt-image-2.6-sunburst", label: "GPT Image 2.6 Sunburst" },
  gpt26f: { door: "openai", model: "gpt-image-2.6-flare", label: "GPT Image 2.6 Flare" },
  nano3: { door: "fal", t2i: "google/nano-banana-3", edit: "google/nano-banana-3/edit", label: "Nano Banana 3" },
  seedream55: { door: "fal", t2i: "bytedance/seedream/v5.5/text-to-image", edit: "bytedance/seedream/v5.5/edit", label: "Seedream 5.5" },
  flux3: { door: "fal", t2i: "blackforestlabs/flux-3/text-to-image", edit: "blackforestlabs/flux-3/edit-image", label: "FLUX 3 Image" },
};
export const FAL_ENDPOINTS = [...Object.values(MODELS).flatMap((m) => [m.t2i, m.edit]).filter(Boolean), "google/nano-banana-3/layer-decomposition", "google/nano-banana-3/segment"];
const GPT_SIZE = { width: 1280, height: 720 };
/** The high estimate of one picture for the guards, by model (references counted). */
function estimate(model, { refs = 0, square = false } = {}) {
  if (MODELS[model].door === "openai") return 0.06 + refs * 0.01;
  if (model === "nano3") return 0.09 + refs * 0.004;
  if (model === "seedream55") return 0.03 + refs * 0.012 + (square ? 0 : 0);
  if (model === "flux3") return 0.048;
  throw new Error("no estimate for " + model);
}

/** Save the pictures of one reply and record the row once under its tag. */
async function keep(tag, dir, row, pictures) {
  const files = [];
  for (const [i, picture] of pictures.entries()) {
    const bytes = picture.bytes ?? await fetchMedia(picture.url);
    const type = sniffImage(bytes) ?? picture.contentType ?? "image/png";
    const file = path.join(OUT, dir, `${tag}${pictures.length > 1 ? `-${i}` : ""}.${extOf(type)}`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes);
    files.push({ file, width: picture.width ?? null, height: picture.height ?? null, contentType: type });
  }
  const saved = withLock(() => {
    const latest = readJson(RESULTS, {});
    latest[tag] = { tag, ...row, files };
    writeJson(RESULTS, latest);
    return latest[tag];
  });
  console.log("saved", tag, files.map((f) => f.file).join(", "));
  return saved;
}
const exists = (tag) => { const row = readJson(RESULTS, {})[tag]; if (row) console.log("exists", tag); return row; };
const shortInput = (input) => JSON.parse(JSON.stringify(input, (k, v) => (typeof v === "string" && v.startsWith("data:") ? `data:… (${Math.round(v.length * 0.75 / 1024)} KB)` : v)));

/**
 * One picture by any model: a text prompt, reference pictures in order (Image 1, Image 2 …), options.
 * @param {{ tag: string, dir: string, part: string, model: string, prompt: string, references?: string[], purpose: string,
 *   seed?: number, transparent?: boolean, square?: boolean, fal?: object, markup?: string, endpoint?: string }} job
 */
export async function paint(job) {
  const done = exists(job.tag);
  if (done) return done;
  const spec = MODELS[job.model];
  const refs = job.references ?? [];
  const sizes = refs.map((ref) => path.basename(ref)).join(" + ") || "no picture";
  if (spec.door === "openai") {
    const size = job.size ?? (job.square ? { width: 1024, height: 1024 } : GPT_SIZE);
    const input = { model: spec.model, prompt: job.prompt, ...size, quality: "high", format: job.transparent ? "png" : "jpeg",
      references: refs.map((ref) => ({ bytes: new Uint8Array(readFileSync(ref)), contentType: typeOf(ref) })) };
    const fields = job.transparent ? { background: "transparent" } : {};
    const markup = job.markup ? new Uint8Array(readFileSync(job.markup)) : undefined;
    const { result, ledger } = await openAICall({ part: job.part, input, extra: { fields, markup }, purpose: job.purpose, estimate: estimate(job.model, { refs: refs.length }),
      inputSize: `${sizes}${job.markup ? ` + markup ${path.basename(job.markup)}` : ""}; ${job.prompt.length} chars; out ${size.width}×${size.height} high ${input.format}${job.transparent ? " transparent" : ""}` });
    return keep(job.tag, job.dir, { part: job.part, model: job.model, door: "openai-image.ts", modelId: spec.model, endpoint: result.endpoint, usd: ledger.usd, seconds: ledger.seconds, usage: result.usage, ledger: ledger.n,
      prompt: job.prompt, references: refs, markup: job.markup ?? null, fields }, [{ bytes: result.bytes, width: result.width, height: result.height, contentType: result.contentType }]);
  }
  const endpoint = job.endpoint ?? (refs.length ? spec.edit : spec.t2i);
  const images = refs.map((ref) => dataUri(readFileSync(ref), typeOf(ref)));
  let input;
  if (job.model === "nano3") input = { prompt: job.prompt, ...(images.length ? { image_urls: images } : {}), resolution: "1K", aspect_ratio: job.square ? "1:1" : "16:9",
    output_format: job.transparent ? "png" : "jpeg", num_images: 1, ...(job.transparent ? { background: "transparent" } : {}), ...(job.seed !== undefined ? { seed: job.seed } : {}) };
  else if (job.model === "seedream55") input = { prompt: job.prompt, ...(images.length ? { image_urls: images } : {}), image_size: job.size ?? (job.square ? { width: 1024, height: 1024 } : { width: 1280, height: 720 }),
    output_format: job.transparent ? "png" : "jpeg", num_images: 1, ...(job.transparent ? { background: "transparent" } : {}) };
  else if (job.model === "flux3") input = { prompt: job.prompt, ...(images.length ? { image_urls: images } : {}), resolution: "1k", aspect_ratio: job.square ? "1:1" : "16:9", output_format: job.transparent ? "png" : "jpeg" };
  Object.assign(input, job.fal ?? {});
  const { value, ledger } = await falCall({ part: job.part, endpoint, input, purpose: job.purpose, estimate: estimate(job.model, { refs: refs.length, square: job.square }),
    inputSize: `${sizes}; ${job.prompt.length} chars; ${JSON.stringify({ ...input, prompt: undefined, image_urls: undefined })}` });
  const list = value.images ?? (value.image ? [value.image] : []);
  return keep(job.tag, job.dir, { part: job.part, model: job.model, door: "fal", endpoint, usd: ledger.usd, seconds: ledger.seconds, ledger: ledger.n, requestId: ledger.requestId,
    description: String(value.description ?? "").slice(0, 2000), prompt: job.prompt, references: refs, input: shortInput({ ...input, prompt: undefined }) },
    list.map((image) => ({ url: image.url, width: image.width, height: image.height, contentType: image.content_type })));
}

// ---- Part 0 ---------------------------------------------------------------------------------------------------------
const PART0_PROMPT = [
  "A small northern river village at dawn: grey slate roofs, a stone bridge over a cold river, a mill wheel, wet cobbles, smoke from two chimneys.",
  "Hand-painted fantasy illustration, muted northern palette, visible brushwork, eye level with depth.",
  "No people, no text, no letters, no labels, no signature, no frame, no border.",
].join("\n");
async function catalogue() {
  const models = await openAIModels();
  const pricing = await falPricing(FAL_ENDPOINTS);
  const prices = Object.fromEntries((pricing.value?.prices ?? []).map((row) => [row.endpoint_id, row]));
  writeJson(`${OUT}/pricing.json`, prices);
  const balance = await falBalance();
  const out = { read: new Date().toISOString(), openai: { status: models.status, imageModels: models.ids.filter((id) => /image|dall/i.test(id)) }, falPricingStatus: pricing.status, falPricing: prices, falBalance: balance };
  writeJson(`${OUT}/catalogue-keys.json`, out);
  console.log(JSON.stringify(out, null, 1));
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "catalogue") await catalogue();
  else if (command === "part0") await paint({ tag: `part0-${args[0]}`, dir: "part0", part: "0", model: args[0], prompt: PART0_PROMPT, seed: 1, purpose: "Part 0: one 1K picture from a text prompt (the key, the endpoint, the price)" });
  else if (command === "balance") console.log("fal balance", await falBalance(), "ledger", ledgerTotal());
  else {
    const steps = await import("./steps.mjs");
    await steps.run(command, args, { paint, MODELS, falCall, fetchMedia, dataUri, keepFiles: keep });
  }
} catch (error) {
  console.error(error instanceof Stop ? "STOP: " + error.message : error);
  process.exit(error instanceof Stop ? 3 : 1);
}
