// Polish 2 §6: the named things a quest text mentions, found by name stems (Russian names decline:
// «Сельдь» matches «Сельди», «Марта» matches «Марте»), so the journal can link them to their codex
// entries. Pure: names in, segments out; the component renders the links.
export type NamedThing = { kind: "entity" | "location" | "item"; id: string; name: string };
export type TextSegment = { text: string; link?: NamedThing };

const wordsOf = (text: string) => text.toLocaleLowerCase().replace(/[«»"”“(),.!?;:—–-]/g, " ").split(/\s+/).filter(Boolean);
/** English small words a name may carry («The Drowned Bell») that would otherwise link the first «the» of a text. */
const SMALL_WORDS = new Set(["the", "and"]);
/** Stems of a name's words: three letters at least, the small words left out; words of four letters or more lose their
 * last letter, so «Марта» matches «Марте», «Мокей» «Мокея», «Сельдь» «Сельди». */
export function nameStemsOf(name: string) {
  return wordsOf(name).filter((part) => part.length >= 3 && !SMALL_WORDS.has(part)).map((part) => (part.length >= 4 ? part.slice(0, -1) : part));
}
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---- a person's name (MERGE_ROUND_2 decision 7: the links in the prose and the face chip find a person by one rule) ----

/** Small words a name's words leave out (English and Russian). */
export const NAME_STOP = new Set(["the", "and", "for", "with", "from", "into", "onto", "over", "under", "its", "his", "her", "their", "this", "that", "old", "new", "small", "big", "little", "great",
  "для", "под", "над", "при", "это", "его", "её", "она", "они", "оно", "тот", "эта", "этот", "старый", "старая", "старое", "новый", "новая", "малый", "большой"]);
/** The words of a text, lower case, punctuation and apostrophes dropped. */
export const nameWordsOf = (text: string) => text.toLocaleLowerCase().replace(/[«»"”“’'(),.!?;:—–-]/gu, " ").split(/\s+/u).filter(Boolean);
/** WIZARD_POLISH_1 item 11: a title is not what tells two people apart («Sergeant Doyle» is named «Doyle» in the prose). */
const TITLES = new Set(["mister", "mrs", "miss", "madam", "sir", "lady", "lord", "captain", "sergeant", "brother", "sister", "father", "mother", "master",
  "mistress", "doctor", "uncle", "aunt", "господин", "госпожа", "мистер", "миссис", "мисс", "капитан", "сержант", "брат", "сестра", "отец", "мать", "мастер",
  "доктор", "дядя", "тётя", "тетя"]);
/** The words that tell a person apart: any word of the name (a first name, a surname), titles left out while another
 * word is there; `shared` (words another person's name has too) left out as well — null when nothing is left. */
export function personNameWords(name: string, shared: ReadonlySet<string> = new Set()): string[] {
  const words = nameWordsOf(name).filter((word) => word.length >= 3 && !NAME_STOP.has(word));
  const own = words.filter((word) => !TITLES.has(word));
  return (own.length ? own : words).filter((word) => !shared.has(word));
}
/** The face chip's matcher: any word that tells the person apart, as a whole word, by its stem (names decline). */
export function personNamePattern(name: string, shared: ReadonlySet<string> = new Set()): RegExp | null {
  const picked = personNameWords(name, shared);
  if (!picked.length) return null;
  const stems = [...new Set(picked.map((word) => (word.length >= 5 ? `${escape(word.slice(0, -1))}\\p{L}{0,3}` : `${escape(word)}\\p{L}{0,2}`)))];
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${stems.join("|")})(?![\\p{L}\\p{N}])`, "iu");
}

/** The text split into plain runs and the first mention of each named thing (longest names first). A mention is a whole
 * word starting with the name's first stem (and the second word with it); a person's mention is also any word of the
 * name that tells them apart — the face chip's rule (MERGE_ROUND_2 decision 7: «Ilsa» links «Landlady Ilsa», «Doyle»
 * «Sergeant Doyle») — but never a word two people's names share. */
export function linkNames(text: string, things: NamedThing[]): TextSegment[] {
  const candidates = things.map((thing) => ({ thing, stems: nameStemsOf(thing.name) })).filter((row) => row.stems.length)
    .sort((a, b) => b.thing.name.length - a.thing.name.length);
  if (!text || !candidates.length) return [{ text }];
  const people = candidates.filter((row) => row.thing.kind === "entity");
  const sharedOf = (thing: NamedThing) => new Set(people.filter((row) => row.thing.id !== thing.id).flatMap((row) => nameWordsOf(row.thing.name)));
  const hits: { start: number; end: number; thing: NamedThing }[] = [];
  const taken = new Set<string>();
  for (const { thing, stems } of candidates) {
    const key = `${thing.kind}:${thing.id}`;
    if (taken.has(key)) continue;
    const whole = `(?<![\\p{L}\\p{N}])${escape(stems[0])}\\p{L}*${stems.length > 1 ? `(?:\\s+${escape(stems[1])}\\p{L}*)?` : ""}`;
    const person = thing.kind === "entity" ? personNamePattern(thing.name, sharedOf(thing)) : null;
    const pattern = new RegExp(person ? `${whole}|${person.source}` : whole, "iu");
    const match = pattern.exec(text);
    if (!match) continue;
    const start = match.index, end = start + match[0].length;
    if (hits.some((hit) => start < hit.end && end > hit.start)) continue;
    hits.push({ start, end, thing });
    taken.add(key);
  }
  hits.sort((a, b) => a.start - b.start);
  const segments: TextSegment[] = [];
  let at = 0;
  for (const hit of hits) {
    if (hit.start > at) segments.push({ text: text.slice(at, hit.start) });
    segments.push({ text: text.slice(hit.start, hit.end), link: hit.thing });
    at = hit.end;
  }
  if (at < text.length) segments.push({ text: text.slice(at) });
  return segments;
}
/** The codex anchor of a named thing (the codex opens the matching tab for the hash). */
export const codexAnchor = (thing: Pick<NamedThing, "kind" | "id">) => `codex-${thing.kind}-${thing.id}`;
