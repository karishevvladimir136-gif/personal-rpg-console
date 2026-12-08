// MERGE_PLAY_2 amendment 7 (docs/TWO_HANDS.md §6): the ribbon's pure rules — when a reply is big enough to take the
// stage, which hotspots the narration names (they pulse once), the people's spoken lines placed by their figures, where
// a point of the place sits on the picture, the turn toast's condition, and which turns the ribbon's history lists.
// Pure; tested in tests/merge-play-2-surface.test.mjs.
import type { PublicTurn } from "../../lib/gameplay/contracts.ts";

/** Words in a text (letters and digits; a hyphenated word is one). */
export const wordCount = (text: string | null | undefined) => (text?.match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu) ?? []).length;

/** What the turn's record says happened to the stage: the party moved (a scene change), a fight was opened. */
export function turnSignals(changes: readonly { tool?: string; name?: string; action?: string }[] | null | undefined): { sceneChanged: boolean; fightStarted: boolean } {
  const rows = changes ?? [];
  const tool = (row: { tool?: string; name?: string }) => row.tool ?? row.name ?? "";
  return { sceneChanged: rows.some((row) => tool(row) === "move_party"), fightStarted: rows.some((row) => tool(row) === "combat" && row.action === "start") };
}

/** §6 item 3: a scene change, a fight's start, or a reply over N words opens the ribbon full (the picture a corner card).
 * N = 0 switches the rule off whole (the first thing to switch off if it jars). */
export function isBigReply(input: { words: number; threshold: number; sceneChanged?: boolean; fightStarted?: boolean }): boolean {
  if (!(input.threshold > 0)) return false;
  return !!input.sceneChanged || !!input.fightStarted || input.words > input.threshold;
}

// ---- names in the narration ----

const STOP = new Set(["the", "and", "for", "with", "from", "into", "onto", "over", "under", "its", "his", "her", "their", "this", "that", "old", "new", "small", "big", "little", "great",
  "для", "под", "над", "при", "это", "его", "её", "она", "они", "оно", "тот", "эта", "этот", "старый", "старая", "старое", "новый", "новая", "малый", "большой"]);
