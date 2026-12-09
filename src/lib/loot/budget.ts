// LOOT_1 Part 2 items 2–2b: the budget — the 2024 Dungeon Master's Guide's «Magic Items Awarded by Level» table (p. 218),
// as Roll20's compendium reproduces it and the EN World thread «"No magic items are necessary" vs Magic Items Awarded by
// Level» quotes its endpoints (by the end of level 10: 1 very rare, 7 rare, 30+ common and uncommon). Per party, per tier
// of play. The table is per level gained, whatever the number of places (item 2a): the ledger keeps OWED — what the table
// awards up to the party's level, less what was found — and a planned place takes a share of what is owed and not yet
// lying unfound in a place still open. Owed accrues by XP (item 2b (ii)): at 10.5 half of the eleventh level's things are
// owed. A rarity with less than half a thing accrued is not in the budget at all (no legendary at level 2). The budget is
// a floor and a rate, never a ceiling (2b): the validator steps a planned thing past the share a rung lower or puts it to
// sleep until a level or two ahead (validate.ts). The owner's pace (sparse / table / generous) scales it; «generous»
// (×1.5) is the default. Pure.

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

export const PACES = ["sparse", "table", "generous"] as const;
export type Pace = (typeof PACES)[number];
/** The owner's dial (Settings): «table» is the DMG; sparse halves it, generous adds half. */
export const PACE_FACTOR: Record<Pace, number> = { sparse: 0.5, table: 1, generous: 1.5 };
/** The owner, 22:55: «перебор прикольных предметов лучше, чем недобор, но не засыпать легендарками» — generous. */
export const DEFAULT_PACE: Pace = "generous";
/** A planned place (a dungeon level, a settlement) takes this share of what is owed and not lying elsewhere unfound; the
 * rest stays for the next place, so a place skipped makes the next richer. */
export const PLACE_SHARE = 0.5;
/** The 2024 Player's Handbook's Character Advancement: the XP to reach a level (index: level − 1). */
export const XP_THRESHOLDS = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000] as const;

export const tierOf = (level: number): Tier => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1);
const clampLevel = (level: number) => Math.max(1, Math.min(20, Math.floor(Number.isFinite(level) ? level : 1)));
const round2 = (n: number) => Math.round(n * 100) / 100;

/** The party's progress: its level plus the share of the way to the next by XP. With no XP on the record (the app keeps
 * none today: LOOT_1 Part 1) it is the level's start. */
export function progressOf(level: number, xp: number | null = null): number {
  const l = clampLevel(level);
  if (typeof xp !== "number" || !Number.isFinite(xp) || l >= 20) return l;
  const from = XP_THRESHOLDS[l - 1], to = XP_THRESHOLDS[l];
  return l + Math.max(0, Math.min(0.99, (xp - from) / (to - from)));
}
type CharacterRecord = { stats?: Record<string, unknown> | null; character_sheet?: unknown } | null | undefined;
const numberOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);
/** A character's level as the records keep it: the sheet's (a level up raises it through upsert_character sheet) or the
 * stat block's, the higher of the two; null when neither holds one. One reader for the seeding, the tool and the notes. */
export function recordLevel(row: CharacterRecord): number | null {
  const sheet = numberOf((row?.character_sheet as { level?: unknown } | null | undefined)?.level), stats = numberOf(row?.stats?.level);
  return sheet === null && stats === null ? null : Math.round(Math.max(sheet ?? 0, stats ?? 0));
}
/** A character's progress by its record: its level (else 1) and the XP share of the next when the record keeps XP. */
export function recordProgress(row: CharacterRecord): number {
  const xp = numberOf(row?.stats?.xp) ?? numberOf(row?.stats?.experience);
  return progressOf(recordLevel(row) ?? 1, xp);
}
/** The things of a rarity one level brings: the tier's count over the tier's levels, at the pace. */
export function perLevel(level: number, rarity: Rarity, pace: Pace): number {
  const tier = tierOf(clampLevel(level)), [from, to] = TIER_LEVELS[tier];
  return (DMG_2024_TABLE[tier][rarity] / (to - from + 1)) * PACE_FACTOR[pace];
}
/** What the table awards of a rarity up to the party's progress: every level gained so far, and the next level's share
 * by XP (at 10.5, half of the eleventh). Fractional, per party, at the pace. */
