// LEVELING_1 Part 2: the XP progress reader — the one place that says where the party stands: the level taken (the
// hero's sheet: the owner's own correction outranks everything), the level earned (a beat reached, or the bar's XP where
// no beat is planned for the next level), the XP shown and the fraction of the way to the next level.
//
// Milestones decide, XP shows: while the DM-only plan holds an unreached beat for the next level, the bar fills by XP but
// stops one short of it — the beat gives the level (and the rest of the bar); without such a beat, or when the beat is
// overdue past twice the pace, the XP gives it. The campaign's cap stops both.
//
// THE SEAM FOR LOOT_1 («owed accrues by XP, not by the level's step»): `lootOwedLevel(source)` — the party's level as a
// fraction on the XP ladder (10.5 = halfway from the tenth to the eleventh), the earned level whether or not the player has
// pressed «Level up» yet, never past the cap. LOOT_1's ledger reads only this; the merge after joins the two branches here.
import type { JsonObject } from "../gameplay/contracts.ts";
import type { Entity, Quest } from "../persistence/contracts.ts";
import { isFifthEdition } from "../live2d/battle/rules-5e.ts";
import { pushAward, recordOf, storedRecord, type BeatRecord, type LevelingRecord } from "./record.ts";
import { OVERDUE_FACTOR, paceTurns } from "./pace.ts";
import { MAX_LEVEL, XP_FOR_LEVEL } from "./tables.ts";

/** What the reader needs: the snapshot's people, quests and rules system; the turns (for the game turn) and the private record. */
export type LevelingSource = {
  privateState: JsonObject;
  snapshot: { entities: readonly Entity[]; quests: readonly Pick<Quest, "id" | "status">[]; settings: { values: { rulesSystem?: unknown } } };
  runtime: { turns: readonly { id: string; mode: string; status: string }[]; configuration?: { controlledEntityIds?: string[] } | null };
};

export type LevelProgress = {
  /** Leveling runs: a 5e campaign whose hero's sheet has a level. */
  on: boolean;
  heroId: string | null;
  heroName: string | null;
  /** The level the sheet holds (taken). */
  level: number;
  /** The level earned (≥ level); more than `level` while the «Level up» card waits. */
  earned: number;
  /** XP per character as the bar shows it (held one short of a level a beat must give). */
  xp: number;
  /** The XP of the earned level and of the next (null at the cap). */
  floor: number;
  next: number | null;
  /** 0–1 from `floor` to `next` (1 at the cap). */
  fraction: number;
  /** How the next level comes: a beat of the plan, the bar's XP, or not at all (the cap). */
  mode: "beat" | "xp" | "cap";
  cap: number;
  /** The game turn about to be played, and the turns since the current level was taken. */
  turn: number;
  turnsAtLevel: number;
  /** earned + fraction — the seam LOOT_1 reads (`lootOwedLevel`). */
  fractionalLevel: number;
};

const sheetLevel = (entity: Entity | null): number | null => {
  const level = (entity?.character_sheet as { level?: unknown } | null | undefined)?.level;
  return typeof level === "number" && Number.isInteger(level) && level >= 1 ? Math.min(MAX_LEVEL, level) : null;
};
/** The player's hero (the controlled player record), as the shadow names it. */
export function heroOf(source: Pick<LevelingSource, "snapshot" | "runtime">): Entity | null {
  const controlled = source.runtime.configuration?.controlledEntityIds ?? [];
  return source.snapshot.entities.find((row) => row.kind === "player" && (controlled.length === 0 || controlled.includes(row.id)))
    ?? source.snapshot.entities.find((row) => row.kind === "player") ?? null;
}
/** The game turn about to be played (committed game turns before it, plus one). */
export function gameTurnOf(source: Pick<LevelingSource, "runtime">, operationId: string | null = null): number {
  return source.runtime.turns.filter((turn) => turn.mode === "game" && turn.status === "committed" && turn.id !== operationId).length + 1;
}
/** Whether leveling runs in this campaign: D&D 5e and a hero whose sheet has a level. */
export function levelingOn(source: Pick<LevelingSource, "snapshot" | "runtime">): boolean {
  return isFifthEdition(source.snapshot.settings.values.rulesSystem as Parameters<typeof isFifthEdition>[0]) && sheetLevel(heroOf(source)) !== null;
}
/** A beat is reached when the DM marked it, or when the quest it names is complete. */
export function beatReached(beat: BeatRecord, quests: readonly Pick<Quest, "id" | "status">[]): boolean {
  return beat.reachedTurn !== null || (!!beat.questId && quests.some((quest) => quest.id === beat.questId && quest.status === "complete"));
}
export const xpFor = (level: number) => XP_FOR_LEVEL[Math.max(1, Math.min(MAX_LEVEL, level))];
/** Credit enough to earn one level. The final threshold is reachable, even with a custom cap.
 * A pending beat can still hold the visible bar and defer the earned level in progressOf. */
