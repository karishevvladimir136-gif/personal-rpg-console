// MERGE_ROUND_2 decisions 11 and 12 — the painters: Seedream 5.5 over the sketch first for scenes and maps (GPT Image 2.5
// Sunburst the fallback without a fal key or on a failed fal call), the seeded town's plan painted by Seedream under the
// drift check, the token cutter on Nano Banana 3 (a PNG on a transparent ground), the ledger priced as fal bills it
// (references counted; the composer's label equal to the charge), and the dungeon painted in play by default, its cost
// counted against the pictures' daily cap (the picture SQL on PGlite). Fake fetchers only: no network, no paid call.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const asTs = (file) => [file, `${file}.ts`, `${file}.tsx`, path.join(file, "index.ts")].find((row) => existsSync(row) && statSync(row).isFile());
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (/^next\/[a-z-]+$/.test(specifier)) return next(`${specifier}.js`, context);
    if (specifier.startsWith("@/")) { const file = asTs(path.join(SRC, specifier.slice(2))); if (file) return next(pathToFileURL(file).href, context); }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
      const file = asTs(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
      if (file) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});
const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const { PAINT_VIEW, PLACE_PAINTERS, paintersFor, paintersForPatch } = await import("../src/lib/visual-frame/place-painters.ts");
const { COMPOSITION_SIZE, FAL_SIZES, TOKEN_CUTTER_MODEL, falChargedUsdMicros, falEndpoint, falImagePriceUsdMicros, falModel, falOutputSize, falRequestBody, generateFalImage } =
  await import("../src/lib/visual-frame/fal-image.ts");
const { PICTURE_MODELS, maxReferencesFor, parsePictureBoard } = await import("../src/lib/visual-frame/pictures.ts");
const { composerPriceExact, composerPriceUsdMicros, composerSize, COMPOSER_ASPECTS } = await import("../src/lib/visual-frame/composer.ts");
const { loadReferences, runPictureJob } = await import("../src/lib/visual-frame/picture-job.ts");
const { PLAN_PAINTER, planPaintPrompt } = await import("../src/lib/live2d/engine/town-plan-paint.ts");
const { driftReason } = await import("../src/lib/live2d/engine/town-plan-drift.ts");
const { rasterTownPlan } = await import("../src/lib/live2d/engine/town-plan-raster.ts");
const { townPlanOf } = await import("../src/lib/live2d/engine/town-plan-records.ts");
const { townSeedSnapshot } = await import("../src/lib/ui/preview/town-seed-1-snapshot.ts");
const { paintTownPlan, planStructure } = await import("../src/lib/server/media/plan-painter.ts");
const { encodeRgbaPng } = await import("../src/lib/server/media/png-encode.ts");
const { DUNGEON_PAINTER, dungeonPaintOn, paintDungeonWith, paintingPriceUsdMicros, sketchFor } = await import("../src/lib/live2d/dungeon/server/paint.ts");
const { mineWalkState } = await import("../src/lib/live2d/dungeon/mine-walk.ts");
const { MINE_IDS } = await import("../src/lib/live2d/dungeon/mine-fixture.ts");
const { isDungeonPicture } = await import("../src/lib/server/media/pictures-store.ts");
const { setup } = await import("./universal-bootstrap-fixture.mjs");

const SEEDREAM = "bytedance/seedream/v5.5/text-to-image";
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json", ...headers } });
/** A fal queue stand-in: every submit answers one request id, the status is completed, the result one picture on fal's
 * media host (no size in the reply, as Seedream's), the picture `bytes`. `units`: fal's billed units on the result. */
function fakeFal(bytes, options = {}) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    const href = String(url);
    calls.push({ url: href, method: init.method ?? "GET", auth: init.headers?.Authorization ?? null, body: init.body ? JSON.parse(init.body) : null });
    if ((init.method ?? "GET") === "POST") return json({ request_id: "req-mr2paint" });
    if (href.endsWith("/status?logs=0")) return json({ status: "COMPLETED" });
    if (href.endsWith("/requests/req-mr2paint")) return json({ images: [{ url: "https://v3.fal.media/files/mr2/out" }] }, 200, options.units ? { "x-fal-billable-units": options.units } : {});
    if (href === "https://v3.fal.media/files/mr2/out") return new Response(bytes, { status: 200 });
    return json({ detail: "unexpected" }, 404);
  };
  return { calls, fetcher };
}
const noWait = async () => {};

