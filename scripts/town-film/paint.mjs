#!/usr/bin/env node
// TOWN_FILM_1 Part 2: the films' pictures on Nano Banana Pro through the app's door (paid.mjs → generateFalImage), the
// project's style reference (public/preview/live2d/greywater/style.jpg) and ENGINE_TOWN_0's look words. A picture that
// exists is never painted again (docs/runs/town-film-1/paint.json). The model's own files stay out of git
// (artifacts/town-film-1/raw, ignored); what the films show is written under public/preview/town/film, a NOTICE.md beside.
//   keyed:  node scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY -- node scripts/town-film/paint.mjs <command> …
//   towns [sol-week sol-hall sol-screen]   the towns: a base at 1K over the sketch, then the detail pass at 2K (item 4)
//   ($0, no key) verdict <world> ok|miss "<what the eye saw>"   the paint check's verdict on the latest painting
//   ($0, no key) use <world> base "<why>"                       an accepted base as the town's painting
//   ($0, no key) eye <id> stand|walk <attempt> reject|clear "<what the eye saw>"   the eye check on one attempt
//   ($0, no key) recut-all                                        every attempt cut again with the current cut
//   ($0, no key) place-settle <key>                               a place state's composite and pictures again from its saved candidate
//   title                                    the title cards' background (item 4)
//   citizens [id…] [--pose stand|walk]       the ten painted cut-outs, two poses each, cut by our key (item 5b)
//   inserts [key…]                           the illustrations of the imagined (item 5)
//   places [key…]                            the protected place states (item 5c)
//   ($0, no key) manifest                    public/preview/town/film/manifest.json from what exists
//   ($0, no key) prompt <kind> <key>         a prompt only
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { annotate, falBalance, ledgerTotal, paintCall, Stop } from "./paid.mjs";
import { decodePng, encodePng } from "../../src/lib/live2d/dungeon/server/png.ts";
import { AGREEMENT_FLOOR, boxMask, compositeProtected, SEAM_SHARE_LIMIT, seamReport } from "../../src/lib/pictures/composite.ts";
import { citizenPrompt, cutFigure, INSERT_RULES, INSERTS, PLACES, placeBox, TITLE_PROMPT, townPrompt } from "./pictures.mjs";
import { MAP_DETAIL_PROMPT } from "../../src/lib/live2d/engine/lifecycle.ts";

