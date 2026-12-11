// MERGE_ROUND_4 item 6 (CHAOS_RUN_1 Reading 4, findings 5 and 6): who stands in the turn order and who threatens a
// shooter. In the chaos run unconscious Tam, the unconscious lumper and Hester (a bystander, side «other») stood in the
// order «to act» every round — the server's own next_turn line already said «(cannot act: unconscious)» — and on T11 the
// hero's thrown handaxe took disadvantage «ranged in melee» from Tam lying at 0 HP beside him. One reading for the
// combat tool (next_turn, the attack's ranged-in-melee rule, the opportunity attack) and the screens' turn-order rows.
// Words are matched in English and Russian, as the rules module does. Pure.
import type { Combatant, Side } from "./contracts.ts";

type Row = { combatant: Pick<Combatant, "side" | "conditions" | "withdrawn" | "hp"> };

const has = (conditions: readonly string[], pattern: RegExp) => conditions.some((word) => pattern.test(word));
/** Out of the fight altogether: dead or gone from the field. */
const GONE = /^dead$|мертв|мёртв|fled|бежал/iu;
/** Down: at 0 or past it (a foe at 0 is down or dead by the system's word; a party member at 0 is dying). */
const DOWN = /dead|unconscious|dying|мертв|мёртв|без сознания|при смерти/iu;
/** Cannot act at all (5e: incapacitated and the conditions that include it), or down. */
const HELPLESS = /incapacit|unconscious|paraly|petrif|stun|dead|dying|недееспос|без сознания|парализ|окамен|оглуш|мертв|мёртв|при смерти/iu;

/** The fighter's hit points now: the foe's mirror on the fight row, else the record's (`recordHp`). */
const hpNow = (row: Row, recordHp: number | null | undefined) => row.combatant.hp?.current ?? recordHp ?? null;

/** Down: a down word on the fight row, or no hit points left. */
export function isDown(row: Row, recordHp?: number | null): boolean {
  const hp = hpNow(row, recordHp);
  return has(row.combatant.conditions, DOWN) || (hp !== null && hp <= 0);
}

/** MERGE_ROUND_4 item 6: the fighter takes a turn in the order. Out: the withdrawn, the fled and the dead; a bystander
 * (side «other»: a non-combatant on the field); a foe who is down (unconscious, dying, at 0 HP). A party member who is
 * down stays in the order: a dying hero or companion rolls the death saves on their own turn (5e). */
export function takesTurn(row: Row, recordHp?: number | null): boolean {
  const c = row.combatant;
  if (c.withdrawn || has(c.conditions, GONE)) return false;
  if (c.side === "party") return true;
  if (c.side === "other") return false;
  return !isDown(row, recordHp);
}

/** Two sides are hostile: the party and the foes. A bystander (side «other») threatens no one and is no one's foe. */
export const hostileSides = (a: Side, b: Side) => a !== b && a !== "other" && b !== "other";

/** MERGE_ROUND_4 item 6: the fighter can threaten the cells around it (5e: a hostile who can act puts a ranged attack
 * within 5 ft at disadvantage and may take an opportunity attack) — not withdrawn or fled, not incapacitated,
 * unconscious, paralysed, petrified, stunned, dying or dead, and above 0 HP. */
export function threatens(row: Row, recordHp?: number | null): boolean {
  const c = row.combatant;
  if (c.withdrawn || has(c.conditions, GONE) || has(c.conditions, HELPLESS)) return false;
  const hp = hpNow(row, recordHp);
  return hp === null || hp > 0;
}