// ---- decision 11: the painter by view and key ----

test("decision 11: Seedream 5.5 paints first in every view; Sunburst only when the server has no fal key (or the fal call failed); no key, no painting", () => {
  for (const [task, view] of Object.entries(PAINT_VIEW)) {
    assert.deepEqual(paintersFor(view, { fal: true, openai: true }), ["seedream", "sunburst"], `${task}: Seedream first, Sunburst the fallback`);
    assert.deepEqual(paintersFor(view, { fal: true, openai: false }), ["seedream"], `${task}: no OpenAI key — Seedream alone`);
    assert.deepEqual(paintersFor(view, { fal: false, openai: true }), ["sunburst"], `${task}: no fal key — Sunburst`);
    assert.deepEqual(paintersFor(view, { fal: false, openai: false }), [], `${task}: no key — the render stays`);
  }
  assert.deepEqual(paintersForPatch("gpt-image-2.5-sunburst", "eye", { fal: true, openai: true }), ["sunburst", "seedream"], "a Sunburst painting is patched by Sunburst first");
  assert.deepEqual(paintersForPatch(SEEDREAM, "above", { fal: true, openai: true }), ["seedream", "sunburst"]);
  assert.deepEqual(paintersForPatch("fal-ai/nano-banana-pro", "eye", { fal: true, openai: true }), ["seedream", "sunburst"], "a Nano painting (before the decision) by the fal painter of today");
  // the app's place painter: the fallback runs only after the first painter failed, one call each, the row's model is the maker's
  const place = src("src/lib/server/media/paint-place.ts");
  assert.match(place, /if \(painter === "seedream"\) \{[^]*?generateFalImage\(process\.env\.FAL_KEY \?\? "", \{ model: PLACE_PAINTERS\.seedream\.model, prompt: request\.prompt\("seedream"\), size: "landscape_16_9", format: PAINT_FORMAT, references: request\.references,\n\s+\.\.\.\(request\.resolution === "2K" \? \{ imageSize: SEEDREAM_2K \} : \{\}\) \}\);/);
  assert.match(place, /const SEEDREAM_2K = \{ width: 2560, height: 1440 \} as const;/);
  assert.match(place, /const painterKeys = \(\) => \(\{ fal: !!process\.env\.FAL_KEY, openai: !!process\.env\.OPENAI_API_KEY \}\);/);
  assert.match(place, /export const PAINT_MODEL: FalImageModelId = PLACE_PAINTERS\.seedream\.model;/);
  assert.match(place, /status: "ready", output: [^]*?model: result\.model \}\);/, "the row records the model that made the picture");
});

