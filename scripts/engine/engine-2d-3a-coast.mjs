// ENGINE_2D_3A Part 3 item 9: the fresh coast campaign's look — three candidates drawn from the owner-style words with the
// wizard's own prompt (src/lib/visual-frame/look.ts) on FLUX.2 [pro], each a ledger line; written to
// public/preview/live2d/coast/look-{a,b,c}.jpg (the wizard preview's fixture too). A candidate that exists is not drawn
// again. The session picks one as the coast's style picture (style.jpg) by eye, and says why in the report.
//   FAL_KEY=… node scripts/engine/engine-2d-3a-coast.mjs look
//   node scripts/engine/engine-2d-3a-coast.mjs pick <a|b|c>
import { copyFileSync, existsSync, writeFileSync } from "node:fs";
import { falCall, fetchMedia } from "./engine-2d-3a-ledger.mjs";
import { LOOK_FIXTURE_WORDS, LOOK_MODEL, LOOK_SEEDS, lookPrompt } from "../../src/lib/visual-frame/look.ts";

const DIR = "public/preview/live2d/coast";
export const COAST_WORDS = LOOK_FIXTURE_WORDS;
const [command, arg] = process.argv.slice(2);
if (command === "look") {
  for (const [i, key] of ["a", "b", "c"].entries()) {
    const file = `${DIR}/look-${key}.jpg`;
    if (existsSync(file)) { console.log("exists", file); continue; }
    const input = { prompt: lookPrompt(COAST_WORDS), image_size: "landscape_16_9", output_format: "jpeg", safety_tolerance: "2", enable_safety_checker: true, seed: LOOK_SEEDS[i] };
    const { value, ledger } = await falCall({ endpoint: LOOK_MODEL, input, purpose: `Part 3 the coast's look, candidate ${key} (the wizard's prompt)`, inputSize: `${COAST_WORDS.length} chars of words; out 1024×576`,
      units: 1, unitsNote: "1024 × 576 = 0.56 MP, under one megapixel" });
    writeFileSync(file, await fetchMedia(value.images[0].url));
    console.log("drawn", file, value.images[0].width, value.images[0].height, ledger.usd);
  }
} else if (command === "pick") {
  copyFileSync(`${DIR}/look-${arg}.jpg`, `${DIR}/style.jpg`);
  console.log("style.jpg = look", arg);
}
