import { notFound } from "next/navigation";
import { GlHost } from "@/components/live2d/engine/gl-host";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { coastRegionStates, regionGlStates } from "@/components/live2d/engine/region-states";

/** ENGINE_2D_1 Part 3 (+ Amendment 1): the region map and a settlement's map at town scale on our own WebGL2 renderer.
 * Behind LIVE2D_ENGINE_PREVIEW=1. ?state=region|region-road|town-reach|town-greywater&lang=ru|en (&set=coast: coast-region|coast-town-gullhaven|coast-town-hollow) */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "en" ? "en" : "ru";
  // ENGINE_2D_3A: ?set=coast — the fresh coast campaign's region and its two settlements.
  const states = query.set === "coast" ? coastRegionStates(language) : regionGlStates(language);
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  const ru = language === "ru";
  return (
    <GlHost states={states} initial={initial}
      heading={ru ? "Карта края · свой WebGL2" : "Region map · our WebGL2"}
      note={ru ? "Метки и пути — записи; земля между ними — выдумка рендера. Клик по месту возвращает «Идём в…»." : "Marks and routes are records; the land between is the renderer's invention. A click on a place returns «We go to…»."} />
  );
}