const wordsOf = (text: string) => text.toLocaleLowerCase().replace(/[«»"”“’'(),.!?;:—–-]/gu, " ").split(/\s+/u).filter(Boolean);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
/** The word that names a thing (its last significant word: «the broken barrel» → barrel; «Марта» → Марта) as a pattern:
 * a stem for a word of four letters or more (Russian names decline), the whole word otherwise. */
function headPattern(label: string): RegExp | null {
  const words = wordsOf(label).filter((word) => word.length >= 3 && !STOP.has(word));
  const head = words.at(-1);
  if (!head) return null;
  const stem = head.length >= 5 ? head.slice(0, -1) : head;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escape(stem)}${head.length >= 5 ? "\\p{L}{0,3}" : ""}(?![\\p{L}\\p{N}])`, "iu");
}

/** §6 item 2: the hotspots whose thing the narration names — each pulses once on the picture. */
export function pulseKeysOf(narration: string | null | undefined, hotspots: readonly { key: string; label: string }[]): string[] {
  if (!narration) return [];
  const keys: string[] = [];
  for (const row of hotspots) {
    const pattern = headPattern(row.label);
    if (pattern && pattern.test(narration) && !keys.includes(row.key)) keys.push(row.key);
  }
  return keys;
}

// ---- spoken lines ----

export type SpeechPerson = { key: string; name: string; side: "party" | "other"; x: number | null; y: number | null };
export type SpeechLine = { key: string; name: string; x: number; y: number; short: string; full: string };
const SHORT = 64;
/** A line cut to a speech line's length at a word's end. */
export function shortLine(text: string, max = SHORT): string {
  const clean = text.replace(/\s+/gu, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/[\s,;:—–-]+\S*$/u, "")}…`;
}
/** The spoken parts of a paragraph (a dash line's speech between its attribution dashes, «…», “…”, "…") and the rest. */
function spoken(paragraph: string): { parts: string[]; rest: string } {
  const parts: string[] = [];
  let rest = paragraph;
  const dash = /^[—–-]\s+(.+)$/u.exec(paragraph.trim());
  if (dash) {
    const pieces = dash[1].split(/\s[—–]\s/u);
    pieces.forEach((piece, index) => { if (index % 2 === 0) parts.push(piece.replace(/[,;:]$/u, "")); });
    rest = pieces.filter((_, index) => index % 2 === 1).join(" ");
  }
  for (const match of paragraph.matchAll(/«([^»]{2,})»|“([^”]{2,})”|"([^"]{2,})"/gu)) {
    parts.push((match[1] ?? match[2] ?? match[3]).replace(/[,;:]$/u, ""));
    rest = rest.replace(match[0], " ");
  }
  return { parts: parts.map((part) => part.trim()).filter((part) => (part.match(/\p{L}+/gu) ?? []).length >= 2), rest };
}
function personPattern(name: string): RegExp | null {
  const first = wordsOf(name).find((word) => word.length >= 3 && !STOP.has(word));
  if (!first) return null;
  const stem = first.length >= 5 ? first.slice(0, -1) : first;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escape(stem)}\\p{L}{0,3}(?![\\p{L}\\p{N}])`, "iu");
}

/** §6 item 2: an NPC's line → a short speech line by their figure (the full line stays in the ribbon). A line is the
 * speaker's when the paragraph's words outside the speech name them, else the paragraph before it does (a reply on
 * its own line). The party's own lines and people not on the picture get none; one line per person, the first. */
export function speechLinesOf(narration: string | null | undefined, people: readonly SpeechPerson[]): SpeechLine[] {
  if (!narration) return [];
  const shown = people.filter((row) => row.side === "other" && row.x !== null && row.y !== null)
    .map((row) => ({ row, pattern: personPattern(row.name) })).filter((row) => row.pattern);
  if (!shown.length) return [];
  const out: SpeechLine[] = [];
  const paragraphs = narration.split(/\n+/u).map((row) => row.trim()).filter(Boolean);
  let previous = "";
  for (const paragraph of paragraphs) {
    const { parts, rest } = spoken(paragraph);
    if (parts.length) {
      const named = (text: string) => shown.filter((row) => row.pattern!.test(text));
      const here = named(rest);
      const speaker = here.length === 1 ? here[0] : here.length === 0 ? (() => { const before = named(previous); return before.length === 1 ? before[0] : null; })() : null;
      if (speaker && !out.some((row) => row.key === speaker.row.key)) {
        const full = parts.join(" … ");
        out.push({ key: speaker.row.key, name: speaker.row.name, x: speaker.row.x!, y: speaker.row.y!, short: shortLine(parts[0]), full });
      }
    }
    previous = paragraph;
  }
  return out;
}

/** WIZARD_POLISH_1 item 11: a title is not what tells two people apart («Sergeant Doyle» is named «Doyle» in the prose). */
const TITLES = new Set(["mister", "mrs", "miss", "madam", "sir", "lady", "lord", "captain", "sergeant", "brother", "sister", "father", "mother", "master",
  "mistress", "doctor", "uncle", "aunt", "господин", "госпожа", "мистер", "миссис", "мисс", "капитан", "сержант", "брат", "сестра", "отец", "мать", "мастер",
  "доктор", "дядя", "тётя", "тетя"]);
/** Any word of a person's name that tells them apart (a first name, a surname — stems, as names decline), titles left out
 * while another word is there. */
function speakerPattern(name: string): RegExp | null {
  const words = wordsOf(name).filter((word) => word.length >= 3 && !STOP.has(word));
  const own = words.filter((word) => !TITLES.has(word));
  const picked = own.length ? own : words;
  if (!picked.length) return null;
  const stems = [...new Set(picked.map((word) => (word.length >= 5 ? `${escape(word.slice(0, -1))}\\p{L}{0,3}` : `${escape(word)}\\p{L}{0,2}`)))];
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${stems.join("|")})(?![\\p{L}\\p{N}])`, "iu");
}

/** A name right after one of these is the object of the sentence («glances at Corwin's table», «turns to Shadowheart»,
 * «поворачивается к Эдрику»), not the one who speaks. */
const OBJECT_WORDS = new Set(["at", "to", "toward", "towards", "with", "for", "from", "by", "beside", "behind", "past", "of", "on", "into", "onto", "about",
  "after", "near", "than", "like", "к", "ко", "на", "у", "с", "со", "за", "для", "от", "о", "об", "обо", "про", "при", "в", "во", "перед", "мимо", "над", "под"]);
