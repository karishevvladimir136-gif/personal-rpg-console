// NANO3_PROBE_1: the one process that pays (fal, Nano Banana 3). Run only through the session's wrapper that passes
// FAL_KEY by name and removes every other APP_* / *_KEY. A picture that exists is never paid for again.
//   node scripts/eval/nano3/run.mjs part0                 one 1K picture from a text prompt (the key, the endpoint, the price)
//   node scripts/eval/nano3/run.mjs a <place> <seed>      Part A: the sketch (+ the style picture) and the place's prompt, 1K
//   node scripts/eval/nano3/run.mjs amask <place>         Part A step 4: the masked pass over seed 1 (masks from a/masks.json)
//   node scripts/eval/nano3/run.mjs b <place> [layers]    Part B: layer decomposition of 3C's Sunburst painting
//   node scripts/eval/nano3/run.mjs c <subject>           Part C: a cut-out on a transparent background
//   node scripts/eval/nano3/run.mjs edit                  Part C: the one object edit
//   node scripts/eval/nano3/run.mjs balance
// The prompts are computed in a separate process with no key (prompts.mjs → docs/runs/nano3-probe-1/prompts.json).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataUri, estimateUsd, falBalance, falCall, fetchMedia, ledgerTotal, Stop } from "./ledger.mjs";

export const OUT = "docs/runs/nano3-probe-1";
const RESULTS = `${OUT}/results.json`;
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);
const writeJson = (file, value) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value, null, 1) + "\n"); };
const typeOf = (file) => (file.endsWith(".png") ? "image/png" : "image/jpeg");
const ext = (format) => (format === "jpeg" ? "jpg" : format);

/** One call whose reply is `images` (text-to-image, edit, segment): saved under OUT/<dir>/<tag>-<i>.<ext>, recorded once. */
async function images({ tag, dir, endpoint, input, purpose, inputSize, estimate }) {
  const results = readJson(RESULTS, {});
  if (results[tag]) { console.log("exists", tag); return results[tag]; }
  const { value, ledger } = await falCall({ endpoint, input, purpose, inputSize, estimate });
  const files = [];
  const list = value.images ?? (value.image ? [value.image] : []);
  for (const [i, image] of list.entries()) {
    const type = image.content_type ?? "image/png";
    const file = path.join(OUT, dir, `${tag}${list.length > 1 ? `-${i}` : ""}.${type.includes("jpeg") ? "jpg" : type.split("/")[1]}`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, await fetchMedia(image.url));
    files.push({ file, width: image.width, height: image.height, contentType: type });
  }
  const row = { tag, endpoint, files, description: String(value.description ?? "").slice(0, 2000), usd: ledger.usd, seconds: ledger.seconds, ledger: ledger.n,
    input: { ...input, image_urls: input.image_urls?.map((u) => (u.startsWith("data:") ? `data:… (${Math.round(u.length * 0.75 / 1024)} KB)` : u)), mask_image_url: input.mask_image_url ? "data:… (mask)" : undefined } };
  const latest = readJson(RESULTS, {});
  latest[tag] = row;
  writeJson(RESULTS, latest);
  console.log("saved", tag, files.map((f) => `${f.file} ${f.width}×${f.height}`).join(", "), "$" + ledger.usd);
  return row;
}

const PROMPTS = () => readJson(`${OUT}/prompts.json`, null) ?? (() => { throw new Stop("no prompts.json: run prompts.mjs first (no key)"); })();

async function part0() {
  const prompt = [
    "A small northern river village at dawn: grey slate roofs, a stone bridge over a cold river, a mill wheel, wet cobbles, smoke from two chimneys.",
    "Hand-painted fantasy illustration, muted northern palette, visible brushwork, eye level with depth.",
    "No people, no text, no letters, no labels, no signature, no frame, no border.",
  ].join("\n");
  return images({ tag: "part0-t2i-1k", dir: "part0", endpoint: "google/nano-banana-3",
    input: { prompt, resolution: "1K", aspect_ratio: "16:9", output_format: "jpeg", num_images: 1, seed: 1 },
    purpose: "Part 0: one 1K picture from a text prompt (the key, the endpoint, the price)", inputSize: `text ${prompt.length} chars; out 1K 16:9 jpeg`,
    estimate: estimateUsd({ images: 1, inputImages: 0 }) });
}

/** Part A: exactly what the painter gets today — the sketch as Image 1, the style picture as Image 2, the place's prompt. */
async function partA(place, seed) {
  const p = PROMPTS().a[place];
  if (!p) throw new Error("no Part A prompt for " + place);
  const refs = p.references;
  return images({ tag: `a-${place}-s${seed}`, dir: "a", endpoint: "google/nano-banana-3/edit",
    input: { prompt: p.prompt, image_urls: refs.map((ref) => dataUri(readFileSync(ref), typeOf(ref))), resolution: "1K", aspect_ratio: "16:9", output_format: "jpeg", num_images: 1, seed: Number(seed) },
    purpose: `Part A ${place} seed ${seed}`, inputSize: `${refs.map((r) => path.basename(r)).join(" + ")}; ${p.prompt.length} chars; out 1K 16:9 jpeg`,
    estimate: estimateUsd({ images: 1, inputImages: refs.length }) });
}

