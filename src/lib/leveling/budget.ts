// LEVELING_1 Part 3: fights built on the band's budget (the 2024 DMG's way): the band's level × the party's size gives Low,
// Moderate and High; the foes' stat-block XP is summed with no multiplier for their number; the fight is REPORTED to the
// DM as low / moderate / high / deadly, and REFUSED only when deadly beyond the band's High by more than the owner's factor
// (default ×1.5) — unless the DM says the story wants it (`deliberate: true`: the dragon the rumours warned of). A homebrew
// foe's numbers are checked against «monster stats by CR» for its CR and the DM is told where they stray (never refused: a
// glass cannon is a design). Pure.
import { BUDGET_PER_CHARACTER, STATS_BY_CR, crIndex, crName, levelClamp, xpOfCr, type CrRow } from "./tables.ts";

export type Rating = "low" | "moderate" | "high" | "deadly";
export type Budget = { level: number; size: number; low: number; moderate: number; high: number };

export function budgetFor(level: number, size: number): Budget {
  const [low, moderate, high] = BUDGET_PER_CHARACTER[levelClamp(level)];
  const n = Math.max(1, Math.round(size));
  return { level: levelClamp(level), size: n, low: low * n, moderate: moderate * n, high: high * n };
}
/** The word for a fight's XP against a budget: within Low, Moderate, High, or past High. */
export function rate(xp: number, budget: Budget): Rating {
  return xp <= budget.low ? "low" : xp <= budget.moderate ? "moderate" : xp <= budget.high ? "high" : "deadly";
}

export type FoeIn = { id: string; name: string; cr: unknown; homebrew?: boolean; hp?: number | null; ac?: number | null; attack?: number | null; dpr?: number | null };
export type FightCheck = {
  /** The foes with a challenge rating, and those the DM gave none (not counted: the check says so). */
  counted: { id: string; name: string; cr: string; xp: number }[];
  unrated: string[];
  xp: number;
  band: Budget;
  rating: Rating;
  /** How far past the band's High (xp / high), when deadly. */
  overHigh: number | null;
  /** The same fight against the party's own level, when the band is another level. */
  party: { budget: Budget; rating: Rating } | null;
  refused: boolean;
  deliberate: boolean;
  /** Each homebrew foe's numbers that stray from its CR's row. */
  strays: string[];
};

/** The fight against the band's budget (and the party's own level, when they differ). */
export function checkFight(input: { foes: readonly FoeIn[]; bandLevel: number; partyLevel: number; partySize: number; deadlyFactor: number; deliberate: boolean }): FightCheck {
  const counted: FightCheck["counted"] = [], unrated: string[] = [], strays: string[] = [];
  for (const foe of input.foes) {
    const cr = crName(foe.cr);
    if (!cr) { unrated.push(foe.name); continue; }
    counted.push({ id: foe.id, name: foe.name, cr, xp: xpOfCr(cr) });
    if (foe.homebrew) strays.push(...strayLines(foe.name, cr, foe));
  }
  const xp = counted.reduce((sum, row) => sum + row.xp, 0);
  const band = budgetFor(input.bandLevel, input.partySize);
  const rating = rate(xp, band);
  const overHigh = rating === "deadly" ? Math.round((xp / band.high) * 100) / 100 : null;
  const refused = rating === "deadly" && !input.deliberate && xp > band.high * input.deadlyFactor;
  const party = levelClamp(input.partyLevel) !== band.level ? (() => { const budget = budgetFor(input.partyLevel, input.partySize); return { budget, rating: rate(xp, budget) }; })() : null;
  return { counted, unrated, xp, band, rating, overHigh, party, refused, deliberate: input.deliberate, strays };
}

