// MAPS_2 Part 1 item 2: the pins pass on the repository's own paintings made over a sketch — the app's call
// (src/lib/live2d/server/vision.ts locatePins: Haiku 5.5 with the painting, one call each) and the app's rule
// (src/lib/live2d/pins.ts pinnedPois) — with the pins before (the sketch's points) and after, the pass's confidence, and
// for the ENGINE_2D_3C paintings the 3C ruler's own measurement as the known answer.
//   • ENGINE_2D_3C (Greywater, synthetic): the five places painted over the 3A sketch — Way B by GPT Image 2.5 Sunburst
//     (`B-gpt`, the app's eye-level painter today), Way B by Nano Banana Pro edit (`B-nano`), and C (3A's Nano) — 15
//     paintings; before = the 3A sketch's own points (docs/runs/engine-2d-3a/sketch/positions.json);
//   • ENGINE_2D_3A's coast (synthetic): the six places painted over their sketch by Nano Banana Pro edit — 6 paintings;
//     before = the sketch's points by today's composer (the 3A run kept the sketches, not their points).
// Synthetic records only (src/lib/ui/preview/*-fixture.ts). Money: start it through the stage's paying wrapper (the
// door preload: OpenRouter pinned to Anthropic, `allow_fallbacks: false`, the ledger, the guard; the key by name in the
// process's own environment, read by the app's door, never here). `--dry`: no network, every thing «found» at its
// sketch point ($0).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/maps-2/pins-proof.mjs [--dry] [--only inn-B-gpt,...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { GREYWATER_IDS, greywaterPois, greywaterSheet, greywaterSnapshot } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { COAST_IDS, COAST_PLACES, coastPois, coastSheet, coastSnapshot } from "../../src/lib/ui/preview/coast-fixture.ts";
import { poiCandidates } from "../../src/lib/live2d/scene.ts";
import { pinCounts, pinnedPois, pinPassOf, PINS_MODEL, pinTargets, standsAtOf } from "../../src/lib/live2d/pins.ts";
import { locatePins } from "../../src/lib/live2d/server/vision.ts";
import { anthropicApiKey } from "../../src/lib/server/anthropic-endpoint.ts";
import { engineSceneState } from "../../src/lib/live2d/engine/scene-state.ts";
import { composeScene } from "../../src/lib/live2d-gl/scene-compose.ts";
import { sketchPositions } from "../../src/lib/live2d-gl/scene-renderer.ts";
import { themeOf } from "../../src/lib/live2d-gl/themes.ts";

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const dry = args.includes("--dry");
const only = flag("--only")?.split(",") ?? null;
const OUT = flag("--out") ?? "docs/runs/maps-2/pins";
mkdirSync(OUT, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();

const GREYWATER_PLACES = ["mine", "village", "road", "inn", "hall"];
const THREE_C = [["B-gpt", "GPT Image 2.5 Sunburst over the sketch (Way B)"], ["B-nano", "Nano Banana Pro edit over the sketch (Way B)"], ["C", "Nano Banana Pro edit over the sketch (3A's, C)"]];
const placements = JSON.parse(readFileSync("public/preview/live2d/greywater/3c/placements.json", "utf8"));
const sketchPoints = JSON.parse(readFileSync("docs/runs/engine-2d-3a/sketch/positions.json", "utf8"));

/** One painting to pass: its records, the place's name, the pois at the sketch's points, the ruler's answer if any. */
function greywaterJob(place, candidate, painter) {
  const snapshot = greywaterSnapshot("en");
  const locationId = GREYWATER_IDS[place];
  const sheet = greywaterSheet(place, "en", "day", "clear");
  const at = sketchPoints[place].positions;
  const pois = greywaterPois(place, "en").map((row) => (at[row.key] ? { ...row, x: at[row.key].x, y: at[row.key].y, source: "sheet", approximate: false } : row));
  const placed = placements[place][candidate];
  const ruler = Object.fromEntries(Object.entries(placed.things).map(([key, row]) => [key, row.placedBy === "ruler" ? { x: row.x, y: row.y } : null]));
  return { id: `${place}-${candidate}`, set: "ENGINE_2D_3C", painter, file: `public${placed.url}`, width: placed.width, height: placed.height,
    name: snapshot.locations.find((row) => row.id === locationId).name, snapshot, locationId, sheet, pois, ruler };
}
function coastJob(place) {
  const snapshot = coastSnapshot("en");
  const locationId = COAST_IDS[place];
  const sheet = coastSheet(place, "en");
  const sketch = engineSceneState({ snapshot, locationId, sheet, pois: coastPois(place, "en"), role: null, language: "en", picture: null });
  const at = sketchPositions(composeScene(sketch, themeOf(sketch.placeKind)));
  const pois = coastPois(place, "en").map((row) => (at[row.key] ? { ...row, x: at[row.key].x, y: at[row.key].y, source: "sheet", approximate: false } : row));
  return { id: `coast-${place}`, set: "ENGINE_2D_3A coast", painter: "Nano Banana Pro edit over the sketch", file: `public/preview/live2d/coast/painted/${place}.jpg`, width: 1376, height: 768,
    name: snapshot.locations.find((row) => row.id === locationId).name, snapshot, locationId, sheet, pois, ruler: null };
}
const jobs = [
  ...GREYWATER_PLACES.flatMap((place) => THREE_C.map(([candidate, painter]) => greywaterJob(place, candidate, painter))),
  ...COAST_PLACES.map((place) => coastJob(place)),
].filter((job) => !only || only.includes(job.id));

// --dry: the model's stand-in answers every thing at its sketch point (the script's own path, no network)
const dryFetch = async (_url, init) => {
  const body = JSON.parse(init.body);
  const list = body.messages[0].content.at(-1).text.split("\n").slice(2);
  const pins = list.map((line) => line.split(" — ")[0]).map((key) => ({ key, found: true, x: 0.5, y: 0.5, confidence: 0.9 }));
  return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ pins }) }], usage: { input_tokens: 0, output_tokens: 0 } }), { status: 200, headers: { "content-type": "application/json" } });
};

