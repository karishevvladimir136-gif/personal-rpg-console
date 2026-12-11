// MASK_COMPOSITE_1 Part 2: the two wiring points ($0, fakes only — no network). (1) editPictureByMask: each model's own way
// of aiming the edit (Nano Banana 3's mask, Seedream 5.5's guide, GPT 2.6's markup), the candidate scaled back by a whole
// factor or rejected, the composite, a NEW row that is a revision of the old (the old untouched), the report and the seam
// warning on the row; the town plan's first caller (the changed tiles as the mask). (2) The token cutter's edge: alpha
// binarised, a keyed ground cut by its measured key, whole-factor scaling; the old path behind the flag.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { decodePng, encodePng } from "../src/lib/live2d/dungeon/server/png.ts";
import { alphaCounts, boxMask, changedShare, SEAM_LINE } from "../src/lib/pictures/composite.ts";
import { MASK_EDIT_MODELS, editPictureByMask, gptFactor, maskEditRequest, nanoAspect, rowSeam, seedreamFactor } from "../src/lib/visual-frame/picture-edit.ts";
import { TOKEN_EDGE, tokenEdge } from "../src/lib/pictures/token-edge.ts";
import { runPictureJob } from "../src/lib/visual-frame/picture-job.ts";
import { TOKEN_CUTTER_MODEL } from "../src/lib/visual-frame/fal-image.ts";
import { MAX_EDIT_SHARE, editable, parsePlanRecord, planEditMask, planRecordOf } from "../src/lib/live2d/engine/town-plan-edit.ts";
import { townSeedSnapshot } from "../src/lib/ui/preview/town-seed-1-snapshot.ts";
import { townPlanOf } from "../src/lib/live2d/engine/town-plan-records.ts";
import { PLAN_PAINTER } from "../src/lib/live2d/engine/town-plan-paint.ts";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const noWait = async () => {};
function picture(width, height, at) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return { width, height, data };
}
const px = (image, x, y) => [...image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4)];
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json", ...headers } });

