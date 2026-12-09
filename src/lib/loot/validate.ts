// LOOT_1 Part 2 items 2b and 4: the seeding's validator — budget and consistency only, never taste: the DM's design stands.
// The budget is a floor and a rate, never a ceiling (2b): a PLANNED thing (the seeding call of a level or a settlement) is
// never refused for its rarity — a rarity not yet in the budget comes down to the top one that is; past the place's share
// of what is owed it comes a rung lower, or asleep until a level or two ahead (`opens.level`; found at 10, wakes at 12 —
// a gift, not a refusal). The boss's room and the hidden place therefore always hold a changing thing; a boss's slot left
// empty is owed and taken on the spot whatever the budget. An ON-THE-SPOT thing (the DM's seed in play, Part 3 item 6) is
// refused above the budget with the reason — unless it fills a boss's or a hidden place's slot.
// Refused for consistency, each with its reason: a duplicate (of the ledger or of the batch); a thing in no slot of the
// place, or a slot filled twice; a weapon on a foe that has no attack, or not the weapon its attack names; gear on a beast
// (a story at most); a hidden place or a quest's reward without a thing that changes something (a number +1 … +3, a new
// ability, a secret with a history, the only one of its kind) — the ring «that glows and does nothing» is refused by the
// rule, not by a judge; a boss's thing that moves no number and opens no action; a trimming that changes something (a +1
// ring is a thing: 2b (iii)) or a second coin hoard at one place; the odd thing and the hidden place without their scene
// (three records: two and the thing); a shop's thing without a price; a thing taken from the player's own wish line (the
// owner, 22:49: «я хочу мега-меч — вот тебе мега-меч»). Pure.
import { budgetAt, LADDER, rarityRank, topRarity, wakeLevel, type Pace, type Rarity } from "./budget.ts";
import { counts, ledgerCounts, mechanical, nameKey, type Ledger, type LootThing } from "./ledger.ts";
import { weaponWord, type SlotSpec } from "./slots.ts";

export type Refusal = { key: string; reason: string };
export type Adjusted = { key: string; note: string };
export type Checked = { accepted: LootThing[]; refused: Refusal[]; adjusted: Adjusted[] };

const WEAPON_CATEGORY = /^(weapon|оружие)$/i;
const distinct = (name: string) => nameKey(name).split(" ").filter((word) => word.length > 3);
/** The slots the budget never empties (2b (i)). */
export const PROTECTED = new Set(["boss", "hidden"]);

/** Does a thing change something, by its record (not by its prose)? */
export function changesSomething(thing: Pick<LootThing, "change" | "opens" | "fragments">): string | null {
  const change = thing.change;
  if (!change) return "it changes nothing: give it a change (a number, an ability, a secret with a history, or the only one of its kind).";
  if (!change.text) return "its change has no words: say what it does in the rules' words.";
  if (change.kind === "bonus") {
    const value = change.bonus?.value ?? change.rule?.bonus ?? thing.opens?.bonus?.value ?? thing.opens?.rule?.bonus ?? 0;
    if (!value && !change.rule?.damage && !thing.opens?.rule?.damage) return "a bonus change needs its number (+1 … +3) or its extra damage die.";
    if (Math.abs(value) > 3) return "a bonus moves a number by +1 … +3 on the 5e ladder; more is outside the system's bounds.";
  }
  if (change.kind === "secret" && thing.fragments.length < 2) return "a thing whose change is its secret needs the history to tell: at least two fragments.";
  return null;
}

/** The thing asleep until `level`: what it does now moves to what wakes (the item record gets it on loot wake). */
function asleep(thing: LootThing, level: number): LootThing {
  const change = thing.change!;
  const rule = { ...(change.rule ?? {}), ...(thing.opens?.rule ?? {}) };
  return { ...thing, change: { ...change, bonus: null, rule: null },
    opens: { level: Math.max(level, thing.opens?.level ?? 0), attunement: thing.opens?.attunement ?? null, text: thing.opens?.text || change.text,
      rule: Object.keys(rule).length ? rule : null, bonus: change.bonus ?? thing.opens?.bonus ?? null } };
}
const lower = (rarity: Rarity): Rarity | null => { const at = rarityRank(rarity); return at > 1 ? (LADDER[at - 1] as Rarity) : null; };

/** The check of one batch against the slots, the ledger and the budget at the party's progress (its level plus the XP
 * share of the next). `share`: a planned place's share of what is available (PLACE_SHARE); 1 on the spot. `source`:
 * «seed» (planned — never refused for budget) or «spot» (refused above budget unless it fills a boss's or hidden slot).
 * `playerLine`: the player's line of the turn: a thing whose distinctive name the player wrote is refused. */
