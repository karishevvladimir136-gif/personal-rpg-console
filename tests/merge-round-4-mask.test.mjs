// MERGE_ROUND_4 Part 2, items 4–7 (the owner's decisions on MASK_COMPOSITE_1), $0 — fakes only, no network, no keys.
// 4. Tokens: both stored — the model's full PNG stays the row's picture, the 64-px hard-edged block-mean token is derived
//    beside it (a second file, its metadata on the row's private shot) and is what the grid draws; RPG_TOKEN_EDGE=model
//    keeps the old path (no token).
// 5. The seam line's second trigger: «redo?» also when seam pairs pass 10 % of the mask's edge (GPT's 13 %), while 4 %
//    (Nano's, Seedream's) stays quiet; the agreement trigger stays.
// 6. A failed plan edit leaves the plan render: one call, no second payment, no whole repaint.
// 7. JPEG sources: the painters that can return PNG ask for it; a JPEG painting is refused with a plain reason.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { decodePng, encodePng } from "../src/lib/live2d/dungeon/server/png.ts";
import { AGREEMENT_FLOOR, SEAM_EDGE_WARNING, SEAM_SHARE_LIMIT, SEAM_WARNING, alphaCounts, boxMask, compositeProtected, seamReport, seamWarning } from "../src/lib/pictures/composite.ts";
import { TOKEN_EDGE } from "../src/lib/pictures/token-edge.ts";
import { pictureFilePath, runPictureJob, tokenFileOf, tokenStoragePath } from "../src/lib/visual-frame/picture-job.ts";
import { JPEG_NOT_EDITABLE, editPictureByMask, maskEditRefusal, maskEditRequest, rowSeam } from "../src/lib/visual-frame/picture-edit.ts";
import { PNG_PAINTER_MODELS, TOKEN_CUTTER_MODEL, falImagePriceUsdMicros, falRequestBody, paintsPng } from "../src/lib/visual-frame/fal-image.ts";
import { openAIRequestFields } from "../src/lib/visual-frame/openai-image.ts";
import { PLACE_PAINTERS } from "../src/lib/visual-frame/place-painters.ts";
import { pictureTokenUrl, pictureUrl } from "../src/lib/visual-frame/pictures.ts";
import { PLAN_PAINTER } from "../src/lib/live2d/engine/town-plan-paint.ts";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const noWait = async () => {};
function picture(width, height, at) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return { width, height, data };
}
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json", ...headers } });

