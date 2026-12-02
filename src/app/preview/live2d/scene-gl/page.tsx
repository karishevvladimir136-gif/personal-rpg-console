import { notFound } from "next/navigation";
import { GlHost } from "@/components/live2d/engine/gl-host";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { coastSceneStates, paintedSceneStates, sceneGlStates, shapeGalleryStates, threeCSceneStates } from "@/components/live2d/engine/scene-states";
import { PREVIEW_REFERENCE, previewGrade } from "@/components/live2d/engine/preview-look";
import { withGrade } from "@/lib/live2d/engine/grade";

/** ENGINE_2D_1 Part 2: a scene on our own WebGL2 renderer, two ways — (a) the painting with our light layer, (b) the
 * place composed from the records. Behind LIVE2D_ENGINE_PREVIEW=1. ?variant=a|b&state=mine-day-clear..hall-night-rain&lang=ru|en (&set=shapes: the ENGINE_2D_2 shape gallery)
 * MERGE_PLAY_2: &grade=on|<0..1> — the painting graded towards the style reference (a4.1); &hotspots=all — every ring and
 * name (a5; default: quiet dots); &pulse=<key,key> — those hotspots pulse once; &accent=<hex> — the dots' colour. */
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
  const plain = gallery ? shapeGalleryStates(language) : painted ? paintedSceneStates(language, painted, query.only ?? null) : coast ? coastSceneStates(language, true)
    : threeC ? threeCSceneStates(language, threeC) : sceneGlStates(language);
  const grade = previewGrade(query.grade, coast ? PREVIEW_REFERENCE.coast : PREVIEW_REFERENCE.greywater);
  const states = grade ? plain.map((row) => ({ ...row, state: withGrade(row.state, grade) })) : plain;
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  const ru = language === "ru";
  const keep = ["grade", "hotspots", "pulse", "accent"].filter((name) => query[name]).map((name) => `&${name}=${encodeURIComponent(query[name]!)}`).join("");
  const link = (v: "a" | "b") => `/preview/live2d/scene-gl?variant=${v}&state=${states[initial].id}${language === "en" ? "&lang=en" : ""}${gallery ? "&set=shapes" : ""}${painted ? `&set=painted&model=${painted}` : ""}${coast ? "&set=coast" : ""}${threeC ? `&set=3c&tw=${threeC}` : ""}${keep}`;
  const accent = /^#?[0-9a-f]{3,6}$/i.test(query.accent ?? "") ? `#${query.accent!.replace(/^#/, "")}` : undefined;
  return (
    <GlHost variant={variant} states={states} initial={initial} showAllHotspots={query.hotspots === "all"} pulse={query.pulse ? query.pulse.split(",") : undefined} accent={accent}
      links={[{ href: link("a"), label: ru ? "(a) картина + свет" : "(a) painting + light", current: variant === "a" }, { href: link("b"), label: ru ? "(b) процедурная сцена" : "(b) procedural scene", current: variant === "b" }]}
      heading={ru ? "Сцена · свой WebGL2" : "Scene · our WebGL2"}
      note={ru ? "Состояние из записей; клик по точке возвращает её намерение." : "State from the records; a click on a hotspot returns its intent."} />
  );
}
