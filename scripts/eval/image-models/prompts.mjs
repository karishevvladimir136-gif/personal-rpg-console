// IMAGE_MODELS_PROBE_1: the prompts and the plan, made with no key (run through clean.sh). Writes
// docs/runs/image-models-probe-1/prompts.json:
//   places[id]: the place's name, its things (key, label, what it is, the sketch's point), the sketch and the style picture;
//   a[id]: Part A — exactly ENGINE_2D_3C's route for that place (scenes: Way B's prompt, the sketch + the style picture;
//          the map: Part 2's route, the ticked sketch + the style picture), the same for every model.
//   node scripts/eval/image-models/prompts.mjs
import path from "node:path";
import { promptB } from "../../engine/engine-2d-3c.mjs";
import { rulerThings } from "../../engine/engine-2d-2-measure.mjs";
import { paintPrompt3, STYLE_WORDS } from "../../engine/engine-2d-2-paint.mjs";
import { sheetOf } from "../../engine/engine-2d-3a-sheets.mjs";
import { OUT, readJson, writeJson } from "./ledger.mjs";

export const SKETCH_3A = "docs/runs/engine-2d-3a/sketch";
export const STYLE = "public/preview/live2d/greywater/style.jpg";
/** The six of the twelve: 3C's five scenes (Way B: 35 things, the bar) and Vell's Reach (3C's map with the most places). */
export const PLACES = ["mine", "village", "road", "inn", "hall", "town-reach"];
/** 3C's paintings of the same places: Sunburst 2.5 (Way B / the map route) and Nano Banana Pro (Way B / 3A's map v2). */
export const THREE_C = {
  mine: { sunburst: "docs/runs/engine-2d-3c/paint/mine-b-gpt.jpg", nanoPro: "docs/runs/engine-2d-3c/paint/mine-b-nano.jpg" },
  village: { sunburst: "docs/runs/engine-2d-3c/paint/village-b-gpt.jpg", nanoPro: "docs/runs/engine-2d-3c/paint/village-b-nano.jpg" },
  road: { sunburst: "docs/runs/engine-2d-3c/paint/road-b-gpt.jpg", nanoPro: "docs/runs/engine-2d-3c/paint/road-b-nano.jpg" },
  inn: { sunburst: "docs/runs/engine-2d-3c/paint/inn-b-gpt.jpg", nanoPro: "docs/runs/engine-2d-3c/paint/inn-b-nano.jpg" },
  hall: { sunburst: "docs/runs/engine-2d-3c/paint/hall-b-gpt.jpg", nanoPro: "docs/runs/engine-2d-3c/paint/hall-b-nano.jpg" },
  "town-reach": { sunburst: "docs/runs/engine-2d-3c/paint/town-reach-gpt.jpg", nanoPro: "docs/runs/engine-2d-3a/paint/town-reach-nano-v2.jpg" },
};