/** fal's queue, faked: one submit, the status, the result, the media; every call recorded with its JSON body. */
function fakeFal(bytes, options = {}) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    const href = String(url);
    calls.push({ url: href, method: init.method ?? "GET", body: typeof init.body === "string" ? JSON.parse(init.body) : null });
    if ((init.method ?? "GET") === "POST") return options.submit ? options.submit() : json({ request_id: "req-mr4mask1" });
    if (href.endsWith("/status?logs=0")) return json({ status: "COMPLETED" });
    if (href.endsWith("/requests/req-mr4mask1")) return json({ images: [{ url: "https://v3.fal.media/files/mr4/out", ...(options.size ? { width: options.size[0], height: options.size[1] } : {}) }] }, 200,
      options.units ? { "x-fal-billable-units": options.units } : {});
    if (href === "https://v3.fal.media/files/mr4/out") return new Response(bytes, { status: 200 });
    return json({ detail: "unexpected" }, 404);
  };
  return { calls, fetcher, posts: () => calls.filter((c) => c.method === "POST") };
}
/** The pictures RPC and the bucket, faked over rows in memory (the brief only before «ready», as the database has it). */
function fakeContext(rows, objects = {}, options = {}) {
  const stored = { ...objects };
  const updates = [], briefs = [], created = [], logs = [];
  const row = (id) => { const r = rows[id]; if (!r) throw Object.assign(new Error("not_found"), { code: "not_found" }); return r; };
  const ctx = {
    campaignId: options.campaignId ?? randomUUID(),
    rpc: async (action, payload) => {
      if (action === "picture.private") return { ...row(payload.id) };
      if (action === "picture.create") {
        const r = { ...pictureRow(), ...payload, status: "queued", version: 1, storagePath: null, contentType: null, createdAt: new Date().toISOString() };
        rows[payload.id] = r;
        created.push(payload);
        return { ...r };
      }
      if (action === "picture.brief") {
        if (options.briefFails) throw Object.assign(new Error("rpg_conflict"), { code: "conflict" });
        const r = row(payload.id);
        assert.ok(["queued", "generating"].includes(r.status), "brief only before ready");
        briefs.push({ ...payload, status: r.status });
        Object.assign(r, { prompt: payload.prompt, shot: payload.shot, referenceIds: payload.referenceIds });
        return { ...r };
      }
      if (action === "picture.update") {
        const r = row(payload.id);
        updates.push(payload);
        Object.assign(r, { status: payload.status, costUsdMicros: payload.costUsdMicros ?? r.costUsdMicros, error: payload.error ?? null, model: payload.model ?? r.model,
          ...(payload.output ? { storagePath: payload.output.storagePath, contentType: payload.output.contentType, width: payload.output.width, height: payload.output.height, sha256: payload.output.sha256 } : {}) });
        return { ...r };
      }
      if (action === "style.private") throw Object.assign(new Error("not_found"), { code: "not_found" });
      throw new Error("unexpected " + action);
    },
    storage: { put: async (key, bytes, contentType) => { stored[key] = { bytes, contentType }; }, get: async (key) => stored[key] ?? null },
    sha256: (bytes) => (bytes.byteLength % 16).toString(16).repeat(64),
    log: (event, data) => logs.push({ event, ...data }),
  };
  return { ctx, stored, updates, briefs, created, rows, logs };
}
const pictureRow = (over = {}) => ({
  id: randomUUID(), kind: "anchor", subjectKind: "location", subjectId: randomUUID(), composition: "region", timeline: { timelineId: randomUUID(), epoch: 1 }, version: 1, status: "ready", hidden: false,
  model: PLAN_PAINTER.model, tier: "quality", trigger: "manual", styleVersionId: null, width: 64, height: 64, costUsdMicros: 30_000, elapsedMs: 1, error: null, caption: null,
  createdAt: new Date().toISOString(), readyAt: new Date().toISOString(), prompt: "the plan", shot: { twoHands: { map: { scale: "town", anchorId: randomUUID(), key: "k1" } } },
  storagePath: "c/pictures/old.png", contentType: "image/png", sha256: "a".repeat(64), referenceIds: [], requestId: null, ...over,
});
const tokenRow = (over = {}) => pictureRow({ subjectKind: "entity", composition: "token", status: "queued", storagePath: null, contentType: null, width: null, height: null, model: TOKEN_CUTTER_MODEL,
  tier: "fast", trigger: "autopilot", shot: null, caption: "wolf", prompt: "Head-and-shoulders portrait for a round game token.", ...over });
/** A 256 × 256 cut-out as Nano Banana 3 sends it: an opaque figure with a soft rim (alpha 90) on a transparent ground. */
const CUT_OUT = encodePng(picture(256, 256, (x, y) => {
  const d = Math.hypot(x - 128, y - 128);
  return d < 80 ? [120, 100, 80, 255] : d < 84 ? [200, 190, 180, 90] : [0, 0, 0, 0];
}));

// ---- 4. tokens: both stored ------------------------------------------------------------------------------------------

