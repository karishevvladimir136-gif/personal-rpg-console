// ENGINE_2D_2 Part 3: the measure tables from the scene checks already run (no call;
// reads docs/runs/engine-2d-2/paint/results.json). Scenes: each feature's distance from
// its place in the sketch, as the check found it (% of the picture; lost = 100). Maps:
// a painted map carries no names, so the check cannot tell two marks of the same kind
// apart; the marks the check found are matched, kind by kind, to the known places so
// the total distance is least (each known place to one found landmark at most), then
// measured the same way. Writes paint/measure.json and paint/measure.md.
// ENGINE_2D_3A Part 1: `ruler` — the coordinate check (src/lib/live2d-gl/sketch-ruler.ts) on one picture, paid through
// this stage's ledger; `table3` — the old search check beside the ruler, per picture. See below.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const DIR = "docs/runs/engine-2d-2/paint";
const results = JSON.parse(readFileSync(`${DIR}/results.json`, "utf8"));
const marks = JSON.parse(readFileSync("docs/runs/engine-2d-2/sketch/marks.json", "utf8"));
const round = (v) => Math.round(v * 10) / 10;
const dist = (a, b) => round(Math.hypot(a.x - b.x, a.y - b.y) * 100);

function permutations(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((item, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [item, ...rest]));
}
/** Map items re-matched within each kind: the assignment of found landmarks to known places with the least total distance. */
function matchMap(id, items) {
  const kinds = new Map();
  for (const mark of marks[id].marks) kinds.set(mark.key, mark.kind);
  const out = [];
  for (const kind of new Set(kinds.values())) {
    const truth = items.filter((row) => kinds.get(row.key) === kind && row.truth);
    const found = truth.filter((row) => row.found?.visible).map((row) => ({ x: row.found.x, y: row.found.y }));
    let best = null;
    // pad with nulls so every known place is assigned a found landmark or nothing
    const slots = [...found, ...Array(Math.max(0, truth.length - found.length)).fill(null)];
    for (const order of permutations(slots.map((_, i) => i))) {
      const pick = truth.map((row, i) => (slots[order[i]] ? dist(slots[order[i]], row.truth) : 100));
      const total = pick.reduce((a, b) => a + b, 0);
      if (!best || total < best.total) best = { total, pick };
    }
    truth.forEach((row, i) => out.push({ key: row.key, kind, displacement: best.pick[i] }));
  }
  return out;
}

const PLACES = ["mine", "village", "road", "inn", "hall"], MAPS = ["region", "town-reach", "town-greywater"];
// The command line runs only when this file is the script run (another script may import it).
const main = !!process.argv[1] && import.meta.url.endsWith("/" + path.basename(process.argv[1]));
const [command] = main ? process.argv.slice(2) : [];
if (main && (!command || command === "table2")) table2();
function table2() {
const summary = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return { max: sorted.length ? sorted[sorted.length - 1] : null, median: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null, lost: values.filter((v) => v === 100).length, n: values.length };
};
const table = {};
for (const [key, check] of Object.entries(results.checks)) {
  const id = check.id;
  const items = MAPS.includes(id) ? matchMap(id, check.items) : check.items.filter((row) => row.displacement !== null).map((row) => ({ key: row.key, displacement: row.displacement }));
  table[key] = { id, ...summary(items.map((row) => row.displacement)), items };
}
writeFileSync(`${DIR}/measure.json`, JSON.stringify(table, null, 1) + "\n");

