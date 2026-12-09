#!/usr/bin/env node
// MAPS_2 Part 2: the one paid check of the tokens, on a synthetic campaign in a disposable PGlite database (the app's
// migrations; nothing of the owner's). The app's own code runs it over the real `rpg_pictures` SQL and the real fal job
// (picture-job.ts) on the cheap model, FLUX.2 [klein] 9B, with the campaign's style reference:
//   • item 4 — `autopilotStepWith` (pictures-service.ts): the portraits of the people present come first — the hero, the
//     companion, then the harbour clerk the turn names as present (two a step, as the autopilot draws them);
//   • item 5 — `kindTokensWith`: one token per foe kind of the fight (constable ×2 named on record, «Dock hand 2» with no
//     kind on record, a named cutthroat, a wolf) — four kinds, one picture each, cached by kind (the caption).
// fal's page for the edit endpoint, read 2026-12-08 before the first call: «Commercial use» (page badge, licenseType
// "commercial"); «Requests cost $0.011 per megapixel of input and output. Input images will be resized to 1MP.» — a
// 1024² picture with the style reference is $0.022. Guard: $0.40 for the whole run. FAL_KEY in this one process only
// (the stage's paying wrapper; the door preload records each fal submission in the ledger):
//   <paid wrapper> scripts/maps-2/tokens-check.mjs            the paid run
//   node --experimental-transform-types --no-warnings scripts/maps-2/tokens-check.mjs --dry     the plans and prompts ($0, no key)
// MERGE_ROUND_2 decision 11: the app now cuts the kinds' tokens with Nano Banana 3 (TOKEN_CUTTER_MODEL); the klein figures
// above are MAPS_2's record. The decision's own paid proof is scripts/merge-round-2/painter-proof.mjs.
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(ROOT, "src");
const DRY = process.argv.includes("--dry");
// --fake (the tests): the same service path over PGlite, every picture «run» by a stand-in that draws nothing; one JSON line out
const FAKE = process.argv.includes("--fake");
// --kinds-only: the foe kinds' tokens alone (the portraits of the first paid run were kept; its tokens are in tokens/try1)
const KINDS_ONLY = process.argv.includes("--kinds-only");
const OUT = path.join(ROOT, "docs", "runs", "maps-2", "tokens");
const PUBLIC = path.join(ROOT, "public", "preview", "maps-2");
const RESULT = path.join(ROOT, "docs", "runs", "maps-2", "tokens.json");
const MODEL = "fal-ai/flux-2/klein/9b", CAP = 20, GUARD_USD = 0.4, EDIT_USD = 0.022;
const LICENCE = {
  [`${MODEL}/edit`]: { page: "https://fal.ai/models/fal-ai/flux-2/klein/9b/edit", read: "2026-12-08",
    line: "«Commercial use» (page badge; licenseType \"commercial\"); «Requests cost $0.011 per megapixel of input and output. Input images will be resized to 1MP.»" },
};
const STYLE_TEXT = "Hand-painted fantasy illustration of a cold northern canal town: muted slate, verdigris and rust, soft lamp light, visible brushwork and thin ink outlines.";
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
if (!DRY && !FAKE && !process.env.FAL_KEY) { console.error("FAL_KEY is not set in this process (run it through the paying wrapper): stop"); process.exit(2); }
if (!FAKE) for (const [endpoint, row] of Object.entries(LICENCE)) console.log(`licence ${endpoint} (read ${row.read}): ${row.line} — ${row.page}`);

const { setup } = await import(pathToFileURL(path.join(ROOT, "tests", "universal-bootstrap-fixture.mjs")).href);
const { autopilotStepWith, kindTokensWith } = await import(pathToFileURL(path.join(SRC, "lib/server/media/pictures-service.ts")).href);
const { runPictureJob: runJob, styleStoragePath } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/picture-job.ts")).href);
const { parsePictureBoard, planAutopilot } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/pictures.ts")).href);
const { kindTokenPlan, kindTokens } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/foe-kinds.ts")).href);

