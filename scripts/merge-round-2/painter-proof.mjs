// MERGE_ROUND_2 decisions 11/12 — the painters' three paid proofs (≤ $0.50 in all, fal only), each through the app's own
// code: the scene (Seedream 5.5 edit over the synthetic Greywater inn sketch plus the style picture: generateFalImage with
// paint-place.ts's Seedream arguments and placePaintPrompt), the seeded town (paintTownPlan over TOWN_SEED_1's synthetic
// port plan with the map style picture, and its drift check), the token (runPictureJob over an in-memory picture row of a
// synthetic foe kind, on TOKEN_CUTTER_MODEL: Nano Banana 3, a PNG on a transparent background).
// The money rules: the endpoint's licence line must be quoted in NOTICE.md before its first call; every call is one line in
// ledger.jsonl (time, part, endpoint, status, size, references, dollars; never a key, never a URL); the running total plus
// this call's price counted high must stay under $0.50; a part that landed is never paid for again; at most one retry a
// part; one submit an attempt (the app's softened re-submit or fallback is not sent); a 402 or a refusal stops everything,
// its reply quoted verbatim.
//   FAL_KEY in this one process only (the session's wrapper maps it by name; never printed):
//   node --use-env-proxy --no-warnings scripts/merge-round-2/painter-proof.mjs --part=scene|town|token
//   node --no-warnings scripts/merge-round-2/painter-proof.mjs --part=all --dry     ($0: fake fal replies, nothing written)
import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SRC = path.join(ROOT, "src");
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
const { PLACE_PAINTERS } = await import("../../src/lib/visual-frame/place-painters.ts");
const { TOKEN_CUTTER_MODEL, falEndpoint, falImagePriceUsdMicros, falOutputSize, falRequestBody, falSubjectPrompt, generateFalImage, isContentRefusal } =
  await import("../../src/lib/visual-frame/fal-image.ts");
const { runPictureJob } = await import("../../src/lib/visual-frame/picture-job.ts");
const { placePaintPrompt } = await import("../../src/lib/live2d/engine/lifecycle.ts");
const { PLAN_PAINTER, planPaintPrompt } = await import("../../src/lib/live2d/engine/town-plan-paint.ts");
const { driftReason } = await import("../../src/lib/live2d/engine/town-plan-drift.ts");
const { townPlanOf } = await import("../../src/lib/live2d/engine/town-plan-records.ts");
const { townSeedSnapshot } = await import("../../src/lib/ui/preview/town-seed-1-snapshot.ts");
const { paintTownPlan, planStructure } = await import("../../src/lib/server/media/plan-painter.ts");
const { encodeRgbaPng } = await import("../../src/lib/server/media/png-encode.ts");
const { paletteWords, parsePalette } = await import("../../src/lib/visual-frame/palette.ts");
const { GREYWATER_IDS, greywaterSheet, greywaterSnapshot } = await import("../../src/lib/ui/preview/greywater-fixture.ts");
const sharp = createRequire(createRequire(path.join(ROOT, "package.json")).resolve("next/package.json"))("sharp");

const OUT = path.join(ROOT, "docs/runs/merge-round-2/painter");
const LEDGER = path.join(OUT, "ledger.jsonl"), RESULTS = path.join(OUT, "proof.json"), NOTICE = path.join(OUT, "NOTICE.md");
const GUARD_USD = 0.5;
const flag = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const DRY = process.argv.includes("--dry");
const PARTS = flag("part", "") === "all" ? ["scene", "town", "token"] : [flag("part", "")];
class Stop extends Error {}

// ---- the synthetic inputs ------------------------------------------------------------------------------------------------
const read = (file) => new Uint8Array(readFileSync(path.join(ROOT, file)));
const STYLE = { bytes: read("public/preview/live2d/greywater/style.jpg"), contentType: "image/jpeg" };
const STYLE_MAP = { bytes: read("public/preview/live2d/greywater/style-map.jpg"), contentType: "image/jpeg" };
const LOOK = JSON.parse(readFileSync(path.join(ROOT, "public/preview/live2d/greywater/style-palette.json"), "utf8"));
const STYLE_WORDS = LOOK.words;
const PALETTE = paletteWords(parsePalette(LOOK.palette));
const FOE = { kind: "canal wolf", line: "A lean grey wolf that hunts the canal banks at dusk: its coat matted with river silt, one ear torn, yellow eyes." };