const pct = (a, b) => (a && b ? Number((Math.hypot(a.x - b.x, a.y - b.y) * 100).toFixed(1)) : null);
const median = (list) => { const v = list.filter((x) => x !== null).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
const rows = [];
const previous = existsSync(`${OUT}/results.json`) ? JSON.parse(readFileSync(`${OUT}/results.json`, "utf8")).rows ?? [] : [];
for (const job of jobs) {
  const kept = previous.find((row) => row.id === job.id && row.dry === dry);
  if (kept && !args.includes("--again")) { rows.push(kept); console.log(`${job.id}: kept from the earlier run`); continue; }
  const candidates = poiCandidates(job.sheet, job.snapshot, job.locationId, null);
  const bytes = new Uint8Array(readFileSync(job.file));
  const located = await locatePins(dry ? "dry" : anthropicApiKey(), candidates, job.name, { bytes, contentType: "image/jpeg" }, dry ? { fetcher: dryFetch } : {});
  if (located.error) { console.log(`${job.id}: ${located.error}`); rows.push({ id: job.id, dry, error: located.error }); continue; }
  const pass = pinPassOf({ pictureId: "00000000-0000-4000-8000-000000000000", model: PINS_MODEL, at: new Date().toISOString(), found: located.found, missed: located.missed, costUsdMicros: located.costUsdMicros });
  const { pois: after, outcome } = pinnedPois(job.pois, pass, standsAtOf(candidates));
  const things = pinTargets(candidates).map((row) => {
    const before = job.pois.find((poi) => poi.key === row.key);
    const moved = after.find((poi) => poi.key === row.key);
    const hit = pass.found.find((pin) => pin.key === row.key) ?? null;
    const ruler = job.ruler ? job.ruler[row.key] ?? null : undefined;
    const b = before && before.x !== null ? { x: before.x, y: before.y } : null, a = moved && moved.x !== null ? { x: moved.x, y: moved.y } : null;
    return { key: row.key, label: row.label, before: b, after: a, outcome: outcome[row.key] ?? "approx", confidence: hit?.confidence ?? null, found: hit ? { x: hit.x, y: hit.y } : null,
      ...(ruler !== undefined ? { ruler, afterVsRulerPct: ruler ? pct(a, ruler) : null, beforeVsRulerPct: ruler ? pct(b, ruler) : null } : {}) };
  });
  const counts = pinCounts(outcome);
  const row = { id: job.id, set: job.set, painter: job.painter, place: job.name, file: job.file, width: job.width, height: job.height, dry, model: PINS_MODEL,
    usage: located.usage, costUsdMicros: located.costUsdMicros, ms: located.elapsedMs, asked: located.asked.length, found: located.found.length, ...counts, things,
    rulerMedian: job.ruler ? { before: median(things.map((row) => row.beforeVsRulerPct ?? null)), after: median(things.map((row) => row.afterVsRulerPct ?? null)) } : null };
  rows.push(row);
  console.log(`${job.id}: asked ${row.asked}, found ${row.found}, moved ${counts.moved}, kept ${counts.kept}, approx ${counts.approx}; $${(located.costUsdMicros / 1e6).toFixed(4)}${row.rulerMedian ? `; vs ruler median ${row.rulerMedian.before}% → ${row.rulerMedian.after}%` : ""}`);
  writeFileSync(`${OUT}/results.json`, JSON.stringify({ stage: "MAPS_2 Part 1", commit, model: PINS_MODEL, rows: [...rows, ...previous.filter((old) => !rows.some((row) => row.id === old.id))] }, null, 1) + "\n");
}
const all = rows.filter((row) => !row.error);
const sum = (key) => all.reduce((total, row) => total + (row[key] ?? 0), 0);
console.log(`\n${all.length} paintings: asked ${sum("asked")}, found ${sum("found")}, moved ${sum("moved")}, kept ${sum("kept")}, approx ${sum("approx")}; $${(sum("costUsdMicros") / 1e6).toFixed(4)}`);
writeFileSync(`${OUT}/results.json`, JSON.stringify({ stage: "MAPS_2 Part 1", commit, model: PINS_MODEL, rows }, null, 1) + "\n");
