import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { EnginePreview } from "@/components/live2d/engine/engine-preview";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { BATTLE_PAINTERS, battleGlStates, figureGalleryStates, type BattleLook, type BattlePainter, type PaintingManifest, type TokenManifest } from "@/components/live2d/engine/gl-battle-states";
import { previewGrade, previewSides } from "@/components/live2d/engine/preview-look";

/** ENGINE_2D_0 Part C: the battle map on our own WebGL2 renderer (src/lib/live2d-gl), in the page, no engine.
 * Behind LIVE2D_ENGINE_PREVIEW=1. ?state=ford-1…lair-3, winter-1, mine-1, village-1, inn-1, hall-1 &lang=ru|en
 * &look=formula|tiles|painting (ENGINE_2D_3B; &tiles=1 is ENGINE_2D_2's spelling of look=tiles) &painter=best|nano|nano2|nano3|flash
 * &figures=procedural|tokens (ENGINE_2D_3B Part 2: token pictures for those that have one) · ?set=figures: the figure gallery
 * MERGE_PLAY_2: the token pictures are the default figure way (owner decision 1; `figures=procedural` for the figures
 * alone; a token with no picture keeps its figure); a painting not accepted (ford, lair, inn) is never drawn — tiles
 * (decision 4); &sides=look|<hex>,<hex> — the sides' colours (decision 3); &grade=on|<0..1> — the painting's grade (a4.1). */
export const dynamic = "force-dynamic";

/** The preview's paintings: what the session's script painted from the fields' sketches (public/preview/live2d/battle). */
function manifest<T extends object>(...parts: string[]): T {
  const file = path.join(process.cwd(), "public", "preview", "live2d", ...parts);
  try { return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : ({} as T); } catch { return {} as T; }
}
const paintings = () => manifest<PaintingManifest>("battle", "paintings.json");
/** The preview's token pictures: what the session's script made for the Greywater party and the foe kinds (public/preview/live2d/tokens). */
const tokens = () => manifest<TokenManifest>("tokens", "tokens.json");

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "en" ? "en" : "ru";
  const look: BattleLook = query.look === "painting" ? "painting" : query.look === "tiles" || query.tiles === "1" ? "tiles" : "formula";
  const ru = language === "ru";
  if (query.set === "figures") {
    const gallery = figureGalleryStates(language, tokens());
    return (
      <EnginePreview renderer="gl" states={gallery} initial={Math.max(0, gallery.findIndex((row) => row.id === query.state))} frameSrc={null} missing=""
        heading={ru ? "Фигуры и жетоны · свой WebGL2" : "Figures and tokens · our WebGL2"}
        note={ru ? "Процедурные фигуры вдвое крупнее; жетон-картинка рисуется на месте фигуры, а без неё остаётся фигура." : "Procedural figures at twice the size; a token picture is drawn where the figure would be, and without one the figure stays."} />
    );
  }
  const figures = query.figures === "procedural" ? "procedural" : "tokens";
  const states = battleGlStates(language, { look, painter: BATTLE_PAINTERS.find((row) => row === query.painter) ?? ("best" satisfies BattlePainter), paintings: look === "painting" ? paintings() : {}, figures, tokens: figures === "tokens" ? tokens() : {},
    sideColors: previewSides(query.sides), grade: previewGrade(query.grade) });
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  return (
    <EnginePreview renderer="gl" states={states} initial={initial} frameSrc={null} missing=""
      heading={ru ? "Карта боя · свой WebGL2" : "Battle map · our WebGL2"}
      note={look === "painting"
        ? (ru ? "Поле написано картиной по нашему же эскизу; свет, обзор, огонь, вода, ходы и фигуры — наши, поверх." : "The field is a painting made from our own sketch; light, sight, fire, water, moves and figures are ours, on top.")
        : (ru ? "Процедурные пиксели без движка и спрайтов; клик по законной клетке возвращает намерение." : "Procedural pixels, no engine, no sprites; a click on a legal cell returns the intent.")} />
  );
}
