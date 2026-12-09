// LEVELING_1 Part 3: places have bands; the world does not scale. A region, a settlement, a dungeon level gets a band when
// it is planned (the DM's `level band`); the band is the place's own and never the party's level at the visit — the
// villain's keep is a level-10 place whoever knocks. Only where the plan gave a range (a nameless cave 2–5) does the first
// visit pick the number inside it (Skyrim's encounter zones: the party's level then, kept within the range) — and it stays.
// A place with no band of its own takes its parent's (a room of the mine is the mine's), else none. Pure.
import type { BandRecord, LevelingRecord } from "./record.ts";
import { levelClamp } from "./tables.ts";

type Place = { id: string; name: string; detail?: { parentId?: string } | null };

/** The band that holds at a place: its own, else the nearest parent's (up to four steps). */
export function bandAt(record: LevelingRecord, places: readonly Place[], placeId: string | null): { placeId: string; band: BandRecord } | null {
  let id = placeId;
  for (let step = 0; id && step < 5; step++) {
    const band = record.bands[id];
    if (band) return { placeId: id, band };
    id = places.find((row) => row.id === id)?.detail?.parentId ?? null;
  }
  return null;
}
/** The band's level for a fight or a word: the locked number, a single level, or (before the first visit) the party's level
 * kept within the range — the same number the visit will lock. */
export function bandLevel(band: BandRecord, partyLevel: number): number {
  if (band.locked !== null) return band.locked;
  if (band.min === band.max) return band.min;
  return Math.max(band.min, Math.min(band.max, levelClamp(partyLevel)));
}
/** The first visit locks a range's number (returns the place locked, or null when nothing changed). */
export function lockOnVisit(record: LevelingRecord, places: readonly Place[], placeId: string | null, partyLevel: number): string | null {
  const held = bandAt(record, places, placeId);
  if (!held || held.band.locked !== null) return null;
  held.band.locked = bandLevel(held.band, partyLevel);
  return held.placeId;
}

export type Relation = "far above" | "above" | "even" | "below" | "far below";
/** The place against the party: how the fiction should carry it. */
export function relationOf(level: number, partyLevel: number): Relation {
  const d = level - partyLevel;
  return d >= 3 ? "far above" : d >= 1 ? "above" : d >= -1 ? "even" : d >= -3 ? "below" : "far below";
}
const SAY: Record<Relation, string> = {
  "far above": "deadly for this party — foreshadow it before they go in (rumours, the danger lens, a companion's line, bodies at the door); if they go in, it is as dangerous as it is, they may lose and come back stronger",
  above: "hard for this party — let the fiction warn them (signs, a wary word)",
  even: "about the party's measure",
  below: "easy for this party now — say so in the fiction (they have outgrown it; that is the reward)",
  "far below": "trivial for this party now — no real threat; say so, do not inflate it",
};
/** One line for the DM about a place's band against the party («the Deep Workings: band 3–5 (locked 5), …»). */
export function bandLine(name: string, band: BandRecord, partyLevel: number): string {
  const level = bandLevel(band, partyLevel);
  const range = band.min === band.max ? `band ${band.min}` : `band ${band.min}–${band.max}${band.locked !== null ? ` (locked ${band.locked})` : ` (locks at ${level} on the first visit)`}`;
  return `${name}: ${range}${band.word ? ` — «${band.word}»` : ""}; ${SAY[relationOf(level, partyLevel)]}.`;
}
