import { readOpeningHourFor } from "@/lib/server/opening-hour";
import { readWriteRequest } from "@/lib/persistence/http-policy";
import { errorResponse, publicJson } from "@/lib/persistence/route-response";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ campaignId: string }> };
/** WIZARD_POLISH_1 item 5: the opening's hour when its words name none (one Haiku call). */
export async function POST(request: Request, context: Context) {
  try { return publicJson(await readOpeningHourFor((await context.params).campaignId, await readWriteRequest(request))); }
  catch (error) { return errorResponse(error); }
}
