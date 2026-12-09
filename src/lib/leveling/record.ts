// LEVELING_1: the campaign's leveling record — one DM-private fact (`lv_state`), written through the turn's private
// patches, so it commits with the turn, survives a resume without counting twice and travels with saves like every other
// private note. It holds the party's XP (per character), the DM-only plan's beats, the places' bands, the last awards,
// the open fight's foes (for its XP at the end), the earned level's offer for the card, and the levels taken. What the
// player may see of it is projected by public.ts; the beats and the bands never leave the server.
import type { JsonObject } from "../gameplay/contracts.ts";
import { MAX_LEVEL } from "./tables.ts";

export const LEVELING_KEY = "lv_state";
/** Private keys this module owns: kept out of the DM's general notes and out of note_world's reach. */
export const isLevelingKey = (key: string) => key.startsWith("lv_");

/** The owner's choices, with their defaults. MERGE_ROUND_3 decision 7 (the owner, 12-09): the cap is 20 — the DM's budget
 * and the bands hold the balance, not a ceiling; the pace as built; the deadly factor 1.5. */
export const DEFAULT_CAP = 20;
export const DEFAULT_DEADLY_FACTOR = 1.5;

export type BeatRecord = {
  key: string;
  /** What the beat is, in the DM's words («the foreman's office cleared», «the guild's debt paid»). */
  title: string;
  /** The level reaching this beat grants (the party is this level once it is reached). */
  level: number;
  /** A quest whose completion reaches the beat by itself. */
  questId: string | null;
  /** The place the beat belongs to (a dungeon level whose climax it is, a realm's capital). */
  placeId: string | null;
  /** The game turn it was reached (null: ahead). */
  reachedTurn: number | null;
};
export type BandRecord = {
  min: number; max: number;
  /** The band's word for the fiction («a mine for a bigger crew», «the villain's keep»). */
  word: string;
  /** The number the first visit picked inside a range (Skyrim's lock); a single-level band is its own number. */
  locked: number | null;
};
export type AwardRecord = { turn: number; xp: number; kind: "fight" | "award" | "beat"; why: string };
export type OfferRecord = { level: number; features: string[]; choices: { label: string; options: string[] }[]; hitDie: number | null };
export type FightRecord = { encounterId: string; foes: { id: string; name: string; cr: string; xp: number }[]; rating: string; bandLevel: number };
export type TakenRecord = { level: number; turn: number; die: number; sides: number; con: number; gain: number; picks: string[];
  /** Decision 7: the first roll when it was a 1 (rerolled once; `die` is the roll that stands). */
  rerolled?: number };

export type LevelingRecord = {
  version: 1;
  /** XP per character (the party's share of every fight, and the DM's small awards). */
  xp: number;
  cap: number;
  deadlyFactor: number;
  beats: BeatRecord[];
  bands: Record<string, BandRecord>;
  awards: AwardRecord[];
  offer: OfferRecord | null;
  fight: FightRecord | null;
  /** The game turn the current level was taken on (the pace counts from it); 0 for the starting level. */
  levelTurn: number;
  taken: TakenRecord[];
};

const MAX_AWARDS = 24;
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown, fallback: number, lo = -Infinity, hi = Infinity) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback);
const KEY = /^[a-z0-9][a-z0-9_-]{0,59}$/;

export function emptyRecord(): LevelingRecord {
  return { version: 1, xp: 0, cap: DEFAULT_CAP, deadlyFactor: DEFAULT_DEADLY_FACTOR, beats: [], bands: {}, awards: [], offer: null, fight: null, levelTurn: 0, taken: [] };
}

