// ENGINE_2D_0: the battle-state JSON of every round of the two synthetic fights
// (src/lib/ui/preview/live2d-battle-fixture.ts) — the same records the React
// /preview/live2d/battle draws, read through the same battle view. Invented
// names only; built on the server, sent to the renderer at runtime.
import { battlePreview, fightRounds, type Fight } from "@/lib/ui/preview/live2d-battle-fixture";
import { engineBattleState, THEMES, type EngineBattleState, type EngineLanguage } from "@/lib/live2d/engine/battle-state";
import { battleView, hpOf } from "../battle/battle-model";

export type PreviewState = { id: string; label: string; state: EngineBattleState };

/** The process-wide switch for the engine previews (ENGINE_2D_0): off unless LIVE2D_ENGINE_PREVIEW=1. */
export const enginePreviewEnabled = () => process.env.LIVE2D_ENGINE_PREVIEW === "1";

/** ENGINE_2D_1 Part 4: the two fights' records hold no class words; for the figure preview their synthetic fighters get
 * one each (a character sheet's role), so the weapon hints show. Preview-only; the fixture itself is unchanged. */
const PREVIEW_ROLES: Record<string, string> = { "Ярвен": "Следопыт", "Тобин": "Воин", "Хват": "Воин", "Косой": "Лучник", "Рябой": "Варвар", "Вельда": "Колдунья", "Грым": "Воин", "Жук": "Плут" };

/** ENGINE_2D_2 Part 4: `tiles` — draw the materials with the fight's theme's tile library (ford, lair) instead of the formula. */
export function enginePreviewStates(language: EngineLanguage, tiles = false): PreviewState[] {
  const fights: Fight[] = ["ford", "lair"];
  return fights.flatMap((fight) => Array.from({ length: fightRounds(fight) }, (_, index) => {
    const round = index + 1;
    const { snapshot, play } = battlePreview(fight, round);
    const encounter = play.encounters[0];
    const view = battleView(play, snapshot, encounter);
    const state = engineBattleState({
      title: encounter.public_summary, round: encounter.round, field: view.field, fighters: view.fighters,
      heroId: view.hero?.participantId ?? null, activeId: view.active?.participantId ?? null,
      hp: (fighter) => hpOf(fighter, snapshot), language, theme: THEMES[fight], ...(tiles ? { tiles: fight } : {}),
      roleOf: (fighter) => snapshot.entities.find((row) => row.id === fighter.entityId)?.character_sheet?.role ?? PREVIEW_ROLES[fighter.name.split(/\s+/)[0]] ?? null,
    });
    return { id: `${fight}-${round}`, label: `${fight === "ford" ? (language === "ru" ? "Брод" : "Ford") : (language === "ru" ? "Логово" : "Lair")} · ${round}`, state };
  }));
}
