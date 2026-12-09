import { after } from "next/server";
import { readWriteRequest } from "@/lib/persistence/http-policy";
import { errorResponse, publicJson } from "@/lib/persistence/route-response";
import { exactKeys } from "@/lib/visual-frame/real-frame";
import { PersistenceError } from "@/lib/server/errors";
import { readWorldView, worldAction } from "@/lib/world/server/service";

// WORLD_1: the campaign's world — GET the public projection of the world sheet and where its build stands (never the
// DM's side of it), POST the owner's «Build the world». The build (one to three DM-model requests) runs after the
// response; the game never waits for it.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 600;
type Context = { params: Promise<{ campaignId: string }> };

const schedule = (work: () => Promise<void>) => after(() => work().catch((error) => console.error(JSON.stringify({ event: "world_sheet_job_failed", message: String((error as Error)?.message ?? error).slice(0, 200) }))));

export async function GET(_request: Request, context: Context) {
  try {
    return publicJson(await readWorldView((await context.params).campaignId));
  } catch (cause) {
    return errorResponse(cause);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { campaignId } = await context.params;
    const value = await readWriteRequest(request);
    if (!exactKeys(value, ["action"]) || typeof value.action !== "string") throw new PersistenceError("validation");
    return publicJson(await worldAction(campaignId, value.action, schedule));
  } catch (cause) {
    return errorResponse(cause);
  }
}
