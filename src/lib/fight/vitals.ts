// Party HP live on the entity. The participant owns the ongoing death saves and down state.
// Do not clear a spell, an independent loss of consciousness, or a death on ordinary healing.
import type { Combatant } from "../live2d/battle/contracts.ts";

type Vitals = Pick<Combatant, "conditions" | "deathSaves" | "active">;
const recovery = /^(?:dying|при смерти|stable)$/iu;
export const deadInFight = (person: Vitals) =>
  person.conditions.some((word) => /^(?:dead|м[её]ртв[аоы]?)$/iu.test(word)) || (person.deathSaves?.fail ?? 0) >= 3;

function setState(person: Vitals, state: "dying" | "dead" | "stable" | null) {
  const others = person.conditions.filter((word) => !recovery.test(word) && word !== state
    && !(state === "dead" && /^(?:unconscious|без сознания)$/iu.test(word)));
  // Reserve a slot for the life state even on a full participant row.
  person.conditions = state ? [...others.slice(0, 11), state] : others;
  if (state === "dead") person.active = false;
}

/** Test each hit after mitigation. Two smaller hits never count as one massive hit. */
export function massivePartyHit(before: number, max: number, hits: readonly number[]): boolean {
  if (max <= 0) return false;
  let hp = before;
  for (const damage of hits) {
    if (damage - hp >= max) return true;
    hp = Math.max(0, hp - damage);
  }
  return false;
}

export function partyHealth(person: Vitals, hp: number, hurt: boolean, massive = false): boolean {
  if (deadInFight(person)) return false;
  if (hp === 0 && hurt && massive) {
    person.deathSaves = null;
    setState(person, "dead");
    return true;
  }
  if (hp > 0) {
    person.deathSaves = null;
    setState(person, null);
  } else if (hurt) {
    if (person.conditions.includes("stable") || person.deathSaves?.success === 3) person.deathSaves = null;
    setState(person, "dying");
  }
  return false;
}

export function partySave(person: Vitals, save: string) {
  if (save === "reset") {
    person.deathSaves = null;
    return;
  }
  const pips = { ...(person.deathSaves ?? { success: 0, fail: 0 }) };
  if (save === "success") pips.success = Math.min(3, pips.success + 1);
  else pips.fail = Math.min(3, pips.fail + 1);
  person.deathSaves = pips.success >= 3 ? null : pips;
  setState(person, pips.fail >= 3 ? "dead" : pips.success >= 3 ? "stable" : "dying");
}