/** fal's queue, faked: one submit, the status, the result, the media. */
function fakeFal(bytes, options = {}) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    const href = String(url);
    calls.push({ url: href, method: init.method ?? "GET", body: typeof init.body === "string" ? JSON.parse(init.body) : null });
    if ((init.method ?? "GET") === "POST") return json({ request_id: "req-maskedit1" });
    if (href.endsWith("/status?logs=0")) return json({ status: "COMPLETED" });
    if (href.endsWith("/requests/req-maskedit1")) return json({ images: [{ url: "https://v3.fal.media/files/mc1/out" }] }, 200, options.units ? { "x-fal-billable-units": options.units } : {});
    if (href === "https://v3.fal.media/files/mc1/out") return new Response(bytes, { status: 200 });
    return json({ detail: "unexpected" }, 404);
  };
  return { calls, fetcher };
}
/** The pictures RPC and the bucket, faked over rows in memory. */
function fakeContext(rows, objects = {}) {
  const stored = { ...objects };
  const updates = [], briefs = [], created = [];
  const row = (id) => { const r = rows[id]; if (!r) throw Object.assign(new Error("not_found"), { code: "not_found" }); return r; };
  const ctx = {
    campaignId: randomUUID(),
    rpc: async (action, payload) => {
      if (action === "picture.private") return { ...row(payload.id) };
      if (action === "picture.create") {
        const r = { ...pictureRow(), ...payload, status: "queued", version: 1, storagePath: null, contentType: null, createdAt: new Date().toISOString() };
        rows[payload.id] = r;
        created.push(payload);
        return { ...r };
      }
      if (action === "picture.brief") { const r = row(payload.id); assert.ok(["queued", "generating"].includes(r.status), "brief only before ready"); briefs.push(payload); Object.assign(r, { prompt: payload.prompt, shot: payload.shot }); return { ...r }; }
      if (action === "picture.update") {
        const r = row(payload.id);
        updates.push(payload);
        Object.assign(r, { status: payload.status, costUsdMicros: payload.costUsdMicros ?? r.costUsdMicros, error: payload.error ?? null, model: payload.model ?? r.model,
          ...(payload.output ? { storagePath: payload.output.storagePath, contentType: payload.output.contentType, width: payload.output.width, height: payload.output.height } : {}) });
        return { ...r };
      }
      if (action === "style.private") throw Object.assign(new Error("not_found"), { code: "not_found" });
      throw new Error("unexpected " + action);
    },
    storage: { put: async (key, bytes, contentType) => { stored[key] = { bytes, contentType }; }, get: async (key) => stored[key] ?? null },
    sha256: () => "d".repeat(64),
    log: () => {},
  };
  return { ctx, stored, updates, briefs, created, rows };
}
const pictureRow = (over = {}) => ({
  id: randomUUID(), kind: "anchor", subjectKind: "location", subjectId: randomUUID(), composition: "region", timeline: { timelineId: randomUUID(), epoch: 1 }, version: 1, status: "ready", hidden: false,
  model: PLAN_PAINTER.model, tier: "quality", trigger: "manual", styleVersionId: null, width: 64, height: 48, costUsdMicros: 30_000, elapsedMs: 1, error: null, caption: null,
  createdAt: new Date().toISOString(), readyAt: new Date().toISOString(), prompt: "the plan", shot: { twoHands: { map: { scale: "town", anchorId: randomUUID(), key: "k1" } } },
  storagePath: "c/pictures/old.png", contentType: "image/png", sha256: "a".repeat(64), referenceIds: [], requestId: null, ...over,
});
/** A 64 × 48 painting and a 16 × 12 box at (20, 16) to change. */
const SOURCE = picture(64, 48, (x, y) => [x * 3, y * 4, 90, 255]);
const BOX = { x: 20, y: 16, w: 16, h: 12 };
const inBox = (x, y) => x >= BOX.x && x < BOX.x + BOX.w && y >= BOX.y && y < BOX.y + BOX.h;
const MASK = boxMask(64, 48, BOX);

