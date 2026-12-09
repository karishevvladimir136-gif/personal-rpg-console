// FIGHT_FEEL_1 Part 3 item 13 and Part 2 item 12: the band a fight is built against, and its budget.
//
// THE SEAM LEVELING_1 FILLS — `fightBand()` (filled in MERGE_ROUND_3, seam 2). Where leveling runs (a D&D 5e campaign
// whose hero's sheet has a level) the band is the place's own from LEVELING_1's record (`bands.ts`): the villain's keep
// stays level 10 whoever knocks; a planned range is the number its first visit locks (the party's earned level kept within
// the range); a place with no band of its own takes its parent's, else the party's earned level. The deadly factor is the
// record's (`lv_state`, the owner's 1.5 by default), and the rest's danger comes from the band: a dungeon level rolls (1–2
// on a d6), a wild place with a band rolls (1 on a d6; 1–2 when its band is above the party), a settlement never does, and
// a place with no band leaves the DM's «safe» standing — no flat 1-in-6. Elsewhere (another system) the band is the
// party's own level, as FIGHT_FEEL_1 built it. The XP budgets per character are the 2024 DMG's («XP Budget per
// Character», Low / Moderate / High), as published — the same table as LEVELING_1's `tables.ts`, so the two checks rate a
// fight the same (and in play only one of them runs: hooks.ts takes LEVELING_1's rating from the start's receipt).
import { bandAt, bandLevel } from "../leveling/bands.ts";
import type { LevelingRecord } from "../leveling/record.ts";
import { xpForCr } from "./stat-block.ts";

export type Difficulty = "low" | "moderate" | "high";
export type FightKind = "set-piece" | "road" | "boss";
export type Band = {
  /** The band's level: the place's own (leveling), else the party's — the mean of its members' levels, rounded. */
  level: number;
  /** Each character the budget counts (the hero and the companions with a level; at the place's level where it has a band). */
  characters: { name: string; level: number }[];
  /** Where the band came from: the place's own band (LEVELING_1's record), or the party's level. */
  source: "party" | "place";
  /** The chance a long rest here is interrupted, rolled once per rest (a d6 at or under it): 0 where it is safe. */
  restDanger: number;
  /** «Deadly beyond the factor»: the leveling record's (the owner's), else DEADLY_FACTOR. */
  deadlyFactor: number;
};
/** What the seam reads from LEVELING_1 when it runs: its record, the places (for a parent's band) and the party's earned level. */
export type LevelingBandInput = { record: LevelingRecord; places: readonly { id: string; name: string; detail?: { parentId?: string } | null }[]; earned: number };

/** The 2024 DMG's XP budget per character by level: [low, moderate, high]. */
const BUDGET: readonly [number, number, number][] = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100],
  [1300, 2000, 2600], [1600, 2300, 3100], [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000],
];
const DIFFICULTIES: Difficulty[] = ["low", "moderate", "high"];
/** «Deadly beyond the factor»: a fight above High × this is refused unless the DM says `deliberate`. The owner's to set. */
export const DEADLY_FACTOR = 1.5;

type PartyMember = { name: string; kind?: string | null; character_sheet?: unknown; stats?: Record<string, unknown> | null };
const levelOf = (entity: PartyMember): number | null => {
  const sheet = entity.character_sheet && typeof entity.character_sheet === "object" ? entity.character_sheet as Record<string, unknown> : null;
  const value = typeof sheet?.level === "number" ? sheet.level : typeof entity.stats?.level === "number" ? entity.stats.level : null;
  return value !== null && Number.isFinite(value) && value >= 1 ? Math.min(20, Math.round(value)) : null;
};

/**
 * THE SEAM (LEVELING_1, filled): the band of the fight at `placeId`. With `leveling` (a 5e campaign with a level on the
 * hero's sheet): the place's own band, locked or about to lock, every character counted at its level, the record's deadly
 * factor, the rest's danger from the band. Without it: the party's level; the rest danger only on a dungeon level.
 */