const out = readJson(`${OUT}/prompts.json`, {});
out.places = {};
out.a = {};
for (const id of PLACES) {
  const map = id.startsWith("town") || id === "region";
  const { place, things } = await rulerThings(id, SKETCH_3A, "new");
  const sketch = path.join(SKETCH_3A, map ? `${id}-sketch-ticks.png` : `${id}-sketch.png`);
  const summary = map ? null : sheetOf(id).summary;
  out.places[id] = { id, map, name: place, summary, sketch, plainSketch: path.join(SKETCH_3A, `${id}-sketch.png`), style: STYLE, threeC: THREE_C[id],
    things: things.map((row) => ({ key: row.key, label: row.label, description: row.description, shape: row.shape, kind: row.kind ?? null, x: row.x, y: row.y })) };
  out.a[id] = { prompt: map ? await paintPrompt3(id, SKETCH_3A, { ticks: true }) : await promptB(id), references: [sketch, STYLE] };
}
// ---- Part B: three ways of marking. The prompt names the place; the marks carry the things (the boxes from the sketch's
// own pixels: sheets.py marks → b/marks/boxes.json, the markup layer, the marked sketch).
const MARKS = `${OUT}/b/marks`;
const boxes = readJson(`${MARKS}/boxes.json`, null);
if (boxes) {
  out.b = {};
  const plain = "No people, no text, no letters, no labels, no legend, no signature, no frame, no border.";
  const flux = (t) => (t.key.startsWith("6e6e") ? t.label.replace(/^the /i, "") : t.key).replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").toLowerCase();
  for (const id of PLACES) {
    const p = out.places[id];
    const view = p.map
      ? "Keep the bird's-eye view and the frame of a map seen from straight above: no horizon, no sky, no perspective; do not zoom in or crop."
      : "The camera at eye level, a three-quarter view; depth and perspective; the light from the sources in the sketch.";
    const what = p.map ? `a flat sketch of a town's map for a fantasy role-playing game — ${p.name}` : `a flat layout sketch of one place in a fantasy role-playing game — ${p.name}`;
    const style = `Turn it into a finished ${p.map ? "painted map" : "painting"} in the style of the second image (${STYLE_WORDS}).`;
    const follow = "Paint every named thing as the real thing it is, inside its box — the box's position and size are the thing's — and follow the arrows.";
    const marksSay = (layer) => (layer
      ? `The markup layer marks each thing with a red box and its name, and yellow arrows show where a road runs, a river flows or a way leads out. ${follow}`
      : `Drawn on it: a red box and its name on each thing, and yellow arrows where a road runs, a river flows or a way leads out. ${follow}`);
    const remove = "Remove every mark from the finished picture: no boxes, no names, no arrows.";
    out.b[id] = {
      markup: { prompt: [`Paint over the first image: ${what}.`, marksSay(true), style, view, remove, plain].join("\n"),
        references: [p.plainSketch, STYLE], markup: `${MARKS}/${id}-markup.png` },
      nano: { prompt: [`Paint over the first image: ${what}.`, marksSay(false), style, view, remove, plain].join("\n"),
        references: [`${MARKS}/${id}-marked.png`, STYLE] },
      flux: {
        prompt: [`Paint over image 1: ${what}.`, `In it, each thing inside its box: ${p.things.map((t) => `${t.label} <${flux(t)}>`).join(", ")}.`,
          `Paint every thing as the real thing it is, in the style of image 2 (${STYLE_WORDS}).`, view, plain].join("\n"),
        references: [p.plainSketch, STYLE],
        bounding_boxes: p.things.map((t) => { const [x0, y0, x1, y1] = boxes[id][t.key]; const r = (v) => Math.round(v * 1000) / 1000;
          return { label: flux(t), description: `${t.label}${t.description ? `: ${t.description.replace(/\.$/, "")}` : ""}`, box: { x_min: r(x0), y_min: r(y0), x_max: r(x1), y_max: r(y1) } }; }),
      },
    };
  }
}
// ---- Part C: Nano Banana 3's layer decomposition takes 3 to 6 ordered layer descriptions, layer 0 the clean background.
// The things that are architecture stay in the background; each loose thing gets its own layer (at most five).
out.c = {
  village: ["the clean square: ground, the houses and the reeve's house with its open door, the north arch, the sky",
    "the well under its shingle roof", "the greens stall with cabbages, onions and turnips", "the lamp-oil stall with its pots",
    "the oil lantern on its hook", "the crier's plank platform with its rail"],
  hall: ["the clean court: ground, the walls, the raised portcullis, the guard hatch, the wooden wall stair, the sky",
    "the brazier with glowing coals", "the unlit wall torch", "the spear rack with six spears", "the iron-bound chest"],
  inn: ["the clean taproom: floor, walls, the barred quay door, the counter, the hearth with its fire, the stairs",
    "the ale barrels", "the wheel chandelier with burning candles", "the table with a mug and a candle"],
};
writeJson(`${OUT}/prompts.json`, out);
for (const id of PLACES) console.log(id, out.places[id].name, out.places[id].things.length, "things;", out.a[id].prompt.length, "chars");
