// ENGINE_2D_3B Part 1: battle sketch → painting, and the ruler. Paid calls through
// engine-2d-3b-ledger.mjs only (fal; guard $13 of $15; one ledger line a call). A step
// whose output already exists is never run again (no paid step repeats).
//   FAL_KEY=… node scripts/engine/engine-2d-3b-paint.mjs paint <fight> <nano|nano2|nano3|flash>
//   FAL_KEY=… node scripts/engine/engine-2d-3b-paint.mjs rule <fight> <sketch|nano|nano2|nano3|flash>
//   node scripts/engine/engine-2d-3b-paint.mjs ground <fight> <sketch|nano|nano2|nano3|flash>   (no call: what was added on plain ground)
//   node scripts/engine/engine-2d-3b-paint.mjs table          (no call: the measure tables from results.json)
// <fight>: ford, lair, winter, mine, village, inn, hall — the sketches and their things come from
// docs/runs/engine-2d-3b/sketch/fields.json (engine-2d-3b-sketches.mjs).
// The painting: the sketch (padded with its ground colour to an aspect the painter takes) + the campaign's style
// reference → an edit endpoint; the field is cut back out by the same fractions and saved at 64 px a cell.
// The ruler (ENGINE_2D_3A Part 1's shape, battle-sized): a coordinate check, not a search — for every thing of the
// field the Vision model gets the whole picture and one window of it cut round the thing's known place, and answers
// «is the thing in this window: yes / no / something else» and where its centre is inside the window. Each window is
// shifted off the thing's true centre by an amount the model is never told (up to ¾ of a cell each way, seeded by the
// thing's key), and the prompt carries no coordinates at all — so the centre it reports is read off the picture, not
// echoed (v1 of this ruler gave the expected coordinates and got them back to three decimals; kept as rulingsV1).
// no = lost (100); otherwise the displacement is the distance between the reported centre and the field's own, in %
// of the picture.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { dataUri, falCall, fetchMedia, processedMp } from "./engine-2d-3b-ledger.mjs";