// ---- the synthetic campaign: World → hero → opening (the fixture), a companion, the harbour clerk, five foes ----
const f = await setup(undefined, "en", Infinity);
await f.create();
await f.startOpening();
const cid = f.cid;
let snapshot = await f.snapshot();
const hero = snapshot.entities.find((row) => row.campaign_id === cid && row.kind === "player");
const person = async (kind, name, details) => (await f.mutation("entity.save", cid, { kind, name, details, hp: 9, max_hp: 9, stats: {}, resources: {}, conditions: [], equipment_slots: [] })).id;
const companion = await person("companion", "Tamsin Vale", "A wiry canal pilot in her thirties, sun-browned, a copper braid, sharp grey eyes, an oilskin coat over a striped jersey; the hero's companion.");
const clerk = await person("npc", "Edda Marsh", "The harbour clerk: a stout woman in her fifties with ink-stained cuffs, wire spectacles and a grey shawl, a ledger under her arm.");
const FOES = [
  ["Constable Harl", "constable", "A town constable in a dented kettle helm and a long blue-grey coat, a cudgel at his belt."],
  ["Constable Bree", "constable", "Another of the watch, younger, with a lantern on a pole."],
  ["Dock hand 2", null, "A broad dock hand in a sweat-dark smock with a cargo hook."],
  ["Silt", "cutthroat", "A thin cutthroat in a hooded coat, a long knife held low."],
  ["Grey wolf", "wolf", "A lean grey wolf with a torn ear and frost on its fur."],
];
const foes = [];
for (const [name, kind, details] of FOES) foes.push({ entityId: await person("npc", name, details), name, kind, details });
snapshot = await f.snapshot();

// ---- the pictures context over PGlite: the rpg_pictures SQL, the pixels in memory and in the report's folder ----
const objects = new Map();
const events = [];
const at = () => new Date().toISOString();
const ctx = {
  campaignId: cid, ownerId: f.owner, client: null,
  // as the app's server door does: the SQL's «rpg_<code>» exceptions are errors with that code (a style id read as a
  // picture first is «not_found», then read as a style)
  rpc: async (action, payload = {}) => {
    try { return (await f.one("select public.rpg_pictures($1,$2,$3,$4::jsonb) result", [f.owner, cid, action, JSON.stringify(payload)])).result; }
    catch (error) { const code = /rpg_([a-z_]+)/.exec(String(error?.message ?? ""))?.[1]; throw code ? Object.assign(new Error(code), { code }) : error; }
  },
  storage: { put: async (key, bytes, contentType) => { objects.set(key, { bytes, contentType }); }, get: async (key) => objects.get(key) ?? null },
  sha256: (bytes) => createHash("sha256").update(bytes).digest("hex"),
  log: (event, data) => events.push({ at: at(), event, ...data }),
};
const board = async () => parsePictureBoard(await ctx.rpc("read"));
const before = await board();
await ctx.rpc("settings.save", { expectedRevision: before.settings.revision, frames: "off", quality: "fast", dailyCap: CAP, director: false,
  autopilot: { enabled: true, items: false, portraits: true, figures: false, places: false, holdings: false, autoAccept: true, provider: "fal", openingBatch: false },
  models: { fast: MODEL, quality: MODEL } });
// the campaign's style: the synthetic Greywater style picture as its reference (ENGINE_2D_3B's, in the repository)
const styleId = randomUUID();
const styleBytes = new Uint8Array(readFileSync(path.join(ROOT, "public/preview/live2d/greywater/style.jpg")));
const stylePath = styleStoragePath(styleId, "image/jpeg");
objects.set(stylePath, { bytes: styleBytes, contentType: "image/jpeg" });
await ctx.rpc("style.save", { id: styleId, scope: "campaign", preset: "custom", label: "Greywater", styleText: STYLE_TEXT,
  reference: { storagePath: stylePath, sha256: createHash("sha256").update(styleBytes).digest("hex"), contentType: "image/jpeg" }, activate: true });

