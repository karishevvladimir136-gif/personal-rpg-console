// Voice stage part 6: the voice metrics over any set of samples (a bench run, a replay) — pure
// text measures, no model call, printed per variant by scripts/eval/voice-metrics.mjs. They
// measure what the research names: the particle rate in NPC lines, the share of incomplete
// sentences in speech, the share of ≤ 5-word paragraphs, the metaphor density, the quotable-line
// flags, the repeated phrases per character, the «tennis» share (reply–reply with no action or
// beat between), Latin letters, канцелярит and the calque markers of the humanizer-ru list.
// Crude by design: counts, not judgements; the owner judges humour and voice blind.
import { npcLines } from "../../../src/lib/gameplay/dm-loop/quotable.ts";
import { kancelyaritPerThousand, latinShare } from "./naturalness.mjs";

const words = (text) => (text.match(/\p{L}+/gu) ?? []);
const w = (pattern) => new RegExp(`(?<!\\p{L})(?:${pattern})(?!\\p{L})`, "giu");

/** The particles of spoken Russian (the stage's list and the usual suspects), plus the -то suffix. */
const PARTICLES = w("же|ж|ведь|ну|вот|уж|небось|разве|ли|мол|дескать|авось|чай|ишь|поди|нешто|эх|ох|ах|э");
const TO_SUFFIX = /\p{L}+-то(?!\p{L})/gu;

/** Particles per 100 words of speech (NPC lines only); null when no speech. */
export function particleRate(lines) {
  const text = lines.join("\n");
  const n = words(text).length;
  if (!n) return null;
  const hits = (text.match(PARTICLES) ?? []).length + (text.match(TO_SUFFIX) ?? []).length;
  return (hits / n) * 100;
}

const speechSentences = (lines) => lines.flatMap((line) => line.split(/(?<=[.!?…])\s+/u).map((row) => row.trim()).filter((row) => words(row).length > 0));

/** The share of speech sentences that are not complete: an ellipsis or a dash at the end, no
 * terminal punctuation, or one or two words (an answer in a word). Null when no speech. */
export function incompleteSpeechShare(lines) {
  const rows = speechSentences(lines);
  if (!rows.length) return null;
  const incomplete = rows.filter((row) => /(…|\.\.\.|[—–-])$/u.test(row) || !/[.!?…]$/u.test(row) || words(row).length <= 2);
  return incomplete.length / rows.length;
}

/** The share of paragraphs of at most five words (EQ-Bench's short-paragraph penalty; «Фланец. Три месяца. Фланец.»). */
export function shortParagraphShare(narration) {
  const paragraphs = narration.split(/\n+/).map((row) => row.trim()).filter((row) => words(row).length > 0);
  if (!paragraphs.length) return null;
  return paragraphs.filter((row) => words(row).length <= 5).length / paragraphs.length;
}

/** Simile and image markers per 100 words of the whole narration («словно», «будто», «как будто»,
 * «похож на», «напоминает», «точно» as a simile); the narrator's and the people's alike. */
const METAPHOR = w("словно|будто|как будто|как бы|похож(?:а|е|и|ий|ая|ее)?(?= на)|напомина(?:ет|ют|л|ла|ло|ли)|точно(?= \\p{L}+)|вроде(?= \\p{L}+)");
export function metaphorDensity(text) {
  const n = words(text).length;
  if (!n) return null;
  return ((text.match(METAPHOR) ?? []).length / n) * 100;
}

/** The humanizer-ru calque markers (vc.ru list) per 1 000 words, and the share of sentences with a spaced dash. */
const CALQUES = [w("стоит отметить"), w("важно понимать"), w("важно отметить"), w("не просто \\p{L}+,? а"), w("давайте разбер[её]мся"), w("в конечном итоге"),
  w("на самом деле"), w("по сути"), w("в целом"), w("в этом плане"), w("ключев(?:ой|ая|ое|ые)"), w("это не о \\p{L}+, это о"), w("речь (?:идёт|идет) о"),
  w("безусловно"), w("несомненно"), w("в данном случае"), w("от \\p{L}+ до \\p{L}+")];
