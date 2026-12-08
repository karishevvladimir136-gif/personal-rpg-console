#!/usr/bin/env node
// PICTURE_COMPOSER_1 Part 3: the paid proof of «Compose a picture», on a synthetic campaign in a disposable PGlite database
// (the app's migrations; nothing of the owner's). The app's own code runs it: the panel's rows and prices (composer.ts),
// `composeFrameWith` from pictures-service.ts over the real `rpg_pictures` SQL, and the real fal job (picture-job.ts) on
// the cheap model beside the frames' model, FLUX.2 [klein] 9B. fal's pages, read 2026-12-08 before the first call:
//   fal-ai/flux-2/klein/9b       licence «commercial» («Commercial use»); «$0.006 per megapixel» (billing unit: megapixels)
//   fal-ai/flux-2/klein/9b/edit  licence «commercial» («Commercial use»); «Requests cost $0.011 per megapixel of input and
//                                output. Input images will be resized to 1MP.»
// The scene (tests/picture-composer-fixture.mjs): the hero Rowan and the companion Tamsin Vale (their portraits are the
// VIEWS_1 opening batch's synthetic pictures, reused at $0), the night clerk Ilsa Marrow, the Counting House office, Lantern
// Quay and the green ledger — those four anchors drawn first through the app's anchor door (requestAnchorWith) on klein.
// Then the two compositions of the stage file:
//   1. the hero and the clerk at the desk, the ledger toggled — 4:3, «tense»
//   2. the companion alone at the water — 3:4, «watching»
// Guard: $0.40 for the whole run, counted on the higher of the app's ledger price and fal's page rule. FAL_KEY in this one
// process only:
//   node scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY -- node --experimental-transform-types --no-warnings scripts/picture-composer-1/proof.mjs
//   node --experimental-transform-types --no-warnings scripts/picture-composer-1/proof.mjs --dry      the plan and prices only ($0, no key)
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(ROOT, "src");
const DRY = process.argv.includes("--dry");
const OUT = path.join(ROOT, "docs", "runs", "picture-composer-1", "proof");
const RESULT = path.join(ROOT, "docs", "runs", "picture-composer-1", "proof.json");
const KLEIN = "fal-ai/flux-2/klein/9b";
const GUARD_USD = 0.4;
const LICENCE = {
  [KLEIN]: { page: "https://fal.ai/models/fal-ai/flux-2/klein/9b", line: "licence «commercial» (page badge «Commercial use»); «$0.006 per megapixel» (billing unit: megapixels)" },
  [`${KLEIN}/edit`]: { page: "https://fal.ai/models/fal-ai/flux-2/klein/9b/edit", line: "licence «commercial» (page badge «Commercial use»); «Requests cost $0.011 per megapixel of input and output. Input images will be resized to 1MP.»" },
};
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
if (!DRY && !process.env.FAL_KEY) { console.error("FAL_KEY is not set in this process (run it through keyed.mjs): stop"); process.exit(2); }
for (const [endpoint, row] of Object.entries(LICENCE)) console.log(`licence ${endpoint}: ${row.line} — ${row.page}`);

const { composeFrameWith, requestAnchorWith } = await import(pathToFileURL(path.join(SRC, "lib/server/media/pictures-service.ts")).href);
const { runPictureJob: runJob } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/picture-job.ts")).href);
const { parsePictureBoard } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/pictures.ts")).href);
const { composerBudget, composerModels, composerRows, priceLabel } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/composer.ts")).href);
const { FAL_SIZES } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/fal-image.ts")).href);
const { composerCampaign, LOOKS, DESK_TURN, QUAY_TURN } = await import(pathToFileURL(path.join(ROOT, "tests", "picture-composer-fixture.mjs")).href);

// ---- the synthetic scene ----
const s = await composerCampaign();
const { ctx, ids, f } = s;
const board = async () => parsePictureBoard(await ctx.rpc("read"));
const at = () => new Date().toISOString();
mkdirSync(OUT, { recursive: true });
// frames on the default tier (the frames' model stays the app's default, GPT Image); the anchors on klein (the quality tier)
const before = await board();
await ctx.rpc("settings.save", { expectedRevision: before.settings.revision, frames: "every", quality: "fast", dailyCap: 20, director: false,
  autopilot: before.settings.autopilot, models: { quality: KLEIN } });
