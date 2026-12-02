// EFFECTS_1 Part 1: the seven fixture fights replayed turn by turn — ENGINE_2D_0's two (the ford, rounds 1→4; the
// lair, rounds 1→3) as their rounds already record them, and ENGINE_2D_3B's five fields (winter, mine, village, inn,
// hall) each with one more round written here as the combat tool would commit it: the log's lines, the hit points, the
// conditions and the cells. Each turn's effects are read back from those committed records through the bridge
// (turnEffectQueue) — nothing here names an effect directly. Invented names only; relative imports, so a test in Node
// builds the same states the preview draws.
import { parseField, type Combatant, type LogLine } from "../../../lib/live2d/battle/contracts.ts";
import type { Fighter } from "../../../lib/live2d/battle/battlefield.ts";
import { engineBattleState, type EngineBattleState, type EngineLanguage } from "../../../lib/live2d/engine/battle-state.ts";
import { effectsOfTurn, pushEffects, turnActions, type EngineEffect, type FightRecords, type ResolvedAction } from "../../../lib/live2d/engine/effects.ts";
import { fightStates, type Fight } from "../../../lib/ui/preview/live2d-battle-fixture.ts";
import { BATTLE_FIGHTS, EXTRA, extraState, PARTY, t, type BattleFight } from "./gl-battle-fields.ts";

type L = EngineLanguage;
/** One replayed turn: the records before and after its commit, what the bridge read from them, the effects queued. */
export type ReplayTurn = { id: string; fight: BattleFight; round: number; before: FightRecords; after: FightRecords; actions: ResolvedAction[]; effects: EngineEffect[] };

/** ENGINE_2D_0's fights, round by round, as the encounter rows hold them. */
function fixtureRecords(fight: Fight): FightRecords[] {
  return fightStates(fight).map((round) => ({
    field: parseField(round.encounter.public_field),
    fighters: round.rows.map((row): Fighter => ({ participantId: row.id, entityId: row.entityId, name: row.name, turnOrder: row.order, combatant: structuredClone(row.combatant), placement: { ...row.placement } })),
  }));
}

/** A change to a fighter in a written round: by its place in the field's line-up (the party first, then the foes). */
type Edit = { at?: [number, number]; hp?: number; add?: string[]; remove?: string[] };
/** A log line as the combat tool writes it: [actor's index, what (en, ru), result (en, ru)] — the result ends «→ target». */
type Line = [number, [string, string], [string, string]];
type Script = { edits: Record<number, Edit>; lines: Line[]; active: number };

/** The second round of each of the five fields. Between them the eight kinds are all drawn: moves, blows and shots,
 * spells at a creature and at a point, a heal, a condition marked, a fall. */
const SCRIPTS: Record<Exclude<BattleFight, "ford" | "lair">, Script> = {
  winter: {
    active: 3,
    edits: { 0: { at: [11, 5] }, 3: { hp: 2 }, 4: { hp: 0, add: ["dead"] } },
    lines: [
      [0, ["longsword", "длинный меч"], ["17 vs AC 13 · hit, 9 damage → Wolf 1", "17 против КД 13 · попал, 9 урона → Волк 1"]],
      [1, ["longbow", "длинный лук"], ["12 vs AC 13 · miss", "12 против КД 13 · промах"]],
      [2, ["sacred flame", "священное пламя"], ["6 damage → Wolf 2", "6 урона → Волк 2"]],
      [5, ["bite", "укус"], ["11 vs AC 16 · miss", "11 против КД 16 · промах"]],
    ],
  },
  mine: {
    active: 0,
    edits: { 1: { hp: 4 }, 3: { hp: 0, add: ["dead"] }, 0: { at: [14, 5] }, 5: { hp: 0, add: ["dead"] } },
    lines: [
      [4, ["shortbow", "короткий лук"], ["16 vs AC 15 · hit, 5 damage → Corwin Hale", "16 против КД 15 · попал, 5 урона → Корвин Хейл"]],
      [2, ["guiding bolt", "направленный снаряд"], ["18 vs AC 13 · hit, 14 damage → Goblin 1", "18 против КД 13 · попал, 14 урона → Гоблин 1"]],
      [0, ["longsword", "длинный меч"], ["crit! 12 damage → Goblin 3", "крит! 12 урона → Гоблин 3"]],
    ],
  },
  village: {
    active: 1,
    edits: { 3: { at: [9, 5] }, 1: { hp: 16 }, 4: { hp: 4, add: ["prone"] } },
    lines: [
      [3, ["scimitar", "скимитар"], ["15 vs AC 16 · miss", "15 против КД 16 · промах"]],
      [1, ["longbow", "длинный лук"], ["20 vs AC 12 · hit, 7 damage → Bandit 2", "20 против КД 12 · попал, 7 урона → Разбойник 2"]],
    ],
  },
  inn: {
    active: 0,
    edits: { 0: { at: [9, 6] }, 1: { hp: 4, add: ["poisoned"] }, 3: { hp: 3 }, 2: { add: ["grappled"] } },
    lines: [
      [4, ["ray of sickness", "луч болезни"], ["16 vs AC 15 · hit, 5 damage → Corwin Hale", "16 против КД 15 · попал, 5 урона → Корвин Хейл"]],
      [0, ["longsword", "длинный меч"], ["13 vs AC 12 · hit, 8 damage → Bandit 1", "13 против КД 12 · попал, 8 урона → Разбойник 1"]],
    ],
  },
  hall: {
    active: 2,
    edits: { 3: { at: [9, 6] }, 0: { hp: 7 }, 4: { hp: 0, add: ["dead"] } },
    lines: [
      [3, ["slam", "удар кулаком"], ["18 vs AC 16 · hit, 11 damage → Ardal", "18 против КД 16 · попал, 11 урона → Ардал"]],
      [2, ["shatter", "раскалывание"], ["16 damage → Construct 2", "16 урона → Страж-голем 2"]],
      [1, ["longbow", "длинный лук"], ["17 vs AC 17 · hit, 8 damage → Construct 2", "17 против КД 17 · попал, 8 урона → Страж-голем 2"]],
    ],
  },
};