// ---- the ledger ----------------------------------------------------------------------------------------------------------
const ledger = () => (existsSync(LEDGER) ? readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const totalOf = (rows) => Math.round(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0) * 1e6) / 1e6;
const results = () => (existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : {});
const usdOf = (micros) => Math.round(micros) / 1e6;

/** fal's listed unit price for the endpoint (its pricing API; free, best effort, recorded beside the line). */
async function listedPrice(endpoint) {
  if (DRY) return null;
  try {
    const response = await fetch(`https://api.fal.ai/v1/models/pricing?endpoint_id=${encodeURIComponent(endpoint)}`,
      { headers: { Authorization: `Key ${process.env.FAL_KEY}` }, redirect: "error", signal: AbortSignal.timeout(20_000) });
    const value = response.ok ? await response.json() : null;
    const row = value?.prices?.find((item) => item.endpoint_id === endpoint);
    return row ? `$${row.unit_price} per ${row.unit}` : `not listed (HTTP ${response.status})`;
  } catch { return "not read"; }
}

/** Before a call: no 402 and no refusal on record, the part not landed, at most one retry, the licence quoted, the guard. */
function guard(part, endpoint, highUsd) {
  const rows = ledger();
  const stopped = rows.find((row) => row.status === "402" || row.status === "refused");
  if (stopped) throw new Stop(`a ${stopped.status} is on the ledger (${stopped.part}): every proof stopped`);
  if (rows.some((row) => row.part === part && row.status === "ok")) throw new Stop(`${part}: landed already — never paid for twice`);
  const tries = rows.filter((row) => row.part === part).length;
  if (tries >= 2) throw new Stop(`${part}: two attempts on record — no more retries`);
  if (!readFileSync(NOTICE, "utf8").includes(endpoint)) throw new Stop(`${endpoint}: no licence line in NOTICE.md — quote it first`);
  const total = totalOf(rows);
  if (total + highUsd >= GUARD_USD) throw new Stop(`guard: $${total.toFixed(4)} spent + $${highUsd.toFixed(4)} would reach $${GUARD_USD}`);
  return { attempt: tries + 1, total };
}

/** A fetch that remembers what fal answered: each step's status, the raw body of a refused step (quoted verbatim on a 402
 * or a refusal), fal's billed units; and that lets one submit through an attempt, never a second. URLs are not kept. */
function recorder(fake) {
  const seen = { steps: [], posts: 0, accepted: false, raw: null, units: null };
  const fetcher = async (url, init = {}) => {
    const href = String(url);
    const post = (init.method ?? "GET") === "POST";
    if (post && ++seen.posts > 1) throw new Stop("a second submit in one attempt (the app's re-submit or fallback): not sent");
    const step = post ? "submit" : href.endsWith("/status?logs=0") ? "status" : href.startsWith("https://queue.fal.run/") ? "result" : "media";
    let response;
    try { response = await (fake ?? fetch)(url, init); } catch (error) { seen.steps.push(`${step} network error: ${String(error?.cause?.code ?? error?.name ?? "fetch failed").slice(0, 60)}`); throw error; }
    if (step !== "status" || !seen.steps.includes(`status ${response.status}`)) seen.steps.push(`${step} ${response.status}`);
    if (post && response.ok) seen.accepted = true;
    const units = response.headers?.get?.("x-fal-billable-units");
    if (units) seen.units = units;
    if (!response.ok) seen.raw = { step, status: response.status, body: (await response.clone().text()).slice(0, 4000) };
    return response;
  };
  return { seen, fetcher };
}