test("MERGE_ROUND_4 item 4: a token job stores both — the model's full PNG on the row, the 64-px hard-edged token beside it, named on the row's private shot", async () => {
  const row = tokenRow();
  const { ctx, stored, briefs, updates, rows, logs } = fakeContext({ [row.id]: row });
  const fal = fakeFal(CUT_OUT, { units: "0.04", size: [256, 256] });
  const ready = await runPictureJob(ctx, row.id, { apiKey: "test-key", fetcher: fal.fetcher, sleep: noWait });
  assert.equal(ready.status, "ready");
  assert.equal(fal.posts().length, 1, "one call: the token is derived, not drawn");
  // the row's picture: the model's PNG, byte for byte, at the model's size
  const full = `${ctx.campaignId}/pictures/${row.id}.png`;
  assert.equal(rows[row.id].storagePath, full);
  assert.deepEqual(stored[full].bytes, CUT_OUT);
  assert.deepEqual([ready.width, ready.height], [256, 256]);
  assert.equal(updates.at(-1).output.bytes, CUT_OUT.byteLength);
  assert.ok(alphaCounts(decodePng(stored[full].bytes)).partial > 0, "the full picture keeps the model's soft rim (for zoom and later cuts)");
  // the token beside it: 64 px, alpha on or off
  const tokenPath = tokenStoragePath(ctx.campaignId, row.id);
  assert.equal(tokenPath, `${ctx.campaignId}/pictures/${row.id}.token.png`);
  assert.deepEqual(Object.keys(stored).sort(), [full, tokenPath].sort(), "two files, nothing else");
  const token = decodePng(stored[tokenPath].bytes);
  assert.deepEqual([token.width, token.height], [TOKEN_EDGE.px, TOKEN_EDGE.px]);
  assert.equal(alphaCounts(token).partial, 0);
  assert.equal(stored[tokenPath].contentType, "image/png");
  // its metadata on the row's private shot, written while the row was still «generating» (no new column, no migration)
  assert.equal(briefs.length, 1);
  assert.equal(briefs[0].status, "generating");
  assert.equal(briefs[0].prompt, row.prompt, "the brief keeps the prompt");
  assert.deepEqual(briefs[0].referenceIds, row.referenceIds);
  assert.equal("caption" in briefs[0], false, "the caption (the kind) is left as it is");
  assert.deepEqual(tokenFileOf(rows[row.id].shot), { storagePath: tokenPath, contentType: "image/png", width: 64, height: 64, bytes: stored[tokenPath].bytes.byteLength, sha256: ctx.sha256(stored[tokenPath].bytes) });
  assert.equal(logs.find((l) => l.event === "picture_ready").tokenEdge.stored, true);
  // what the grid draws: the token; zoom and the gallery: the full picture
  assert.equal(pictureFilePath(rows[row.id], ctx.campaignId, "token"), tokenPath);
  assert.equal(pictureFilePath(rows[row.id], ctx.campaignId, "full"), full);
  assert.equal(pictureFilePath(rows[row.id], ctx.campaignId), full);
});

test("MERGE_ROUND_4 item 4: over the real rpg_pictures SQL (PGlite, the app's migrations) — the brief names the token while generating, no migration; a ready row takes no later brief", { timeout: 300_000 }, () => {
  const out = execFileSync(process.execPath, ["--experimental-transform-types", "--no-warnings", "tests/merge-round-4-mask-integration.mjs"], {
    cwd: new URL("..", import.meta.url), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 280_000 });
  assert.match(out, /merge-round-4 mask integration: ok/);
});

test("MERGE_ROUND_4 item 4: the grid reader — the token URL asks for the token; an old row (no token) serves its full picture; another campaign's path is never served", () => {
  const campaignId = randomUUID(), pictureId = randomUUID();
  assert.equal(pictureTokenUrl(campaignId, pictureId), `${pictureUrl(campaignId, pictureId)}&variant=token`);
  const old = { storagePath: `${campaignId}/pictures/${pictureId}.png`, shot: null };
  assert.equal(pictureFilePath(old, campaignId, "token"), old.storagePath, "an old row: the full picture, as before");
  const file = { storagePath: `${campaignId}/pictures/${pictureId}.token.png`, contentType: "image/png", width: 64, height: 64, bytes: 900, sha256: "b".repeat(64) };
  assert.equal(pictureFilePath({ ...old, shot: { tokenFile: file } }, campaignId, "token"), file.storagePath);
  assert.equal(pictureFilePath({ ...old, shot: { tokenFile: { ...file, storagePath: `${randomUUID()}/pictures/${pictureId}.token.png` } } }, campaignId, "token"), old.storagePath);
  for (const bad of [{ ...file, storagePath: `${campaignId}/pictures/../x.token.png` }, { ...file, storagePath: `${campaignId}/pictures/${pictureId}.png` }, { ...file, contentType: "image/jpeg" },
    { ...file, width: 0 }, { ...file, sha256: "x" }, "a string"]) assert.equal(tokenFileOf({ tokenFile: bad }), null);
  // the app: the discs ask for the token; the door serves the file the row names, the full picture otherwise
  assert.match(src("src/components/play-surface/use-kind-tokens.ts"), /const url = picture && pictures \? pictures\.tokenUrlFor\(picture\) : null;/);
  const frames = src("src/components/registry/live-frames.tsx");
  assert.match(frames, /tokenUrlFor: \(picture\) => \(picture\.status === "ready" \? pictureTokenUrl\(campaignId, picture\.id\) : null\),/);
  assert.match(frames, /tokenUrlFor: \(picture\) => images\[picture\.id\] \?\? null,/, "the synthetic preview: its sample picture");
  assert.match(src("src/app/api/visual-frame/route.ts"), /signedPictureUrl\(campaignId, url\.searchParams\.get\("pictureId"\) \?\? "", url\.searchParams\.get\("variant"\) === "token" \? "token" : "full"\)/);
  assert.match(src("src/lib/server/media/pictures-store.ts"), /return signedUrl\(ctx\.client, pictureFilePath\(picture, campaignId, variant\) \?\? picture\.storagePath, 300\);/);
});