export function checkSeed(batch: readonly LootThing[], slots: readonly SlotSpec[], ledger: Pick<Ledger, "things" | "pace" | "scopes">, progress: number,
  options: { playerLine?: string; pace?: Pace; share?: number; source?: "seed" | "spot" } = {}): Checked {
  const pace = options.pace ?? ledger.pace, source = options.source ?? "seed";
  const level = Math.floor(progress);
  const tally = ledgerCounts(ledger);
  const budget = budgetAt(progress, pace, tally, options.share ?? 1);
  const top = topRarity(progress, pace);
  const left = Object.fromEntries(budget.rows.map((row) => [row.rarity, row.allowance])) as Record<Rarity, number>;
  const held = (rarity: Rarity) => (tally.found[rarity] ?? 0) + (tally.open[rarity] ?? 0);
  const taken = new Set(ledger.things.map((row) => nameKey(row.name)));
  const keys = new Set(ledger.things.map((row) => row.key));
  const filled = new Map<string, number>();
  const hoards = new Set(ledger.things.filter((row) => row.coins).map((row) => `${row.where.levelId ?? ""}|${row.where.node ?? ""}|${row.where.placeId ?? ""}`));
  const wish = (options.playerLine ?? "").normalize("NFKC").toLocaleLowerCase();
  const accepted: LootThing[] = [], refused: Refusal[] = [], adjusted: Adjusted[] = [];
  const refuse = (thing: LootThing, reason: string) => refused.push({ key: thing.key, reason: `${thing.name}: ${reason}` });
  // the boss's and the hidden places' things take the budget first: the slot beats the budget
  const order = [...batch].sort((a, b) => Number(PROTECTED.has(b.slot)) - Number(PROTECTED.has(a.slot)) || Number(b.slot === "boss") - Number(a.slot === "boss"));
  for (const raw of order) {
    let thing = raw;
    const note = (text: string) => { thing = { ...thing, adjusted: thing.adjusted ? `${thing.adjusted}; ${text}` : text }; adjusted.push({ key: thing.key, note: `${thing.name}: ${text}` }); };
    const slot = slots.find((row) => row.key === thing.slotKey && row.slot === thing.slot) ?? slots.find((row) => row.slot === thing.slot && sameWhere(row, thing));
    if (keys.has(thing.key)) { refuse(thing, `the key "${thing.key}" is on the ledger already.`); continue; }
    if (taken.has(nameKey(thing.name))) { refuse(thing, "a thing of that name is on the ledger already (no repeats)."); continue; }
    if (!slot) { refuse(thing, `no ${thing.slot} slot is at ${thing.where.label || "that place"}: fill one of the slots given.`); continue; }
    const filledCount = filled.get(slot.key) ?? 0;
    if (slot.slot !== "trimmings" && filledCount >= (slot.slot === "shop" ? 2 : 1)) { refuse(thing, `the slot ${slot.key} is filled already.`); continue; }
    if (wish && thing.name && distinct(thing.name).length && distinct(thing.name).every((word) => wish.includes(word))) {
      refuse(thing, "the player's own words name it: a thing comes from the seed or a budgeted call, never from the player's wish line."); continue;
    }
    // the ladder: a thing that moves a number is on it (a +1 ring at the lowest rung at least); a story thing is not
    if (mechanical(thing) && thing.rarity === "mundane") { thing = { ...thing, rarity: "common" }; note("it moves a number: on the ladder at common"); }
    if (!mechanical(thing) && thing.rarity !== "mundane") thing = { ...thing, rarity: "mundane" };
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
    if (!problem && slot.slot === "boss" && !mechanical(thing)) problem = "the boss's thing moves a number on the sheet or opens an action (a story alone is the odd thing's).";
    if (!problem && slot.changing) problem = changesSomething(thing);
    if (!problem && slot.nodes && !(thing.where.node && slot.nodes.includes(thing.where.node))) problem = `name its node: one of ${slot.nodes.join(", ")} (a thing on a node the level lacks is never found).`;
    if (!problem && slot.scene && thing.scene.length < 2) problem = "this slot comes as a scene of three records: two more beside the thing (the skeleton, the note) in scene.";
    if (!problem && slot.slot === "trimmings") {
      if (mechanical(thing)) problem = "a trimming changes nothing (coins, a basic potion, a torch, rope); a +1 or a new action is a thing — it counts in the budget, in another slot.";
      else if (thing.change && thing.change.kind !== "unique") problem = "a trimming is never the reward: a thing with a secret goes in another slot.";
      else if (thing.coins) {
        const hoard = `${thing.where.levelId ?? ""}|${thing.where.node ?? ""}|${thing.where.placeId ?? ""}`;
        if (hoards.has(hoard)) problem = "coins are pooled into one hoard a place: add to that hoard instead of a second.";
        else hoards.add(hoard);
      }
    }
    if (!problem && slot.slot === "shop" && !(thing.value && thing.value > 0)) problem = "a shop's thing has its price (value, in the campaign's money).";
    if (!problem && thing.opens?.level !== null && thing.opens?.level !== undefined && thing.opens.level <= level) problem = `it opens at level ${thing.opens.level}, which the party has reached: give it its power now, or a later level.`;
    if (problem) { refuse(thing, problem); continue; }
    // the budget: the rarity, never the thing (2b)
    if (counts(thing)) {
      const bends = source === "seed" || PROTECTED.has(slot.slot);
      let rarity: Rarity = thing.rarity;
      if (rarityRank(rarity) > rarityRank(top)) {
        if (!bends) { refuse(thing, `${rarity} is not in the budget at party level ${budget.progress} (the top is ${top}; DMG 2024, Magic Items Awarded by Level).`); continue; }
        note(`${rarity} is not yet in the budget at party level ${budget.progress}: ${top}`);
        rarity = top;
      }
      if (left[rarity] <= 0) {
        if (!bends) { refuse(thing, `the owed ${rarity} budget is spent (pace ${pace}, party level ${budget.progress}): a lower rarity, a trimming, or later.`); continue; }
        const down = lower(rarity);
        const wake = wakeLevel(progress, rarity, pace, held(rarity));
        if (down && left[down] > 0) { note(`past the owed ${rarity} share: a rung lower, ${down}`); rarity = down; }
        else if (wake !== null && thing.change) { thing = asleep({ ...thing, rarity }, wake); note(`past the owed ${rarity} share: asleep until level ${wake}`); }
      }
      thing = { ...thing, rarity };
      if (left[rarity] > 0) left[rarity] -= 1;
    }
    accepted.push(thing);
    taken.add(nameKey(thing.name)); keys.add(thing.key); filled.set(slot.key, filledCount + 1);
  }
  // the boss's thing is the biggest of its level: a planned thing that outranks it comes down to it; an on-the-spot thing
  // that would outrank a level's boss is refused
  const boss = accepted.find((row) => row.slot === "boss") ?? ledger.things.find((row) => row.slot === "boss" && row.where.levelId && accepted.some((other) => other.where.levelId === row.where.levelId));
  if (boss && boss.where.levelId) {
    for (let i = accepted.length - 1; i >= 0; i -= 1) {
      const other = accepted[i];
      if (other === boss || other.where.levelId !== boss.where.levelId || !counts(other) || rarityRank(other.rarity) <= rarityRank(boss.rarity)) continue;
      if (source === "spot" && other.slot !== "boss") { accepted.splice(i, 1); refused.push({ key: other.key, reason: `${other.name}: the boss's thing (${boss.name}, ${boss.rarity}) is the biggest of this level.` }); continue; }
      if (counts(boss)) {
        const text = `the boss's thing is the biggest of its level: ${boss.rarity}`;
        accepted[i] = { ...other, rarity: boss.rarity, adjusted: other.adjusted ? `${other.adjusted}; ${text}` : text };
        adjusted.push({ key: other.key, note: `${other.name}: ${text}` });
      }
    }
  }
  // the batch's own order back (the protected slots went first only for the budget)
  const rank = new Map(batch.map((row, i) => [row.key, i]));
  accepted.sort((a, b) => (rank.get(a.key) ?? 0) - (rank.get(b.key) ?? 0));
  return { accepted, refused, adjusted };
}

function sameWhere(slot: SlotSpec, thing: LootThing): boolean {
  if (slot.where.foe) return thing.where.foe === slot.where.foe;
  if (slot.where.node) return thing.where.levelId === slot.where.levelId && thing.where.node === slot.where.node;
  if (slot.where.questRef) return thing.where.questRef === slot.where.questRef;
  // odd and trimmings: anywhere on the level / in the settlement (the thing names its node or place)
  if (slot.where.levelId) return thing.where.levelId === slot.where.levelId;
  return !!thing.where.placeId;
}