/** A fake fal (the dry run): one request id, completed, one picture. */
function fakeFal(bytes) {
  const json = (value, headers = {}) => new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json", ...headers } });
  return async (url, init = {}) => {
    const href = String(url);
    if ((init.method ?? "GET") === "POST") return json({ request_id: "dry-run-0001" });
    if (href.endsWith("/status?logs=0")) return json({ status: "COMPLETED" });
    if (href.includes("/requests/dry-run-0001")) return json({ images: [{ url: "https://v3.fal.media/files/dry/out" }] });
    return new Response(bytes, { status: 200 });
  };
}

/** One paid attempt of a part: the guard, the call, one ledger line, the stop rules. `run(fetcher)` returns
 * { status: "ok", usdMicros, size, extra } or throws (a fal error) / returns { status: "failed", error }. */
async function attempt(part, { endpoint, refs, size, highUsd, fakeBytes }, run) {
  const { attempt: n, total } = DRY ? { attempt: 1, total: 0 } : guard(part, endpoint, highUsd);
  const listed = await listedPrice(endpoint);
  const { seen, fetcher } = recorder(DRY ? fakeFal(fakeBytes) : null);
  const at = new Date().toISOString();
  let outcome;
  try {
    outcome = await run(fetcher);
  } catch (error) {
    if (error instanceof Stop) outcome = { status: "failed", error: error.message, stop: error };
    else outcome = { status: "failed", error: `${error?.code ?? "error"}${error?.detail ? `: ${error.detail}` : ""}`, refused: isContentRefusal(error) };
  }
  if (seen.posts > 1) outcome.error = `${outcome.error ?? "failed"} (a second submit was held back: one an attempt)`;
  const http402 = seen.raw?.status === 402;
  const refused = outcome.refused || /content checker|could not be processed|flagged|moderation|safety system|content policy/i.test(`${outcome.error ?? ""} ${seen.raw?.body ?? ""}`);
  const status = outcome.status === "ok" ? "ok" : http402 ? "402" : refused ? "refused" : "failed";
  // a failed call fal accepted is counted at its price (high); one refused at the submit was not billed
  const usd = status === "ok" ? usdOf(outcome.usdMicros) : seen.accepted ? highUsd : 0;
  const line = { at, part, attempt: n, endpoint, status, size, refs, usd, total: Math.round((total + usd) * 1e6) / 1e6,
    ...(seen.units ? { billableUnits: seen.units } : {}), ...(listed ? { listed } : {}), steps: seen.steps.join(", "),
    ...(status === "ok" ? {} : { error: String(outcome.error ?? "").slice(0, 300), billed: seen.accepted ? "accepted by fal: counted at its price, high" : "refused at the submit: not billed" }) };
  if (DRY) console.log("dry ledger line (not written):", JSON.stringify(line));
  else appendFileSync(LEDGER, JSON.stringify(line) + "\n");
  if (status === "402" || status === "refused") {
    console.log(`STOP — ${status} on ${part}. fal's reply, verbatim:\n${seen.raw ? `${seen.raw.step} HTTP ${seen.raw.status}: ${seen.raw.body}` : outcome.error}`);
    throw new Stop(`${status}: everything stops`);
  }
  if (outcome.stop) throw outcome.stop;
  if (status !== "ok") throw new Error(`${part} failed: ${line.error}${seen.raw ? ` (fal ${seen.raw.step} HTTP ${seen.raw.status}: ${seen.raw.body.slice(0, 600)})` : ""}`);
  return { ...outcome, line };
}

const save = (name, bytes) => { if (DRY) return `(dry: ${name} not written)`; writeFileSync(path.join(OUT, name), bytes); return path.relative(ROOT, path.join(OUT, name)); };
const jpegOf = async (bytes) => new Uint8Array(await sharp(bytes).jpeg({ quality: 88 }).toBuffer());
const record = (part, value) => { if (DRY) { console.log(`dry result (${part}):`, JSON.stringify(value).slice(0, 1600)); return; }
  writeFileSync(RESULTS, JSON.stringify({ ...results(), [part]: value }, null, 1) + "\n"); };

