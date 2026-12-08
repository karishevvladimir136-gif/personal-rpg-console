// PICTURE_COMPOSER_1: the integration half of tests/picture-composer-1.test.mjs, run by it in a child process with Node's
// type transform (the server modules use TypeScript parameter properties). The app's own code over the real `rpg_pictures`
// SQL in a disposable PGlite database: the panel's rows, the composed frame, its brief and size, the charge equal to the
// price shown, «Redraw» keeping the choices, the refusals. fal is a fake fetcher; no model, no network.
//   node --experimental-transform-types --no-warnings tests/picture-composer-integration.mjs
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
const { composeFrameWith, composedRedrawWith } = await import("../src/lib/server/media/pictures-service.ts");
const { composerBudget, composerModels, composerRows, itemsNamedIn } = await import("../src/lib/visual-frame/composer.ts");
const { parsePictureBoard } = await import("../src/lib/visual-frame/pictures.ts");
const { runPictureJob: runJob } = await import("../src/lib/visual-frame/picture-job.ts");
const { composerCampaign, DESK_TURN, QUAY_TURN } = await import("./picture-composer-fixture.mjs");

const KLEIN = "fal-ai/flux-2/klein/9b";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
/** fal's queue as a fake: submit, one status, the result at the size asked for, the picture's bytes; every body kept. */
function fakeFal() {
  const bodies = [];
  let size = [1024, 1024];
  const sizes = { square_hd: [1024, 1024], landscape_4_3: [1024, 768], portrait_4_3: [768, 1024], landscape_16_9: [1024, 576], portrait_16_9: [576, 1024] };
  const fetcher = async (url, init = {}) => {
    const reply = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    if (init.method === "POST") {
      const body = JSON.parse(init.body);
      bodies.push({ url, body });
      size = typeof body.image_size === "string" ? sizes[body.image_size] : [body.image_size.width, body.image_size.height];
      return reply({ request_id: `req-${bodies.length}-abcdef` });
    }
    if (url.includes("/status")) return reply({ status: "COMPLETED" });
    if (url.startsWith("https://queue.fal.run/")) return reply({ images: [{ url: "https://v3.fal.media/files/synthetic.jpg", width: size[0], height: size[1] }] });
    return new Response(JPEG, { status: 200, headers: { "content-type": "image/jpeg" } });
  };
  return { fetcher, bodies };
}


