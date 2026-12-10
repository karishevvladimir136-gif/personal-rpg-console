// MASK_COMPOSITE_1 Part 3: the proof on the probe's cases, through the app's own code. Commands:
//   edit <nano3|seedream55|gpt26> <raw>   the probe's edit (3C's inn, the three barrels) through editPictureByMask (paid)
//   cut-nano <subject> <raw>              a Nano Banana 3 token through runPictureJob: transparent PNG → token edge (paid)
//   cut-seedream <subject> <raw>          Seedream 5.5 on flat magenta through generateFalImage → the measured key (paid)
//   local-cuts <raw> <png…>               the probe's own cut-outs through the token edge ($0)
// <raw> is a scratch folder outside the repository (the fixtures, the models' raw answers); what the report needs is
// written under docs/runs/mask-composite-1/. The pictures RPC and the bucket are kept in memory: no database is touched.
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { decodePng, encodePng } from "../../../src/lib/live2d/dungeon/server/png.ts";
import { alphaCounts, binarizeAlpha, binarizeMask, cutByKey, fitInteger } from "../../../src/lib/pictures/composite.ts";
import { TOKEN_EDGE, tokenEdge } from "../../../src/lib/pictures/token-edge.ts";
import { MASK_EDIT_MODELS, editPictureByMask } from "../../../src/lib/visual-frame/picture-edit.ts";
import { runPictureJob } from "../../../src/lib/visual-frame/picture-job.ts";
import { TOKEN_CUTTER_MODEL, falImagePriceUsdMicros, generateFalImage } from "../../../src/lib/visual-frame/fal-image.ts";
import { OUT, Stop, falKey, openAIKey, paid, readJson, writeJson } from "./ledger.mjs";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const write = (file, bytes) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, bytes); };
const RESULTS = `${OUT}/results.json`;
const saveResult = (section, name, value) => {
  const all = readJson(RESULTS, {});
  all[section] = { ...(all[section] ?? {}), [name]: value };
  writeJson(RESULTS, all);
};

/** The pictures RPC and the bucket over rows in memory (the shape the app's RPC answers in). */
function memoryContext(rows, objects) {
  const row = (id) => { const r = rows[id]; if (!r) throw Object.assign(new Error("not_found"), { code: "not_found" }); return r; };
  return {
    campaignId: randomUUID(),
    rpc: async (action, payload) => {
      if (action === "picture.private") return structuredClone(row(payload.id));
      if (action === "picture.create") {
        rows[payload.id] = { hidden: false, caption: null, costUsdMicros: 0, elapsedMs: null, error: null, width: null, height: null, readyAt: null, ...structuredClone(payload),
          status: "queued", version: 1, storagePath: null, contentType: null, createdAt: new Date().toISOString() };
        return structuredClone(rows[payload.id]);
      }
      if (action === "picture.brief") {
        const r = row(payload.id);
        if (!["queued", "generating"].includes(r.status)) throw Object.assign(new Error("conflict"), { code: "conflict" });
        Object.assign(r, { prompt: payload.prompt, shot: structuredClone(payload.shot), referenceIds: payload.referenceIds ?? r.referenceIds });
        return structuredClone(r);
      }
      if (action === "picture.update") {
        const r = row(payload.id);
        Object.assign(r, { status: payload.status, costUsdMicros: payload.costUsdMicros ?? r.costUsdMicros, error: payload.error ?? null, model: payload.model ?? r.model, elapsedMs: payload.elapsedMs ?? r.elapsedMs,
          ...(payload.output ? { storagePath: payload.output.storagePath, contentType: payload.output.contentType, width: payload.output.width, height: payload.output.height, readyAt: new Date().toISOString() } : {}) });
        return structuredClone(r);
      }
      if (action === "style.private") throw Object.assign(new Error("not_found"), { code: "not_found" });
      throw new Error("unexpected " + action);
    },
    storage: { put: async (key, bytes, contentType) => { objects[key] = { bytes, contentType }; }, get: async (key) => objects[key] ?? null },
    sha256: sha,
    log: () => {},
  };
}
const baseRow = (over) => ({ id: randomUUID(), kind: "anchor", subjectKind: "location", subjectId: randomUUID(), composition: "region", timeline: { timelineId: randomUUID(), epoch: 1 }, version: 1,
  status: "ready", hidden: false, tier: "quality", trigger: "manual", styleVersionId: null, costUsdMicros: 0, elapsedMs: 1, error: null, caption: null, referenceIds: [], shot: null,
  createdAt: new Date().toISOString(), readyAt: new Date().toISOString(), ...over });

