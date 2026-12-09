// PLAY_4_LANDING_1 Part 3 ($0, no model is called): TOWN_SEED_1's Z-Image paintings and MERGE_ROUND_2's Seedream port
// re-scored for water — the old score (each tile sorted by the nearer of the plan's two mean colours, water and land) beside
// the app's new one (town-plan-drift.ts: by hue, the colour's blue lean against the plan's water mask) — with every plan
// against itself. The paintings are the JPEG copies kept in docs/runs (TOWN_SEED_1 and MERGE_ROUND_2 scored the painter's
// own PNG, so the old score here can differ from theirs in the last digit). Writes docs/runs/play-4-landing-1/water/.
//   node scripts/play-4-landing-1/water-rescore.mjs
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { townSeedSnapshot } from "../../src/lib/ui/preview/town-seed-1-snapshot.ts";
import { townPlanOf } from "../../src/lib/live2d/engine/town-plan-records.ts";
import { rasterTownPlan } from "../../src/lib/live2d/engine/town-plan-raster.ts";
import { ART, planDrift, toArt } from "../../src/lib/live2d/engine/town-plan-drift.ts";
import { TILE } from "../../src/lib/live2d/engine/town-plan.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OUT = path.join(ROOT, "docs/runs/play-4-landing-1/water");
const sharp = createRequire(createRequire(path.join(ROOT, "package.json")).resolve("next/package.json"))("sharp");
const TS = "docs/runs/town-seed-1/paintings";
// TOWN_SEED_1's four towns as its report ends them (strength 0.5, prompt v2), its other paintings, and the Seedream port
const PAINTINGS = [
  ...["port", "village", "market", "industrial"].map((town) => ({ town, painter: "Z-Image Turbo", file: `${TS}/${town}-s0.5-v2.jpg`, final: true })),
  ...["port-s0.3-probe", "port-s0.5-probe", "port-s0.6-probe", "port-s0.7-probe", "port-s0.55", "port-s0.55-v2", "village-s0.55", "village-s0.55-v2", "market-s0.55", "industrial-s0.55"]
    .map((name) => ({ town: name.split("-")[0], painter: "Z-Image Turbo", file: `${TS}/${name}.jpg`, final: false })),
  { town: "port", painter: "Seedream 5.5 edit", file: "docs/runs/merge-round-2/painter/town-port-seedream.jpg", final: true },
];

const planOf = (town) => { const { snapshot, settlementId } = townSeedSnapshot(town); return townPlanOf(snapshot, settlementId); };
const read = async (file) => { const { data, info } = await sharp(readFileSync(path.join(ROOT, file))).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, data }; };
const wetTile = (c) => c === TILE.water || c === TILE.basin;
function tiles(plan, picture) {
  const rgb = toArt(picture), out = [];
  for (let y = 0; y < plan.rows; y++) for (let x = 0; x < plan.cols; x++) {
    let r = 0, g = 0, b = 0;
    for (let yy = y * 4; yy < y * 4 + 4; yy++) for (let xx = x * 4; xx < x * 4 + 4; xx++) { const o = (yy * ART.width + xx) * 3; r += rgb[o]; g += rgb[o + 1]; b += rgb[o + 2]; }
    out.push({ x, y, wet: wetTile(plan.tiles[y][x]), m: [r / 16, g / 16, b / 16] });
  }
  return out;
}
/** The old score (TOWN_SEED_1 to MERGE_ROUND_2): the nearer of the two mean colours. Kept here for the table only. */
function oldWater(cells) {
  const mean = (list) => [0, 1, 2].map((k) => list.reduce((s, c) => s + c.m[k], 0) / list.length);
  const mw = mean(cells.filter((c) => c.wet)), md = mean(cells.filter((c) => !c.wet));
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const painted = cells.map((c) => d(c.m, mw) < d(c.m, md));
  return { painted, ...score(cells, painted) };
}
function score(cells, painted) {
  let both = 0, planOnly = 0, paintOnly = 0;
  cells.forEach((c, i) => { if (c.wet && painted[i]) both++; else if (c.wet) planOnly++; else if (painted[i]) paintOnly++; });
  const r = (v) => Math.round(v * 1000) / 1000;
  return { kept: r(both / (both + planOnly)), extra: r(paintOnly / Math.max(1, both + paintOnly)), iou: r(both / (both + planOnly + paintOnly)) };
}
/** Where a score finds water, over the painting dimmed: blue where it agrees with the plan, red the plan's water it missed,
 * yellow water it found where the plan has land. 640 × 384. */
