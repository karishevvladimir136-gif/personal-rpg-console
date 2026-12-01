import { existsSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { EnginePreview } from "@/components/live2d/engine/engine-preview";
import { enginePreviewEnabled, enginePreviewStates } from "@/components/live2d/engine/preview-states";

/** ENGINE_2D_0 Parts A and B: the battle map drawn by a game engine's web export (static files beside the
 * React /preview/live2d/battle), fed the same synthetic records. Behind LIVE2D_ENGINE_PREVIEW=1.
 * ?renderer=godot|summer&state=ford-1..lair-3&lang=ru|en */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const renderer = query.renderer === "summer" ? "summer" : "godot";
  const language = query.lang === "en" ? "en" : "ru";
  const states = enginePreviewStates(language);
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  const dir = renderer === "summer" ? "engine-summer" : "engine-godot";
  const built = existsSync(path.join(process.cwd(), "public", "preview", "live2d", dir, "index.html"));
  const ru = language === "ru";
  return (
    <EnginePreview renderer={renderer} states={states} initial={initial} frameSrc={built ? `/preview/live2d/${dir}/index.html` : null}
      heading={renderer === "summer" ? (ru ? "Карта боя · Summer Engine" : "Battle map · Summer Engine") : (ru ? "Карта боя · Godot 4.7.2" : "Battle map · Godot 4.7.2")}
      note={ru ? "Состояние приходит со страницы; клик по законной клетке возвращает намерение." : "State comes from the page; a click on a legal cell returns the intent."}
      missing={ru ? `Сборки нет: scripts/engine/export-${renderer}.sh` : `No build: scripts/engine/export-${renderer}.sh`} />
  );
}
