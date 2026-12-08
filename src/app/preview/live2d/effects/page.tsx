import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { effectGlStates } from "@/components/live2d/engine/gl-battle-effect-states";
import { GlBattlePreview, type EffectPreviewState } from "@/components/live2d/engine/gl-battle-preview";
import { INN_CAST, INN_PROJECTION, innSequence } from "@/components/live2d/engine/gl-battle-inn";
import { liveFightStates } from "@/components/live2d/engine/gl-battle-live";
import type { BattleLook, PaintingManifest, TokenManifest } from "@/components/live2d/engine/gl-battle-states";

/** EFFECTS_1: the battle's effects on our WebGL2 renderer — each replayed turn of the seven fixture fights plays its
 * effects once when opened. Behind LIVE2D_ENGINE_PREVIEW=1. ?state=ford-2…hall-2 &lang=ru|en &look=formula|tiles|painting
 * &figures=procedural|tokens &t=<seconds> (hold the effects' clock there: screenshots) &reduced=1 (reduced motion).
 * ?set=live (MERGE_PLAY_2B): the ford's rounds 1 → 2 → 3 through the live game's path (the server's recorder, the surface's builders);
 *   &split=N: the DM asked how to split N darts between the two foes — chips above, clicks on the grid, Enter sends.
 * ?set=inn: Part 3's inn sequence (inn-0…inn-4) in both views, &view=grid|room the one it opens with (V flips). */
export const dynamic = "force-dynamic";

function manifest<T extends object>(...parts: string[]): T {
  const file = path.join(process.cwd(), "public", "preview", "live2d", ...parts);
  try { return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : ({} as T); } catch { return {} as T; }
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "en" ? "en" : "ru";
  const ru = language === "ru";
  const look: BattleLook = query.look === "painting" ? "painting" : query.look === "tiles" ? "tiles" : "formula";
  const figures = query.figures === "tokens" ? "tokens" : "procedural";
  const clock = query.t !== undefined && Number.isFinite(Number(query.t)) ? Math.max(0, Math.min(60, Number(query.t))) : null;
  if (query.set === "live") {
    // MERGE_PLAY_2B: the live game's path — the server's recorder, the surface's builders, the room by record
    const live = liveFightStates(language, Date.now());
    return (
      <GlBattlePreview states={live} initial={Math.max(0, live.findIndex((row) => row.id === (query.state ?? "live-2")))} effectClock={clock} reducedMotion={query.reduced === "1" ? true : null}
        initialView={query.view === "room" ? "room" : "grid"} splitTotal={query.split && /^\d+$/.test(query.split) ? Math.min(12, Math.max(2, Number(query.split))) : 0}
        heading={ru ? "Бой в живой игре: эффекты с сервера" : "The fight in the live game: effects from the server"}
        note={ru ? "Очередь эффектов записана сервером при фиксации хода; поверхность читает её из встречи." : "The effect queue was written by the server at the turn's commit; the surface reads it from the encounter."} />
    );
  }
  if (query.set === "inn") {
    const inn: EffectPreviewState[] = innSequence(language, Date.now()).map((step) => ({ id: step.id, label: step.label, state: step.battle,
      cast: { name: INN_CAST.name[ru ? 0 : 1], rangeFeet: INN_CAST.rangeFeet, area: INN_CAST.area }, room: { scene: step.scene, people: step.people, projection: INN_PROJECTION } }));
    return (
      <GlBattlePreview states={inn} initial={Math.max(0, inn.findIndex((row) => row.id === query.state))} effectClock={clock} reducedMotion={query.reduced === "1" ? true : null}
        initialView={query.view === "room" ? "room" : "grid"}
        heading={ru ? "Трактир: два вида одного боя" : "The inn: two views of one fight"}
        note={ru ? "Вид сверху и вид комнаты рисуют одни и те же записи эффектов; V переключает." : "The top-down view and the room draw the same effect records; V flips them."} />
    );
  }
  const states = effectGlStates(language, { look, figures, at: Date.now(),
    paintings: look === "painting" ? manifest<PaintingManifest>("battle", "paintings.json") : {}, tokens: figures === "tokens" ? manifest<TokenManifest>("tokens", "tokens.json") : {} });
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  return (
    <GlBattlePreview states={states} initial={initial} effectClock={clock} reducedMotion={query.reduced === "1" ? true : null}
      heading={ru ? "Эффекты боя · свой WebGL2" : "Battle effects · our WebGL2"}
      note={ru ? "Каждый ход проигрывает свои эффекты из записей хода: удар, выстрел, заклинание, падение." : "Each turn plays its effects from the turn's records: a blow, a shot, a spell, a fall."} />
  );
}