// ---- the scene: Seedream 5.5 edit over the inn sketch, the style picture second (paint-place.ts's arguments) --------------
async function scene() {
  const sketch = { bytes: read("docs/runs/engine-2d-3a/sketch/inn-sketch.png"), contentType: "image/png" };
  const positions = JSON.parse(readFileSync(path.join(ROOT, "docs/runs/engine-2d-3a/sketch/positions.json"), "utf8")).inn.positions;
  const placeName = greywaterSnapshot("en").locations.find((row) => row.id === GREYWATER_IDS.inn).name;
  const prompt = placePaintPrompt({ placeName, sheet: greywaterSheet("inn", "en", "day", "clear"), positions, styleWords: STYLE_WORDS, hasStyleImage: true, depth: true, palette: PALETTE });
  const input = { model: PLACE_PAINTERS.seedream.model, prompt, size: "landscape_16_9", format: "jpeg", references: [sketch, STYLE] };
  const [width, height] = falOutputSize(input.model, input.size);
  const priced = falImagePriceUsdMicros(input.model, width, height, 2);
  const body = falRequestBody(input);
  console.log(`scene: ${falEndpoint(input)} · ${JSON.stringify(body.image_size)} · image_urls ${body.image_urls.map((url) => url.slice(5, 15)).join(" then ")} · ${prompt.length} chars · priced $${usdOf(priced)}`);
  const made = await attempt("scene", { endpoint: falEndpoint(input), refs: 2, size: `${width}x${height}`, highUsd: usdOf(priced), fakeBytes: read("public/preview/live2d/greywater/style.jpg") },
    async (fetcher) => {
      const result = await generateFalImage(process.env.FAL_KEY ?? (DRY ? "dry" : ""), input, { fetcher, timeoutMs: 300_000 });
      return { status: "ok", usdMicros: result.priceUsdMicros, result };
    });
  const meta = await sharp(made.result.bytes).metadata();
  const file = save("scene-inn-seedream.jpg", made.result.contentType === "image/jpeg" ? made.result.bytes : await jpegOf(made.result.bytes));
  record("scene", { file, sketch: "docs/runs/engine-2d-3a/sketch/inn-sketch.png", style: "public/preview/live2d/greywater/style.jpg", model: made.result.model, endpoint: made.result.endpoint,
    asked: `${width}x${height}`, got: `${meta.width}x${meta.height} ${meta.format}`, refs: 2, usd: made.line.usd, billableUnits: made.line.billableUnits ?? null, listed: made.line.listed ?? null,
    requestId: made.result.requestId, elapsedMs: made.result.elapsedMs, prompt });
  return made.line;
}

