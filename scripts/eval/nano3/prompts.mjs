// NANO3_PROBE_1: the stage's prompts, computed with no key (run with every APP_* and *_KEY removed) and written to
// docs/runs/nano3-probe-1/prompts.json for the paying process to read. Synthetic fixtures only (the Greywater set).
//   node scripts/eval/nano3/prompts.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promptB } from "../../engine/engine-2d-3c.mjs";
import { paintPrompt3 } from "../../engine/engine-2d-2-paint.mjs";
import { sheetOf } from "../../engine/engine-2d-3a-sheets.mjs";

const OUT = "docs/runs/nano3-probe-1";
const SKETCH_3A = "docs/runs/engine-2d-3a/sketch";
const STYLE = "public/preview/live2d/greywater/style.jpg";
export const SCENES = ["mine", "village", "road", "inn", "hall"];
export const MAP = "town-greywater";
export const PLACES = [...SCENES, MAP];

// ---- Part A: exactly what the painter gets today (3C's Way B — MERGE_PLAY_2 amendment 1: the sketch + the style picture +
// the depth line), and for the map 3C Part 2's route (the ticked sketch + the style picture + paintPrompt3 with ticks).
const a = {};
for (const id of SCENES) a[id] = { prompt: await promptB(id), references: [path.join(SKETCH_3A, `${id}-sketch.png`), STYLE], route: "3C Way B (promptB)" };
a[MAP] = { prompt: await paintPrompt3(MAP, SKETCH_3A, { ticks: true }), references: [path.join(SKETCH_3A, `${MAP}-sketch-ticks.png`), STYLE], route: "3C Part 2 map (paintPrompt3, ticks)" };

// ---- Part B: 3C's Sunburst paintings; the layers named from the sheet's things (Layer 0 = the background, then one layer
// per thing, at most five: the API's limit is six layers).
const positions = JSON.parse(readFileSync(path.join(SKETCH_3A, "positions.json"), "utf8"));
const marks = JSON.parse(readFileSync(path.join(SKETCH_3A, "marks.json"), "utf8"));
const b = {};
for (const id of SCENES) {
  const { sheet } = sheetOf(id);
  const things = sheet.features.filter((row) => positions[id].positions[row.key]);
  b[id] = { painting: `public/preview/live2d/greywater/3c/${id}-B-gpt.jpg`, things: things.map((row) => ({ key: row.key, label: row.label })) };
}
b[MAP] = { painting: "docs/runs/engine-2d-3c/paint/town-greywater-gpt.jpg", things: marks[MAP].marks.map((row) => ({ key: row.key, label: row.name })) };
const layerWord = (label) => `${label} — only this one thing, everything else transparent`;
for (const id of PLACES) {
  b[id].layers = ["the clean background: the place with every named thing below removed and the space behind it filled in", ...b[id].things.slice(0, 5).map((row) => layerWord(row.label))];
  b[id].layered = b[id].things.slice(0, 5).map((row) => row.key);
}

// ---- Part C: cut-outs from a record line and the campaign's style (the style picture as the one reference).
const STYLE_WORDS = "hand-painted fantasy art, muted northern palette, visible brushwork";
const token = (record) => [
  `One game token for a top-down battle map, from this record: «${record}».`,
  "Seen from directly above — a bird's-eye view, looking straight down on the top of the head and the shoulders (an animal: on its back) — the whole figure inside the picture, centred, heading towards the top of the picture, filling about three quarters of it. One figure only.",
  `Painted in the style of the reference image (${STYLE_WORDS}): its palette and brushwork only, not its scene.`,
  "A transparent background: nothing around the figure — no ground, no cast shadow, no base, no ring, no frame, no border, no text, no letters.",
].join("\n");
const prop = (record) => [
  `One prop for a top-down battle map, from this record: «${record}».`,
  "Seen from directly above — a bird's-eye view — the whole thing inside the picture, centred, filling about three quarters of it. Only this thing.",
  `Painted in the style of the reference image (${STYLE_WORDS}): its palette and brushwork only, not its scene.`,
  "A transparent background: nothing around it — no ground, no water, no cast shadow, no frame, no border, no text, no letters.",
].join("\n");
const c = {
  constable: { kind: "token", record: "Constable of Greywater — a stout watchman in a grey wool coat and a leather cap, a cudgel at his belt and a lantern in his left hand", style: STYLE },
  "dock-hand": { kind: "token", record: "Dock hand — a lean labourer in a tarred canvas smock, sleeves rolled, a boat hook over one shoulder", style: STYLE },
  wolf: { kind: "token", record: "Wolf — a grey wolf, lean, on all four legs, tail out behind", style: STYLE },
  crates: { kind: "prop", record: "A stack of crates — three wooden crates, two side by side and one on top, rope-bound", style: STYLE },
  boat: { kind: "prop", record: "A boat — a small clinker-built rowing boat with two oars shipped inside", style: STYLE },
};
for (const row of Object.values(c)) row.prompt = row.kind === "token" ? token(row.record) : prop(row.record);

// The one object edit: the stage's words, on the one painting of the synthetic fixtures with crates by the water — 3A's
// coast camp (Nano Pro; 3C's coast sketch pins «crates» at 0.775, 0.458). No Greywater picture has crates at the water.
// `box` = the three crates by eye (fractions of the picture) with a small margin: the diff counts inside and outside it.
const edit = {
  painting: "docs/runs/engine-2d-3a/coast/paint/coast-camp-nano.jpg",
  prompt: "the three crates at the water's edge are gone; scraped squares where they stood",
  box: [0.65, 0.49, 0.85, 0.73],
};

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/prompts.json`, JSON.stringify({ a, b, c, edit }, null, 1) + "\n");
console.log("prompts", Object.keys(a).join(" "), "|", Object.keys(b).join(" "), "|", Object.keys(c).join(" "));
