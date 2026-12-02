// ENGINE_2D_3B Part 1: read the battle sketches out of the preview page
// (/preview/live2d/sketch?kind=battle) — each field at 64 pixels a cell with its
// things, its features' cell lists as the pixels show them, and where the field sits
// in the padded picture a painter is sent. Writes <out>/<fight>-sketch.png (the field),
// <out>/<fight>-sketch-padded.png (padded with the ground colour to a supported aspect)
// and <out>/fields.json. No network beyond the local preview server; nothing paid.
//   node scripts/engine/engine-2d-3b-sketches.mjs <base-url> <out-dir>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3107", outDir = "docs/runs/engine-2d-3b/sketch"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto(`${base}/preview/live2d/sketch?kind=battle&lang=en`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("main[data-sketches]:not([data-sketches=''])", { timeout: 300_000 });
const rows = JSON.parse(await page.$eval("#sketch-data", (node) => node.textContent));
await page.screenshot({ path: path.join(outDir, "sketch-page.jpg"), type: "jpeg", quality: 80, fullPage: true });
await browser.close();
const fields = {};
for (const row of rows) {
  const file = path.join(outDir, `${row.id}-sketch.png`), padded = path.join(outDir, `${row.id}-sketch-padded.png`);
  writeFileSync(file, Buffer.from(row.png.split(",")[1], "base64"));
  const done = spawnSync("python3", ["-I", "scripts/engine/engine-2d-3b-tools.py", "pad", file, padded, JSON.stringify(row.frame)], { encoding: "utf8" });
  if (done.status !== 0) throw new Error(done.stderr);
  fields[row.id] = { ...row, sketch: file, padded };
  delete fields[row.id].png;
  console.log(row.id, `${row.cols}×${row.rows}`, `${row.things.length} things`, `frame ${row.frame.aspect} ${row.frame.width}×${row.frame.height}`, row.readbackOk ? "readback ok" : `READBACK DIFFERS ${JSON.stringify(row.features.filter((f) => !f.ok).map((f) => [f.feature, f.hidden]))}`);
}
writeFileSync(path.join(outDir, "fields.json"), JSON.stringify(fields, null, 1) + "\n");
