// MERGE_PLAY_2B Part 2 item 4 (EFFECTS_1 amendment 2): the initiative card at a fight's start — one card per combatant in
// order: the order number, the portrait token (or the figure), a d20 with the modifier badge and «= total», party cards
// in the party colour, foes in the foe colour. Read from the rules' initiative record: each fighter's total as the
// combat tool recorded it (combat start's placements), the die and the modifier from a recorded initiative roll when the
// turn holds one, else the modifier from the sheet's Dexterity (the die then is the total less it). Nothing is rolled
// here; a number the record does not hold is not shown. Pure; tested in tests/merge-play-2b-grid.test.mjs.
import type { VisibleCheck } from "../../lib/gameplay/contracts.ts";
import { engineInitials } from "../../lib/live2d/engine/battle-state.ts";

export type InitiativeEntry = {
  order: number; participantId: string; entityId: string | null; name: string; initials: string;
  side: "party" | "foe" | "other"; hero: boolean; portrait: string | null;
  total: number | null; modifier: number | null; die: number | null;
};

export type InitiativeFighter = { participantId: string; entityId: string | null; name: string; side: "party" | "foe" | "other"; initiative: number | null; turnOrder: number };

const INITIATIVE = /initiative|инициатив/iu;

/** The initiative modifier a sheet gives: an explicit initiative bonus, else the Dexterity modifier (the 5e rule). */
export function initiativeModifierOf(sheet: Record<string, unknown> | null | undefined): number | null {
  if (!sheet) return null;
  const direct = sheet.initiative ?? (sheet.combat as Record<string, unknown> | undefined)?.initiative;
  if (typeof direct === "number" && Number.isInteger(direct) && Math.abs(direct) <= 20) return direct;
  const attributes = sheet.attributes && typeof sheet.attributes === "object" && !Array.isArray(sheet.attributes) ? sheet.attributes as Record<string, unknown> : null;
  if (!attributes) return null;
  const key = Object.keys(attributes).find((name) => /^(?:dex|dexterity|ловк|ловкость)/iu.test(name.trim()));
  const score = key ? attributes[key] : null;
  return typeof score === "number" && Number.isFinite(score) && score >= 1 && score <= 30 ? Math.floor((score - 10) / 2) : null;
}

/** The cards in the fight's order. `checks`: the turn's recorded rolls (an initiative roll's die and modifier win). */
export function initiativeEntries(input: {
  fighters: readonly InitiativeFighter[]; heroId: string | null;
  portraitOf?: (entityId: string) => string | null; modifierOf?: (entityId: string) => number | null;
  checks?: readonly Pick<VisibleCheck, "actorId" | "reason" | "kept" | "modifier" | "total">[];
}): InitiativeEntry[] {
  const rolled = new Map((input.checks ?? []).filter((row) => INITIATIVE.test(row.reason ?? "")).map((row) => [row.actorId, row]));
  return [...input.fighters].sort((a, b) => a.turnOrder - b.turnOrder).map((row, index) => {
    const roll = row.entityId ? rolled.get(row.entityId) : undefined;
    const total = roll?.total ?? row.initiative ?? null;
    const modifier = roll ? roll.modifier : row.entityId ? input.modifierOf?.(row.entityId) ?? null : null;
    const fromTotal = total !== null && modifier !== null ? total - modifier : null;
    const die = roll ? roll.kept : fromTotal !== null && fromTotal >= 1 && fromTotal <= 20 ? fromTotal : null;
    return {
      order: index + 1, participantId: row.participantId, entityId: row.entityId, name: row.name, initials: engineInitials(row.name), side: row.side,
      hero: !!row.entityId && row.entityId === input.heroId, portrait: row.entityId ? input.portraitOf?.(row.entityId) ?? null : null,
      total, modifier, die,
    };
  });
}

/** The card shows once, on the turn that opened the fight (its record has combat start), for that fight. */
export function initiativeShowKey(fightStarted: boolean, encounterId: string | null, turnId: string | null): string | null {
  return fightStarted && encounterId && turnId ? `${encounterId}:${turnId}` : null;
}

/** «+2» / «−1» / «+0». */
export const signedModifier = (value: number) => `${value < 0 ? "−" : "+"}${Math.abs(value)}`;
