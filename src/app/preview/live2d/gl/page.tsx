import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { EnginePreview } from "@/components/live2d/engine/engine-preview";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { BATTLE_PAINTERS, battleGlStates, type BattleLook, type BattlePainter, type PaintingManifest } from "@/components/live2d/engine/gl-battle-states";

/** ENGINE_2D_0 Part C: the battle map on our own WebGL2 renderer (src/lib/live2d-gl), in the page, no engine.
 * Behind LIVE2D_ENGINE_PREVIEW=1. ?state=ford-1…lair-3, winter-1, mine-1, village-1, inn-1, hall-1 &lang=ru|en
 * &look=formula|tiles|painting (ENGINE_2D_3B; &tiles=1 is ENGINE_2D_2's spelling of look=tiles) &painter=best|nano|nano2|nano3|flash */
export const dynamic = "force-dynamic";

/** The preview's paintings: what the session's script painted from the fields' sketches (public/preview/live2d/battle). */
function paintings(): PaintingManifest {
  const file = path.join(process.cwd(), "public", "preview", "live2d", "battle", "paintings.json");
  try { return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as PaintingManifest) : {}; } catch { return {}; }
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "en" ? "en" : "ru";
  const look: BattleLook = query.look === "painting" ? "painting" : query.look === "tiles" || query.tiles === "1" ? "tiles" : "formula";
  const states = battleGlStates(language, { look, painter: BATTLE_PAINTERS.find((row) => row === query.painter) ?? ("best" satisfies BattlePainter), paintings: look === "painting" ? paintings() : {} });
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  const ru = language === "ru";
  return (
    <EnginePreview renderer="gl" states={states} initial={initial} frameSrc={null} missing=""
      heading={ru ? "Карта боя · свой WebGL2" : "Battle map · our WebGL2"}
      note={look === "painting"
        ? (ru ? "Поле написано картиной по нашему же эскизу; свет, обзор, огонь, вода, ходы и фигуры — наши, поверх." : "The field is a painting made from our own sketch; light, sight, fire, water, moves and figures are ours, on top.")
        : (ru ? "Процедурные пиксели без движка и спрайтов; клик по законной клетке возвращает намерение." : "Procedural pixels, no engine, no sprites; a click on a legal cell returns the intent.")} />
  );
}
