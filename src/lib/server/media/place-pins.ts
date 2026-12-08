import "server-only";
import { readCampaign } from "../repository";
import { PersistenceError } from "../errors";
import { isUuid } from "../../persistence/validation";
import { anthropicApiKey } from "../anthropic-endpoint";
import { sceneOf } from "../../live2d/contracts";
import { poiCandidates } from "../../live2d/scene";
import { locatePins } from "../../live2d/server/vision";
import { boardOf, live2dContext } from "../../live2d/server/store";
import { pinPassOf, pinTargets, PINS_MODEL, type PinPass } from "../../live2d/pins";
import { privatePicture, reviewPictureRow } from "../../visual-frame/picture-job";
import { picturesContext } from "./pictures-store";

// MAPS_2 Part 1 (PINS), the server half of src/lib/live2d/pins.ts: after a place's painting lands (paint-place.ts paint,
// adopt), and once for a painting from before this stage when the game screen first shows it (POST /api/place/pins), one
// Haiku call locates each hotspot in the painting by its name and record line; the answer is stored on the painting's own
// picture row (its review, set once: once per painting version; a repaint is a new row). A pass that could not run (no
// key, a failed call) stores nothing — the pins stay on the sketch and the next showing may ask again. Never a prompt,
// a key or the picture's bytes in an answer: the pass itself only (keys, points, confidences, cost).

const log = (event: string, data: Record<string, unknown>) => console.info(JSON.stringify({ event, ...data }));
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** A pass in flight for a painting: a second ask joins it. */
const running = new Map<string, Promise<PinsAnswer>>();

export type PinsAnswer = { status: "pinned" | "existing" | "none" | "failed"; locationId: string; pictureId: string | null; pass: PinPass | null };

/** The door: `{ locationId }` — the pass over the place's current painting, run once. */
export async function pinPlace(campaignId: string, value: unknown): Promise<PinsAnswer> {
  if (!isRecord(value) || !isUuid(value.locationId)) throw new PersistenceError("validation");
  return runPinPass(campaignId, value.locationId);
}

export async function runPinPass(campaignId: string, locationId: string): Promise<PinsAnswer> {
  const ctx = await live2dContext(campaignId);
  const scene = sceneOf(await boardOf(ctx), locationId);
  if (!scene?.pictureId || (scene.status !== "checked" && scene.status !== "flagged" && scene.status !== "draft")) return { status: "none", locationId, pictureId: null, pass: null };
  const pictureId = scene.pictureId;
  const join = running.get(pictureId);
  if (join) return join;
  const work = passOnce(campaignId, locationId, pictureId).finally(() => running.delete(pictureId));
  running.set(pictureId, work);
  return work;
}

async function passOnce(campaignId: string, locationId: string, pictureId: string): Promise<PinsAnswer> {
  const started = Date.now();
  const pictures = await picturesContext(campaignId);
  const painting = await privatePicture(pictures, pictureId);
  if (painting.review?.pins) return { status: "existing", locationId, pictureId, pass: painting.review.pins };
  if (painting.status !== "ready" || !painting.storagePath || painting.review) return { status: "none", locationId, pictureId, pass: null };
  const ctx = await live2dContext(campaignId);
  const scene = sceneOf(await boardOf(ctx), locationId);
  const snapshot = await readCampaign(campaignId);
  const place = snapshot.locations.find((row) => row.id === locationId && row.campaign_id === campaignId);
  if (!scene || !place) throw new PersistenceError("not_found");
  const candidates = poiCandidates(scene.sheet, snapshot, locationId, null);
  const image = pinTargets(candidates).length ? await pictures.storage.get(painting.storagePath) : null;
  const located = image ? await locatePins(anthropicApiKey(), candidates, place.name, image) : { found: [], missed: [], asked: [], usage: null, costUsdMicros: 0, elapsedMs: 0, error: pinTargets(candidates).length ? "no pixels" : null };
  log("maps2_pins", { campaignId, locationId, pictureId, asked: located.asked.length, found: located.found.length, ms: Date.now() - started, modelMs: located.elapsedMs, costUsdMicros: located.costUsdMicros, usage: located.usage, error: located.error });
  if (located.error) return { status: "failed", locationId, pictureId, pass: null };
  const pass = pinPassOf({ pictureId, model: PINS_MODEL, at: new Date().toISOString(), found: located.found, missed: located.missed, costUsdMicros: located.costUsdMicros });
  try {
    await reviewPictureRow(pictures, { id: pictureId, review: { ok: true, problems: [], redrawId: null, gaze: [], checkedAt: pass.at, pins: pass } });
  } catch {
    // another process stored its pass first (the review is set once): that one stands
    const again = await privatePicture(pictures, pictureId).catch(() => null);
    if (again?.review?.pins) return { status: "existing", locationId, pictureId, pass: again.review.pins };
    return { status: "failed", locationId, pictureId, pass: null };
  }
  return { status: "pinned", locationId, pictureId, pass };
}