test("MASK_COMPOSITE_1 Part 2: each model's own way of aiming an edit — Nano 3's mask, Seedream 5.5's guide (magenta) at a whole multiple, GPT 2.6's markup", () => {
  assert.deepEqual(Object.keys(MASK_EDIT_MODELS), ["nano3", "seedream55", "gpt26"]);
  const nano = maskEditRequest("nano3", { source: SOURCE, mask: MASK, words: "the barrels are gone" });
  assert.equal(nano.endpoint, "google/nano-banana-3/edit");
  assert.equal(nano.body.image_urls.length, 1);
  const sentMask = decodePng(Uint8Array.from(Buffer.from(nano.body.mask_image_url.split(",")[1], "base64")));
  assert.deepEqual(px(sentMask, 25, 20), [255, 255, 255, 255], "white = may change");
  assert.deepEqual(px(sentMask, 2, 2), [0, 0, 0, 255]);
  assert.deepEqual([nano.body.output_format, nano.body.resolution, nano.body.aspect_ratio], ["png", "1K", "4:3"]);
  assert.match(nano.body.prompt, /the barrels are gone\nChange only the white area of the mask\./);
  // Seedream: its smallest picture is 921,600 pixels — a 64 × 48 source is asked at a whole multiple (k = 18 → 1152 × 864)
  assert.equal(seedreamFactor(64, 48), 18);
  assert.equal(seedreamFactor(1280, 768), 1);
  assert.equal(seedreamFactor(1536, 864), 1);
  const seed = maskEditRequest("seedream55", { source: SOURCE, mask: MASK, words: "the barrels are gone", extra: "Image 3 is the plan.", extraReferences: [{ bytes: encodePng(SOURCE), contentType: "image/png" }] });
  assert.equal(seed.endpoint, "bytedance/seedream/v5.5/edit");
  assert.deepEqual(seed.body.image_size, { width: 1152, height: 864 });
  assert.equal(seed.body.image_urls.length, 3);
  assert.equal(seed.references, 3);
  const guide = decodePng(Uint8Array.from(Buffer.from(seed.body.image_urls[1].split(",")[1], "base64")));
  assert.deepEqual(px(guide, 25, 20), [255, 0, 255, 255], "the guide: the mask's region flat magenta");
  assert.deepEqual(px(guide, 2, 2), px(SOURCE, 2, 2));
  assert.match(seed.body.prompt, /^Image 1 is a finished picture\. Image 2 is the same picture with the area to change painted flat magenta\.\nImage 3 is the plan\./);
  // GPT 2.6 by markup: sizes in multiples of 16 from 512 to 3840 — the source scaled by a whole factor (64 × 48: 48k ≥ 512 → k = 11)
  assert.equal(gptFactor(1536, 864), 1);
  assert.equal(gptFactor(1280, 768), 1);
  assert.equal(gptFactor(64, 48), 11);
  assert.equal(gptFactor(100, 100), 8);
  assert.equal(gptFactor(3000, 3000), null, "never a multiple of 16 within 3840");
  const gpt = maskEditRequest("gpt26", { source: SOURCE, mask: MASK, words: "the barrels are gone" });
  assert.equal(gpt.url, "https://api.openai.com/v1/images/edits");
  assert.equal(gpt.fields.model, "gpt-image-2.6-sunburst");
  assert.equal(gpt.fields.size, "704x528");
  assert.deepEqual(gpt.files.map((f) => f.name), ["image[]", "markup"]);
  const markup = decodePng(gpt.files[1].bytes);
  assert.equal(markup.width, 704);
  assert.equal(px(markup, BOX.x * 11 - 2, BOX.y * 11 + 5)[3], 255, "the red outline round the box");
  assert.equal(px(markup, BOX.x * 11 + 20, BOX.y * 11 + 20)[3], 0, "clear inside the box");
  assert.equal(nanoAspect(1536, 864), "16:9");
});

test("MASK_COMPOSITE_1 Part 2: editPictureByMask — a 2× candidate fitted back, the composite on a NEW row (a revision; the old untouched), the report on its shot, 0 outside", async () => {
  const old = pictureRow();
  const oldBytes = encodePng(SOURCE);
  const { ctx, stored, briefs, created, rows } = fakeContext({ [old.id]: old }, { [old.storagePath]: { bytes: oldBytes, contentType: "image/png" } });
  // the model repainted everything a little (a 2× answer): outside moves by 3 levels — within the agreement, still not kept
  const candidate = picture(128, 96, (x, y) => (inBox(x >> 1, y >> 1) ? [200, 30, 30, 255] : px(SOURCE, x >> 1, y >> 1).map((v, c) => (c === 3 ? v : Math.min(255, v + 3)))));
  const fal = fakeFal(encodePng(candidate));
  let seen = null;
  const result = await editPictureByMask(ctx, old.id, encodePng(MASK), "the barrels are gone", { model: "seedream55", apiKey: "test-key", fetcher: fal.fetcher, sleep: noWait, observe: (c) => { seen = c; } });
  assert.equal(result.status, "ready");
  assert.notEqual(result.pictureId, old.id);
  assert.equal(result.revisionOf, old.id);
  assert.equal(fal.calls.filter((c) => c.method === "POST").length, 1, "one submit, never a second");
  assert.equal(seen.width, 128, "the raw candidate as the model sent it");
  assert.deepEqual(result.report.fitted, { direction: "down", k: 2 });
  assert.equal(result.report.editedPixels, BOX.w * BOX.h);
  assert.equal(result.report.candidateAgreement, 1);
  // MERGE_ROUND_4 item 5: a flat red box in a gradient steps at every edge pair — no agreement trigger, the edge trigger
  assert.equal(result.report.seamLikely, false);
  assert.ok(result.report.seam.seamPairs / result.report.seam.edgePairs > 0.1);
  assert.deepEqual(result.report.seamBy, { agreement: false, edge: true });
  assert.equal(result.seam, true);
  assert.ok(result.report.outsideChangedBefore === 0, "3 levels is under the 8/255 measure");
  assert.equal(result.report.outsideChangedAfter, 0);
  // the new row: a revision (the old one as its reference), the composite stored as PNG, the report on its private shot
  assert.equal(created.length, 1);
  assert.deepEqual(created[0].referenceIds, [old.id]);
  assert.equal(created[0].trigger, "redraw");
  assert.equal(created[0].subjectId, old.subjectId);
  assert.equal(created[0].shot.edit.revisionOf, old.id);
  assert.equal(briefs.at(-1).shot.edit.report.editedPixels, BOX.w * BOX.h);
  assert.equal(rowSeam(rows[result.pictureId].shot), true);
  const out = decodePng(stored[rows[result.pictureId].storagePath].bytes);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) assert.deepEqual(px(out, x, y), inBox(x, y) ? [200, 30, 30, 255] : px(SOURCE, x, y), `pixel ${x},${y}`);
  assert.equal(changedShare(SOURCE, out, MASK).moved, 0);
  // the old row and its bytes are as they were
  assert.equal(rows[old.id].status, "ready");
  assert.equal(rows[old.id].storagePath, old.storagePath);
  assert.deepEqual(stored[old.storagePath].bytes, oldBytes);
  assert.equal(rows[result.pictureId].costUsdMicros, 30_000 + 2 * 12_000, "Seedream at 1K with its two pictures (source, guide)");
});