test("MERGE_ROUND_4 item 4: RPG_TOKEN_EDGE=model keeps the old path — the model's PNG alone, no token, no brief; a token that cannot be recorded leaves the full picture", async () => {
  const row = tokenRow();
  const a = fakeContext({ [row.id]: row });
  const ready = await runPictureJob(a.ctx, row.id, { apiKey: "test-key", fetcher: fakeFal(CUT_OUT, { units: "0.04" }).fetcher, sleep: noWait, tokenEdge: "model" });
  assert.equal(ready.status, "ready");
  assert.deepEqual(Object.keys(a.stored), [`${a.ctx.campaignId}/pictures/${row.id}.png`]);
  assert.deepEqual(Object.values(a.stored)[0].bytes, CUT_OUT);
  assert.equal(a.briefs.length, 0);
  assert.equal(tokenFileOf(a.rows[row.id].shot), null);
  assert.equal(pictureFilePath(a.rows[row.id], a.ctx.campaignId, "token"), a.rows[row.id].storagePath, "the grid draws the model's PNG, as before");
  assert.match(src("src/lib/server/media/pictures-service.ts"), /tokenEdge: process\.env\.RPG_TOKEN_EDGE === "model" \? "model" : "pixel"/);
  // the brief refused: the picture is still ready (the full picture on the grid), the failure logged, never a second call
  const second = tokenRow();
  const b = fakeContext({ [second.id]: second }, {}, { briefFails: true });
  const fal = fakeFal(CUT_OUT, { units: "0.04" });
  const kept = await runPictureJob(b.ctx, second.id, { apiKey: "test-key", fetcher: fal.fetcher, sleep: noWait });
  assert.equal(kept.status, "ready");
  assert.equal(fal.posts().length, 1);
  assert.equal(tokenFileOf(b.rows[second.id].shot), null);
  assert.equal(pictureFilePath(b.rows[second.id], b.ctx.campaignId, "token"), b.rows[second.id].storagePath);
  assert.deepEqual(b.logs.find((l) => l.event === "picture_token_failed"), { event: "picture_token_failed", campaignId: b.ctx.campaignId, pictureId: second.id, code: "conflict" });
});

// ---- 5. the seam line's second trigger -------------------------------------------------------------------------------

/** A 64 × 64 gradient and a 25 × 25 box: 100 edge pairs. The candidate equals the source except `k` pixels on the box's
 * top row (no corners), painted white — each one seam pair across the top edge. */
const GRADIENT = picture(64, 64, (x, y) => [x * 2, y * 2, 80, 255]);
const BOX25 = { x: 10, y: 10, w: 25, h: 25 };
const MASK25 = boxMask(64, 64, BOX25);
const withSeams = (k) => picture(64, 64, (x, y) => (y === BOX25.y && x > BOX25.x && x <= BOX25.x + k ? [255, 255, 255, 255] : [x * 2, y * 2, 80, 255]));