export function fightBand(input: { party: readonly PartyMember[]; placeId?: string | null; onDungeonLevel?: boolean; settlement?: boolean; leveling?: LevelingBandInput | null }): Band {
  const own = input.party.flatMap((member) => { const level = levelOf(member); return level !== null ? [{ name: member.name, level }] : []; });
  if (input.leveling) {
    const { record, places, earned } = input.leveling;
    const held = bandAt(record, places as Parameters<typeof bandAt>[1], input.placeId ?? null);
    const level = Math.max(1, Math.min(20, held ? bandLevel(held.band, earned) : earned));
    const members = input.party.length ? input.party : [{ name: "the party" }];
    const restDanger = input.settlement ? 0 : input.onDungeonLevel ? 2 : held ? (level > earned ? 2 : 1) : 0;
    return { level, characters: members.map((member) => ({ name: member.name, level })), source: held ? "place" : "party", restDanger, deadlyFactor: record.deadlyFactor };
  }
  const level = own.length ? Math.max(1, Math.round(own.reduce((sum, row) => sum + row.level, 0) / own.length)) : 1;
  return { level, characters: own.length ? own : input.party.slice(0, 1).map((member) => ({ name: member.name, level })), source: "party",
    restDanger: input.onDungeonLevel && !input.settlement ? 2 : 0, deadlyFactor: DEADLY_FACTOR };
}

/** The band's budget for the whole party at each difficulty. */
export function budgetOf(band: Band): Record<Difficulty, number> {
  const sum = (index: 0 | 1 | 2) => band.characters.reduce((total, row) => total + BUDGET[Math.min(20, Math.max(1, row.level)) - 1][index], 0);
  return { low: sum(0), moderate: sum(1), high: sum(2) };
}

/** Part 3 item 13: the default a fight is built at — a set-piece and a boss at High, the road at Moderate. */
export const budgetDefault = (kind: FightKind): Difficulty => (kind === "road" ? "moderate" : "high");

export type BudgetCheck = { xp: number; counted: number; unknown: string[]; budget: Record<Difficulty, number>; difficulty: Difficulty | "above high";
  aimed: Difficulty; deadly: boolean; bossTooLow: boolean; line: string };
/** The foes' XP against the band's budget: where the fight sits, the default it should sit at, and whether it is deadly
 * beyond the factor (refusable unless deliberate) or a boss fight below Low. Never a judge of the design otherwise. */
export function checkBudget(band: Band, foes: readonly { name: string; xp: number | null; cr: number | null }[], kind: FightKind, lang: "ru" | "en" = "en"): BudgetCheck {
  const budget = budgetOf(band);
  let xp = 0, counted = 0;
  const unknown: string[] = [];
  for (const foe of foes) {
    const value = foe.xp ?? (foe.cr !== null ? xpForCr(foe.cr) : null);
    if (value === null) { unknown.push(foe.name); continue; }
    xp += value; counted += 1;
  }
  const difficulty: BudgetCheck["difficulty"] = xp <= budget.low ? "low" : xp <= budget.moderate ? "moderate" : xp <= budget.high ? "high" : "above high";
  const aimed = budgetDefault(kind);
  const deadly = counted > 0 && xp > budget.high * (band.deadlyFactor ?? DEADLY_FACTOR);
  const bossTooLow = kind === "boss" && counted > 0 && difficulty === "low";
  const levels = band.characters.map((row) => row.level).join(", ");
  const ru = lang === "ru";
  const word = (d: string) => (ru ? { low: "Low", moderate: "Moderate", high: "High", "above high": "выше High" }[d] ?? d : d);
  const kindWord = ru ? { "set-piece": "ключевого боя", road: "боя в пути", boss: "боя с боссом" }[kind] : `a ${kind}`;
  const line = counted === 0
    ? (ru ? `бюджет: у врагов нет ни XP, ни ПО — не измерен (полоса ${band.level}, ${band.source})` : `budget: no XP or CR given for the foes, not measured (band ${band.level}, ${band.source})`)
    : ru ? `бюджет: ${xp} XP против ${band.characters.length} персонажей (уровни ${levels}) — Low ${budget.low} / Moderate ${budget.moderate} / High ${budget.high}: ${word(difficulty)}; по умолчанию для ${kindWord} — ${word(aimed)}${unknown.length ? `; не посчитаны: ${unknown.join(", ")}` : ""}`
    : `budget: ${xp} XP against ${band.characters.length} characters (levels ${levels}) — Low ${budget.low} / Moderate ${budget.moderate} / High ${budget.high}: ${difficulty}; the default for ${kindWord} is ${aimed}${unknown.length ? `; not counted: ${unknown.join(", ")}` : ""}`;
  return { xp, counted, unknown, budget, difficulty, aimed, deadly, bossTooLow, line };
}
export { DIFFICULTIES };