export function accrued(progress: number, rarity: Rarity, pace: Pace): number {
  const p = Math.max(1, Math.min(20, Number.isFinite(progress) ? progress : 1)), whole = Math.floor(p), part = p - whole;
  let sum = 0;
  for (let level = 1; level <= whole; level += 1) sum += perLevel(level, rarity, pace);
  if (part > 0 && whole < 20) sum += part * perLevel(whole + 1, rarity, pace);
  return sum;
}
/** The highest rarity in the budget at this progress: half a thing accrued at least. */
export function topRarity(progress: number, pace: Pace): Rarity {
  for (const rarity of [...RARITIES].reverse()) if (accrued(progress, rarity, pace) >= 0.5) return rarity;
  return "common";
}

export type BudgetRow = { rarity: Rarity; accrued: number; found: number; open: number; owed: number; available: number; allowance: number };
export type Budget = { progress: number; level: number; tier: Tier; pace: Pace; share: number; top: Rarity; rows: BudgetRow[] };

/** The budget at the party's progress. `found`: things found or taken, by rarity (any tier); `open`: things placed and
 * not yet found in a place still open. owed = accrued − found; available = owed − open; `allowance`: how many of a
 * rarity this place (its `share` of what is available) or this on-the-spot seed (share 1) may hold, rounded. */
export function budgetAt(progress: number, pace: Pace, counts: { found: Partial<Record<Rarity, number>>; open: Partial<Record<Rarity, number>> }, share = 1): Budget {
  const p = Math.max(1, Math.min(20, progress)), top = topRarity(p, pace);
  const rows = RARITIES.map((rarity) => {
    const sum = accrued(p, rarity, pace), found = counts.found[rarity] ?? 0, open = counts.open[rarity] ?? 0;
    const owed = Math.max(0, sum - found), available = Math.max(0, owed - open);
    const allowance = rarityRank(rarity) > rarityRank(top) ? 0 : Math.floor(available * share + 0.5);
    return { rarity, accrued: round2(sum), found, open, owed: round2(owed), available: round2(available), allowance };
  });
  return { progress: round2(p), level: clampLevel(p), tier: tierOf(clampLevel(p)), pace, share, top, rows };
}

/** Item 2b (i): the level a thing past the budget wakes at — the first of the next two levels at which one more of its
 * rarity is owed (`held`: found and lying unfound of that rarity), else two ahead; null at level 20 (it is simply given). */
export function wakeLevel(progress: number, rarity: Rarity, pace: Pace, held: number): number | null {
  const level = clampLevel(progress);
  if (level >= 20) return null;
  for (const next of [level + 1, level + 2]) if (next <= 20 && accrued(next, rarity, pace) - held >= 1) return next;
  return Math.min(20, level + 2);
}

/** The budget in a line the DM (or the seeding call) reads. */
export function budgetLine(budget: Budget): string {
  const live = budget.rows.filter((row) => rarityRank(row.rarity) <= rarityRank(budget.top));
  const owed = live.map((row) => `${row.rarity} ${row.owed}${row.open ? ` (${row.open} lying unfound)` : ""}`).join(", ");
  const here = live.filter((row) => row.allowance > 0).map((row) => `${row.rarity} ${row.allowance}`).join(", ");
  const above = RARITIES.filter((rarity) => rarityRank(rarity) > rarityRank(budget.top));
  return `Party level ${budget.progress} (pace ${budget.pace}); owed by the DMG 2024 table up to this level, less what was found: ${owed}. `
    + `${budget.share < 1 ? "This place's share" : "May be placed now"}: ${here || "nothing past the slots' due"}${above.length ? `; not yet in the budget: ${above.join(", ")}` : ""}.`;
}
