// IMAGE_MODELS_PROBE_1: the parts' steps, called by run.mjs (the paying process) with its `paint`.
import { readFileSync } from "node:fs";
import path from "node:path";
import { OUT, readJson } from "./ledger.mjs";

const PROMPTS = () => readJson(`${OUT}/prompts.json`, null) ?? (() => { throw new Error("no prompts.json: run prompts.mjs first (no key)"); })();
export const PLACES = ["mine", "village", "road", "inn", "hall", "town-reach"];

/** Part A: exactly 3C's route for the place — the sketch as Image 1, the style picture as Image 2, the place's prompt. */
async function partA({ paint }, model, place, seed) {
  const p = PROMPTS().a[place];
  if (!p) throw new Error("no Part A prompt for " + place);
  return paint({ tag: `a-${model}-${place}-s${seed}`, dir: "a", part: "A", model, prompt: p.prompt, references: p.references, seed: Number(seed),
    purpose: `Part A ${place} seed ${seed}` });
}

/** Part B: one way of marking on one place, one seed. */
const WAYS = {
  "markup-sunburst": { model: "gpt26s", from: "markup" },
  "markup-flare": { model: "gpt26f", from: "markup" },
  "flux-boxes": { model: "flux3", from: "flux" },
  "nano-marks": { model: "nano3", from: "nano" },
};
async function partB({ paint }, way, place) {
  const spec = WAYS[way];
  if (!spec) throw new Error("no way " + way);
  const p = PROMPTS().b?.[place]?.[spec.from];
  if (!p) throw new Error(`no Part B prompt for ${place} (${spec.from}): run sheets.py marks, then prompts.mjs`);
  return paint({ tag: `b-${way}-${place}`, dir: "b", part: "B", model: spec.model, prompt: p.prompt, references: p.references, seed: 1,
    ...(p.markup ? { markup: p.markup } : {}), ...(p.bounding_boxes ? { fal: { bounding_boxes: p.bounding_boxes } } : {}),
    purpose: `Part B ${way} ${place}` });
}

// ---- Part D: cut-outs and one edit ----------------------------------------------------------------------------------
const STYLE = "public/preview/live2d/greywater/style.jpg";
const STYLE_WORDS = "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text";
/** Five synthetic record lines (written for this stage; MAPS_2's foe kinds and two props). */
export const SUBJECTS = {
  constable: { figure: true, line: "Constable of the Greywater watch: a broad-shouldered man in a long dark-blue oilskin coat with brass buttons, a shuttered lantern at his belt and an iron-shod cudgel." },
  "dock-hand": { figure: true, line: "Dock hand: a wiry woman in a patched canvas smock with rolled sleeves, a cargo hook in one hand and a coil of rope over her shoulder." },
  wolf: { figure: true, line: "Wolf: a lean grey moor wolf, ears back, mid-stride, its winter coat ragged." },
  "crate-stack": { figure: false, line: "A stack of three wooden crates bound with iron straps, the top one set crosswise." },
  boat: { figure: false, line: "A small clinker-built wooden rowing boat with two oars laid inside, pulled up on its keel." },
};
const cutPrompt = (subject) => {
  const s = SUBJECTS[subject];
  return [
    `A single game piece cut out on a transparent background: ${s.line}`,
    `${s.figure ? "The whole figure" : "The whole object"}, seen from a high three-quarter view from above, as it would stand on a top-down battle map; centred, filling most of the frame, nothing else.`,
    `In the style of the reference image (${STYLE_WORDS}).`,
    "Transparent background: no ground, no floor, no cast shadow, no frame, no border, no text.",
  ].join("\n");
};
async function cut({ paint }, model, subject) {
  if (!SUBJECTS[subject]) throw new Error("no subject " + subject);
  return paint({ tag: `d-cut-${model}-${subject}`, dir: "d", part: "D", model, prompt: cutPrompt(subject), references: [STYLE], seed: 1, transparent: true, square: true,
    purpose: `Part D cut-out ${subject}` });
}
/** The one object edit — on 3C's inn (Way B, GPT 2.5 Sunburst): no 3C painting has crates at the water's edge, so the three
 * barrels by the quay door stand in for them. The box (fractions of the picture) is where they stand. */