export function awardRoom(earned: number, cap: number, xp: number): number {
  if (earned >= cap) return 0;
  const ceiling = earned + 2 <= cap ? xpFor(earned + 2) - 1 : xpFor(cap);
  return Math.max(0, ceiling - xp);
}
/** A beat reached through its quest (completed) and not yet marked: marked now on `turn`, the XP lifted to its level's
 * floor and the lift logged — so the XP after it counts from there (true when the record changed). */
export function settleQuestBeats(record: LevelingRecord, quests: readonly Pick<Quest, "id" | "status">[], turn: number): boolean {
  let changed = false;
  for (const beat of record.beats) {
    if (beat.reachedTurn !== null || !beatReached(beat, quests)) continue;
    beat.reachedTurn = turn;
    const lift = Math.max(0, xpFor(Math.min(beat.level, record.cap)) - record.xp);
    if (lift) { record.xp += lift; pushAward(record, { turn, xp: lift, kind: "beat", why: beat.title }); }
    changed = true;
  }
  return changed;
}
/** The record's XP lifted to the earned level's floor before XP is added (true when it moved): a campaign whose hero's
 * sheet starts above level 1 starts its bar at that level's XP, so the first fight's XP shows (the bar reads
 * max(record, floor) — without the lift, XP added to 0 would not show until it passed the floor). */
export function liftToFloor(record: LevelingRecord, progress: Pick<LevelProgress, "floor">): boolean {
  if (record.xp >= progress.floor) return false;
  record.xp = progress.floor;
  return true;
}
/** The level the XP alone reaches on the ladder. */
export const levelAtXp = (xp: number) => { let level = 1; while (level < MAX_LEVEL && xp >= XP_FOR_LEVEL[level + 1]) level++; return level; };

/** The progress from a record and the sheet (pure; `readLevelProgress` reads both from the source). */
export function progressOf(record: LevelingRecord, input: { level: number | null; quests: readonly Pick<Quest, "id" | "status">[]; turn: number; on: boolean;
  heroId?: string | null; heroName?: string | null }): LevelProgress {
  const cap = record.cap;
  const taken = Math.min(input.level ?? 1, MAX_LEVEL);
  const turnsAtLevel = Math.max(0, input.turn - record.levelTurn);
  const beatLevel = Math.max(0, ...record.beats.filter((beat) => beatReached(beat, input.quests)).map((beat) => beat.level));
  const planned = (level: number) => record.beats.some((beat) => beat.level === level && !beatReached(beat, input.quests));
  // The beat holds the bar until it is overdue: twice the pace of the level before it, counted from the level taken.
  const overdue = (level: number) => level === taken + 1 && turnsAtLevel > OVERDUE_FACTOR * paceTurns(taken);
  let earned = Math.min(cap, Math.max(taken, beatLevel));
  const raw = Math.max(record.xp, xpFor(earned));
  while (earned < cap && raw >= xpFor(earned + 1) && !(planned(earned + 1) && !overdue(earned + 1))) earned++;
  earned = Math.max(earned, taken);
  const nextLevel = earned + 1;
  const mode: LevelProgress["mode"] = nextLevel > cap ? "cap" : planned(nextLevel) && !overdue(nextLevel) ? "beat" : "xp";
  const next = mode === "cap" ? null : xpFor(nextLevel);
  // At the cap the bar is full; below it the XP never shows a level the reader has not given (held one short).
  const xp = next === null ? Math.max(xpFor(earned), Math.min(raw, xpFor(Math.min(MAX_LEVEL, cap)))) : Math.min(raw, next - 1);
  const floor = xpFor(earned);
  const fraction = next === null ? 1 : Math.max(0, Math.min(1, (xp - floor) / (next - floor)));
  return { on: input.on, heroId: input.heroId ?? null, heroName: input.heroName ?? null, level: taken, earned, xp, floor, next, fraction, mode, cap,
    turn: input.turn, turnsAtLevel, fractionalLevel: Math.round((earned + (next === null ? 0 : fraction)) * 1000) / 1000 };
}

/** THE XP PROGRESS READER: where the party stands, from the campaign's records. */
export function readLevelProgress(source: LevelingSource, operationId: string | null = null): LevelProgress {
  const hero = heroOf(source);
  return progressOf(recordOf(source), { level: sheetLevel(hero), quests: source.snapshot.quests, turn: gameTurnOf(source, operationId), on: levelingOn(source),
    heroId: hero?.id ?? null, heroName: hero?.name ?? null });
}

/** THE SEAM LOOT_1 READS: the party's level as a fraction on the XP ladder (owed accrues by XP); null when leveling does
 * not run (not 5e, or the hero's sheet has no level) — LOOT_1 then keeps to the sheet's level. */
export function lootOwedLevel(source: LevelingSource): number | null {
  if (!levelingOn(source)) return null;
  return readLevelProgress(source).fractionalLevel;
}
/** Whether this campaign has a leveling record yet (the first fight's XP, award, beat or band writes it). */
export const hasLevelingRecord = (source: Pick<LevelingSource, "privateState">) => storedRecord(source) !== null;