const cell = (key) => { const row = table[key]; return row ? `${row.max} / ${row.median} / ${row.lost} of ${row.n}` : "—"; };
const lines = [
  "| place | the sketch itself (the check's own error) | FLUX.2 [pro] edit | Nano Banana Pro edit | FLUX.2 [flash] edit, guidance 4 |",
  "|---|---|---|---|---|",
  ...PLACES.map((id) => `| ${id} | ${cell(`sketch-${id}`)} | ${cell(`${id}-flux`)} | ${cell(`${id}-nano`)} | ${id === "mine" ? cell("mine-flash-g4") : "—"} |`),
  ...MAPS.map((id) => `| ${id} (map) | ${cell(`sketch-${id}`)} | ${cell(`${id}-flux`)} | ${cell(`${id}-nano`)} | ${cell(`${id}-flash-g4`)} |`),
  "",
  "Each cell: max / median displacement in % of the picture / features lost, of the features measured.",
  "",
  "| sweep (mine, FLUX.2 [flash] edit) | guidance 1 | guidance 4 | guidance 10 |",
  "|---|---|---|---|",
  `| max / median / lost | ${cell("mine-flash-g1")} | ${cell("mine-flash-g4")} | ${cell("mine-flash-g10")} |`,
];
writeFileSync(`${DIR}/measure.md`, lines.join("\n") + "\n");
console.log(lines.join("\n"));
}

// ---------------------------------------------------------------------------------------------------------------------
// ENGINE_2D_3A Part 1: the ruler. Per thing of the sketch, at the point the sketch put it: «is there <the thing>? yes /
// no / something else», the whole picture and a 48-art-pixel crop round the point attached (Claude Sonnet 5.5 through
// fal's OpenRouter [Vision] endpoint, one call per picture, every thing in it). A «no» is a loss (100); «something
// else» is logged with what was seen (100 too, counted apart); a «yes» gives the thing's centre in the crop.
//   FAL_KEY=… node scripts/engine/engine-2d-2-measure.mjs ruler <id> <picture> [tag] [--sketch <dir>] [--words old|new]
//   node scripts/engine/engine-2d-2-measure.mjs table3
// <id>: a place or a map of the sketch set in <dir> (default: ENGINE_2D_2's sketches); `--words old` asks a map's marks
// in ENGINE_2D_2's words (what its painter was told the glyphs are), `new` in this stage's map-thing words.
export const RULER_DIR = "docs/runs/engine-2d-3a/ruler";
export const CHECK_MODEL = "anthropic/claude-sonnet-5.5";
/** ENGINE_2D_2's words for a map mark (engine-2d-2-paint.mjs KIND_WORD): what the old painter was told each glyph is. */
const OLD_MAP_WORDS = { mine: "a mine head", village: "a village of cottages", road: "a ford on a moor road", inn: "an inn", hall: "a stone hall", other: "a notable building or walled town" };
/** …and the glyph its sketch drew for each (engine-2d-2-paint.mjs KIND_GLYPH): a painting of an old sketch may keep it. */
const OLD_MAP_GLYPHS = { mine: "a dark triangle", village: "an orange square", road: "a yellow diamond", inn: "a red house shape", hall: "a tall grey-blue bar", other: "a pale disc" };
const oldMapWords = (kind) => `${OLD_MAP_WORDS[kind] ?? OLD_MAP_WORDS.other} (the sketch marked it as ${OLD_MAP_GLYPHS[kind] ?? OLD_MAP_GLYPHS.other}; a painting shows it as a small landmark of that kind, or keeps the mark)`;
const flagOf = (args, name, fallback) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : fallback; };
const pngSize = (bytes) => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
const jpegSize = (bytes) => { for (let i = 2; i < bytes.length;) { const marker = bytes[i + 1], len = bytes.readUInt16BE(i + 2); if (marker >= 0xc0 && marker <= 0xc3) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)]; i += 2 + len; } return null; };
export const sizeOf = (file) => { const bytes = readFileSync(file); return file.endsWith(".png") ? pngSize(bytes) : jpegSize(bytes); };

