#!/usr/bin/env node
// ENGINE_TOWN_0 Part 1 item 3: one painting per world's town on Nano Banana Pro (edit), over the town's sketch
// (shoot.mjs sketch), with the project's style reference (public/preview/live2d/greywater/style.jpg, ENGINE_2D_2/3A's)
// and ENGINE_2D_3A's map prompt (the obedience rule: nothing moves, nothing is added, nothing is removed), the town's
// look words «a small northern town, timber and slate, one square, a hall, a bank». Paid through
// scripts/engine/fal-ledger.mjs (imported, not edited) on this stage's own ledger, guard $1 for the five ($0.15 each).
// A painting that exists is never painted again. FAL_KEY in this process only (keyed.mjs FAL_KEY=APP_FAL_KEY).
//   node scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY -- node scripts/engine-town/paint.mjs [world…]
//   node scripts/engine-town/paint.mjs prompt <world>          the prompt only ($0)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { configureLedger, dataUri, falBalance, falCall, fetchMedia, readLedger } from "../engine/fal-ledger.mjs";
import { mapThingWords } from "../../src/lib/live2d-gl/region-things.ts";
import { townViewLayout } from "../../src/lib/town-view/layout.ts";

export const LEDGER = "docs/runs/engine-town-0-ledger.json";
export const STYLE = "public/preview/live2d/greywater/style.jpg";
export const STYLE_WORDS = "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text"; // ENGINE_2D_2's
export const LOOK_WORDS = "a small northern town, timber and slate, one square, a hall, a bank";
const SKETCH = "docs/runs/engine-town-0/sketch", OUT = "public/preview/town", RESULTS = "docs/runs/engine-town-0/paint.json";
const WORLDS = ["sol-week", "haiku-week", "opus-week", "fable52-week", "deepseek-week"];
const whereMap = (p) => `${p.y < 0.34 ? "upper" : p.y < 0.66 ? "middle" : "lower"} ${p.x < 0.34 ? "left" : p.x < 0.66 ? "centre" : "right"}`;

export function townPrompt(world) {
  const { spots } = townViewLayout(world);
  const things = spots.filter((row) => row.kind).map((row) => `${mapThingWords(row.kind).replace(/^[^:]+: /, "")} (${row.name}) — ${whereMap(row)}`);
  return [
    "Paint over the first image. It is a flat sketch of a town's map for a fantasy role-playing game, seen from straight above like a map: keep exactly that bird's-eye view and frame — not a landscape view, no horizon, no sky, no perspective.",
    "The light grey lines are streets and the pale disc in the middle is the town square; the small red-brown blocks are house roofs, darker green is gardens, light green is fields.",
    `The town: ${LOOK_WORDS}.`,
    `The places on it, each a small thing at its exact spot: ${things.join("; ")}.`,
    `Turn it into a finished painted map in the style of the second image (${STYLE_WORDS}).`,
    "Nothing moves, nothing is added, nothing is removed. These are buildings and things, not symbols: paint each one as the real thing it is. Keep every street and every place at exactly its spot and about its size.",
    "Keep the scale and the frame: the built-up area covers only the middle of the picture, as in the sketch, with fields all round it; do not zoom in, crop or widen the town.",
    "No people, no text, no letters, no labels, no legend, no signature, no frame, no border. No compass rose.",
  ].join("\n");
}

async function paint(world) {
  const results = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : {};
  const file = join(OUT, `${world}-painting.jpg`);
  if (results[world] && existsSync(file)) { console.log("exists", world); return; }
  const sketch = join(SKETCH, `${world}-sketch.png`);
  const prompt = townPrompt(world);
  const input = { prompt, image_urls: [dataUri(readFileSync(sketch), "image/png"), dataUri(readFileSync(STYLE), "image/jpeg")], aspect_ratio: "16:9", resolution: "1K", output_format: "jpeg", num_images: 1 };
  const { value, ledger } = await falCall({ endpoint: "fal-ai/nano-banana-pro/edit", input, purpose: `Part 1 the town's painting, ${world}`, units: 1, unitsNote: "one image (1K, the standard rate)",
    inputSize: `${world}-sketch.png 1280×720 + style.jpg; out 1K 16:9` });
  const image = value.images[0];
  mkdirSync(OUT, { recursive: true });
  writeFileSync(file, await fetchMedia(image.url));
  results[world] = { world, endpoint: "fal-ai/nano-banana-pro/edit", file, sketch, style: STYLE, width: image.width, height: image.height, usd: ledger.usd, seconds: ledger.seconds, prompt };
  writeFileSync(RESULTS, `${JSON.stringify(results, null, 1)}\n`);
  console.log("painted", world, image.width, image.height, ledger.usd);
}

// run as a script only (TOWN_12's repaint imports townPrompt from here)
const [first, ...rest] = process.argv.slice(2);
const main = Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (main && first === "prompt") console.log(townPrompt(rest[0] ?? "sol-week"));
else if (main) {
  configureLedger({ ledger: LEDGER, ceiling: 1, guard: 1 });
  const before = await falBalance();
  for (const world of first ? [first, ...rest] : WORLDS) await paint(world);
  const after = await falBalance();
  const total = readLedger().filter((row) => /^Part 1/.test(row.purpose)).reduce((s, row) => s + (row.usd ?? 0), 0);
  writeFileSync("docs/runs/engine-town-0/fal-balance.json", `${JSON.stringify({ before, after, part1Usd: Number(total.toFixed(6)), at: new Date().toISOString() }, null, 1)}\n`);
  console.log(`Part 1 paintings: $${total.toFixed(4)}; fal balance ${before} → ${after}`);
}
