// LEVELING_1 Part 2: the table's pace — how many DM turns a level should take, so the DM-only plan's beats land where
// tables report them: the first two levels in a session or so each, then a level every two to four sessions at the first
// tier, longer later (a session of the owner's play ≈ 25–30 DM turns). Milestones decide; the pace only says when a beat
// is due, early or late, and lets the bar's XP take over when a planned beat is far overdue. Pure.
import { BUDGET_PER_CHARACTER, MAX_LEVEL, levelClamp } from "./tables.ts";

/** DM turns from reaching `level` to the next one. */
export function paceTurns(level: number): number {
  const l = levelClamp(level);
  if (l === 1) return 30;
  if (l === 2) return 40;
  if (l === 3) return 70;
  if (l === 4) return 80;
  if (l <= 10) return 100;
  return 120;
}
/** A planned beat this far past its pace no longer holds the bar: the XP gives the level (the bar never waits for ever). */
export const OVERDUE_FACTOR = 2;

/** The plan spread to the cap: the game turn around which each level is due (index = level; level 1 at turn 0). */
export function schedule(cap: number): number[] {
  const out = [0, 0];
  for (let level = 2; level <= Math.min(cap, MAX_LEVEL); level++) out[level] = out[level - 1] + paceTurns(level - 1);
  return out;
}

/** The most a turn's small awards may give (per character): half a Low fight of the party's level, at least 10. */
export function awardCap(level: number): number {
  return Math.max(10, Math.round(BUDGET_PER_CHARACTER[levelClamp(level)][0] / 2));
}

/** The pace in words for the DM: on time, early or late, against the level's turns. */
export function paceWord(level: number, turnsAtLevel: number): { due: number; state: "early" | "on time" | "due" | "late" | "overdue" } {
  const due = paceTurns(level);
  const state = turnsAtLevel < due * 0.6 ? "early" : turnsAtLevel <= due ? "on time" : turnsAtLevel <= due * 1.25 ? "due"
    : turnsAtLevel <= due * OVERDUE_FACTOR ? "late" : "overdue";
  return { due, state };
}