for (const [key, id] of [["hero", ids.hero], ["companion", ids.companion], ["clerk", ids.clerk]])
  await ctx.rpc("profile.save", { id: crypto.randomUUID(), subjectKind: "entity", subjectId: id, look: LOOKS[key], changes: [], source: "model" });
const reusedPortraits = {
  hero: await s.readyPicture({ kind: "anchor", subjectKind: "entity", subjectId: ids.hero, composition: "portrait" }, readFileSync(path.join(ROOT, "docs/runs/views-1/opening-batch/01-portrait-rowan.jpg"))),
  companion: await s.readyPicture({ kind: "anchor", subjectKind: "entity", subjectId: ids.companion, composition: "portrait" }, readFileSync(path.join(ROOT, "docs/runs/views-1/opening-batch/03-portrait-tamsin-vale.jpg"))),
};

// ---- the money: the ledger's price (the app's) and fal's page rule, the higher counted against the guard ----
const megapixels = (size) => (size[0] * size[1]) / 1_000_000;
const falPageUsd = (picture, references) => {
  const out = megapixels([picture.width ?? 1024, picture.height ?? 1024]);
  return references ? 0.011 * (references * 1 + out) : 0.006 * out;
};
let spent = 0;
const runs = [];
const run = async (pictureId, label) => {
  const row = (await board()).pictures.find((picture) => picture.id === pictureId);
  // the references the job sends, from the private row (the public board and the job's answer do not carry them)
  const refs = ((await ctx.rpc("picture.private", { id: pictureId }))?.referenceIds ?? []).length;
  const started = Date.now();
  await runJob(ctx, pictureId, { apiKey: process.env.FAL_KEY, openAIApiKey: "" });
  const after = (await board()).pictures.find((picture) => picture.id === pictureId);
  const ledgerUsd = (after?.costUsdMicros ?? 0) / 1e6;
  const falUsd = after?.status === "ready" ? falPageUsd(after, refs) : 0;
  spent += Math.max(ledgerUsd, falUsd);
  runs.push({ label, pictureId, composition: row.composition, model: row.model, status: after?.status, error: after?.error ?? null, references: refs,
    size: after?.width ? `${after.width}×${after.height}` : null, ledgerUsd, falPageEstimateUsd: +falUsd.toFixed(4), seconds: (Date.now() - started) / 1000 });
  console.log(`${label.padEnd(28)} ${after?.status} · ledger $${ledgerUsd.toFixed(3)} · fal page ≈ $${falUsd.toFixed(3)} · ${refs} refs · ${((Date.now() - started) / 1000).toFixed(1)} s · counted $${spent.toFixed(3)}`);
  if (after?.status !== "ready") throw new Error(`${label}: ${after?.status} ${after?.error ?? ""}`);
};
const guard = (next) => { if (spent + next > GUARD_USD) { console.error(`the guard: $${spent.toFixed(3)} spent + $${next.toFixed(3)} > $${GUARD_USD}: stop`); process.exit(2); } };

// ---- 1. the four anchors through the app's anchor door (klein, text to image) ----
const anchors = [
  ["clerk portrait", { subject: { kind: "entity", id: ids.clerk }, composition: "portrait", trigger: "manual" }],
  ["office painting", { subject: { kind: "location", id: ids.office }, trigger: "manual" }],
  ["quay painting", { subject: { kind: "location", id: ids.quay }, trigger: "manual" }],
  ["ledger picture", { subject: { kind: "item", id: ids.ledger }, trigger: "manual" }],
];
const plannedAnchorUsd = anchors.length * Math.max(0.017, 0.006 * 1.05);
console.log(`the plan: ${anchors.length} anchors (≈ $${plannedAnchorUsd.toFixed(3)} counted high), then 2 compositions (≤ $0.06 each by fal's page rule) · guard $${GUARD_USD}`);
const drawn = {};
if (!DRY) {
  for (const [label, value] of anchors) {
    guard(0.02);
    let job = null;
    const answer = await requestAnchorWith({ ctx, read: s.read, run: (id) => run(id, label) }, value, (work) => { job = work(); });
    if (answer.status !== "queued") throw new Error(`${label}: ${answer.status}`);
    await job;
    drawn[label] = answer.picture.id;
  }
}

