// MERGE_PLAY_2 a4.2 / a4.3: the fixtures' palette cards and map twins (Greywater, the Saltreach coast).
//
//   node scripts/engine/map-twin.mjs [greywater|saltreach|all]                              — $0: the palette, the stats, the
//        prompt and the planned call; writes <fixture>/style-palette.json; never calls anything.
//   FAL_KEY=… node scripts/engine/map-twin.mjs all --paid --ledger docs/runs/<stage>-ledger.json [--ceiling 10] [--guard 8]
//        — the paid twin: one Nano Banana Pro edit per fixture (the style picture as the one reference, $0.15 each,
//        $0.30 for both), written beside the style picture as style-map.jpg, a line per call in the ledger
//        (fal-ledger.mjs: guard, licence line, 402 stop), a row in the folder's NOTICE.md. A twin already there is kept.
//
// The palette is the app's own (src/lib/visual-frame/palette.ts: k-means, deterministic); the picture is decoded by
// Python's PIL (as the stage scripts do) at ≤ 512 px wide, like the browser's canvas in the look step.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { kmeansPalette, paletteWords, referenceStats, sideColorsOf } from "../../src/lib/visual-frame/palette.ts";
import { LOOK_FIXTURE_WORDS, lookMapPrompt, lookMapPromptPlain, MAP_TWIN_PRICE_USD_MICROS } from "../../src/lib/visual-frame/look.ts";

/** The fixtures: their style picture and the owner's words they were drawn from. */
const FIXTURES = {
  // ENGINE_2D_2's words for Greywater (scripts/engine/engine-2d-2-style.mjs STYLE_WORDS; that script is not imported: it calls fal when run)
  greywater: { dir: "public/preview/live2d/greywater", words: "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text" },
  // ENGINE_2D_3A's fresh coast campaign «the Saltreach» (its picked look)
  saltreach: { dir: "public/preview/live2d/coast", words: LOOK_FIXTURE_WORDS },
};
const ENDPOINT = "fal-ai/nano-banana-pro/edit";

const args = process.argv.slice(2);
const flag = (name) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const VALUE_FLAGS = new Set(["--ledger", "--ceiling", "--guard"]);
const which = args.find((row, i) => !row.startsWith("--") && !VALUE_FLAGS.has(args[i - 1])) ?? "all";
const names = which === "all" ? Object.keys(FIXTURES) : [which];
if (names.some((name) => !FIXTURES[name])) { console.error(`unknown fixture: ${which} (greywater, saltreach or all)`); process.exit(2); }
const paid = args.includes("--paid");
const ledger = flag("--ledger");
if (paid && !ledger) { console.error("refused: --paid needs --ledger <file> (one line per paid call)"); process.exit(2); }

/** The picture's RGBA at ≤ 512 px wide (PIL, bilinear), with its size. */
function pixelsOf(file, maxWidth = 512) {
  const code = "import sys, struct\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert('RGBA')\nw = min(int(sys.argv[2]), im.width)\nh = max(1, round(im.height * w / im.width))\nim = im.resize((w, h), Image.BILINEAR)\nsys.stdout.buffer.write(struct.pack('<II', w, h) + im.tobytes())";
  const done = spawnSync("python3", ["-I", "-c", code, file, String(maxWidth)], { maxBuffer: 64 * 1024 * 1024 });
  if (done.status !== 0) throw new Error(String(done.stderr));
  const out = done.stdout, width = out.readUInt32LE(0), height = out.readUInt32LE(4);
  return { width, height, rgba: new Uint8Array(out.buffer, out.byteOffset + 8, width * height * 4) };
}

let total = 0;
for (const name of names) {
  const fixture = FIXTURES[name];
  const style = path.join(fixture.dir, "style.jpg"), twin = path.join(fixture.dir, "style-map.jpg");
  const { width, height, rgba } = pixelsOf(style);
  const palette = kmeansPalette(rgba, width, height), stats = referenceStats(rgba, width, height);
  const words = paletteWords(palette);
  const card = { fixture: name, style: style.replaceAll("\\", "/"), decodedAt: `${width}x${height}`, words: fixture.words, palette, ...stats, paletteWords: words, sideColors: sideColorsOf(palette) };
  writeFileSync(path.join(fixture.dir, "style-palette.json"), JSON.stringify(card, null, 1) + "\n");
  const prompt = lookMapPrompt(fixture.words, words);
  console.log(`\n== ${name}: ${style} (${width}×${height} read) → ${path.join(fixture.dir, "style-palette.json")}`);
  console.log(`mean saturation ${stats.saturation} · mean value ${stats.value}`);
  console.log(words);
  console.log(`twin: ${existsSync(twin) ? `${twin} exists — kept, no call` : `${ENDPOINT}, style.jpg as the one reference, 1K 16:9 → ${twin}, about $${(MAP_TWIN_PRICE_USD_MICROS / 1e6).toFixed(2)}`}`);
  console.log(`prompt:\n${prompt}`);
  if (existsSync(twin)) continue;
  if (!paid) { total += MAP_TWIN_PRICE_USD_MICROS / 1e6; continue; }
  const { configureLedger, dataUri, falCall, fetchMedia, LICENCES } = await import("./fal-ledger.mjs");
  // the guard counts the whole ledger: by default the stage's own ceiling and guard (MERGE_PLAY_2: $10, guard $8)
  configureLedger({ ledger, ceiling: Number(flag("--ceiling") ?? 10), guard: Number(flag("--guard") ?? 8), lock: true });
  const input = (text) => ({ prompt: text, image_urls: [dataUri(readFileSync(style), "image/jpeg")], aspect_ratio: "16:9", resolution: "1K", output_format: "jpeg", num_images: 1, limit_generations: true });
  const call = (text, purpose) => falCall({ endpoint: ENDPOINT, input: input(text), purpose, inputSize: `${path.basename(style)} as the one reference; ${text.length} chars; out 1K 16:9`, units: 1, unitsNote: "one image (1K and 2K are the standard rate)" });
  let made;
  try {
    made = await call(prompt, `MERGE_PLAY_2 a4.2 the map twin of ${name}`);
  } catch (error) {
    // one plain re-submit after a content-checker refusal, as the app does; anything else stops
    if (!/content|checker|flagged|safety/i.test(String(error?.message))) throw error;
    made = await call(lookMapPromptPlain(fixture.words), `MERGE_PLAY_2 a4.2 the map twin of ${name} (plain re-submit after a refusal)`);
  }
  writeFileSync(twin, await fetchMedia(made.value.images[0].url));
  total += made.ledger.usd ?? 0;
  const notice = path.join(fixture.dir, "NOTICE.md");
  if (existsSync(notice)) appendFileSync(notice, `| \`style-map.jpg\` | the map twin of \`style.jpg\` (MERGE_PLAY_2 amendment 4.2): the same world seen from above as a painted map, the same look words and palette | Nano Banana Pro edit (\`${ENDPOINT}\`) | ${new Date().toISOString().slice(0, 10)} | ${LICENCES[ENDPOINT].line} |\n`);
  console.log(`painted ${twin} · $${made.ledger.usd} · ledger total $${made.ledger.total}`);
}
console.log(paid ? `\npaid: $${total.toFixed(3)} (the ledger: ${ledger})` : `\n$0 run: nothing called. The twins would cost about $${total.toFixed(2)} (--paid --ledger <file> to make them).`);
