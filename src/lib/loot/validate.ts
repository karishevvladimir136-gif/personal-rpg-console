// LOOT_1 Part 2 item 4: the seeding's validator — budget and consistency only, never taste: the DM's design stands.
// Refused, each with its reason: a rarity past the tier's allowance (or one the tier never awards); a duplicate (of the
// ledger or of the batch); a thing in no slot of the place, or a slot filled twice; a weapon on a foe that has no attack,
// or not the weapon its attack names; gear on a beast (a story at most); a hidden place, a boss's or a quest's slot without
// a thing that changes something (a number the hero did not have, +1 … +3 within the system's bounds, a new ability, a
// secret with a history, the only one of its kind) — the ring «that glows and does nothing» is refused by the rule, not by
// a judge; the boss's thing not the biggest of its level; a trimming that is the reward (a change) or a second coin hoard
// at one place; the odd thing and the hidden place without their scene (three records: two and the thing); a thing taken
// from the player's own wish line (the owner, 22:49: «я хочу мега-меч — вот тебе мега-меч»). Pure.
import { budgetAt, rarityRank, tierOf, type Pace, type Rarity } from "./budget.ts";
import { counts, nameKey, tierCounts, type Ledger, type LootThing } from "./ledger.ts";
import { weaponWord, type SlotSpec } from "./slots.ts";

export type Refusal = { key: string; reason: string };
export type Checked = { accepted: LootThing[]; refused: Refusal[] };

const WEAPON_CATEGORY = /^(weapon|оружие)$/i;
const distinct = (name: string) => nameKey(name).split(" ").filter((word) => word.length > 3);

/** Does a thing change something, by its record (not by its prose)? */
export function changesSomething(thing: Pick<LootThing, "change" | "opens" | "fragments">): string | null {
  const change = thing.change;
  if (!change) return "it changes nothing: give it a change (a number, an ability, a secret with a history, or the only one of its kind).";
  if (!change.text) return "its change has no words: say what it does in the rules' words.";
  if (change.kind === "bonus") {
    const value = change.bonus?.value ?? change.rule?.bonus ?? 0;
    if (!value && !change.rule?.damage) return "a bonus change needs its number (+1 … +3) or its extra damage die.";
    if (Math.abs(value) > 3) return "a bonus moves a number by +1 … +3 on the 5e ladder; more is outside the system's bounds.";
  }
  if (change.kind === "secret" && thing.fragments.length < 2) return "a thing whose change is its secret needs the history to tell: at least two fragments.";
  return null;
}

/** The check of one batch against the slots, the ledger and the budget at the party's level. `playerLine`: the player's
 * line of the turn (on-the-spot seeding only): a thing whose distinctive name the player wrote is refused. */
