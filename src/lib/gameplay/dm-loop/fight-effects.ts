// MERGE_PLAY_2B Part 1 item 2: the effects in the live game. On a fight turn's commit the server reads the turn's
// committed records back through EFFECTS_1's bridge (`turnEffectQueue(before, after)`: the fight's new log lines, each
// fighter's cell, conditions and hit points) and keeps the queue with the encounter — the newest 24, in the encounter's
// public field beside the grid and the log. The play surface's battle view reads it as `EngineBattleState.effects` and
// plays a turn's effects once when it first sees them. Drawn because they were resolved and recorded; computing them
// changes no other record. Pure over the shadow; no model, no randomness.
import type { JsonObject } from "../contracts.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import { parseField } from "../../live2d/battle/contracts.ts";
import type { Fighter } from "../../live2d/battle/battlefield.ts";
import { parseEffectQueue, turnEffectQueue, type FightRecords } from "../../live2d/engine/effects.ts";
import { battlefieldFighters } from "./battlefield.ts";
import type { ShadowState } from "./shadow.ts";

type Side = Pick<RuntimeSource, "runtime" | "snapshot">;

/** A fight's records as one side of the commit holds them; the party's hit points are their own sheets'. */
function fightRecords(side: Side, encounter: { id: string; public_field?: unknown }): FightRecords {
  const party = (fighter: Fighter) => {
    if (fighter.combatant.side !== "party" || !fighter.entityId) return fighter.combatant.hp;
    const entity = side.snapshot.entities.find((row) => row.id === fighter.entityId);
    return entity && entity.max_hp ? { current: entity.hp ?? entity.max_hp, max: entity.max_hp } : fighter.combatant.hp;
  };
  return { field: parseField(encounter.public_field), fighters: battlefieldFighters(side, encounter.id), hp: party };
}

/** The open fight's queue after this turn: the turn's effects added to what the encounter already kept. Writes the
 * encounter's field only when the queue it holds would change; returns how many effects the turn added. A fight opened
 * this very turn has no «before» and adds none (its first frame is the opening). */
export function recordTurnEffects(before: Side, shadow: ShadowState, at: number): number {
  const active = shadow.runtime.encounters.find((row) => row.status === "active");
  if (!active) return 0;
  const prior = before.runtime.encounters.find((row) => row.id === active.id);
  if (!prior) return 0;
  const raw = (prior as { public_field?: unknown }).public_field;
  const kept = parseEffectQueue(raw && typeof raw === "object" ? (raw as { effects?: unknown }).effects : null);
  const next = turnEffectQueue(kept, fightRecords(before, prior), fightRecords(shadow, active), at);
  const had = new Set(kept.map((row) => row.id)), added = next.filter((row) => !had.has(row.id)).length;
  const now = (active as { public_field?: JsonObject }).public_field ?? {};
  if (JSON.stringify(parseEffectQueue((now as { effects?: unknown }).effects)) === JSON.stringify(next)) return added;
  shadow.apply({ family: "encounters", id: active.id, expectedRevision: null, values: { public_field: { ...now, effects: next } as unknown as JsonObject } });
  return added;
}
