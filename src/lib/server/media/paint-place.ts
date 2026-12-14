import "server-only";
import { readCampaign } from "../repository";
import { readPlaySnapshot, readWorldClock } from "../play-queries";
import { PersistenceError } from "../errors";
import { isUuid } from "../../persistence/validation";
import { anthropicApiKey } from "../anthropic-endpoint";
import { parseSceneSheet, sceneOf, type SceneSheet } from "../../live2d/contracts";
import { fallbackSheet, joinConcurrentPrepare, poiCandidates, sheetSourceOf, withRecordLasting } from "../../live2d/scene";
import { buildSheet } from "../../live2d/server/vision";
import { boardOf, live2dContext, replacePois, saveScene, updateScene } from "../../live2d/server/store";
import { lifecycleKey, MAP_DETAIL_PROMPT, mapKey, mapPaintPrompt, mapPictureId, mapRefKey, placePaintPrompt, repaintPolicy, sheetDiff, WAY_OUT_THING, whereWords, type MapRecord, type MapRef, type RepaintDecision } from "../../live2d/engine/lifecycle";
import { MAP_THINGS, markThingWords } from "../../live2d-gl/region-things";
import type { PlaceKind } from "../../live2d/engine/scene-state";
import { timeOfDay } from "../../visual-frame/prompt-compiler";
import { activeStyle, capRemaining, styleTextFor } from "../../visual-frame/pictures";
import { FalImageError, generateFalImage, sniffImage, type FalImageModelId, type FalReference } from "../../visual-frame/fal-image";
import { generateOpenAIImage } from "../../visual-frame/openai-image";
import { PAINT_VIEW, PLACE_PAINTERS, painterOfModel, paintersFor, paintersForPatch, type PainterId } from "../../visual-frame/place-painters";
import { paletteWords } from "../../visual-frame/palette";
import { boardOf as picturesBoardOf, createPictureRow, decodeDataUrl, loadReferences, pictureStoragePath, picturesContext, privatePicture, updatePictureRow, type PicturesContext } from "./pictures-store";
import type { Schedule } from "./pictures-service";
import { mapTwinOf, styleLookOf } from "./style-look";
import { runPinPass } from "./place-pins";
import { townPlanOf } from "../../live2d/engine/town-plan-records";
import type { TownPlan } from "../../live2d/engine/town-plan";
import { PLAN_PAINTER, isZImagePlanModel, planPaintPrompt } from "../../live2d/engine/town-plan-paint";
import { driftReason, planDrift } from "../../live2d/engine/town-plan-drift";
import { paintTownPlan, planStructure } from "./plan-painter";
import { editable, parsePlanRecord, planEditMask, planRecordOf, type PlanRecord } from "../../live2d/engine/town-plan-edit";
import { editPictureByMask, rowSeam } from "../../visual-frame/picture-edit";
import { encodePng } from "../../live2d/dungeon/server/png";
import type { PublicPicture } from "../../visual-frame/pictures";

// TWO_HANDS_1 Part 2: the server half of the place lifecycle (src/lib/live2d/engine/lifecycle.ts).
//   prepare — the sheet of a known place ahead of the party, by the existing sheet writer (scene.ts sheetRequest through
//             vision.ts buildSheet; the records alone when the model is unavailable), saved as the place's scene;
//   sketch  — the client's sketch of the sheet (the GL sketch mode, labels off) and the points it put every thing at: the
//             hotspots become records at those points (an owner's spot stays), the sketch is kept with the campaign's
//             media, and — unless quiet — the painting is asked for;
//   paint   — after the response: the sketch + the campaign's style reference on Nano Banana Pro edit with ENGINE_2D_3A's
//             obedience prompt, through the app's own fal door (generateFalImage with the server's FAL_KEY), stored as a
//             «scene» picture of the place (its cost on the picture row, so the daily cap counts it);
//   settle  — a sheet that moved on after its painting (stage «changed») whose diff the repaint rule answers with «no
//             repaint»: the painting stands for the new revision.
// Nothing is painted twice for the same (campaign, place, revision); a failed painting leaves the place a sketch.
// MERGE_PLAY_2 a1: the painter by task (place-painters.ts) — a scene (eye level) on GPT Image 2.5 Sunburst through the
// app's OpenAI door with 3C Way B's depth line, Nano Banana Pro edit its fallback (with 3A's flat line, the prompt Nano
// kept positions on); maps (from above) on Nano, Sunburst the fallback. a4.3: the palette in words in both prompts.
// a6: the region and town maps enter the lifecycle — `map-sketch` (the client's sketch of the (b) map, the marks' spots)
// → the painting over the (b) render, with the style's map twin as the reference (a4.2); a town's painting gets the 2K
// detail pass (owner decision 6), kept, the base painting on record. A map's paintings are picture rows whose ids come
// from (campaign, map, sketch key) — `map` reads them back.
// TOWN_SEED_1 Part 3: a seeded settlement's map is painted over its plan instead (plan-painter.ts: the plan rendered here
// from the records, the theme and the town's places in the prompt, fal's Z-Image Turbo image-to-image at the strength the
// stage's check set) — one painting, the base row, no detail pass. Without FAL_KEY the town keeps the painters above.
// MERGE_ROUND_2 decision 11: Seedream 5.5 over the sketch (fal `bytedance/seedream/v5.5/edit`, the sketch as image 1, the
// style picture as image 2) paints first everywhere — the scenes (with the depth line), the region and town maps and the
// patches of a Seedream painting — in place of Nano Banana Pro and of Sunburst first; Sunburst is the fallback when the
// server has no fal key or the fal call fails. The seeded town's painting is Seedream too, over the plan's render with
// the map style picture as image 2, in place of Z-Image Turbo, and it is shown only when it passes the drift check (a
// stop moved more than two cells, or the water lost, fails the row; its cost is recorded all the same).
// MASK_COMPOSITE_1 Part 2: a seeded town whose plan changed in a part (a place built, a place gone) is not painted whole
// again: its last painting is edited where the tiles changed (editPictureByMask — Seedream 5.5 through the composite, every
// other byte kept), the composite gated by the same drift check; the row says when the edge may show a seam (`seam` on
// the map's record, one small line under the map).

export const PAINT_MODEL: FalImageModelId = PLACE_PAINTERS.seedream.model;
/** MERGE_ROUND_4 item 7: both place painters return PNG (fal's `output_format` for Seedream 5.5, OpenAI's for Sunburst), so
 * every painting can be edited by mask later (picture-edit.ts reads PNG only; no JPEG decoder is added). */
export const PAINT_FORMAT = "png" as const;
/** Seedream's 2K picture (a town's detail pass): 16:9 at 2560 × 1440. */
const SEEDREAM_2K = { width: 2560, height: 1440 } as const;
/** The keys this server holds, by name and presence only (never sent anywhere but to their own provider). */
const painterKeys = () => ({ fal: !!process.env.FAL_KEY, openai: !!process.env.OPENAI_API_KEY });
type Painted = { bytes: Uint8Array; contentType: "image/png" | "image/jpeg" | "image/webp"; width: number; height: number; model: string; endpoint: string; requestId: string | null;
  priceUsdMicros: number; elapsedMs: number; painter: PainterId; fallback: boolean; tried: string[] };