export function parseRecord(raw: unknown): LevelingRecord {
  const v = isRecord(raw) ? raw : {};
  const out = emptyRecord();
  out.xp = int(v.xp, 0, 0, 1_000_000);
  out.cap = int(v.cap, DEFAULT_CAP, 1, MAX_LEVEL);
  out.deadlyFactor = typeof v.deadlyFactor === "number" && v.deadlyFactor >= 1 && v.deadlyFactor <= 10 ? v.deadlyFactor : DEFAULT_DEADLY_FACTOR;
  out.beats = (Array.isArray(v.beats) ? v.beats : []).flatMap((b) => (isRecord(b) && typeof b.key === "string" && KEY.test(b.key) ? [{
    key: b.key, title: str(b.title, 160) || b.key, level: int(b.level, 2, 2, MAX_LEVEL),
    questId: typeof b.questId === "string" && b.questId ? b.questId : null, placeId: typeof b.placeId === "string" && b.placeId ? b.placeId : null,
    reachedTurn: typeof b.reachedTurn === "number" && Number.isFinite(b.reachedTurn) ? Math.round(b.reachedTurn) : null }] : [])).slice(0, 60);
  if (isRecord(v.bands)) for (const [id, b] of Object.entries(v.bands)) {
    if (!isRecord(b) || !id) continue;
    const min = int(b.min, 1, 1, MAX_LEVEL), max = Math.max(min, int(b.max, min, 1, MAX_LEVEL));
    out.bands[id] = { min, max, word: str(b.word, 160), locked: typeof b.locked === "number" ? Math.max(min, Math.min(max, Math.round(b.locked))) : null };
  }
  out.awards = (Array.isArray(v.awards) ? v.awards : []).flatMap((a) => (isRecord(a) && typeof a.xp === "number" ? [{
    turn: int(a.turn, 0, 0), xp: int(a.xp, 0), kind: (["fight", "award", "beat"].includes(a.kind as string) ? a.kind : "award") as AwardRecord["kind"], why: str(a.why, 160) }] : [])).slice(-MAX_AWARDS);
  if (isRecord(v.offer)) out.offer = {
    level: int(v.offer.level, 2, 2, MAX_LEVEL),
    features: (Array.isArray(v.offer.features) ? v.offer.features : []).map((f) => str(f, 200)).filter(Boolean).slice(0, 8),
    choices: (Array.isArray(v.offer.choices) ? v.offer.choices : []).flatMap((c) => (isRecord(c) && str(c.label, 80) ? [{ label: str(c.label, 80),
      options: (Array.isArray(c.options) ? c.options : []).map((o) => str(o, 120)).filter(Boolean).slice(0, 8) }] : [])).filter((c) => c.options.length >= 2).slice(0, 4),
    hitDie: [4, 6, 8, 10, 12].includes(v.offer.hitDie as number) ? (v.offer.hitDie as number) : null };
  if (isRecord(v.fight) && typeof v.fight.encounterId === "string") out.fight = {
    encounterId: v.fight.encounterId, rating: str(v.fight.rating, 20), bandLevel: int(v.fight.bandLevel, 1, 1, MAX_LEVEL),
    foes: (Array.isArray(v.fight.foes) ? v.fight.foes : []).flatMap((f) => (isRecord(f) && typeof f.id === "string" ? [{ id: f.id, name: str(f.name, 80), cr: str(f.cr, 8), xp: int(f.xp, 0, 0) }] : [])).slice(0, 20) };
  out.levelTurn = int(v.levelTurn, 0, 0);
  out.taken = (Array.isArray(v.taken) ? v.taken : []).flatMap((t) => (isRecord(t) ? [{ level: int(t.level, 2, 2, MAX_LEVEL), turn: int(t.turn, 0, 0),
    die: int(t.die, 1, 1, 12), sides: int(t.sides, 8, 4, 12), con: int(t.con, 0, -5, 10), gain: int(t.gain, 1, 1, 30),
    picks: (Array.isArray(t.picks) ? t.picks : []).map((p) => str(p, 200)).filter(Boolean).slice(0, 4), ...(t.rerolled === 1 ? { rerolled: 1 } : {}) }] : [])).slice(-MAX_LEVEL);
  return out;
}

type PrivateLike = { privateState: JsonObject };
/** The record as the private state holds it, or null when the campaign has none yet. */
export function storedRecord(source: PrivateLike): LevelingRecord | null {
  const facts = source.privateState.fact;
  const raw = isRecord(facts) ? facts[LEVELING_KEY] : undefined;
  if (typeof raw !== "string" || !raw) return null;
  try { return parseRecord(JSON.parse(raw)); } catch { return null; }
}
export const recordOf = (source: PrivateLike): LevelingRecord => storedRecord(source) ?? emptyRecord();
export const serializeRecord = (record: LevelingRecord): string => JSON.stringify(record);
export const pushAward = (record: LevelingRecord, award: AwardRecord) => { record.awards = [...record.awards, award].slice(-MAX_AWARDS); };
