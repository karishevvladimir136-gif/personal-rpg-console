import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { MINE_WALK, mineWalkState } from "@/lib/live2d/dungeon/mine-walk";
import { MINE_IDS } from "@/lib/live2d/dungeon/mine-fixture";
import { cutPainting } from "@/lib/live2d/dungeon/server/paint";

// DUNGEON_1 Part 4: the synthetic mine's Part 3 painting of a level, cut on the server to what the party knows after a
// turn of the walk (GET ?depth=1|2|3&turn=1..20; 204 when there is none). Behind LIVE2D_ENGINE_PREVIEW=1.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!enginePreviewEnabled()) return new Response(null, { status: 404 });
  const url = new URL(request.url);
  const depth = ["1", "2", "3"].includes(url.searchParams.get("depth") ?? "") ? Number(url.searchParams.get("depth")) : 0;
  const turn = Math.min(MINE_WALK.length, Math.max(1, Number(url.searchParams.get("turn")) || 1));
  const file = path.join(process.cwd(), "docs", "runs", "dungeon-1", "paint", `level-${depth}-painting.png`);
  if (!depth || !existsSync(file)) return new Response(null, { status: 204 });
  const id = [MINE_IDS.level1, MINE_IDS.level2, MINE_IDS.level3][depth - 1];
  const state = mineWalkState(MINE_WALK.slice(0, turn));
  const level = state.levels[id], exploration = state.explorations[id];
  const png = level && exploration ? cutPainting(new Uint8Array(readFileSync(file)), level, exploration) : null;
  if (!png) return new Response(null, { status: 204 });
  return new Response(Buffer.from(png), { headers: { "content-type": "image/png", "cache-control": "no-store" } });
}
