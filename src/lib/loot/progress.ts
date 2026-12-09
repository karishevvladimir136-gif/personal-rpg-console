// MERGE_ROUND_3 Part 2, seam 1 (loot ← leveling): the party's progress the ledger's «owed» accrues by. Where leveling runs
// (a D&D 5e campaign whose hero's sheet has a level) it is LEVELING_1's XP ladder — `lootOwedLevel()`, the earned level as
// a fraction (10.5 = halfway from the tenth to the eleventh), so a fight's XP moves «owed» on the next seeding. Elsewhere
// (another system, a sheet with no level) the record's own step stays: the level, plus the XP share when a stat block keeps
// XP (budget.ts `recordProgress`). One reader for the notes, the seeding call, the tool and the gate. Pure.
import { lootOwedLevel, type LevelingSource } from "../leveling/progress.ts";
import { LEVELING_KEY } from "../leveling/record.ts";
import type { JsonObject } from "../gameplay/contracts.ts";
import { recordProgress } from "./budget.ts";

type Hero = Parameters<typeof recordProgress>[0];
type Partial5e = {
  privateState?: JsonObject | null;
  snapshot: { entities: readonly unknown[]; quests?: readonly unknown[]; settings?: { values?: { rulesSystem?: unknown } } };
  runtime?: { turns?: readonly unknown[]; configuration?: { controlledEntityIds?: string[] } | null } | null;
};

/** A leveling source from a runtime source, or null when it lacks what the reader needs (a test's bare snapshot). */
export function levelingSourceOf(source: Partial5e): LevelingSource | null {
  if (!source.privateState || !source.runtime || !Array.isArray(source.runtime.turns) || !Array.isArray(source.snapshot.quests) || !source.snapshot.settings) return null;
  return source as unknown as LevelingSource;
}
/** A leveling source from the turn's shadow: the private record as this turn has it (a fight's XP earlier in the turn counts). */
export function levelingSourceOfShadow(shadow: Partial5e & { privateValue?: (kind: "fact", key: string) => string | number | null }): LevelingSource | null {
  if (typeof shadow.privateValue !== "function") return levelingSourceOf(shadow);
  // the shadow is a class whose snapshot and runtime are getters: read them by name (a spread would drop them)
  const raw = shadow.privateValue("fact", LEVELING_KEY);
  return levelingSourceOf({ snapshot: shadow.snapshot, runtime: shadow.runtime, privateState: typeof raw === "string" && raw ? { fact: { [LEVELING_KEY]: raw } } : {} });
}

/** THE PROGRESS «OWED» ACCRUES BY: leveling's XP ladder where it runs, else the record's step. */
export function lootProgress(source: LevelingSource | null, hero: Hero): number {
  const owed = source ? lootOwedLevel(source) : null;
  return owed ?? recordProgress(hero);
}
