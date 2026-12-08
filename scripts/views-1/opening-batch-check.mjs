#!/usr/bin/env node
// VIEWS_1 Part 4 item 10: the one paid check of the opening batch, on a synthetic campaign in a disposable PGlite
// database (the app's migrations; nothing of the owner's). The app's own code runs it: `openingBatchWith` from
// pictures-service.ts (the plan, the order, the cap, one picture after another, each queued just before it is drawn)
// over the real `rpg_pictures` SQL, and the real fal job (picture-job.ts) drawing each picture on the cheap model,
// FLUX.2 [klein] 9B (fal's page, read 2026-12-08 before the first call: «Commercial use»; «$0.006 per megapixel»;
// the edit endpoint «Commercial use», «$0.011 per megapixel of input and output»).
// The visual profiles are drafted first by a $0 stand-in that writes each person's look from the synthetic records
// (the app's drafter is a Haiku call; no Anthropic call here). Guard: $0.80 for the whole run, ≤ 20 pictures (the
// daily cap of the synthetic campaign is 20). FAL_KEY in this one process only:
//   node scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY -- node --experimental-transform-types --no-warnings scripts/views-1/opening-batch-check.mjs
//   node --experimental-transform-types --no-warnings scripts/views-1/opening-batch-check.mjs --dry     the plan only ($0, no key)
// --spells-only (the stage file's amendment of 23:59, spells as round emblems): the same batch through the same code, but
// only the three spell pictures are drawn (the rest stay queued, undrawn); the files go to opening-batch/spell-emblems
// and the result to opening-batch-spells.json, the guard the $0.80 less what the first run spent.
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(ROOT, "src");
const DRY = process.argv.includes("--dry");
const SPELLS_ONLY = process.argv.includes("--spells-only");
const OUT = path.join(ROOT, "docs", "runs", "views-1", "opening-batch", ...(SPELLS_ONLY ? ["spell-emblems"] : []));
const RESULT = path.join(ROOT, "docs", "runs", "views-1", SPELLS_ONLY ? "opening-batch-spells.json" : "opening-batch.json");
// what the earlier paid runs of this stage spent (the first batch and any earlier spells-only try kept beside it)
const RUNS_DIR = path.join(ROOT, "docs", "runs", "views-1");
const FIRST_RUN_USD = SPELLS_ONLY ? +readdirSync(RUNS_DIR).filter((name) => /^opening-batch(-spells-try\d+)?\.json$/.test(name))
  .reduce((sum, name) => sum + (JSON.parse(readFileSync(path.join(RUNS_DIR, name), "utf8")).spentUsd ?? 0), 0).toFixed(4) : 0;