// ---- 2. the compositions, chosen as the panel offers them ----
const compositions = [
  { name: "desk", place: ids.office, turn: ids.deskTurn, narration: DESK_TURN, people: [ids.hero, ids.clerk], items: [ids.ledger], line: "tense", aspect: "4:3",
    what: "the hero and the clerk at the desk, the ledger toggled — 4:3, «tense»" },
  { name: "quay", place: ids.quay, turn: ids.quayTurn, narration: QUAY_TURN, people: [ids.companion], items: [], line: "watching", aspect: "3:4",
    what: "the companion alone at the water — 3:4, «watching»" },
];
const composed = [];
for (const plan of compositions) {
  s.setPlace(plan.place);
  const now = await board();
  const snapshot = await s.read();
  const rows = composerRows({ snapshot, board: now, peopleIds: [ids.hero, ids.companion, ids.clerk], heroId: ids.hero, narration: plan.narration, model: KLEIN });
  const toggled = [...(rows.place ? [rows.place] : []), ...rows.people, ...rows.items].filter((row) => row.kind === "place" ? row.id === plan.place : row.kind === "person" ? plan.people.includes(row.id) : plan.items.includes(row.id));
  const references = toggled.filter((row) => row.anchor).length;
  const offer = composerModels(now.settings, plan.aspect, references);
  const shown = offer.cheaper;
  if (!shown || shown.id !== KLEIN) throw new Error("the panel does not offer klein as the cheaper model");
  const panel = {
    rows: [...(rows.place ? [rows.place] : []), ...rows.people, ...rows.items].map((row) => ({ kind: row.kind, name: row.name, anchor: row.anchor?.role ?? null, defaultOn: row.on, toggled: toggled.includes(row), line: row.line })),
    budget: composerBudget(now, KLEIN), framesModel: { id: offer.frames.id, price: priceLabel(offer.frames.priceUsdMicros, offer.frames.exact) },
    cheaper: { id: shown.id, price: priceLabel(shown.priceUsdMicros, shown.exact), priceUsdMicros: shown.priceUsdMicros }, button: `Draw · ${priceLabel(shown.priceUsdMicros, shown.exact)}`,
  };
  console.log(`${plan.name}: rows ${panel.rows.map((row) => `${row.toggled ? "■" : "□"} ${row.name} (${row.anchor ?? "words"})`).join(" · ")}; ${panel.button}; frames' model ${panel.framesModel.id} ${panel.framesModel.price}`);
  const choice = { operationId: plan.turn, people: plan.people, placeId: plan.place, items: plan.items, line: plan.line, aspect: plan.aspect, model: KLEIN };
  if (DRY) { composed.push({ ...plan, panel, choice }); continue; }
  const [w, h] = FAL_SIZES[plan.aspect === "4:3" ? "landscape_4_3" : "portrait_4_3"];
  guard(0.011 * (references + 1) + 0.011 * megapixels([w, h]));
  let job = null;
  const answer = await composeFrameWith({ ...s.deps, read: s.read, run: (id) => run(id, `composition ${plan.name}`) }, choice, (work) => { job = work(); });
  if (answer.status !== "queued") throw new Error(`${plan.name}: ${answer.status}`);
  await job;
  const row = await ctx.rpc("picture.private", { id: answer.picture.id });
  const after = (await board()).pictures.find((picture) => picture.id === answer.picture.id);
  composed.push({ name: plan.name, what: plan.what, panel, choice, pictureId: answer.picture.id, trigger: after.trigger, version: after.version,
    shownUsdMicros: shown.priceUsdMicros, serverPriceUsdMicros: answer.priceUsdMicros, ledgerUsdMicros: after.costUsdMicros, priceEqualsCharge: shown.priceUsdMicros === after.costUsdMicros,
    size: `${after.width}×${after.height}`, referenceIds: row.referenceIds, references: row.referenceIds.map((id) => {
      const picture = now.pictures.find((p) => p.id === id);
      return picture ? `${picture.composition}:${[...snapshot.entities, ...snapshot.locations, ...snapshot.items].find((r) => r.id === picture.subjectId)?.name ?? picture.subjectId}` : id;
    }), prompt: row.prompt, review: after.review });
}

