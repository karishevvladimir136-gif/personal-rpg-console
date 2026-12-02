// MERGE_PLAY_2 amendment 4.1: the «as shown» numbers of the style drift — each saved painting graded by the renderer's own
// function (grade.ts gradePixels, the campaign reference's mean saturation/value, strength 0.6 by default) and measured
// again. Reads <walkDir>/drift/measure.json and the raw thumbnails merge-play-2-drift.py wrote; no network.
//   node scripts/engine/merge-play-2-drift-graded.mjs <walkDir> [strength]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gradePixels, meanSatVal } from "../../src/lib/live2d/engine/grade.ts";

const [dir, strengthText = "0.6"] = process.argv.slice(2);
const strength = Number(strengthText);
const d = path.join(dir, "drift");
const rows = JSON.parse(readFileSync(path.join(d, "measure.json"), "utf8"));
const ref = rows.find((row) => row.role === "reference");
const read = (file) => { const [w, h] = readFileSync(path.join(d, `${file}.size`), "utf8").split(" ").map(Number); return { rgba: new Uint8Array(readFileSync(path.join(d, `${file}.rgba`))), w, h }; };
const target = (() => { const r = read(ref.file); return meanSatVal(r.rgba, r.w, r.h); })();
for (const row of rows) {
  if (row === ref) continue;
  const p = read(row.file);
  const graded = gradePixels(p.rgba, p.w, p.h, { saturation: target.saturation, value: target.value, strength });
  const m = meanSatVal(graded, p.w, p.h);
  Object.assign(row, { shownSat: Number(m.saturation.toFixed(3)), shownVal: Number(m.value.toFixed(3)),
    shownDsat: Number(Math.abs(m.saturation - target.saturation).toFixed(3)), shownDval: Number(Math.abs(m.value - target.value).toFixed(3)) });
}
writeFileSync(path.join(d, "measure.json"), JSON.stringify(rows, null, 1));
const lines = [`| picture | painter | place | abs dsat raw | abs dval raw | abs dsat as shown (${strength}) | abs dval as shown (${strength}) |`, "|---|---|---|---|---|---|---|",
  ...rows.filter((row) => row !== ref).map((row) => `| ${row.role}${row.detail ? " (detail)" : ""} | ${row.model ?? "—"} | ${row.place ?? "—"} | ${row.dsat} | ${row.dval} | ${row.shownDsat} | ${row.shownDval} |`)];
writeFileSync(path.join(d, "measure.md"), `reference: sat ${ref.sat}, val ${ref.val}\n\n${lines.join("\n")}\n`);
console.log(lines.join("\n"));
