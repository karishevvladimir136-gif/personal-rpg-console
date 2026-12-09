// WORLD_1 Part 4: the world through the painter, measured. The engine's flat world (the sketch) is painted over by the
// app's current map painter (Nano Banana Pro edit through the app's own fal door, the sketch as image 1 and the map twin
// as image 2); MAPS_2's pins pass (one cheap vision call, through OpenRouter pinned) then says where the painting shows
// each capital and town; the distance from where the sheet has it is 3C's measure — found / of, median displacement in
// % of the picture, a place not found counting 100.
//
//   PREVIEW_URL=… node scripts/world-1/paint.mjs sketch            $0  the sketch and the targets (headless browser)
//   FAL_KEY=…     node scripts/world-1/paint.mjs paint <seed>      $0.15  one painting (never painted twice)
//   node scripts/world-1/paint.mjs pins <seed>                     one pins pass on that painting, through the app's OpenRouter door (never asked twice)
//   node scripts/world-1/paint.mjs measure                         $0  the table
//
// The paid commands run in a process started with only their keys and scripts/world-1/door.mjs preloaded (the pin, the
// ledger, the guard). The preview world is synthetic (an invented sheet); nothing here reads a campaign.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { requirePreviewBase } from "../../tests/preview-target.mjs";
import { anthropicEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";
import { generateFalImage } from "../../src/lib/visual-frame/fal-image.ts";
import { worldPaintPrompt } from "../../src/lib/world/paint.ts";

const DIR = "docs/runs/world-1/paint";
const SEED = "world-1-preview";
const PAINTER = "fal-ai/nano-banana-pro";
const STYLE_WORDS = "hand-painted fantasy map art, muted northern palette, visible brushwork, no text";
const TWIN = "public/preview/live2d/greywater/maps/region.jpg";
mkdirSync(DIR, { recursive: true });
const [command, arg] = process.argv.slice(2);
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 1)}\n`);

async function sketch() {
  const base = requirePreviewBase();
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(`${base}/preview/live2d/world?sketch=1&lang=en&seed=${SEED}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForSelector('[data-testid="world-sketch"][data-ready="1"]', { timeout: 180_000 });
  const { data, targets } = await page.$eval('[data-testid="world-sketch"]', (canvas) => ({ data: canvas.toDataURL("image/png"), targets: JSON.parse(canvas.dataset.targets) }));
  await browser.close();
  writeFileSync(`${DIR}/sketch.png`, Buffer.from(data.split(",")[1], "base64"));
  writeJson(`${DIR}/targets.json`, targets);
  console.log("sketch", `${DIR}/sketch.png`, "targets", targets.length, `(${targets.filter((row) => row.capital).length} capitals)`);
}

async function paint(seed) {
  const file = `${DIR}/world-seed${seed}.jpg`;
  if (existsSync(file)) { console.log("painted already", file); return; }
  const targets = readJson(`${DIR}/targets.json`, null);
  if (!targets || !existsSync(`${DIR}/sketch.png`)) throw new Error("run `sketch` first");
  const prompt = worldPaintPrompt({ styleWords: STYLE_WORDS, styleImage: "map", capitals: targets.filter((row) => row.capital).length });
  writeFileSync(`${DIR}/prompt.txt`, `${prompt}\n`);
  const references = [{ bytes: new Uint8Array(readFileSync(`${DIR}/sketch.png`)), contentType: "image/png" }, { bytes: new Uint8Array(readFileSync(TWIN)), contentType: "image/jpeg" }];
  const made = await generateFalImage(process.env.FAL_KEY ?? "", { model: PAINTER, prompt, size: "landscape_16_9", format: "jpeg", references, seed: Number(seed) }, { timeoutMs: 240_000 });
  writeFileSync(file, made.bytes);
  const log = readJson(`${DIR}/paintings.json`, {});
  log[seed] = { file, model: made.model, endpoint: made.endpoint, width: made.width, height: made.height, priceUsd: made.priceUsdMicros / 1e6, seconds: Math.round(made.elapsedMs / 100) / 10, requestId: made.requestId };
  writeJson(`${DIR}/paintings.json`, log);
  console.log("painted", file, `${made.width}x${made.height}`, `$${(made.priceUsdMicros / 1e6).toFixed(3)}`, `${Math.round(made.elapsedMs / 1000)} s`);
}

/** MAPS_2's own pass (its request, its parser, its model and its trust line), read from its branch: it is not on this one. */
async function maps2Pins() {
  const dir = mkdtempSync(path.join(tmpdir(), "maps2-"));
  writeFileSync(path.join(dir, "pins.ts"), execFileSync("git", ["show", "origin/claude/maps-2:src/lib/live2d/pins.ts"], { encoding: "utf8" }));
  return import(pathToFileURL(path.join(dir, "pins.ts")).href);
}