const MODEL = "fal-ai/flux-2/klein/9b", CAP = 20;
const GUARD_USD = +(0.8 - FIRST_RUN_USD).toFixed(4);
const LICENCE = {
  [MODEL]: { page: "https://fal.ai/models/fal-ai/flux-2/klein/9b", line: "«Commercial use» (page badge); «Your request will cost $0.006 per megapixel.»" },
  [`${MODEL}/edit`]: { page: "https://fal.ai/models/fal-ai/flux-2/klein/9b/edit", line: "«Commercial use» (page badge); «Requests cost $0.011 per megapixel of input and output.»" },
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

const { setup } = await import(pathToFileURL(path.join(ROOT, "tests", "universal-bootstrap-fixture.mjs")).href);
const { openingBatchWith } = await import(pathToFileURL(path.join(SRC, "lib/server/media/pictures-service.ts")).href);
const { runPictureJob: runJob } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/picture-job.ts")).href);
const { batchKey, openingBatchPlan, openingBatchProgress, parsePictureBoard, pictureCostUsdMicros } = await import(pathToFileURL(path.join(SRC, "lib/visual-frame/pictures.ts")).href);

// ---- the synthetic campaign: World → hero → opening (the fixture), then a companion, four more things, three spells ----
const f = await setup(undefined, "en", Infinity);
await f.create();
await f.startOpening();
const cid = f.cid;
let snapshot = await f.snapshot();
const hero = snapshot.entities.find((row) => row.campaign_id === cid && row.kind === "player");
const storage = snapshot.storages?.find((row) => row.entity_id === hero.id) ?? snapshot.storages?.[0] ?? null;
const companion = (await f.mutation("entity.save", cid, { kind: "companion", name: "Tamsin Vale", details: "A wiry canal pilot in her thirties, sharp-eyed, with a boat hook and an oilskin coat; the hero's companion.",
  hp: 11, max_hp: 11, stats: { skill: 2, attack: 2, save: 1, defense: 12 }, resources: {}, conditions: [], equipment_slots: [] })).id;
for (const [name, category, description] of [["Storm lantern", "gear", "A brass storm lantern with a cracked glass chimney."], ["Coil of rope", "gear", "Fifty feet of tarred hemp rope."],
  ["Short sword", "weapon", "A plain short sword in a worn leather scabbard."], ["Courier's satchel", "gear", "A waxed canvas satchel with the guild's brass buckle."]])
  await f.mutation("item.save", cid, { name, category, quantity: 1, description, mechanics: "", owner_entity_id: hero.id, storage_id: storage?.id ?? null, equipped_entity_id: null, equipped_slot: null });
const spells = [["Light", 0, "Evocation", "A touched object sheds bright light."], ["Mage Hand", 0, "Conjuration", "A spectral floating hand."], ["Shield", 1, "Abjuration", "An invisible barrier of force."]]
  .map(([name, level, school, text]) => ({ id: randomUUID(), name, level, school, text }));
await f.one("update public.rpg_entities set character_sheet=$1::jsonb where id=$2", [JSON.stringify({ schemaVersion: 2, mode: "structured_rpg", spells }), hero.id]);
snapshot = await f.snapshot();

// ---- the pictures context over PGlite: the rpg_pictures SQL, the pixels in memory and in the report's folder ----
mkdirSync(OUT, { recursive: true });
const objects = new Map();
const events = [];
const at = () => new Date().toISOString();
const ctx = {
  campaignId: cid, ownerId: f.owner, client: null,
  rpc: async (action, payload = {}) => (await f.one("select public.rpg_pictures($1,$2,$3,$4::jsonb) result", [f.owner, cid, action, JSON.stringify(payload)])).result,
  storage: {
    put: async (key, bytes, contentType) => { objects.set(key, { bytes, contentType }); },
    get: async (key) => objects.get(key) ?? null,
  },
  sha256: (bytes) => createHash("sha256").update(bytes).digest("hex"),
  log: (event, data) => events.push({ at: at(), event, ...data }),
};
const board = async () => parsePictureBoard(await ctx.rpc("read"));
const before = await board();
await ctx.rpc("settings.save", { expectedRevision: before.settings.revision, frames: "off", quality: "fast", dailyCap: CAP, director: false,
  autopilot: { enabled: true, items: true, portraits: true, figures: true, places: true, holdings: true, autoAccept: true, provider: "fal", openingBatch: true },
  models: { fast: MODEL, quality: MODEL } });
const plan = openingBatchPlan(snapshot, await board());
console.log(`the starting set: ${plan.plan.length} pictures (${plan.plan.map((row) => `${row.reason}:${row.name}`).join(", ")}); looks to draft first: ${plan.profiles.length}; left out by the cap: ${plan.leftOut}`);
const estimate = plan.plan.filter((row) => !SPELLS_ONLY || row.composition === "spell").reduce((sum, row) => sum + pictureCostUsdMicros("quality", row.composition, MODEL, row.composition === "figure" ? 1 : 0), 0) / 1e6;
console.log(`the app's price estimate (counted high): $${estimate.toFixed(3)} · guard $${GUARD_USD}`);
if (DRY) { await f.db.close(); process.exit(0); }
if (plan.plan.length > CAP || estimate > GUARD_USD) { console.error("over the cap or the guard: stop"); process.exit(2); }

// the $0 stand-in for the drafter: the look from the synthetic records, saved as the person's visual profile
const LOOKS = {
  [hero.id]: `${hero.name}: a lean courier in his late twenties, short dark hair, a weathered face, a grey travelling coat with brass buttons over a green waistcoat, a leather satchel strap across the chest, scuffed boots, calm watchful eyes.`,
  [companion]: "Tamsin Vale: a wiry canal pilot in her thirties, sun-browned skin, a copper braid, sharp grey eyes, an oilskin coat over a striped jersey, a boat hook slung on her back, rolled trousers and tall rubber boots.",
};
const drafted = [];
const draft = async (subject) => {
  drafted.push({ at: at(), subject: subject.id });
  await ctx.rpc("profile.save", { id: randomUUID(), subjectKind: "entity", subjectId: subject.id, look: LOOKS[subject.id] ?? "a person of the synthetic campaign, plainly dressed for travel, with a calm face and practical clothes for the road", changes: [], source: "model" });
};
let spent = 0;
const runs = [];
const run = async (pictureId) => {
  const row = (await board()).pictures.find((picture) => picture.id === pictureId);
  if (SPELLS_ONLY && row.composition !== "spell") { runs.push({ pictureId, composition: row.composition, skipped: "spells-only" }); return; }
  const price = pictureCostUsdMicros("quality", row.composition, MODEL, 1) / 1e6;
  if (spent + price > GUARD_USD) { runs.push({ pictureId, skipped: "guard" }); console.log(`skip ${pictureId}: the guard`); return; }
  const started = Date.now();
  const done = await runJob(ctx, pictureId, { apiKey: process.env.FAL_KEY, openAIApiKey: "" });
  const cost = (done?.costUsdMicros ?? 0) / 1e6;
  spent += cost || price;
  runs.push({ pictureId, subject: `${row.subjectKind}:${row.subjectId}`, composition: row.composition, status: done?.status, error: done?.error ?? null, costUsd: cost, seconds: (Date.now() - started) / 1000, references: done?.referenceIds?.length ?? null });
  console.log(`${String(runs.length).padStart(2)} ${row.composition.padEnd(8)} ${done?.status} ${(cost || price).toFixed(4)} $ ${((Date.now() - started) / 1000).toFixed(1)} s · spent $${spent.toFixed(3)}`);
};
let work = null;
const started = Date.now();
const answer = await openingBatchWith({ ctx, read: () => f.snapshot(), draft, run }, (job) => { work = job(); });
console.log(`answer: ${answer.status} · ${answer.total} in the batch`);
await work;
const after = await board();
const progress = openingBatchProgress(after, answer.keys);
// the files, named by their order, with the NOTICE beside them
const names = new Map([...snapshot.entities.map((row) => [row.id, row.name]), ...snapshot.items.map((row) => [row.id, row.name]), ...snapshot.locations.map((row) => [row.id, row.name]), ...spells.map((row) => [row.id, row.name])]);
const files = [];
const ordered = after.pictures.filter((row) => row.kind === "anchor").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
for (const [index, picture] of ordered.entries()) {
  const privateRow = await ctx.rpc("picture.private", { id: picture.id });
  const object = privateRow?.storagePath ? objects.get(privateRow.storagePath) : null;
  if (!object) continue;
  const file = `${String(index + 1).padStart(2, "0")}-${picture.composition}-${(names.get(picture.subjectId) ?? picture.subjectId).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${object.contentType === "image/png" ? "png" : object.contentType === "image/webp" ? "webp" : "jpg"}`;
  writeFileSync(path.join(OUT, file), object.bytes);
  files.push({ file, composition: picture.composition, subject: names.get(picture.subjectId) ?? picture.subjectId, model: picture.model, costUsd: picture.costUsdMicros / 1e6, createdAt: picture.createdAt, readyAt: picture.readyAt });
}
const firstPicture = ordered[0]?.createdAt ?? null;
const result = {
  at: at(), model: MODEL, licence: LICENCE, guardUsd: GUARD_USD, dailyCap: CAP, minutes: +((Date.now() - started) / 60000).toFixed(2),
  batch: { status: answer.status, total: answer.total, keys: answer.keys, leftOut: answer.leftOut ?? 0, order: plan.plan.map((row) => ({ key: batchKey(row), reason: row.reason, name: row.name })) },
  profilesFirst: { drafted, firstPictureQueuedAt: firstPicture, ok: drafted.every((row) => !firstPicture || row.at <= firstPicture) },
  oneAfterAnother: ordered.every((row, i) => i === 0 || !ordered[i - 1].readyAt || row.createdAt >= ordered[i - 1].readyAt || ordered[i - 1].status === "failed"),
  progress, spentUsd: +spent.toFixed(4), boardTodayUsd: after.today.costUsdMicros / 1e6, pictures: after.today.count, runs, files,
  events: events.filter((row) => /opening|profile|picture_/.test(row.event)).slice(0, 60),
};
writeFileSync(RESULT, JSON.stringify({ ...(SPELLS_ONLY ? { spellsOnly: true, firstRunUsd: FIRST_RUN_USD } : {}), ...result }, null, 2) + "\n");
writeFileSync(path.join(OUT, "NOTICE.md"), [
  "# Pictures of the VIEWS_1 opening-batch check",
  "",
  `Drawn ${result.at.slice(0, 10)} by fal.ai's ${MODEL} (text-to-image) and ${MODEL}/edit (with a reference), through the app's own picture job`,
  "(src/lib/visual-frame/picture-job.ts), for a synthetic campaign made by the test fixture (tests/universal-bootstrap-fixture.mjs) —",
  "no real campaign, person or place.",
  "",
  "Licence, as fal's model pages showed it on 2026-12-08, before the first call:",
  ...Object.entries(LICENCE).map(([endpoint, row]) => `- ${endpoint}: ${row.line} (${row.page})`),
  "",
  `Cost: $${result.spentUsd} for ${files.length} pictures (docs/runs/views-1/${path.basename(RESULT)} has each one).`,
  "",
].join("\n"));
console.log(JSON.stringify({ total: answer.total, done: progress.done, files: files.length, spentUsd: result.spentUsd, profilesFirst: result.profilesFirst.ok, oneAfterAnother: result.oneAfterAnother, minutes: result.minutes }));
await f.db.close();