const reasonOf = (error: unknown) => (error instanceof FalImageError ? `${error.code}${error.detail ? `: ${error.detail}` : ""}` : String((error as Error)?.message ?? error)).slice(0, 200);
/** One painting by the first painter that answers: each in order, the next only when the one before failed (one call
 * each, no retry). `resolution` 2K: Seedream at 2560 × 1440, Sunburst at 2048 × 1152. */
async function paintWith(painters: readonly PainterId[], request: { prompt: (painter: PainterId) => string; references: FalReference[]; resolution?: "1K" | "2K" }): Promise<Painted> {
  if (!painters.length) throw new FalImageError("not_configured");
  const tried: string[] = [];
  let last: unknown = null;
  for (const [index, painter] of painters.entries()) {
    try {
      if (painter === "seedream") {
        // MERGE_ROUND_2 decision 11: 1280 × 720 (Seedream's smallest 16:9), the sketch first and the style picture second
        const made = await generateFalImage(process.env.FAL_KEY ?? "", { model: PLACE_PAINTERS.seedream.model, prompt: request.prompt("seedream"), size: "landscape_16_9", format: PAINT_FORMAT, references: request.references,
          ...(request.resolution === "2K" ? { imageSize: SEEDREAM_2K } : {}) });
        return { ...made, painter, fallback: index > 0, tried };
      }
      const spec = PLACE_PAINTERS.sunburst, big = request.resolution === "2K";
      const made = await generateOpenAIImage(process.env.OPENAI_API_KEY ?? "", { model: spec.model, prompt: request.prompt("sunburst"), width: big ? 2048 : spec.width, height: big ? 1152 : spec.height,
        quality: spec.quality, format: PAINT_FORMAT, references: request.references }, { timeoutMs: 150_000 });
      return { bytes: made.bytes, contentType: made.contentType, width: made.width, height: made.height, model: made.model, endpoint: made.endpoint, requestId: null,
        priceUsdMicros: made.priceUsdMicros, elapsedMs: made.elapsedMs, painter, fallback: index > 0, tried };
    } catch (error) {
      last = error;
      tried.push(`${painter}: ${reasonOf(error)}`);
    }
  }
  throw last;
}
const log = (event: string, data: Record<string, unknown>) => console.info(JSON.stringify({ event, ...data }));
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const unit = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
const message = (error: unknown) => String((error as Error)?.message ?? error).slice(0, 200);

/** Work in flight in this server process, by lifecycle key: a second ask joins the first. Paintings: at most three at once. */
const preparing = new Map<string, Promise<PrepareResult>>();
const painting = new Set<string>();
const PAINT_CAP = 3;
let paintsRunning = 0;
const paintQueue: (() => void)[] = [];
const paintSlot = () => new Promise<void>((resolve) => { if (paintsRunning < PAINT_CAP) { paintsRunning++; resolve(); } else paintQueue.push(() => { paintsRunning++; resolve(); }); });
const paintDone = () => { paintsRunning--; paintQueue.shift()?.(); };

export type PrepareResult = { status: "prepared" | "existing" | "not_known"; locationId: string; revision: number | null; ms: number; costUsdMicros: number; model: boolean };

/** The sheet of a known place, written ahead (look-ahead). An existing sheet is returned as it is. */
export async function preparePlace(campaignId: string, value: unknown): Promise<PrepareResult> {
  if (!isRecord(value) || !isUuid(value.locationId)) throw new PersistenceError("validation");
  const locationId = value.locationId;
  const key = `${campaignId}:${locationId}`;
  const running = preparing.get(key);
  if (running) return running;
  const work = writeSheetAhead(campaignId, locationId).finally(() => preparing.delete(key));
  preparing.set(key, work);
  return work;
}

async function writeSheetAhead(campaignId: string, locationId: string): Promise<PrepareResult> {
  const started = Date.now();
  const ctx = await live2dContext(campaignId);
  const existing = sceneOf(await boardOf(ctx), locationId);
  if (existing) return { status: "existing", locationId, revision: existing.revision, ms: 0, costUsdMicros: 0, model: false };
  const snapshot = await readCampaign(campaignId);
  const place = snapshot.locations.find((row) => row.id === locationId && row.campaign_id === campaignId);
  if (!place || (place.status !== "known" && place.status !== "visited")) return { status: "not_known", locationId, revision: null, ms: 0, costUsdMicros: 0, model: false };
  // Who is there: the play configuration's present people when the party stands in this place; for a place ahead, the
  // party arriving (the sheet writer's default: the hero and the companions).
  const here = snapshot.publicState.current_location_id === locationId;
  const [present, clock] = await Promise.all([
    here ? readPlaySnapshot(campaignId).then((play) => play.configuration?.presentEntityIds ?? null).catch(() => null) : Promise.resolve(null),
    readWorldClock(campaignId).catch(() => ({ worldMinutes: null })),
  ]);
  const source = sheetSourceOf(snapshot, locationId, { presentIds: present ?? undefined, timeOfDay: timeOfDay(clock.worldMinutes) });
  if (!source) throw new PersistenceError("not_found");
  const built = await buildSheet(anthropicApiKey(), source);
  // MERGE_ROUND_1 item 10: the record's lasting changes ride on every sheet
  const sheet: SceneSheet = built.sheet ? withRecordLasting(built.sheet, source) : fallbackSheet(source);
  const outcome = await joinConcurrentPrepare(
    () => saveScene(ctx, { locationId, sheet, source: "model", expectedRevision: null }),
    async () => sceneOf(await boardOf(ctx), locationId));
  const ms = Date.now() - started;
  log("two_hands_sheet", { campaignId, locationId, ok: !!built.sheet, ms, modelMs: built.elapsedMs, costUsdMicros: built.costUsdMicros, usage: built.usage, error: built.error, features: sheet.features.length, joined: "joined" in outcome });
  if ("joined" in outcome) {
    const scene = sceneOf(await boardOf(ctx), locationId);
    return { status: "existing", locationId, revision: scene?.revision ?? null, ms, costUsdMicros: built.costUsdMicros, model: !!built.sheet };
  }
  return { status: "prepared", locationId, revision: outcome.saved.revision, ms, costUsdMicros: built.costUsdMicros, model: !!built.sheet };
}

export type SketchResult = { status: "painting" | "sketched" | "stale" | "painted"; locationId: string; revision: number };
const SKETCH_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;

/** The client's sketch of a sheet revision: the hotspots become records at the sketch's points, the sketch is kept, and the
 * painting is asked for (unless `paint` is false: the quiet mode, sketch only). */
