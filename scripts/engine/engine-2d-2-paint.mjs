// ENGINE_2D_2 Part 3: sketch → painting, and the measure. Paid calls through
// fal-ledger.mjs only (fal; guard; ledger). A step whose output already exists is
// never run again (no paid step repeats).
//   FAL_KEY=… node scripts/engine/engine-2d-2-paint.mjs paint <id> <flux|nano|flash> [guidance]
//   FAL_KEY=… node scripts/engine/engine-2d-2-paint.mjs check <id> <image-file> [tag]
// <id>: a place (mine, village, road, inn, hall) or a map (region, town-reach, town-greywater, region-plus).
// The sketches and their known positions: docs/runs/engine-2d-2/sketch (engine-2d-2-sketches.mjs).
// The measure is the existing scene check (src/lib/live2d/scene.ts checkRequest / parseCheckReply — the prompt
// and the parser the app uses, every feature asked for), on Claude Sonnet 5.5 through fal's OpenRouter [Vision]
// endpoint: per feature, the distance between where the check finds it and where the sketch put it, in % of the
// picture; a feature the check does not find counts 100.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataUri, falCall, fetchMedia, processedMp } from "./fal-ledger.mjs";
import { checkRequest, parseCheckReply } from "../../src/lib/live2d/scene.ts";
import { GREYWATER, GREYWATER_IDS, greywaterSheet, greywaterSnapshot } from "../../src/lib/ui/preview/greywater-fixture.ts";

const SKETCH_DIR = "docs/runs/engine-2d-2/sketch", OUT_DIR = "docs/runs/engine-2d-2/paint";
const STYLE = "public/preview/live2d/greywater/style.jpg";
export const STYLE_WORDS = "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text";
export const CHECK_MODEL = "anthropic/claude-sonnet-5.5";
const PLACES = ["mine", "village", "road", "inn", "hall"];
mkdirSync(OUT_DIR, { recursive: true });
const RESULTS = path.join(OUT_DIR, "results.json");
const results = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : { paintings: {}, checks: {} };
const save = () => writeFileSync(RESULTS, JSON.stringify(results, null, 1) + "\n");
const positions = JSON.parse(readFileSync(path.join(SKETCH_DIR, "positions.json"), "utf8"));
const pngSize = (bytes) => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
const jpegSize = (bytes) => { for (let i = 2; i < bytes.length;) { const marker = bytes[i + 1], len = bytes.readUInt16BE(i + 2); if (marker >= 0xc0 && marker <= 0xc3) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)]; i += 2 + len; } return null; };
const sizeOf = (file) => { const bytes = readFileSync(file); return file.endsWith(".png") ? pngSize(bytes) : jpegSize(bytes); };
const typeOf = (file) => (file.endsWith(".png") ? "image/png" : "image/jpeg");

/** What the map's glyphs stand for, in the words the painter and the check read. */
const KIND_GLYPH = { mine: "the dark triangle (a mine head on a hill)", village: "the orange square (a village)", road: "the yellow diamond (a moor crossing with a ford)", inn: "the red house shape (an inn)", hall: "the tall grey-blue bar (a stone hall)", other: "the pale disc (a walled town or a notable building)" };
const KIND_WORD = { mine: "a mine head", village: "a village of cottages", road: "a ford on a moor road", inn: "an inn", hall: "a stone hall", other: "a notable building or walled town" };
function mapMarks(id) {
  // the marks of a map, with their kinds and names, from the sketch export (the region states, synthetic)
  const page = JSON.parse(readFileSync(path.join(SKETCH_DIR, "marks.json"), "utf8"));
  return page[id]; // { title, marks: [{ key, name, kind }] }
}

export function paintPrompt(id) {
  if (PLACES.includes(id)) {
    const summary = GREYWATER[id].summary[1];
    return [
      "Paint over the first image. It is a flat layout sketch of one place in a fantasy role-playing game: every shape in it is a thing that must stay exactly where it is.",
      `Turn it into a finished painting in the style of the second image (${STYLE_WORDS}).`,
      `The place: ${summary}`,
      "Keep the composition exactly as in the sketch: the same viewpoint, horizon, walls and floor lines; every object at the same position, size and outline — nothing moves, nothing is added, nothing is removed. Paint the flat colours as the real materials they stand for (timber, stone, water, earth, heather, plaster, iron). Daylight, clear weather.",
      `Must not show: ${GREYWATER[id].never.map((row) => row[1]).join("; ")}.`,
      "No people, no figures, no text, no letters, no labels, no signature, no frame.",
    ].join("\n");
  }
  const { marks } = mapMarks(id);
  const town = id.startsWith("town");
  return [
    `Paint over the first image. It is a flat sketch of a ${town ? "small town's map" : "region map"} seen from straight above, for a fantasy role-playing game.`,
    town ? "The light grey lines are streets, the small red-brown blocks are house roofs, the pale disc in the middle is the market square, green is gardens and fields, the blue band is a river." :
      "The coloured areas are land: green grass, purple heather moor, tan hills, dark green woods; the blue band is a river; the light lines are a road and a track.",
    `Each small outlined glyph is one place: ${[...new Set(marks.map((row) => row.kind))].map((kind) => KIND_GLYPH[kind]).join("; ")}.`,
    `Turn it into a finished painted map in the style of the second image (${STYLE_WORDS}).`,
    "Keep everything exactly where it is: the river's course, every road and street, and every place glyph — paint each glyph as a small landmark of its kind at exactly that spot and about that size. Nothing moves, nothing is added, nothing is removed.",
    "No text, no letters, no labels, no signature, no compass rose, no frame, no border.",
  ].join("\n");
}