// ---- the town: paintTownPlan over the port's plan render, the map style picture second, then the drift check -------------
async function town() {
  const { snapshot, settlementId } = townSeedSnapshot("port");
  const plan = townPlanOf(snapshot, settlementId);
  const structure = planStructure(plan);
  const prompt = planPaintPrompt({ plan, styleWords: STYLE_WORDS, palette: PALETTE, styleImage: true });
  const input = { model: PLAN_PAINTER.model, prompt, size: "landscape_16_9", format: "png", imageSize: { width: structure.width, height: structure.height }, references: [{ bytes: structure.png, contentType: "image/png" }, STYLE_MAP] };
  const priced = falImagePriceUsdMicros(PLAN_PAINTER.model, structure.width, structure.height, 2);
  console.log(`town: ${falEndpoint(input)} · ${structure.width}x${structure.height} · ${plan.lots.length} lots · ${prompt.length} chars · priced $${usdOf(priced)}`);
  const made = await attempt("town", { endpoint: falEndpoint(input), refs: 2, size: `${structure.width}x${structure.height}`, highUsd: usdOf(priced), fakeBytes: structure.png },
    async (fetcher) => {
      const result = await paintTownPlan(process.env.FAL_KEY ?? (DRY ? "dry" : ""), { plan, style: STYLE_MAP, prompt }, { fetcher, timeoutMs: 300_000 });
      return { status: "ok", usdMicros: result.priceUsdMicros, result };
    });
  const { result } = made;
  const meta = await sharp(result.bytes).metadata();
  const drift = result.drift;
  const file = save("town-port-seedream.jpg", await jpegOf(result.bytes));
  const planFile = save("town-port-plan.jpg", await jpegOf(structure.png));
  record("town", { file, planRender: planFile, style: "public/preview/live2d/greywater/style-map.jpg", model: result.model, endpoint: result.endpoint,
    asked: `${structure.width}x${structure.height}`, got: `${meta.width}x${meta.height} ${meta.format}`, refs: 2, usd: made.line.usd, billableUnits: made.line.billableUnits ?? null, listed: made.line.listed ?? null,
    requestId: result.requestId, elapsedMs: result.elapsedMs,
    drift: drift ? { pass: drift.pass, moved: drift.moved, unclear: drift.unclear, water: drift.water, reason: drift.pass ? null : driftReason(drift),
      lots: drift.lots.map((row) => ({ name: row.name, kind: row.kind, movedCells: row.moved.cells, match: Number(row.match.toFixed(3)), still: Number(row.still.toFixed(3)) })) } : null,
    app: drift?.pass ? "the app keeps it (the row is ready)" : "the app fails the row (the drift check gates it); the render stays", prompt });
  return { ...made.line, drift: drift ? { pass: drift.pass, moved: drift.moved, unclear: drift.unclear, waterIoU: drift.water?.iou ?? null } : null };
}