function overlay(picture, plan, cells, painted) {
  const W = 640, H = 384, out = Buffer.alloc(W * H * 3), sx = picture.width / W, sy = picture.height / H, k = W / plan.cols;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (Math.floor(y * sy) * picture.width + Math.floor(x * sx)) * 4, o = (y * W + x) * 3;
    const cell = cells[Math.floor(y / k) * plan.cols + Math.floor(x / k)], p = painted[Math.floor(y / k) * plan.cols + Math.floor(x / k)];
    const tint = cell.wet && p ? [40, 120, 255] : cell.wet ? [235, 50, 40] : p ? [255, 215, 0] : null;
    for (let c = 0; c < 3; c++) out[o + c] = tint ? Math.round(picture.data[i + c] * 0.45 + tint[c] * 0.55) : Math.round(picture.data[i + c] * 0.7);
  }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } });
}

mkdirSync(OUT, { recursive: true });
const rows = [];
for (const town of ["port", "village", "market", "industrial"]) {
  const plan = planOf(town), self = rasterTownPlan(plan, { px: 16, style: "map" }), cells = tiles(plan, self);
  const now = planDrift(plan, self).water;
  rows.push({ town, painter: "the plan itself", file: null, final: true, old: cells.some((c) => c.wet) ? score(cells, oldWater(cells).painted) : null, new: now, pass: { old: null, new: null } });
}
for (const row of PAINTINGS) {
  const plan = planOf(row.town), picture = await read(row.file), cells = tiles(plan, picture), drift = planDrift(plan, picture);
  const old = cells.some((c) => c.wet) ? oldWater(cells) : null;
  rows.push({ ...row, old: old && { kept: old.kept, extra: old.extra, iou: old.iou }, new: drift.water, moved: drift.moved,
    pass: { old: drift.moved === 0 && (!old || old.iou >= 0.6), new: drift.pass } });
  if (row.painter.startsWith("Seedream") && old) {
    const { painted } = await import("../../src/lib/live2d/engine/town-plan-drift.ts").then(({ waterTiles }) => waterTiles(cells.map((c) => c.m), cells.map((c) => c.wet)));
    const before = await overlay(picture, plan, cells, old.painted).png().toBuffer(), after = await overlay(picture, plan, cells, painted).png().toBuffer();
    await sharp({ create: { width: 1290, height: 384, channels: 3, background: { r: 255, g: 255, b: 255 } } })
      .composite([{ input: before, left: 0, top: 0 }, { input: after, left: 650, top: 0 }]).jpeg({ quality: 86 }).toFile(path.join(OUT, "seedream-port-water-before-after.jpg"));
  }
}
writeFileSync(path.join(OUT, "rescore.json"), JSON.stringify({ at: new Date().toISOString(), floor: 0.6, rows }, null, 1) + "\n");
const f = (w, k) => (w ? w[k].toFixed(3) : "—");
const lines = ["| town | painter | painting | water IoU old → new | kept old → new | extra old → new | stops moved | verdict old → new |", "|---|---|---|---|---|---|---|---|"];
for (const r of rows) lines.push(`| ${r.town} | ${r.painter} | ${r.file ? path.basename(r.file) : "plan render"}${r.final ? "" : " (earlier)"} | ${f(r.old, "iou")} → ${f(r.new, "iou")} | ${f(r.old, "kept")} → ${f(r.new, "kept")} | ${f(r.old, "extra")} → ${f(r.new, "extra")} | ${r.moved ?? "—"} | ${r.pass.old === null ? "—" : `${r.pass.old ? "pass" : "FAIL"} → ${r.pass.new ? "pass" : "FAIL"}`} |`);
writeFileSync(path.join(OUT, "rescore.md"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
