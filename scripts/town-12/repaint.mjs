#!/usr/bin/env node
// TOWN_12 Part 4 item 6: deepseek-week repainted, once ($0.15). ENGINE_TOWN_0's painting of deepseek-week zoomed in and
// moved its places (its report: «deepseek-week zoomed in»), so its figures stand off the painted buildings. The same call
// as ENGINE_TOWN_0's (scripts/engine-town/paint.mjs `townPrompt`, the same sketch, style reference and look words: nothing
// changed in the prompt), sent once more; the first painting is kept beside it (`deepseek-week-painting-v1.jpg`). Map mode
// stays its faithful view. Paid through scripts/engine/fal-ledger.mjs (imported, not edited) on this stage's own fal ledger
// (docs/runs/town-12/fal-ledger.json), guard $0.30. FAL_KEY in this process only:
//   node scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY -- node scripts/town-12/repaint.mjs
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { configureLedger, dataUri, falBalance, falCall, fetchMedia, readLedger } from "../engine/fal-ledger.mjs";
import { STYLE, townPrompt } from "../engine-town/paint.mjs";

export const FAL_LEDGER = "docs/runs/town-12/fal-ledger.json";
const WORLD = "deepseek-week";
const SKETCH = `docs/runs/engine-town-0/sketch/${WORLD}-sketch.png`;
const FILE = `public/preview/town/${WORLD}-painting.jpg`;
const V1 = `public/preview/town/${WORLD}-painting-v1.jpg`;
const RESULT = "docs/runs/town-12/repaint.json";

if (process.argv[1] && process.argv[1].endsWith("repaint.mjs")) {
  if (existsSync(RESULT)) {
    console.log("already repainted:", readFileSync(RESULT, "utf8").slice(0, 200));
  } else {
    configureLedger({ ledger: FAL_LEDGER, ceiling: 0.5, guard: 0.3 });
    const before = await falBalance();
    console.log("fal balance before:", before);
    if (typeof before === "number" && before < 1) throw new Error(`fal balance ${before} under 1 USD: nothing sent`);
    if (!existsSync(V1)) copyFileSync(FILE, V1);
    const prompt = townPrompt(WORLD);
    const input = { prompt, image_urls: [dataUri(readFileSync(SKETCH), "image/png"), dataUri(readFileSync(STYLE), "image/jpeg")], aspect_ratio: "16:9", resolution: "1K", output_format: "jpeg", num_images: 1 };
    const { value, ledger } = await falCall({ endpoint: "fal-ai/nano-banana-pro/edit", input, purpose: `TOWN_12 Part 4: ${WORLD} repainted (ENGINE_TOWN_0's call again)`, units: 1, unitsNote: "one image (1K, the standard rate)",
      inputSize: `${WORLD}-sketch.png 1280×720 + style.jpg; out 1K 16:9` });
    const image = value.images[0];
    writeFileSync(FILE, await fetchMedia(image.url));
    const after = await falBalance();
    writeFileSync(RESULT, `${JSON.stringify({ world: WORLD, endpoint: "fal-ai/nano-banana-pro/edit", file: FILE, kept: V1, sketch: SKETCH, style: STYLE, width: image.width, height: image.height, usd: ledger.usd, seconds: ledger.seconds,
      falBalanceBefore: before, falBalanceAfter: after, ledgerTotal: readLedger().reduce((s, r) => s + (r.usd ?? 0), 0), prompt, at: new Date().toISOString() }, null, 1)}\n`);
    console.log("repainted", WORLD, image.width, image.height, ledger.usd, "fal balance", before, "→", after);
  }
}