/** Part A step 4: the mask — a painting that lost things as Image 1 (the BASE the mask applies to), its sketch as Image 2;
 * white = the squares of the lost things (a/masks.json, made with no key by masks.mjs). */
async function partAMask(name) {
  const m = readJson(`${OUT}/a/masks.json`, {})[name];
  if (!m) throw new Error("no mask for " + name);
  const refs = [m.base, m.sketch];
  return images({ tag: `amask-${name}`, dir: "a", endpoint: "google/nano-banana-3/edit",
    input: { prompt: m.prompt, image_urls: refs.map((ref) => dataUri(readFileSync(ref), typeOf(ref))), mask_image_url: dataUri(readFileSync(m.mask), "image/png"), resolution: "1K", aspect_ratio: "16:9", output_format: "png", num_images: 1, seed: 1 },
    purpose: `Part A step 4 the mask: ${name} (${m.lost.join(", ")})`, inputSize: `${refs.map((r) => path.basename(r)).join(" + ")} + mask ${path.basename(m.mask)}; ${m.prompt.length} chars; out 1K 16:9 png`,
    estimate: estimateUsd({ images: 1, inputImages: 2 }) });
}

/** Part B: the object layers of a painting (named layers from the sheet's things, or a count). */
async function partB(place, mode = "named") {
  const p = PROMPTS().b[place];
  const tag = `b-${place}-${mode}`;
  const results = readJson(RESULTS, {});
  if (results[tag]) { console.log("exists", tag); return results[tag]; }
  const input = { image_url: dataUri(readFileSync(p.painting), typeOf(p.painting)), resolution: "1K", aspect_ratio: "16:9", ...(mode === "named" ? { layers: p.layers } : { num_layers: Number(mode) }) };
  const n = mode === "named" ? p.layers.length : Number(mode);
  const { value, ledger } = await falCall({ endpoint: "google/nano-banana-3/layer-decomposition", input, purpose: `Part B layers ${place} (${mode})`,
    inputSize: `${path.basename(p.painting)}; ${n} layers${mode === "named" ? " named" : ""}; out 1K 16:9`, estimate: estimateUsd({ images: n, thinkingTokens: 16000 }), timeoutMs: 900_000 });
  const files = [];
  for (const [i, layer] of (value.layers ?? []).entries()) {
    const file = path.join(OUT, "b", `${tag}-L${i}.png`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, await fetchMedia(layer.url));
    files.push({ file, width: layer.width, height: layer.height, contentType: layer.content_type });
  }
  const row = { tag, endpoint: "google/nano-banana-3/layer-decomposition", painting: p.painting, asked: mode === "named" ? p.layers : n, files, description: String(value.description ?? "").slice(0, 4000), usd: ledger.usd, seconds: ledger.seconds, ledger: ledger.n };
  const latest = readJson(RESULTS, {});
  latest[tag] = row;
  writeJson(RESULTS, latest);
  console.log("saved", tag, files.length, "layers", "$" + ledger.usd);
  return row;
}

/** Part C: a cut-out on a transparent background (text-to-image, the style picture's words; png). */
async function partC(subject) {
  const p = PROMPTS().c[subject];
  if (!p) throw new Error("no Part C prompt for " + subject);
  return images({ tag: `c-${subject}`, dir: "c", endpoint: "google/nano-banana-3/edit",
    input: { prompt: p.prompt, image_urls: [dataUri(readFileSync(p.style), typeOf(p.style))], background: "transparent", output_format: "png", resolution: "1K", aspect_ratio: "1:1", num_images: 1, seed: 1 },
    purpose: `Part C cut-out ${subject}`, inputSize: `${path.basename(p.style)} (style); ${p.prompt.length} chars; out 1K 1:1 png transparent`, estimate: estimateUsd({ images: 1, inputImages: 1 }) });
}

/** Part C: the one object edit — one call, the prompt as the stage words it. */
async function partEdit() {
  const p = PROMPTS().edit;
  return images({ tag: "c-edit", dir: "c", endpoint: "google/nano-banana-3/edit",
    input: { prompt: p.prompt, image_urls: [dataUri(readFileSync(p.painting), typeOf(p.painting))], resolution: "1K", aspect_ratio: "auto", output_format: "png", num_images: 1, seed: 1 },
    purpose: "Part C the one object edit", inputSize: `${path.basename(p.painting)}; ${p.prompt.length} chars; out 1K auto (the input's own shape) png`, estimate: estimateUsd({ images: 1, inputImages: 1 }) });
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "part0") await part0();
  else if (command === "a") await partA(args[0], args[1]);
  else if (command === "amask") await partAMask(args[0]);
  else if (command === "b") await partB(args[0], args[1]);
  else if (command === "c") await partC(args[0]);
  else if (command === "edit") await partEdit();
  else if (command === "balance") console.log("balance", await falBalance(), "ledger", ledgerTotal());
  else throw new Error("unknown command " + command);
} catch (error) {
  console.error(error instanceof Stop ? "STOP: " + error.message : error);
  process.exit(error instanceof Stop ? 3 : 1);
}