export const EDIT = {
  painting: "docs/runs/engine-2d-3c/paint/inn-b-gpt.jpg",
  box: [0.135, 0.47, 0.335, 0.73],
  instruction: "The three barrels by the quay door are gone; scraped flagstones where they stood.",
};
async function edit({ paint, dataUri }, model) {
  const keep = "Keep everything else in the picture exactly as it is: the same frame, light, colours and every other thing.";
  if (model === "gpt26s" || model === "gpt26f") return paint({ tag: `d-edit-${model}`, dir: "d", part: "D", model, references: [EDIT.painting], markup: `${OUT}/d/edit-markup.png`, size: { width: 1280, height: 720 },
    prompt: [`${EDIT.instruction} (The red box in the markup marks the barrels.)`, keep, "Remove the red box and its words from the finished picture."].join("\n"), purpose: "Part D the one object edit (markup)" });
  // Nano Banana 3's edit takes a mask (white = may change): its own way to aim an edit. Seedream 5.5's edit has none: words only.
  const mask = model === "nano3" ? { fal: { mask_image_url: dataUri(readFileSync(`${OUT}/d/edit-mask.png`), "image/png") } } : {};
  return paint({ tag: `d-edit-${model}`, dir: "d", part: "D", model, references: [EDIT.painting], seed: 1, size: { width: 1280, height: 720 }, ...mask,
    prompt: [EDIT.instruction, keep].join("\n"), purpose: `Part D the one object edit${model === "nano3" ? " (mask)" : ""}` });
}

// ---- Part C: Nano Banana 3's layers of 3C's Sunburst paintings ---------------------------------------------------------
async function layers({ falCall, fetchMedia, dataUri, keepFiles }, place, mode = "named") {
  const P = PROMPTS();
  const p = P.places[place];
  const tag = `c-${place}-${mode}`;
  const existing = readJson(`${OUT}/results.json`, {})[tag];
  if (existing) { console.log("exists", tag); return existing; }
  const named = P.c?.[place];
  const input = { image_url: dataUri(readFileSync(p.threeC.sunburst), "image/jpeg"), resolution: "1K", aspect_ratio: "16:9",
    ...(mode === "named" ? { layers: named } : { num_layers: Number(mode) }) };
  const n = mode === "named" ? named.length : Number(mode);
  const { value, ledger } = await falCall({ part: "C", endpoint: "google/nano-banana-3/layer-decomposition", input, purpose: `Part C layers ${place} (${mode})`,
    inputSize: `${path.basename(p.threeC.sunburst)}; ${n} layers${mode === "named" ? " named" : ""}; out 1K 16:9`, estimate: 0.06 * n + 0.08, timeoutMs: 900_000 });
  return keepFiles(tag, "c", { part: "C", endpoint: "google/nano-banana-3/layer-decomposition", painting: p.threeC.sunburst, asked: mode === "named" ? named : n,
    description: String(value.description ?? "").slice(0, 4000), usd: ledger.usd, seconds: ledger.seconds, ledger: ledger.n }, (value.layers ?? []).map((layer) => ({ url: layer.url, width: layer.width, height: layer.height, contentType: layer.content_type })));
}

export async function run(command, args, ctx) {
  if (command === "cut") return cut(ctx, args[0], args[1]);
  if (command === "cut-all") { for (const subject of Object.keys(SUBJECTS)) await cut(ctx, args[0], subject); return; }
  if (command === "edit") return edit(ctx, args[0]);
  if (command === "c") return layers(ctx, args[0], args[1]);
  if (command === "b") return partB(ctx, args[0], args[1]);
  if (command === "b-all") { for (const place of PLACES) await partB(ctx, args[0], place); return; }
  if (command === "a") return partA(ctx, args[0], args[1], args[2]);
  if (command === "a-all") { for (const place of PLACES) await partA(ctx, args[0], place, args[1]); return; }
  throw new Error("unknown command " + command);
}
