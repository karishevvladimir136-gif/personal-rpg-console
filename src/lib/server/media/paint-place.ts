import "server-only";
import { readCampaign } from "../repository";
import { readPlay, readWorldClock } from "../gameplay-service";
import { PersistenceError } from "../errors";
import { isUuid } from "../../persistence/validation";
import { anthropicApiKey } from "../anthropic-endpoint";
import { sceneOf, type SceneSheet } from "../../live2d/contracts";
import { fallbackSheet, joinConcurrentPrepare, poiCandidates, sheetSourceOf } from "../../live2d/scene";
import { buildSheet } from "../../live2d/server/vision";
import { boardOf, live2dContext, replacePois, saveScene, updateScene } from "../../live2d/server/store";
import { lifecycleKey, placePaintPrompt } from "../../live2d/engine/lifecycle";
import { timeOfDay } from "../../visual-frame/prompt-compiler";
import { activeStyle, capRemaining, styleTextFor } from "../../visual-frame/pictures";
import { FalImageError, generateFalImage, sniffImage, type FalImageModelId, type FalReference } from "../../visual-frame/fal-image";
import { boardOf as picturesBoardOf, createPictureRow, decodeDataUrl, loadReferences, pictureStoragePath, picturesContext, privatePicture, updatePictureRow } from "./pictures-store";
import type { Schedule } from "./pictures-service";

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

export const PAINT_MODEL: FalImageModelId = "fal-ai/nano-banana-pro";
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
    here ? readPlay(campaignId).then((play) => play.configuration?.presentEntityIds ?? null).catch(() => null) : Promise.resolve(null),
    readWorldClock(campaignId).catch(() => ({ worldMinutes: null })),
  ]);
  const source = sheetSourceOf(snapshot, locationId, { presentIds: present ?? undefined, timeOfDay: timeOfDay(clock.worldMinutes) });
  if (!source) throw new PersistenceError("not_found");
  const built = await buildSheet(anthropicApiKey(), source);
  const sheet: SceneSheet = built.sheet ?? fallbackSheet(source);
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

/** The painting over a sketch (after the response): Nano Banana Pro edit, the sketch first and the style reference second. */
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
    const prompt = placePaintPrompt({ placeName: place.name, sheet: input.sheet, positions: input.positions,
      styleWords: styleTextFor(board, snapshot.settings.values.visualStyle) || "hand-painted fantasy scene art, visible brushwork", hasStyleImage: styleRefs.length > 0 });
    pictureId = crypto.randomUUID();
    await createPictureRow(pictures, {
      id: pictureId, kind: "anchor", subjectKind: "location", subjectId: locationId, composition: "scene", timeline: snapshot.timeline, tier: "quality", trigger: "manual",
      model: PAINT_MODEL, styleVersionId: style?.id ?? null, shot: { twoHands: { sheetRevision: revision, sketchPath: input.sketchPath } }, prompt,
      referenceIds: styleRefs.length && style ? [style.id] : [],
    });
    await updatePictureRow(pictures, { id: pictureId, status: "generating" });
    const result = await generateFalImage(process.env.FAL_KEY ?? "", { model: PAINT_MODEL, prompt, size: "landscape_16_9", format: "jpeg", references: [input.sketch, ...styleRefs] });
    costUsdMicros = result.priceUsdMicros;
    const storagePath = pictureStoragePath(campaignId, pictureId, result.contentType);
    await pictures.storage.put(storagePath, result.bytes, result.contentType);
    await updatePictureRow(pictures, { id: pictureId, status: "ready", output: { storagePath, contentType: result.contentType, width: result.width, height: result.height, bytes: result.bytes.byteLength,
      sha256: pictures.sha256(result.bytes) }, costUsdMicros, requestId: result.requestId, elapsedMs: Date.now() - started, model: result.model });
    // The painting belongs to the sheet revision it was made from; a sheet that moved on meanwhile keeps its own stage.
    const now = sceneOf(await boardOf(ctx), locationId);
    if (now && now.revision === revision) await updateScene(ctx, { locationId, status: "checked", pictureId, error: null });
    log("two_hands_paint", { campaignId, locationId, revision, pictureId, ok: true, ms: Date.now() - started, waitedMs, providerMs: result.elapsedMs, endpoint: result.endpoint, references: 1 + styleRefs.length, costUsdMicros, stale: !now || now.revision !== revision });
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

/** A sheet that moved on after its painting, whose change needs no repaint (the repaint rule): the painting stands. */
export async function settlePlace(campaignId: string, value: unknown) {
  if (!isRecord(value) || !isUuid(value.locationId) || !Number.isSafeInteger(value.revision)) throw new PersistenceError("validation");
  const ctx = await live2dContext(campaignId);
  const scene = sceneOf(await boardOf(ctx), value.locationId);
  if (!scene) throw new PersistenceError("not_found");
  if (scene.revision !== value.revision || !scene.pictureId || scene.status !== "draft") return { status: "stale" as const, locationId: value.locationId, revision: scene.revision };
  await updateScene(ctx, { locationId: value.locationId, status: "checked", pictureId: scene.pictureId, error: null });
  return { status: "settled" as const, locationId: value.locationId, revision: scene.revision };
}

/** A place's painting (a ready «scene» picture of one of this campaign's places), its bytes for the same-origin GET. */
export async function placePicture(campaignId: string, pictureId: string) {
  const pictures = await picturesContext(campaignId);
  const row = await privatePicture(pictures, pictureId);
  if (row.status !== "ready" || !row.storagePath || row.subjectKind !== "location" || row.composition !== "scene" || row.hidden) throw new PersistenceError("not_found");
  const object = await pictures.storage.get(row.storagePath);
  if (!object) throw new PersistenceError("not_found");
  return object;
}