test("decision 11: Seedream's request — the edit endpoint under its queue root, the sketch first and the style picture second, 1280 × 720 (its smallest 16:9), 2K on ask", async () => {
  const sketch = { bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]), contentType: "image/png" };
  const style = { bytes: jpeg, contentType: "image/jpeg" };
  const input = { model: PLACE_PAINTERS.seedream.model, prompt: "Paint over the first image.", size: "landscape_16_9", format: "jpeg", references: [sketch, style] };
  assert.equal(falEndpoint(input), "bytedance/seedream/v5.5/edit");
  const body = falRequestBody(input);
  assert.deepEqual(body.image_size, { width: 1280, height: 720 }, "landscape_16_9 (1024 × 576) is under Seedream's 921,600 pixels");
  assert.deepEqual(body.image_urls.map((url) => url.slice(0, 15)), ["data:image/png;", "data:image/jpeg"], "the sketch first, the style picture second");
  assert.equal(body.seed, undefined, "Seedream takes no seed");
  assert.equal(body.background, undefined, "a scene is not a cut-out");
  const fal = fakeFal(jpeg);
  const made = await generateFalImage("test-key", input, { fetcher: fal.fetcher, sleep: noWait });
  assert.deepEqual(fal.calls.map((row) => `${row.method} ${row.url}`), [
    "POST https://queue.fal.run/bytedance/seedream/v5.5/edit",
    "GET https://queue.fal.run/bytedance/seedream/requests/req-mr2paint/status?logs=0",
    "GET https://queue.fal.run/bytedance/seedream/requests/req-mr2paint",
    "GET https://v3.fal.media/files/mr2/out",
  ]);
  assert.equal(fal.calls[3].auth, null, "the key never goes to the media host");
  assert.deepEqual([made.width, made.height, made.model, made.endpoint, made.priceUsdMicros], [1280, 720, SEEDREAM, "bytedance/seedream/v5.5/edit", 54_000],
    "no size in the reply: priced at the size asked, $0.03 + 2 × $0.012");
  // the town's 2K detail pass: an explicit size, the 2K tier
  const big = await generateFalImage("test-key", { ...input, references: [style], imageSize: { width: 2560, height: 1440 } }, { fetcher: fakeFal(jpeg).fetcher, sleep: noWait });
  assert.deepEqual([big.width, big.height, big.priceUsdMicros], [2560, 1440, 64_500]);
  assert.throws(() => falRequestBody({ ...input, imageSize: { width: 1024, height: 576 } }), (error) => error.code === "validation", "under Seedream's smallest picture");
  assert.throws(() => falRequestBody({ ...input, model: "fal-ai/flux-2/klein/9b", imageSize: { width: 1280, height: 720 } }), (error) => error.code === "validation", "an explicit size is Seedream's alone");
  assert.equal(falModel(SEEDREAM).offered, false, "the painter is not among the owner's picture models");
  assert.ok(!PICTURE_MODELS.some((row) => row.id === SEEDREAM || row.id === TOKEN_CUTTER_MODEL));
  assert.equal(maxReferencesFor(SEEDREAM), 6, "its reference limit is still known");
});

// ---- decision 11: the seeded town over its plan, under the drift check ----

const planOf = (key) => { const { snapshot, settlementId } = townSeedSnapshot(key); return townPlanOf(snapshot, settlementId); };
const shifted = (picture, tx, ty) => {
  const out = new Uint8Array(picture.data.length);
  for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) {
    const sx = x - tx * 16, sy = y - ty * 16, o = (y * picture.width + x) * 4;
    out[o + 3] = 255;
    if (sx < 0 || sy < 0 || sx >= picture.width || sy >= picture.height) { out.set([184, 173, 122], o); continue; }
    out.set(picture.data.subarray((sy * picture.width + sx) * 4, (sy * picture.width + sx) * 4 + 3), o);
  }
  return encodeRgbaPng(picture.width, picture.height, out);
};