test("MASK_COMPOSITE_1 Part 2: a model that repainted the protected area — ready, with the seam warning on the row; off the grid — failed, its cost kept; no row for an empty mask or a JPEG source", async () => {
  const old = pictureRow();
  const objects = { [old.storagePath]: { bytes: encodePng(SOURCE), contentType: "image/png" } };
  const repainted = picture(64, 48, (x, y) => px(SOURCE, x, y).map((v, c) => (c === 3 ? v : 255 - v)));
  const one = fakeContext({ [old.id]: { ...old } }, objects);
  const seam = await editPictureByMask(one.ctx, old.id, encodePng(MASK), "x", { model: "nano3", apiKey: "k", fetcher: fakeFal(encodePng(repainted), { units: "0.05" }).fetcher, sleep: noWait });
  assert.equal(seam.status, "ready");
  assert.equal(seam.seam, true);
  assert.ok(seam.report.candidateAgreement < 0.6);
  assert.ok(seam.report.outsideChangedBefore > 0.9, "the model's own answer moved the outside");
  assert.equal(seam.report.outsideChangedAfter, 0, "the composite did not");
  assert.ok(seam.report.seam.seamPairs > 0);
  assert.equal(rowSeam(one.rows[seam.pictureId].shot), true, "the warning kept on the row");
  assert.equal(seam.priceUsdMicros, 50_000, "Nano 3 by fal's billed units");
  assert.equal(SEAM_LINE.en, "the edge may show a seam — redo?");
  // off the grid: rejected, the row failed with both sizes, the cost on it
  const two = fakeContext({ [old.id]: { ...old } }, objects);
  const off = await editPictureByMask(two.ctx, old.id, encodePng(MASK), "x", { model: "seedream55", apiKey: "k", fetcher: fakeFal(encodePng(picture(100, 48, () => [1, 2, 3, 255]))).fetcher, sleep: noWait });
  assert.equal(off.status, "failed");
  assert.match(off.error, /^geometry_mismatch: candidate 100×48, source 64×48$/);
  assert.equal(two.rows[off.pictureId].status, "failed");
  assert.equal(two.rows[off.pictureId].costUsdMicros, 54_000);
  assert.equal(two.rows[old.id].status, "ready", "the old row untouched");
  // the caller's gate (the drift check) fails the row with its own reason
  const three = fakeContext({ [old.id]: { ...old } }, objects);
  const gated = await editPictureByMask(three.ctx, old.id, encodePng(MASK), "x", { model: "seedream55", apiKey: "k", fetcher: fakeFal(encodePng(SOURCE)).fetcher, sleep: noWait,
    accept: () => { throw new Error("drift: 1 stop(s) moved more than two cells (3 cells)"); } });
  assert.equal(gated.status, "failed");
  assert.equal(gated.error, "drift: 1 stop(s) moved more than two cells (3 cells)");
  assert.equal(Object.keys(three.stored).length, 1, "nothing stored for a failed edit");
  // an empty mask: no call, no row
  const four = fakeContext({ [old.id]: { ...old } }, objects);
  const none = await editPictureByMask(four.ctx, old.id, encodePng(boxMask(64, 48, { x: 0, y: 0, w: 0, h: 0 })), "x", { model: "nano3", apiKey: "k", fetcher: async () => { throw new Error("no call"); } });
  assert.deepEqual(none, { status: "unchanged", pictureId: old.id, reason: "empty_mask" });
  assert.equal(four.created.length, 0);
  // a JPEG source or a mask of another size: refused before any row
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
  const five = fakeContext({ [old.id]: { ...old } }, { [old.storagePath]: { bytes: jpeg, contentType: "image/jpeg" } });
  await assert.rejects(editPictureByMask(five.ctx, old.id, encodePng(MASK), "x", { model: "nano3", apiKey: "k" }), (error) => error.code === "unsupported_format");
  const six = fakeContext({ [old.id]: { ...old } }, objects);
  await assert.rejects(editPictureByMask(six.ctx, old.id, encodePng(boxMask(32, 24, BOX)), "x", { model: "nano3", apiKey: "k" }), (error) => error.code === "mask_mismatch");
  assert.equal(five.created.length + six.created.length, 0);
});