export async function sketchPlace(campaignId: string, value: unknown, schedule: Schedule): Promise<SketchResult> {
  if (!isRecord(value) || !isUuid(value.locationId) || !Number.isSafeInteger(value.revision) || typeof value.png !== "string" || value.png.length > 900_000 ||
    !SKETCH_DATA_URL.test(value.png) || !isRecord(value.positions) || typeof value.paint !== "boolean") throw new PersistenceError("validation");
  const locationId = value.locationId, revision = value.revision as number;
  const positions: Record<string, { x: number; y: number }> = {};
  for (const [key, at] of Object.entries(value.positions)) {
    if (!isRecord(at) || !unit(at.x) || !unit(at.y) || key.length > 60) throw new PersistenceError("validation");
    positions[key] = { x: at.x as number, y: at.y as number };
  }
  const bytes = decodeDataUrl(value.png);
  if (sniffImage(bytes) !== "image/png") throw new PersistenceError("validation");
  const ctx = await live2dContext(campaignId);
  const board = await boardOf(ctx);
  const scene = sceneOf(board, locationId);
  if (!scene) throw new PersistenceError("not_found");
  if (scene.revision !== revision) return { status: "stale", locationId, revision: scene.revision };
  const snapshot = await readCampaign(campaignId);
  // The hotspots on record: every thing the sheet and the records name, at the sketch's point (an owner's spot is kept by
  // the store itself). Things the sketch could not place stay off screen, as before.
  const own = board.pois.filter((row) => row.locationId === locationId);
  const pois = poiCandidates(scene.sheet, snapshot, locationId, null).filter((row) => positions[row.key]).map((row) => ({
    id: own.find((poi) => poi.key === row.key)?.id ?? crypto.randomUUID(), key: row.key, kind: row.kind, label: row.label, note: row.note.slice(0, 400),
    entityId: row.entityId, targetLocationId: row.targetLocationId, x: positions[row.key].x, y: positions[row.key].y, confidence: 1, approximate: false, source: "sheet", hidden: false,
  }));
  await replacePois(ctx, { locationId, pois });
  const pictures = await picturesContext(campaignId);
  const path = `${campaignId}/sketches/${locationId}-r${revision}.png`;
  await pictures.storage.put(path, bytes, "image/png").catch(() => { /* the same revision's sketch is already kept */ });
  if (scene.pictureId && (scene.status === "checked" || scene.status === "flagged")) return { status: "painted", locationId, revision };
  const key = lifecycleKey(campaignId, locationId, revision);
  if (!value.paint || scene.status === "drawing" || painting.has(key)) return { status: value.paint ? "painting" : "sketched", locationId, revision };
  await updateScene(ctx, { locationId, status: "drawing", error: null });
  painting.add(key);
  schedule(() => paintPlace(campaignId, { locationId, revision, sheet: scene.sheet, positions, sketchPath: path, sketch: { bytes, contentType: "image/png" } }).finally(() => painting.delete(key)));
  return { status: "painting", locationId, revision };
}

/** The painting over a sketch (after the response): Seedream 5.5 edit (decision 11; Sunburst the fallback), the sketch
 * first and the style reference second. */
export async function paintPlace(campaignId: string, input: { locationId: string; revision: number; sheet: SceneSheet; positions: Record<string, { x: number; y: number }>; sketchPath: string; sketch: FalReference }) {
  const started = Date.now();
  const ctx = await live2dContext(campaignId);
  const { locationId, revision } = input;
  let pictureId: string | null = null, costUsdMicros = 0;
  await paintSlot();
  const waitedMs = Date.now() - started;
  try {
    const pictures = await picturesContext(campaignId);
    const board = await picturesBoardOf(pictures);
    if (!capRemaining(board)) throw new Error("cap");
    const snapshot = await readCampaign(campaignId);
    if (!snapshot.timeline) throw new PersistenceError("conflict");
    const place = snapshot.locations.find((row) => row.id === locationId);
    if (!place) throw new PersistenceError("not_found");
    const style = activeStyle(board);
    const styleRefs = style?.hasReference ? await loadReferences(pictures, [style.id]) : [];
    // a4.3: the palette in words beside the look words (the style's palette card; none yet: the look words alone)
    const look = style ? await styleLookOf(pictures, style).catch(() => null) : null;
    const painters = paintersFor(PAINT_VIEW.scene, painterKeys());
    if (!painters.length) throw new FalImageError("not_configured");
    // decision 11: one prompt for both painters, with 3C Way B's depth line (Seedream paints the eye-level scene too)
    const promptFor = () => placePaintPrompt({ placeName: place.name, sheet: input.sheet, positions: input.positions,
      styleWords: styleTextFor(board, snapshot.settings.values.visualStyle) || "hand-painted fantasy scene art, visible brushwork", hasStyleImage: styleRefs.length > 0,
      depth: true, palette: paletteWords(look?.palette) });
    pictureId = crypto.randomUUID();
    await createPictureRow(pictures, {
      id: pictureId, kind: "anchor", subjectKind: "location", subjectId: locationId, composition: "scene", timeline: snapshot.timeline, tier: "quality", trigger: "manual",
      model: PLACE_PAINTERS[painters[0]].model, styleVersionId: style?.id ?? null, shot: { twoHands: { sheetRevision: revision, sketchPath: input.sketchPath, sheet: input.sheet, painters } }, prompt: promptFor(),
      referenceIds: styleRefs.length && style ? [style.id] : [],
    });
    await updatePictureRow(pictures, { id: pictureId, status: "generating" });
    // MERGE_ROUND_2 decision 11: Seedream first at eye level too (3C Way B's depth line for both painters), Sunburst the
    // fallback; the row's model is the painter that made it.
    const result = await paintWith(painters, { prompt: promptFor, references: [input.sketch, ...styleRefs] });
    costUsdMicros = result.priceUsdMicros;
    const storagePath = pictureStoragePath(campaignId, pictureId, result.contentType);
    await pictures.storage.put(storagePath, result.bytes, result.contentType);
    await updatePictureRow(pictures, { id: pictureId, status: "ready", output: { storagePath, contentType: result.contentType, width: result.width, height: result.height, bytes: result.bytes.byteLength,
      sha256: pictures.sha256(result.bytes) }, costUsdMicros, requestId: result.requestId, elapsedMs: Date.now() - started, model: result.model });
    // The painting belongs to the sheet revision it was made from; a sheet that moved on meanwhile keeps its own stage.
    const now = sceneOf(await boardOf(ctx), locationId);
    if (now && now.revision === revision) await updateScene(ctx, { locationId, status: "checked", pictureId, error: null });
    log("two_hands_paint", { campaignId, locationId, revision, pictureId, ok: true, ms: Date.now() - started, waitedMs, providerMs: result.elapsedMs, endpoint: result.endpoint, references: 1 + styleRefs.length, costUsdMicros, stale: !now || now.revision !== revision,
      painter: result.painter, fallback: result.fallback, tried: result.tried, palette: !!look });
    // MAPS_2 Part 1: the pins by the painting — once, for this painting (a failure leaves the pins on the sketch)
    if (now && now.revision === revision) await runPinPass(campaignId, locationId).catch((error) => log("maps2_pins", { campaignId, locationId, pictureId, ok: false, error: message(error) }));
  } catch (error) {
    const reason = error instanceof FalImageError ? `${error.code}${error.detail ? `: ${error.detail}` : ""}` : message(error);
    if (pictureId) await updatePictureRow(await picturesContext(campaignId), { id: pictureId, status: "failed", error: reason.slice(0, 200), costUsdMicros, elapsedMs: Date.now() - started }).catch(() => {});
    const now = sceneOf(await boardOf(ctx).catch(() => ({ scenes: [] })), locationId);
    if (now && now.revision === revision && now.status === "drawing") await updateScene(ctx, { locationId, status: "failed", error: `painting: ${reason}`.slice(0, 200) }).catch(() => {});
    log("two_hands_paint", { campaignId, locationId, revision, pictureId, ok: false, ms: Date.now() - started, waitedMs, error: reason });
  } finally {
    paintDone();
  }
}