const MODEL = "fal-ai/nano-banana-pro";
const STYLE = "public/preview/live2d/greywater/style.jpg";
// ENGINE_TOWN_0's words (scripts/engine-town/paint.mjs, ENGINE_2D_2's style words), the same for every town of the films
const RAW = "artifacts/town-film-1/raw", PUB = "public/preview/town/film", RUN = "docs/runs/town-film-1";
const RESULTS = join(RUN, "paint.json");
const CITIZENS = JSON.parse(readFileSync("scripts/town-film/citizens.json", "utf8")).citizens;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex").slice(0, 16);
const results = () => (existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : { towns: {}, title: null, citizens: {}, inserts: {}, places: {} });
const save = (value) => { mkdirSync(RUN, { recursive: true }); writeFileSync(RESULTS, `${JSON.stringify(value, null, 1)}\n`); };
function python(code, ...argv) {
  const run = spawnSync("python3", ["-I", "-c", code, ...argv], { encoding: "utf8", maxBuffer: 64 << 20 });
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stdout.trim();
}
const ref = (path) => ({ bytes: new Uint8Array(readFileSync(path)), contentType: path.endsWith(".png") ? "image/png" : "image/jpeg" });
const ext = (contentType) => (contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg");
/** JPEG → PNG (PIL), for the codec the cut and the composite use. */
const toPng = (from, to) => python("import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').save(sys.argv[2])", from, to);

// ———— the towns ————
// Two steps, as the app paints a town (MERGE_PLAY_2 owner decision 6): a base at 1K over the sketch (ENGINE_TOWN_0's own
// recipe and prompt), then the detail pass at 2K (the app's MAP_DETAIL_PROMPT over the base alone: «add detail inside the
// lines; move nothing»). sol-week's base is ENGINE_TOWN_0's accepted painting. Each step is checked by eye (`verdict`):
// a miss is repainted once; a second miss is shown in map mode. The first sol-week call (2K straight over the sketch, the
// stage's first reading) missed and counts as sol-week's one repaint's cause.
const sketchOf = (world) => (world === "sol-week" ? "docs/runs/engine-town-0/sketch/sol-week-sketch.png" : join(RUN, "sketch", `${world}-sketch.png`));
const ENGINE_BASE = { "sol-week": "public/preview/town/sol-week-painting.jpg" };
const town = (all, world) => (all.towns[world] ??= { world, steps: [] });
const accepted = (row, step) => row.steps.filter((s) => s.step === step && s.ok === true).at(-1) ?? null;
const misses = (row) => row.steps.filter((s) => s.ok === false).length;

async function paintTown(world, all) {
  const row = town(all, world);
  if (row.steps.some((s) => s.ok === null)) { console.log(world, "a painting waits for its eye check (verdict)"); return; }
  if (row.ok) { console.log("done", world); return; }
  if (misses(row) >= 2) { console.log(world, "two misses: shown in map mode"); return; }
  const base = ENGINE_BASE[world] ? { file: ENGINE_BASE[world] } : accepted(row, "base");
  const step = base ? "detail" : "base";
  const n = row.steps.filter((s) => s.step === step).length;
  const prompt = step === "base" ? townPrompt(world) : MAP_DETAIL_PROMPT;
  const references = step === "base" ? [ref(sketchOf(world)), ref(STYLE)] : [ref(base.file)];
  const made = await paintCall({ purpose: `Part 2 item 4: ${world}, ${step === "base" ? "the base at 1K over the sketch" : "the detail pass at 2K over the base"}${n ? " (repaint)" : ""}`,
    input: { model: MODEL, prompt, size: "landscape_16_9", format: "jpeg", resolution: step === "base" ? "1K" : "2K", references },
    inputSize: step === "base" ? `${sketchOf(world)} 1280×720 + style.jpg; out 1K 16:9` : `${base.file} alone; out 2K 16:9` });
  mkdirSync(PUB, { recursive: true });
  const file = join(PUB, `${world}-painting-${step === "base" ? "1k" : "2k"}${n ? `-${n + 1}` : ""}.${ext(made.contentType)}`);
  writeFileSync(file, made.bytes);
  row.steps.push({ step, file, from: step === "base" ? sketchOf(world) : base.file, width: made.width, height: made.height, sha: sha(made.bytes), ledger: made.ledger.n, usd: made.ledger.usd, prompt, ok: null, check: null });
  save(all);
  console.log("painted", world, step, made.width, made.height, file, "— now the eye check");
}
/** The eye check's verdict on a town's latest painting ($0): ok | miss, with what was seen. A detail pass that passes is the
 * town's painting. */
function verdict(world, value, note, all) {
  const row = town(all, world), last = row.steps.at(-1);
  if (!last || last.ok !== null) throw new Error(`${world}: nothing waits for a verdict`);
  last.ok = value === "ok"; last.check = note;
  if (last.ok && last.step === "detail") Object.assign(row, { ok: true, file: last.file, width: last.width, height: last.height });
  if (misses(row) >= 2) Object.assign(row, { ok: false, mapMode: true });
  save(all);
  console.log(world, last.step, last.ok ? "ok" : "miss", row.ok ? `→ the film's painting ${row.file}` : row.mapMode ? "→ map mode" : "");
}

/** An accepted step other than the detail pass as the town's painting ($0): sol-screen is drawn only as the mirror panel
 * (960 px wide), where the accepted 1K base is already finer than the screen. */
function useStep(world, step, reason, all) {
  const row = town(all, world), chosen = accepted(row, step);
  if (!chosen) throw new Error(`${world}: no accepted ${step}`);
  Object.assign(row, { ok: true, mapMode: false, file: chosen.file, width: chosen.width, height: chosen.height, chosen: { step, reason } });
  save(all);
  console.log(world, "→ the film's painting", chosen.file);
}

// ———— the title background ————
async function paintTitle(all) {
  if (all.title?.file && existsSync(all.title.file)) { console.log("exists title"); return; }
  const town = all.towns["sol-week"]?.ok ? all.towns["sol-week"].file : "public/preview/town/sol-week-painting.jpg";
  const made = await paintCall({ purpose: "Part 2 item 4: the title cards' background", input: { model: MODEL, prompt: TITLE_PROMPT, size: "landscape_16_9", format: "jpeg", resolution: "2K", references: [ref(town), ref(STYLE)] },
    inputSize: `${town} + style.jpg; out 2K 16:9` });
  const file = join(PUB, `title-background.${ext(made.contentType)}`);
  writeFileSync(file, made.bytes);
  all.title = { file, width: made.width, height: made.height, sha: sha(made.bytes), ledger: made.ledger.n, usd: made.ledger.usd, prompt: TITLE_PROMPT, town };
  save(all);
  console.log("painted title", file);
}

// ———— the citizens ————
// Each pose keeps every attempt (the first painting and at most one repaint). An attempt passes when its cut meets the
// limits (CUT_LIMITS, judged on cutByKey's report) and the eye check has not rejected it; the latest passing attempt is
// the cut-out. A pose with no passing attempt after two is drawn as the ring, and so is its citizen (the manifest lists a
// citizen only with both poses).
const poseOf = (all, c, pose) => {
  const row = (all.citizens[c.id] ??= { id: c.id, name: c.name, poses: {} });
  return (row.poses[pose] ??= { attempts: [] });
};
const passing = (att) => att.cut?.pass === true && !att.eye;
function choose(id, pose, slot) {
  const index = slot.attempts.map(passing).lastIndexOf(true);
  const file = join(PUB, "citizens", `${id}-${pose}.png`);
  if (index < 0) { Object.assign(slot, { chosen: null, ok: slot.attempts.length >= 2 ? false : null, file: null, width: null, height: null }); return slot; }
  const att = slot.attempts[index], cut = cutFigure(new Uint8Array(readFileSync(att.raw)));
  mkdirSync(join(PUB, "citizens"), { recursive: true });
  writeFileSync(file, cut.png);
  return Object.assign(slot, { chosen: index, ok: true, file, width: cut.width, height: cut.height, sha: sha(cut.png) });
}
const cutSummary = (cut) => (cut.report ? { measures: cut.report.measures, pockets: cut.report.pockets, keyHue: Math.round(cut.report.key.hue * 10) / 10, factor: cut.report.factor, out: `${cut.width}×${cut.height}`, pass: cut.ok, fails: cut.fails }
  : { pass: false, fails: [cut.reason] });

async function paintCitizen(c, pose, all) {
  const slot = poseOf(all, c, pose);
  if (slot.ok || slot.attempts.length >= 2) { console.log("done", c.id, pose, slot.ok ? `attempt ${slot.chosen + 1}` : "(ring)"); return; }
  const stand = all.citizens[c.id].poses.stand;
  if (pose === "walk" && !stand?.ok) { console.log(c.id, "no standing cut-out: the ring, no walk painted"); return; }
  const n = slot.attempts.length;
  const references = pose === "stand" ? [ref(STYLE)] : [ref(stand.attempts[stand.chosen].raw), ref(STYLE)];
  const prompt = citizenPrompt(c, pose);
  const made = await paintCall({ purpose: `Part 2 item 5b: ${c.name}, ${pose === "stand" ? "standing" : "walking"}${n ? " (repaint)" : ""}`,
    input: { model: MODEL, prompt, size: "portrait_4_3", format: "png", resolution: "1K", references },
    inputSize: `${pose === "stand" ? "style.jpg" : `${c.id}'s standing attempt ${stand.chosen + 1} + style.jpg`}; out 1K 3:4 PNG on magenta` });
  mkdirSync(RAW, { recursive: true });
  const raw = join(RAW, `${c.id}-${pose}${n ? `-${n + 1}` : ""}.png`);
  writeFileSync(raw, made.bytes);
  const cut = made.contentType === "image/png" ? cutFigure(made.bytes) : { ok: false, reason: `not a PNG (${made.contentType})`, report: null };
  slot.attempts.push({ raw, rawSha: sha(made.bytes), rawSize: `${made.width}×${made.height}`, ledger: made.ledger.n, usd: made.ledger.usd, look: c.look, prompt, cut: cutSummary(cut), eye: null });
  choose(c.id, pose, slot);
  annotate(made.ledger.n, { cut: cutSummary(cut) });
  save(all);
  console.log(c.id, pose, cut.ok ? "cut ok" : `cut fails: ${(cut.fails ?? [cut.reason]).join(", ")}`, JSON.stringify(cut.report?.measures ?? {}), JSON.stringify(cut.report?.pockets ?? {}));
}

/** The eye check's verdict on one attempt ($0): `reject` with what was seen (it is repainted once like a failed one), or
 * `clear` when a later cut has removed what was seen. */
function eye(id, pose, attempt, verdictWord, why, all) {
  const slot = all.citizens[id]?.poses?.[pose], att = slot?.attempts?.[attempt - 1];
  if (!att) throw new Error(`${id} ${pose} attempt ${attempt}: none`);
  att.eye = verdictWord === "reject" ? why : null;
  att.eyeLog = [...(att.eyeLog ?? []), { at: new Date().toISOString(), verdict: verdictWord, why }];
  choose(id, pose, slot);
  save(all);
  console.log(id, pose, `attempt ${attempt}`, verdictWord, "→", slot.ok ? `the cut-out is attempt ${slot.chosen + 1}` : slot.ok === false ? "the ring" : "no cut-out yet");
}
/** Every attempt cut again with the current cut ($0; the cut changed: the pocket step), then the choice made again. */
function recutAll(all) {
  for (const [id, row] of Object.entries(all.citizens)) for (const [pose, slot] of Object.entries(row.poses)) {
    for (const att of slot.attempts) att.cut = cutSummary(cutFigure(new Uint8Array(readFileSync(att.raw))));
    choose(id, pose, slot);
    console.log(id, pose, slot.attempts.map((a, i) => `${i + 1}:${a.cut.pass ? "pass" : a.cut.fails.join("+")}${a.eye ? "/eye" : ""}`).join(" "), "→", slot.ok ? `attempt ${slot.chosen + 1}` : "ring");
  }
  save(all);
}

// ———— the inserts: illustrations of the imagined, painted from their words, never on the map ————
async function paintInsert(key, all) {
  const spec = INSERTS[key];
  if (!spec) throw new Error(`no insert ${key}`);
  if (all.inserts[key]?.file && existsSync(all.inserts[key].file)) { console.log("exists insert", key); return; }
  const prompt = `${spec.prompt}\n${INSERT_RULES(spec.words)}`;
  const made = await paintCall({ purpose: `Part 2 item 5: insert «${key}» (film ${spec.film}), painted from their words`, input: { model: MODEL, prompt, size: "landscape_16_9", format: "jpeg", resolution: "1K", references: [ref(STYLE)] },
    inputSize: "style.jpg; out 1K 16:9" });
  mkdirSync(join(PUB, "inserts"), { recursive: true });
  const file = join(PUB, "inserts", `${key}.${ext(made.contentType)}`);
  writeFileSync(file, made.bytes);
  all.inserts[key] = { key, film: spec.film, file, width: made.width, height: made.height, sha: sha(made.bytes), words: spec.words, ledger: made.ledger.n, usd: made.ledger.usd, prompt };
  save(all);
  console.log("insert", key, file);
}

// ———— the protected place states ————
async function paintPlace(key, all) {
  const spec = PLACES[key];
  const town = all.towns[spec.world];
  if (!town?.ok) throw new Stop(`${spec.world} has no accepted painting: no place state`);
  const have = all.places[key];
  if (have?.ok || (have && have.tries >= 2)) { console.log("done", key, have.ok ? "" : "(plain painting)"); return; }
  const tries = have?.tries ?? 0;
  mkdirSync(RAW, { recursive: true });
  // the source: the painting decoded (PIL); the guide: the painting with a red rectangle drawn just outside the box
  const sourcePng = join(RAW, `${spec.world}-source.png`);
  if (!existsSync(sourcePng)) toPng(town.file, sourcePng);
  const source = decodePng(new Uint8Array(readFileSync(sourcePng)));
  const step = tries && spec.redo ? spec.redo : spec;
  const box = step.box ?? placeBox(spec.world, spec.place, source.width, source.height);
  const guide = join(RAW, `${key.replace(/:/g, "-")}-guide.jpg`);
  python("import sys, json\nfrom PIL import Image, ImageDraw\nb = json.loads(sys.argv[3]); im = Image.open(sys.argv[1]).convert('RGB'); d = ImageDraw.Draw(im)\nd.rectangle((b['x'] - 10, b['y'] - 10, b['x'] + b['w'] + 9, b['y'] + b['h'] + 9), outline=(230, 20, 20), width=6)\nim.save(sys.argv[2], quality=92)",
    sourcePng, guide, JSON.stringify(box));
  const prompt = [
    "This is a finished painted map of a small northern town seen from straight above. A red rectangle marks one place: the town hall.",
    step.change,
    "Change nothing outside the red rectangle: every street, roof, field and colour stays exactly as it is, at the same size and frame. Paint out the red rectangle's line itself, restoring what is under it.",
    "No people, no text, no letters, no labels, no frame, no border.",
  ].join("\n");
  const made = await paintCall({ purpose: `Part 2 item 5c: place state ${key}${tries ? " (redo)" : ""}`, input: { model: MODEL, prompt, size: "landscape_16_9", format: "png", resolution: "2K", references: [ref(guide)] },
    inputSize: `${spec.world} painting with the box outlined (${box.w}×${box.h} px at ${box.x},${box.y}); out 2K 16:9 PNG` });
  const candidatePath = join(RAW, `${key.replace(/:/g, "-")}-candidate${tries ? "-2" : ""}.png`);
  writeFileSync(candidatePath, made.bytes);
  const { previous: _older, ...earlier } = have ?? {};
  const entry = { key, world: spec.world, place: spec.place, box, tries: tries + 1, ledger: made.ledger.n, usd: made.ledger.usd, record: spec.record, prompt, candidatePath, ...(have ? { previous: earlier } : {}) };
  settlePlace(entry, sourcePng, all);
}
/** The composite and the two served pictures, from a saved candidate ($0 when run again: `place-settle <key>`). The
 * painting and the place state are each encoded from their PNG the same way, at 4:4:4 (no chroma subsampling, whose
 * decoder smooths colour across a block's edge): every 8-px block outside the box — the box is on 16-px lines — is the
 * same pixels in both, so it decodes the same; checked here, pixel for pixel. */
function settlePlace(entry, sourcePng, all) {
  const source = decodePng(new Uint8Array(readFileSync(sourcePng))), box = entry.box, key = entry.key;
  let candidate = decodePng(new Uint8Array(readFileSync(entry.candidatePath)));
  if (!candidate) { const p = entry.candidatePath.replace(/\.png$/, "-rgb.png"); toPng(entry.candidatePath, p); candidate = decodePng(new Uint8Array(readFileSync(p))); }
  Object.assign(entry, { candidate: `${candidate.width}×${candidate.height}`, source: `${source.width}×${source.height}`, served: undefined });
  if (candidate.width !== source.width || candidate.height !== source.height) {
    Object.assign(entry, { ok: false, fails: [`size ${candidate.width}×${candidate.height} ≠ the painting's ${source.width}×${source.height}`] });
  } else {
    const mask = boxMask(source.width, source.height, box);
    const { image, report } = compositeProtected(source, candidate, mask);
    const seam = seamReport(source, candidate, mask);
    const fails = [...(report.candidateAgreement !== null && report.candidateAgreement < AGREEMENT_FLOOR ? ["agreement"] : []), ...(seam.seamShare > SEAM_SHARE_LIMIT ? ["seam"] : [])];
    const out = join(RAW, `${key.replace(/:/g, "-")}-composite.png`);
    writeFileSync(out, encodePng(image));
    Object.assign(entry, { ok: fails.length === 0, fails, composite: { editedPixels: report.editedPixels, protectedPixels: report.protectedPixels, candidateAgreement: Math.round(report.candidateAgreement * 1e4) / 1e4,
      seamPairs: seam.seamPairs, edgePairs: seam.edgePairs, seamShare: Math.round(seam.seamShare * 1e4) / 1e4, warnings: report.warnings } });
    if (entry.ok) {
      mkdirSync(join(PUB, "places"), { recursive: true });
      const painting = join(PUB, `${entry.world}-painting-2k-q.jpg`), place = join(PUB, "places", `${key.replace(/:/g, "-")}.jpg`);
      const check = python(`import sys, json
from PIL import Image, ImageChops
b = json.loads(sys.argv[5])
for src, dst in ((sys.argv[1], sys.argv[3]), (sys.argv[2], sys.argv[4])):
    Image.open(src).convert('RGB').save(dst, quality=92, subsampling=0)
a = Image.open(sys.argv[3]).convert('RGB'); c = Image.open(sys.argv[4]).convert('RGB')
diff = ImageChops.difference(a, c).convert('L').point(lambda v: 255 if v else 0)
inside = Image.new('L', a.size, 0); inside.paste(255, (b['x'], b['y'], b['x'] + b['w'], b['y'] + b['h']))
outside = ImageChops.subtract(diff, inside)
print(json.dumps({'outsideChanged': sum(1 for v in outside.getdata() if v), 'insideChanged': sum(1 for v in ImageChops.multiply(diff, inside).getdata() if v), 'encoding': 'JPEG q92 4:4:4 (PIL)'}))`, sourcePng, out, painting, place, JSON.stringify(box));
      Object.assign(entry, { painting, file: place, served: JSON.parse(check) });
      if (entry.served.outsideChanged !== 0) Object.assign(entry, { ok: false, fails: ["the served JPEGs differ outside the box"] });
    }
  }
  annotate(entry.ledger, { composite: { ...(entry.composite ?? {}), pass: entry.ok, fails: entry.fails, served: entry.served } });
  all.places[key] = entry;
  save(all);
  console.log(key, entry.ok ? "ok" : `fails: ${entry.fails.join(", ")}`, JSON.stringify(entry.composite ?? {}), JSON.stringify(entry.served ?? {}));
}

// ———— the manifest ————
const served = (path) => `/${path.replace(/^public\//, "")}`;
function manifest(all) {
  const out = { format: "town-film-1/manifest/1", paintings: {}, citizens: {}, places: {}, inserts: {} };
  for (const [world, row] of Object.entries(all.towns)) {
    if (row.ok) {
      const q = Object.values(all.places).find((p) => p.world === world && p.ok)?.painting;
      out.paintings[world] = { src: served(q ?? row.file), width: row.width, height: row.height };
    } else if (row.mapMode) out.paintings[world] = { src: served(row.steps.at(-1).file), width: row.steps.at(-1).width, height: row.steps.at(-1).height, mapMode: true };
  }
  for (const [id, row] of Object.entries(all.citizens)) {
    const { stand, walk } = row.poses;
    if (stand?.ok && walk?.ok) out.citizens[id] = { stand: served(stand.file), walk: served(walk.file), width: stand.width, height: stand.height, walkWidth: walk.width, walkHeight: walk.height };
  }
  for (const [key, row] of Object.entries(all.places)) if (row.ok) out.places[key] = { src: served(row.file), width: row.width ?? all.towns[row.world].width, height: row.height ?? all.towns[row.world].height };
  for (const [key, row] of Object.entries(all.inserts)) out.inserts[key] = { src: served(row.file), width: row.width, height: row.height };
  if (all.title?.file) out.titleBackground = served(all.title.file);
  writeFileSync(join(PUB, "manifest.json"), `${JSON.stringify(out, null, 1)}\n`);
  console.log(JSON.stringify(out, null, 1));
}

// ———— the commands ————
const args = process.argv.slice(2);
const [command, ...rest] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const opt = (key) => (args.includes(key) ? args[args.indexOf(key) + 1] : null);
const all = results();
if (command === "manifest") manifest(all);
else if (command === "verdict") verdict(rest[0], rest[1], rest.slice(2).join(" "), all);
else if (command === "use") useStep(rest[0], rest[1], rest.slice(2).join(" "), all);
else if (command === "eye") eye(rest[0], rest[1], Number(rest[2]), rest[3], rest.slice(4).join(" "), all);
else if (command === "recut-all") recutAll(all);
else if (command === "place-settle") { const e = all.places[rest[0]]; settlePlace(e, join(RAW, `${e.world}-source.png`), all); }
else if (command === "prompt") {
  const [kind, key] = rest;
  console.log(kind === "town" ? townPrompt(key) : kind === "citizen" ? citizenPrompt(CITIZENS.find((c) => c.id === key), opt("--pose") ?? "stand") : kind === "insert" ? `${INSERTS[key].prompt}\n${INSERT_RULES(INSERTS[key].words)}` : TITLE_PROMPT);
} else {
  const before = await falBalance();
  const startTotal = ledgerTotal();
  try {
    if (command === "towns") for (const world of rest.length ? rest : ["sol-week", "sol-hall", "sol-screen"]) await paintTown(world, all);
    else if (command === "title") await paintTitle(all);
    else if (command === "citizens") {
      const poses = opt("--pose") ? [opt("--pose")] : ["stand", "walk"];
      for (const pose of poses) for (const c of CITIZENS.filter((row) => !rest.length || rest.includes(row.id))) await paintCitizen(c, pose, all);
    } else if (command === "inserts") for (const key of rest.length ? rest : Object.keys(INSERTS)) await paintInsert(key, all);
    else if (command === "places") for (const key of rest.length ? rest : Object.keys(PLACES)) await paintPlace(key, all);
    else { console.error("usage: paint.mjs towns|title|citizens|inserts|places|manifest|prompt|recut …"); process.exit(2); }
  } catch (error) {
    console.error(error instanceof Stop ? `STOP: ${error.message}` : error);
    process.exitCode = 1;
  } finally {
    const after = await falBalance();
    const balances = existsSync(join(RUN, "fal-balance.json")) ? JSON.parse(readFileSync(join(RUN, "fal-balance.json"), "utf8")) : [];
    balances.push({ at: new Date().toISOString(), command: [command, ...rest].join(" "), before, after, ledgerBefore: startTotal, ledgerAfter: ledgerTotal() });
    writeFileSync(join(RUN, "fal-balance.json"), `${JSON.stringify(balances, null, 1)}\n`);
    console.log(`ledger $${ledgerTotal().toFixed(4)} (this run $${(ledgerTotal() - startTotal).toFixed(4)}); fal balance ${before} → ${after}`);
  }
}