export function checkSeed(batch: readonly LootThing[], slots: readonly SlotSpec[], ledger: Pick<Ledger, "things" | "pace">, partyLevel: number,
  options: { playerLine?: string; pace?: Pace } = {}): Checked {
  const pace = options.pace ?? ledger.pace;
  const tier = tierOf(partyLevel);
  const budget = budgetAt(partyLevel, pace, tierCounts(ledger, tier));
  const left = Object.fromEntries(budget.rows.map((row) => [row.rarity, row.left])) as Record<Rarity, number>;
  const allowance = Object.fromEntries(budget.rows.map((row) => [row.rarity, row.allowance])) as Record<Rarity, number>;
  const taken = new Set(ledger.things.map((row) => nameKey(row.name)));
  const keys = new Set(ledger.things.map((row) => row.key));
  const filled = new Map<string, number>();
  const hoards = new Set(ledger.things.filter((row) => row.coins).map((row) => `${row.where.levelId ?? ""}|${row.where.node ?? ""}|${row.where.placeId ?? ""}`));
  const wish = (options.playerLine ?? "").normalize("NFKC").toLocaleLowerCase();
  const accepted: LootThing[] = [], refused: Refusal[] = [];
  const refuse = (thing: LootThing, reason: string) => refused.push({ key: thing.key, reason: `${thing.name}: ${reason}` });
  for (const thing of batch) {
    const slot = slots.find((row) => row.key === thing.slotKey && (row.slot === thing.slot)) ?? slots.find((row) => row.slot === thing.slot && sameWhere(row, thing));
    if (keys.has(thing.key)) { refuse(thing, `the key "${thing.key}" is on the ledger already.`); continue; }
    if (taken.has(nameKey(thing.name))) { refuse(thing, "a thing of that name is on the ledger already (no repeats)."); continue; }
    if (!slot) { refuse(thing, `no ${thing.slot} slot is at ${thing.where.label || "that place"}: fill one of the slots given.`); continue; }
    const filledCount = filled.get(slot.key) ?? 0;
    if (slot.slot !== "trimmings" && filledCount >= 1) { refuse(thing, `the slot ${slot.key} is filled already.`); continue; }
    if (wish && thing.name && distinct(thing.name).length && distinct(thing.name).every((word) => wish.includes(word))) {
      refuse(thing, "the player's own words name it: a thing comes from the seed or a budgeted call, never from the player's wish line."); continue;
    }
    if (counts(thing)) {
      if (allowance[thing.rarity] === 0) { refuse(thing, `${thing.rarity} is not awarded in tier ${tier} (DMG 2024, Magic Items Awarded by Level).`); continue; }
      if (left[thing.rarity] <= 0) { refuse(thing, `the tier's ${thing.rarity} budget is spent (${allowance[thing.rarity]} at party level ${partyLevel}, pace ${pace}): choose a lower rarity.`); continue; }
    }
    // the slot's own rule
    let problem: string | null = null;
    if (slot.slot === "foe" && slot.foe) {
      const weapon = WEAPON_CATEGORY.test(thing.category) || !!weaponWord(thing.name);
      if (slot.foe.beast === true && (thing.change || thing.coins || counts(thing))) problem = `${slot.foe.name} is a beast: it carries a story at most (a mundane thing, no change).`;
      else if (weapon && slot.foe.beast === true) problem = `${slot.foe.name} is a beast and fights with no weapon.`;
      else if (weapon && slot.foe.attack && weaponWord(slot.foe.attack) && weaponWord(`${thing.name} ${thing.line} ${thing.category}`) !== weaponWord(slot.foe.attack)
        && !`${thing.name} ${thing.line}`.toLocaleLowerCase().includes(weaponWord(slot.foe.attack)!)) problem = `${slot.foe.name} fights with ${slot.foe.attack}: its weapon is that thing, not another.`;
      else if (slot.foe.named && !thing.named && thing.change) problem = `${slot.foe.name} is named: its thing is named too (a name of its own, like Backbiter).`;
    }
    if (!problem && slot.changing) problem = changesSomething(thing);
    if (!problem && slot.scene && thing.scene.length < 2) problem = "this slot comes as a scene of three records: two more beside the thing (the skeleton, the note) in scene.";
    if (!problem && slot.slot === "trimmings") {
      if (thing.change && thing.change.kind !== "unique") problem = "a trimming is never the reward: a thing that changes something goes in another slot.";
      else if (thing.coins) {
        const hoard = `${thing.where.levelId ?? ""}|${thing.where.node ?? ""}|${thing.where.placeId ?? ""}`;
        if (hoards.has(hoard)) problem = "coins are pooled into one hoard a place: add to that hoard instead of a second.";
        else hoards.add(hoard);
      }
    }
    if (!problem && thing.opens?.level !== null && thing.opens?.level !== undefined && thing.opens.level <= partyLevel) problem = `it opens at level ${thing.opens.level}, which the party has reached: give it its power now, or a later level.`;
    if (problem) { refuse(thing, problem); continue; }
    accepted.push(thing);
    taken.add(nameKey(thing.name)); keys.add(thing.key); filled.set(slot.key, filledCount + 1);
    if (counts(thing)) left[thing.rarity] -= 1;
  }
  // the boss's thing is bigger than the level's others (by rarity; a tie stands when nothing else outranks it)
  const boss = accepted.find((row) => row.slot === "boss");
  if (boss) {
    const level = boss.where.levelId;
    const others = [...ledger.things.filter((row) => row.where.levelId === level && row.where.levelId), ...accepted.filter((row) => row !== boss && row.where.levelId === level)];
    const bigger = others.find((row) => rarityRank(row.rarity) > rarityRank(boss.rarity));
    if (bigger) {
      accepted.splice(accepted.indexOf(boss), 1);
      refused.push({ key: boss.key, reason: `${boss.name}: the boss's thing must be the biggest of its level, and ${bigger.name} is ${bigger.rarity}.` });
    }
  }
  return { accepted, refused };
}

function sameWhere(slot: SlotSpec, thing: LootThing): boolean {
  if (slot.where.foe) return thing.where.foe === slot.where.foe;
  if (slot.where.node) return thing.where.levelId === slot.where.levelId && thing.where.node === slot.where.node;
  if (slot.where.questRef) return thing.where.questRef === slot.where.questRef;
  // odd and trimmings: anywhere on the level / in the settlement (the thing names its node or place)
  if (slot.where.levelId) return thing.where.levelId === slot.where.levelId;
  return !!thing.where.placeId;
}
