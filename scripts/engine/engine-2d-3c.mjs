// ENGINE_2D_3C: three ways to paint a scene, GPT as a painter, towns laid out by the water. Every paid call goes through
// this stage's ledger (engine-2d-3c-ledger.mjs: fal with FAL_KEY in this process only; OpenAI through the app's own
// openai-image.ts with APP_OPENAI_API_KEY). A picture or a ruler answer that exists is never paid for again.
//   FAL_KEY=… node scripts/engine/engine-2d-3c.mjs prompt <a|b> <place>
//   FAL_KEY=… node scripts/engine/engine-2d-3c.mjs a <place> <nano|gpt|gpt2>     Way A: free painting + the search ruler (+ one repaint)
//   FAL_KEY=… node scripts/engine/engine-2d-3c.mjs b <place> <nano|gpt>          Way B: the sketch with depth + the coordinate ruler
//   FAL_KEY=… node scripts/engine/engine-2d-3c.mjs old <place>                   the search ruler on ENGINE_2D_1's old painting
//   FAL_KEY=… node scripts/engine/engine-2d-3c.mjs map <map> <gpt|gpt2>          Part 2: a map by the 3A sketch route on GPT
//   node scripts/engine/engine-2d-3c.mjs placements | table | balance
// <place>: mine, village, road, inn, hall (Greywater, synthetic). <map>: region, town-reach, town-greywater.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataUri, falBalance, falCall, fetchMedia, openAIImageCall, openAIKeyPresent, Stop } from "./engine-2d-3c-ledger.mjs";
import { CHECK_MODEL, ruler, sizeOf } from "./engine-2d-2-measure.mjs";
import { DETAIL_PROMPT, paintPrompt3, STYLE_WORDS } from "./engine-2d-2-paint.mjs";
import { sheetOf } from "./engine-2d-3a-sheets.mjs";
import { checkRequest, parseCheckReply } from "../../src/lib/live2d/scene.ts";
import { cropToPicture, rulerCrop } from "../../src/lib/live2d-gl/sketch-ruler.ts";
import { GREYWATER } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { COAST_IDS, coastPrep } from "../../src/lib/ui/preview/coast-fixture.ts";
import { LOOK_FIXTURE_WORDS } from "../../src/lib/visual-frame/look.ts";
import { terrainOf, townWaterOf } from "../../src/lib/live2d/engine/region-state.ts";

export const DIR = "docs/runs/engine-2d-3c";
const PAINT = `${DIR}/paint`, RULER = `${DIR}/ruler`, SKETCH_3A = "docs/runs/engine-2d-3a/sketch";
const STYLE = "public/preview/live2d/greywater/style.jpg";
const PLACES = ["mine", "village", "road", "inn", "hall"];
const PUBLIC = "public/preview/live2d/greywater/3c";
for (const dir of [PAINT, RULER, PUBLIC]) mkdirSync(dir, { recursive: true });
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 1) + "\n");
const RESULTS = `${PAINT}/results.json`, SEARCH = `${RULER}/search.json`;
const typeOf = (file) => (file.endsWith(".png") ? "image/png" : "image/jpeg");

// ---- the prompts ------------------------------------------------------------------------------------------------------
const STATE_WORD = { open: "open", closed: "closed", lit: "lit", unlit: "not lit", burning: "burning", broken: "broken" };
/** One thing of the sheet in words: its name, its shape word and state, what it is. */
export function thingPhrase(row) {
  const way = row.kind === "entrance" || row.kind === "exit";
  const shape = row.shape ? (row.shape === "stairs" ? "a stair" : `a ${row.shape}`) : way ? "a way in or out of the place" : null;
  const said = [shape, row.state ? STATE_WORD[row.state] : null].filter(Boolean).join(", ");
  return `${row.label}${said ? ` (${said})` : ""}${row.description ? `: ${row.description.replace(/\.$/, "")}` : ""}`;
}
/** Way A: no sketch — the style, the sheet's summary, every thing with its shape word, the never list, the eye-level view. */
export function promptA(id, options = {}) {
  const { sheet, summary, never } = sheetOf(id);
  const style = options.styleImage ? `in the style of the reference image (${STYLE_WORDS})` : `in this style: ${STYLE_WORDS}`;
  return [
    `A finished painting of one place in a fantasy role-playing game, ${style}.`,
    `The place: ${summary}`,
    `Every one of these things is in the picture, each clearly visible where a player could point at it: ${sheet.features.map(thingPhrase).join("; ")}.`,
    `The light: ${sheet.light}. Daytime, clear weather.`,
    "Eye level, a painter's perspective with depth; the light comes from the sources named.",
    never.length ? `Must not show: ${never.join("; ")}.` : "",
    ...(options.missing?.length ? [`Make sure these are clearly in the picture: ${options.missing.join("; ")}.`] : []),
    "No people, no figures, no text, no letters, no labels, no signature, no frame, no border.",
  ].filter(Boolean).join("\n");
}
/** Way B: the 3A sketch and the 3A obedience prompt, with the flatness taken out. */
export async function promptB(id) {
  const base = await paintPrompt3(id, `${SKETCH_3A}`);
  const { sheet } = sheetOf(id);
  const flat = "Keep the same viewpoint, horizon, walls and floor lines; every thing at the same position, size and outline.";
  if (!base.includes(flat)) throw new Error("the 3A prompt changed: the flat line is not in it");
  return base.replace(flat, `The camera at eye level, a three-quarter view; depth and perspective; the light from the sources in the sketch (${sheet.light}); every thing stays where the sketch puts it.`);
}