test("decision 11: the seeded town's painter is Seedream over the plan's render (the plan, then the map style), and the drift check still gates it", async () => {
  assert.deepEqual([PLAN_PAINTER.model, PLAN_PAINTER.endpoint], [SEEDREAM, "bytedance/seedream/v5.5/edit"]);
  const plan = planOf("port");
  const structure = planStructure(plan);
  // the plan painted back as itself: every stop kept
  const kept = fakeFal(structure.png);
  const style = { bytes: jpeg, contentType: "image/jpeg" };
  const good = await paintTownPlan("test-key", { plan, style }, { fetcher: kept.fetcher, sleep: noWait });
  const sent = kept.calls[0].body;
  assert.equal(kept.calls[0].url, "https://queue.fal.run/bytedance/seedream/v5.5/edit");
  assert.ok(Buffer.from(sent.image_urls[0].split(",")[1], "base64").equals(Buffer.from(structure.png)), "image 1: the plan's render");
  assert.ok(sent.image_urls[1].startsWith("data:image/jpeg;base64,"), "image 2: the style picture");
  assert.deepEqual([sent.image_size, sent.output_format], [{ width: 1280, height: 768 }, "png"]);
  assert.equal(sent.prompt, planPaintPrompt({ plan, styleImage: true }));
  assert.deepEqual([good.model, good.priceUsdMicros, good.drift.pass, good.drift.moved], [SEEDREAM, 54_000, true, 0]);
  // the plan moved ten tiles across and three down: the stops move — the painting fails, the reason in counts only
  const art = rasterTownPlan(plan, { px: 16, style: "map" });
  const moved = await paintTownPlan("test-key", { plan }, { fetcher: fakeFal(shifted(art, 10, 3)).fetcher, sleep: noWait });
  assert.equal(moved.drift.pass, false);
  assert.ok(moved.drift.moved > 0);
  const reason = driftReason(moved.drift);
  assert.match(reason, /^drift: \d+ stop\(s\) moved more than two cells/);
  assert.ok(reason.length <= 200);
  for (const lot of plan.lots) assert.ok(!reason.includes(lot.name), `the row's (public) error names no place: ${lot.name}`);
  // a painting that cannot be read is not measured — and not shown
  const unread = await paintTownPlan("test-key", { plan }, { fetcher: fakeFal(jpeg).fetcher, sleep: noWait });
  assert.equal(unread.drift, null);
  // the app: the row records Seedream, the style picture goes as image 2, the drift gates the row and the cost stays on it
  const place = src("src/lib/server/media/paint-place.ts");
  assert.match(place, /model: PLAN_PAINTER\.model, styleVersionId: style\?\.id \?\? null, prompt, referenceIds: styleRef && style \? \[style\.id\] : \[\],/);
  assert.match(place, /const result = await paintTownPlan\(process\.env\.FAL_KEY \?\? "", \{ plan: input\.plan, style: styleRef, prompt \}\);\n\s+costUsdMicros = result\.priceUsdMicros;/);
  assert.match(place, /if \(!result\.drift\?\.pass\) throw new Error\(result\.drift \? driftReason\(result\.drift\) : "drift: the painting could not be read"\);/);
  assert.match(place, /updatePictureRow\(pictures, \{ id: baseId, status: "failed", error: reason, costUsdMicros, elapsedMs: Date\.now\(\) - started \}\)/, "a failed painting keeps its cost on the row");
  assert.match(src("scripts/town-seed-1/drift.mjs"), /export \{ ART, planDrift, toArt \} from "\.\.\/\.\.\/src\/lib\/live2d\/engine\/town-plan-drift\.ts";/, "one drift check: the stage's script reads the app's");
});

// ---- decision 11: the token cutter ----

function fakeContext(rows, objects = {}) {
  const updates = [];
  const stored = {};
  const row = (id) => { const r = rows[id]; if (!r) throw Object.assign(new Error("not_found"), { code: "not_found" }); return r; };
  const ctx = {
    campaignId: randomUUID(),
    rpc: async (action, payload) => {
      if (action === "picture.private") return { ...row(payload.id) };
      if (action === "style.private") throw Object.assign(new Error("not_found"), { code: "not_found" });
      if (action === "picture.update") {
        const r = row(payload.id);
        updates.push(payload);
        Object.assign(r, { status: payload.status, costUsdMicros: payload.costUsdMicros ?? r.costUsdMicros, error: payload.error ?? null, model: payload.model ?? r.model,
          ...(payload.output ? { storagePath: payload.output.storagePath, contentType: payload.output.contentType, width: payload.output.width, height: payload.output.height } : {}) });
        return { ...r };
      }
      throw new Error("unexpected " + action);
    },
    storage: { put: async (key, bytes, contentType) => { stored[key] = { bytes, contentType }; }, get: async (key) => objects[key] ?? null },
    sha256: () => "c".repeat(64),
    log: () => {},
  };
  return { ctx, updates, stored };
}
const pictureRow = (over = {}) => ({
  id: randomUUID(), kind: "anchor", subjectKind: "entity", subjectId: randomUUID(), composition: "token", timeline: { timelineId: randomUUID(), epoch: 1 }, version: 1, status: "queued", hidden: false,
  model: TOKEN_CUTTER_MODEL, tier: "fast", trigger: "autopilot", styleVersionId: null, width: null, height: null, costUsdMicros: 0, elapsedMs: null, error: null, caption: "wolf",
  createdAt: new Date().toISOString(), readyAt: null, prompt: "Head-and-shoulders portrait for a round game token.", shot: null, storagePath: null, contentType: null, sha256: null, referenceIds: [], requestId: null, ...over,
});
const png1 = encodeRgbaPng(1, 1, new Uint8Array([0, 0, 0, 0]));

