import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { effectGlStates } from "@/components/live2d/engine/gl-battle-effect-states";
import { GlBattlePreview } from "@/components/live2d/engine/gl-battle-preview";
import type { BattleLook, PaintingManifest, TokenManifest } from "@/components/live2d/engine/gl-battle-states";

/** EFFECTS_1: the battle's effects on our WebGL2 renderer — each replayed turn of the seven fixture fights plays its
 * effects once when opened. Behind LIVE2D_ENGINE_PREVIEW=1. ?state=ford-2…hall-2 &lang=ru|en &look=formula|tiles|painting
 * &figures=procedural|tokens &t=<seconds> (hold the effects' clock there: screenshots) &reduced=1 (reduced motion). */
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
  const states = effectGlStates(language, { look, figures, at: Date.now(),
    paintings: look === "painting" ? manifest<PaintingManifest>("battle", "paintings.json") : {}, tokens: figures === "tokens" ? manifest<TokenManifest>("tokens", "tokens.json") : {} });
  const initial = Math.max(0, states.findIndex((row) => row.id === query.state));
  return (
    <GlBattlePreview states={states} initial={initial} effectClock={clock} reducedMotion={query.reduced === "1" ? true : null}
      heading={ru ? "Эффекты боя · свой WebGL2" : "Battle effects · our WebGL2"}
      note={ru ? "Каждый ход проигрывает свои эффекты из записей хода: удар, выстрел, заклинание, падение." : "Each turn plays its effects from the turn's records: a blow, a shot, a spell, a fall."} />
  );
}
