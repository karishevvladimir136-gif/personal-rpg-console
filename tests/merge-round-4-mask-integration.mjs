// MERGE_ROUND_4 item 4: the integration half of tests/merge-round-4-mask.test.mjs, run by it in a child process with Node's
// type transform (as tests/picture-composer-integration.mjs). The token job over the real `rpg_pictures` SQL in a
// disposable PGlite database with the app's migrations: the model's full PNG is the row's picture, the token's file is
// named on the row's private shot by `picture.brief` while the row is «generating» — no new column, no migration — and
// a ready row refuses any later brief. fal is a fake fetcher; no model, no network. Synthetic records only.
//   node --experimental-transform-types --no-warnings tests/merge-round-4-mask-integration.mjs
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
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
const { pictureFilePath, privatePicture, runPictureJob, tokenFileOf, tokenStoragePath } = await import("../src/lib/visual-frame/picture-job.ts");
const { decodePng, encodePng } = await import("../src/lib/live2d/dungeon/server/png.ts");
const { alphaCounts } = await import("../src/lib/pictures/composite.ts");
const { TOKEN_CUTTER_MODEL } = await import("../src/lib/visual-frame/fal-image.ts");
const { composerCampaign } = await import("./picture-composer-fixture.mjs");

/** A 256 × 256 cut-out with a soft rim on a transparent ground, as the token cutter sends it. */
const data = new Uint8Array(256 * 256 * 4);
for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
  const d = Math.hypot(x - 128, y - 128);
  data.set(d < 80 ? [120, 100, 80, 255] : d < 84 ? [200, 190, 180, 90] : [0, 0, 0, 0], (y * 256 + x) * 4);
}
const CUT_OUT = encodePng({ width: 256, height: 256, data });
const posts = [];
const fetcher = async (url, init = {}) => {
  const reply = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  if (init.method === "POST") { posts.push(JSON.parse(init.body)); return reply({ request_id: "req-mr4int-abcdef" }); }
  if (String(url).includes("/status")) return reply({ status: "COMPLETED" });
  if (String(url).startsWith("https://queue.fal.run/")) return reply({ images: [{ url: "https://v3.fal.media/files/synthetic.png", width: 256, height: 256 }] });
  return new Response(CUT_OUT, { status: 200, headers: { "content-type": "image/png" } });
};

{
  const s = await composerCampaign();
  try {
    const { ctx, ids, f, cid, objects } = s;
    const id = randomUUID();
    await ctx.rpc("picture.create", { id, kind: "anchor", subjectKind: "entity", subjectId: ids.clerk, composition: "token", timeline: await f.fence(cid), tier: "fast", trigger: "autopilot",
      model: TOKEN_CUTTER_MODEL, styleVersionId: null, shot: null, prompt: "Head-and-shoulders portrait for a round game token: a night clerk.", referenceIds: [], caption: "night clerk" });
    const ready = await runPictureJob(ctx, id, { apiKey: "test-key", fetcher, sleep: async () => {} });
    assert.equal(ready.status, "ready", "the real SQL took the brief while generating, then the output");
    assert.equal(posts.length, 1);
    assert.equal(posts[0].output_format, "png");
    const row = await privatePicture(ctx, id);
    assert.equal(row.storagePath, `${cid}/pictures/${id}.png`);
    assert.equal(row.contentType, "image/png");
    assert.deepEqual([row.width, row.height], [256, 256], "the row is the model's picture");
    assert.equal(row.caption, "night clerk", "the kind's caption kept through the brief");
    assert.deepEqual(objects.get(row.storagePath).bytes, CUT_OUT);
    const file = tokenFileOf(row.shot);
    assert.equal(file?.storagePath, tokenStoragePath(cid, id));
    assert.deepEqual([file.width, file.height], [64, 64]);
    assert.equal(file.sha256, ctx.sha256(objects.get(file.storagePath).bytes));
    assert.equal(alphaCounts(decodePng(objects.get(file.storagePath).bytes)).partial, 0);
    assert.equal(pictureFilePath(row, cid, "token"), file.storagePath, "the grid's door serves the token");
    assert.equal(pictureFilePath(row, cid, "full"), row.storagePath);
    // a ready row is history: no later brief changes its shot
    await assert.rejects(ctx.rpc("picture.brief", { id, prompt: "x", shot: {}, referenceIds: [] }), /rpg_conflict/);
  } finally {
    await s.f.db.close();
  }
}
console.log("merge-round-4 mask integration: ok");