// ---- the files, the notice and the result ----
const names = new Map([...s.snapshot.entities, ...s.snapshot.locations, ...s.snapshot.items].map((row) => [row.id, row.name]));
const files = [];
if (!DRY) {
  const all = (await board()).pictures.filter((row) => row.status === "ready" && row.costUsdMicros > 0).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const [index, picture] of all.entries()) {
    const privateRow = await ctx.rpc("picture.private", { id: picture.id });
    const object = privateRow?.storagePath ? s.objects.get(privateRow.storagePath) : null;
    if (!object) continue;
    const label = picture.kind === "frame" ? `composed-${composed.find((row) => row.pictureId === picture.id)?.name}` : `${picture.composition}-${(names.get(picture.subjectId) ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const file = `${String(index + 1).padStart(2, "0")}-${label}.${object.contentType === "image/png" ? "png" : object.contentType === "image/webp" ? "webp" : "jpg"}`;
    writeFileSync(path.join(OUT, file), object.bytes);
    files.push({ file, kind: picture.kind, composition: picture.composition, model: picture.model, size: `${picture.width}×${picture.height}`, ledgerUsd: picture.costUsdMicros / 1e6 });
  }
}
const today = (await board()).today;
const result = {
  at: at(), dry: DRY, model: KLEIN, licence: LICENCE, guardUsd: GUARD_USD,
  reused: { "hero portrait": { pictureId: reusedPortraits.hero, file: "docs/runs/views-1/opening-batch/01-portrait-rowan.jpg" },
    "companion portrait": { pictureId: reusedPortraits.companion, file: "docs/runs/views-1/opening-batch/03-portrait-tamsin-vale.jpg" } },
  anchors: drawn, runs, composed, files,
  ledger: { pictures: today.count, ledgerUsd: today.costUsdMicros / 1e6, falPageEstimateUsd: +runs.reduce((sum, row) => sum + row.falPageEstimateUsd, 0).toFixed(4), countedUsd: +spent.toFixed(4) },
};
if (!DRY) {
  writeFileSync(RESULT, `${JSON.stringify(result, null, 2)}\n`);
  writeFileSync(path.join(OUT, "NOTICE.md"), [
    "# Pictures of the PICTURE_COMPOSER_1 proof",
    "",
    `Drawn ${result.at.slice(0, 10)} by fal.ai's ${KLEIN} (text to image: the clerk's portrait, the office, the quay, the ledger) and ${KLEIN}/edit`,
    "(with references: the two composed pictures), through the app's own picture job (src/lib/visual-frame/picture-job.ts), for a synthetic",
    "campaign made by the test fixture (tests/picture-composer-fixture.mjs) — no real campaign, person or place. The hero's and the companion's",
    "portraits used as references are the VIEWS_1 opening batch's synthetic pictures (docs/runs/views-1/opening-batch/, their own NOTICE.md).",
    "",
    "Licence, as fal's model pages showed it on 2026-12-08, before the first call:",
    ...Object.entries(LICENCE).map(([endpoint, row]) => `- ${endpoint}: ${row.line} (${row.page})`),
    "",
    "The files here are copies re-encoded for the repository (JPEG quality 85): the two composed pictures at their drawn size, the four",
    "anchors scaled down to 640 px.",
    "",
    `Cost: the app's ledger $${result.ledger.ledgerUsd.toFixed(3)} for ${files.length} pictures; by fal's page rule about $${result.ledger.falPageEstimateUsd.toFixed(3)}`,
    `(docs/runs/picture-composer-1/proof.json has each one).`,
    "",
  ].join("\n"));
}
console.log(JSON.stringify({ dry: DRY, files: files.length, ledger: result.ledger, priceEqualsCharge: composed.map((row) => row.priceEqualsCharge ?? null) }));
await f.db.close();
