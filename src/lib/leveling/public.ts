// LEVELING_1 Part 2: what the player sees of the level — the bar and the «Level up» card — projected by the server onto the
// turn (`dmLoop.meta.leveling`, public through migration 202612120101). Never a beat, a band or the plan: those stay in the
// private record. The card's answer line is the one the «Level up» button sends; the server recognises it and takes the
// level on the next turn, before the DM speaks (like the Roll card's). Pure and client-safe: the screen and the server
// read the same rules here.
import type { LevelProgress } from "./progress.ts";
import type { LevelingRecord } from "./record.ts";

export type LevelChoice = { label: string; options: string[] };
export type LevelCard = {
  /** The level the card gives (the level taken + 1). */
  level: number;
  /** The hit die rolled on the card, and the Constitution modifier added (the gain is at least 1). */
  hitDie: number;
  con: number;
  /** The level's new features as the DM named them (the campaign system's knowledge), and the choices the player makes. */
  features: string[];
  choices: LevelChoice[];
};
export type PublicLeveling = {
  v: 1;
  heroId: string;
  heroName: string;
  /** The level the sheet holds, and the level earned (more while the card waits). */
  level: number;
  earned: number;
  /** XP per character as the bar shows it, from `floor` (the earned level's) to `next` (null at the cap). */
  xp: number;
  floor: number;
  next: number | null;
  cap: number;
  card: LevelCard | null;
  /** The last XP the party got, newest last (a fight's foes, the DM's small awards, a beat). */
  recent: { xp: number; why: string }[];
};

/** The projection the turn carries; null when leveling does not run. */
export function publicLeveling(progress: LevelProgress, record: LevelingRecord, card: { hitDie: number; con: number } | null): PublicLeveling | null {
  if (!progress.on || !progress.heroId) return null;
  const offer = record.offer && record.offer.level === progress.level + 1 ? record.offer : null;
  return {
    v: 1, heroId: progress.heroId, heroName: progress.heroName ?? "", level: progress.level, earned: progress.earned,
    xp: progress.xp, floor: progress.floor, next: progress.next, cap: progress.cap,
    card: progress.earned > progress.level && card ? { level: progress.level + 1, hitDie: offer?.hitDie ?? card.hitDie, con: card.con,
      features: offer?.features ?? [], choices: offer?.choices ?? [] } : null,
    recent: record.awards.slice(-3).map((row) => ({ xp: row.xp, why: row.why })),
  };
}

const ARROW = "⬆";
/** The line the «Level up» button sends: the arrow, the level, and each choice as «label: option». */
export function levelUpLine(level: number, picks: readonly { label: string; option: string }[], language: "ru" | "en"): string {
  const head = `${ARROW} ${language === "ru" ? "Новый уровень" : "Level up"}: ${level}`;
  return [head, ...picks.map((pick) => `${pick.label.trim()}: ${pick.option.trim()}`)].join(" · ").replace(/\s+/gu, " ");
}
/** The level and the picks of a «Level up» line, or null when the line is not one. */
export function parseLevelUpLine(input: string): { level: number; picks: { label: string; option: string }[] } | null {
  const text = input.replace(/\s+/gu, " ").trim();
  if (!text.startsWith(ARROW)) return null;
  const [head, ...rest] = text.split(" · ");
  const level = /:\s*(\d{1,2})$/u.exec(head);
  if (!level) return null;
  const picks = rest.flatMap((part) => { const at = part.indexOf(": "); return at > 0 ? [{ label: part.slice(0, at).trim(), option: part.slice(at + 2).trim() }] : []; });
  return { level: Number(level[1]), picks };
}
/** The picks a line makes, checked against the card's choices: every choice answered once, with one of its options. */
export function picksValid(card: Pick<LevelCard, "choices">, picks: readonly { label: string; option: string }[]): boolean {
  if (picks.length !== card.choices.length) return false;
  return card.choices.every((choice) => picks.filter((pick) => pick.label === choice.label && choice.options.includes(pick.option)).length === 1);
}
