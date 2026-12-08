// NANO3_PROBE_1 Part A step 4: the masked pass, prepared with no key. For each painting of the comparison that lost a
// thing (the eye's verdicts in a/eye.json), a binary PNG mask the size of the painting — white at the ruler's square of
// each lost thing, black elsewhere — and the prompt that names each thing for its square. Writes a/masks.json.
//   node scripts/eval/nano3/masks.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { sheetOf } from "../../engine/engine-2d-3a-sheets.mjs";

const OUT = "docs/runs/nano3-probe-1";
const eye = JSON.parse(readFileSync(`${OUT}/a/eye.json`, "utf8"));
const prompts = JSON.parse(readFileSync(`${OUT}/prompts.json`, "utf8"));
const BASES = {
  sunburst: (id) => `public/preview/live2d/greywater/3c/${id}-B-gpt.jpg`,
  nanopro: (id) => `public/preview/live2d/greywater/3c/${id}-B-nano.jpg`,
};
const where = ({ x, y }) => `${x < 0.34 ? "left" : x < 0.67 ? "middle" : "right"}, ${y < 0.34 ? "back" : y < 0.67 ? "middle" : "front"}`;
const positions = JSON.parse(readFileSync("docs/runs/engine-2d-3a/sketch/positions.json", "utf8"));
const masks = {};
for (const [id, verdicts] of Object.entries(eye.places)) {
  if (id === "town-greywater") continue;
  const things = prompts.b[id].things;
  const { sheet } = sheetOf(id);
  for (const painter of Object.keys(BASES)) {
    const letters = verdicts[painter];
    const lost = things.filter((_row, i) => letters[i] !== "y");
    if (!lost.length) continue;
    const base = BASES[painter](id);
    const mask = `${OUT}/a/mask-${id}-${painter}.png`;
    const done = spawnSync("python3", ["-I", "scripts/eval/nano3/sheets.py", "maskcells", id, base, mask, JSON.stringify(lost.map((row) => row.key))], { encoding: "utf8" });
    if (done.status !== 0) throw new Error(done.stderr);
    const words = lost.map((row) => {
      const feature = sheet.features.find((f) => f.key === row.key);
      return `${row.label}${feature?.description ? ` (${feature.description.replace(/\.$/, "")})` : ""} — ${where(positions[id].positions[row.key])}`;
    });
    masks[`${id}-${painter}`] = {
      place: id, painter, base, mask, sketch: prompts.a[id].references[0], lost: lost.map((row) => row.key),
      prompt: [
        "Image 1 is a finished painting of one place in a fantasy role-playing game; Image 2 is the flat layout sketch it was painted from.",
        `Edit only the white area of the mask: ${lost.length === 1 ? "one square" : `${lost.length} squares`}, each at the place the sketch gives one thing. In each square paint that thing as a real thing in the painting's own style, light and perspective, at about the size the sketch gives it: ${words.join("; ")}.`,
        "Whatever stands in those squares now and is not that thing goes. Blend the edges into the painting. Change nothing outside the white area.",
        "No people, no text, no letters, no labels, no signature, no frame, no border.",
      ].join("\n"),
    };
  }
}
writeFileSync(`${OUT}/a/masks.json`, JSON.stringify(masks, null, 1) + "\n");
console.log(Object.entries(masks).map(([k, v]) => `${k}: ${v.lost.join(",")}`).join("\n"));
