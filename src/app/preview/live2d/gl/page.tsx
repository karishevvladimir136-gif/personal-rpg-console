import { notFound } from "next/navigation";
import { EnginePreview } from "@/components/live2d/engine/engine-preview";
import { enginePreviewEnabled, enginePreviewStates } from "@/components/live2d/engine/preview-states";

/** ENGINE_2D_0 Part C: the same battle map on our own WebGL2 renderer (src/lib/live2d-gl), in the page, no engine.
 * Behind LIVE2D_ENGINE_PREVIEW=1. ?state=ford-1..lair-3&lang=ru|en (&tiles=1: ENGINE_2D_2's tile library for the materials) */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "en" ? "en" : "ru";
  const states = enginePreviewStates(language, query.tiles === "1");
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  const ru = language === "ru";
  return (
    <EnginePreview renderer="gl" states={states} initial={initial} frameSrc={null} missing=""
      heading={ru ? "Карта боя · свой WebGL2" : "Battle map · our WebGL2"}
      note={ru ? "Процедурные пиксели без движка и спрайтов; клик по законной клетке возвращает намерение." : "Procedural pixels, no engine, no sprites; a click on a legal cell returns the intent."} />
  );
}
