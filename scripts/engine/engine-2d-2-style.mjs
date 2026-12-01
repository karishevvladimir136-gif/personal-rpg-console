// ENGINE_2D_2 Part 2: three candidates for the campaign's style reference, from the
// owner's style words (the fixture's), on two models — the session picks one, the
// report shows all three. Paid: fal only, through fal-ledger.mjs (guard, ledger).
//   FAL_KEY=… node scripts/engine/engine-2d-2-style.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { falBalance, falCall, fetchMedia } from "./fal-ledger.mjs";

const outDir = process.argv[2] ?? "docs/runs/engine-2d-2/style";
mkdirSync(outDir, { recursive: true });
/** The owner's words for the fixture (the brief), then what a style reference must show. */
export const STYLE_WORDS = "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text";
const prompt = [
  `Style reference sheet for a fantasy role-playing campaign: ${STYLE_WORDS}.`,
  "One small painting that shows the style: a northern moorland valley from a raised viewpoint — heather, a river with a ford, bare hills, a few slate-roofed stone cottages, a timber mine headframe on a far slope, an overcast sky.",
  "Painted with visible brushwork in muted greys, greens, ochres and slate blues; readable shapes; no people, no text, no letters, no frame, no signature, no watermark.",
].join(" ");

const candidates = [
  { id: "a", endpoint: "fal-ai/flux-2-pro", input: { prompt, image_size: { width: 768, height: 512 }, output_format: "jpeg", safety_tolerance: "2", enable_safety_checker: true, seed: 1201 }, units: 1, unitsNote: "768×512 = 0.38 MP, billed as one" },
  { id: "b", endpoint: "fal-ai/flux-2-pro", input: { prompt, image_size: { width: 768, height: 512 }, output_format: "jpeg", safety_tolerance: "2", enable_safety_checker: true, seed: 2402 }, units: 1, unitsNote: "768×512 = 0.38 MP, billed as one" },
  { id: "c", endpoint: "fal-ai/nano-banana-pro", input: { prompt, aspect_ratio: "3:2", resolution: "1K", output_format: "jpeg", num_images: 1 }, units: 1, unitsNote: "one image" },
];

console.log("balance before", await falBalance());
const out = [];
for (const row of candidates) {
  const { value, ledger } = await falCall({ endpoint: row.endpoint, input: row.input, purpose: `Part 2 style reference candidate ${row.id}`, inputSize: "text prompt only", units: row.units, unitsNote: row.unitsNote });
  const image = value.images?.[0];
  const bytes = await fetchMedia(image.url);
  const file = path.join(outDir, `style-${row.id}-raw.jpg`);
  writeFileSync(file, bytes);
  out.push({ id: row.id, endpoint: row.endpoint, seed: row.input.seed ?? null, width: image.width, height: image.height, file, usd: ledger.usd });
  console.log(row.id, row.endpoint, image.width, image.height, ledger.usd);
}
writeFileSync(path.join(outDir, "candidates.json"), JSON.stringify({ prompt, candidates: out }, null, 1) + "\n");
console.log("balance after", await falBalance());
