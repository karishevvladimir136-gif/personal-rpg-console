import { performBootstrap } from "@/lib/server/adventure-bootstrap";
import { parseBootstrapCommand } from "@/lib/adventures/bootstrap-validation";
import { adventureError } from "@/lib/server/adventures";
import { startNewCampaignPictures } from "@/lib/server/media/pictures-store";
import { readWriteRequest } from "@/lib/persistence/http-policy";
import { errorResponse, publicJson } from "@/lib/persistence/route-response";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(request: Request) {
  try {
    const command = parseBootstrapCommand(await readWriteRequest(request));
    const result = await performBootstrap(command);
    // MERGE_ROUND_1 item 4: a campaign created from a world starts with frames «on request» (once; never overwrites a save)
    if (command.action === "creation.commit" && result && typeof result === "object" && "campaignId" in result && typeof result.campaignId === "string")
      await startNewCampaignPictures(result.campaignId);
    return publicJson(result);
  } catch (cause) {
    return errorResponse(adventureError(cause));
  }
}
