// LOOT_1 Part 2 item 2: the budget — the 2024 Dungeon Master's Guide's «Magic Items Awarded by Level» table (p. 218),
// as Roll20's compendium reproduces it and the EN World thread «"No magic items are necessary" vs Magic Items Awarded by
// Level» quotes its endpoints (by the end of level 10: 1 very rare, 7 rare, 30+ common and uncommon). Per party, per tier
// of play (not cumulative), consumables included (a potion of healing is a common magic item). The DMG also says an
// adventure may stock 25 percent more than the table, rounded up (levels 1–4: fourteen rather than eleven), because not
// every placed thing is found: that is the seeding allowance; the found count is measured against the table itself.
// Scaled to the party's level inside a tier (linear), and to the campaign's pace (the owner's Settings: sparse / table /
// generous). Pure.

export const RARITIES = ["common", "uncommon", "rare", "very-rare", "legendary"] as const;
export type Rarity = (typeof RARITIES)[number];
/** A thing with no rarity on the system's ladder: coins, a mundane tool, a note, a story. Never counted. */
export type Ladder = Rarity | "mundane";
export const LADDER: readonly Ladder[] = ["mundane", ...RARITIES];
export const rarityRank = (rarity: Ladder): number => LADDER.indexOf(rarity);

export type Tier = 1 | 2 | 3 | 4;
export const TIER_LEVELS: Record<Tier, [number, number]> = { 1: [1, 4], 2: [5, 10], 3: [11, 16], 4: [17, 20] };
/** DMG 2024, Magic Items Awarded by Level: items per tier, per party. Rows sum to 11, 34, 30, 25 (100 in all). */
export const DMG_2024_TABLE: Record<Tier, Record<Rarity, number>> = {
  1: { common: 6, uncommon: 4, rare: 1, "very-rare": 0, legendary: 0 },
  2: { common: 10, uncommon: 17, rare: 6, "very-rare": 1, legendary: 0 },
  3: { common: 3, uncommon: 7, rare: 11, "very-rare": 7, legendary: 2 },
  4: { common: 0, uncommon: 0, rare: 5, "very-rare": 11, legendary: 9 },
};
/** The DMG's stocking margin: an adventure may hold 25 % more than the table (round up). */
export const STOCK_MARGIN = 1.25;

export const PACES = ["sparse", "table", "generous"] as const;
export type Pace = (typeof PACES)[number];
/** The owner's dial (Settings): «table» is the DMG; sparse halves it, generous adds half. */
export const PACE_FACTOR: Record<Pace, number> = { sparse: 0.5, table: 1, generous: 1.5 };

export const tierOf = (level: number): Tier => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1);
const clampLevel = (level: number) => Math.max(1, Math.min(20, Math.round(Number.isFinite(level) ? level : 1)));

/** The table's expected count of a rarity awarded within the party's current tier by the END of `level` (the tier's
 * share grows level by level, linearly). Fractional; per party, scaled by pace. */
export function expectedInTier(level: number, rarity: Rarity, pace: Pace = "table"): number {
  const l = clampLevel(level), tier = tierOf(l), [from, to] = TIER_LEVELS[tier];
  return DMG_2024_TABLE[tier][rarity] * ((l - from + 1) / (to - from + 1)) * PACE_FACTOR[pace];
}

/** How many things of a rarity may be SEEDED (placed on the ledger) in the current tier by the end of `level`: the
 * expected count with the DMG's 25 % stocking margin, rounded up. A rarity the tier never awards (0 in the table) has
 * no allowance at all — a very rare thing in tier 1 is refused whatever the pace. */
export function seedAllowance(level: number, rarity: Rarity, pace: Pace = "table"): number {
  const tier = tierOf(clampLevel(level));
  if (DMG_2024_TABLE[tier][rarity] === 0) return 0;
  return Math.ceil(expectedInTier(level, rarity, pace) * STOCK_MARGIN - 1e-9);
}

export type BudgetRow = { rarity: Rarity; table: number; expected: number; allowance: number; seeded: number; found: number; left: number };
export type Budget = { level: number; tier: Tier; pace: Pace; rows: BudgetRow[] };

/** The budget at the party's level against what the ledger already holds in this tier (seeded and found counts by
 * rarity; things of other tiers are not counted). `left`: how many more may be seeded now. */
export function budgetAt(level: number, pace: Pace, counts: { seeded: Partial<Record<Rarity, number>>; found: Partial<Record<Rarity, number>> }): Budget {
  const l = clampLevel(level), tier = tierOf(l);
  const rows = RARITIES.map((rarity) => {
    const allowance = seedAllowance(l, rarity, pace), seeded = counts.seeded[rarity] ?? 0;
    return { rarity, table: DMG_2024_TABLE[tier][rarity], expected: Number(expectedInTier(l, rarity, pace).toFixed(2)), allowance, seeded, found: counts.found[rarity] ?? 0, left: Math.max(0, allowance - seeded) };
  });
  return { level: l, tier, pace, rows };
}

/** The budget in a line the DM (or the seeding call) reads: what may still be placed, rarity by rarity. */
export function budgetLine(budget: Budget): string {
  const open = budget.rows.filter((row) => row.allowance > 0).map((row) => `${row.rarity} ${row.left} of ${row.allowance}`);
  const shut = budget.rows.filter((row) => row.allowance === 0).map((row) => row.rarity);
  return `Tier ${budget.tier} (party level ${budget.level}, pace ${budget.pace}); may still be placed: ${open.join(", ") || "nothing"}${shut.length ? `; not in this tier: ${shut.join(", ")}` : ""}.`;
}