export function calqueMarkersPerThousand(text) {
  const n = words(text).length;
  if (!n) return null;
  return (CALQUES.reduce((sum, re) => sum + (text.match(re) ?? []).length, 0) / n) * 1000;
}
export function dashSentenceShare(text) {
  const rows = text.split(/(?<=[.!?…])\s+|\n+/u).map((row) => row.trim()).filter((row) => words(row).length > 0);
  if (!rows.length) return null;
  return rows.filter((row) => /\s[—–]\s/u.test(row)).length / rows.length;
}

/** The dash lines of a narration with their attribution: {speech, beat} per line, in order. */
export function dashLines(narration) {
  const rows = [];
  for (const raw of narration.split(/\n+/)) {
    const row = raw.trim();
    const dash = /^[—–-]\s+(.+)$/u.exec(row);
    if (!dash) { rows.push({ speech: null, beat: row }); continue; }
    const parts = dash[1].split(/\s[—–]\s/u);
    const speech = parts.filter((_, index) => index % 2 === 0).join(" ").trim();
    const beat = parts.filter((_, index) => index % 2 === 1).join(" ").trim();
    rows.push({ speech, beat });
  }
  return rows;
}

/** A beat that is only an attribution («говорит Фрол», «сказала она») — not an action or a pause. */
// (\b is ASCII-only in Unicode mode: a Cyrillic word needs an explicit letter lookahead.)
const ATTRIBUTION = /^(?:говорит|сказал[аио]?|отвеча(?:ет|ют)|ответил[аио]?|спрашивает|спросил[аио]?|повторяет|повторил[аио]?|произносит|бросает|цедит|шепчет|бормочет|says|said|asks|asked|replies|replied)(?!\p{L})[\p{L}\s,.]{0,40}$/iu;
const attributionOnly = (beat) => !beat || (ATTRIBUTION.test(beat.trim()) && words(beat).length <= 4);

/** «Tennis»: the share of speech lines that answer the previous speech line with no action or
 * beat between — neither line carries more than a bare attribution, and no narrative paragraph
 * stands between them (the diagnostic's «perfect alternation, no interruption»). */
export function tennisShare(narration) {
  const rows = dashLines(narration);
  const speech = rows.map((row, index) => ({ ...row, index })).filter((row) => row.speech);
  if (speech.length < 2) return null;
  let tennis = 0;
  for (let at = 1; at < speech.length; at++) {
    const previous = speech[at - 1], current = speech[at];
    const adjacent = current.index === previous.index + 1;
    if (adjacent && attributionOnly(previous.beat) && attributionOnly(current.beat)) tennis++;
  }
  return tennis / (speech.length - 1);
}

/** The speaker of a dash line from its attribution («— …, — сказал Фрол.»), by the known names; null when unattributed. */
function speakerOf(beat, names) {
  if (!beat) return null;
  const lower = beat.toLocaleLowerCase();
  for (const name of names) {
    const stem = name.toLocaleLowerCase();
    const cut = stem.length > 5 ? stem.slice(0, -2) : stem;
    if (lower.includes(cut)) return name;
  }
  return null;
}

/** Three-word phrases a character repeats across the samples (2+ times), by the attributed lines. */
export function repeatedPhrasesPerCharacter(narrations, names, minCount = 2, limit = 6) {
  const grams = new Map();
  for (const narration of narrations) {
    for (const row of dashLines(narration)) {
      if (!row.speech) continue;
      const who = speakerOf(row.beat, names);
      if (!who) continue;
      const ws = words(row.speech.toLocaleLowerCase());
      for (let at = 0; at + 2 < ws.length; at++) {
        const gram = `${ws[at]} ${ws[at + 1]} ${ws[at + 2]}`;
        const key = `${who}\u0000${gram}`;
        grams.set(key, (grams.get(key) ?? 0) + 1);
      }
    }
  }
  return [...grams.entries()].filter(([, n]) => n >= minCount).sort((a, b) => b[1] - a[1]).slice(0, limit)
    .map(([key, n]) => { const [who, phrase] = key.split("\u0000"); return { who, phrase, times: n }; });
}

