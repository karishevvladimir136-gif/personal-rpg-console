// TOWN_SEED_1 Part 3: the painting over the plan, on the four synthetic settlements (≤ $2; about eight paintings on the
// cheap painter). For each town: the plan's render at 16 px a tile (1280 × 768, the map style) is the structure image, the
// prompt is the app's own (town-plan-paint.ts: the theme and the town's places only), the painter is fal's Z-Image Turbo
// image-to-image at the strength given; then the check (drift.mjs): every lot looked for in the painting (a stop moved more
// than two ruler squares is a fail) and the water against the plan's. Every paid call goes through the stage's ledger
// (scripts/engine/fal-ledger.mjs: the licence line on record before the first call; the guard at $2).
//   FAL_KEY in this one process only (mapped by name from the cloud environment; never printed):
//   node scripts/town-seed-1/paint.mjs --towns=port --strength=0.5 [--tag=probe] [--analyse] (re-check the saved paintings, $0)
// Part 4: --records=<file> --label=proof paints the settlement the party stands in, from the proof's records (proof.mjs).
// MERGE_ROUND_2 decision 11: the app now paints the plan on Seedream 5.5 (town-plan-paint.ts PLAN_PAINTER); this stage
// script stays on the painter it measured, Z-Image Turbo (ZIMAGE_PLAN_PAINTER), to re-run or re-check its own record.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { configureLedger, falCall, fetchMedia, dataUri, ledgerTotal, Stop } from "../engine/fal-ledger.mjs";
import { townSeedSnapshot } from "../../src/lib/ui/preview/town-seed-1-snapshot.ts";
import { townPlanOf } from "../../src/lib/live2d/engine/town-plan-records.ts";
import { currentSettlement } from "../../src/lib/gameplay/dm-loop/town-detail.ts";
import { rasterTownPlan } from "../../src/lib/live2d/engine/town-plan-raster.ts";
import { ZIMAGE_PLAN_PAINTER as PLAN_PAINTER, zImagePlanBody as planPaintBody, planPaintPrompt, planPaintSeed } from "../../src/lib/live2d/engine/town-plan-paint.ts";
import { encodeRgbaPng } from "../../src/lib/server/media/png-encode.ts";
import { decodePng } from "./png.mjs";
import { joinPictures, markedHalf, planDrift } from "./drift.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const recordsFile = flag("records", "");
const towns = recordsFile ? [flag("label", "proof")] : flag("towns", "village,market,port,industrial").split(",");
const strength = Number(flag("strength", String(PLAN_PAINTER.strength)));
const tag = flag("tag", "");
const analyse = process.argv.includes("--analyse");
const out = path.resolve(root, "docs/runs/town-seed-1/paintings");
const raw = path.resolve(root, flag("raw", "/tmp/town-seed-1-raw"));
mkdirSync(out, { recursive: true }); mkdirSync(raw, { recursive: true });
configureLedger({ ledger: path.resolve(root, "docs/runs/town-seed-1-ledger.json"), ceiling: 3, guard: 2, lock: true });
const resultsFile = path.join(out, "results.json");
const results = existsSync(resultsFile) ? JSON.parse(readFileSync(resultsFile, "utf8")) : [];

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch();
const page = await browser.newPage();
/** A PNG as a JPEG (the browser's encoder; the repository keeps JPEGs). */
const jpeg = async (png, quality = 0.88) => Buffer.from((await page.evaluate(async ({ uri, quality }) => {
  const image = new Image(); image.src = uri; await image.decode();
  const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  canvas.getContext("2d").drawImage(image, 0, 0);
  return canvas.toDataURL("image/jpeg", quality);
}, { uri: dataUri(png, "image/png"), quality })).split(",")[1], "base64");

/** The proof's records: the settlement the party stands in. */
function fromRecords(file) {
  const { snapshot } = JSON.parse(readFileSync(path.resolve(root, file), "utf8"));
  const settlement = currentSettlement(snapshot);
  if (!settlement) throw new Error(`${file}: the party stands in no seeded settlement`);
  return { snapshot, settlementId: settlement.id };
}
const sheets = [];
try {
  for (const key of towns) {
    const { snapshot, settlementId } = recordsFile ? fromRecords(recordsFile) : townSeedSnapshot(key);
    const plan = townPlanOf(snapshot, settlementId);
    const structure = rasterTownPlan(plan, { px: PLAN_PAINTER.px, style: "map" });
    const structurePng = encodeRgbaPng(structure.width, structure.height, structure.data);
    writeFileSync(path.join(out, `${key}-plan.jpg`), await jpeg(structurePng));
    const name = `${key}-s${strength}${tag ? `-${tag}` : ""}`;
    const rawFile = path.join(raw, `${name}.png`);
    const prompt = planPaintPrompt({ plan });
    let ledger = null;
    if (!analyse) {
      const input = planPaintBody({ prompt, imageUrl: dataUri(structurePng, "image/png"), width: structure.width, height: structure.height, seed: planPaintSeed(`${key}:${strength}`), strength });
      const result = await falCall({ endpoint: PLAN_PAINTER.endpoint, input, purpose: `TOWN_SEED_1 Part 3: ${key} painted over its plan at strength ${strength}${tag ? ` (${tag})` : ""}`,
        inputSize: `${structure.width}×${structure.height} plan render`, units: 2, unitsNote: "1 MP in, 1 MP out, counted high" });
      ledger = result.ledger;
      writeFileSync(rawFile, await fetchMedia(result.value.images[0].url));
    }
    if (!existsSync(rawFile)) { console.log(`${name}: no painting saved`); continue; }
    const bytes = readFileSync(rawFile);
    const painting = decodePng(bytes);
    writeFileSync(path.join(out, `${name}.jpg`), await jpeg(bytes));
    const drift = planDrift(plan, painting);
    const row = { at: new Date().toISOString(), town: key, theme: plan.theme, strength, tag, painting: `docs/runs/town-seed-1/paintings/${name}.jpg`, size: [painting.width, painting.height],
      usd: ledger?.usd ?? null, requestId: ledger?.requestId ?? null, moved: drift.moved, unclear: drift.unclear, water: drift.water, pass: drift.pass,
      lots: drift.lots.map((lot) => ({ name: lot.name, cell: `${lot.cell.x},${lot.cell.y}`, verdict: lot.verdict, tiles: lot.moved.tiles, match: lot.match })) };
    results.push(row);
    writeFileSync(resultsFile, `${JSON.stringify(results, null, 1)}\n`);
    console.log(`${name}: ${drift.pass ? "PASS" : "FAIL"} — moved ${drift.moved}, unclear ${drift.unclear}, water ${JSON.stringify(drift.water)}${ledger ? `, $${ledger.usd} (total $${ledger.total})` : ""}`);
    for (const lot of drift.lots) console.log(`   ${lot.verdict.padEnd(7)} ${lot.name} (${lot.cell.x},${lot.cell.y}) by ${lot.moved.tiles.x},${lot.moved.tiles.y} tiles, match ${lot.match}`);
    sheets.push(joinPictures([markedHalf(structure, plan, null), markedHalf(painting, plan, drift)], true));
  }
  if (sheets.length) {
    const sheet = joinPictures(sheets, false);
    writeFileSync(path.join(out, `contact-sheet-s${strength}${tag ? `-${tag}` : ""}.jpg`), await jpeg(encodeRgbaPng(sheet.width, sheet.height, sheet.data), 0.86));
  }
} catch (error) {
  console.error(error instanceof Stop ? `STOP: ${error.message}` : error);
  process.exitCode = 1;
} finally {
  await browser.close();
  console.log(`ledger total $${ledgerTotal()}`);
}
