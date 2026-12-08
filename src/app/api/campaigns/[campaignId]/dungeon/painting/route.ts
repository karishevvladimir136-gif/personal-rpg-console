import { errorResponse, publicJson } from "@/lib/persistence/route-response";
import { paintDungeonLevel, readDungeonPainting } from "@/lib/live2d/dungeon/server/painting";

// DUNGEON_1 Part 3: the level's painting, cut on the server to the cells the party knows (GET ?location=, PNG; 204 when
// there is none yet — the map is drawn on the canvas), and the ask to paint it (POST ?location=, opt-in on the server).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ campaignId: string }> };
const locationOf = (request: Request) => {
  const value = new URL(request.url).searchParams.get("location");
  return value && value.length <= 80 ? value : null;
};

export async function GET(request: Request, context: Context) {
  try {
    const location = locationOf(request);
    const png = location ? await readDungeonPainting((await context.params).campaignId, location) : null;
    if (!png) return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    return new Response(Buffer.from(png), { headers: { "content-type": "image/png", "cache-control": "no-store" } });
  } catch (cause) {
    return errorResponse(cause);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const location = locationOf(request);
    return publicJson(location ? await paintDungeonLevel((await context.params).campaignId, location) : { status: "none" });
  } catch (cause) {
    return errorResponse(cause);
  }
}