const SKETCH_DIR = "docs/runs/engine-2d-3b/sketch", OUT_DIR = "docs/runs/engine-2d-3b/paint", PUBLIC_DIR = "public/preview/live2d/battle";
const STYLE = "public/preview/live2d/greywater/style.jpg";
export const STYLE_WORDS = "hand-painted fantasy map art, muted northern palette, visible brushwork";
export const RULER_MODEL = "anthropic/claude-sonnet-5.5";
const GROUND_WORDS = { earth: "trodden earth and short grass", stone: "worn stone", wood: "a floor of wooden boards", water: "water", snow: "trampled snow" };
const MODELS = {
  nano: { endpoint: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro edit" },
  // the same painter with the second prompt: the inventory («exactly these things and no others») and the footprint rule
  nano2: { endpoint: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro edit, prompt 2 (inventory)", prompt: 2 },
  // prompt 2 plus the list of things that stand free of the picture's edge (for the fields prompt 2 still stretched to the edge)
  nano3: { endpoint: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro edit, prompt 3 (inventory + free-standing)", prompt: 3 },
  flash: { endpoint: "fal-ai/flux-2/flash/edit", label: "FLUX.2 [flash] edit, guidance 4" },
};
mkdirSync(OUT_DIR, { recursive: true }); mkdirSync(PUBLIC_DIR, { recursive: true });
const RESULTS = path.join(OUT_DIR, "results.json"), MANIFEST = path.join(PUBLIC_DIR, "paintings.json");
const results = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : { paintings: {}, rulings: {} };
if (process.argv[2] === "retire-v1") { results.rulingsV1 = { ...(results.rulingsV1 ?? {}), ...results.rulings }; results.rulings = {}; writeFileSync(RESULTS, JSON.stringify(results, null, 1) + "\n"); }
// the rulings made before long strips got a window on their middle (kept for the record; every picture was ruled again)
if (process.argv[2] === "retire-v2") { results.rulingsV2 = { ...(results.rulingsV2 ?? {}), ...results.rulings }; results.rulings = {}; writeFileSync(RESULTS, JSON.stringify(results, null, 1) + "\n"); }
const save = () => writeFileSync(RESULTS, JSON.stringify(results, null, 1) + "\n");
const fields = () => JSON.parse(readFileSync(path.join(SKETCH_DIR, "fields.json"), "utf8"));
const tool = (args) => { const done = spawnSync("python3", ["-I", "scripts/engine/engine-2d-3b-tools.py", ...args], { encoding: "utf8" }); if (done.status !== 0) throw new Error(done.stderr); return done.stdout.trim(); };

/** How many of each kind the sketch holds: a thing drawn once per cell is counted by cells, the rest by blocks. */
const PER_CELL = new Set(["boulder", "crate", "barrel", "tree", "pillar", "well", "lamp"]);
export function inventory(field) {
  const counts = new Map();
  for (const row of field.things) counts.set(row.ask, (counts.get(row.ask) ?? 0) + (PER_CELL.has(row.shape) ? row.cells.length : 1));
  return [...counts].map(([ask, count]) => `${count} × ${ask}`);
}
export function paintPrompt(field, version = 1) {
  const shapes = [...new Map(field.things.map((row) => [row.shape, row.paint])).values()];
  // the things whose block touches no edge of the picture: the painter is told they stand free (a strip of water is a pool, not a river)
  const free = field.things.filter((row) => row.box.x0 > 0.001 && row.box.y0 > 0.001 && row.box.x1 < 0.999 && row.box.y1 < 0.999);
  const freeCounts = new Map(); for (const row of free) freeCounts.set(row.ask, (freeCounts.get(row.ask) ?? 0) + 1);
  const standing = version === 3 && free.length
    ? [`Standing free — these do not reach the picture's edge, and plain ground lies on every side of each: ${[...freeCounts].map(([ask, count]) => (count > 1 ? `${count} × ${ask}` : ask)).join("; ")}. ${free.some((row) => row.shape === "water") ? "The water is a short enclosed stretch — a shallow pool with a bank at both ends, exactly as long and as wide as the blue shape; it is not a river and does not run on across the map. " : ""}Nothing is left as a flat colour: paint each of them fully.`]
    : [];
  if (version >= 2) return [
    "Paint over the first image. It is a flat layout sketch of a battle map for a fantasy role-playing game, seen from straight above: every shape in it is a thing that must stay exactly where it is, and the flat background must stay empty ground.",
    `Turn it into a finished top-down battle map painted in the style of the second image (${STYLE_WORDS}) — take its palette and brushwork only, not its composition or viewpoint.`,
    `The place: ${field.ambient}.`,
    `What the flat colours stand for: the plain background is ${GROUND_WORDS[field.ground]}; ${shapes.join("; ")}.`,
    `Inventory — the painting holds exactly these things and no others: ${inventory(field).join("; ")}. Do not paint a second fire, an extra table, crate, barrel, rock, tree, building, wall, pool or heap anywhere: wherever the sketch shows plain background, paint plain ground with texture only.`,
    "Footprints — every thing keeps its exact footprint from the sketch: the same position, the same size, the same outline, seen from straight above (roofs and tops only, no side walls, no long cast shadows). Do not enlarge, extend, merge, move or duplicate anything: a strip of water stays a strip that ends where the blue ends, with dry ground beyond it; a gap in a wall stays an open gap; a ledge keeps its small size.",
    ...standing,
    "Paint every shape as the real thing it stands for — leave no shape as a flat sketch rectangle.",
    "Light it evenly from above so that every part is readable: no vignette, no dark corners, no glow spreading over the ground (light is added later).",
    "No text, no letters, no labels, no grid lines, no figures, no people, no animals, no signature, no frame, no border.",
  ].join("\n");
  return [
    "Paint over the first image. It is a flat layout sketch of a battle map for a fantasy role-playing game, seen from straight above: every shape in it is a thing that must stay exactly where it is.",
    `Turn it into a finished top-down battle map painted in the style of the second image (${STYLE_WORDS}) — take its palette and brushwork only, not its composition or viewpoint.`,
    `The place: ${field.ambient}.`,
    `What the flat colours stand for: the plain background is ${GROUND_WORDS[field.ground]}; ${shapes.join("; ")}.`,
    "Keep the layout exactly as in the sketch: a top-down battle map, the same straight-down viewpoint; every thing at the same position, the same size and the same outline — nothing moves, nothing is added, nothing is removed. Paint the flat colours as the real materials they stand for and give the plain ground texture only: no extra walls, pits, doors, paths, buildings, rocks, trees or water that the sketch does not show.",
    "Light it evenly from above so that every part is readable: no vignette, no dark corners, no cast beams of light (light is added later).",
    "No text, no letters, no labels, no grid lines, no figures, no people, no animals, no signature, no frame, no border.",
  ].join("\n");
}

const jpegSize = (bytes) => { for (let i = 2; i < bytes.length;) { const marker = bytes[i + 1], len = bytes.readUInt16BE(i + 2); if (marker >= 0xc0 && marker <= 0xc3) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)]; i += 2 + len; } return null; };

/** One painting of a field: the paid call, the raw picture kept, the field cut out of it for the renderer, the manifest line. */
export async function paint(fight, model) {
  const tag = `${fight}-${model}`;
  if (results.paintings[tag]) { console.log("exists", tag); return results.paintings[tag]; }
  const field = fields()[fight];
  if (!field) throw new Error(`no sketch for ${fight}`);
  if (!field.readbackOk) throw new Error(`${fight}: the sketch's readback differs from the field — not sent`);
  const spec = MODELS[model], prompt = paintPrompt(field, spec.prompt ?? 1);
  const nano = model !== "flash";
  const styleBytes = readFileSync(STYLE), [sw, sh] = jpegSize(styleBytes);
  // Nano Banana Pro takes a fixed list of aspects: it gets the padded sketch. FLUX.2 [flash] takes any size: the field itself.
  const frame = nano ? field.frame : { aspect: "own", width: field.width, height: field.height, x: 0, y: 0 };
  const first = nano ? field.padded : field.sketch;
  const image_urls = [dataUri(readFileSync(first), "image/png"), dataUri(styleBytes, "image/jpeg")];
  const input = nano
    ? { prompt, image_urls, aspect_ratio: frame.aspect, resolution: "1K", output_format: "jpeg", num_images: 1 }
    : { prompt, image_urls, image_size: { width: frame.width, height: frame.height }, output_format: "jpeg", enable_safety_checker: true, seed: 1201, num_images: 1, guidance_scale: 4 };
  const units = nano ? 1 : processedMp([[frame.width, frame.height], [sw, sh], [frame.width, frame.height]]);
  const { value, ledger } = await falCall({
    endpoint: spec.endpoint, input, purpose: `Part 1 battle painting ${tag}`,
    inputSize: `${path.basename(first)} ${frame.width}×${frame.height} + style.jpg ${sw}×${sh}; out ${nano ? `${frame.aspect} 1K` : `${frame.width}×${frame.height}`}`, units,
    unitsNote: nano ? "one image" : "each picture in and out rounded up to whole megapixels",
  });
  const image = value.images[0];
  const raw = path.join(OUT_DIR, `${tag}-raw.jpg`), cut = path.join(PUBLIC_DIR, `${tag}.jpg`);
  writeFileSync(raw, await fetchMedia(image.url));
  tool(["crop", raw, cut, JSON.stringify(frame), String(field.width), String(field.height)]);
  results.paintings[tag] = { fight, model, endpoint: spec.endpoint, raw, file: cut, rawWidth: image.width ?? null, rawHeight: image.height ?? null, frame, width: field.width, height: field.height, fieldKey: field.fieldKey, usd: ledger.usd, seconds: ledger.seconds, prompt };
  save();
  const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
  manifest[fight] = { ...(manifest[fight] ?? {}), [model]: { url: `/preview/live2d/battle/${tag}.jpg`, width: field.width, height: field.height, key: field.fieldKey } };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + "\n");
  console.log("painted", tag, image.width, image.height, ledger.usd);
  return results.paintings[tag];
}

