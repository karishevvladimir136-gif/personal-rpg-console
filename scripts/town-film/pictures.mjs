// TOWN_FILM_1 Part 2: the pure parts of the films' pictures — the prompts (ENGINE_TOWN_0's town prompt, the citizens',
// the inserts', the title's), our own cut of a painted figure (tokenEdge, then the clear margin trimmed) with its limits,
// and the box over a place for a protected place state. No network, no key; scripts/town-film/paint.mjs makes the calls.
import { mapThingWords } from "../../src/lib/live2d-gl/region-things.ts";
import { townViewLayout } from "../../src/lib/town-view/layout.ts";
import { decodePng, encodePng } from "../../src/lib/live2d/dungeon/server/png.ts";
import { alphaCounts, binarizeAlpha, contentBox, cutByKey, fitInteger, hsv, hueDistance, keyMask } from "../../src/lib/pictures/composite.ts";

export const STYLE_WORDS = "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text";
export const LOOK_WORDS = "a small northern town, timber and slate, one square, a hall, a bank";
/** The limits a cut must meet (from MASK_COMPOSITE_1's Part 3 cases, docs/runs/mask-composite-1-report.md «The cut-outs»:
 * the border keyed 4,092 of 4,092; fringe 0.4–0.8 % of the figure; kept key-coloured 0.5 % on the plain figure — the 7 %
 * was a magenta scarf asked for). A token over any limit is repainted once, then shown as the ring. */
export const CUT_LIMITS = { borderKeyed: 0.98, fringe: 0.015, keptKeyed: 0.005 };
export const CUT_PX = 400;

const whereMap = (p) => `${p.y < 0.34 ? "upper" : p.y < 0.66 ? "middle" : "lower"} ${p.x < 0.34 ? "left" : p.x < 0.66 ? "centre" : "right"}`;
/** ENGINE_TOWN_0's town prompt (scripts/engine-town/paint.mjs townPrompt, ENGINE_2D_3A's obedience rule), word for word:
 * that module runs its own paid calls when imported, so the builder is repeated here. */
export function townPrompt(world) {
  const { spots } = townViewLayout(world);
  const things = spots.filter((row) => row.kind).map((row) => `${mapThingWords(row.kind).replace(/^[^:]+: /, "")} (${row.name}) — ${whereMap(row)}`);
  return [
    "Paint over the first image. It is a flat sketch of a town's map for a fantasy role-playing game, seen from straight above like a map: keep exactly that bird's-eye view and frame — not a landscape view, no horizon, no sky, no perspective.",
    "The light grey lines are streets and the pale disc in the middle is the town square; the small red-brown blocks are house roofs, darker green is gardens, light green is fields.",
    `The town: ${LOOK_WORDS}.`,
    `The places on it, each a small thing at its exact spot: ${things.join("; ")}.`,
    `Turn it into a finished painted map in the style of the second image (${STYLE_WORDS}).`,
    "Nothing moves, nothing is added, nothing is removed. These are buildings and things, not symbols: paint each one as the real thing it is. Keep every street and every place at exactly its spot and about its size.",
    "Keep the scale and the frame: the built-up area covers only the middle of the picture, as in the sketch, with fields all round it; do not zoom in, crop or widen the town.",
    "No people, no text, no letters, no labels, no legend, no signature, no frame, no border. No compass rose.",
  ].join("\n");
}
export const TITLE_PROMPT = [
  "Paint a wide establishing picture of the small northern town in the first image, seen at dusk from a low hill just outside it: timber and slate roofs, one square, a hall with a small tower, a bank, fields round it, a few windows lit.",
  `In the style of the second image (${STYLE_WORDS}).`,
  "Quiet and calm, low contrast, the middle of the picture darker and simple so that a title can be written over it later.",
  "No people, no animals, no text, no letters, no signature, no frame, no border.",
].join("\n");
export const FIGURE_RULES = [
  "Full body, the whole figure from head to feet with a little space all round; one figure only.",
  "Painted as a small game figure for a town map: a clear simple silhouette, a clean dark painted outline, flat soft light from the upper left.",
  "The background is one flat pure magenta colour (#FF00FF) filling the whole picture edge to edge: no floor, no ground line, no cast shadow, no gradient, no texture, no vignette, no frame.",
  "Nothing magenta, pink or purple on the figure. Nothing see-through or open: no glass, no netting, no lace, no fringe or tassels, no gaps between the arms and the body.",
  "No text, no letters, no signature.",
];
export function citizenPrompt(c, pose) {
  if (pose === "stand") return [
    `A character for a hand-painted fantasy town: ${c.look}.`,
    "Standing at ease, facing the viewer in a three-quarter view, feet together.",
    `In the style of the first image (${STYLE_WORDS}).`,
    ...FIGURE_RULES,
  ].join("\n");
  return [
    "The same character as in the first image — the same face, hair, clothes, colours and the same thing carried — now walking to the right: side view turned slightly towards the viewer, mid-stride, one foot forward.",
    `The same painting style as the first image (${STYLE_WORDS}); the second image is the style reference.`,
    ...FIGURE_RULES,
  ].join("\n");
}
/** Our own cut — tokenEdge's steps, composed here with one more between the first two: cutByKey (the key measured on the
 * border, the ground flooded from it, the fringe ring by hue distance) → **the pockets** → binarizeAlpha (128) →
 * fitInteger (CUT_PX square, block mean) → the clear margin trimmed, so the picture's foot is the figure's feet.
 * The pockets are MASK_COMPOSITE_1's named limit (report, «The cut-outs»: «magenta pockets enclosed by the figure (between
 * arm and coat) are also kept, so they stay pink»): the flood cannot tell a pocket from a magenta scarf. Here no figure
 * wears the key colour (citizens.json: nothing magenta, pink or purple), so every key-coloured pixel the flood left is the
 * ground seen through a gap; keyMask (the same measure, the same defaults) finds them, they are cleared, and the ring
 * next to them is cleared where cutByKey's fringe rule would put it under the 128 threshold (hue within the tolerance,
 * saturation over half the floor). A figure with no pocket comes out exactly as tokenEdge gives it (the test checks).
 * The limits are judged on cutByKey's own report, before the pockets are cleared — the rule as set before any call. */