/** Part 4: a sheet that moved on after its painting (stage «changed»). The repaint rule reads the diff between the sheet
 * the painting was made from (kept on the painting's own record) and the new revision: no repaint → the painting stands
 * for the new revision; a new place → the full chain again; a feature that changed → the client is told to patch it.
 * A painting from before this stage carries no sheet: its diff is unknown, so nothing is repainted. */
export async function settlePlace(campaignId: string, value: unknown): Promise<{ status: "stale" | "settled" | "repaint" | "patch"; locationId: string; revision: number; decision?: RepaintDecision }> {
  if (!isRecord(value) || !isUuid(value.locationId) || !Number.isSafeInteger(value.revision)) throw new PersistenceError("validation");
  const ctx = await live2dContext(campaignId);
  const scene = sceneOf(await boardOf(ctx), value.locationId);
  if (!scene) throw new PersistenceError("not_found");
  if (scene.revision !== value.revision || !scene.pictureId || scene.status !== "draft") return { status: "stale", locationId: value.locationId, revision: scene.revision };
  const painting = await privatePicture(await picturesContext(campaignId), scene.pictureId);
  const made = isRecord(painting.shot) && isRecord(painting.shot.twoHands) ? parseSceneSheet(painting.shot.twoHands.sheet) : null;
  const decision = made ? repaintPolicy(sheetDiff(made, scene.sheet)) : repaintPolicy({});
  log("two_hands_repaint", { campaignId, locationId: value.locationId, revision: scene.revision, from: made ? "the painting's sheet" : "unknown", decision });
  if (decision.action === "none") {
    await updateScene(ctx, { locationId: value.locationId, status: "checked", pictureId: scene.pictureId, error: null });
    return { status: "settled", locationId: value.locationId, revision: scene.revision, decision };
  }
  if (decision.action === "full") {
    await updateScene(ctx, { locationId: value.locationId, status: "draft", pictureId: null, error: null });
    return { status: "repaint", locationId: value.locationId, revision: scene.revision, decision };
  }
  return { status: "patch", locationId: value.locationId, revision: scene.revision, decision };
}

/** The words of a patch: only the changed things repainted at their spots, everything else as it is. */
export function patchPrompt(placeName: string, sheet: SceneSheet, keys: readonly string[], positions: Record<string, { x: number; y: number }>) {
  const things = keys.map((key) => {
    const row = sheet.features.find((feature) => feature.key === key);
    const where = positions[key] ? ` — ${whereWords(positions[key])}` : "";
    return row ? `${row.label}${row.brief || row.description ? ` (${(row.brief || row.description).replace(/\.$/, "")})` : ""}${row.state ? `, now ${row.state}` : ""}${where}` : `the thing that is gone${where}`;
  });
  return [
    `The first image is a finished painting of ${placeName}. The second image is its flat layout sketch with one change: ${things.join("; ")}.`,
    "Repaint only that thing, at exactly its spot and size in the first image, so that it shows the change; match the painting's style, light and brushwork.",
    "Leave everything else exactly as it is, pixel for pixel: nothing moves, nothing is added, nothing is removed. No people, no figures, no text, no letters, no frame.",
  ].join("\n");
}

/** Part 4: the patch (after `settle` said so): the old painting and the new revision's sketch on its painter's edit; the
 * result is kept as it came (a raw patch) and handed back with the box round the changed things — the client pastes only
 * that box into the old painting (ENGINE_2D_2's method: nothing outside the patch changes) and adopts the result. */
export async function patchPlace(campaignId: string, value: unknown) {
  if (!isRecord(value) || !isUuid(value.locationId) || !Number.isSafeInteger(value.revision) || typeof value.png !== "string" || value.png.length > 900_000 || !SKETCH_DATA_URL.test(value.png) ||
    !isRecord(value.positions) || !Array.isArray(value.features) || !value.features.length || value.features.length > 8 || value.features.some((key) => typeof key !== "string" || key.length > 60)) throw new PersistenceError("validation");
  const positions: Record<string, { x: number; y: number }> = {};
  for (const [key, at] of Object.entries(value.positions)) if (isRecord(at) && unit(at.x) && unit(at.y)) positions[key] = { x: at.x as number, y: at.y as number };
  const ctx = await live2dContext(campaignId);
  const scene = sceneOf(await boardOf(ctx), value.locationId);
  if (!scene || !scene.pictureId || scene.status !== "draft" || scene.revision !== value.revision) return { status: "stale" as const };
  const pictures = await picturesContext(campaignId);
  const base = await privatePicture(pictures, scene.pictureId);
  const baseBytes = base.storagePath ? await pictures.storage.get(base.storagePath) : null;
  const snapshot = await readCampaign(campaignId);
  if (!baseBytes || !snapshot.timeline) throw new PersistenceError("not_found");
  if (!capRemaining(await picturesBoardOf(pictures))) return { status: "cap" as const };
  const features = value.features as string[];
  const prompt = patchPrompt(snapshot.locations.find((row) => row.id === value.locationId)?.name ?? "the place", scene.sheet, features, positions);
  // MERGE_PLAY_2 a1: the painter that made the painting patches it (its brushwork), the other as the fallback.
  const painters = paintersForPatch(base.model, PAINT_VIEW.scene, painterKeys());
  if (!painters.length) return { status: "failed" as const };
  const started = Date.now();
  const pictureId = crypto.randomUUID();
  await createPictureRow(pictures, { id: pictureId, kind: "anchor", subjectKind: "location", subjectId: value.locationId, composition: "scene", timeline: snapshot.timeline, tier: "quality", trigger: "redraw",
    model: PLACE_PAINTERS[painters[0]].model, styleVersionId: base.styleVersionId, shot: { twoHands: { sheetRevision: scene.revision, sheet: scene.sheet, patchOf: scene.pictureId, features, raw: true, painters } }, prompt, referenceIds: [scene.pictureId] });
  await updatePictureRow(pictures, { id: pictureId, status: "generating" });
  try {
    const result = await paintWith(painters, { prompt: () => prompt, references: [baseBytes, { bytes: decodeDataUrl(value.png), contentType: "image/png" }] });
    const storagePath = pictureStoragePath(campaignId, pictureId, result.contentType);
    await pictures.storage.put(storagePath, result.bytes, result.contentType);
    await updatePictureRow(pictures, { id: pictureId, status: "ready", output: { storagePath, contentType: result.contentType, width: result.width, height: result.height, bytes: result.bytes.byteLength, sha256: pictures.sha256(result.bytes) },
      costUsdMicros: result.priceUsdMicros, requestId: result.requestId, elapsedMs: Date.now() - started, model: result.model });
    // The box round the changed things: a square of about 12 % of the width round each, joined.
    const points = features.map((key) => positions[key]).filter(Boolean);
    const box = points.length ? { x: Math.max(0, Math.min(...points.map((p) => p.x)) - 0.08), y: Math.max(0, Math.min(...points.map((p) => p.y)) - 0.12), x2: Math.min(1, Math.max(...points.map((p) => p.x)) + 0.08), y2: Math.min(1, Math.max(...points.map((p) => p.y)) + 0.12) } : { x: 0, y: 0, x2: 1, y2: 1 };
    log("two_hands_patch", { campaignId, locationId: value.locationId, revision: scene.revision, base: scene.pictureId, raw: pictureId, features, ms: Date.now() - started, costUsdMicros: result.priceUsdMicros, painter: result.painter, fallback: result.fallback });
    return { status: "patched" as const, base: scene.pictureId, raw: pictureId, box: { x: box.x, y: box.y, w: box.x2 - box.x, h: box.y2 - box.y } };
  } catch (error) {
    await updatePictureRow(pictures, { id: pictureId, status: "failed", error: message(error), elapsedMs: Date.now() - started }).catch(() => {});
    log("two_hands_patch", { campaignId, locationId: value.locationId, ok: false, error: message(error) });
    return { status: "failed" as const };
  }
}

