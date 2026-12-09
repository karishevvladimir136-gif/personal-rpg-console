// LEVELING_1: the level's few lines in the DM's context (the session's tail, hooked into dm-loop/context.ts beside the
// dungeon's): where the party stands and how the next level comes, the beats ahead and the pace, the band of the place
// the party stands in and of the places under it — each with the word the fiction should carry. Empty when leveling does
// not run. DM-only (beats and bands never reach the player). Measured words only.
import type { RuntimeSource } from "../gameplay/server-contracts.ts";
import { bandAt, bandLevel, bandLine, relationOf } from "./bands.ts";
import { awardCap, paceWord, schedule } from "./pace.ts";
import { beatReached, readLevelProgress } from "./progress.ts";
import { recordOf } from "./record.ts";

/** MERGE_ROUND_3 Part 4: the band beyond the place the party stands in that the card foreshadows — the hardest place
 * under it that stands above the party (its block line then carries the facts, not the advice). */
function foreshadowed(source: RuntimeSource, record: ReturnType<typeof recordOf>, partyLevel: number) {
  const here = source.snapshot.publicState.current_location_id;
  const under = source.snapshot.locations.filter((row) => row.detail?.parentId === here && record.bands[row.id]).slice(0, 3);
  return under.map((place) => ({ place, band: record.bands[place.id], level: bandLevel(record.bands[place.id], partyLevel) }))
    .filter((row) => { const relation = relationOf(row.level, partyLevel); return relation === "far above" || relation === "above"; })
    .sort((a, b) => b.level - a.level)[0] ?? null;
}

export function levelingPart(source: RuntimeSource, operationId: string | null = null): { text: string; dropped: string[]; used: number } {
  const progress = readLevelProgress(source, operationId);
  if (!progress.on) return { text: "", dropped: [], used: 0 };
  const record = recordOf(source);
  const quests = source.snapshot.quests;
  const open = record.beats.filter((beat) => !beatReached(beat, quests)).sort((a, b) => a.level - b.level);
  const pace = paceWord(progress.level, progress.turnsAtLevel);
  const lines: string[] = [];
  const next = progress.earned + 1;
  const how = progress.mode === "cap" ? `the campaign's cap ${progress.cap} is reached`
    : progress.mode === "beat" ? `level ${next} comes by its beat («${open.find((beat) => beat.level === next)?.title ?? ""}»); the bar holds one short of it until then`
      : `level ${next} comes when the bar fills (no beat planned for it)`;
  // MERGE_ROUND_3 Part 4: a level earned and waiting on the player's card is the level's line on the «this turn» card
  lines.push(`The level (yours; the player sees a bar and, when earned, a «Level up» card): ${progress.heroName} level ${progress.level}${progress.earned > progress.level ? ` (level ${progress.earned} earned: see «This turn»)` : ""}; XP ${progress.xp}/${progress.next ?? "—"}; ${how}. Turn ${progress.turn}, ${progress.turnsAtLevel} turns at this level (the pace ~${pace.due}: ${pace.state}). Small awards (level award): up to ${awardCap(progress.earned)} XP a turn; fights give their stat blocks' XP at combat end — give cr on the hp rows.`);
  if (open.length) lines.push(`Beats ahead (DM-only): ${open.slice(0, 5).map((beat) => `${beat.key} «${beat.title}» → level ${beat.level}`).join("; ")}. Mark one reached with level reach when the story gets there.`);
  else if (progress.mode !== "cap") {
    const due = schedule(progress.cap);
    const ahead = due.map((turn, level) => ({ turn, level })).filter((row) => row.level > progress.level).slice(0, 4).map((row) => `${row.level} ~turn ${row.turn}`);
    lines.push(`No beats planned: plan them with level beat (a level's climax, a closed quest, a realm's turn) — the pace to the cap ${progress.cap}: ${ahead.join(", ")}.`);
  }
  const places = source.snapshot.locations;
  const here = source.snapshot.publicState.current_location_id;
  const held = bandAt(record, places, here);
  const hereName = places.find((row) => row.id === here)?.name ?? "here";
  lines.push(held ? `Band here: ${bandLine(places.find((row) => row.id === held.placeId)?.name ?? hereName, held.band, progress.earned)}`
    : `No band at ${hereName}: give a place its own band when you plan it (level band; a realm's peril and a level's depth say how hard) — it never follows the party.`);
  const carded = foreshadowed(source, record, progress.earned);
  const under = places.filter((row) => row.detail?.parentId === here && record.bands[row.id]).slice(0, 3);
  for (const place of under) lines.push(`Beyond it: ${place.id === carded?.place.id ? `${bandLine(place.name, record.bands[place.id], progress.earned).replace(/; [^;]*$/u, "")}; foreshadow it: see «This turn».` : bandLine(place.name, record.bands[place.id], progress.earned)}`);
  const text = lines.join("\n");
  return { text, dropped: [], used: Math.ceil(text.length / 4) };
}

/** MERGE_ROUND_3 Part 4: the level's lines on the «this turn» card — the level-up moment (tier 3, what the player is owed:
 * a level earned and waiting on the player's card, with the offer still to give) and a band's foreshadow line (tier 4:
 * the hardest place beyond this one that stands above the party). */
export function levelingHints(source: RuntimeSource, operationId: string | null = null): { key: string; tier: 3 | 4; line: string }[] {
  const progress = readLevelProgress(source, operationId);
  if (!progress.on) return [];
  const record = recordOf(source);
  const out: { key: string; tier: 3 | 4; line: string }[] = [];
  if (progress.earned > progress.level) {
    const level = progress.level + 1;
    const offered = !!(record.offer && record.offer.level === level);
    out.push({ key: `level-up:${level}`, tier: 3, line: `Level up: ${progress.heroName} has earned level ${level} — the player's «Level up» card waits; ${offered ? "its features are given — let the fiction mark the moment." : `the card has no features yet: give them and the choices with level offer.`}` });
  }
  const band = foreshadowed(source, record, progress.earned);
  if (band) out.push({ key: `band:${band.place.id}`, tier: 4, line: `Foreshadow: ${bandLine(band.place.name, band.band, progress.earned)}` });
  return out;
}