/** All of the above for one variant's samples: `turns` are {narration, flags?} rows; `names` the people's names.
 * `options.lang: "en"` (VOICE_EN_1 part 6) measures an English campaign with the English set instead. */
export function voiceMetrics(turns, names = [], options = {}) {
  if (options.lang === "en") return voiceMetricsEn(turns, names, options);
  const narrations = turns.map((turn) => turn.narration ?? "").filter(Boolean);
  const text = narrations.join("\n\n");
  const lines = narrations.flatMap((narration) => npcLines(narration));
  const flagged = turns.reduce((sum, turn) => sum + (turn.flags?.length ?? 0), 0);
  const checked = turns.filter((turn) => Array.isArray(turn.flags)).length;
  const tennis = narrations.map(tennisShare).filter((value) => value !== null);
  return {
    turns: turns.length, words: words(text).length, speechLines: lines.length, speechWords: words(lines.join(" ")).length,
    particleRate: particleRate(lines), incompleteSpeechShare: incompleteSpeechShare(lines),
    shortParagraphShare: shortParagraphShare(text), metaphorDensity: metaphorDensity(text),
    quotableFlags: flagged, quotableFlagsPerTurn: checked ? flagged / checked : null, quotableChecked: checked,
    repeatedPhrases: repeatedPhrasesPerCharacter(narrations, names),
    tennisShare: tennis.length ? tennis.reduce((a, b) => a + b, 0) / tennis.length : null,
    latinShare: latinShare(text), kancelyaritPerThousand: kancelyaritPerThousand(text),
    calqueMarkersPerThousand: calqueMarkersPerThousand(text), dashSentenceShare: dashSentenceShare(text),
  };
}

const pct = (value) => (value === null || value === undefined ? "–" : `${(value * 100).toFixed(0)}%`);
const num = (value, digits = 1) => (value === null || value === undefined ? "–" : value.toFixed(digits));

/** A markdown table of the metrics per variant (the columns the stage names); `options.lang: "en"` prints the English set. */
export function voiceMetricsTable(rows, options = {}) {
  if (options.lang === "en") return voiceMetricsTableEn(rows);
  const lines = ["| Variant | Turns | Words | Speech lines | Particles /100 speech words | Incomplete speech | ≤5-word paragraphs | Metaphor markers /100 words | Quotable flags (per checked turn) | Tennis | Latin | Канцелярит /1000 | Calques /1000 | Dash sentences | Repeated phrases per character |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"];
  for (const row of rows) {
    const m = row.metrics;
    lines.push(`| ${row.variant} | ${m.turns} | ${m.words} | ${m.speechLines} | ${num(m.particleRate)} | ${pct(m.incompleteSpeechShare)} | ${pct(m.shortParagraphShare)} | ${num(m.metaphorDensity, 2)} | ${m.quotableFlags}${m.quotableChecked ? ` (${num(m.quotableFlagsPerTurn, 2)} over ${m.quotableChecked})` : " (not checked)"} | ${pct(m.tennisShare)} | ${pct(m.latinShare)} | ${num(m.kancelyaritPerThousand)} | ${num(m.calqueMarkersPerThousand)} | ${pct(m.dashSentenceShare)} | ${m.repeatedPhrases.length ? m.repeatedPhrases.map((r) => `${r.who}: «${r.phrase}» ×${r.times}`).join("; ") : "–"} |`);
  }
  return lines.join("\n");
}

// --- VOICE_EN_1 part 6: the English mode ---------------------------------------------------------------------------
// The same discipline: counts, not judgements, over the narration and the people's lines (npcLines in its English
// reading: “…” and "…"). The word lists below are the session's own short marker lists, written for this metric — the
// over-used-phrase list follows the idea of EQ-Bench's slop score (phrases models over-use), the four LAMP categories
// (Chakrabarty et al.: cliché, unnecessary/redundant exposition, purple prose, awkward word choice and phrasing) are
// markers for them, not the paper's annotations; register drift is a lexical marker list of high or archaic speech.