/** The client's paste-back (the raw patch inside its box, the old painting everywhere else) becomes the place's painting
 * for the new revision. Its cost is the patch's; this row adds none. */
export async function adoptPatch(campaignId: string, value: unknown) {
  if (!isRecord(value) || !isUuid(value.locationId) || !Number.isSafeInteger(value.revision) || !isUuid(value.base) || !isUuid(value.raw) || typeof value.jpeg !== "string" || value.jpeg.length > 950_000 ||
    !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value.jpeg)) throw new PersistenceError("validation");
  const ctx = await live2dContext(campaignId);
  const scene = sceneOf(await boardOf(ctx), value.locationId);
  if (!scene || scene.pictureId !== value.base || scene.status !== "draft" || scene.revision !== value.revision) return { status: "stale" as const };
  const pictures = await picturesContext(campaignId);
  const raw = await privatePicture(pictures, value.raw);
  if (!isRecord(raw.shot) || !isRecord(raw.shot.twoHands) || raw.shot.twoHands.patchOf !== value.base || raw.status !== "ready") throw new PersistenceError("validation");
  const bytes = decodeDataUrl(value.jpeg);
  if (sniffImage(bytes) !== "image/jpeg") throw new PersistenceError("validation");
  const snapshot = await readCampaign(campaignId);
  if (!snapshot.timeline) throw new PersistenceError("conflict");
  const pictureId = crypto.randomUUID();
  await createPictureRow(pictures, { id: pictureId, kind: "anchor", subjectKind: "location", subjectId: value.locationId, composition: "scene", timeline: snapshot.timeline, tier: "quality", trigger: "redraw",
    model: raw.model || PAINT_MODEL, styleVersionId: raw.styleVersionId, shot: { twoHands: { sheetRevision: scene.revision, sheet: scene.sheet, pastedFrom: value.raw, onto: value.base } }, prompt: "paste-back of a patch (no model call)", referenceIds: [value.base, value.raw] });
  await updatePictureRow(pictures, { id: pictureId, status: "generating" });
  const storagePath = pictureStoragePath(campaignId, pictureId, "image/jpeg");
  await pictures.storage.put(storagePath, bytes, "image/jpeg");
  await updatePictureRow(pictures, { id: pictureId, status: "ready", output: { storagePath, contentType: "image/jpeg", width: raw.width ?? 1376, height: raw.height ?? 768, bytes: bytes.byteLength, sha256: pictures.sha256(bytes) }, costUsdMicros: 0, elapsedMs: 0, model: raw.model || PAINT_MODEL });
  await updateScene(ctx, { locationId: value.locationId, status: "checked", pictureId, error: null });
  return { status: "adopted" as const, pictureId };
}

/** A place's painting (a ready «scene» picture of one of this campaign's places) — MERGE_PLAY_2 a6: or a map's («region» composition: the region's or a town's) —, its bytes for the same-origin GET. */
export async function placePicture(campaignId: string, pictureId: string) {
  const pictures = await picturesContext(campaignId);
  const row = await privatePicture(pictures, pictureId);
  if (row.status !== "ready" || !row.storagePath || row.subjectKind !== "location" || (row.composition !== "scene" && row.composition !== "region") || row.hidden) throw new PersistenceError("not_found");
  const object = await pictures.storage.get(row.storagePath);
  if (!object) throw new PersistenceError("not_found");
  return object;
}

// ---- MERGE_PLAY_2 a6: the region and town maps in the lifecycle ----

const MAP_KEY = /^[a-z0-9]{1,16}$/;
/** A painting row left unfinished this long (a server restarted mid-call) reads as failed: the map keeps its (b) render. */
const STALE_MS = 10 * 60_000;
type MapMark = { locationId: string; x: number; y: number; kind: string | null; way: boolean; thing?: "building" };
type Timeline = NonNullable<Awaited<ReturnType<typeof readCampaign>>["timeline"]>;

function parseMapRef(value: unknown): { ref: MapRef; key: string } {
  if (!isRecord(value) || (value.scale !== "region" && value.scale !== "town") || (value.anchorId !== null && !isUuid(value.anchorId)) ||
    (value.scale === "town" && value.anchorId === null) || typeof value.key !== "string" || !MAP_KEY.test(value.key)) throw new PersistenceError("validation");
  return { ref: { scale: value.scale, anchorId: value.anchorId as string | null }, key: value.key };
}
async function pictureOrNull(ctx: PicturesContext, id: string) {
  try { return await privatePicture(ctx, id); } catch (error) { if ((error as { code?: string })?.code === "not_found") return null; throw error; }
}
const unfinished = (row: { status: string }) => row.status === "queued" || row.status === "generating";
const staleRow = (row: { createdAt: string }) => Date.now() - Date.parse(row.createdAt) > STALE_MS;
const mapFlight = (campaignId: string, ref: MapRef, key: string) => `${campaignId}:${mapRefKey(ref)}:${key}`;
/** A base row painted over a seeded town's plan: MERGE_ROUND_2 decision 11 — Seedream paints the plan and the sketch
 * alike, so the row's shot says it (`twoHands.plan`); a row of TOWN_SEED_1's Z-Image painter says it by its model. */
const overPlan = (row: { model: string; shot: unknown }) =>
  isZImagePlanModel(row.model) || (isRecord(row.shot) && isRecord(row.shot.twoHands) && isRecord(row.shot.twoHands.plan));

/** A map's record for one sketch key, read from its two picture rows (ids from lifecycle.ts mapPictureId). */
async function mapRecordOf(ctx: PicturesContext, campaignId: string, ref: MapRef, key: string): Promise<MapRecord> {
  const none: MapRecord = { key, status: "none", detail: "none", pictureId: null, width: null, height: null, painter: null };
  const flight = mapFlight(campaignId, ref, key);
  const base = await pictureOrNull(ctx, mapPictureId(campaignId, ref, key, "base"));
  if (!base) return painting.has(flight) ? { ...none, status: "painting" } : none;
  if (unfinished(base)) return { ...none, status: staleRow(base) && !painting.has(flight) ? "failed" : "painting" };
  if (base.status !== "ready" || !base.storagePath) return { ...none, status: "failed" };
  const done: MapRecord = { key, status: "ready", detail: "none", pictureId: base.id, width: base.width, height: base.height,
    painter: overPlan(base) ? "plan" : painterOfModel(base.model), ...(rowSeam(base.shot) ? { seam: true } : {}) };
  // a town painted over its plan has no detail pass
  if (ref.scale !== "town" || overPlan(base)) return done;
  const inFlight = painting.has(`${flight}:detail`);
  const detail = await pictureOrNull(ctx, mapPictureId(campaignId, ref, key, "detail"));
  if (!detail) return { ...done, detail: inFlight ? "painting" : "none" };
  if (unfinished(detail)) return { ...done, detail: staleRow(detail) && !inFlight ? "failed" : "painting" };
  // Owner decision 6: the pass is kept; hiding it (Pictures → hide) reverts the town to its base painting.
  if (detail.status === "ready" && detail.storagePath && !detail.hidden)
    return { ...done, detail: "ready", pictureId: detail.id, width: detail.width, height: detail.height, painter: painterOfModel(detail.model) };
  return { ...done, detail: "failed" };
}