/** The party's hit points in the five fields: on their records (round 1: Corwin 9 of 18, the others full); a written
 * round keeps them on the fighter's mirror here, as the server's hp read would. */
const partyHp = (fighter: Fighter) => fighter.combatant.hp ?? { current: fighter.entityId === PARTY.corwin.entityId ? 9 : 18, max: 18 };
const hpOf = (fighter: Fighter) => (fighter.combatant.side === "party" ? partyHp(fighter) : fighter.combatant.hp);

function extraRounds(fight: Exclude<BattleFight, "ford" | "lair">, language: L): FightRecords[] {
  const made = extraState(fight, language, false);
  const first: FightRecords = { field: made.field, fighters: made.fighters, hp: hpOf };
  const script = SCRIPTS[fight];
  const fighters = made.fighters.map((row, index): Fighter => {
    const edit = script.edits[index];
    if (!edit) return { ...row, combatant: { ...row.combatant, active: index === script.active } };
    const was = hpOf(row);
    const combatant: Combatant = {
      ...row.combatant, active: index === script.active,
      conditions: [...row.combatant.conditions.filter((word) => !(edit.remove ?? []).includes(word)), ...(edit.add ?? [])],
      ...(edit.hp !== undefined && was ? { hp: { current: edit.hp, max: was.max } } : {}),
    };
    return { ...row, combatant, placement: edit.at ? { ...row.placement, x: edit.at[0], y: edit.at[1] } : row.placement };
  });
  const ru = language === "ru";
  const log: LogLine[] = script.lines.map(([who, what, result]) => ({ round: 1, actor: made.fighters[who].name, what: what[ru ? 1 : 0], result: result[ru ? 1 : 0], ref: null }));
  const second: FightRecords = { field: { ...made.field, activeParticipantId: fighters[script.active].participantId, turnInRound: 1, log }, fighters, hp: hpOf };
  return [first, second];
}

/** Every turn of the seven fights, replayed through the bridge; `at` stamps each turn's commit (a minute apart). */
export function fightReplays(language: L = "ru", at = Date.UTC(2026, 11, 2, 12, 0)): ReplayTurn[] {
  const turns: ReplayTurn[] = [];
  for (const fight of BATTLE_FIGHTS) {
    const rounds = fight === "ford" || fight === "lair" ? fixtureRecords(fight) : extraRounds(fight, language);
    let queue: EngineEffect[] = [];
    for (let i = 1; i < rounds.length; i++) {
      const actions = turnActions(rounds[i - 1], rounds[i]);
      queue = pushEffects(queue, effectsOfTurn(actions), at + i * 60_000);
      turns.push({ id: `${fight}-${i + 1}`, fight, round: i + 1, before: rounds[i - 1], after: rounds[i], actions, effects: queue });
    }
  }
  return turns;
}

/** The battle state after a written round of one of the five fields, with its effect queue (`at`: the turn's commit). */
export function extraRoundState(fight: Exclude<BattleFight, "ford" | "lair">, language: L, tiles: boolean, at: number): { state: EngineBattleState; effects: EngineEffect[] } {
  const made = extraState(fight, language, tiles);
  const [before, after] = extraRounds(fight, language);
  const effects = pushEffects([], effectsOfTurn(turnActions(before, after)), at);
  const spec = EXTRA[fight];
  const state = engineBattleState({
    title: t(language, spec.title[0], spec.title[1]), round: 2, field: after.field, fighters: after.fighters, heroId: made.fighters[0].participantId, activeId: after.field.activeParticipantId,
    language, theme: spec.theme, ...(tiles ? { tiles: fight } : {}), hp: hpOf, roleOf: (fighter) => made.roles.get(fighter.participantId) ?? null, effects,
  });
  return { state, effects };
}