test("MASK_COMPOSITE_1 Part 2: GPT 2.6 by markup — one multipart edit, the price from the reply's usage, no key in an error", async () => {
  const old = pictureRow({ width: 64, height: 48 });
  const { ctx } = fakeContext({ [old.id]: old }, { [old.storagePath]: { bytes: encodePng(SOURCE), contentType: "image/png" } });
  const answer = picture(704, 528, (x, y) => px(SOURCE, Math.floor(x / 11), Math.floor(y / 11)));
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url, form: init.body, auth: init.headers.Authorization });
    return json({ data: [{ b64_json: Buffer.from(encodePng(answer)).toString("base64") }], usage: { input_tokens_details: { text_tokens: 100, image_tokens: 1000 }, output_tokens: 1500 } });
  };
  const done = await editPictureByMask(ctx, old.id, encodePng(MASK), "the barrels are gone", { model: "gpt26", openAIApiKey: "sk-test-1234567890", fetcher });
  assert.equal(done.status, "ready");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].form.get("model"), "gpt-image-2.6-sunburst");
  assert.ok(calls[0].form.get("markup") instanceof Blob);
  assert.deepEqual(done.report.fitted, { direction: "down", k: 11 });
  assert.equal(done.priceUsdMicros, 100 * 5 + 1000 * 8 + 1500 * 30);
  const refused = fakeContext({ [old.id]: { ...old } }, { [old.storagePath]: { bytes: encodePng(SOURCE), contentType: "image/png" } });
  const blocked = await editPictureByMask(refused.ctx, old.id, encodePng(MASK), "x", { model: "gpt26", openAIApiKey: "sk-test-1234567890",
    fetcher: async () => json({ error: { code: "moderation_blocked", message: "Your request was rejected (key sk-test-1234567890)." } }, 400) });
  assert.equal(blocked.status, "failed");
  assert.match(blocked.error, /^validation: HTTP 400: moderation_blocked: /);
  assert.doesNotMatch(blocked.error, /sk-test-1234567890/);
});

