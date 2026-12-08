import { existsSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { DungeonPreview } from "@/components/live2d/dungeon/dungeon-preview";
import { MINE_WALK, runMineWalk } from "@/lib/live2d/dungeon/mine-walk";
import { MINE_IDS } from "@/lib/live2d/dungeon/mine-fixture";

/** DUNGEON_1 Part 4: the synthetic three-level mine (Greywater's seed) at any turn of the 20-turn scripted walk — the
 * payload the party would get, drawn by the Map tab's dungeon map. Behind LIVE2D_ENGINE_PREVIEW=1. Sample records only.
 * ?turn=1..20&lang=en|ru&level=1|2|3 (a remembered level's tab open)&paint=1 (the Part 3 paintings, fog-cut on the server) */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "ru" ? "ru" : "en";
  const turn = Math.min(MINE_WALK.length, Math.max(1, Number(query.turn) || 1));
  const record = runMineWalk(language).find((row) => row.turn === turn)!;
  const level = ({ "1": MINE_IDS.level1, "2": MINE_IDS.level2, "3": MINE_IDS.level3 } as Record<string, string>)[query.level ?? ""] ?? null;
  const painted = query.paint === "1" ? [1, 2, 3].filter((depth) => existsSync(path.join(process.cwd(), "docs", "runs", "dungeon-1", "paint", `level-${depth}-painting.png`))) : [];
  return <DungeonPreview record={record} turns={MINE_WALK.length} initialLevel={level} painted={painted}
    levelIds={{ [MINE_IDS.level1]: 1, [MINE_IDS.level2]: 2, [MINE_IDS.level3]: 3 }} />;
}
