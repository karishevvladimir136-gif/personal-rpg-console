// PLAY_4_FIXES_2 item 3 (docs/stages/PLAY_4_FIXES_2.md): the journal is complete and trustworthy. PLAYTEST_MODEL_1's
// player: «Pay the Patient Ann's Mooring» and «The Unpaid Mooring Fee» kept as two entries, «The Clerk's Unclosed Ledger»
// and «The Red-Spined Ledger» as two; the Beckfoot answer filed under the mooring fee; the mooring book quoted as
// «Received of W. Due at month's end» (two new sentences of a quote split at the initial «W.» and joined).
//   * The subject of a title: its head noun (the last word of its first noun phrase, before «of», «at», «with»…) and the
//     word before it, a possessive («Tobin's», «Ann's») never one. Two titles share a subject when their heads match or one's
//     head is the word before the other's («Mooring» / «Mooring Fee»): «Tobin's Ore Contract» and «Ore Lighters at the
//     Office Steps» share a word, not a subject.
//   * A text names a thread when it holds the thread's head.
//   * Sentences are split outside quotes and never after an initial («W.»), so a quote is never cut in two.
// Pure; the journal seed (WIZARD_POLISH_1's parseJournalSeed) and the DM's quest tool share it.

const STOP = new Set(["the", "a", "an", "and", "or", "of", "at", "to", "in", "on", "for", "with", "from", "by", "after", "before", "about", "over", "under", "into",
  "his", "her", "their", "our", "my", "your", "its", "who", "what", "where", "why", "how", "is", "are", "was", "be",
  "и", "в", "во", "на", "с", "со", "к", "по", "о", "об", "от", "до", "за", "из", "у", "для", "при", "под", "над", "что", "кто", "где", "как"]);
// Words that end a title's first noun phrase.
const BREAK = new Set(["of", "at", "to", "in", "on", "for", "with", "from", "by", "after", "before", "about", "over", "under", "into", "and", "or", "—", "-", ":",
  "в", "во", "на", "с", "со", "к", "по", "о", "об", "от", "до", "за", "из", "у", "для", "при", "под", "над", "и"]);
// Heads too general to make two entries one.
const GENERIC = new Set(["thing", "things", "matter", "question", "job", "task", "work", "business", "trouble", "problem", "man", "woman", "people", "way", "day", "night",
  "дело", "вопрос", "работа", "задание", "человек", "люди", "день", "ночь"]);

const norm = (word: string) => {
  const w = word.toLocaleLowerCase().replace(/[’']/gu, "'");
  return w.length > 4 && /[^s]s$/u.test(w) ? w.slice(0, -1) : w;
};
const tokens = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*|[—:]/gu) ?? []);
const possessive = (word: string) => /['’]s$/iu.test(word) || /s['’]$/iu.test(word);

/** The content words of a title's first noun phrase (possessives and stop words out), lower case. */
export function subjectWords(title: string): string[] {
  const out: string[] = [];
  for (const raw of tokens(title)) {
    const lower = raw.toLocaleLowerCase();
    if (BREAK.has(lower) && out.length) break;
    if (STOP.has(lower) || possessive(raw)) continue;
    out.push(norm(raw.replace(/-/gu, " ").split(" ").at(-1)!));
  }
  return out;
}
/** The head noun of a title and the word before it. */
export function headOf(title: string): { head: string | null; before: string | null } {
  const words = subjectWords(title);
  const head = words.at(-1) ?? null;
  return { head: head && !GENERIC.has(head) && head.length >= 3 ? head : null, before: words.length > 1 ? words.at(-2)! : null };
}
/** Two journal titles about the same subject («Pay the Patient Ann's Mooring» / «The Unpaid Mooring Fee»). */
export function sameSubject(a: string, b: string): boolean {
  const x = headOf(a), y = headOf(b);
  if (!x.head || !y.head) return false;
  return x.head === y.head || x.head === y.before || y.head === x.before;
}
/** Whether a text names a thread: its head, or the word before its head, appears in the text as a word. */
export function namesThread(text: string, title: string): boolean {
  const words = new Set(tokens(text).map(norm));
  const { head, before } = headOf(title);
  return (!!head && words.has(head)) || (!!before && before.length >= 4 && !GENERIC.has(before) && words.has(before));
}

/** Sentences split outside «…», “…” and "…" quotes, never after a single-letter initial or a title (Mr., St., Dr.). */
export function sentencesOf(text: string): string[] {
  const out: string[] = [];
  let depth = 0, straight = false, start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "«" || ch === "“") depth++;
    else if ((ch === "»" || ch === "”") && depth > 0) {
      depth--;
      // A quote that ends its own sentence («… month's end.» Pell closed it.) ends the outer one too.
      if (depth === 0 && !straight && /[.!?…]/u.test(text[i - 1] ?? "") && /\s/u.test(text[i + 1] ?? "") && /\p{Lu}/u.test(text.slice(i + 1).trimStart()[0] ?? "")) {
        out.push(text.slice(start, i + 1)); start = i + 1;
      }
      continue;
    }
    else if (ch === "\"") straight = !straight;
    else if (ch === "\n" && depth === 0 && !straight) { out.push(text.slice(start, i)); start = i + 1; continue; }
    if (!/[.!?…]/u.test(ch) || depth > 0 || straight) continue;
    let end = i + 1;
    while (end < text.length && /[»”"')\]]/u.test(text[end])) end++;
    if (end < text.length && !/\s/u.test(text[end])) continue;
    const before = text.slice(start, i).match(/(?:^|\s)([\p{L}]{1,3})$/u)?.[1] ?? "";
    if (ch === "." && (/^\p{Lu}$/u.test(before) || /^(?:Mr|Mrs|Ms|Dr|St|Mt|Jr|Sr|No)$/u.test(before))) continue;
    out.push(text.slice(start, end)); start = end; i = end - 1;
  }
  out.push(text.slice(start));
  return out.map((row) => row.trim()).filter(Boolean);
}
/** Whole sentences up to `max` characters; the first sentence is always whole (up to `hard`), a quote never cut. */
export function wholeSentences(sentences: readonly string[], max: number, hard = 400): string {
  let text = "";
  for (const sentence of sentences) {
    const next = text ? `${text} ${sentence}` : sentence;
    if (text && next.length > max) return `${text} …`;
    text = next;
  }
  return text.length > hard ? `${text.slice(0, hard - 1).trimEnd()}…` : text;
}