const MODELS = {
  flux: { endpoint: "fal-ai/flux-2-pro/edit", label: "FLUX.2 [pro] edit" },
  nano: { endpoint: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro edit" },
  flash: { endpoint: "fal-ai/flux-2/flash/edit", label: "FLUX.2 [flash] edit" },
};

/** One painting over a sketch (or over any given first picture: the inpaint case). */
export async function paint(id, model, options = {}) {
  const tag = options.tag ?? `${id}-${model}${options.guidance !== undefined ? `-g${options.guidance}` : ""}`;
  if (results.paintings[tag]) { console.log("exists", tag); return results.paintings[tag]; }
  const first = options.first ?? path.join(SKETCH_DIR, `${id}-sketch.png`);
  const firstBytes = readFileSync(first), styleBytes = readFileSync(STYLE);
  const [fw, fh] = sizeOf(first), [sw, sh] = sizeOf(STYLE);
  const prompt = options.prompt ?? paintPrompt(id);
  const spec = MODELS[model];
  const image_urls = [dataUri(firstBytes, typeOf(first)), dataUri(styleBytes, "image/jpeg")];
  const input = model === "nano"
    ? { prompt, image_urls, aspect_ratio: "16:9", resolution: "1K", output_format: "jpeg", num_images: 1 }
    : model === "flux"
      ? { prompt, image_urls, image_size: { width: 1280, height: 720 }, output_format: "jpeg", safety_tolerance: "2", enable_safety_checker: true, seed: 1201 }
      : { prompt, image_urls, image_size: { width: 1280, height: 720 }, output_format: "jpeg", enable_safety_checker: true, seed: 1201, num_images: 1, ...(options.guidance !== undefined ? { guidance_scale: options.guidance } : {}) };
  const units = model === "nano" ? 1 : processedMp([[fw, fh], [sw, sh], [1280, 720]]);
  const { value, ledger } = await falCall({
    endpoint: spec.endpoint, input, purpose: `Part 3 ${options.purpose ?? "painting"} ${tag}`,
    inputSize: `${path.basename(first)} ${fw}×${fh} + style.jpg ${sw}×${sh}; out 1280×720`, units,
    unitsNote: model === "nano" ? "one image" : "each picture in and out rounded up to whole megapixels",
  });
  const image = value.images[0];
  const bytes = await fetchMedia(image.url);
  const file = path.join(OUT_DIR, `${tag}.jpg`);
  writeFileSync(file, bytes);
  results.paintings[tag] = { id, model, endpoint: spec.endpoint, guidance: options.guidance ?? null, file, width: image.width, height: image.height, usd: ledger.usd, seconds: ledger.seconds, prompt };
  save();
  console.log("painted", tag, image.width, image.height, ledger.usd);
  return results.paintings[tag];
}

/** The sheet the check reads: every feature asked for (the measure covers them all), each named with its label. */
function checkSheet(id) {
  if (PLACES.includes(id)) {
    const sheet = greywaterSheet(id, "en", "day", "clear");
    return { sheet: { ...sheet, features: sheet.features.map((row) => ({ ...row, mustShow: true, brief: `${row.label}: ${row.description}` })) }, name: greywaterSnapshot("en").locations.find((row) => row.id === GREYWATER_IDS[id]).name };
  }
  const { title, marks } = mapMarks(id);
  return {
    name: title,
    sheet: {
      summary: `A painted ${id.startsWith("town") ? "town" : "region"} map seen from above; each place is a small painted landmark.`, light: "", timeOfDay: null, never: [], crowded: false, people: [], language: "en",
      features: marks.map((row) => ({ key: row.key, label: row.name, kind: "feature", description: "", brief: `the landmark of ${row.name}: ${KIND_WORD[row.kind]}`, mustShow: true, targetLocationId: null })),
    },
  };
}

/** The existing scene check on one picture; the displacement of each feature from its known place in the sketch. */
export async function check(id, file, tag) {
  const key = tag ?? path.basename(file).replace(/\.[a-z]+$/, "");
  if (results.checks[key]) { console.log("checked", key); return results.checks[key]; }
  const { sheet, name } = checkSheet(id);
  const request = checkRequest(sheet, name);
  const bytes = readFileSync(file);
  const { value, ledger } = await falCall({
    endpoint: "openrouter/router/vision", purpose: `Part 3 scene check ${key}`, inputSize: `${path.basename(file)} + ${request.text.length} chars of sheet`, units: 3, unitsNote: "estimate for the guard; the cost is the reply's usage.cost",
    input: { model: CHECK_MODEL, system_prompt: request.system, prompt: `The illustration to check is attached.\n${request.text}`, image_urls: [dataUri(bytes, typeOf(file))], max_tokens: 8000, reasoning: true },
  });
  const parsed = parseCheckReply(String(value.output ?? ""), request.keys, CHECK_MODEL, Math.round((ledger.usd ?? 0) * 1e6), new Date().toISOString());
  const known = positions[id].positions;
  const items = request.keys.map((featureKey) => {
    const found = parsed?.items.find((row) => row.key === featureKey);
    const truth = known[featureKey];
    if (!truth) return { key: featureKey, truth: null, found: found ?? null, displacement: null };
    const displacement = found?.visible ? Math.round(Math.hypot(found.x - truth.x, found.y - truth.y) * 1000) / 10 : 100;
    return { key: featureKey, truth, found: found ? { visible: found.visible, x: found.x, y: found.y, confidence: found.confidence } : null, displacement };
  });
  const measured = items.filter((row) => row.displacement !== null);
  const row = { id, file, check: CHECK_MODEL, usd: ledger.usd, parsed: !!parsed, items, max: measured.length ? Math.max(...measured.map((item) => item.displacement)) : null,
    median: measured.length ? measured.map((item) => item.displacement).sort((a, b) => a - b)[Math.floor(measured.length / 2)] : null,
    lost: measured.filter((item) => item.displacement === 100).length, contradictions: parsed?.contradictions ?? [], peopleInBackground: parsed?.peopleInBackground ?? null,
    ...(parsed ? {} : { raw: String(value.output ?? "").slice(-800) }) };
  results.checks[key] = row;
  save();
  console.log("check", key, "max", row.max, "median", row.median, "lost", row.lost, "usd", ledger.usd);
  return row;
}

const [command, id, arg, extra] = process.argv.slice(2);
if (command === "paint") await paint(id, arg, extra !== undefined ? { guidance: Number(extra) } : {});
else if (command === "check") await check(id, arg, extra);

// Item 7: adding a place without a redraw. The painted region (`base`) gets a fifth mark: the patch round it is
// replaced by the same patch of the sketch that has the mark (the mask baked into the picture, outlined in magenta),
// and the edit endpoint repaints only that patch. Measured: how far the model's whole picture moved outside the patch
// (pixel diff), and the patch pasted back into the untouched painting (what the app would keep).
export async function inpaint(baseTag, model) {
  const tag = `inpaint-${baseTag}-${model}`;
  const base = results.paintings[baseTag];
  const patch = { x: 0.3 - 0.07, y: 0.3 - 0.11, w: 0.14, h: 0.22 };
  const input = path.join(OUT_DIR, `${tag}-input.png`);
  const { spawnSync } = await import("node:child_process");
  const run = (args) => { const done = spawnSync("python3", ["-I", "scripts/engine/patch-tools.py", ...args], { encoding: "utf8" }); if (done.status !== 0) throw new Error(done.stderr); return done.stdout.trim(); };
  if (!existsSync(input)) run(["bake", base.file, path.join(SKETCH_DIR, "region-plus-sketch.png"), JSON.stringify(patch), input]);
  const prompt = [
    "This is a finished painted region map. Inside the thin magenta rectangle a small patch is still a flat sketch: a pale outlined disc on flat green and purple land.",
    "Repaint only the inside of the magenta rectangle so that it matches the painting around it — the same land, brushwork and light — and paint the pale disc as a small landmark (a cairn of grey stones) at exactly that spot, about that size. Remove the magenta outline.",
    "Leave everything outside the rectangle exactly as it is, pixel for pixel: no other change anywhere. No text, no letters, no labels.",
  ].join("\n");
  const painted = await paint("region-plus", model, { tag, first: input, prompt, purpose: "inpaint (edit endpoint, mask baked)" });
  const report = JSON.parse(run(["measure", base.file, painted.file, JSON.stringify(patch), path.join(OUT_DIR, `${tag}-composite.jpg`), path.join(OUT_DIR, `${tag}-diff.png`)]));
  results.inpaint = { ...(results.inpaint ?? {}), [tag]: { base: baseTag, model, patch, input, output: painted.file, ...report } };
  save();
  console.log(tag, JSON.stringify(report));
}
if (command === "inpaint") await inpaint(id, arg);
