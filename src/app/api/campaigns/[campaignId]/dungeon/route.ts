import { errorResponse, publicJson } from "@/lib/persistence/route-response";
import { readDungeonView } from "@/lib/live2d/dungeon/server/view";

// DUNGEON_1 Part 1: the party's view of the dungeon (GET ?location=<the party's place>&lang=ru|en). Only what the
// party has seen leaves the server: a cell never seen is a blank, a foe out of the light is not there.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ campaignId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const url = new URL(request.url);
    const location = url.searchParams.get("location");
    return publicJson(await readDungeonView((await context.params).campaignId, location && location.length <= 80 ? location : null, url.searchParams.get("lang") === "ru" ? "ru" : "en"));
  } catch (cause) {
    return errorResponse(cause);
  }
}