test("MERGE_ROUND_4 item 5: seam pairs over 10 % of the mask's edge raise «redo?» (GPT's 13 %); 4 % (Nano's, Seedream's) and exactly 10 % stay quiet; the agreement trigger stays", () => {
  assert.equal(SEAM_SHARE_LIMIT, 0.1);
  for (const [k, expected] of [[13, true], [4, false], [10, false], [11, true], [0, false]]) {
    const candidate = withSeams(k);
    const { report } = compositeProtected(GRADIENT, candidate, MASK25);
    const seam = seamReport(GRADIENT, candidate, MASK25);
    assert.equal(seam.edgePairs, 100);
    assert.equal(seam.seamPairs, k, `${k} white pixels on the top row: ${k} seam pairs`);
    assert.equal(report.candidateAgreement, 1, "the model kept the protected area: the agreement trigger is quiet");
    assert.deepEqual(seamWarning(report, seam), { seam: expected, agreement: false, edge: expected }, `${k} %`);
  }
  // MASK_COMPOSITE_1 Part 3's numbers on 1,066 edge pairs: GPT 2.6 (138) flagged, Nano 3 (40) and Seedream 5.5 (41) quiet
  assert.equal(seamWarning({ seamLikely: false }, { edgePairs: 1066, seamPairs: 138 }).seam, true);
  assert.equal(seamWarning({ seamLikely: false }, { edgePairs: 1066, seamPairs: 40 }).seam, false);
  assert.equal(seamWarning({ seamLikely: false }, { edgePairs: 1066, seamPairs: 41 }).seam, false);
  // the first trigger alone still raises it; no edge, no share
  assert.equal(AGREEMENT_FLOOR, 0.6);
  assert.deepEqual(seamWarning({ seamLikely: true }, { edgePairs: 1066, seamPairs: 0 }), { seam: true, agreement: true, edge: false });
  assert.deepEqual(seamWarning({ seamLikely: false }, { edgePairs: 0, seamPairs: 0 }), { seam: false, agreement: false, edge: false });
});

test("MERGE_ROUND_4 item 5: through editPictureByMask — 13 % seam pairs: the row carries the seam line (agreement 1.0); 4 %: no line; the composite never feathers", async () => {
  const run = async (k) => {
    const old = pictureRow();
    const f = fakeContext({ [old.id]: old }, { [old.storagePath]: { bytes: encodePng(GRADIENT), contentType: "image/png" } });
    const result = await editPictureByMask(f.ctx, old.id, encodePng(MASK25), "a lantern on the post", { model: "nano3", apiKey: "k", fetcher: fakeFal(encodePng(withSeams(k)), { units: "0.05" }).fetcher, sleep: noWait });
    return { result, row: f.rows[result.pictureId], out: decodePng(f.stored[f.rows[result.pictureId].storagePath].bytes) };
  };
  const loud = await run(13);
  assert.equal(loud.result.status, "ready");
  assert.equal(loud.result.report.candidateAgreement, 1);
  assert.equal(loud.result.report.seamLikely, false);
  assert.equal(loud.result.report.seam.seamShare, 0.13);
  assert.deepEqual(loud.result.report.seamBy, { agreement: false, edge: true });
  assert.deepEqual(loud.result.report.warnings, [SEAM_EDGE_WARNING]);
  assert.equal(loud.result.seam, true);
  assert.equal(rowSeam(loud.row.shot), true, "kept on the row: the map's record shows «redo?»");
  assert.deepEqual([...loud.out.data.subarray((10 * 64 + 11) * 4, (10 * 64 + 11) * 4 + 4)], [255, 255, 255, 255], "no feather: the answer's pixel as it came");
  const quiet = await run(4);
  assert.equal(quiet.result.report.seam.seamShare, 0.04);
  assert.deepEqual(quiet.result.report.seamBy, { agreement: false, edge: false });
  assert.deepEqual(quiet.result.report.warnings, []);
  assert.equal(quiet.result.seam, false);
  assert.equal(rowSeam(quiet.row.shot), false);
  // a model that repainted the protected area: both triggers, both warnings
  const old = pictureRow();
  const f = fakeContext({ [old.id]: old }, { [old.storagePath]: { bytes: encodePng(GRADIENT), contentType: "image/png" } });
  const inverted = picture(64, 64, (x, y) => [255 - x * 2, 255 - y * 2, 175, 255]);
  const both = await editPictureByMask(f.ctx, old.id, encodePng(MASK25), "x", { model: "nano3", apiKey: "k", fetcher: fakeFal(encodePng(inverted), { units: "0.05" }).fetcher, sleep: noWait });
  assert.deepEqual(both.report.seamBy, { agreement: true, edge: true });
  assert.deepEqual(both.report.warnings, [SEAM_WARNING, SEAM_EDGE_WARNING]);
  assert.equal(both.seam, true);
});

// ---- 6. a failed plan edit leaves the plan render ----------------------------------------------------------------------