/** The things of one sketch: a scene's sheet features, or a map's marks, each with the point the sketch put it at. */
export async function rulerThings(id, sketchDir, words) {
  const positions = JSON.parse(readFileSync(path.join(sketchDir, "positions.json"), "utf8"));
  const known = positions[id]?.positions;
  if (!known) throw new Error(`no sketch positions for ${id} in ${sketchDir}`);
  const marksFile = path.join(sketchDir, "marks.json");
  const mapMarks = existsSync(marksFile) ? JSON.parse(readFileSync(marksFile, "utf8"))[id] : null;
  if (mapMarks) {
    const thingWords = words === "new" ? (await import("../../src/lib/live2d-gl/region-things.ts")).mapThingWords : oldMapWords;
    return { place: mapMarks.title, map: true, things: mapMarks.marks.filter((row) => known[row.key]).map((row) => ({ key: row.key, ...known[row.key], shape: null, label: row.name, description: thingWords(row.kind, row) })) };
  }
  const sheets = await import("./engine-2d-3a-sheets.mjs");
  const { sheet, name } = sheets.sheetOf(id);
  return { place: name, map: false, things: sheet.features.filter((row) => known[row.key]).map((row) => ({ key: row.key, ...known[row.key], shape: row.shape ?? null, label: row.label, description: row.description ?? "", kind: row.kind })) };
}

// ENGINE_2D_3C: `dir` — a later stage keeps its own ruler results and crops (default: ENGINE_2D_3A's).
const readRuler = (dir = RULER_DIR) => { const file = path.join(dir, "results.json"); return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}; };
/** The ruler on one picture; a picture already measured under the same tag is not measured again (no paid step repeats). */
export async function ruler(id, file, options = {}) {
  const { rulerCrop, rulerRequest, parseRulerReply, rulerRows, rulerSummary } = await import("../../src/lib/live2d-gl/sketch-ruler.ts");
  const { falCall } = await import("./engine-2d-3a-ledger.mjs");
  const tag = options.tag ?? path.basename(file).replace(/\.[a-z]+$/, "");
  const dir = options.dir ?? RULER_DIR;
  const all = readRuler(dir);
  if (all[tag] && !options.again) { console.log("measured", tag); return all[tag]; }
  const sketchDir = options.sketchDir ?? "docs/runs/engine-2d-2/sketch";
  const { place, map, things } = await rulerThings(id, sketchDir, options.words ?? "old");
  const [width, height] = sizeOf(file);
  const crops = things.map((row) => rulerCrop(row, width, height));
  mkdirSync(path.join(dir, "crops"), { recursive: true });
  // a repeat pass (tag «…-rN») draws the same crops: no second sheet
  const sheet = /-r\d+$/.test(tag) ? [] : [path.join(dir, "crops", `${tag}.jpg`)];
  const done = spawnSync("python3", ["-I", "scripts/engine/sketch-crops.py", file, JSON.stringify(crops), ...sheet], { encoding: "utf8", maxBuffer: 64 << 20 });
  if (done.status !== 0) throw new Error(done.stderr);
  const images = JSON.parse(done.stdout);
  const request = rulerRequest({ place, map, things });
  const { value, ledger } = await falCall({
    endpoint: "openrouter/router/vision", purpose: `${options.purpose ?? "Part 1"} ruler ${tag}`, inputSize: `${path.basename(file)} ${width}×${height} + ${things.length} crops of 256 px + ${request.text.length} chars`,
    units: 3, unitsNote: "estimate for the guard; the cost is the reply's usage.cost",
    input: { model: CHECK_MODEL, system_prompt: request.system, prompt: request.text, image_urls: [images.whole, ...images.crops], max_tokens: 8000, reasoning: true, temperature: 0 },
  });
  const output = String(value.output ?? "");
  const items = parseRulerReply(output, request.keys);
  const rows = items ? rulerRows(items, things, width, height) : [];
  const row = { id, file, sketchDir, words: options.words ?? "old", check: CHECK_MODEL, usd: ledger.usd, parsed: !!items, width, height, rows, ...rulerSummary(rows), ...(items ? {} : { raw: output.slice(-800) }) };
  const latest = readRuler(dir);
  latest[tag] = row;
  writeFileSync(path.join(dir, "results.json"), JSON.stringify(latest, null, 1) + "\n");
  console.log("ruler", tag, `found ${row.found}/${row.n}`, "max", row.max, "median", row.median, "lost", row.lost, "other", row.other, "usd", ledger.usd);
  return row;
}