const SYSTEM = [
  "You check a picture of a top-down battle map against a list of things. You do not search the whole picture: for each thing you are given one square window cut out of the picture and you say whether the thing is inside that window and where.",
  "Positions inside a window are fractions of the window: x from its left edge (0) to its right edge (1), y from its top (0) to its bottom (1).",
  "Reply with one JSON object and nothing else.",
].join(" ");
/** A small seeded generator (mulberry32 over an FNV hash of the key): the windows' shifts repeat from run to run. */
function seeded(text) {
  let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Each thing's window, in pixels of the field picture: the thing's box plus 1.6 cells all round, shifted by up to ¾ of a
 * cell each way. A long strip (a wall, a ford: longer than 4 cells) gets a window on its middle 3 cells instead — in a
 * window as long as the strip the strip is a hairline, and the first run of this ruler called two painted walls lost. */
export const LONG_CELLS = 4;
export function rulerWindows(field) {
  return field.things.map((row) => {
    const random = seeded(`${field.id}:${row.key}`);
    const w = (row.box.x1 - row.box.x0) * field.width, h = (row.box.y1 - row.box.y0) * field.height;
    const long = Math.max(w, h) > LONG_CELLS * field.px;
    const half = (long ? Math.max(3 * field.px, Math.min(w, h)) : Math.max(w, h)) / 2 + 1.6 * field.px;
    return { cx: row.x * field.width + (random() * 1.5 - 0.75) * field.px, cy: row.y * field.height + (random() * 1.5 - 0.75) * field.px, half };
  });
}
export function rulerRequest(field) {
  const lines = field.things.map((row, index) => `${index + 1}. ${row.ask} («${row.labelEn}»)`);
  return [
    "The first image is the whole picture, for context. The second image is a sheet of square windows on a magenta background, in reading order (left to right, top to bottom, six a row): window k was cut out of the picture near where thing k should be. A window is larger than its thing and is not centred on it; black in a window is outside the picture.",
    "For each thing answer:",
    '"in": "yes" — that thing (a flat sketch of it or a painting of it) is inside its window; "no" — nothing like it is in the window; "else" — the window holds something of another kind where such a thing would be, and not the thing.',
    '"saw": a few words on what the window shows.',
    '"x", "y": the centre of the thing inside its window, as fractions of the window, to two decimals (for several of the same kind standing together: the centre of the group; for a long wall or strip: the middle of the part inside the window); null for both when you answered no.',
    `The things:\n${lines.join("\n")}`,
    'Reply exactly: {"things":[{"n":1,"in":"yes","saw":"…","x":0.00,"y":0.00}, …]} with one entry per thing, in order.',
  ].join("\n");
}
export function parseRuling(text, count) {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let value; try { value = JSON.parse(text.slice(start, end + 1)); } catch { return null; }
  if (!Array.isArray(value?.things)) return null;
  const num = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null);
  return Array.from({ length: count }, (_, index) => {
    const row = value.things.find((item) => item && item.n === index + 1) ?? null;
    const at = row && ["yes", "no", "else"].includes(row.in) ? row.in : null;
    return { n: index + 1, at, saw: row && typeof row.saw === "string" ? row.saw.slice(0, 160) : "", x: row ? num(row.x) : null, y: row ? num(row.y) : null };
  });
}
/** A ruling's numbers: per thing the displacement in % of the picture (lost = 100), then max / median / lost / else.
 * A long strip (longer than 4 cells: its window shows only its middle) is measured across its width only. */