test("MERGE_ROUND_4 item 6: a failed plan edit — one call, the row failed with its cost, nothing stored; the caller does not paint the plan whole (no second payment)", async () => {
  const old = pictureRow();
  const objects = { [old.storagePath]: { bytes: encodePng(GRADIENT), contentType: "image/png" } };
  // the drift gate refuses the composite: failed, the one call's cost on the row
  const a = fakeContext({ [old.id]: { ...old } }, objects);
  const fal = fakeFal(encodePng(GRADIENT));
  const gated = await editPictureByMask(a.ctx, old.id, encodePng(MASK25), "x", { model: "seedream55", apiKey: "k", fetcher: fal.fetcher, sleep: noWait,
    extraReferences: [{ bytes: encodePng(GRADIENT), contentType: "image/png" }], accept: () => { throw new Error("drift: 1 stop(s) moved more than two cells (3 cells)"); } });
  assert.equal(gated.status, "failed");
  assert.equal(fal.posts().length, 1, "one submit, never a second");
  assert.equal(gated.priceUsdMicros, falImagePriceUsdMicros(PLACE_PAINTERS.seedream.model, 64 * 15, 64 * 15, 3));
  assert.equal(a.rows[gated.pictureId].costUsdMicros, gated.priceUsdMicros);
  assert.deepEqual(Object.keys(a.stored), [old.storagePath], "nothing stored");
  assert.equal(a.rows[old.id].status, "ready", "the old painting untouched");
  // the provider failed: failed, one submit, no retry
  const b = fakeContext({ [old.id]: { ...old } }, objects);
  const down = fakeFal(encodePng(GRADIENT), { submit: () => json({ detail: "down" }, 503) });
  const failed = await editPictureByMask(b.ctx, old.id, encodePng(MASK25), "x", { model: "seedream55", apiKey: "k", fetcher: down.fetcher, sleep: noWait });
  assert.equal(failed.status, "failed");
  assert.match(failed.error, /^unavailable: HTTP 503/);
  assert.equal(down.calls.length, 1);
  // the caller: a failed edit returns «asked» (true) — the plan's render stays, the plan is not painted whole; only an
  // edit that could not be asked (no row, no call) falls back to the whole painting
  const place = src("src/lib/server/media/paint-place.ts");
  const body = place.slice(place.indexOf("async function editPlanMap("), place.indexOf("\n}\n", place.indexOf("async function editPlanMap(")));
  assert.match(body, /if \(result\.status === "unchanged"\) return false;\n[^]*?\n\s+return true;\n\s+\} catch \(error\) \{\n\s+\/\/ the edit could not be asked[^\n]*\n[^]*?return false;/);
  assert.doesNotMatch(body, /paintTownPlan\(|paintWith\(|generateFalImage\(|editPictureByMask\([^]*editPictureByMask\(/, "one edit call, never a whole painting from here");
  assert.match(place, /if \(await editPlanMap\(pictures, board\.pictures, \{[^\n]*\}\)\) return;\n\s+await createPictureRow\(pictures, \{ id: baseId,/);
  assert.match(place, /model: "seedream55", apiKey: process\.env\.FAL_KEY \?\? "",/, "Seedream 5.5 stays the plan's editor");
});

// ---- 7. JPEG sources ---------------------------------------------------------------------------------------------------

test("MERGE_ROUND_4 item 7: the painters ask for PNG — Seedream 5.5 and Nano Banana 3 on fal, Sunburst as the place painter's fallback; the mask edit's own requests too", async () => {
  assert.deepEqual([...PNG_PAINTER_MODELS], [PLACE_PAINTERS.seedream.model, TOKEN_CUTTER_MODEL]);
  assert.equal(paintsPng("bytedance/seedream/v5.5/text-to-image"), true);
  assert.equal(paintsPng("google/nano-banana-3"), true);
  assert.equal(paintsPng("fal-ai/flux-2/klein/9b"), false);
  // through the picture job: Seedream 5.5 and Nano Banana 3 asked for PNG whatever they draw; another model as before
  for (const [model, composition, format] of [[PLACE_PAINTERS.seedream.model, "location", "png"], [TOKEN_CUTTER_MODEL, "portrait", "png"], [TOKEN_CUTTER_MODEL, "token", "png"], ["fal-ai/flux-2/klein/9b", "location", "jpeg"]]) {
    const row = pictureRow({ subjectKind: composition === "location" ? "location" : "entity", composition, status: "queued", storagePath: null, contentType: null, model, tier: "fast", trigger: "autopilot", shot: null, caption: composition === "token" ? "wolf" : null });
    const { ctx } = fakeContext({ [row.id]: row });
    const fal = fakeFal(CUT_OUT, { units: "0.04" });
    const ready = await runPictureJob(ctx, row.id, { apiKey: "test-key", fetcher: fal.fetcher, sleep: noWait });
    assert.equal(ready.status, "ready", `${model} ${composition}`);
    assert.equal(fal.posts()[0].body.output_format, format, `${model} ${composition}: output_format ${format}`);
  }
  // the place painters (scenes, maps, the town's detail pass, patches): Seedream first, Sunburst the fallback — both PNG
  const place = src("src/lib/server/media/paint-place.ts");
  assert.match(place, /export const PAINT_FORMAT = "png" as const;/);
  assert.equal((place.match(/format: PAINT_FORMAT/g) ?? []).length, 2, "both painters");
  assert.doesNotMatch(place, /format: "jpeg"/);
  assert.equal(falRequestBody({ model: PLACE_PAINTERS.seedream.model, prompt: "Paint over the first image.", size: "landscape_16_9", format: "png" }).output_format, "png");
  assert.equal(openAIRequestFields({ model: PLACE_PAINTERS.sunburst.model, prompt: "Paint over the first image.", width: 1536, height: 864, quality: "high", format: "png" }).output_format, "png",
    "GPT Image's endpoint offers PNG: the painter asks for it");
  // the plan painter and the dungeon painter already did
  assert.match(src("src/lib/server/media/plan-painter.ts"), /format: "png"/);
  assert.match(src("src/lib/live2d/dungeon/server/paint.ts"), /model: DUNGEON_PAINTER, [^\n]*format: "png"/);
  // the mask edit's own answers: PNG from all three
  const mask = boxMask(64, 48, { x: 20, y: 16, w: 16, h: 12 }), source = picture(64, 48, (x, y) => [x * 3, y * 4, 90, 255]);
  assert.equal(maskEditRequest("nano3", { source, mask, words: "x" }).body.output_format, "png");
  assert.equal(maskEditRequest("seedream55", { source, mask, words: "x" }).body.output_format, "png");
  assert.equal(maskEditRequest("gpt26", { source, mask, words: "x" }).fields.output_format, "png");
});

test("MERGE_ROUND_4 item 7: a JPEG painting is refused by the mask edit with a plain reason (its painter returned JPEG) — before any row or call; no JPEG decoder", async () => {
  const old = pictureRow({ storagePath: "c/pictures/old.jpg", contentType: "image/jpeg" });
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const f = fakeContext({ [old.id]: old }, { [old.storagePath]: { bytes: jpeg, contentType: "image/jpeg" } });
  await assert.rejects(editPictureByMask(f.ctx, old.id, encodePng(boxMask(64, 64, BOX25)), "x", { model: "nano3", apiKey: "k", fetcher: async () => { throw new Error("no call"); } }),
    (error) => error.code === "unsupported_format" && error.detail === JPEG_NOT_EDITABLE);
  assert.equal(f.created.length, 0, "no row");
  assert.match(JPEG_NOT_EDITABLE, /^image\/jpeg: this painting is not editable by mask — its painter returned JPEG/);
  assert.equal(maskEditRefusal("image/png"), null);
  assert.equal(maskEditRefusal("image/jpeg"), JPEG_NOT_EDITABLE);
  assert.match(maskEditRefusal("image/webp"), /^image\/webp: this painting is not editable by mask/);
  assert.match(maskEditRefusal(null), /^missing/);
  // a stored file that is gone: refused the same way, with its reason
  const g = fakeContext({ [old.id]: { ...old } });
  await assert.rejects(editPictureByMask(g.ctx, old.id, encodePng(boxMask(64, 64, BOX25)), "x", { model: "nano3", apiKey: "k" }), (error) => error.code === "unsupported_format" && /^missing/.test(error.detail));
  // no JPEG decoder anywhere in the edit
  const edit = src("src/lib/visual-frame/picture-edit.ts");
  assert.doesNotMatch(edit, /decodeJpeg|jpeg-js|jpegDecode/i);
  assert.match(edit, /const source = stored && sniffImage\(stored\.bytes\) === "image\/png" \? decodePng\(stored\.bytes\) : null;/);
});