/** `map`: where a map's painting is for the key of what its sketch draws now. */
export async function mapStatus(campaignId: string, value: unknown): Promise<MapRecord> {
  const { ref, key } = parseMapRef(value);
  return mapRecordOf(await picturesContext(campaignId), campaignId, ref, key);
}

/** `map-sketch`: the client's sketch of a map (the region renderer's sketch mode, 320 × 192 scaled to 1280 × 720) and
 * the spot, kind and way-out flag of every mark it drew. The sketch is kept with the campaign's media; unless quiet, the
 * painting is asked for and painted after the response. Nothing is painted twice for the same key. */
export async function sketchMap(campaignId: string, value: unknown, schedule: Schedule): Promise<MapRecord> {
  const { ref, key } = parseMapRef(value);
  if (!isRecord(value) || typeof value.png !== "string" || value.png.length > 900_000 || !SKETCH_DATA_URL.test(value.png) || !Array.isArray(value.marks) || value.marks.length > 60 ||
    (value.water !== null && value.water !== "river" && value.water !== "coast") || typeof value.paint !== "boolean") throw new PersistenceError("validation");
  const marks: MapMark[] = [];
  for (const row of value.marks) {
    if (!isRecord(row) || !isUuid(row.locationId) || !unit(row.x) || !unit(row.y) || typeof row.way !== "boolean") throw new PersistenceError("validation");
    // a kind the map things do not know is drawn (and painted) as the plain thing
    const kind = typeof row.kind === "string" && Object.hasOwn(MAP_THINGS, row.kind) ? row.kind : null;
    // amendment 1: an office, house, hall, shop or counting house is the building thing with a sign, whatever its kind
    marks.push({ locationId: row.locationId, x: row.x as number, y: row.y as number, kind, way: row.way, ...(row.thing === "building" ? { thing: "building" as const } : {}) });
  }
  const bytes = decodeDataUrl(value.png);
  if (sniffImage(bytes) !== "image/png") throw new PersistenceError("validation");
  const pictures = await picturesContext(campaignId);
  const record = await mapRecordOf(pictures, campaignId, ref, key);
  if (record.status !== "none") return record;
  const sketchPath = `${campaignId}/sketches/map-${ref.scale}-${ref.anchorId ?? "known"}-${key}.png`;
  await pictures.storage.put(sketchPath, bytes, "image/png").catch(() => { /* the same key's sketch is already kept */ });
  if (!value.paint || !paintersFor(PAINT_VIEW[ref.scale], painterKeys()).length) return record;
  if (!capRemaining(await picturesBoardOf(pictures))) return { ...record, status: "cap" };
  const snapshot = await readCampaign(campaignId);
  const ours = (id: string) => snapshot.locations.some((row) => row.id === id && row.campaign_id === campaignId);
  const known = (id: string | null): id is string => !!id && snapshot.locations.some((row) => row.id === id && row.campaign_id === campaignId && (row.status === "known" || row.status === "visited"));
  const own = marks.filter((row) => ours(row.locationId));
  // The painting's subject: the map's own place; the flat known region — its first known place (as the region painter does).
  const subjectId = known(ref.anchorId) ? ref.anchorId : own.map((row) => row.locationId).sort().find(known) ?? null;
  if (!subjectId || !own.length) return record;
  // TOWN_SEED_1 Part 3: a seeded settlement is painted over its plan — the plan the client drew (its key), rebuilt here
  // from the records; records that moved on since the sketch paint nothing (the client's next key asks again)
  const water = value.water as "river" | "coast" | null;
  const seeded = ref.scale === "town" && ref.anchorId && process.env.FAL_KEY ? townPlanOf(snapshot, ref.anchorId, water) : null;
  const plan = seeded && ref.anchorId ? planOfKey(snapshot, ref.anchorId, key, water) : null;
  if (seeded && !plan) { log("town_plan_paint", { campaignId, map: mapRefKey(ref), key, ok: false, error: "stale_key" }); return record; }
  const flight = mapFlight(campaignId, ref, key);
  if (painting.has(flight)) return { ...record, status: "painting" };
  painting.add(flight);
  schedule(() => (plan ? paintPlanMap(campaignId, { ref, key, plan, subjectId, sketchPath })
    : paintMap(campaignId, { ref, key, marks: own, water, subjectId, sketchPath, sketch: { bytes, contentType: "image/png" } })).finally(() => painting.delete(flight)));
  return { ...record, status: "painting" };
}

/** The plan of a seeded settlement whose key is the one the client's sketch was drawn for: the water the client gave
 * first (a plan takes the water words only when its theme and its places give none), then the others. */
function planOfKey(snapshot: Awaited<ReturnType<typeof readCampaign>>, anchorId: string, key: string, water: "river" | "coast" | null): TownPlan | null {
  for (const each of [...new Set([water, null, "river", "coast"] as const)]) {
    const plan = townPlanOf(snapshot, anchorId, each);
    if (plan && mapKey({ scale: "town", anchorId, seed: "", terrain: [], marks: [], routes: [], plan }) === key) return plan;
  }
  return null;
}

/** TOWN_SEED_1 Part 3: a seeded settlement's painting (after the response) — the plan painted (plan-painter.ts), the
 * campaign's style and palette in words, stored as the map's base row; no detail pass. A failure leaves the plan's render.
 * MERGE_ROUND_2 decision 11: Seedream over the plan, the map twin (else the landscape) as the style picture; a painting
 * that fails the drift check fails its row (the reason in counts, its cost recorded) and the plan's render stays. */