// ---- the edit ------------------------------------------------------------------------------------------------------
/** The probe's case (IMAGE_MODELS_PROBE_1 Part D): 3C's inn (Way B), the three barrels by the quay door. */
export const EDIT = {
  painting: "docs/runs/engine-2d-3c/paint/inn-b-gpt.jpg",
  box: [0.135, 0.47, 0.335, 0.73],
  words: "The three barrels by the quay door are gone; scraped flagstones where they stood.",
};
const EDIT_KEYS = { nano3: "google/nano-banana-3/edit", seedream55: "bytedance/seedream/v5.5/edit", gpt26: "gpt-image-2.6-sunburst" };
const EDIT_ESTIMATES = { nano3: 0.15, seedream55: 0.06, gpt26: 0.35 };

async function edit(model, raw) {
  if (!MASK_EDIT_MODELS[model]) throw new Error("no such model " + model);
  const sourcePng = readFileSync(`${raw}/fixtures/source.png`), maskPng = readFileSync(`${raw}/fixtures/mask.png`);
  const source = decodePng(sourcePng), mask = decodePng(maskPng);
  const old = baseRow({ model: "gpt-image-2.5-sunburst", width: source.width, height: source.height, storagePath: "campaign/old/inn.png", contentType: "image/png", prompt: "3C's inn, Way B" });
  const rows = { [old.id]: old }, objects = { [old.storagePath]: { bytes: sourcePng, contentType: "image/png" } };
  const ctx = memoryContext(rows, objects);
  const oldBefore = JSON.stringify(rows[old.id]);
  let candidate = null;
  const { row, result } = await paid({ part: "edit", key: EDIT_KEYS[model], estimate: EDIT_ESTIMATES[model], purpose: `the probe's edit through editPictureByMask (${model})`,
    input: `source ${source.width}×${source.height} PNG, mask box ${EDIT.box.join(",")}, words: ${EDIT.words}` }, async (fetcher) => {
    const made = await editPictureByMask(ctx, old.id, maskPng, EDIT.words, { model, apiKey: model === "gpt26" ? undefined : falKey(), openAIApiKey: model === "gpt26" ? openAIKey() : undefined,
      fetcher, observe: (image) => { candidate = image; }, timeoutMs: 300_000 });
    return { outcome: made.status === "ready" ? "ok" : "failed", priceUsdMicros: made.priceUsdMicros ?? 0, error: made.error, made };
  });
  const made = result.made;
  const fresh = made ? rows[made.pictureId] : null;
  const out = { model, ledger: row.n, usd: row.usd, seconds: row.seconds, status: made?.status ?? "failed", error: made?.error ?? result.error ?? null,
    oldRowUntouched: JSON.stringify(rows[old.id]) === oldBefore && objects[old.storagePath].bytes === sourcePng,
    newRow: fresh ? { status: fresh.status, trigger: fresh.trigger, referenceIds: fresh.referenceIds.map((id) => (id === old.id ? "old" : id)), model: fresh.model, costUsdMicros: fresh.costUsdMicros,
      revisionOf: fresh.shot?.edit?.revisionOf === old.id ? "old" : null, seam: fresh.shot?.edit?.seam ?? null, reportOnRow: !!fresh.shot?.edit?.report, error: fresh.error } : null,
    sha256: { source: sha(sourcePng) } };
  if (candidate) {
    const candidatePng = encodePng(candidate);
    write(`${raw}/edit-${model}-candidate.png`, candidatePng);
    out.sha256.candidate = sha(candidatePng);
    out.candidate = { width: candidate.width, height: candidate.height };
  }
  if (made?.status === "ready") {
    const stored = objects[fresh.storagePath].bytes, composite = decodePng(stored);
    write(`${raw}/edit-${model}-composite.png`, stored);
    out.sha256.composite = sha(stored);
    // the recount, outside the app's code: every byte outside the mask equals the source's
    const bits = binarizeMask(mask);
    let outsideBytesDiffer = 0, insideFromCandidate = 0;
    for (let p = 0; p < bits.length; p++) for (let c = 0; c < 4; c++) {
      if (!bits[p] && composite.data[p * 4 + c] !== source.data[p * 4 + c]) outsideBytesDiffer++;
    }
    if (candidate && candidate.width === source.width) for (let p = 0; p < bits.length; p++) if (bits[p] && composite.data.subarray(p * 4, p * 4 + 4).every((v, c) => v === candidate.data[p * 4 + c])) insideFromCandidate++;
    out.recount = { outsideBytesDiffer, insideFromCandidate: candidate && candidate.width === source.width ? insideFromCandidate : null, maskPixels: bits.reduce((n, b) => n + (b ? 1 : 0), 0) };
    out.report = made.report;
  }
  saveResult("edit", model, out);
  console.log(JSON.stringify({ model, status: out.status, usd: out.usd, seconds: out.seconds, error: out.error, agreement: out.report?.candidateAgreement ?? null,
    outsideBefore: out.report?.outsideChangedBefore ?? null, outsideAfter: out.report?.outsideChangedAfter ?? null, recount: out.recount ?? null, seam: out.report?.seamLikely ?? null, fitted: out.report?.fitted ?? null }));
}

