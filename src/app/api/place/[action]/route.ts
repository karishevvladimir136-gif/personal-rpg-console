import { after } from "next/server";
import { readWriteRequest } from "@/lib/persistence/http-policy";
import { errorResponse, publicJson } from "@/lib/persistence/route-response";
import { isUuid } from "@/lib/persistence/validation";
import { PersistenceError } from "@/lib/server/errors";
import type { Schedule } from "@/lib/server/media/pictures-service";
import { adoptPatch, patchPlace, placePicture, preparePlace, settlePlace, sketchPlace } from "@/lib/server/media/paint-place";

// TWO_HANDS_1 Part 2: the place lifecycle's doors (src/lib/server/media/paint-place.ts) — POST only, same origin, the
// owner's campaign: `prepare` (the sheet of a known place ahead of the party), `sketch` (the client's sketch: the hotspots
// on record, the painting asked for, painted after the response), `settle` (a moved-on sheet: the repaint rule decides),
// `patch` (the changed things repainted on the old painting), `adopt` (the client's paste-back of the patch). The answer carries the place's lifecycle step; never a prompt or a key. GET `picture`: a place's painting
// served from this origin (the renderer draws it as a WebGL texture; a redirect to the storage host would taint it).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 240;
type Context = { params: Promise<{ action: string }> };

const schedule: Schedule = (work) => after(() => work().catch((error) => console.error(JSON.stringify({ event: "two_hands_job_failed", message: String((error as Error)?.message ?? error).slice(0, 200) }))));
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export async function GET(request: Request, context: Context) {
  try {
    if ((await context.params).action !== "picture") throw new PersistenceError("not_found");
    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId"), pictureId = url.searchParams.get("pictureId");
    if (!isUuid(campaignId) || !isUuid(pictureId)) throw new PersistenceError("validation");
    const picture = await placePicture(campaignId, pictureId);
    return new Response(new Uint8Array(picture.bytes), { status: 200, headers: { "Content-Type": picture.contentType, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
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
      case "adopt": return publicJson(await adoptPatch(value.campaignId, value.input));
      default: throw new PersistenceError("not_found");
    }
  } catch (cause) {
    return errorResponse(cause);
  }
}