export function measure(field, windows, ruling) {
  const round = (v) => Math.round(v * 10) / 10;
  const items = field.things.map((thing, index) => {
    const row = ruling[index], win = windows[index];
    const lost = !row || row.at === "no" || row.at === null || row.x === null || row.y === null;
    if (lost) return { key: thing.key, shape: thing.shape, at: row?.at ?? null, saw: row?.saw ?? "", truth: { x: thing.x, y: thing.y }, found: null, displacement: 100 };
    const found = { x: (win.cx - win.half + row.x * 2 * win.half) / field.width, y: (win.cy - win.half + row.y * 2 * win.half) / field.height };
    const wide = (thing.box.x1 - thing.box.x0) * field.cols, tall = (thing.box.y1 - thing.box.y0) * field.rows;
    const dx = wide > LONG_CELLS && wide > tall ? 0 : found.x - thing.x, dy = tall > LONG_CELLS && tall > wide ? 0 : found.y - thing.y;
    return { key: thing.key, shape: thing.shape, at: row.at, saw: row.saw, truth: { x: thing.x, y: thing.y }, found: { x: round(found.x * 1000) / 1000, y: round(found.y * 1000) / 1000 }, displacement: round(Math.hypot(dx, dy) * 100) };
  });
  const sorted = items.map((row) => row.displacement).sort((a, b) => a - b);
  return { items, n: items.length, max: sorted[sorted.length - 1] ?? null, median: sorted[Math.floor(sorted.length / 2)] ?? null, lost: items.filter((row) => row.displacement === 100).length, other: items.filter((row) => row.at === "else").length };
}