test("decision 11: the token cutter is Nano Banana 3 — a PNG on a transparent background, with the style picture; priced by fal's billed units", async () => {
  assert.equal(TOKEN_CUTTER_MODEL, "google/nano-banana-3");
  assert.equal(falModel(TOKEN_CUTTER_MODEL).transparent, true);
  assert.equal(COMPOSITION_SIZE.token, "square_hd");
  const styleRow = pictureRow({ composition: "portrait", status: "ready", storagePath: "s/style.jpg", model: "fal-ai/flux-2-pro" });
  const token = pictureRow({ referenceIds: [styleRow.id] });
  const { ctx, updates, stored } = fakeContext({ [token.id]: token, [styleRow.id]: styleRow }, { "s/style.jpg": { bytes: jpeg, contentType: "image/jpeg" } });
  const fal = fakeFal(png1, { units: "0.0391" });
  const ready = await runPictureJob(ctx, token.id, { apiKey: "test-key", fetcher: fal.fetcher, sleep: noWait });
  assert.equal(ready.status, "ready");
  assert.equal(fal.calls[0].url, "https://queue.fal.run/google/nano-banana-3/edit");
  const body = fal.calls[0].body;
  assert.deepEqual([body.background, body.output_format, body.aspect_ratio, body.resolution, body.image_urls.length], ["transparent", "png", "1:1", "1K", 1]);
  assert.equal(fal.calls.length, 4, "one submit, never a second");
  assert.equal(Object.values(stored)[0].contentType, "image/png", "kept as PNG: the cut-out's alpha survives");
  assert.equal(updates.at(-1).model, TOKEN_CUTTER_MODEL, "the row records the cutter");
  assert.equal(ready.costUsdMicros, 39_100, "fal's billed units ($1 a unit) when the reply carries them");
  // without the units: the high estimate ($0.08 + $0.004 the reference) — never under
  const second = pictureRow({ referenceIds: [styleRow.id] });
  const two = fakeContext({ [second.id]: second, [styleRow.id]: { ...styleRow } }, { "s/style.jpg": { bytes: jpeg, contentType: "image/jpeg" } });
  const estimated = await runPictureJob(two.ctx, second.id, { apiKey: "test-key", fetcher: fakeFal(png1).fetcher, sleep: noWait });
  assert.equal(estimated.costUsdMicros, 84_000);
  assert.equal(falChargedUsdMicros(TOKEN_CUTTER_MODEL, 1024, 1024, 1, 5), 84_000, "an absurd figure is not taken");
  // only a cut-out model is asked for a transparent ground; a token on any other model stays as it was
  assert.throws(() => falRequestBody({ model: "fal-ai/flux-2/klein/9b", prompt: "x", size: "square_hd", format: "png", transparent: true }), (error) => error.code === "validation");
  assert.throws(() => falRequestBody({ model: TOKEN_CUTTER_MODEL, prompt: "x", size: "square_hd", format: "jpeg", transparent: true }), (error) => error.code === "validation", "transparent needs PNG");
  const service = src("src/lib/server/media/pictures-service.ts");
  assert.match(service, /const model = TOKEN_CUTTER_MODEL;/, "MAPS_2's kind tokens: the cutter, not the fast tier's model");
  assert.match(src("src/lib/visual-frame/picture-job.ts"), /const cutOut = composition === "token" && !!spec && "transparent" in spec;/);
  assert.doesNotMatch(src("src/lib/visual-frame/composer.ts"), /transparent/, "the composer cuts nothing out: its pictures are frames");
});

// ---- decision 11: the ledger as fal bills it ----