async function pins(seed) {
  const out = `${DIR}/pins-seed${seed}.json`;
  if (existsSync(out)) { console.log("asked already", out); return; }
  const file = `${DIR}/world-seed${seed}.jpg`;
  const targets = readJson(`${DIR}/targets.json`, null);
  if (!targets || !existsSync(file)) throw new Error("run `sketch` and `paint` first");
  const { pinsRequest, parsePinsReply, PINS_MODEL, PIN_TRUSTED_AT } = await maps2Pins();
  const request = pinsRequest(targets, "the map of a whole world: one continent and its seas, north at the top; no names are written on it");
  // the app's own door (anthropic-endpoint.ts) names the host, the key and the model's id on it; this script names none
  const door = anthropicEndpoint({ ...process.env, ANTHROPIC_PROVIDER: "openrouter" });
  const model = door.modelId(PINS_MODEL);
  const started = Date.now();
  const response = await fetch(door.messagesUrl, {
    method: "POST",
    headers: door.headers(door.apiKey),
    body: JSON.stringify(door.body({ model: PINS_MODEL, max_tokens: 1500, system: request.system,
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: readFileSync(file).toString("base64") } }, { type: "text", text: request.text }] }] })),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`pins pass: HTTP ${response.status} ${JSON.stringify(body).slice(0, 300)}`);
  const text = (body.content ?? []).filter((row) => row.type === "text").map((row) => row.text).join("");
  const parsed = parsePinsReply(text, request.keys);
  writeJson(out, { seed, file, model, trustedAt: PIN_TRUSTED_AT, seconds: Math.round((Date.now() - started) / 100) / 10, usage: body.usage ?? null, provider: body.provider ?? null, asked: request.keys, ...parsed });
  console.log("pins", out, `found ${parsed.found.length}/${request.keys.length}`, "missed", parsed.missed.join(",") || "—");
}

const median = (values) => { const sorted = [...values].sort((a, b) => a - b); return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null; };
function measure() {
  const targets = readJson(`${DIR}/targets.json`, []);
  const rows = [];
  for (const seed of Object.keys(readJson(`${DIR}/paintings.json`, {}))) {
    const pass = readJson(`${DIR}/pins-seed${seed}.json`, null);
    if (!pass) continue;
    const items = targets.map((target) => {
      const hit = pass.found.find((row) => row.key === target.key);
      const trusted = !!hit && hit.confidence >= pass.trustedAt;
      // % of the picture, as 3C counts it; a place not found (or found unsure) counts 100
      const off = hit ? Number((Math.hypot(hit.x - target.x, hit.y - target.y) * 100).toFixed(1)) : null;
      return { key: target.key, name: target.name, capital: target.capital, found: trusted, confidence: hit?.confidence ?? null, displacement: trusted ? off : 100, answered: off };
    });
    const cut = (list) => ({ of: list.length, found: list.filter((row) => row.found).length, median: median(list.map((row) => row.displacement)), max: Math.max(...list.map((row) => row.displacement)),
      medianOfFound: median(list.filter((row) => row.found).map((row) => row.displacement)),
      // beside the measure: every answer the pass gave, whatever its confidence (how far the painter itself strayed)
      answered: list.filter((row) => row.answered !== null).length, medianAnswered: median(list.filter((row) => row.answered !== null).map((row) => row.answered)), within3: list.filter((row) => row.answered !== null && row.answered <= 3).length });
    rows.push({ seed, capitals: cut(items.filter((row) => row.capital)), all: cut(items), items });
  }
  writeJson(`${DIR}/measure.json`, rows);
  for (const row of rows) console.log(`seed ${row.seed}: capitals ${row.capitals.found}/${row.capitals.of} found, median ${row.capitals.median} % (max ${row.capitals.max}); capitals and towns ${row.all.found}/${row.all.of} found, median ${row.all.median} % (max ${row.all.max}); any confidence: capitals ${row.capitals.within3}/${row.capitals.of} within 3 %, all ${row.all.within3}/${row.all.of} within 3 %, median ${row.all.medianAnswered} %`);
}

if (command === "sketch") await sketch();
else if (command === "paint") await paint(arg ?? "1");
else if (command === "pins") await pins(arg ?? "1");
else if (command === "measure") measure();
else { console.error("usage: paint.mjs sketch | paint <seed> | pins <seed> | measure"); process.exit(2); }
