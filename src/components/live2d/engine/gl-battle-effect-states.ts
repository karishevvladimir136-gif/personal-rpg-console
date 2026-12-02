// EFFECTS_1 Part 2: the preview's battle states with their effects — each replayed turn of the seven fixture fights
// (gl-battle-effects.ts) on the state ENGINE_2D_3B's preview already draws for that round (ford 2–4, lair 2–3), or on
// the written second round of the five fields; with 3B's looks (formula, tiles, painting) and token pictures. `at`:
// the commit time stamped on the newest turn (the request's time, so a page opened now plays it).
import { withBattlePainting, withEffects, withTokenPortraits } from "@/lib/live2d/engine/battle-state";
import { battleGlStates, paintingOf, type BattleLook, type FigureWay, type PaintingManifest, type TokenManifest } from "./gl-battle-states";
import { extraRoundState, fightReplays } from "./gl-battle-effects";
import { extraState, t, type BattleFight, type L } from "./gl-battle-fields";
import type { PreviewState } from "./preview-states";

export function effectGlStates(language: L, options: { look?: BattleLook; paintings?: PaintingManifest; figures?: FigureWay; tokens?: TokenManifest; at: number }): PreviewState[] {
  const look = options.look ?? "formula", tiles = look !== "formula";
  const base = battleGlStates(language, { look, paintings: options.paintings, figures: options.figures, tokens: options.tokens });
  const turns = fightReplays(language, options.at - 10 * 60_000);
  // every turn's newest batch is stamped `at`: the page opened now plays it
  const restamp = (effects: ReturnType<typeof fightReplays>[number]["effects"]) => { const newest = Math.max(...effects.map((row) => row.at)); return effects.map((row) => (row.at === newest ? { ...row, at: options.at } : row)); };
  return turns.map((turn) => {
    const fixture = turn.fight === "ford" || turn.fight === "lair";
    const label = `${base.find((row) => row.id === `${turn.fight}-1`)!.label.replace(/ · \d+$/, "")} · ${turn.round}`;
    if (fixture) return { id: turn.id, label, state: withEffects(base.find((row) => row.id === turn.id)!.state, restamp(turn.effects)) };
    const fight = turn.fight as Exclude<BattleFight, "ford" | "lair">;
    let { state } = extraRoundState(fight, language, tiles, options.at);
    if (look === "painting") state = withBattlePainting(state, paintingOf(options.paintings, fight));
    if (options.figures === "tokens") { const who = extraState(fight, language, tiles).who; state = withTokenPortraits(state, (token) => { const subject = who.get(token.id); return subject ? options.tokens?.[subject] ?? null : null; }); }
    return { id: turn.id, label: label || t(language, fight, fight), state };
  });
}