test("decision 11: per-megapixel pricing counts the references as fal bills them; per-picture models add theirs; the composer's label is the job's charge", async () => {
  const MP = 1024 * 1024;
  // FLUX.2 edits: output and every input (resized to one megapixel) at the edit rate, rounded up
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2/klein/9b", 1024, 1024, 0), 6_000);
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2/klein/9b", 1024, 1024, 1), 22_000, "fal's own example");
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2/klein/9b", 1024, 768, 3), 44_000, "0.75 + 3 → 4 MP");
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2/klein/4b", 1024, 1024, 1), 20_000);
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2/flash", 1024, 1024, 2), 15_000);
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2-pro", 1024, 1024, 0), 30_000);
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2-pro", 1920, 1080, 0), 45_000, "fal's own example: $0.045");
  assert.equal(falImagePriceUsdMicros("fal-ai/flux-2-pro", 1024, 1024, 1), 45_000, "the first MP, one extra of input");
  // per picture: Seedream 5.5's tiers and its input fee, Grok's, Seedream 5.0's first input free, Nano Pro's flat
  assert.equal(falImagePriceUsdMicros(SEEDREAM, 1280, 720, 0), 30_000);
  assert.equal(falImagePriceUsdMicros(SEEDREAM, 1280, 720, 1), 42_000);
  assert.equal(falImagePriceUsdMicros(SEEDREAM, 1280, 768, 2), 54_000);
  assert.equal(falImagePriceUsdMicros(SEEDREAM, 2560, 1440, 2), 76_500);
  assert.equal(falImagePriceUsdMicros(SEEDREAM, 3840, 2160, 0), 118_500);
  assert.throws(() => falImagePriceUsdMicros(SEEDREAM, 4096, 4096, 0), (error) => error.code === "validation", "past 4K");
  assert.equal(falImagePriceUsdMicros("xai/grok-imagine-image", 1024, 1024, 2), 24_000);
  assert.equal(falImagePriceUsdMicros("bytedance/seedream/v5/pro/text-to-image", 1024, 1024, 1), 67_500);
  assert.equal(falImagePriceUsdMicros("fal-ai/nano-banana-pro", 1376, 768, 3), 150_000);
  assert.equal(MP, 1_048_576, "fal's megapixel");
  // the composer: its label is what the job records — every fal model it offers, every aspect, with and without references
  const compared = [];
  for (const model of PICTURE_MODELS.filter((row) => row.provider === "fal")) {
    assert.equal(composerPriceExact(model.id), true, `${model.id}: a list price`);
    for (const aspect of COMPOSER_ASPECTS) for (const refs of [0, Math.min(2, model.maxReferences)]) {
      const fal = fakeFal(jpeg);
      const made = await generateFalImage("test-key", { model: model.id, prompt: "A quay at dusk.", size: composerSize(model.id, aspect), format: "jpeg",
        references: Array.from({ length: refs }, () => ({ bytes: jpeg, contentType: "image/jpeg" })) }, { fetcher: fal.fetcher, sleep: noWait });
      assert.equal(composerPriceUsdMicros(model.id, aspect, refs), made.priceUsdMicros, `${model.id} ${aspect} with ${refs} reference(s): the button is the charge`);
      compared.push(model.id);
    }
  }
  assert.ok(new Set(compared).size >= 8, "the catalogue's fal models compared");
  assert.equal(composerPriceExact(TOKEN_CUTTER_MODEL), false, "a model billed by tokens is an estimate, «≈»");
  // the pictures' own estimate uses the size the model draws (Seedream's smallest picture)
  assert.deepEqual(falOutputSize(SEEDREAM, "landscape_4_3"), [1152, 864]);
  assert.deepEqual(falOutputSize("fal-ai/flux-2/klein/9b", "landscape_4_3"), [...FAL_SIZES.landscape_4_3]);
});

// ---- decision 12: the dungeon painted in play ----