// ---- the cut-outs --------------------------------------------------------------------------------------------------
const STYLE = "public/preview/live2d/greywater/style.jpg";
const STYLE_WORDS = "hand-painted fantasy map and scene art, muted northern palette, visible brushwork, no text";
/** The probe's five synthetic record lines, and one more for the keyed ground: a magenta patch inside the figure. */
export const SUBJECTS = {
  constable: { figure: true, line: "Constable of the Greywater watch: a broad-shouldered man in a long dark-blue oilskin coat with brass buttons, a shuttered lantern at his belt and an iron-shod cudgel." },
  "dock-hand": { figure: true, line: "Dock hand: a wiry woman in a patched canvas smock with rolled sleeves, a cargo hook in one hand and a coil of rope over her shoulder." },
  wolf: { figure: true, line: "Wolf: a lean grey moor wolf, ears back, mid-stride, its winter coat ragged." },
  "crate-stack": { figure: false, line: "A stack of three wooden crates bound with iron straps, the top one set crosswise." },
  boat: { figure: false, line: "A small clinker-built wooden rowing boat with two oars laid inside, pulled up on its keel." },
  "dock-hand-scarf": { figure: true, line: "Dock hand: a wiry woman in a patched canvas smock with rolled sleeves and a bright magenta scarf knotted at her throat, a cargo hook in one hand and a coil of rope over her shoulder." },
};
const view = (subject) => `${SUBJECTS[subject].figure ? "The whole figure" : "The whole object"}, seen from a high three-quarter view from above, as it would stand on a top-down battle map; centred, filling most of the frame, nothing else.`;
/** The probe's cut-out prompt (transparent ground) and its keyed twin (flat magenta ground). */
const cutPrompt = (subject) => [`A single game piece cut out on a transparent background: ${SUBJECTS[subject].line}`, view(subject),
  `In the style of the reference image (${STYLE_WORDS}).`, "Transparent background: no ground, no floor, no cast shadow, no frame, no border, no text."].join("\n");