/** The ruler on one picture of a field: the sketch itself (the ruler's own error) or a painting. */
export async function rule(fight, which) {
  const tag = `${fight}-${which}`;
  if (results.rulings[tag]) { console.log("ruled", tag); return results.rulings[tag]; }
  const field = { ...fields()[fight], id: fight };
  const file = which === "sketch" ? field.sketch : results.paintings[tag]?.file;
  if (!file) throw new Error(`no picture for ${tag}`);
  const sheet = path.join(OUT_DIR, `${tag}-windows.jpg`);
  const windows = rulerWindows(field);
  tool(["crops", file, sheet, JSON.stringify(windows)]);
  const text = rulerRequest(field);
  const { value, ledger } = await falCall({
    endpoint: "openrouter/router/vision", purpose: `Part 1 ruler ${tag}`, inputSize: `${path.basename(file)} + ${field.things.length} windows + ${text.length} chars`, units: 4, unitsNote: "estimate for the guard; the cost is the reply's usage.cost",
    input: { model: RULER_MODEL, system_prompt: SYSTEM, prompt: text, image_urls: [dataUri(readFileSync(file), file.endsWith(".png") ? "image/png" : "image/jpeg"), dataUri(readFileSync(sheet), "image/jpeg")], max_tokens: 8000, reasoning: true },
  });
  const ruling = parseRuling(String(value.output ?? ""), field.things.length);
  const row = { fight, which, file, ruler: RULER_MODEL, usd: ledger.usd, parsed: !!ruling, ...(ruling ? measure(field, windows, ruling) : { raw: String(value.output ?? "").slice(-600) }) };
  results.rulings[tag] = row;
  save();
  console.log("ruler", tag, "max", row.max, "median", row.median, "lost", row.lost, "else", row.other, "of", row.n, "usd", ledger.usd);
  return row;
}

/** What a painting added on plain ground (no call, no model: engine-2d-3b-tools.py ground) and the cells-over-painting sheet for the eye. */
export function ground(fight, which) {
  const tag = `${fight}-${which}`, field = fields()[fight];
  const file = which === "sketch" ? field.sketch : results.paintings[tag]?.file;
  if (!file) throw new Error(`no picture for ${tag}`);
  const cells = JSON.stringify(field.things.flatMap((row) => row.cells));
  const row = JSON.parse(tool(["ground", file, String(field.cols), String(field.rows), cells]));
  if (which !== "sketch") tool(["overlay", file, path.join(OUT_DIR, `${tag}-cells.jpg`), String(field.cols), String(field.rows), cells]);
  results.ground = { ...(results.ground ?? {}), [tag]: row };
  save();
  console.log("ground", tag, `${row.off} of ${row.plain} plain cells off`);
  return row;
}

/** The session's pick of a field's painting for the renderer, with the reason; `accepted` — whether it may stand in for
 * the field as it is (nothing added that a player could take for a wall, a pool or a thing). A painting that is not
 * accepted is still shown in the preview, marked, for the owner to judge. No call. */