async function paintPlanMap(campaignId: string, input: { ref: MapRef; key: string; plan: TownPlan; subjectId: string; sketchPath: string }) {
  const started = Date.now();
  const { ref, key } = input;
  const baseId = mapPictureId(campaignId, ref, key, "base");
  let created = false, costUsdMicros = 0, pictures: PicturesContext | null = null;
  await paintSlot();
  const waitedMs = Date.now() - started;
  try {
    pictures = await picturesContext(campaignId);
    const board = await picturesBoardOf(pictures);
    if (!capRemaining(board)) throw new Error("cap");
    const snapshot = await readCampaign(campaignId);
    if (!snapshot.timeline) throw new PersistenceError("conflict");
    const style = activeStyle(board);
    const look = style ? await styleLookOf(pictures, style).catch(() => null) : null;
    // decision 11: the style picture as image 2 — the map twin (a4.2), else the landscape
    const twin = style && look?.mapTwin ? await mapTwinOf(pictures, style.id) : null;
    const styleRef = twin ?? (style?.hasReference ? (await loadReferences(pictures, [style.id]))[0] ?? null : null);
    const prompt = planPaintPrompt({ plan: input.plan, styleWords: styleTextFor(board, snapshot.settings.values.visualStyle) || undefined, palette: paletteWords(look?.palette), styleImage: !!styleRef });
    const planRecord = planRecordOf(input.plan);
    const twoHands = { map: { scale: ref.scale, anchorId: ref.anchorId, key }, sketchPath: input.sketchPath, plan: { theme: input.plan.theme, size: input.plan.size }, styleImage: twin ? "map" : styleRef ? "landscape" : null, planRecord };
    // MASK_COMPOSITE_1 Part 2: a plan that changed in a part edits the town's last painting there; else painted whole
    if (await editPlanMap(pictures, board.pictures, { campaignId, ref, key, baseId, plan: input.plan, planRecord, timeline: snapshot.timeline, shot: { twoHands }, started, waitedMs })) return;
    await createPictureRow(pictures, { id: baseId, kind: "anchor", subjectKind: "location", subjectId: input.subjectId, composition: "region", timeline: snapshot.timeline, tier: "quality", trigger: "manual",
      model: PLAN_PAINTER.model, styleVersionId: style?.id ?? null, prompt, referenceIds: styleRef && style ? [style.id] : [],
      shot: { twoHands } });
    created = true;
    await updatePictureRow(pictures, { id: baseId, status: "generating" });
    const result = await paintTownPlan(process.env.FAL_KEY ?? "", { plan: input.plan, style: styleRef, prompt });
    costUsdMicros = result.priceUsdMicros;
    // the drift check gates the painting: a stop moved more than two cells (or the water lost, or a painting this
    // reader cannot measure) fails the row — the plan's render stays the map
    if (!result.drift?.pass) throw new Error(result.drift ? driftReason(result.drift) : "drift: the painting could not be read");
    const storagePath = pictureStoragePath(campaignId, baseId, result.contentType);
    await pictures.storage.put(storagePath, result.bytes, result.contentType);
    await updatePictureRow(pictures, { id: baseId, status: "ready", output: { storagePath, contentType: result.contentType, width: result.width, height: result.height, bytes: result.bytes.byteLength,
      sha256: pictures.sha256(result.bytes) }, costUsdMicros: result.priceUsdMicros, requestId: result.requestId, elapsedMs: Date.now() - started, model: result.model });
    log("town_plan_paint", { campaignId, map: mapRefKey(ref), key, pictureId: baseId, ok: true, ms: Date.now() - started, waitedMs, providerMs: result.elapsedMs,
      costUsdMicros: result.priceUsdMicros, theme: input.plan.theme, lots: input.plan.lots.length, endpoint: result.endpoint, styleImage: !!styleRef, drift: { moved: result.drift.moved, unclear: result.drift.unclear, waterIou: result.drift.water?.iou ?? null } });
  } catch (error) {
    const reason = reasonOf(error);
    if (created && pictures) await updatePictureRow(pictures, { id: baseId, status: "failed", error: reason, costUsdMicros, elapsedMs: Date.now() - started }).catch(() => {});
    log("town_plan_paint", { campaignId, map: mapRefKey(ref), key, ok: false, ms: Date.now() - started, waitedMs, error: reason });
  } finally {
    paintDone();
  }
}

/** MASK_COMPOSITE_1 Part 2: the words of a plan edit (the mask and the new plan's render carry the where and the what). */
export const PLAN_EDIT_WORDS = "the town's plan changed here: paint the new plot, street or ground as the new plan shows it, in the painting's own style, roofs and ground matching what is round it.";
export const PLAN_EDIT_EXTRA = "Image 3 is the town's new street plan, seen from straight above like the painting: inside the magenta area paint exactly what image 3 has there — its streets, plots and water.";
/** The town's last painting over a plan whose record is on its row (the newest ready one, a PNG), when the new plan
 * changed in a part (town-plan-edit.ts `editable`): edited by the changed tiles through the composite (Seedream 5.5, the
 * plan painter's brushwork, with the new plan's render as image 3) into this key's base row — a revision of the old row,
 * which stays as it was —, the composite gated by the drift check as a whole painting is. True when the edit was asked
 * (the row is ready, or failed with its reason and cost: the plan's render stays, as after any failed painting); false
 * when there is nothing to edit from, or the edit could not be asked — then the plan is painted whole. */
async function editPlanMap(pictures: PicturesContext, rows: readonly PublicPicture[], input: { campaignId: string; ref: MapRef; key: string; baseId: string; plan: TownPlan; planRecord: PlanRecord;
  timeline: Timeline; shot: Record<string, unknown>; started: number; waitedMs: number }): Promise<boolean> {
  const { ref, key } = input;
  const earlier = rows.filter((row) => row.status === "ready" && !row.hidden && row.id !== input.baseId && row.subjectKind === "location" && row.composition === "region" && row.model === PLAN_PAINTER.model)
    .sort((a, b) => (b.readyAt ?? b.createdAt).localeCompare(a.readyAt ?? a.createdAt)).slice(0, 6);
  let previous: { id: string; record: PlanRecord } | null = null;
  for (const row of earlier) {
    const full = await pictureOrNull(pictures, row.id).catch(() => null);
    const hands = full && isRecord(full.shot) && isRecord(full.shot.twoHands) ? full.shot.twoHands : null;
    if (!full || !hands || !isRecord(hands.map) || hands.map.scale !== "town" || hands.map.anchorId !== ref.anchorId || full.contentType !== "image/png") continue;
    const record = parsePlanRecord(hands.planRecord);
    if (record) { previous = { id: row.id, record }; break; }
  }
  if (!previous) return false;
  const edit = planEditMask(previous.record, input.planRecord, PLAN_PAINTER.px);
  if (!editable(edit)) return false;
  const structure = planStructure(input.plan);
  try {
    const result = await editPictureByMask(pictures, previous.id, encodePng(edit.mask), PLAN_EDIT_WORDS, { model: "seedream55", apiKey: process.env.FAL_KEY ?? "",
      row: { id: input.baseId, timeline: input.timeline, shot: input.shot }, extraReferences: [{ bytes: structure.png, contentType: "image/png" }], extra: PLAN_EDIT_EXTRA,
      accept: (image) => { const drift = planDrift(input.plan, image); if (!drift.pass) throw new Error(driftReason(drift)); } });
    if (result.status === "unchanged") return false;
    log("town_plan_paint", { campaignId: input.campaignId, map: mapRefKey(ref), key, pictureId: input.baseId, ok: result.status === "ready", edit: true, revisionOf: previous.id,
      ms: Date.now() - input.started, waitedMs: input.waitedMs, costUsdMicros: result.priceUsdMicros, tiles: { changed: edit.changedTiles, masked: edit.maskTiles }, lots: edit.lots,
      ...(result.status === "ready" ? { agreement: result.report.candidateAgreement, seam: result.seam } : { error: result.error }) });
    return true;
  } catch (error) {
    // the edit could not be asked (the old painting is not a PNG of the plan's size): painted whole
    log("town_plan_edit_skipped", { campaignId: input.campaignId, map: mapRefKey(ref), key, revisionOf: previous.id, error: reasonOf(error) });
    return false;
  }
}

/** The painting of a map (after the response): the sketch first, the map twin (else the landscape) second, the map
 * prompt with the palette words; Seedream first (decision 11), Sunburst the fallback. A town then gets its 2K detail pass. */