const keyPrompt = (subject) => [`A single game piece on a flat, pure magenta (#FF00FF) background: ${SUBJECTS[subject].line}`, view(subject),
  `In the style of the reference image (${STYLE_WORDS}).`, "The background is one flat magenta colour edge to edge: no ground, no floor, no cast shadow, no gradient, no frame, no border, no text."].join("\n");

/** The token at 40 and 64 px: the new path (binarised, a whole factor, each block's mean — token-edge.ts) and, for the
 * sheet, the same by the block's centre pixel (`-nearest`); the old path (the model's PNG as it came, which the browser
 * smooths to the cell) is drawn and counted in sheets.py. */
function tokens(image, name, keyed = null) {
  const hard = binarizeAlpha(keyed ? keyed.image : image, TOKEN_EDGE.threshold);
  const out = {};
  for (const px of [40, TOKEN_EDGE.px]) for (const sample of ["box", "nearest"]) {
    const fit = fitInteger(hard, px, px, { sample });
    const png = encodePng(fit.image);
    write(`${OUT}/tokens/${name}-${px}${sample === "box" ? "" : "-nearest"}.png`, png);
    if (sample === "box") out[px] = { direction: fit.direction, factor: fit.factor, after: alphaCounts(fit.image), sha256: sha(png) };
    else out[px].nearestAfter = alphaCounts(fit.image);
  }
  return out;
}

async function cutNano(subject, raw) {
  if (!SUBJECTS[subject]) throw new Error("no subject " + subject);
  const styleBytes = readFileSync(STYLE);
  const style = baseRow({ composition: "location", model: "gpt-image-2.5-sunburst", width: 768, height: 501, storagePath: "campaign/style.jpg", contentType: "image/jpeg", prompt: "the Greywater style picture" });
  const token = baseRow({ subjectKind: "entity", composition: "token", status: "queued", storagePath: null, contentType: null, width: null, height: null, model: TOKEN_CUTTER_MODEL, tier: "fast",
    trigger: "autopilot", prompt: cutPrompt(subject), referenceIds: [style.id], readyAt: null });
  const rows = { [style.id]: style, [token.id]: token }, objects = { [style.storagePath]: { bytes: styleBytes, contentType: "image/jpeg" } };
  const ctx = memoryContext(rows, objects);
  let media = null;
  const { row, result } = await paid({ part: "cut", key: "google/nano-banana-3/edit", estimate: 0.1, purpose: `Nano Banana 3 token through runPictureJob (${subject})`,
    input: "the style picture + the probe's cut-out prompt, transparent PNG, 1K square" }, async (fetcher) => {
    const done = await runPictureJob(ctx, token.id, { apiKey: falKey(), fetcher: async (url, init) => { const r = await fetcher(url, init); if (/fal\.media/.test(String(url))) media = new Uint8Array(await r.clone().arrayBuffer()); return r; } });
    return { outcome: done.status === "ready" ? "ok" : "failed", priceUsdMicros: rows[token.id].costUsdMicros ?? 0, error: rows[token.id].error ?? undefined };
  });
  const name = `nano3-${subject}`;
  const out = { subject, model: TOKEN_CUTTER_MODEL, ledger: row.n, usd: row.usd, seconds: row.seconds, status: rows[token.id].status, error: rows[token.id].error ?? null };
  if (media) {
    write(`${raw}/cut-${name}.png`, media);
    const image = decodePng(media);
    out.raw = { sha256: sha(media), width: image?.width, height: image?.height, alpha: image ? alphaCounts(image) : null };
    if (image) out.tokens = tokens(image, name);
  }
  if (rows[token.id].status === "ready") {
    const stored = objects[rows[token.id].storagePath].bytes, kept = decodePng(stored);
    out.stored = { width: kept.width, height: kept.height, alpha: alphaCounts(kept), sha256: sha(stored), sameAsEdge64: out.tokens ? sha(stored) === out.tokens[64].sha256 : null };
  }
  void result;
  saveResult("cutNano", subject, out);
  console.log(JSON.stringify({ name, status: out.status, usd: out.usd, seconds: out.seconds, raw: out.raw?.alpha, stored: out.stored?.alpha, error: out.error }));
}