test("decision 12: the dungeon's painting is on by default — off only by the server's switch or without a fal key; Seedream over its sketch at $0.042", () => {
  assert.equal(dungeonPaintOn({ FAL_KEY: "k" }), true, "unset: on");
  assert.equal(dungeonPaintOn({ FAL_KEY: "k", RPG_DUNGEON_PAINT: "1" }), true);
  for (const off of ["0", "off", "false", "no", " OFF "]) assert.equal(dungeonPaintOn({ FAL_KEY: "k", RPG_DUNGEON_PAINT: off }), false, `RPG_DUNGEON_PAINT=${off}`);
  assert.equal(dungeonPaintOn({ RPG_DUNGEON_PAINT: "1" }), false, "no fal key: off");
  assert.equal(DUNGEON_PAINTER, SEEDREAM);
  const level1 = mineWalkState().levels[MINE_IDS.level1];
  assert.equal(paintingPriceUsdMicros(sketchFor(level1).frame), 42_000, "about $0.04 a painting (Nano Pro's was $0.15)");
  const painting = src("src/lib/live2d/dungeon/server/painting.ts");
  assert.match(painting, /if \(!dungeonPaintOn\(\{ RPG_DUNGEON_PAINT: process\.env\.RPG_DUNGEON_PAINT, FAL_KEY: process\.env\.FAL_KEY \}\)\) return \{ status: "off" \};/);
  assert.doesNotMatch(painting, /RPG_DUNGEON_PAINT !== "1"/, "no longer opt-in");
  // the fog-cut is as it was: GET hands out only the cut copy of the stored painting
  assert.match(painting, /return stored \? cutPainting\(stored\.bytes, level, exploration\) : null;/);
});