const rowOf = (cr: string): CrRow | null => STATS_BY_CR.find((row) => row.cr === cr) ?? null;
/** The CR whose row a value falls in (by a range: hit points, damage per round). */
function crByRange(value: number, pick: (row: CrRow) => [number, number]): string {
  const rows = STATS_BY_CR;
  if (value < pick(rows[0])[0]) return rows[0].cr;
  for (const row of rows) if (value <= pick(row)[1]) return row.cr;
  return rows[rows.length - 1].cr;
}
/** The CR nearest a single number (armour class, attack bonus): the first row that reaches it. */
function crByNumber(value: number, pick: (row: CrRow) => number): string {
  const rows = STATS_BY_CR;
  for (const row of rows) if (pick(row) >= value) return row.cr;
  return rows[rows.length - 1].cr;
}
/** Where a homebrew foe's numbers stray from its CR: two rows or more away (one row is the table's own slack). */
export function strayLines(name: string, cr: string, foe: Pick<FoeIn, "hp" | "ac" | "attack" | "dpr">): string[] {
  const row = rowOf(cr);
  if (!row) return [];
  const at = crIndex(cr);
  const out: string[] = [];
  const far = (other: string) => Math.abs(crIndex(other) - at) >= 2;
  if (typeof foe.hp === "number" && foe.hp > 0) { const c = crByRange(foe.hp, (r) => r.hp); if (far(c)) out.push(`${name}: HP ${foe.hp} is CR ${c}'s (CR ${cr}: ${row.hp[0]}–${row.hp[1]})`); }
  if (typeof foe.dpr === "number" && foe.dpr >= 0) { const c = crByRange(foe.dpr, (r) => r.dpr); if (far(c)) out.push(`${name}: ${foe.dpr} damage a round is CR ${c}'s (CR ${cr}: ${row.dpr[0]}–${row.dpr[1]})`); }
  if (typeof foe.ac === "number" && Math.abs(foe.ac - row.ac) >= 3) out.push(`${name}: AC ${foe.ac} is CR ${crByNumber(foe.ac, (r) => r.ac)}'s (CR ${cr}: ${row.ac})`);
  if (typeof foe.attack === "number" && Math.abs(foe.attack - row.attack) >= 3) out.push(`${name}: +${foe.attack} to hit is CR ${crByNumber(foe.attack, (r) => r.attack)}'s (CR ${cr}: +${row.attack})`);
  return out;
}

const thousands = (n: number) => n.toLocaleString("en-US");
/** The check in one or two lines for the DM (the combat start receipt carries it). */
export function fightLine(check: FightCheck): string {
  if (!check.counted.length) return check.unrated.length ? `Budget not checked: no challenge rating given (cr on the hp rows) for ${check.unrated.join(", ")}.` : "";
  const b = check.band;
  const head = `Budget: ${thousands(check.xp)} XP against the band's level ${b.level} for ${b.size} (low ${thousands(b.low)} / moderate ${thousands(b.moderate)} / high ${thousands(b.high)}): ${check.rating}`
    + (check.overHigh ? ` (×${check.overHigh} the High)` : "") + (check.deliberate && check.rating === "deadly" ? ", deliberate" : "") + ".";
  const party = check.party ? ` Against the party's own level ${check.party.budget.level}: ${check.party.rating}.` : "";
  const unrated = check.unrated.length ? ` Not counted (no cr): ${check.unrated.join(", ")}.` : "";
  const strays = check.strays.length ? ` Homebrew strays from its CR (kept — say so if it is meant): ${check.strays.join("; ")}.` : "";
  return `${head}${party}${unrated}${strays}`;
}
/** The refusal's reason and hint. */
export function refusalOf(check: FightCheck, factor: number): { reason: string; hint: string } {
  const b = check.band;
  return {
    reason: `This fight is deadly beyond the band: ${thousands(check.xp)} XP against the High of ${thousands(b.high)} for the band's level ${b.level} and ${b.size} in the party — ×${check.overHigh}, past the owner's ×${factor}.`,
    hint: "Lay it within the band's budget (fewer or lesser foes), or start it with deliberate: true when the story wants a deadly fight (the thing the rumours warned of) — then the fiction must have said so.",
  };
}