async function cutSeedream(subject, raw) {
  if (!SUBJECTS[subject]) throw new Error("no subject " + subject);
  const style = { bytes: readFileSync(STYLE), contentType: "image/jpeg" };
  const model = "bytedance/seedream/v5.5/text-to-image";
  let made = null;
  const { row } = await paid({ part: "cut", key: "bytedance/seedream/v5.5/edit", estimate: 0.05, purpose: `Seedream 5.5 on flat magenta (${subject})`,
    input: "the style picture + the keyed prompt, PNG, 1K square (no transparent background asked)" }, async (fetcher) => {
    made = await generateFalImage(falKey(), { model, prompt: keyPrompt(subject), size: "square_hd", format: "png", references: [style] }, { fetcher });
    return { outcome: "ok", priceUsdMicros: made.priceUsdMicros ?? falImagePriceUsdMicros(model, made.width, made.height, 1) };
  });
  const name = `seedream55-${subject}`;
  const out = { subject, model, ledger: row.n, usd: row.usd, seconds: row.seconds, status: made ? "ready" : "failed", error: row.error ?? null };
  if (made) {
    write(`${raw}/cut-${name}.png`, made.bytes);
    const image = decodePng(made.bytes);
    out.raw = { sha256: sha(made.bytes), contentType: made.contentType, width: image?.width, height: image?.height, alpha: image ? alphaCounts(image) : null };
    if (image) {
      const keyed = cutByKey(image);
      out.key = keyed?.report ?? null;
      if (keyed) {
        const cutPng = encodePng(keyed.image);
        write(`${raw}/cut-${name}-keyed.png`, cutPng);
        out.keyed = { alpha: alphaCounts(keyed.image), sha256: sha(cutPng) };
        out.tokens = tokens(image, name, keyed);
      }
      const edged = tokenEdge(made.bytes);
      out.edge = edged ? { way: edged.report.way, after: edged.report.after, factor: edged.report.factor, sameAsToken64: sha(edged.png) === out.tokens?.[64]?.sha256 } : null;
    }
  }
  saveResult("cutSeedream", subject, out);
  console.log(JSON.stringify({ name, status: out.status, usd: out.usd, seconds: out.seconds, key: out.key ? { hue: out.key.hue, removed: out.key.removed, fringe: out.key.fringe, keptKeyed: out.key.keptKeyed } : null, edge: out.edge }));
}

/** $0: the probe's cut-outs (on its branch) through the token edge. */
function localCuts(raw, files) {
  for (const file of files) {
    const bytes = readFileSync(file), image = decodePng(bytes);
    const name = `probe-${path.basename(file, ".png").replace(/^d-cut-/, "")}`;
    const edged = tokenEdge(bytes);
    const out = { file: path.basename(file), sha256: sha(bytes), width: image?.width, height: image?.height, alpha: image ? alphaCounts(image) : null,
      edge: edged ? { way: edged.report.way, before: edged.report.before, after: edged.report.after, factor: edged.report.factor, direction: edged.report.direction } : null,
      tokens: image ? tokens(image, name) : null };
    saveResult("probeCuts", name, out);
    console.log(JSON.stringify({ name, partialBefore: out.alpha?.partial, after64: out.tokens?.[64]?.after, after40: out.tokens?.[40]?.after }));
  }
  void raw;
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "edit") await edit(args[0], args[1]);
  else if (command === "cut-nano") await cutNano(args[0], args[1]);
  else if (command === "cut-seedream") await cutSeedream(args[0], args[1]);
  else if (command === "local-cuts") localCuts(args[0], args.slice(1));
  else throw new Error("commands: edit <model> <raw> | cut-nano <subject> <raw> | cut-seedream <subject> <raw> | local-cuts <raw> <png…>");
} catch (error) {
  console.error(error instanceof Stop ? `STOP: ${error.message}` : `error: ${error?.message ?? error}`);
  process.exitCode = 1;
}
