import { notFound } from "next/navigation";
import { GlHost } from "@/components/live2d/engine/gl-host";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { coastSceneStates, paintedSceneStates, sceneGlStates, shapeGalleryStates, threeCSceneStates } from "@/components/live2d/engine/scene-states";

/** ENGINE_2D_1 Part 2: a scene on our own WebGL2 renderer, two ways — (a) the painting with our light layer, (b) the
 * place composed from the records. Behind LIVE2D_ENGINE_PREVIEW=1. ?variant=a|b&state=mine-day-clear..hall-night-rain&lang=ru|en (&set=shapes: the ENGINE_2D_2 shape gallery) */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "en" ? "en" : "ru";
  const variant = query.variant === "b" ? "b" : "a";
  // ENGINE_2D_2: ?set=shapes — every shape word drawn once (scene (b) only: the gallery has no painting).
  const gallery = query.set === "shapes";
  // ENGINE_2D_2 Part 3: ?set=painted&model=nano|flux[&only=day-clear] — scene (a) over the paintings made from the sketches.
  const painted = query.set === "painted" ? (query.model === "flux" ? "flux" : "nano") : null;
  // ENGINE_2D_3A: ?set=coast — the fresh coast campaign's six places, (a) over their paintings, (b) composed.
  const coast = query.set === "coast";
  // ENGINE_2D_3C: ?set=3c[&tw=day-clear|night-rain] — every candidate painting of the five places, (a) on top (hotspots placed by the ruler).
  const threeC = query.set === "3c" ? (query.tw === "night-rain" ? "night-rain" : "day-clear") : null;
  const states = gallery ? shapeGalleryStates(language) : painted ? paintedSceneStates(language, painted, query.only ?? null) : coast ? coastSceneStates(language, true)
    : threeC ? threeCSceneStates(language, threeC) : sceneGlStates(language);
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  const ru = language === "ru";
  const link = (v: "a" | "b") => `/preview/live2d/scene-gl?variant=${v}&state=${states[initial].id}${language === "en" ? "&lang=en" : ""}${gallery ? "&set=shapes" : ""}${painted ? `&set=painted&model=${painted}` : ""}${coast ? "&set=coast" : ""}${threeC ? `&set=3c&tw=${threeC}` : ""}`;
  return (
    <GlHost variant={variant} states={states} initial={initial}
      links={[{ href: link("a"), label: ru ? "(a) картина + свет" : "(a) painting + light", current: variant === "a" }, { href: link("b"), label: ru ? "(b) процедурная сцена" : "(b) procedural scene", current: variant === "b" }]}
      heading={ru ? "Сцена · свой WebGL2" : "Scene · our WebGL2"}
      note={ru ? "Состояние из записей; клик по точке возвращает её намерение." : "State from the records; a click on a hotspot returns its intent."} />
  );
}