/** English words: a contraction («don't», «we'll») is one word. */
const wordsEn = (text) => (text.match(/\p{L}+(?:['’]\p{L}+)*/gu) ?? []);
const en = (pattern) => new RegExp(`(?<![\\p{L}'’])(?:${pattern})(?![\\p{L}])`, "giu");
const countOf = (text, re) => (text.match(re) ?? []).length;
const perThousand = (text, re) => { const n = wordsEn(text).length; return n ? (countOf(text, re) / n) * 1000 : null; };
const A = "['’]";

/** Contractions per 100 words of speech: n't, 're, 'll, 've, 'd, 'm, the 's of a pronoun or a question word, 'em, o', y'all. */
const CONTRACTION = en([`\\p{L}+n${A}t`, `\\p{L}+${A}(?:re|ll|ve|d|m)`, `(?:it|that|there|here|what|who|where|when|how|he|she|let|that|this|nobody|everyone|someone|something|nothing)${A}s`,
  `${A}em`, `o${A}`, `y${A}all`, "gonna", "wanna", "gotta", "ain" + A + "t"].join("|"));
export function contractionRate(lines) {
  const text = lines.join("\n");
  const n = wordsEn(text).length;
  return n ? (countOf(text, CONTRACTION) / n) * 100 : null;
}

/** Simile and image markers per 100 words of the narration: like a/an/the…, as if, as though, as … as, seemed to be. */
const METAPHOR_EN = en("like (?:a|an|the|some|his|her|their|its|so many|something)|as if|as though|as \\p{L}+ as (?:a|an|the)|seemed to be|resembl(?:e|es|ed|ing)|the way (?:a|an) \\p{L}+");
export function metaphorDensityEn(text) {
  const n = wordsEn(text).length;
  return n ? (countOf(text, METAPHOR_EN) / n) * 100 : null;
}

/** An over-used-phrase list in the spirit of EQ-Bench's slop score (the session's own list, lower case). */
export const OVERUSED_EN = ["testament to", "tapestry", "a dance of", "palpable", "unspoken", "shiver down", "shivers down", "barely above a whisper", "the weight of",
  "a mix of", "a mixture of", "couldn't help but", "something shifted", "hung heavy", "hangs heavy", "heavy with", "the air thick", "a beat", "jaw tightened", "jaw clenched",
  "knuckles whitened", "breath (?:she|he|they) didn't know", "maybe, just maybe", "for what felt like", "a flicker of", "steeled (?:herself|himself|themselves)", "eyes glinting",
  "glint in (?:his|her|their) eyes", "a hint of", "despite (?:herself|himself|themselves)", "the ghost of a smile", "electric", "ozone", "in the grand scheme", "every fiber",
  "a wave of", "the silence stretched", "silence stretched", "let out a breath", "voice low", "voice dripping", "smirk(?:ed|s)?", "mischief", "it was as if", "a symphony of"];
const OVERUSED_RE = en(OVERUSED_EN.join("|"));

/** The four LAMP categories as lexical markers (per 1 000 words). */
export const LAMP_MARKERS = {
  cliche: ["calm before the storm", "time stood still", "deafening silence", "eerie silence", "in the nick of time", "all hell broke loose", "at the end of the day", "piercing gaze",
    "little did (?:he|she|they) know", "only time will tell", "a chill ran down", "heart of gold", "blood ran cold", "dead of night", "like a moth to a flame", "the die is cast",
    "a force to be reckoned with", "against all odds", "easier said than done", "the rest is history", "frozen in place", "rooted to the spot"],
  exposition: ["as you know", "as we both know", "you know as well as i", "as i(?:'ve| have) told you", "i remind you", "needless to say", "it goes without saying", "in other words",
    "which meant that", "this meant that", "that meant that", "(?:he|she|they) realized that", "(?:he|she|they) understood that", "remember, we", "as i said"],
  purple: ["ethereal", "myriad", "cacophony", "symphony of", "tapestry of", "kaleidoscope", "luminous", "gossamer", "resplendent", "ineffable", "visceral", "iridescent",
    "opalescent", "velvety", "crystalline", "otherworldly", "achingly", "impossibly", "breathtaking"],
  awkward: ["found (?:himself|herself|themselves) \\p{L}+ing", "began to", "started to", "proceeded to", "the fact that", "managed to", "seemed to", "in order to", "that that"],
};
const LAMP_RE = Object.fromEntries(Object.entries(LAMP_MARKERS).map(([key, list]) => [key, en(list.join("|"))]));
/** -ly adverbs per 100 words (the purple-prose density beside the florid-word list). */
const LY = /\p{L}{3,}ly(?!\p{L})/giu;
const LY_STOP = new Set(["only", "early", "family", "fly", "belly", "jelly", "holy", "ugly", "silly", "lonely", "lovely", "friendly", "likely", "rely", "reply", "supply", "apply", "daily", "july", "italy", "sally", "molly", "billy", "kelly", "lily"]);
export function lyAdverbsPer100(text) {
  const n = wordsEn(text).length;
  if (!n) return null;
  return ((text.match(LY) ?? []).filter((word) => !LY_STOP.has(word.toLowerCase())).length / n) * 100;
}

/** High or archaic register markers in speech (the register-drift metric). */
export const HIGH_REGISTER_EN = ["thee", "thou", "thy", "thine", "hath", "doth", "dost", "art thou", "shalt", "wilt", "shall", `${A}tis`, `${A}twas`, "ere", "nay", "aye", "mayhap",
  "forsooth", "verily", "whence", "wherefore", "henceforth", "betwixt", "naught", "alas", "perchance", "hither", "thither", "yonder", "oft", "lest", "unto", "liege", "milord",
  "my lord", "my lady", "it is i", "i bid", "pray tell", "pray,", "beseech", "methinks", "anon", "whilst", "amongst", "thus", "hence", "behold"];
const HIGH_RE = en(HIGH_REGISTER_EN.join("|"));
export const isHighRegister = (line) => countOf(line, HIGH_RE) > 0;

/** Theme-stated markers in the narration (StoryScope: AI narrators state the theme): «some debts are…», «in the end»… */
const THEME_RE = en("some (?:debts|wounds|things|doors|truths|people|bridges|scars|lessons|battles|promises) (?:are|were|can|cannot|could|never)|in the end|perhaps that was enough|maybe that was enough|for the first time in (?:a long time|years)|(?:he|she|they) (?:realized|understood|knew) (?:then )?that|that was the (?:real )?(?:lesson|price|truth)|sometimes,? the");
export function themeMarkersPerThousand(text) { return perThousand(text, THEME_RE); }

/** The English rows of a narration: each paragraph's quoted speech and its beat (the paragraph without its quotes). */
export function quoteRows(narration) {
  return narration.split(/\n+/).map((row) => row.trim()).filter(Boolean).map((row) => {
    const quotes = [...row.matchAll(/“([^”]+)”|"([^"]+)"/gu)].map((m) => (m[1] ?? m[2]).trim());
    const beat = row.replace(/“[^”]+”|"[^"]+"/gu, " ").replace(/\s+/g, " ").replace(/^[\s,.;:—–-]+|[\s,.;:—–-]+$/gu, "").trim();
    return quotes.length ? { speech: quotes.join(" "), beat } : { speech: null, beat: row };
  });
}
const ATTRIBUTION_EN = /^(?:(?:he|she|they|it|i|you|\p{Lu}\p{L}+(?: \p{Lu}\p{L}+)?) )?(?:says|said|asks|asked|replies|replied|answers|answered|adds|added|tells (?:him|her|them)|told (?:him|her|them)|mutters|muttered|whispers|whispered|calls|called)(?: (?:he|she|they|\p{Lu}\p{L}+(?: \p{Lu}\p{L}+)?))?$/u;
const attributionOnlyEn = (beat) => !beat || ATTRIBUTION_EN.test(beat.trim());

/** «Tennis» in English: a speech paragraph answering the previous one with nothing but a bare attribution on either side. */
export function tennisShareEn(narration) {
  const rows = quoteRows(narration);
  const speech = rows.map((row, index) => ({ ...row, index })).filter((row) => row.speech);
  if (speech.length < 2) return null;
  let tennis = 0;
  for (let at = 1; at < speech.length; at++) {
    const previous = speech[at - 1], current = speech[at];
    if (current.index === previous.index + 1 && attributionOnlyEn(previous.beat) && attributionOnlyEn(current.beat)) tennis++;
  }
  return tennis / (speech.length - 1);
}

const escapeRe = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The speaker of a paragraph's speech by the names its beat carries (whole word, any case of the first letter). */
function speakerOfEn(beat, names) {
  if (!beat) return null;
  for (const name of names) {
    const first = String(name).split(/\s+/)[0];
    if (first.length >= 3 && new RegExp(`(?<!\\p{L})${escapeRe(first)}(?!\\p{L})`, "u").test(beat)) return name;
  }
  return null;
}
const attributedLines = (narrations, names) => narrations.flatMap((narration) => quoteRows(narration).filter((row) => row.speech)
  .map((row) => ({ who: speakerOfEn(row.beat, names), speech: row.speech })));

/** Three-word phrases a character repeats (2+ times) in English attributed speech. */
export function repeatedPhrasesPerCharacterEn(narrations, names, minCount = 2, limit = 6) {
  const grams = new Map();
  for (const row of attributedLines(narrations, names)) {
    if (!row.who) continue;
    const ws = words(row.speech.toLocaleLowerCase());
    for (let at = 0; at + 2 < ws.length; at++) {
      const key = `${row.who}\u0000${ws[at]} ${ws[at + 1]} ${ws[at + 2]}`;
      grams.set(key, (grams.get(key) ?? 0) + 1);
    }
  }
  return [...grams.entries()].filter(([, n]) => n >= minCount).sort((a, b) => b[1] - a[1]).slice(0, limit)
    .map(([key, n]) => { const [who, phrase] = key.split("\u0000"); return { who, phrase, times: n }; });
}

/** Register drift: the share of the people's lines with a high-register marker, overall and per attributed character. */
export function registerDrift(narrations, names) {
  const lines = narrations.flatMap((narration) => npcLines(narration, "en"));
  const per = new Map();
  for (const row of attributedLines(narrations, names)) {
    if (!row.who) continue;
    const entry = per.get(row.who) ?? { lines: 0, high: 0 };
    entry.lines++;
    if (isHighRegister(row.speech)) entry.high++;
    per.set(row.who, entry);
  }
  return { share: lines.length ? lines.filter(isHighRegister).length / lines.length : null,
    byCharacter: [...per.entries()].filter(([, v]) => v.high > 0).sort((a, b) => b[1].high / b[1].lines - a[1].high / a[1].lines)
      .map(([who, v]) => ({ who, high: v.high, lines: v.lines })) };
}

/** Verbatim n-gram overlap: the share of the text's n-grams (lower-case words) that occur in the reference (the examples
 * file) — the planner's measure of the «all» mode copying phrases. Null without a reference. */
export function ngramOverlap(text, reference, n = 5) {
  if (!reference) return null;
  const grams = (value) => { const ws = words(value.toLocaleLowerCase()); const out = []; for (let at = 0; at + n <= ws.length; at++) out.push(ws.slice(at, at + n).join(" ")); return out; };
  const mine = grams(text);
  if (!mine.length) return null;
  const theirs = new Set(grams(reference));
  return mine.filter((gram) => theirs.has(gram)).length / mine.length;
}

/** The English set for one variant: `turns` are {narration, flags?} rows. `options.reference` is the examples file's text
 * (read outside the repository by the script) for the n-gram overlap. */
export function voiceMetricsEn(turns, names = [], options = {}) {
  const narrations = turns.map((turn) => turn.narration ?? "").filter(Boolean);
  const text = narrations.join("\n\n");
  const lines = narrations.flatMap((narration) => npcLines(narration, "en"));
  const flags = turns.flatMap((turn) => turn.flags ?? []);
  const checked = turns.filter((turn) => Array.isArray(turn.flags)).length;
  const tells = (tell) => flags.filter((flag) => flag.tell === tell).length;
  const tennis = narrations.map(tennisShareEn).filter((value) => value !== null);
  const drift = registerDrift(narrations, names);
  return {
    lang: "en", turns: turns.length, words: wordsEn(text).length, speechLines: lines.length, speechWords: wordsEn(lines.join(" ")).length,
    contractionRate: contractionRate(lines), incompleteSpeechShare: incompleteSpeechShare(lines),
    shortParagraphShare: shortParagraphShare(text), metaphorDensity: metaphorDensityEn(text),
    quotableFlags: flags.length, quotableFlagsPerTurn: checked ? flags.length / checked : null, quotableChecked: checked,
    themeStatedFlags: tells("meaning"), neatEndingFlags: tells("neat_ending"), bodyForFeelingFlags: tells("body_for_feeling"),
    themeMarkersPerThousand: themeMarkersPerThousand(text),
    repeatedPhrases: repeatedPhrasesPerCharacterEn(narrations, names),
    tennisShare: tennis.length ? tennis.reduce((a, b) => a + b, 0) / tennis.length : null,
    overusedPerThousand: perThousand(text, OVERUSED_RE),
    lamp: Object.fromEntries(Object.entries(LAMP_RE).map(([key, re]) => [key, perThousand(text, re)])), lyAdverbsPer100: lyAdverbsPer100(text),
    highRegisterShare: drift.share, highRegisterByCharacter: drift.byCharacter,
    ngramOverlap: ngramOverlap(text, options.reference ?? null),
  };
}

/** The English table (one row per variant). */
export function voiceMetricsTableEn(rows) {
  const out = ["| Variant | Turns | Words | Speech lines | Contractions /100 speech words | Incomplete speech | ≤5-word paragraphs | Metaphor markers /100 words | Quotable flags (per checked turn) | Theme-stated flags · markers /1000 | Neat-ending flags | Body-for-feeling flags | Tennis | Over-used phrases /1000 | LAMP: cliché · exposition · purple · awkward /1000 | -ly adverbs /100 | High-register lines (drift) | High register by character | Repeated phrases per character | 5-gram overlap with the examples |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"];
  for (const row of rows) {
    const m = row.metrics;
    out.push(`| ${row.variant} | ${m.turns} | ${m.words} | ${m.speechLines} | ${num(m.contractionRate)} | ${pct(m.incompleteSpeechShare)} | ${pct(m.shortParagraphShare)} | ${num(m.metaphorDensity, 2)} | ${m.quotableFlags}${m.quotableChecked ? ` (${num(m.quotableFlagsPerTurn, 2)} over ${m.quotableChecked})` : " (not checked)"} | ${m.themeStatedFlags} · ${num(m.themeMarkersPerThousand)} | ${m.neatEndingFlags} | ${m.bodyForFeelingFlags} | ${pct(m.tennisShare)} | ${num(m.overusedPerThousand)} | ${["cliche", "exposition", "purple", "awkward"].map((key) => num(m.lamp[key])).join(" · ")} | ${num(m.lyAdverbsPer100)} | ${pct(m.highRegisterShare)} | ${m.highRegisterByCharacter.length ? m.highRegisterByCharacter.map((r) => `${r.who} ${r.high}/${r.lines}`).join("; ") : "–"} | ${row.hidePhrases ? "(not shown)" : m.repeatedPhrases.length ? m.repeatedPhrases.map((r) => `${r.who}: «${r.phrase}» ×${r.times}`).join("; ") : "–"} | ${pct(m.ngramOverlap)} |`);
  }
  return out.join("\n");
}