async function paintMap(campaignId: string, input: { ref: MapRef; key: string; marks: MapMark[]; water: "river" | "coast" | null; subjectId: string; sketchPath: string; sketch: FalReference }) {
  const started = Date.now();
  const { ref, key } = input;
  const flight = mapFlight(campaignId, ref, key);
  const baseId = mapPictureId(campaignId, ref, key, "base");
  let created = false, costUsdMicros = 0, pictures: PicturesContext | null = null;
  await paintSlot();
  const waitedMs = Date.now() - started;
  try {
    pictures = await picturesContext(campaignId);
    const board = await picturesBoardOf(pictures);
    if (!capRemaining(board)) throw new Error("cap");
    const [snapshot, live] = await Promise.all([readCampaign(campaignId), live2dContext(campaignId).then((ctx) => boardOf(ctx))]);
    if (!snapshot.timeline) throw new PersistenceError("conflict");
    const style = activeStyle(board);
    const look = style ? await styleLookOf(pictures, style).catch(() => null) : null;
    // a4.2: the map painter takes the map twin; a style without one — the landscape, as before
    const twin = style && look?.mapTwin ? await mapTwinOf(pictures, style.id) : null;
    const landscape = !twin && style?.hasReference ? (await loadReferences(pictures, [style.id]))[0] ?? null : null;
    const styleRef = twin ?? landscape;
    const styleImage = twin ? "map" as const : landscape ? "landscape" as const : null;
    const lookOf = (id: string) => { for (const map of live.regionMaps) { const row = map.prep?.places.find((place) => place.locationId === id); if (row?.look) return row.look; } return null; };
    const prompt = mapPaintPrompt({ scale: ref.scale, water: input.water, styleImage, palette: paletteWords(look?.palette),
      styleWords: styleTextFor(board, snapshot.settings.values.visualStyle) || "hand-painted fantasy map art, visible brushwork",
      marks: input.marks.map((row) => ({ thing: row.way ? WAY_OUT_THING : markThingWords({ placeKind: row.kind as PlaceKind | null, way: false, thing: row.thing }), look: row.way ? null : lookOf(row.locationId), x: row.x, y: row.y })) });
    const painters = paintersFor(PAINT_VIEW[ref.scale], painterKeys());
    if (!painters.length) throw new FalImageError("not_configured");
    await createPictureRow(pictures, { id: baseId, kind: "anchor", subjectKind: "location", subjectId: input.subjectId, composition: "region", timeline: snapshot.timeline, tier: "quality", trigger: "manual",
      model: PLACE_PAINTERS[painters[0]].model, styleVersionId: style?.id ?? null, prompt, referenceIds: style?.hasReference ? [style.id] : [],
      shot: { twoHands: { map: { scale: ref.scale, anchorId: ref.anchorId, key }, sketchPath: input.sketchPath, painters, styleImage } } });
    created = true;
    await updatePictureRow(pictures, { id: baseId, status: "generating" });
    const result = await paintWith(painters, { prompt: () => prompt, references: styleRef ? [input.sketch, styleRef] : [input.sketch] });
    costUsdMicros = result.priceUsdMicros;
    const storagePath = pictureStoragePath(campaignId, baseId, result.contentType);
    await pictures.storage.put(storagePath, result.bytes, result.contentType);
    // the town's detail pass counts as in flight from here, so a read between the two rows sees it coming
    if (ref.scale === "town") painting.add(`${flight}:detail`);
    await updatePictureRow(pictures, { id: baseId, status: "ready", output: { storagePath, contentType: result.contentType, width: result.width, height: result.height, bytes: result.bytes.byteLength,
      sha256: pictures.sha256(result.bytes) }, costUsdMicros, requestId: result.requestId, elapsedMs: Date.now() - started, model: result.model });
    log("two_hands_map_paint", { campaignId, map: mapRefKey(ref), key, pictureId: baseId, ok: true, ms: Date.now() - started, waitedMs, providerMs: result.elapsedMs, costUsdMicros,
      painter: result.painter, fallback: result.fallback, tried: result.tried, styleImage, palette: !!look, marks: input.marks.length });
    if (ref.scale === "town") await detailPass(pictures, campaignId, { ref, key, baseId, base: result, painters, styleVersionId: style?.id ?? null, subjectId: input.subjectId, timeline: snapshot.timeline })
      .finally(() => painting.delete(`${flight}:detail`));
  } catch (error) {
    const reason = reasonOf(error);
    if (created && pictures) await updatePictureRow(pictures, { id: baseId, status: "failed", error: reason, costUsdMicros, elapsedMs: Date.now() - started }).catch(() => {});
    log("two_hands_map_paint", { campaignId, map: mapRefKey(ref), key, ok: false, ms: Date.now() - started, waitedMs, error: reason });
  } finally {
    paintDone();
  }
}

/** Owner decision 6 (3C Part 3): a town's detail pass — the base painting alone at 2K, «add detail inside the lines;
 * move nothing». No ruler runs in the app: the pass's result is kept; the base stays on record (to revert, hide the
 * pass). A failed pass leaves the base painting and says nothing. Never throws. */
async function detailPass(pictures: PicturesContext, campaignId: string, input: { ref: MapRef; key: string; baseId: string; base: Painted; painters: PainterId[]; styleVersionId: string | null; subjectId: string; timeline: Timeline }) {
  const started = Date.now();
  const detailId = mapPictureId(campaignId, input.ref, input.key, "detail");
  let created = false;
  try {
    if (!capRemaining(await picturesBoardOf(pictures))) return;
    await createPictureRow(pictures, { id: detailId, kind: "anchor", subjectKind: "location", subjectId: input.subjectId, composition: "region", timeline: input.timeline, tier: "quality", trigger: "redraw",
      model: PLACE_PAINTERS[input.painters[0]].model, styleVersionId: input.styleVersionId, prompt: MAP_DETAIL_PROMPT, referenceIds: [input.baseId],
      shot: { twoHands: { map: { scale: input.ref.scale, anchorId: input.ref.anchorId, key: input.key }, detailOf: input.baseId, painters: input.painters } } });
    created = true;
    await updatePictureRow(pictures, { id: detailId, status: "generating" });
    const result = await paintWith(input.painters, { prompt: () => MAP_DETAIL_PROMPT, references: [{ bytes: input.base.bytes, contentType: input.base.contentType }], resolution: "2K" });
    const storagePath = pictureStoragePath(campaignId, detailId, result.contentType);
    await pictures.storage.put(storagePath, result.bytes, result.contentType);
    await updatePictureRow(pictures, { id: detailId, status: "ready", output: { storagePath, contentType: result.contentType, width: result.width, height: result.height, bytes: result.bytes.byteLength,
      sha256: pictures.sha256(result.bytes) }, costUsdMicros: result.priceUsdMicros, requestId: result.requestId, elapsedMs: Date.now() - started, model: result.model });
    log("two_hands_map_detail", { campaignId, map: mapRefKey(input.ref), key: input.key, pictureId: detailId, base: input.baseId, ok: true, ms: Date.now() - started, costUsdMicros: result.priceUsdMicros,
      painter: result.painter, fallback: result.fallback });
  } catch (error) {
    const reason = reasonOf(error);
    if (created) await updatePictureRow(pictures, { id: detailId, status: "failed", error: reason, elapsedMs: Date.now() - started }).catch(() => {});
    log("two_hands_map_detail", { campaignId, map: mapRefKey(input.ref), key: input.key, base: input.baseId, ok: false, ms: Date.now() - started, error: reason });
  }
}
