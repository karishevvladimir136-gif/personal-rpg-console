// LEVELING_1: the published numbers the level, the budget and the stat check stand on (D&D 5e, the 2024 rules where they
// differ). Taken from the published discussion of the books, not copied from them; every table names where it was read
// in docs/runs/leveling-1-report.md. Pure numbers, client-safe; the rest of src/lib/leveling reads them from here only.

/** The XP a character needs to reach each level (index = level; the PHB's advancement table, unchanged in 2024). */
export const XP_FOR_LEVEL: readonly number[] = [0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000,
  165000, 195000, 225000, 265000, 305000, 355000];
export const MAX_LEVEL = 20;

/** The 2024 DMG's XP budget per character by the party's level: Low, Moderate, High (index = level). The fight's budget is
 * this times the number of characters; the foes' stat-block XP is spent against it with no multiplier for their number. */
export const BUDGET_PER_CHARACTER: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000],
];

/** The challenge ratings in order (the fractions first), and a stat block's XP by its CR (CR 0: 10, or 0 for a creature
 * with no attack worth the name — the DM may say so). A skeleton (CR 1/4) is 50 XP; a wraith (CR 5) 1,800. */
export const CRS = ["0", "1/8", "1/4", "1/2", ...Array.from({ length: 30 }, (_, index) => String(index + 1))] as const;
export const XP_BY_CR: Readonly<Record<string, number>> = {
  "0": 10, "1/8": 25, "1/4": 50, "1/2": 100, "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800, "6": 2300, "7": 2900, "8": 3900, "9": 5000,
  "10": 5900, "11": 7200, "12": 8400, "13": 10000, "14": 11500, "15": 13000, "16": 15000, "17": 18000, "18": 20000, "19": 22000, "20": 25000,
  "21": 33000, "22": 41000, "23": 50000, "24": 62000, "25": 75000, "26": 90000, "27": 105000, "28": 120000, "29": 135000, "30": 155000,
};

/** «Monster statistics by challenge rating» (the 2014 DMG's creature-building table; the 2024 DMG prints none): by CR —
 * armour class, hit points (low–high), attack bonus, damage per round (low–high), save DC. A homebrew foe is checked
 * against its row; a published stat block often strays from it on purpose and is never checked. */
export type CrRow = { cr: string; ac: number; hp: [number, number]; attack: number; dpr: [number, number]; dc: number };
const row = (cr: string, ac: number, hp: [number, number], attack: number, dpr: [number, number], dc: number): CrRow => ({ cr, ac, hp, attack, dpr, dc });
export const STATS_BY_CR: readonly CrRow[] = [
  row("0", 13, [1, 6], 3, [0, 1], 13), row("1/8", 13, [7, 35], 3, [2, 3], 13), row("1/4", 13, [36, 49], 3, [4, 5], 13),
  row("1/2", 13, [50, 70], 3, [6, 8], 13), row("1", 13, [71, 85], 3, [9, 14], 13), row("2", 13, [86, 100], 3, [15, 20], 13),
  row("3", 13, [101, 115], 4, [21, 26], 13), row("4", 14, [116, 130], 5, [27, 32], 14), row("5", 15, [131, 145], 6, [33, 38], 15),
  row("6", 15, [146, 160], 6, [39, 44], 15), row("7", 15, [161, 175], 6, [45, 50], 15), row("8", 16, [176, 190], 7, [51, 56], 16),
  row("9", 16, [191, 205], 7, [57, 62], 16), row("10", 17, [206, 220], 7, [63, 68], 16), row("11", 17, [221, 235], 8, [69, 74], 17),
  row("12", 17, [236, 250], 8, [75, 80], 17), row("13", 18, [251, 265], 8, [81, 86], 18), row("14", 18, [266, 280], 8, [87, 92], 18),
  row("15", 18, [281, 295], 8, [93, 98], 18), row("16", 18, [296, 310], 9, [99, 104], 18), row("17", 19, [311, 325], 10, [105, 110], 19),
  row("18", 19, [326, 340], 10, [111, 116], 19), row("19", 19, [341, 355], 10, [117, 122], 19), row("20", 19, [356, 400], 10, [123, 140], 19),
  row("21", 19, [401, 445], 11, [141, 158], 20), row("22", 19, [446, 490], 11, [159, 176], 20), row("23", 19, [491, 535], 11, [177, 194], 20),
  row("24", 19, [536, 580], 12, [195, 212], 21), row("25", 19, [581, 625], 12, [213, 230], 21), row("26", 19, [626, 670], 12, [231, 248], 21),
  row("27", 19, [671, 715], 13, [249, 266], 22), row("28", 19, [716, 760], 13, [267, 284], 22), row("29", 19, [761, 805], 13, [285, 302], 22),
  row("30", 19, [806, 850], 14, [303, 320], 23),
];

/** The SRD classes' hit die (the level-up's hit points: the die + Constitution, at least 1). */
export const HIT_DIE: Readonly<Record<string, number>> = {
  barbarian: 12, fighter: 10, paladin: 10, ranger: 10, artificer: 8, bard: 8, cleric: 8, druid: 8, monk: 8, rogue: 8, warlock: 8, sorcerer: 6, wizard: 6,
};

/** «1/4», «0.25», «¼», «5», 5 → the CR's canonical name; null when it is not a challenge rating. */
export function crName(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value === 0.125) return "1/8";
    if (value === 0.25) return "1/4";
    if (value === 0.5) return "1/2";
    return Number.isInteger(value) && value >= 0 && value <= 30 ? String(value) : null;
  }
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/^(?:cr|ко|уо|оп)\s*/iu, "").replace(/\s+/g, "").replace("⅛", "1/8").replace("¼", "1/4").replace("½", "1/2").replace(",", ".");
  if (/^1\/[248]$/.test(text)) return text;
  const number = Number(text);
  return Number.isFinite(number) && text !== "" ? crName(number) : null;
}
export const xpOfCr = (cr: string): number => XP_BY_CR[cr] ?? 0;
export const crIndex = (cr: string): number => CRS.indexOf(cr as (typeof CRS)[number]);
export const levelClamp = (level: number) => Math.max(1, Math.min(MAX_LEVEL, Math.round(level)));