const SUBJECT_PRONOUN = /(?<![\p{L}\p{N}])(?:he|she|they|он|она|они)(?![\p{L}\p{N}])/iu;
/** Where the text names the person as the one who acts (the first such place), or -1. */
function subjectAt(text: string, pattern: RegExp): number {
  for (const match of text.matchAll(new RegExp(pattern.source, "giu"))) {
    const before = /(\p{L}+)\P{L}*$/u.exec(text.slice(0, match.index))?.[1]?.toLocaleLowerCase() ?? "";
    if (!OBJECT_WORDS.has(before)) return match.index;
  }
  return -1;
}

/** MERGE_PLAY_2B amendment 12: who speaks in a paragraph — the one person the words outside the speech name, else the one
 * the paragraph before names (a reply on its own line); null when nobody speaks or it is not clear. WIZARD_POLISH_1 item
 * 11: any person (not only a companion), by any word of the name that tells them apart; a name the sentence acts on
 * («at Corwin», «to Shadowheart») is not the speaker; a line whose words start from «she»/«he» before any name is the
 * one the paragraph before named; a line after another line of speech with no name of its own gets no guess (a reply). */
export function speakerOf<T extends { name: string }>(paragraph: string, previous: string, people: readonly T[]): T | null {
  const { parts, rest } = spoken(paragraph);
  if (!parts.length) return null;
  const rows = people.map((row) => ({ row, pattern: speakerPattern(row.name) })).filter((row): row is { row: T; pattern: RegExp } => !!row.pattern);
  const named = (text: string) => rows.map((row) => ({ row: row.row, at: subjectAt(text, row.pattern) })).filter((row) => row.at >= 0);
  const here = named(rest);
  const pronoun = SUBJECT_PRONOUN.exec(rest)?.index ?? -1;
  const first = Math.min(...here.map((row) => row.at));
  if (here.length && !(pronoun >= 0 && pronoun < first)) return here.length === 1 ? here[0].row : null;
  if (spoken(previous).parts.length) return null;
  const before = named(previous);
  return before.length === 1 ? before[0].row : null;
}
/** Where a point of the place (0..1 of the picture) sits in the picture's box, the picture fitted whole and centred
 * (the renderer's own fit at rest; a zoomed view moves it, and the speech line is only a moment's note). */
export function placeOnPicture(point: { x: number; y: number }, box: { width: number; height: number }, aspect: number): { left: number; top: number } {
  const fit = Math.min(box.width / aspect, box.height);
  const w = fit * aspect, h = fit;
  const left = (box.width - w) / 2 + point.x * w, top = (box.height - h) / 2 + point.y * h;
  return { left: Math.round(Math.min(box.width, Math.max(0, left))), top: Math.round(Math.min(box.height, Math.max(0, top))) };
}

// ---- the turn toast ----

/** Amendment 9: «Your turn, Bren» when the initiative reaches a character the player controls; the key changes with each
 * such turn (the fight, the round, the fighter), so the toast shows once per turn. */
export function turnToastOf(input: { encounterId: string | null; round: number; active: { participantId: string; entityId: string | null; name: string } | null;
  controlledIds: readonly string[] }): { key: string; name: string } | null {
  const active = input.active;
  if (!input.encounterId || !active?.entityId || !input.controlledIds.includes(active.entityId)) return null;
  return { key: `${input.encounterId}:${input.round}:${active.participantId}`, name: active.name.split(/\s+/u)[0] || active.name };
}

// ---- the ribbon's turns ----

type RibbonTurn = Pick<PublicTurn, "id" | "status" | "mode">;
const story = (turn: RibbonTurn) => turn.mode === "game" || turn.mode === "companion";
const open = (turn: RibbonTurn) => turn.status === "pending" || turn.status === "generating" || turn.status === "awaiting_confirmation";
/** The story turn the ribbon's top shows (the one in flight — just sent, or on record and unresolved — else the newest). */
export function topTurnId(turns: readonly RibbonTurn[], liveId: string | null): string | null {
  if (liveId && !turns.some((turn) => turn.id === liveId)) return liveId;
  const rows = turns.filter(story);
  return rows.find(open)?.id ?? rows.at(-1)?.id ?? null;
}
/** The ribbon's history under the top: the saved story turns, newest first, at most `limit`. */
export function historyTurns<T extends RibbonTurn>(turns: readonly T[], topId: string | null, limit = 24): T[] {
  return turns.filter((turn) => story(turn) && turn.status === "committed" && turn.id !== topId).reverse().slice(0, limit);
}