const present = [hero.id, companion, clerk];
const portraitPlan = planAutopilot(snapshot, await board(), 2, present);
const kindPlan = kindTokenPlan({ foes, board: await board(), styleId });
if (!FAKE) console.log(`present first: ${portraitPlan.map((row) => `${row.reason}:${row.name}`).join(", ")}`);
if (!FAKE) console.log(`kinds: ${kindPlan.map((row) => `${row.kind} ← ${snapshot.entities.find((e) => e.id === row.entityId)?.name}`).join(", ")}`);
if (DRY) { await f.db.close(); process.exit(0); }
if (FAKE) {
  const ran = [];
  const nameOf = (id) => snapshot.entities.find((e) => e.id === id)?.name ?? id;
  const steps = [];
  let work = null;
  const step = await autopilotStepWith({ ctx, read: () => f.snapshot(), present: async () => present, run: async (id) => { ran.push(id); } }, (job) => { work = job(); });
  await work;
  steps.push({ status: step.status, queued: (step.queued ?? []).map((row) => `${row.composition}:${nameOf(row.subjectId)}`) });
  work = null;
  const kinds = await kindTokensWith({ ctx, read: () => f.snapshot(), foes: async () => foes, run: async (id) => { ran.push(id); } }, (job) => { work = job(); });
  await work;
  const again = await kindTokensWith({ ctx, read: () => f.snapshot(), foes: async () => foes, run: async () => {} }, () => {});
  const rows = (await board()).pictures.filter((row) => row.composition === "token");
  const privateRows = await Promise.all(rows.map((row) => ctx.rpc("picture.private", { id: row.id })));
  let refused = null;
  try { await ctx.rpc("picture.create", { id: randomUUID(), kind: "anchor", subjectKind: "entity", subjectId: foes[0].entityId, composition: "token", timeline: rows[0].timeline, tier: "fast", trigger: "autopilot", model: MODEL, styleVersionId: null, shot: null, prompt: "x", referenceIds: [] }); }
  catch (error) { refused = String(error.message ?? error).slice(0, 80); }
  console.log(JSON.stringify({ steps, kinds: { status: kinds.status, kinds: kinds.kinds }, again: again.status, ran: ran.length,
    tokens: rows.map((row, i) => ({ caption: row.caption, subject: nameOf(row.subjectId), tier: row.tier, model: row.model, status: row.status, style: row.styleVersionId === styleId, references: privateRows[i].referenceIds.length, prompt: privateRows[i].prompt })),
    refusedWithoutCaption: refused }));
  await f.db.close();
  process.exit(0);
}

let spent = 0;
const runs = [];
const run = async (pictureId) => {
  const row = (await board()).pictures.find((picture) => picture.id === pictureId);
  if (spent + EDIT_USD > GUARD_USD) { runs.push({ pictureId, skipped: "guard" }); console.log(`skip ${pictureId}: the guard`); return; }
  const started = Date.now();
  const done = await runJob(ctx, pictureId, { apiKey: process.env.FAL_KEY, openAIApiKey: "" });
  spent += EDIT_USD;
  runs.push({ pictureId, subject: snapshot.entities.find((e) => e.id === row.subjectId)?.name ?? row.subjectId, composition: row.composition, caption: row.caption, status: done?.status, error: done?.error ?? null,
    appCostUsd: (done?.costUsdMicros ?? 0) / 1e6, pageCostUsd: EDIT_USD, seconds: (Date.now() - started) / 1000, references: done?.referenceIds?.length ?? null });
  console.log(`${String(runs.length).padStart(2)} ${row.composition.padEnd(8)} ${(row.caption ?? "").padEnd(10)} ${done?.status} ${((Date.now() - started) / 1000).toFixed(1)} s · spent $${spent.toFixed(3)}`);
};
const started = Date.now();
const steps = [];
// item 4: the autopilot after a committed turn, twice (two portraits a step)
for (let i = 0; i < (KINDS_ONLY ? 0 : 2); i += 1) {
  let work = null;
  const answer = await autopilotStepWith({ ctx, read: () => f.snapshot(), present: async () => present, run }, (job) => { work = job(); });
  steps.push({ step: i + 1, status: answer.status, queued: (answer.queued ?? []).map((row) => snapshot.entities.find((e) => e.id === row.subjectId)?.name ?? row.subjectId) });
  await work;
}
// item 5: the fight's foe kinds, then asked again (nothing new: cached by kind)
let work = null;
const kinds = await kindTokensWith({ ctx, read: () => f.snapshot(), foes: async () => foes, run }, (job) => { work = job(); });
await work;
const again = await kindTokensWith({ ctx, read: () => f.snapshot(), foes: async () => foes, run }, () => {});
const after = await board();
const tokens = kindTokens(after);