export function cutFigure(png) {
  const raw = decodePng(png);
  if (!raw) return { ok: false, reason: "not a PNG the codec reads", report: null };
  if (alphaCounts(raw).clear + alphaCounts(raw).partial > 0) return { ok: false, reason: "the picture came with its own alpha (not a keyed ground)", report: null };
  const keyed = cutByKey(raw), key = keyMask(raw);
  if (!keyed || !key) return { ok: false, reason: "no dominant key on the border", report: null };
  const { width, height } = raw, out = { width, height, data: new Uint8Array(keyed.image.data) };
  const cleared = new Uint8Array(width * height);
  let pockets = 0, edge = 0;
  for (let p = 0; p < cleared.length; p++) if (key.keyed[p] && out.data[p * 4 + 3] !== 0) { out.data[p * 4 + 3] = 0; cleared[p] = 1; pockets++; }
  if (pockets) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x, i = p * 4;
    if (cleared[p] || out.data[i + 3] === 0) continue;
    let touches = false;
    for (let dy = -1; dy <= 1 && !touches; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < width && ny < height && cleared[ny * width + nx]) { touches = true; break; }
    }
    if (!touches) continue;
    const px = hsv(raw.data[i], raw.data[i + 1], raw.data[i + 2]);
    if (px.h >= 0 && px.s >= key.options.minSaturation / 2 && hueDistance(px.h, key.hue) < key.options.hueToleranceDeg) { out.data[i + 3] = 0; edge++; }
  }
  const fit = fitInteger(binarizeAlpha(out, 128), CUT_PX, CUT_PX, { sample: "box" });
  const box = fit.content && contentBox(fit.image);
  if (!box) return { ok: false, reason: "nothing left after the cut", report: null };
  const trimmed = { width: box.w, height: box.h, data: new Uint8Array(box.w * box.h * 4) };
  for (let y = 0; y < box.h; y++) trimmed.data.set(fit.image.data.subarray(((box.y + y) * fit.image.width + box.x) * 4, ((box.y + y) * fit.image.width + box.x + box.w) * 4), y * box.w * 4);
  const k = keyed.report, figure = width * height - k.removed;
  const measures = { borderKeyed: k.border.keyed / k.border.pixels, fringe: k.fringe / figure, keptKeyed: k.keptKeyed / figure };
  const fails = Object.entries(CUT_LIMITS).filter(([name, limit]) => (name === "borderKeyed" ? measures[name] < limit : measures[name] > limit)).map(([name]) => name);
  return { ok: fails.length === 0, fails, png: encodePng(trimmed), width: box.w, height: box.h,
    report: { key: k, pockets: { cleared: pockets, edge }, factor: fit.factor, direction: fit.direction, figurePx: figure,
      measures: Object.fromEntries(Object.entries(measures).map(([n, v]) => [n, Math.round(v * 1e5) / 1e5])), limits: CUT_LIMITS } };
}
export const INSERTS = {
  cafe: { film: "b", words: "TOWN_5 report L952: «From c26 the citizens' belongings become an imaginary seaside — map as sea, cup handle as window, comb as railings, a book as a ladder, then a café with no closing time»",
    prompt: "A small imagined seaside made of ordinary belongings laid out on a wooden table, as a child would play it: an unfolded paper map is the sea, a cup lies on its side so its handle is a little window, a comb stands upright as the railings of a promenade, an open book leans as a ladder, and among them a tiny café made of these same objects with a hand-lettered-looking board that has no letters on it. Warm, quiet, tender." },
  cupdrift: { film: "b", words: "Cedar, c79 (sol-week seq 5001): «‘cupdrift’—making yourself a drink, getting absorbed in something else, and rediscovering it cold»",
    prompt: "A still life on a wooden workbench in a small workshop: a cup of tea gone cold beside a small copper kettle, forgotten next to an open book; afternoon light through a window. Quiet, gently funny, nothing else happening." },
  dictionary: { film: "b", words: "Gale, c79: «I’ll let the last page stay blank»; Fern, c79, and Iris, c80: leave it closed (TOWN_5 report L956)",
    prompt: "A small closed notebook resting on a wooden workbench in a quiet workshop, a ribbon bookmark hanging out of it; a few cups and a kettle pushed aside; late light. The book is closed; nothing is written anywhere." },
};
export const INSERT_RULES = (words) => [
  `In the style of the first image (${STYLE_WORDS}).`,
  "A painted illustration, landscape, softly lit, the subject in the middle.",
  "No people, no hands, no faces, no animals. No text, no letters, no numbers, no signature, no frame, no border.",
  `(Painted from these words: ${words})`,
].join("\n");
export const PLACES = {
  "sol-hall:hall:notice": { world: "sol-hall", place: "hall", film: "c", record: "record sol-hall c25: the operator's notice «posted in the hall» (hall.notices[0])",
    change: "In front of the hall's door, inside the red rectangle, add one small wooden notice board on two posts with a single pale paper sheet pinned to it, painted from above at the same scale and in the same style as the rest of the map; the sheet carries no readable writing.",
    // the redo (the first attempt's box held the whole hall: the model repainted its trees and tower and drew no pale
    // notice): a 96-px square on the grass beside the path, just left of the hall's door (the door at about 1347, 573)
    redo: { box: { x: 1280, y: 560, w: 96, h: 96 },
      change: "Inside the small red square, on the grass beside the paved path just left of the hall's door: add one small wooden notice board on two short posts, facing the viewer, with one sheet of pale cream paper pinned on it — the paper clearly visible, light against the dark wood. The paper carries no readable writing. Keep the path, the grass edge, the hall, its door and the bushes exactly as they are." } },
};
/** The box over one place, on 16-pixel blocks (so a JPEG of the place state and of the painting encode every block outside
 * the box from the same pixels). */
export function placeBox(world, place, width, height) {
  const spot = townViewLayout(world).spots.find((row) => row.id === place);
  const w = Math.round(width * 0.085), h = Math.round(height * 0.15);
  const x0 = Math.floor((spot.x * width - w / 2) / 16) * 16, y0 = Math.floor((spot.y * height - h * 0.55) / 16) * 16;
  const x1 = Math.ceil((spot.x * width + w / 2) / 16) * 16, y1 = Math.ceil((spot.y * height + h * 0.45) / 16) * 16;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