{
  const s = await composerCampaign();
  try {
    const { ids, ctx, deps } = s;
    const read = async () => parsePictureBoard(await ctx.rpc("read"));
    // the anchors: the three faces, the two places, the ledger (synthetic bytes; nothing drawn)
    const pic = {
      hero: await s.readyPicture({ kind: "anchor", subjectKind: "entity", subjectId: ids.hero, composition: "portrait" }, JPEG),
      companion: await s.readyPicture({ kind: "anchor", subjectKind: "entity", subjectId: ids.companion, composition: "portrait" }, JPEG),
      clerk: await s.readyPicture({ kind: "anchor", subjectKind: "entity", subjectId: ids.clerk, composition: "portrait" }, JPEG),
      office: await s.readyPicture({ kind: "anchor", subjectKind: "location", subjectId: ids.office, composition: "location" }, JPEG),
      quay: await s.readyPicture({ kind: "anchor", subjectKind: "location", subjectId: ids.quay, composition: "location" }, JPEG),
      ledger: await s.readyPicture({ kind: "anchor", subjectKind: "item", subjectId: ids.ledger, composition: "item" }, JPEG),
    };
    let board = await read();
    let snapshot = await s.read();
    // Part 1: the rows — the place, every person present (the hero first), the items the last turn named
    const rows = composerRows({ snapshot, board, peopleIds: [ids.hero, ids.companion, ids.clerk], heroId: ids.hero, narration: DESK_TURN, model: KLEIN });
    assert.deepEqual([rows.place?.id, rows.place?.anchor?.pictureId, rows.place?.anchor?.role, rows.place?.on], [ids.office, pic.office, "place", true]);
    assert.match(rows.place?.line ?? "", /^A narrow clerk's office with a heavy oak desk under a green-shaded lamp, .+…$/u, "one line of the record, clipped");
    assert.deepEqual(rows.people.map((row) => [row.name, row.anchor?.role, row.anchor?.pictureId, row.on]),
      [["Rowan", "face", pic.hero, true], ["Tamsin Vale", "face", pic.companion, false], ["Ilsa Marrow", "face", pic.clerk, true]], "the hero and the person the turn names are on");
    assert.deepEqual(rows.items.map((row) => [row.name, row.anchor?.pictureId, row.on]), [["Green ledger", pic.ledger, false]], "the item the turn named, off until toggled");
    assert.deepEqual(itemsNamedIn(snapshot, QUAY_TURN), [], "the quay turn names no item on record");
    assert.equal(composerBudget(board, KLEIN), 4, "klein takes four references; the style has no image");

    // composition 1: the hero and the clerk at the desk, the ledger toggled, 4:3, «tense», at the cheaper model
    const jobs = [];
    const schedule = (work) => { jobs.push(work); };
    const choice = { operationId: ids.deskTurn, people: [ids.hero, ids.clerk], placeId: ids.office, items: [ids.ledger], line: "tense", aspect: "4:3", model: KLEIN };
    const offered = composerModels(board.settings, "4:3", 4);
    assert.equal(offered.cheaper?.id, KLEIN);
    const shown = offered.cheaper.priceUsdMicros;
    const fal = fakeFal();
    const first = await composeFrameWith({ ...deps, run: (id) => runJob(ctx, id, { apiKey: "test-key", fetcher: fal.fetcher, sleep: async () => {} }) }, choice, schedule);
    assert.equal(first.status, "queued");
    assert.equal(first.priceUsdMicros, shown, "the answer carries the price the button showed");
    assert.deepEqual([first.picture.kind, first.picture.subjectKind, first.picture.subjectId, first.picture.composition, first.picture.trigger, first.picture.model, first.picture.version],
      ["frame", "turn", ids.deskTurn, "frame", "manual", KLEIN, 1], "a frame of the current turn, versioned like any frame");
    const row = await ctx.rpc("picture.private", { id: first.picture.id });
    assert.deepEqual(row.referenceIds, [pic.hero, pic.clerk, pic.office, pic.ledger], "the toggled references in the compiler's order: faces, the place, the object");
    assert.match(row.prompt, /^A cinematic story illustration of one moment: the hero set the wet satchel on person 2's desk\./, "the moment, names turned into labels");
    assert.match(row.prompt, /Director's note — the shot follows it: tense\./);
    assert.match(row.prompt, /Also in the frame: Green ledger\./);
    assert.match(row.prompt, /Exactly two people are in the frame, each of them once\./);
    assert.match(row.prompt, /Keep their face, facial features, skin tone, hair, age and build exactly as in the first image\./, "the identity lock of the hero");
    assert.match(row.prompt, /exactly as in the second image\./, "and of the clerk");
    assert.match(row.prompt, /The fourth image shows the object called Green ledger \(this object, exactly\)\./);
    assert.doesNotMatch(row.prompt, /Rowan|Ilsa|Marrow|Tamsin/, "no name reaches the picture");
    assert.deepEqual(row.shot.composer.choice, choice);
    assert.equal(row.caption, "You set the wet satchel on Ilsa Marrow's desk.", "the caption is the moment, in the campaign's words");
    // the job: drawn at 4:3 with the four references, the charge in the ledger the price shown
    await Promise.all(jobs.splice(0).map((work) => work()));
    assert.equal(fal.bodies.length, 1);
    assert.equal(fal.bodies[0].url, "https://queue.fal.run/fal-ai/flux-2/klein/9b/edit");
    assert.equal(fal.bodies[0].body.image_size, "landscape_4_3");
    assert.equal(fal.bodies[0].body.image_urls.length, 4);
    board = await read();
    const drawn = board.pictures.find((picture) => picture.id === first.picture.id);
    assert.deepEqual([drawn.status, drawn.width, drawn.height], ["ready", 1024, 768]);
    assert.equal(drawn.costUsdMicros, shown, "the ledger's charge equals the price shown");
    assert.equal(drawn.review, null, "no automatic check of a composed frame");

    // «Redraw» keeps the panel's choices (the owner's comment joins the line); a new version of the same turn
    const again = await composedRedrawWith({ ...deps, run: (id) => runJob(ctx, id, { apiKey: "test-key", fetcher: fal.fetcher, sleep: async () => {} }) }, board, ids.deskTurn, "the lamp lower", schedule);
    assert.equal(again?.status, "queued");
    assert.equal(again.picture.version, 2);
    const redrawn = await ctx.rpc("picture.private", { id: again.picture.id });
    assert.deepEqual(redrawn.shot.composer.choice, { ...choice, line: "tense; the lamp lower" });
    assert.deepEqual(redrawn.referenceIds, row.referenceIds);
    await Promise.all(jobs.splice(0).map((work) => work()));
    assert.equal(fal.bodies.at(-1).body.image_size, "landscape_4_3", "the aspect kept");

    // composition 2: the companion alone at the water, 3:4, «watching»
    s.setPlace(ids.quay);
    const second = await composeFrameWith({ ...deps, run: (id) => runJob(ctx, id, { apiKey: "test-key", fetcher: fal.fetcher, sleep: async () => {} }) },
      { operationId: ids.quayTurn, people: [ids.companion], placeId: ids.quay, items: [], line: "watching", aspect: "3:4", model: KLEIN }, schedule);
    const quayRow = await ctx.rpc("picture.private", { id: second.picture.id });
    assert.deepEqual(quayRow.referenceIds, [pic.companion, pic.quay]);
    assert.match(quayRow.prompt, /Exactly one person is in the frame\./);
    assert.match(quayRow.prompt, /Director's note — the shot follows it: watching\./);
    await Promise.all(jobs.splice(0).map((work) => work()));
    assert.equal(fal.bodies.at(-1).body.image_size, "portrait_4_3");
    board = await read();
    assert.equal(board.pictures.find((picture) => picture.id === second.picture.id).costUsdMicros, second.priceUsdMicros);

    // the line replaces the moment when the moment names someone the hand left out
    s.setPlace(ids.office);
    const alone = await composeFrameWith({ ...deps, run: async () => {} }, { operationId: ids.deskTurn, people: [ids.companion], placeId: ids.office, items: [], line: "from the doorway, looking in at the lamp", aspect: "16:9", model: KLEIN }, schedule);
    const aloneRow = await ctx.rpc("picture.private", { id: alone.picture.id });
    assert.match(aloneRow.prompt, /^A cinematic story illustration of one moment: from the doorway, looking in at the lamp\./);
    assert.doesNotMatch(aloneRow.prompt, /satchel|Director's note/);
    assert.equal(aloneRow.shot.composer.replaced, true);
    jobs.splice(0);

    // refused: a model the panel does not offer, a record off the scene, a place that is not the scene's, too many references
    const refuse = (value, code) => assert.rejects(composeFrameWith({ ...deps, run: async () => {} }, value, schedule), (error) => error.code === code);
    await refuse({ ...choice, model: "fal-ai/nano-banana-pro" }, "validation");
    await refuse({ ...choice, people: [ids.hero, randomUUID()] }, "not_found");
    await refuse({ ...choice, placeId: ids.quay }, "not_found");
    await refuse({ ...choice, line: "x\ny" }, "validation");
    // the campaign style with a reference image goes last and takes one place of the budget
    const style = await ctx.rpc("style.save", { id: randomUUID(), scope: "campaign", preset: "custom", label: "Ink", styleText: "Ink and wash, muted palette.",
      reference: { storagePath: `styles/${randomUUID()}/reference.jpg`, sha256: "a".repeat(64), contentType: "image/jpeg" }, activate: true });
    board = await read();
    assert.equal(composerBudget(board, KLEIN), 3);
    await refuse(choice, "validation");
    const styled = await composeFrameWith({ ...deps, run: async () => {} }, { ...choice, items: [] }, schedule);
    assert.deepEqual((await ctx.rpc("picture.private", { id: styled.picture.id })).referenceIds, [pic.hero, pic.clerk, pic.office, style.id]);
    jobs.splice(0);
    // the daily cap and an out-of-game turn answer in words, as a frame request does
    const settings = (await read()).settings;
    await ctx.rpc("settings.save", { expectedRevision: settings.revision, frames: settings.frames, quality: settings.quality, dailyCap: (await read()).today.count, autopilot: settings.autopilot });
    assert.deepEqual(await composeFrameWith(deps, choice, schedule), { status: "cap" });
  } finally {
    await s.f.db.close();
  }
}
console.log("picture-composer integration: ok");