if (command === "ruler") {
  const args = process.argv.slice(3);
  const [id, file, tag] = args.filter((arg, i) => !arg.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
  await ruler(id, file, { tag, sketchDir: flagOf(args, "--sketch", undefined), words: flagOf(args, "--words", "old"), again: args.includes("--again") });
}

/** `table3`: per picture of ENGINE_2D_2, the old search check (paint/measure.json: max / median / lost) beside the ruler
 * (max / median / lost («no») / other); the bare sketches with both ruler passes. Writes ruler/table-2d2.md. */
function table3() {
  const old = JSON.parse(readFileSync(`${DIR}/measure.json`, "utf8"));
  const ruler = readRuler();
  const oldCell = (key) => { const row = old[key]; return row ? `${row.max} / ${row.median} / ${row.lost} of ${row.n}` : "—"; };
  const newCell = (key) => { const row = ruler[key]; return row ? `${row.max} / ${row.median} / ${row.lost} + ${row.other} other, of ${row.n}` : "—"; };
  const ids = ["mine", "village", "road", "inn", "hall", "region", "town-reach", "town-greywater"];
  const pictures = ["nano", "flux", "flash-g4", "flash-g1", "flash-g10", "flux-v0"];
  const lines = [
    "| picture | old search check: max / median / lost | ruler: max / median / lost + other |",
    "|---|---|---|",
    ...ids.map((id) => `| ${id} — the sketch itself | ${oldCell(`sketch-${id}`)} | ${newCell(`sketch-${id}-r5`)} · again: ${newCell(`sketch-${id}-r6`)} |`),
    "| region-plus — the sketch itself | — | " + `${newCell("sketch-region-plus-r5")} · again: ${newCell("sketch-region-plus-r6")} |`,
    ...ids.flatMap((id) => pictures.filter((p) => ruler[`${id}-${p}`]).map((p) => `| ${id} — ${{ nano: "Nano Banana Pro", flux: "FLUX.2 [pro]", "flash-g4": "FLUX.2 [flash] g4", "flash-g1": "FLUX.2 [flash] g1", "flash-g10": "FLUX.2 [flash] g10", "flux-v0": "FLUX.2 [pro] v0" }[p]} | ${oldCell(`${id}-${p}`)} | ${newCell(`${id}-${p}`)} |`)),
    `| region-plus — inpaint (Nano Banana Pro) | — | ${newCell("inpaint-region-nano-nano")} |`,
    "",
    "Each cell: displacement in % of the picture (max / median), things lost. Old: the search check (ENGINE_2D_2, maps re-matched within each kind); not found = 100. Ruler: «no» = lost (100); «other» = something else at the point (100, counted apart).",
  ];
  const sketches = ids.concat("region-plus");
  const passes = ["r5", "r6"].map((pass) => sketches.reduce((acc, id) => { const row = ruler[`sketch-${id}-${pass}`]; return { found: acc.found + row.found, n: acc.n + row.n }; }, { found: 0, n: 0 }));
  lines.push("", `Ruler's error on the bare sketches: found ${passes.map((p) => `${p.found} of ${p.n} (${(100 * p.found / p.n).toFixed(1)} %)`).join(" and, run again, ")}.`);
  writeFileSync(path.join(RULER_DIR, "table-2d2.md"), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
}
if (command === "table3") table3();

/** `table4`: ENGINE_2D_3A Part 2 — the new sketches and their paintings under the ruler, per picture and pooled per painter
 * (scenes, maps), against the recorded target (median ≤ 3 %, max ≤ 10 %, 0 lost). Writes paint/measure.md (3A). */
function table4(prefix = "3a-", out = "docs/runs/engine-2d-3a/paint/measure.md", scenes = ["mine", "village", "road", "inn", "hall"], maps = ["region", "town-reach", "town-greywater"], painters = { nano: "Nano Banana Pro", flash: "FLUX.2 [flash] edit g4" }) {
  const ruler = readRuler();
  const cell = (key) => { const row = ruler[key]; return row ? `${row.max} / ${row.median} / ${row.lost} + ${row.other} of ${row.n}${row.max <= 10 && row.median <= 3 && row.lost + row.other === 0 ? " ✓" : ""}` : "—"; };
  const pool = (keys) => {
    const rows = keys.flatMap((key) => ruler[key]?.rows ?? []);
    const values = rows.map((row) => row.displacement).sort((a, b) => a - b);
    return { n: rows.length, lost: rows.filter((row) => row.answer === "no").length, other: rows.filter((row) => row.answer === "other").length,
      median: values.length ? values[Math.floor(values.length / 2)] : null, max: values.length ? values[values.length - 1] : null,
      within: keys.filter((key) => ruler[key] && ruler[key].max <= 10 && ruler[key].median <= 3 && ruler[key].lost + ruler[key].other === 0).length };
  };
  const pooled = (label, keys) => { const p = pool(keys); return `| ${label} | ${p.max} / ${p.median} / ${p.lost} + ${p.other} of ${p.n} | ${p.within} of ${keys.length} |`; };
  const extra = Object.keys(ruler).filter((key) => key.startsWith(prefix) && /-(v\d|detail)$/.test(key) && [...scenes, ...maps].some((id) => key.startsWith(`${prefix}${id}-`)));
  const lines = [
    `| picture | the sketch itself | ${Object.values(painters).join(" | ")} |`,
    `|---|---|${Object.keys(painters).map(() => "---|").join("")}`,
    ...[...scenes, ...maps].map((id) => `| ${id}${maps.includes(id) ? " (map)" : ""} | ${cell(`${prefix}sketch-${id}`)} | ${Object.keys(painters).map((p) => cell(`${prefix}${id}-${p}`)).join(" | ")} |`),
    ...extra.map((key) => `| ${key.slice(prefix.length)} | — | ${cell(key)} |`),
    "",
    "Each cell (the ruler): displacement max / median in % of the picture / things lost («no») + something else at the point («other»), of the things measured; ✓ = within the recorded target (max ≤ 10 %, median ≤ 3 %, nothing lost or other).",
    "",
    "| pooled | max / median / lost + other | pictures within the target |",
    "|---|---|---|",
    ...Object.entries(painters).flatMap(([p, label]) => [pooled(`${label} — scenes`, scenes.map((id) => `${prefix}${id}-${p}`)), pooled(`${label} — maps`, maps.map((id) => `${prefix}${id}-${p}`))]),
    ...(maps.includes("town-reach") && ruler[`${prefix}town-reach-nano-v2`] ? [pooled("Nano Banana Pro — maps, Vell's Reach on prompt v2", maps.map((id) => `${prefix}${id}-nano${id === "town-reach" ? "-v2" : ""}`))] : []),
    pooled("the sketches themselves — scenes", scenes.map((id) => `${prefix}sketch-${id}`)), pooled("the sketches themselves — maps", maps.map((id) => `${prefix}sketch-${id}`)),
  ];
  writeFileSync(out, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
}
if (command === "table4" && process.argv[3] === "coast")
  table4("3a-", "docs/runs/engine-2d-3a/coast/paint/measure.md", ["coast-gullhaven", "coast-hollow", "coast-pinewood", "coast-watch", "coast-camp", "coast-bells"],
    ["coast-region", "coast-town-gullhaven", "coast-town-hollow"], { nano: "Nano Banana Pro" });
else if (command === "table4") table4();
