import { existsSync } from "node:fs";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { EnginePreview } from "@/components/live2d/engine/engine-preview";
import { fightRounds, type Fight } from "@/lib/ui/preview/live2d-battle-fixture";

/** ENGINE_2D_0: the battle map drawn by a Godot web export in an iframe, beside the React `/preview/live2d/battle`.
 * Behind a flag (LIVE2D_ENGINE_PREVIEW=1); synthetic fights only. ?fight=ford|lair&round=N&lang=en|ru&build=godot|summer
 * (build: the stock Godot export, or the same project exported with Summer's template — Part B). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams; // first: the page renders per request, so the flag is read at run time
  if (process.env.LIVE2D_ENGINE_PREVIEW !== "1") notFound();
  const fight: Fight = query.fight === "lair" ? "lair" : "ford";
  const round = Math.min(fightRounds(fight), Math.max(1, Number(query.round) || 1));
  const build = query.build === "summer" ? "summer" : "godot";
  const built = existsSync(join(process.cwd(), "public", "preview", "live2d", "engine", build === "summer" ? "summer" : "build", "index.html"));
  return <EnginePreview fight={fight} round={round} lang={query.lang === "en" ? "en" : "ru"} build={build} built={built} />;
}