// ---- the painters -----------------------------------------------------------------------------------------------------
export const PAINTERS = {
  "nano-t2i": { door: "fal", endpoint: "fal-ai/nano-banana-pro", label: "Nano Banana Pro (text-to-image)" },
  "nano-edit": { door: "fal", endpoint: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro edit" },
  gpt: { door: "openai-image.ts", model: "gpt-image-2.5-sunburst", label: "GPT Image 2.5 Sunburst" },
  gpt2: { door: "openai-image.ts", model: "gpt-image-2", label: "GPT Image 2" },
};
const GPT_SIZE = { width: 1536, height: 864 };
/** One picture: the prompt, the reference pictures in order (Image 1, Image 2, …), the painter. Never painted twice. */
export async function paintOne({ tag, painter, prompt, references, purpose, resolution = "1K" }) {
  const results = readJson(RESULTS, {});
  if (results[tag]) { console.log("exists", tag); return results[tag]; }
  const spec = PAINTERS[painter];
  const file = path.join(PAINT, `${tag}.jpg`);
  const sizes = references.map((ref) => `${path.basename(ref)} ${sizeOf(ref).join("×")}`).join(" + ");
  let row;
  if (spec.door === "fal") {
    const input = { prompt, aspect_ratio: "16:9", resolution, output_format: "jpeg", num_images: 1, ...(references.length ? { image_urls: references.map((ref) => dataUri(readFileSync(ref), typeOf(ref))) } : {}) };
    const { value, ledger } = await falCall({ endpoint: spec.endpoint, input, purpose, units: 1, unitsNote: "one image (1K and 2K are the standard rate)",
      inputSize: `${sizes || "no picture"}; ${prompt.length} chars; out ${resolution} 16:9` });
    const image = value.images[0];
    writeFileSync(file, await fetchMedia(image.url));
    row = { tag, painter, door: "fal", endpoint: spec.endpoint, file, width: image.width, height: image.height, usd: ledger.usd, seconds: ledger.seconds, prompt, references };
  } else {
    const input = { model: spec.model, prompt, ...GPT_SIZE, quality: "high", format: "jpeg",
      references: references.map((ref) => ({ bytes: new Uint8Array(readFileSync(ref)), contentType: typeOf(ref) })) };
    const { result, ledger } = await openAIImageCall({ input, purpose, inputSize: `${sizes || "no picture"}; ${prompt.length} chars; out ${GPT_SIZE.width}×${GPT_SIZE.height} high` });
    writeFileSync(file, result.bytes);
    const [width, height] = sizeOf(file);
    row = { tag, painter, door: "openai-image.ts", model: spec.model, file, width, height, usd: ledger.usd, usage: result.usage, seconds: ledger.seconds, prompt, references };
  }
  const latest = readJson(RESULTS, {});
  latest[tag] = row;
  writeJson(RESULTS, latest);
  console.log("painted", tag, row.width, row.height, "$" + row.usd);
  return row;
}

// ---- the search ruler (Way A, and the old paintings) ------------------------------------------------------------------
/** 3A Part 1's old column: the app's scene check (checkRequest / parseCheckReply) with every thing asked for; it finds
 * each thing anywhere in the picture and gives its centre. Found → its (x, y); not found → lost. */
export async function searchRuler(id, file, tag) {
  const all = readJson(SEARCH, {});
  if (all[tag]) { console.log("searched", tag); return all[tag]; }
  const { sheet, name } = sheetOf(id);
  const request = checkRequest({ ...sheet, features: sheet.features.map((row) => ({ ...row, mustShow: true, brief: `${row.label}: ${row.description}` })) }, name);
  const [width, height] = sizeOf(file);
  const { value, ledger } = await falCall({
    endpoint: "openrouter/router/vision", purpose: `ruler (search mode) ${tag}`, inputSize: `${path.basename(file)} ${width}×${height} + ${request.text.length} chars of sheet`,
    units: 3, unitsNote: "estimate for the guard; the cost is the reply's usage.cost",
    input: { model: CHECK_MODEL, system_prompt: request.system, prompt: `The illustration to check is attached.\n${request.text}`, image_urls: [dataUri(readFileSync(file), typeOf(file))], max_tokens: 8000, reasoning: true },
  });
  const parsed = parseCheckReply(String(value.output ?? ""), request.keys, CHECK_MODEL, Math.round((ledger.usd ?? 0) * 1e6), new Date().toISOString());
  const items = request.keys.map((key) => { const found = parsed?.items.find((row) => row.key === key); return { key, found: !!found?.visible, x: found?.visible ? found.x : null, y: found?.visible ? found.y : null, confidence: found?.confidence ?? 0 }; });
  const row = { id, file, check: CHECK_MODEL, usd: ledger.usd, parsed: !!parsed, width, height, items, n: items.length, found: items.filter((r) => r.found).length, lost: items.filter((r) => !r.found).map((r) => r.key),
    contradictions: parsed?.contradictions ?? [], peopleInBackground: parsed?.peopleInBackground ?? null, ...(parsed ? {} : { raw: String(value.output ?? "").slice(-800) }) };
  const latest = readJson(SEARCH, {});
  latest[tag] = row;
  writeJson(SEARCH, latest);
  console.log("search", tag, `found ${row.found}/${row.n}`, "lost", row.lost.join(",") || "—", "$" + ledger.usd);
  return row;
}

// ---- the ways ---------------------------------------------------------------------------------------------------------
const PAINTER_OF = { nano: { a: "nano-t2i", b: "nano-edit" }, gpt: { a: "gpt", b: "gpt" }, gpt2: { a: "gpt2", b: "gpt2" } };
/** Way A: paint, search; when a thing is lost, one repaint that names the missing things; the picture that loses fewer is
 * kept (the first on a tie); a thing lost on both is reported. */
export async function wayA(id, who) {
  const painter = PAINTER_OF[who].a;
  const styleImage = painter !== "nano-t2i";
  const refs = styleImage ? [STYLE] : [];
  const tag = `${id}-a-${who}`;
  const first = await paintOne({ tag, painter, prompt: promptA(id, { styleImage }), references: refs, purpose: `Part 1 Way A ${tag}` });
  const s1 = await searchRuler(id, first.file, tag);
  const out = { tag, kept: tag, search: s1 };
  if (s1.lost.length) {
    const { sheet } = sheetOf(id);
    const missing = sheet.features.filter((row) => s1.lost.includes(row.key)).map(thingPhrase);
    const again = await paintOne({ tag: `${tag}-r`, painter, prompt: promptA(id, { styleImage, missing }), references: refs, purpose: `Part 1 Way A repaint ${tag}-r` });
    const s2 = await searchRuler(id, again.file, `${tag}-r`);
    if (s2.lost.length < s1.lost.length) { out.kept = `${tag}-r`; out.search = s2; }
    out.repaint = { tag: `${tag}-r`, found: s2.found, lost: s2.lost };
    out.lostAfterRepaint = s1.lost.filter((key) => s2.lost.includes(key));
  }
  const ways = readJson(`${DIR}/ways.json`, {});
  ways[tag] = { ...out, search: undefined, found: out.search.found, n: out.search.n, lost: out.search.lost };
  writeJson(`${DIR}/ways.json`, ways);
  console.log("way A", tag, "kept", out.kept, `found ${out.search.found}/${out.search.n}`, out.lostAfterRepaint ? `lost after one repaint: ${out.lostAfterRepaint.join(", ") || "none"}` : "");
  return out;
}
/** Way B: the 3A sketch and the style picture, the depth prompt; the coordinate ruler (displacement). */
export async function wayB(id, who) {
  const painter = PAINTER_OF[who].b;
  const tag = `${id}-b-${who}`;
  const painted = await paintOne({ tag, painter, prompt: await promptB(id), references: [path.join(SKETCH_3A, `${id}-sketch.png`), STYLE], purpose: `Part 1 Way B ${tag}` });
  const measured = await ruler(id, painted.file, { tag, sketchDir: SKETCH_3A, words: "new", dir: RULER, purpose: "Part 1 Way B" });
  const ways = readJson(`${DIR}/ways.json`, {});
  ways[tag] = { tag, kept: tag, max: measured.max, median: measured.median, lost: measured.lost, other: measured.other, n: measured.n, found: measured.found };
  writeJson(`${DIR}/ways.json`, ways);
  return measured;
}

// ---- Part 2: GPT on the maps by the 3A sketch route -------------------------------------------------------------------
export async function mapGpt(id, who) {
  const tag = `${id}-${who}`;
  const prompt = await paintPrompt3(id, SKETCH_3A, { ticks: true });
  const sketch = path.join(SKETCH_3A, `${id}-sketch-ticks.png`);
  const painted = await paintOne({ tag, painter: who, prompt, references: [sketch, STYLE], purpose: `Part 2 map ${tag}` });
  return ruler(id, painted.file, { tag, sketchDir: SKETCH_3A, words: "new", dir: RULER, purpose: "Part 2" });
}

// ---- placements: where the scene (a) layer puts each hotspot on each candidate ------------------------------------------
/** Per place and candidate: the picture and, per thing, where its hotspot goes — `ruler` (found on the painting: the search
 * ruler's point for Way A, the coordinate ruler's measured centre for B and C) or `sheet` (not found: the sketch's point,
 * and the (b) layer draws the thing on top). The old painting keeps its records' hotspots (no claim). */
export function placements() {
  const ways = readJson(`${DIR}/ways.json`, {});
  const search = readJson(SEARCH, {});
  const coord = readJson(`${RULER}/results.json`, {});
  const ruler3a = readJson("docs/runs/engine-2d-3a/ruler/results.json", {});
  const positions = readJson(path.join(SKETCH_3A, "positions.json"), {});
  const results = readJson(RESULTS, {});
  const out = {};
  const publish = (from, name) => { const to = path.join(PUBLIC, name); copyFileSync(from, to); return `/preview/live2d/greywater/3c/${name}`; };
  for (const id of PLACES) {
    const sheetPoints = positions[id].positions;
    // the things only (a person's hotspot follows the thing they stand at: the scene preview moves it with that thing)
    const things = (fill) => Object.fromEntries(Object.keys(sheetPoints).filter((key) => !key.startsWith("person-")).map((key) => [key, fill(key)]));
    const fromCoord = (row) => things((key) => {
      const item = row.rows.find((r) => r.key === key);
      if (!item || item.answer !== "yes") return { placedBy: "sheet", ...sheetPoints[key] };
      const at = cropToPicture(rulerCrop(item.point, row.width, row.height), row.width, row.height, item.cx ?? 0.5, item.cy ?? 0.5);
      return { placedBy: "ruler", x: Number(at.x.toFixed(4)), y: Number(at.y.toFixed(4)) };
    });
    const fromSearch = (row) => things((key) => {
      const item = row.items.find((r) => r.key === key);
      return item?.found ? { placedBy: "ruler", x: item.x, y: item.y } : { placedBy: "sheet", ...sheetPoints[key] };
    });
    out[id] = {};
    for (const who of ["nano", "gpt", "gpt2"]) {
      const a = ways[`${id}-a-${who}`];
      if (a) { const p = results[a.kept]; out[id][`A-${who}`] = { url: publish(p.file, `${id}-A-${who}.jpg`), width: p.width, height: p.height, things: fromSearch(search[a.kept]) }; }
      const b = ways[`${id}-b-${who}`];
      if (b) { const p = results[b.kept]; out[id][`B-${who}`] = { url: publish(p.file, `${id}-B-${who}.jpg`), width: p.width, height: p.height, things: fromCoord(coord[b.kept]) }; }
    }
    const c = ruler3a[`3a-${id}-nano`];
    out[id].C = { url: publish(`docs/runs/engine-2d-3a/paint/${id}-nano.jpg`, `${id}-C.jpg`), width: c.width, height: c.height, things: fromCoord(c) };
  }
  writeJson(`${PUBLIC}/placements.json`, out);
  console.log("placements", Object.entries(out).map(([id, row]) => `${id}: ${Object.keys(row).join(" ")}`).join(" · "));
  return out;
}

// ---- the table and the rows ------------------------------------------------------------------------------------------
const CANDIDATES = [["old", "(a) ENGINE_2D_1 old painting"], ["a-nano", "A · Nano"], ["a-gpt", "A · GPT 2.5"], ["b-nano", "B · Nano"], ["b-gpt", "B · GPT 2.5"], ["c", "C · 3A Nano"]];
/** Part 1's table: per scene and way, found / lost (all ways), and max / median displacement (B and C only). */
export function table1() {
  const ways = readJson(`${DIR}/ways.json`, {}), search = readJson(SEARCH, {}), coord = readJson(`${RULER}/results.json`, {});
  const ruler3a = readJson("docs/runs/engine-2d-3a/ruler/results.json", {});
  const searchCell = (row) => (row ? `${row.found}/${row.n} found · lost ${row.lost.length}${row.lost.length ? ` (${row.lost.join(", ")})` : ""}` : "not run");
  const coordCell = (row) => (row ? `${row.found}/${row.n} found · lost ${row.lost} + ${row.other} other · max ${row.max} / median ${row.median}` : "not run");
  const cell = (id, cand) => {
    if (cand === "old") return searchCell(search[`${id}-old`]);
    if (cand === "c") return coordCell(ruler3a[`3a-${id}-nano`]);
    const way = ways[`${id}-${cand}`];
    if (!way) return "not run";
    if (cand.startsWith("a-")) return `${searchCell(search[way.kept])}${way.repaint ? `; repaint: ${way.repaint.found}/${search[way.repaint.tag]?.n} found, kept ${way.kept.endsWith("-r") ? "the repaint" : "the first"}${way.lostAfterRepaint?.length ? `; **lost after one repaint: ${way.lostAfterRepaint.join(", ")}**` : ""}` : ""}`;
    return coordCell(coord[way.kept]);
  };
  const lines = [
    `| scene | ${CANDIDATES.map(([, label]) => label).join(" | ")} |`,
    `|---|${CANDIDATES.map(() => "---|").join("")}`,
    ...PLACES.map((id) => `| ${id} | ${CANDIDATES.map(([cand]) => cell(id, cand)).join(" | ")} |`),
  ];
  if (ways["inn-a-gpt2"]) lines.push("", `GPT Image 2 (\`gpt-image-2\`) on the inn, Way A: ${cell("inn", "a-gpt2")}.`);
  // pooled per way and painter
  const pool = (keys, kind) => {
    if (kind === "search") { const rows = keys.map((k) => search[k]).filter(Boolean); return `${rows.reduce((s, r) => s + r.found, 0)}/${rows.reduce((s, r) => s + r.n, 0)} found, ${rows.reduce((s, r) => s + r.lost.length, 0)} lost`; }
    const rows = keys.map((k) => coord[k] ?? ruler3a[k]).filter(Boolean).flatMap((r) => r.rows);
    const values = rows.map((r) => r.displacement).sort((a, b) => a - b);
    return `${rows.filter((r) => r.answer === "yes").length}/${rows.length} found, ${rows.filter((r) => r.answer === "no").length} lost + ${rows.filter((r) => r.answer === "other").length} other, median ${values[Math.floor(values.length / 2)]} / max ${values[values.length - 1]}`;
  };
  lines.push("", "| pooled over the five scenes | |", "|---|---|",
    `| (a) old painting (search ruler) | ${pool(PLACES.map((id) => `${id}-old`), "search")} |`,
    ...["nano", "gpt"].map((who) => `| Way A · ${who === "nano" ? "Nano" : "GPT 2.5"} (search ruler, the kept picture) | ${pool(PLACES.map((id) => ways[`${id}-a-${who}`]?.kept).filter(Boolean), "search")} |`),
    ...["nano", "gpt"].map((who) => `| Way B · ${who === "nano" ? "Nano" : "GPT 2.5"} (coordinate ruler) | ${pool(PLACES.map((id) => `${id}-b-${who}`), "coord")} |`),
    `| C · 3A Nano (coordinate ruler, 3A's answers) | ${pool(PLACES.map((id) => `3a-${id}-nano`), "coord")} |`,
    "", "Search ruler (Way A, the old painting): found / lost of the sheet's things anywhere in the picture (A claims no positions). Coordinate ruler (B, C): at each sketch point yes / no / other; max / median displacement in % of the picture; «other» and «no» count 100.");
  writeFileSync(`${DIR}/measure-scenes.md`, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
}
/** The rows: per scene, (a) old · A-Nano · A-GPT · B-Nano · B-GPT · C, each marked; and all five stacked. */
export async function rows1() {
  const { spawnSync } = await import("node:child_process");
  const ways = readJson(`${DIR}/ways.json`, {}), results = readJson(RESULTS, {});
  mkdirSync(`${DIR}/rows`, { recursive: true });
  const made = [];
  for (const id of PLACES) {
    const items = [`public${GREYWATER[id].picture}=(a) ENGINE_2D_1 old painting@search:${id}-old:${id}`];
    for (const [cand, label] of CANDIDATES.slice(1, 5)) {
      const way = ways[`${id}-${cand}`];
      if (!way) continue;
      items.push(`${results[way.kept].file}=${label}${way.kept.endsWith("-r") ? " (repaint)" : ""}@${cand.startsWith("a-") ? "search" : "coord"}:${way.kept}:${id}`);
    }
    items.push(`docs/runs/engine-2d-3a/paint/${id}-nano.jpg=C · 3A obedient Nano@coord3a:3a-${id}-nano`);
    if (id === "inn" && ways["inn-a-gpt2"]) items.splice(3, 0, `${results[ways["inn-a-gpt2"].kept].file}=A · GPT Image 2@search:${ways["inn-a-gpt2"].kept}:inn`);
    const out = `${DIR}/rows/row-${id}.jpg`;
    const done = spawnSync("python3", ["-I", "scripts/engine/engine-2d-3c-rows.py", out, "480", ...items], { encoding: "utf8" });
    if (done.status !== 0) throw new Error(done.stderr);
    made.push(out);
  }
  const stack = spawnSync("python3", ["-I", "-c", "import sys\nfrom PIL import Image\nims=[Image.open(p) for p in sys.argv[2:]]\nw=max(i.width for i in ims)\nout=Image.new('RGB',(w,sum(i.height for i in ims)),(13,12,11))\ny=0\nfor i in ims:\n  out.paste(i,(0,y)); y+=i.height\nout.save(sys.argv[1],quality=82)", `${DIR}/rows/rows-all.jpg`, ...made], { encoding: "utf8" });
  if (stack.status !== 0) throw new Error(stack.stderr);
  console.log("rows", made.join(" "), `${DIR}/rows/rows-all.jpg`);
}

/** Part 2: the 3A map table with the GPT columns beside Nano (the map's truth is its positions: obedience decides). */
const MAPS = ["region", "town-reach", "town-greywater"];
export async function table2() {
  const { spawnSync } = await import("node:child_process");
  const coord = readJson(`${RULER}/results.json`, {}), ruler3a = readJson("docs/runs/engine-2d-3a/ruler/results.json", {}), results = readJson(RESULTS, {});
  const cell = (row) => (row ? `${row.max} / ${row.median} / ${row.lost} + ${row.other} of ${row.n}${row.max <= 10 && row.median <= 3 && row.lost + row.other === 0 ? " ✓" : ""}` : "—");
  const nanoTag = (id) => (id === "town-reach" ? "3a-town-reach-nano-v2" : `3a-${id}-nano`);
  const lines = [
    "| map | the sketch itself (3A) | Nano Banana Pro (3A) | FLUX.2 [flash] (3A) | **GPT Image 2.5 Sunburst** | GPT Image 2 |",
    "|---|---|---|---|---|---|",
    ...MAPS.map((id) => `| ${id} | ${cell(ruler3a[`3a-sketch-${id}`])} | ${cell(ruler3a[nanoTag(id)])}${id === "town-reach" ? " (v2)" : ""} | ${cell(ruler3a[`3a-${id}-flash`])} | ${cell(coord[`${id}-gpt`])} | ${id === "region" ? cell(coord["region-gpt2"]) : "—"} |`),
    "", "Each cell (the coordinate ruler): max / median displacement in % of the picture / lost + other, of the map's places; ✓ = within 3A's target (max ≤ 10 %, median ≤ 3 %, nothing lost or other). GPT: the 3A sketch route — the ticked sketch as Image 1, the style picture as Image 2, 3A Part 2's map prompt (`paintPrompt3`, ticks) — 1536 × 864, high.",
  ];
  writeFileSync(`${DIR}/measure-maps.md`, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  for (const id of MAPS) {
    const items = [`${SKETCH_3A}/${id}-sketch.png=the sketch (3A)@coord3a:3a-sketch-${id}`, `docs/runs/engine-2d-3a/paint/${nanoTag(id).slice(3)}.jpg=Nano Banana Pro (3A)@coord3a:${nanoTag(id)}`,
      `${results[`${id}-gpt`].file}=GPT Image 2.5 Sunburst@coord:${id}-gpt`, ...(id === "region" ? [`${results["region-gpt2"].file}=GPT Image 2@coord:region-gpt2`] : [])];
    const done = spawnSync("python3", ["-I", "scripts/engine/engine-2d-3c-rows.py", `${DIR}/rows/maps-${id}.jpg`, "560", ...items], { encoding: "utf8" });
    if (done.status !== 0) throw new Error(done.stderr);
  }
}

// ---- Part 3: towns by the water; the detail pass is the default town step -------------------------------------------
const COAST_SKETCH = `${DIR}/coast/sketch`, COAST_STYLE = "public/preview/live2d/coast/style.jpg";
/** Item 9: the house words, in every town prompt. */
export const HOUSE_WORDS = "Houses as roofs of timber and thatch and slate seen from above, each with its yard; never a row of identical boxes.";
/** A coast town's legend: the sea along the bottom takes the river's place (region-state townWaterOf). */
export const COAST_LAND = "The light grey lines are streets and the pale disc in the middle is the market square; the small red-brown blocks are house roofs, green is gardens and fields, the blue water along the bottom is the sea with a pale strip of shore, the light brown lines are roads leaving the town.";
const bigCopy = async (small, big) => {
  if (existsSync(big)) return big;
  const { spawnSync } = await import("node:child_process");
  const done = spawnSync("python3", ["-I", "-c", "import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert('RGB')\nim.resize((im.width * 4, im.height * 4), Image.NEAREST).resize((1280, 720), Image.LANCZOS).save(sys.argv[2])", small, big], { encoding: "utf8" });
  if (done.status !== 0) throw new Error(done.stderr);
  return big;
};
/** The town step: paint over the ticked sketch (Nano edit, the house words), the ruler; the detail pass at 2K (always),
 * the ruler again; the pass is kept unless it loses or changes a place the base painting had. */
export async function townStep(id) {
  const place = id.replace("coast-town-", "");
  const prep = coastPrep("en").places.find((row) => row.locationId === COAST_IDS[place]);
  const water = townWaterOf(terrainOf(prep.where, prep.look));
  const sketchRuler = await ruler(id, path.join(COAST_SKETCH, `${id}-sketch.png`), { tag: `sketch-${id}`, sketchDir: COAST_SKETCH, words: "new", dir: RULER, purpose: "Part 3 the new sketch itself" });
  const prompt = await paintPrompt3(id, COAST_SKETCH, { ticks: true, styleWords: LOOK_FIXTURE_WORDS, houses: HOUSE_WORDS, ...(water === "coast" ? { land: COAST_LAND } : {}) });
  const sketch = await bigCopy(path.join(COAST_SKETCH, `${id}-sketch-ticks-320.png`), path.join(COAST_SKETCH, `${id}-sketch-ticks.png`));
  const base = await paintOne({ tag: `${id}-nano`, painter: "nano-edit", prompt, references: [sketch, COAST_STYLE], purpose: `Part 3 town ${id}` });
  const before = await ruler(id, base.file, { tag: `${id}-nano`, sketchDir: COAST_SKETCH, words: "new", dir: RULER, purpose: "Part 3" });
  const detail = await paintOne({ tag: `${id}-nano-detail`, painter: "nano-edit", prompt: DETAIL_PROMPT, references: [base.file], resolution: "2K", purpose: `Part 3 detail pass (the default town step) ${id}` });
  const after = await ruler(id, detail.file, { tag: `${id}-nano-detail`, sketchDir: COAST_SKETCH, words: "new", dir: RULER, purpose: "Part 3" });
  const kept = after.lost + after.other <= before.lost + before.other ? `${id}-nano-detail` : `${id}-nano`;
  const towns = readJson(`${DIR}/towns.json`, {});
  const cut = (row) => ({ max: row.max, median: row.median, lost: row.lost, other: row.other, n: row.n, found: row.found });
  towns[id] = { water, sketch: cut(sketchRuler), before: cut(before), after: cut(after), kept };
  writeJson(`${DIR}/towns.json`, towns);
  console.log("town", id, "water", water, "before", JSON.stringify(cut(before)), "after", JSON.stringify(cut(after)), "kept", kept);
}
/** Part 3's table and rows: 3A's town · the new sketch · now · now + detail pass. */
export async function table3() {
  const { spawnSync } = await import("node:child_process");
  const towns = readJson(`${DIR}/towns.json`, {}), coord = readJson(`${RULER}/results.json`, {}), ruler3a = readJson("docs/runs/engine-2d-3a/ruler/results.json", {}), results = readJson(RESULTS, {});
  const cell = (row) => (row ? `${row.max} / ${row.median} / ${row.lost} + ${row.other} of ${row.n}${row.max <= 10 && row.median <= 3 && row.lost + row.other === 0 ? " ✓" : ""}` : "—");
  const ids = Object.keys(towns);
  const lines = ["| town | 3A sketch | 3A Nano (no rim fix, no pass) | 3C sketch (rim fix, coast) | now: Nano + house words | now + detail pass (2K) | kept |", "|---|---|---|---|---|---|---|",
    ...ids.map((id) => `| ${id.replace("coast-town-", "")} (${towns[id].water ?? "no water"}) | ${cell(ruler3a[`3a-sketch-${id}`])} | ${cell(ruler3a[`3a-${id}-nano`])} | ${cell(coord[`sketch-${id}`])} | ${cell(coord[`${id}-nano`])} | ${cell(coord[`${id}-nano-detail`])} | ${towns[id].kept.endsWith("detail") ? "the pass" : "the base"} |`),
    "", "Cells: the coordinate ruler — max / median displacement in % / lost + other, of the town's places; ✓ = within 3A's target."];
  writeFileSync(`${DIR}/measure-towns.md`, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  for (const id of ids) {
    const items = [`docs/runs/engine-2d-3a/coast/paint/${id}-nano.jpg=3A (before the rim fix and the pass)@coord3a:3a-${id}-nano`, `${COAST_SKETCH}/${id}-sketch.png=3C sketch (rim fix)@coord:sketch-${id}`,
      `${results[`${id}-nano`].file}=now: Nano + house words@coord:${id}-nano`, `${results[`${id}-nano-detail`].file}=now + detail pass@coord:${id}-nano-detail`];
    const done = spawnSync("python3", ["-I", "scripts/engine/engine-2d-3c-rows.py", `${DIR}/rows/town-${id.replace("coast-town-", "")}.jpg`, "620", ...items], { encoding: "utf8" });
    if (done.status !== 0) throw new Error(done.stderr);
  }
}

// ---- the command line ---------------------------------------------------------------------------------------------------
const main = !!process.argv[1] && import.meta.url.endsWith("/" + path.basename(process.argv[1]));
const [command, id, who] = main ? process.argv.slice(2) : [];
try {
  if (command === "prompt") console.log(id === "a" ? promptA(who, { styleImage: true }) : await promptB(who));
  else if (command === "a" || command === "b") {
    if (who.startsWith("gpt") && !openAIKeyPresent()) console.log("not run: APP_OPENAI_API_KEY is absent");
    else await (command === "a" ? wayA(id, who) : wayB(id, who));
  } else if (command === "old") await searchRuler(id, path.join("public", GREYWATER[id].picture), `${id}-old`);
  else if (command === "map") await mapGpt(id, who);
  else if (command === "placements") placements();
  else if (command === "table") table1();
  else if (command === "rows") await rows1();
  else if (command === "table2") await table2();
  else if (command === "town") await townStep(id);
  else if (command === "table3") await table3();
  else if (command === "balance") console.log(JSON.stringify({ fal: await falBalance(), at: new Date().toISOString() }));
} catch (error) {
  if (error instanceof Stop) { console.error("STOP:", error.message); process.exit(2); }
  throw error;
}