test("MASK_COMPOSITE_1 Part 2: the first caller — a town that grew a place: the changed tiles (and one round them) are the mask, a small share; the same plan edits nothing", () => {
  const { snapshot, settlementId } = townSeedSnapshot("port");
  const before = townPlanOf(snapshot, settlementId);
  const record = planRecordOf(before);
  assert.deepEqual(parsePlanRecord(JSON.parse(JSON.stringify(record))), record, "the record survives the row's JSON");
  assert.equal(parsePlanRecord({ ...record, tiles: record.tiles.slice(1) }), null);
  // a build: a smithy added later in the quays district (a place the DM added: n 1000)
  const grown = structuredClone(snapshot);
  const parent = grown.locations.find((row) => row.id === settlementId);
  grown.locations.push({ id: randomUUID(), campaign_id: parent.campaign_id, revision: 1, updated_at: parent.updated_at, name: "The New Smithy", description: "A forge by the quay.", status: "rumored",
    detail: { parentId: settlementId, whereabouts: "The Quays", town: { v: 1, district: "q", kind: "smithy", basis: "landmark", n: 1000 } } });
  const after = townPlanOf(grown, settlementId);
  assert.equal(after.lots.length, before.lots.length + 1);
  const edit = planEditMask(record, planRecordOf(after), PLAN_PAINTER.px);
  assert.ok(edit.changedTiles > 0);
  assert.equal(edit.lots.added, 1);
  assert.equal(edit.lots.gone, 0);
  assert.ok(edit.share > 0 && edit.share <= MAX_EDIT_SHARE, `a small share of the plan (${edit.share})`);
  assert.ok(editable(edit));
  assert.deepEqual([edit.mask.width, edit.mask.height], [80 * 16, 48 * 16], "the painting's own size");
  const lot = after.lots.find((row) => row.name === "The New Smithy");
  const at = (lot.rect.y + 1) * 16 * edit.mask.width + (lot.rect.x + 1) * 16;
  assert.equal(edit.mask.data[at * 4], 255, "the new lot is inside the mask");
  // nothing changed: nothing to edit (painted whole, as before)
  const same = planEditMask(record, record, PLAN_PAINTER.px);
  assert.equal(same.changedTiles, 0);
  assert.equal(editable(same), false);
  // the app: the edit is asked before a whole painting, with the plan's record on every plan row, and the drift gate
  const place = src("src/lib/server/media/paint-place.ts");
  assert.match(place, /if \(await editPlanMap\(pictures, board\.pictures, \{[^\n]*\}\)\) return;\n\s+await createPictureRow\(pictures, \{ id: baseId,/);
  assert.match(place, /model: "seedream55", apiKey: process\.env\.FAL_KEY \?\? "",/);
  assert.match(place, /accept: \(image\) => \{ const drift = planDrift\(input\.plan, image\); if \(!drift\.pass\) throw new Error\(driftReason\(drift\)\); \}/);
  assert.match(place, /painter: overPlan\(base\) \? "plan" : painterOfModel\(base\.model\), \.\.\.\(rowSeam\(base\.shot\) \? \{ seam: true \} : \{\}\) \};/);
  assert.match(src("src/components/play-surface/play-surface.tsx"), /\{region\?\.painting\?\.seam && <span className=\{s\.stageBadge\} data-seam="1">\{c\(SEAM_LINE\.ru, SEAM_LINE\.en\)\}<\/span>\}/);
});

test("MASK_COMPOSITE_1 Part 2: the token edge — Nano's soft alpha binarised and scaled by a whole factor; a magenta ground cut by its key; nothing readable — as it came", () => {
  // a 256 × 256 cut-out with a soft rim (alpha 90) round an opaque figure
  const soft = picture(256, 256, (x, y) => {
    const d = Math.hypot(x - 128, y - 128);
    return d < 80 ? [120, 100, 80, 255] : d < 84 ? [200, 190, 180, 90] : [0, 0, 0, 0];
  });
  assert.ok(alphaCounts(soft).partial > 0);
  const edged = tokenEdge(encodePng(soft));
  assert.equal(edged.report.way, "alpha");
  assert.ok(edged.report.before.partial > 0);
  assert.equal(edged.report.after.partial, 0, "partial alpha before → none after");
  assert.deepEqual([edged.width, edged.height], [TOKEN_EDGE.px, TOKEN_EDGE.px]);
  assert.equal(edged.report.direction, "down");
  assert.equal(edged.report.factor, Math.ceil(159 / TOKEN_EDGE.px));
  // a keyed ground: the key measured, the border cut, a magenta patch inside the figure kept
  const keyed = picture(256, 256, (x, y) => {
    if (x >= 120 && x < 136 && y >= 120 && y < 136) return [255, 0, 255, 255];
    return Math.hypot(x - 128, y - 128) < 70 ? [90, 110, 70, 255] : [250, 4, 245, 255];
  });
  const cut = tokenEdge(encodePng(keyed));
  assert.equal(cut.report.way, "key");
  assert.ok(Math.abs(cut.report.key.hue - 301) < 3);
  assert.equal(cut.report.key.keptKeyed, 256, "the 16 × 16 patch inside the figure survives");
  const out = decodePng(cut.png);
  assert.equal(px(out, 0, 0)[3], 0);
  assert.equal(px(out, 32, 32)[3], 255);
  // no dominant key, not a PNG: left as the model gave it
  assert.equal(tokenEdge(encodePng(picture(32, 32, (x, y) => ((x + y) % 2 ? [128, 128, 128, 255] : [90, 80, 70, 255])))), null);
  assert.equal(tokenEdge(Uint8Array.from([1, 2, 3])), null);
});

test("MASK_COMPOSITE_1 Part 2: the token job — the edge by default (64 px, binarised, beside the model's PNG), the old path behind the flag (the model's PNG as it came)", async () => {
  const soft = picture(128, 128, (x, y) => (Math.hypot(x - 64, y - 64) < 40 ? [120, 100, 80, Math.hypot(x - 64, y - 64) > 37 ? 100 : 255] : [0, 0, 0, 0]));
  const made = encodePng(soft);
  const token = () => pictureRow({ subjectKind: "entity", composition: "token", status: "queued", storagePath: null, contentType: null, width: null, height: null, model: TOKEN_CUTTER_MODEL, tier: "fast", trigger: "autopilot", shot: null, prompt: "Head-and-shoulders portrait for a round game token." });
  const one = token();
  const a = fakeContext({ [one.id]: one });
  const ready = await runPictureJob(a.ctx, one.id, { apiKey: "test-key", fetcher: fakeFal(made, { units: "0.04" }).fetcher, sleep: noWait });
  assert.equal(ready.status, "ready");
  // MERGE_ROUND_4 item 4: the row keeps the model's PNG (its size as fal reports it; this fake reports none: the size
  // asked); the 64-px token is stored beside it
  assert.deepEqual([ready.width, ready.height], [1024, 1024]);
  assert.deepEqual(a.stored[a.rows[one.id].storagePath].bytes, made);
  const kept = decodePng(a.stored[`${a.ctx.campaignId}/pictures/${one.id}.token.png`].bytes);
  assert.deepEqual([kept.width, kept.height], [64, 64]);
  assert.equal(alphaCounts(kept).partial, 0);
  const two = token();
  const b = fakeContext({ [two.id]: two });
  const old = await runPictureJob(b.ctx, two.id, { apiKey: "test-key", fetcher: fakeFal(made, { units: "0.04" }).fetcher, sleep: noWait, tokenEdge: "model" });
  assert.deepEqual(Object.values(b.stored)[0].bytes, made, "the old path: the model's PNG as it came");
  assert.equal(old.status, "ready");
  assert.match(src("src/lib/server/media/pictures-service.ts"), /tokenEdge: process\.env\.RPG_TOKEN_EDGE === "model" \? "model" : "pixel"/);
});