test("decision 12: a dungeon painting is a picture row under the daily cap (the picture SQL on PGlite) — its cost counted, kept once per sketch, refused when the cap is spent, its pixels behind the fog-cut only", async () => {
  const f = await setup(undefined, "en", Infinity);
  try {
    await f.create();
    await f.startOpening();
    const cid = f.cid;
    const snapshot = await f.snapshot();
    const here = snapshot.locations.find((row) => row.campaign_id === cid && (row.status === "visited" || row.status === "known"));
    assert.ok(here && snapshot.timeline, "a known place and a timeline");
    const objects = new Map();
    const events = [];
    const ctx = {
      campaignId: cid, ownerId: f.owner,
      rpc: async (action, payload = {}) => {
        try { return (await f.one("select public.rpg_pictures($1,$2,$3,$4::jsonb) result", [f.owner, cid, action, JSON.stringify(payload)])).result; }
        catch (error) { const code = /rpg_([a-z_]+)/.exec(String(error?.message ?? ""))?.[1]; throw code ? Object.assign(new Error(code), { code }) : error; }
      },
      storage: { put: async (key, bytes, contentType) => { objects.set(key, { bytes, contentType }); }, get: async (key) => objects.get(key) ?? null },
      sha256: (bytes) => createHash("sha256").update(bytes).digest("hex"),
      log: (event, data) => events.push({ event, ...data }),
    };
    const board = async () => parsePictureBoard(await ctx.rpc("read"));
    const before = await board();
    const state = mineWalkState();
    const level1 = state.levels[MINE_IDS.level1], level2 = state.levels[MINE_IDS.level2];
    // decision 12: under the campaign's pictures (the picture table refuses any other path for a row's pixels)
    const pathOf = (key) => `${cid}/pictures/dungeon/${here.id}/${key}.png`;
    const deps = (fetcher) => ({ ctx, falKey: "test-key", fetcher, sleep: noWait, timeline: async () => (await f.snapshot()).timeline });
    // the painter answers with a picture of the sketch's own aspect (Seedream sends no size)
    const fal = fakeFal(sketchFor(level1).png);
    const painted = await paintDungeonWith(deps(fal.fetcher), { locationId: here.id, level: level1, pathOf });
    assert.deepEqual(painted, { status: "painted", priceUsdMicros: 42_000 });
    assert.equal(fal.calls[0].url, "https://queue.fal.run/bytedance/seedream/v5.5/edit");
    assert.equal(fal.calls[0].body.image_urls.length, 1, "the sketch alone");
    assert.equal(fal.calls[0].body.output_format, "png");
    const after = await board();
    assert.equal(after.today.count, before.today.count + 1, "the painting counts as a picture of the day");
    assert.equal(after.today.costUsdMicros, before.today.costUsdMicros + 42_000, "its cost is in the day's spend");
    const row = after.pictures.find((picture) => picture.composition === "battle" && picture.subjectId === here.id);
    assert.deepEqual([row.status, row.model, row.costUsdMicros, row.kind], ["ready", SEEDREAM, 42_000, "anchor"]);
    const secret = await ctx.rpc("picture.private", { id: row.id });
    assert.equal(secret.storagePath, pathOf(sketchFor(level1, "").key));
    assert.ok(objects.has(secret.storagePath), "the painting is kept under the sketch's key");
    assert.deepEqual(Object.keys(secret.shot), ["dungeon"]);
    assert.equal(isDungeonPicture(secret), true, "the picture door refuses it (signedPictureUrl)");
    assert.equal(isDungeonPicture({ shot: { twoHands: {} } }), false);
    assert.deepEqual(await loadReferences(ctx, [row.id]), [], "never a reference for another picture");
    assert.match(src("src/lib/server/media/pictures-store.ts"), /if \(picture\.status !== "ready" \|\| !picture\.storagePath \|\| isDungeonPicture\(picture\)\) throw new PersistenceError\("not_found"\);/);
    // the same sketch again: kept, nothing asked
    const again = fakeFal(sketchFor(level1).png);
    assert.deepEqual(await paintDungeonWith(deps(again.fetcher), { locationId: here.id, level: level1, pathOf }), { status: "kept" });
    assert.equal(again.calls.length, 0);
    // a painting DUNGEON_1 kept at its own path is still its sketch's painting: kept, nothing asked
    const legacyPathOf = (key) => `${f.owner}/${cid}/dungeon/${here.id}/${key}.png`;
    const level3 = state.levels[MINE_IDS.level3];
    objects.set(legacyPathOf(sketchFor(level3, "").key), { bytes: sketchFor(level3).png, contentType: "image/png" });
    const old = fakeFal(jpeg);
    assert.deepEqual(await paintDungeonWith(deps(old.fetcher), { locationId: here.id, level: level3, pathOf, legacyPathOf }), { status: "kept" });
    assert.equal(old.calls.length, 0);
    const route = src("src/lib/live2d/dungeon/server/painting.ts");
    assert.match(route, /const pathOf = \(campaignId: string, locationId: string, key: string\) => `\$\{campaignId\}\/pictures\/dungeon\/\$\{locationId\}\/\$\{key\}\.png`;/);
    assert.match(route, /\?\? \(await ctx\.storage\.get\(legacyPathOf\(ctx\.ownerId, campaignId, locationId, key\)\)\);/, "the fog-cut reads DUNGEON_1's paintings too");
    // the cap spent: a new sketch is refused before the painter is asked; no row made
    await ctx.rpc("settings.save", { expectedRevision: after.settings.revision, frames: after.settings.frames, quality: after.settings.quality, dailyCap: after.today.count,
      director: after.settings.director, autopilot: after.settings.autopilot, models: after.settings.models });
    const capped = fakeFal(sketchFor(level2).png);
    assert.deepEqual(await paintDungeonWith(deps(capped.fetcher), { locationId: here.id, level: level2, pathOf }), { status: "cap" });
    assert.equal(capped.calls.length, 0, "no paid call past the cap");
    assert.equal((await board()).today.count, after.today.count, "no row past the cap");
    // a painting fal charged for that cannot be read: failed, its cost still on the row
    await ctx.rpc("settings.save", { expectedRevision: (await board()).settings.revision, frames: after.settings.frames, quality: after.settings.quality, dailyCap: after.today.count + 5,
      director: after.settings.director, autopilot: after.settings.autopilot, models: after.settings.models });
    const unreadable = await paintDungeonWith(deps(fakeFal(jpeg).fetcher), { locationId: here.id, level: level2, pathOf });
    assert.deepEqual(unreadable, { status: "failed", priceUsdMicros: 42_000 });
    const failed = (await board()).pictures.find((picture) => picture.composition === "battle" && picture.status === "failed");
    assert.deepEqual([failed.costUsdMicros, failed.error], [42_000, "dungeon_painting_unreadable"], "the error is a code, never the level");
    assert.ok(events.some((row) => row.event === "dungeon_painted") && events.some((row) => row.event === "dungeon_paint_failed"));
    // off: no key
    assert.deepEqual(await paintDungeonWith({ ...deps(fakeFal(jpeg).fetcher), falKey: "" }, { locationId: here.id, level: level2, pathOf }), { status: "off" });
  } finally { await f.db.close(); }
});
