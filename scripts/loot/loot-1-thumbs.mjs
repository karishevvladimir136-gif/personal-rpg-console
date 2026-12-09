// LOOT_1 Part 4 item 12: three found things' own pictures — the «gained» card's thumb (src/lib/loot/gained.ts) and the
// inventory's cell show the item's picture. Drawn on fal through the app's own adapter (generateFalImage, the item
// framing of falSubjectPrompt, FLUX.2 [pro] square: $0.03 each at its list price), from the thing's line on the ledger
// (docs/runs/loot-1/mine-ledger.json, the paid seeding's things). The part's cap ($0.5) is checked before each picture.
// Paid process (the only one): the fal key by name (APP_FAL_KEY), never printed; the door preload writes each submission
// to the stage's ledger and stops at its guard.
//   MERGE_PLAY_2_LEDGER=<file> MERGE_PLAY_2_GUARD_USD=4 node --import ./scripts/engine/merge-play-2-door.mjs scripts/loot/loot-1-thumbs.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { falImagePriceUsdMicros, falSubjectPrompt, generateFalImage } from "../../src/lib/visual-frame/fal-image.ts";

const OUT = "docs/runs/loot-1/pictures";
const CAP = 0.5;
const MODEL = "fal-ai/flux-2-pro";
const STYLE = "ink and wash with watercolour, muted earth tones, a lantern's warm light";
const KEYS = (process.argv.find((arg) => arg.startsWith("--keys="))?.slice(7) ?? "undertow,marens-oilskin,winze-ring").split(",");
const key = process.env.APP_FAL_KEY || process.env.FAL_KEY || "";
if (!key) { console.log("not configured: the fal key is missing (by name: APP_FAL_KEY)"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const ledger = JSON.parse(readFileSync("docs/runs/loot-1/mine-ledger.json", "utf8"));
const summary = { stage: "LOOT_1 Part 4 item 12", model: MODEL, style: STYLE, cap: CAP, pictures: [] };
let spent = 0;
for (const thingKey of KEYS) {
  const thing = ledger.things.find((row) => row.key === thingKey);
  if (!thing) { summary.pictures.push({ key: thingKey, status: "not on the ledger" }); continue; }
  const price = falImagePriceUsdMicros(MODEL, 1024, 1024) / 1e6;
  if (spent + price > CAP) { summary.pictures.push({ key: thingKey, status: "skipped: the cap" }); continue; }
  const prompt = falSubjectPrompt({ composition: "item", name: thing.name, description: thing.line, style: STYLE });
  try {
    const made = await generateFalImage(key, { model: MODEL, prompt, size: "square_hd", format: "jpeg" }, { timeoutMs: 180_000 });
    spent += made.priceUsdMicros / 1e6;
    writeFileSync(`${OUT}/${thingKey}.jpg`, made.bytes);
    summary.pictures.push({ key: thingKey, name: thing.name, status: "drawn", file: `${OUT}/${thingKey}.jpg`, width: made.width, height: made.height, priceUsd: made.priceUsdMicros / 1e6, elapsedMs: made.elapsedMs, prompt });
    console.log(`${thing.name}: drawn, $${(made.priceUsdMicros / 1e6).toFixed(3)}, ${(made.elapsedMs / 1000).toFixed(1)} s`);
  } catch (error) {
    summary.pictures.push({ key: thingKey, name: thing.name, status: `failed: ${String(error?.code ?? error?.message ?? error).slice(0, 160)}` });
    console.log(`${thing.name}: failed`);
  }
}
summary.spentUsd = Number(spent.toFixed(4));
writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
console.log(`spent $${summary.spentUsd} of $${CAP}`);