export function choose(fight, which, verdict, reason) {
  if (!results.paintings[`${fight}-${which}`]) throw new Error(`no painting ${fight}-${which}`);
  results.chosen = { ...(results.chosen ?? {}), [fight]: { painter: which, accepted: verdict === "accepted", reason } };
  save();
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
  manifest[fight] = { ...manifest[fight], best: which, accepted: verdict === "accepted" };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + "\n");
  console.log("chosen", fight, which, verdict);
}

/** The measure tables (no call). */
export function table() {
  const cell = (tag) => { const row = results.rulings[tag]; return row?.parsed ? `${row.max} / ${row.median} / ${row.lost} of ${row.n}${row.other ? ` (${row.other} else)` : ""}` : "—"; };
  const added = (tag) => { const row = results.ground?.[tag]; return row ? `${row.off} of ${row.plain}` : "—"; };
  const fights = Object.keys(fields());
  const painters = [["nano", "Nano Banana Pro edit"], ["nano2", "Nano Banana Pro edit, prompt 2 (inventory)"], ["nano3", "Nano Banana Pro edit, prompt 3 (+ free-standing)"], ["flash", "FLUX.2 [flash] edit, guidance 4"]];
  const lines = [
    `| fight | the sketch itself (the ruler's own error) | ${painters.map((row) => `${row[1]} · added`).join(" | ")} |`, `|---|---|${painters.map(() => "---|").join("")}`,
    ...fights.map((fight) => `| ${fight} | ${cell(`${fight}-sketch`)} | ${painters.map(([id]) => `${cell(`${fight}-${id}`)} · ${added(`${fight}-${id}`)}`).join(" | ")} |`), "",
    "Each cell: max / median displacement in % of the picture / things lost, of the things measured (a thing is one connected block of a feature's cells; «else»: something of another kind in its place) · added: plain-ground cells that do not look like the rest of the ground, of the plain cells (no model).",
  ];
  const all = (which) => { const rows = fights.map((fight) => results.rulings[`${fight}-${which}`]).filter((row) => row?.parsed); const d = rows.flatMap((row) => row.items.map((item) => item.displacement)).sort((a, b) => a - b); return d.length ? `${rows.length} pictures, ${d.length} things: max ${d[d.length - 1]}, median ${d[Math.floor(d.length / 2)]}, lost ${d.filter((v) => v === 100).length}; answered yes: ${rows.flatMap((row) => row.items).filter((item) => item.at === "yes").length}` : "—"; };
  lines.push("", `All sketches: ${all("sketch")}`, ...painters.map(([id, label]) => `All ${label}: ${all(id)}`));
  if (results.chosen) {
    const picked = fights.map((fight) => [fight, results.chosen[fight]]).filter((row) => row[1]);
    const d = picked.flatMap(([fight, row]) => results.rulings[`${fight}-${row.painter}`]?.items?.map((item) => item.displacement) ?? []).sort((a, b) => a - b);
    lines.push("", "| fight | chosen | ruler: max / median / lost | added (plain cells off) | accepted | why |", "|---|---|---|---|---|---|",
      ...picked.map(([fight, row]) => `| ${fight} | ${row.painter} | ${cell(`${fight}-${row.painter}`)} | ${added(`${fight}-${row.painter}`)} | ${row.accepted ? "yes" : "no"} | ${row.reason} |`),
      "", `The chosen paintings together: ${picked.length} fights, ${d.length} things: max ${d[d.length - 1]}, median ${d[Math.floor(d.length / 2)]}, lost ${d.filter((v) => v === 100).length}; accepted ${picked.filter((row) => row[1].accepted).length} of ${picked.length}.`);
  }
  writeFileSync(path.join(OUT_DIR, "measure.md"), lines.join("\n") + "\n");
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve("scripts/engine/engine-2d-3b-paint.mjs")) {
  const [command, fight, which] = process.argv.slice(2);
  if (command === "paint") await paint(fight, which);
  else if (command === "rule") await rule(fight, which);
  else if (command === "ground") ground(fight, which);
  else if (command === "choose") choose(fight, which, process.argv[5], process.argv[6] ?? "");
  else if (command === "table") console.log(table());
  else if (command !== "retire-v1" && command !== "retire-v2") throw new Error("paint | rule | ground | choose | table");
}