// ---- the token: runPictureJob over a kind token's row (pictures-service's prompt), TOKEN_CUTTER_MODEL ---------------------
async function token() {
  // the campaign's style version is the reference (style.private → its picture), as referencesForAnchor gives it
  const style = { id: randomUUID(), referencePath: "proof/style.jpg" };
  const prompt = falSubjectPrompt({ composition: "token", name: FOE.kind, description: FOE.line, style: STYLE_WORDS }) + "\nReferences: the first reference image sets the art style.";
  const row = { id: randomUUID(), kind: "anchor", subjectKind: "entity", subjectId: randomUUID(), composition: "token", timeline: { timelineId: randomUUID(), epoch: 1 }, version: 1, status: "queued",
    hidden: false, model: TOKEN_CUTTER_MODEL, tier: "fast", trigger: "autopilot", styleVersionId: null, width: null, height: null, costUsdMicros: 0, elapsedMs: null, error: null, caption: FOE.kind,
    createdAt: new Date().toISOString(), readyAt: null, prompt, shot: null, storagePath: null, contentType: null, sha256: null, referenceIds: [style.id], requestId: null };
  const rows = { [row.id]: row };
  const stored = {};
  const ctx = {
    campaignId: randomUUID(),
    rpc: async (action, payload) => {
      if (action === "picture.private") { if (!rows[payload.id]) throw Object.assign(new Error("not_found"), { code: "not_found" }); return { ...rows[payload.id] }; }
      if (action === "style.private") { if (payload.styleId !== style.id) throw Object.assign(new Error("not_found"), { code: "not_found" }); return { referencePath: style.referencePath }; }
      if (action === "picture.update") {
        const r = rows[payload.id];
        Object.assign(r, { status: payload.status, costUsdMicros: payload.costUsdMicros ?? r.costUsdMicros, error: payload.error ?? null, model: payload.model ?? r.model, requestId: payload.requestId ?? r.requestId,
          ...(payload.output ? { storagePath: payload.output.storagePath, contentType: payload.output.contentType, width: payload.output.width, height: payload.output.height } : {}) });
        return { ...r };
      }
      throw new Error(`unexpected ${action}`);
    },
    storage: { put: async (key, bytes, contentType) => { stored[key] = { bytes, contentType }; }, get: async (key) => (key === style.referencePath ? STYLE : null) },
    sha256: () => "0".repeat(64),
    log: (event, fields) => { if (DRY) console.log("dry log:", event, JSON.stringify(fields).slice(0, 300)); },
  };
  const endpoint = `${TOKEN_CUTTER_MODEL}/edit`;
  const estimate = falImagePriceUsdMicros(TOKEN_CUTTER_MODEL, 1024, 1024, 1);
  console.log(`token: ${endpoint} · 1:1 1K png transparent · 1 ref · ${prompt.length} chars · estimate $${usdOf(estimate)} (billed units when fal sends them)`);
  const made = await attempt("token", { endpoint, refs: 1, size: "1024x1024", highUsd: 0.1, fakeBytes: encodeRgbaPng(2, 2, new Uint8Array([0, 0, 0, 0, 90, 90, 90, 255, 90, 90, 90, 255, 0, 0, 0, 0])) },
    async (fetcher) => {
      const ready = await runPictureJob(ctx, row.id, { apiKey: process.env.FAL_KEY ?? (DRY ? "dry" : ""), fetcher, timeoutMs: 300_000 });
      if (ready.status !== "ready") return { status: "failed", error: ready.error ?? "failed" };
      return { status: "ok", usdMicros: ready.costUsdMicros, ready };
    });
  const picture = Object.values(stored)[0];
  const meta = await sharp(picture.bytes).metadata();
  const { data, info } = await sharp(picture.bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let clear = 0, partial = 0;
  for (let i = 3; i < data.length; i += 4) { if (data[i] === 0) clear++; else if (data[i] < 255) partial++; }
  const px = info.width * info.height;
  const corner = (x, y) => data[(y * info.width + x) * 4 + 3];
  const alpha = { channel: meta.hasAlpha, clearShare: Number((clear / px).toFixed(3)), partialShare: Number((partial / px).toFixed(3)),
    corners: [corner(0, 0), corner(info.width - 1, 0), corner(0, info.height - 1), corner(info.width - 1, info.height - 1)] };
  const small = new Uint8Array(await sharp(picture.bytes).resize(512, 512, { fit: "inside" }).png({ compressionLevel: 9 }).toBuffer());
  const file = save("token-canal-wolf.png", small);
  record("token", { file, note: "resized to 512 px for the repository (PNG, alpha kept); the original size is `got`", style: "public/preview/live2d/greywater/style.jpg",
    model: made.ready.model, endpoint, got: `${meta.width}x${meta.height} ${meta.format}`, contentType: picture.contentType, refs: 1, usd: made.line.usd,
    billableUnits: made.line.billableUnits ?? null, listed: made.line.listed ?? null, rowCostUsdMicros: made.ready.costUsdMicros, requestId: rows[row.id].requestId ?? null, alpha, prompt });
  return { ...made.line, alpha };
}

// ---- run -----------------------------------------------------------------------------------------------------------------
if (!PARTS.every((part) => ["scene", "town", "token"].includes(part))) { console.log("usage: --part=scene|town|token|all [--dry]"); process.exit(2); }
if (!DRY && !process.env.FAL_KEY) { console.log("FAL_KEY is absent from this process: stop"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
console.log(`${DRY ? "DRY RUN ($0, fake fal) · " : ""}spent so far: $${totalOf(ledger()).toFixed(4)} of $${GUARD_USD}`);
try {
  for (const part of PARTS) {
    const line = await { scene, town, token }[part]();
    console.log(`${part}: ${line.status} · $${line.usd} · total $${line.total}${line.billableUnits ? ` · fal billed units ${line.billableUnits}` : ""}${line.drift ? ` · drift ${JSON.stringify(line.drift)}` : ""}${line.alpha ? ` · alpha ${JSON.stringify(line.alpha)}` : ""}`);
  }
} catch (error) {
  console.log(error instanceof Stop ? `STOP: ${error.message}` : `FAILED: ${String(error?.message ?? error).slice(0, 900)}`);
  process.exitCode = 1;
}
console.log(`spent: $${totalOf(ledger()).toFixed(4)}`);
