// ENGINE_2D_2 Part 3: read the sketches out of the preview page (/preview/live2d/sketch)
// — each at its art resolution (320 × 192) with the positions of its things — and
// write them with a 1280 × 720 copy for the image models (nearest ×4, then eased to
// 16:9; positions are fractions of the picture, so they hold). No network beyond the
// local preview server; nothing paid.
//   node scripts/engine/engine-2d-2-sketches.mjs <base-url> <out-dir>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
// ENGINE_2D_3A: a third argument picks the page's set (`3a`); a map's ticked copy is written beside it as
// <id>-sketch-ticks-320.png with the read-back (readback.json).
const [base = "http://127.0.0.1:3107", outDir = "docs/runs/engine-2d-2/sketch", set = ""] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto(`${base}/preview/live2d/sketch?lang=en${set ? `&set=${set}` : ""}`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("main[data-sketches]:not([data-sketches=''])", { timeout: 600_000 });
const rows = JSON.parse(await page.$eval("#sketch-data", (node) => node.textContent));
await page.screenshot({ path: path.join(outDir, "sketch-page.png"), fullPage: true });
await browser.close();
const positions = {}, marks = {}, readback = {};
for (const row of rows) {
  const file = path.join(outDir, `${row.id}-sketch-320.png`);
  writeFileSync(file, Buffer.from(row.png.split(",")[1], "base64"));
  const big = path.join(outDir, `${row.id}-sketch.png`);
  const done = spawnSync("python3", ["-I", "-c", `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
im = im.resize((im.width * 4, im.height * 4), Image.NEAREST).resize((1280, 720), Image.LANCZOS)
im.save(sys.argv[2])
`, file, big], { encoding: "utf8" });
  if (done.status !== 0) throw new Error(done.stderr);
  positions[row.id] = { kind: row.kind, positions: row.positions };
  if (row.marks) marks[row.id] = { title: row.title, marks: row.marks };
  if (row.pngTicks) { writeFileSync(path.join(outDir, `${row.id}-sketch-ticks-320.png`), Buffer.from(row.pngTicks.split(",")[1], "base64")); readback[row.id] = row.readback; }
  console.log(row.id, Object.keys(row.positions).length);
}
writeFileSync(path.join(outDir, "positions.json"), JSON.stringify(positions, null, 1) + "\n");
writeFileSync(path.join(outDir, "marks.json"), JSON.stringify(marks, null, 1) + "\n");
if (Object.keys(readback).length) writeFileSync(path.join(outDir, "readback.json"), JSON.stringify(readback, null, 1) + "\n");
