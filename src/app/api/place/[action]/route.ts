import { after } from "next/server";
import { readWriteRequest } from "@/lib/persistence/http-policy";
import { errorResponse, publicJson } from "@/lib/persistence/route-response";
import { isUuid } from "@/lib/persistence/validation";
import { PersistenceError } from "@/lib/server/errors";
import type { Schedule } from "@/lib/server/media/pictures-service";
import { adoptPatch, mapStatus, patchPlace, placePicture, preparePlace, settlePlace, sketchMap, sketchPlace } from "@/lib/server/media/paint-place";
import { activeStyleReference, readStyleLook, saveStyleLook } from "@/lib/server/media/style-look";
import { pinPlace, runPinPass } from "@/lib/server/media/place-pins";

// TWO_HANDS_1 Part 2: the place lifecycle's doors (src/lib/server/media/paint-place.ts) — POST only, same origin, the
// owner's campaign: `prepare` (the sheet of a known place ahead of the party), `sketch` (the client's sketch: the hotspots
// on record, the painting asked for, painted after the response), `settle` (a moved-on sheet: the repaint rule decides),
// `patch` (the changed things repainted on the old painting), `adopt` (the client's paste-back of the patch). The answer carries the place's lifecycle step; never a prompt or a key. GET `picture`: a place's painting
// served from this origin (the renderer draws it as a WebGL texture; a redirect to the storage host would taint it).
// MERGE_PLAY_2 a6: `map` (a map's painting record for the key of its sketch) and `map-sketch` (the client's sketch of
// the region or a town; the painting after the response). a4: GET `look` (the style's palette, the reference's mean
// saturation and value, whether the map twin exists — numbers only), GET `style` (the style reference's pixels, same
// origin, for the browser to compute a missing palette once), POST `look` (that palette, kept once).
// MAPS_2 Part 1: `pins` (the pins pass over the place's current painting — run once per painting, its answer kept on the
// painting's row; a painting from before the stage gets it the first time the game screen shows it); an adopted patch is
// a new painting: its pass runs after the response.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 240;
type Context = { params: Promise<{ action: string }> };

const schedule: Schedule = (work) => after(() => work().catch((error) => console.error(JSON.stringify({ event: "two_hands_job_failed", message: String((error as Error)?.message ?? error).slice(0, 200) }))));
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const pixels = (picture: { bytes: Uint8Array; contentType: string }) =>
  new Response(new Uint8Array(picture.bytes), { status: 200, headers: { "Content-Type": picture.contentType, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });

export async function GET(request: Request, context: Context) {
  try {
    const { action } = await context.params;
    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId");
    if (!isUuid(campaignId)) throw new PersistenceError("validation");
    switch (action) {
      case "picture": {
        const pictureId = url.searchParams.get("pictureId");
        if (!isUuid(pictureId)) throw new PersistenceError("validation");
        return pixels(await placePicture(campaignId, pictureId));
      }
      case "look": return publicJson(await readStyleLook(campaignId));
      case "style": return pixels(await activeStyleReference(campaignId));
      default: throw new PersistenceError("not_found");
    }
  } catch (cause) {
    return errorResponse(cause);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { action } = await context.params;
    const value = await readWriteRequest(request);
    if (!isRecord(value) || !isUuid(value.campaignId) || !isRecord(value.input)) throw new PersistenceError("validation");
    switch (action) {
      case "prepare": return publicJson(await preparePlace(value.campaignId, value.input));
      case "sketch": return publicJson(await sketchPlace(value.campaignId, value.input, schedule));
      case "settle": return publicJson(await settlePlace(value.campaignId, value.input));
      case "patch": return publicJson(await patchPlace(value.campaignId, value.input));
      case "adopt": {
        const adopted = await adoptPatch(value.campaignId, value.input);
        const campaignId = value.campaignId, locationId = isRecord(value.input) ? value.input.locationId : null;
        if (adopted.status === "adopted" && isUuid(locationId)) schedule(() => runPinPass(campaignId, locationId).then(() => {}));
        return publicJson(adopted);
      }
      case "pins": return publicJson(await pinPlace(value.campaignId, value.input));
      case "map": return publicJson(await mapStatus(value.campaignId, value.input));
      case "map-sketch": return publicJson(await sketchMap(value.campaignId, value.input, schedule));
      case "look": return publicJson(await saveStyleLook(value.campaignId, value.input));
      default: throw new PersistenceError("not_found");
    }
  } catch (cause) {
    return errorResponse(cause);
  }
}