// the files, with the NOTICE beside them (and a copy in public/ for the headless check's synthetic game screen)
mkdirSync(OUT, { recursive: true }); mkdirSync(PUBLIC, { recursive: true });
const files = [];
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
for (const picture of after.pictures.filter((row) => row.kind === "anchor" && row.status === "ready").sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
  const privateRow = await ctx.rpc("picture.private", { id: picture.id });
  const object = privateRow?.storagePath ? objects.get(privateRow.storagePath) : null;
  if (!object) continue;
  const who = picture.composition === "token" ? picture.caption : snapshot.entities.find((e) => e.id === picture.subjectId)?.name ?? picture.subjectId;
  const file = `${picture.composition}-${slug(who)}.${object.contentType === "image/png" ? "png" : object.contentType === "image/webp" ? "webp" : "jpg"}`;
  writeFileSync(path.join(OUT, file), object.bytes);
  copyFileSync(path.join(OUT, file), path.join(PUBLIC, file));
  files.push({ file, composition: picture.composition, of: who, model: picture.model, prompt: privateRow.prompt, references: privateRow.referenceIds?.length ?? 0, readyAt: picture.readyAt });
}
const result = {
  at: at(), model: `${MODEL} (edit, with the style reference)`, licence: LICENCE, guardUsd: GUARD_USD, minutes: +((Date.now() - started) / 60000).toFixed(2),
  presentFirst: { present: ["hero", "Tamsin Vale (companion)", "Edda Marsh (harbour clerk, npc)"], plan: portraitPlan.map((row) => row.name), steps },
  kinds: { foes: FOES.map(([name, kind]) => ({ name, kindOnRecord: kind })), plan: kindPlan.map((row) => ({ kind: row.kind, line: row.line })), answer: kinds.status, queued: kinds.kinds,
    askedAgain: again.status, cached: [...tokens.keys()] },
  spentUsd: +spent.toFixed(4), priced: "fal's page: $0.011 per megapixel of input and output — a 1024² picture with the 1 MP style reference is $0.022", runs, files,
  events: events.filter((row) => /picture_/.test(row.event)).slice(0, 40),
};
writeFileSync(KINDS_ONLY ? RESULT.replace(/\.json$/, "-kinds.json") : RESULT, JSON.stringify({ ...(KINDS_ONLY ? { kindsOnly: true, note: "the tokens again with the corrected framing; the portraits are the first run's (tokens.json)" } : {}), ...result }, null, 2) + "\n");
const notice = [
  "# Pictures of the MAPS_2 tokens check",
  "",
  `Drawn ${result.at.slice(0, 10)} by fal.ai's ${MODEL}/edit (with the synthetic Greywater style picture, public/preview/live2d/greywater/style.jpg, as the`,
  "style reference), through the app's own picture job (src/lib/visual-frame/picture-job.ts), for a synthetic campaign made by the test fixture",
  "(tests/universal-bootstrap-fixture.mjs): the portraits of the people present (the hero, the companion Tamsin Vale, the harbour clerk Edda",
  "Marsh) and one token per foe kind (constable, dock hand, cutthroat, wolf) — no real campaign, person or place, and nothing from any",
  "third-party engine, demo or asset pack.",
  "",
  "Licence, as fal's model page showed it before the first call:",
  ...Object.entries(LICENCE).map(([endpoint, row]) => `- ${endpoint} (read ${row.read}): ${row.line} (${row.page})`),
  "- fal's Terms (as read 2026-12-01 for ENGINE_2D_3B): fal does not claim IP in Output Content and does not warrant it original; the",
  "  Services are for «personal or internal business use».",
  "",
  `Cost: $${result.spentUsd} for ${files.length} pictures (docs/runs/maps-2/tokens.json has each one).`,
  "",
].join("\n");
if (!KINDS_ONLY) { writeFileSync(path.join(OUT, "NOTICE.md"), notice); writeFileSync(path.join(PUBLIC, "NOTICE.md"), notice); }
console.log(JSON.stringify({ steps, kinds: kinds.kinds, askedAgain: again.status, cached: [...tokens.keys()], files: files.length, spentUsd: result.spentUsd, minutes: result.minutes }));
await f.db.close();
