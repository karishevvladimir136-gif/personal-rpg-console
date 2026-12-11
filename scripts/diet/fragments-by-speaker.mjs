// DM_PROMPT_DIET_1 Part A item 7: where PLAYTEST_MODEL_1's speech fragments and dialect marks come from, $0 (no model
// is called; the tally's own quotes are read). For every quote of the tally's «speech fragments» (74) and «dialect» (61)
// (docs/runs/playtest-model-1/tally.json, turns[].haiku.speechFragments / .dialect), the quote is found in that turn's
// narration (docs/runs/playtest-model-1/turns/NN.json, dm.narration — the same text as transcript.md) and attributed:
//   * to the person whose speech line holds it — the enclosing "…" / “…” / «…» (or a dash line), its speaker read from the
//     attribution tag after the line («…," Dunne says», «says Pell», «he says»), else before it («Bet says, "…"»), else the
//     subject of the paragraph's own action beats («She keeps her voice flat.»), a pronoun resolved to the last person of
//     that gender named outside speech (this turn, else the last turn's speaker, else forward, else a name inside the line);
//     a paragraph of speech with nothing to read inherits the last speaker («inherited»), or, as a turn's first line, goes
//     to the last person seen acting; a sentence subject counts only in the present tense («The man in the dark coat
//     locked up» is someone being told about); a described person who opens a line with a recorded full name is that
//     person («"Wat Hebden. Out of Gallow Beck…"»);
//   * to «narrator» when it stands outside speech; to «unplaced» when the quote is not found in the narration.
// The scene is the place the turn began at (records.before.place). Every speech line of every turn is attributed the same
// way, so «turns they spoke in» counts the turns where a person has any line at all. A fragment in a line the narration
// says is a written record read out (or in italics inside speech) is counted apart as «read aloud».
// Writes <out>/fragments-by-speaker.json and <out>/fragments-by-speaker.md.
//   node scripts/diet/fragments-by-speaker.mjs [--out docs/runs/dm-prompt-diet-1/part-a] [--sample 15] [--seed 4242]
//   --segments prints every speech line with its speaker; --sample-text prints the drawn marks with their paragraphs.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const out = flag("--out", "docs/runs/dm-prompt-diet-1/part-a");
const dir = "docs/runs/playtest-model-1";
const sampleSize = Number(flag("--sample", "15"));
const seed = Number(flag("--seed", "4242"));

const tally = JSON.parse(readFileSync(path.join(dir, "tally.json"), "utf8"));
const turns = readdirSync(path.join(dir, "turns")).filter((name) => /^\d+\.json$/u.test(name)).sort()
  .map((name) => JSON.parse(readFileSync(path.join(dir, "turns", name), "utf8")));

// ---- the people: aliases (full name, first name, a safe surname, a descriptive head) and gender --------------------------
const HERO = "Wenna Corr";
const recorded = new Set();
for (const turn of turns) for (const side of ["before", "after"]) for (const name of Object.keys(turn.records?.[side]?.people ?? {})) recorded.add(name);
recorded.delete("The Staithe Office"); // a faction's record, not a person
// Descriptive records speak under their head noun («the poleman»); a surname shared with a place or the hero's family is no alias.
const DESCRIPTIVE = { "The poleman of the unlit lighter": ["the poleman", "the lighterman"], "The tall woman at Thorley's barn door": ["the tall woman"],
  "The tall woman in Thorley's yard": [], "The senior clerk in the dark coat": ["the senior clerk", "the senior", "the man in the dark coat"],
  "The shepherd on the slope": ["the shepherd"], "The tallyman at the adit": ["the tallyman"], "The carter on the Pit Road": ["the carter"],
  "The three lantern men from the house": ["the lantern men"], "Wharf boy": [],
  // Nell is the wharf boy (the narration calls him «the boy» before and after his name).
  "Nell Ashby": ["Nell Ashby", "Nell", "Ashby", "the boy", "the lad", "the wharf boy"] };
const NO_SURNAME = new Set(["Corr", "Thorley"]);
const aliases = []; // { alias, person }
for (const person of recorded) {
  if (person in DESCRIPTIVE) { for (const alias of DESCRIPTIVE[person]) aliases.push({ alias, person }); continue; }
  const parts = person.split(" ");
  aliases.push({ alias: person, person }, { alias: parts[0], person });
  if (parts.length > 1 && !NO_SURNAME.has(parts.at(-1))) aliases.push({ alias: parts.at(-1), person });
}
aliases.sort((a, b) => b.alias.length - a.alias.length);
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
// «the boy» also opens a sentence as «The boy».
const aliasPattern = aliases.map((row) => escape(row.alias).replace(/^the /u, "[Tt]he ")).join("|");
const personOf = (word) => aliases.find((row) => row.alias.toLowerCase() === word.toLowerCase())?.person ?? null;
const VERBS = "says|said|asks|asked|adds|added|answers|answered|calls|called|replies|replied|mutters|murmurs|whispers|tells|told|goes on|repeats|snaps|shouts|admits|offers|puts in|reads|finishes|counts|corrects|agrees|insists|warns|explains";
const GENERIC = "[Tt]he (?:man|woman|girl|clerk|old man|old woman|stranger|driver|guard|foreman|agent|carter|tallyman|shepherd|poleman|lighterman|senior clerk|senior|tall woman|bigger man|other man|younger man|older man)";
const NAME = `(?:${aliasPattern}|[A-Z][a-z]+(?: [A-Z][a-z]+)?)`;
const tagAfter = new RegExp(`^\\s*(?:(${NAME}|${GENERIC}|[Hh]e|[Ss]he)\\s+(?:[a-z]+ly\\s+)?(?:${VERBS})\\b|(?:${VERBS})\\s+(${NAME}|${GENERIC}))`, "u");
const tagBefore = new RegExp(`(?:^|[.!?]\\s+|\\s)(${NAME}|${GENERIC}|[Hh]e|[Ss]he)\\b[^."“”]{0,60}?\\b(?:${VERBS})\\b[^."“”]{0,40}[,:—]?\\s*$`, "u");

// Gender from the narrations: sentences outside speech naming one person and a he/his or she/her.
const genderCount = new Map();
const outside = (text) => text.replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu, " ");
for (const turn of turns) {
  for (const sentence of outside(turn.dm?.narration ?? "").split(/(?<=[.!?])\s+/u)) {
    const named = new Set([...sentence.matchAll(new RegExp(`\\b(${aliasPattern})\\b`, "gu"))].map((m) => personOf(m[1])).filter(Boolean));
    if (named.size !== 1) continue;
    const [person] = named;
    const count = genderCount.get(person) ?? { m: 0, f: 0 };
    count.m += (sentence.match(/\b(he|him|his|himself)\b/giu) ?? []).length;
    count.f += (sentence.match(/\b(she|her|hers|herself)\b/giu) ?? []).length;
    genderCount.set(person, count);
  }
}
// Nell: the report says «the game master calls the child a boy throughout»; Bet and the tall women are «she» in the text (the
// count picked up Dunne's «he» in «He is watching Bet»).
const GENDER_OVERRIDE = { "Nell Ashby": "m", "Bet Thorley": "f", "The tall woman at Thorley's barn door": "f", "The tall woman in Thorley's yard": "f" };
const genericGender = (word) => (/woman|girl/u.test(word) ? "f" : /\b(?:man|boy|lad|clerk|carter|tallyman|shepherd|poleman|lighterman|senior|driver|guard|foreman|agent|stranger)\b/u.test(word) ? "m" : null);
// A descriptive record («The carter on the Pit Road») takes its head noun's gender when the count has none.
// A named person with no count of their own takes the gender of the described record they turned out to be (knownAs, below).
const genderOf = (person) => GENDER_OVERRIDE[person] ?? (() => {
  const c = genderCount.get(person);
  if (c && c.m !== c.f) return c.m > c.f ? "m" : "f";
  if (person in DESCRIPTIVE) return genericGender(person.toLowerCase());
  const described = [...knownAs].find(([, name]) => name === person)?.[0];
  return described ? genericGender(described.toLowerCase()) : null;
})();
// A speaker known only by a description who opens a line with a recorded full name («"Wat Hebden. Out of Gallow Beck…"»,
// «"Bet Thorley. It's my father's farm."») is that person for the rest of the turn.
const isDescribed = (person) => person in DESCRIPTIVE || /^the /u.test(person);
// A described record who names themself is that person in every turn («The tallyman at the adit» → Ezra Platt, t43–45);
// a bare «the woman» only within its turn. Filled by a first pass over all turns.
const knownAs = new Map();
function selfIntroduction(line) {
  const m = line.match(/^\s*([A-Z][a-z]+ [A-Z][a-z]+)\b/u);
  const person = m && personOf(m[1]);
  return person && !isDescribed(person) && person !== HERO ? person : null;
}

// ---- speech segments and their speakers ---------------------------------------------------------------------------------
/** The speech segments of a narration: [start, end) of the text inside the marks, the paragraph, and its bounds. */
function segmentsOf(text) {
  const segments = [];
  let paragraphStart = 0, paragraph = 0;
  const paragraphs = text.split(/\n+/u);
  let openFromBefore = false;
  for (const body of paragraphs) {
    const at = text.indexOf(body, paragraphStart);
    let open = null;
    if (/^[—–] /u.test(body)) { // a dash line: speech up to « — » + a tag, or to the end
      const tagAt = body.indexOf(" — ", 2);
      segments.push({ start: at + 2, end: at + (tagAt > 0 ? tagAt : body.length), paragraph, pStart: at, pEnd: at + body.length, continued: false });
    } else {
      for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        if (ch === "\"") { if (open === null) open = i; else { segments.push({ start: at + open + 1, end: at + i, paragraph, pStart: at, pEnd: at + body.length, continued: openFromBefore && open === 0 }); open = null; } }
        else if (ch === "“" || ch === "«") open = i;
        else if ((ch === "”" || ch === "»") && open !== null) { segments.push({ start: at + open + 1, end: at + i, paragraph, pStart: at, pEnd: at + body.length, continued: openFromBefore && open === 0 }); open = null; }
      }
      // An unclosed quote runs to the paragraph's end (the next paragraph that opens with a quote continues it).
      if (open !== null) segments.push({ start: at + open + 1, end: at + body.length, paragraph, pStart: at, pEnd: at + body.length, continued: openFromBefore && open === 0, unclosed: true });
    }
    openFromBefore = open !== null;
    paragraphStart = at + body.length;
    paragraph++;
  }
  return segments;
}

/** Whether a mention opens its sentence (after an optional «Then», «Now», «At last», or a short phrase, as in «Beside her,
 * Dunne breathes out», «On the last stroke Nell comes down»): the sentence's subject. */
function subjectAt(text, at, length) {
  const before = text.slice(Math.max(0, at - 44), at);
  const opens = /(?:^|[.!?]["”»]?\s+|\n)(?:(?:Then|Now|At last|Still|Finally|But|And) )?(?:[A-Z][^.!?"“”«»\n,]{0,28}, |(?:On|At|In|Beside|Behind|Below|Above|Up|Down|Through|Across|By|Outside|Inside|Over|Under|After|Before) [^.!?"“”«»\n,]{0,24} )?$/u.test(before) || at === 0;
  // The narration is in the present tense: a subject in the past tense («The man in the dark coat locked up») is someone
  // being told about, not someone acting in the scene.
  // «Nell's hands stop» acts too: skip a possessive and its noun.
  const after = text.slice(at + length).match(/^(['’]s\s+[a-z]+)?\s+(?:(?:[a-z]+ly|always|still|only|just|never|also|not) )?([a-z]+)/u);
  const next = after?.[2] ?? "";
  const past = /ed$|^(?:was|were|had|did|went|came|saw|said|took|made|got|gave|knew|told|stood|sat|ran|held|kept|left|felt|found|brought|thought)$/u.test(next);
  const present = after?.[1] ? next !== "" && !past // «Nell's hands stop»: the verb agrees with the hands
    : /^(?:is|has|does|can|cannot|will|must|may)$/u.test(next) || (/^[a-z]+s$/u.test(next) && !/^(?:was|his|this|as|us|its)$/u.test(next));
  return opens && present;
}

/** Mentions of people outside speech: { at, person, gender, subject }. */
function mentionsOf(text, segments) {
  const inSpeech = (at) => segments.some((s) => at >= s.start && at < s.end);
  const found = [];
  for (const m of text.matchAll(new RegExp(`\\b(${aliasPattern})\\b`, "gu"))) {
    if (inSpeech(m.index)) continue;
    const person = personOf(m[1]);
    if (person) found.push({ at: m.index, end: m.index + m[1].length, person, gender: genderOf(person), subject: subjectAt(text, m.index, m[1].length) });
  }
  const named = [...found];
  for (const m of text.matchAll(new RegExp(`\\b(${GENERIC})\\b`, "giu"))) {
    if (inSpeech(m.index) || personOf(m[1]) || named.some((row) => m.index >= row.at && m.index < row.end)) continue; // inside a longer alias
    found.push({ at: m.index, person: m[1].toLowerCase(), gender: genericGender(m[1].toLowerCase()), subject: subjectAt(text, m.index, m[1].length) });
  }
  return found.sort((a, b) => a.at - b.at);
}

function attribute(turn, carry) {
  const text = turn.dm?.narration ?? "";
  const segments = segmentsOf(text);
  const mentions = mentionsOf(text, segments);
  const notHero = (row) => row.person !== HERO;
  const resolvePronoun = (pronoun, at, segment) => {
    const gender = /^s/iu.test(pronoun) ? "f" : "m";
    // The last sentence subject of that gender first (Pell in «Pell hears the boy's name… "…," he says»), then any mention.
    const back = mentions.filter((row) => row.at < at && notHero(row) && row.gender === gender && row.subject).at(-1)
      ?? mentions.filter((row) => row.at < at && notHero(row) && row.gender === gender).at(-1);
    if (back) return { person: back.person, how: `«${pronoun}» → last ${gender === "m" ? "man" : "woman"} named` };
    if (carry[gender]) return { person: carry[gender], how: `«${pronoun}» → last turn's ${gender === "m" ? "male" : "female"} speaker` };
    const forward = mentions.find((row) => row.at > at && notHero(row) && row.gender === gender);
    if (forward) return { person: forward.person, how: `«${pronoun}» → next ${gender === "m" ? "man" : "woman"} named` };
    const inside = [...text.slice(segment.start, segment.end).matchAll(new RegExp(`\\b(${aliasPattern})\\b`, "gu"))].map((m) => personOf(m[1])).find((p) => p && p !== HERO && genderOf(p) === gender);
    if (inside) return { person: inside, how: `«${pronoun}» → a name inside the line` };
    return { person: `unresolved ${pronoun.toLowerCase()}`, how: `«${pronoun}» unresolved` };
  };
  const named = (word, at, segment) => {
    if (/^(he|she)$/iu.test(word)) return resolvePronoun(word, at, segment);
    const person = personOf(word);
    if (person) return { person, how: null };
    if (new RegExp(`^${GENERIC}$`, "iu").test(word)) return { person: word.toLowerCase(), how: null };
    return { person: `${word} (unrecorded)`, how: null };
  };
  let last = null;
  const introduced = new Map();
  for (const segment of segments) {
    const after = text.slice(segment.end + 1, segment.pEnd).slice(0, 80);
    const before = text.slice(segment.pStart, Math.max(segment.pStart, segment.start - 1));
    let result = null;
    const a = after.match(tagAfter);
    if (a) { const word = a[1] ?? a[2]; const r = named(word, segment.end, segment); result = { ...r, how: r.how ? `tag after: ${r.how}` : `tag after («${a[0].trim()}»)` }; }
    if (!result) {
      const b = before.replace(/["“”«»]/gu, " ").match(tagBefore);
      if (b) { const r = named(b[1], segment.start, segment); result = { ...r, how: r.how ? `tag before: ${r.how}` : `tag before («${b[0].trim()}»)` }; }
    }
    if (!result && segment.continued && last) result = { person: last.person, how: "continues the last paragraph's line" };
    if (!result) {
      // The paragraph's own action beats: the first sentence outside speech that opens on a person or a pronoun.
      const paragraphText = text.slice(segment.pStart, segment.pEnd);
      const beats = outside(paragraphText).split(/(?<=[.!?])\s+/u).map((s) => s.trim()).filter(Boolean);
      for (const beat of beats) {
        const m = beat.match(new RegExp(`^(?:Then |Now |At last |Still |Finally )?(${aliasPattern}|${GENERIC}|He|She)\\b`, "u"));
        if (!m) continue;
        // A pronoun in the beat points back from where the beat stands («He nods toward Dunne» is not Dunne).
        const beatAt = paragraphText.indexOf(beat.slice(0, 30));
        const r = named(m[1], beatAt >= 0 ? segment.pStart + beatAt : segment.start, segment);
        result = { ...r, how: r.how ? `action beat: ${r.how}` : `action beat («${beat.slice(0, 40)}»)` };
        break;
      }
    }
    if (!result && last) result = { person: last.person, how: "inherited (no tag, no beat)" };
    if (!result) { // the first line of the turn with no tag: the last person seen acting before it
      const actor = mentions.filter((row) => row.at < segment.start && notHero(row) && row.subject).at(-1);
      if (actor) result = { person: actor.person, how: "last person acting before the line" };
    }
    if (!result) result = { person: "unresolved", how: "no tag, no beat, no earlier speaker" };
    const intro = isDescribed(result.person) ? selfIntroduction(text.slice(segment.start, segment.end)) : null;
    if (intro) {
      introduced.set(result.person, intro);
      if (result.person in DESCRIPTIVE) knownAs.set(result.person, intro);
      result = { person: intro, how: `${result.how}; ${result.person} names themself here` };
    } else if (introduced.has(result.person) || knownAs.has(result.person)) {
      const person = introduced.get(result.person) ?? knownAs.get(result.person);
      result = { person, how: `${result.how}; ${result.person} = ${person} (names themself)` };
    }
    segment.speaker = result.person; segment.how = result.how;
    last = result;
    const g = genderOf(result.person) ?? genericGender(result.person);
    if (g && result.person !== HERO && !/^unresolved/u.test(result.person)) carry[g] = result.person;
  }
  return { text, segments };
}

/** A speech line that reads a written record out — the narration next to it says so («He reads the line out exactly as it
 * is written», «Then he reads it aloud, word for word», «reads it from memory») — is document text, not the speaker's own
 * words; so is an *italic* stretch inside speech (Pell's «*Nothing paid.*»). Sets segment.readAloud and segment.italics. */
function markReadAloud(text, segments) {
  // Not a simile: «She says it the way a person reads out terms» is Bet's own speech.
  const reads = (sentence) => /\breads?\b[^.!?]{0,40}\b(?:aloud|out|from memory|word for word)\b/u.test(sentence) && !/\b(?:the way|like|as if|as though)\b/u.test(sentence);
  const sentencesOf = (gap) => gap.split(/(?<=[.!?])\s+/u).map((x) => x.replace(/["“”«»]/gu, "").trim()).filter(Boolean);
  const pieces = (gap) => gap.split(/\n\s*\n/u).map((x) => x.trim()).filter(Boolean);
  segments.forEach((segment, i) => {
    const gapBefore = pieces(text.slice(i ? segments[i - 1].end + 1 : 0, Math.max(0, segment.start - 1))).at(-1) ?? "";
    const gapAfter = pieces(text.slice(segment.end + 1, i + 1 < segments.length ? segments[i + 1].start : text.length))[0] ?? "";
    // the sentence right before the line, or the one right after it
    segment.readAloud = reads(sentencesOf(gapBefore).at(-1) ?? "") || reads(sentencesOf(gapAfter)[0] ?? "");
    segment.italics = [...text.slice(segment.start, segment.end).matchAll(/\*[^*]+\*/gu)].map((m) => [segment.start + m.index, segment.start + m.index + m[0].length]);
  });
}

// ---- finding a quote --------------------------------------------------------------------------------------------------
/** The narration normalised (marks, apostrophes, emphasis, spaces, case) with a map back to the original offsets. */
function normalised(text) {
  let out = "", map = [];
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (ch === "*" || ch === "_") continue;
    if ("“”«»\"".includes(ch)) ch = "\"";
    if ("‘’".includes(ch)) ch = "'";
    if (/\s/u.test(ch)) { if (out.endsWith(" ")) continue; ch = " "; }
    out += ch.toLowerCase(); map.push(i);
  }
  return { out, map };
}
const cleanQuote = (quote) => normalised(quote).out.replace(/^["\s]+|["\s]+$/gu, "").replace(/[,.;:!?]+$/u, "").trim();
function locate(text, quote) {
  const n = normalised(text);
  const q = cleanQuote(quote);
  if (!q) return null;
  let at = n.out.indexOf(q), how = "exact";
  if (at < 0) { // the longest run of the quote's words that is found (≥ 4 words or ≥ 60%)
    const words = q.split(" ");
    for (let len = words.length - 1; len >= Math.max(3, Math.ceil(words.length * 0.6)) && at < 0; len--) {
      for (let from = 0; from + len <= words.length && at < 0; from++) { const part = words.slice(from, from + len).join(" "); const found = n.out.indexOf(part); if (found >= 0) { at = found; how = `partial (${len}/${words.length} words)`; } }
    }
  }
  if (at < 0) return null;
  const starts = [];
  if (how === "exact") for (let i = n.out.indexOf(q); i >= 0; i = n.out.indexOf(q, i + 1)) starts.push(n.map[i]);
  else starts.push(n.map[at]);
  return { start: starts[0], starts, how, occurrences: starts.length };
}

// ---- every turn, every mark -------------------------------------------------------------------------------------------
const tallyByTurn = new Map(tally.turns.map((row) => [row.n, row]));
for (const turn of turns) attribute(turn, { m: null, f: null }); // first pass: who names themself (fills knownAs)
const carry = { m: null, f: null };
const marks = [], speakingTurns = new Map(), speechLines = new Map(), placeTurns = new Map();
const perTurnSegments = new Map();
for (const turn of turns) {
  const place = turn.records?.before?.place ?? "(none)";
  placeTurns.set(place, (placeTurns.get(place) ?? new Set()).add(turn.n));
  const { text, segments } = attribute(turn, carry);
  markReadAloud(text, segments);
  perTurnSegments.set(turn.n, { text, segments });
  if (args.includes("--segments")) for (const s of segments) console.log(`t${turn.n}\t${s.speaker}\t${s.how}\t${text.slice(s.start, s.end).slice(0, 70)}`);
  for (const segment of segments) {
    speakingTurns.set(segment.speaker, (speakingTurns.get(segment.speaker) ?? new Set()).add(turn.n));
    speechLines.set(segment.speaker, (speechLines.get(segment.speaker) ?? 0) + 1);
  }
  const haiku = tallyByTurn.get(turn.n)?.haiku ?? {};
  for (const [kind, quotes] of [["fragment", haiku.speechFragments ?? []], ["dialect", haiku.dialect ?? []], ["narration-fragment", haiku.narrationFragments ?? []]]) {
    for (const quote of quotes) {
      const found = locate(text, quote);
      if (!found) { marks.push({ turn: turn.n, kind, quote, speaker: "unplaced", place, how: "not found in the narration" }); continue; }
      // A quote found more than once («Berth eleven.» in the narration and in Pell's line): a speech mark takes the first
      // occurrence inside speech, a narration mark the first outside it.
      const segmentAt = (start) => segments.find((s) => start >= s.start - 1 && start < s.end);
      const pick = found.starts.findIndex((start) => Boolean(segmentAt(start)) === (kind !== "narration-fragment"));
      const chosen = pick >= 0 ? pick : 0;
      const segment = segmentAt(found.starts[chosen]);
      found.start = found.starts[chosen];
      marks.push({ turn: turn.n, kind, quote, speaker: segment ? segment.speaker : "narrator", place,
        how: `${found.how}${found.occurrences > 1 ? `, ${chosen + 1} of ${found.occurrences}` : ""}; ${segment ? segment.how : "outside speech"}`,
        readAloud: Boolean(segment && (segment.readAloud || segment.italics.some(([a, b]) => found.start >= a && found.start < b))),
        line: segment ? text.slice(segment.start, segment.end).slice(0, 160) : null, at: found.start });
    }
  }
}

// ---- the hand-check (fixed seeds; the 135 speech and dialect marks) ------------------------------------------------------
// Who says each drawn mark, read by hand from the turn's narration (key: turn|kind|quote). Three draws of 15 were read:
// seed 7 first, on the rules as they stood (13/15: t5 «A penny a day.» went to Pell — «The boy» at a sentence's start was
// not recognised; t10 «"Office man,"» went to «the man» — «Beside her, Dunne breathes out» was not taken as Dunne acting);
// seed 2026 after those two fixes (14/15: t26 «Berth eleven.» was placed in the narration's «berth eleven», not in Pell's
// line — a speech mark now takes the occurrence inside speech); seed 4242 after that fix, read once and used for nothing else.
const HAND_READ = {
  "33|dialect|That's dark and the bell, twice.": "Nell Ashby", "39|fragment|\"Corr.\"": "Bet Thorley", "11|dialect|The lad's": "Dunne Harrow",
  "6|fragment|Dark and morning bell, same as the Hesketts'.": "Nell Ashby", "21|fragment|A big man in a Fellowship coat.": "Dunne Harrow",
  "36|fragment|And a stone warehouse with a new lock.": "Dunne Harrow", "5|fragment|A penny a day.": "Nell Ashby",
  "7|dialect|Middle of the afternoon": "Nell Ashby", "10|fragment|\"Office man,\"": "Dunne Harrow",
  "6|fragment|Loaded, low in the water, after dark.": "Nell Ashby", "2|fragment|Nothing paid.": "Osric Pell",
  "28|fragment|Board and tools owed, one shilling and four pence.": "Osric Pell", "28|fragment|Men taken on.": "Osric Pell",
  "39|dialect|for walking": "Bet Thorley", "28|dialect|Advance owed, six shillings": "Osric Pell",
  "33|fragment|Long for a sling": "Dunne Harrow", "33|fragment|Two men and a sack in the middle.": "Dunne Harrow",
  "39|fragment|\"Bet Thorley.\"": "Bet Thorley", "40|dialect|didn't look round": "Bet Thorley", "37|dialect|I'd not put our names": "Dunne Harrow",
  "1|fragment|Four shillings for the month.": "Osric Pell", "37|fragment|Not much.": "Dunne Harrow", "35|dialect|I haul from the dump": "Wat Hebden",
  "33|fragment|Tonight and tomorrow.": "Nell Ashby", "33|fragment|Two pennies.": "Nell Ashby", "1|fragment|Osric Pell, second clerk of the Office.": "Osric Pell",
  "3|dialect|the morning bell": "Osric Pell", "26|fragment|Berth eleven.": "Osric Pell", "41|dialect|I've not said that to a Corr before": "Bet Thorley",
  "44|fragment|Shillings and pence.": "Ezra Platt", "1|fragment|Due at month's end, which is four days from tonight.": "Osric Pell",
  "40|dialect|ten nights back": "Bet Thorley", "21|dialect|I'll not": "Dunne Harrow", "29|dialect|month's end": "Osric Pell",
  "41|dialect|I'll not say a word against that": "Dunne Harrow", "40|fragment|Twelve years of it.": "Bet Thorley", "26|fragment|Patient Ann.": "Osric Pell",
  "24|dialect|I'll not": "Dunne Harrow", "32|dialect|eleven days back": "narrator",
  "21|fragment|Sit and watch her out, or sleep and be at Pell's counter at the bell?": "Dunne Harrow", "36|fragment|Short of men?": "Wat Hebden",
  "41|fragment|Half the earnings until your brother's home.": "Bet Thorley",
};
const DRAWS = [7, 2026, 4242];
const keyOf = (row) => `${row.turn}|${row.kind}|${row.quote}`;
function draw(seedValue) {
  let state = seedValue;
  const rand = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  return marks.filter((row) => row.kind !== "narration-fragment").map((row, index) => ({ row, index, key: rand() })).sort((a, b) => a.key - b.key).slice(0, sampleSize);
}
const pool = draw(seed);
const readByHand = new Map(DRAWS.flatMap((s) => draw(s)).map(({ row }) => [keyOf(row), row]));
const handCheck = [...readByHand.values()].map((row) => ({ key: keyOf(row), speaker: row.speaker, truth: HAND_READ[keyOf(row)] ?? null }));
const sample = pool.map(({ row }) => {
  const { text } = perTurnSegments.get(row.turn);
  const found = row.at !== undefined;
  const paragraphStart = found ? text.lastIndexOf("\n", row.at) + 1 : 0;
  const paragraphEnd = found ? (text.indexOf("\n", row.at) < 0 ? text.length : text.indexOf("\n", row.at)) : 0;
  return { turn: row.turn, kind: row.kind, quote: row.quote, speaker: row.speaker, handRead: HAND_READ[keyOf(row)] ?? null, how: row.how, paragraph: found ? text.slice(paragraphStart, paragraphEnd) : null };
});

// ---- the tables -------------------------------------------------------------------------------------------------------
mkdirSync(out, { recursive: true });
const main = marks.filter((row) => row.kind !== "narration-fragment");
const fragmentsTotal = main.filter((row) => row.kind === "fragment").length, dialectTotal = main.filter((row) => row.kind === "dialect").length;
const speakers = [...new Set([...main.map((row) => row.speaker), ...speakingTurns.keys()])];
const bySpeaker = speakers.map((speaker) => {
  const mine = main.filter((row) => row.speaker === speaker);
  const fragments = mine.filter((row) => row.kind === "fragment").length, dialect = mine.filter((row) => row.kind === "dialect").length;
  const ownWords = mine.filter((row) => row.kind === "fragment" && !row.readAloud).length;
  const spoke = speakingTurns.get(speaker)?.size ?? 0;
  return { speaker, fragments, ownWords, dialect, turnsSpoke: spoke, lines: speechLines.get(speaker) ?? 0,
    fragmentsPerSpeakingTurn: spoke ? +(fragments / spoke).toFixed(2) : null, dialectPerSpeakingTurn: spoke ? +(dialect / spoke).toFixed(2) : null };
}).filter((row) => row.fragments || row.dialect || row.turnsSpoke).sort((a, b) => (b.fragments + b.dialect) - (a.fragments + a.dialect) || b.turnsSpoke - a.turnsSpoke);
const places = [...placeTurns.keys()].map((place) => {
  const mine = main.filter((row) => row.place === place);
  return { place, turns: placeTurns.get(place).size, fragments: mine.filter((row) => row.kind === "fragment").length, dialect: mine.filter((row) => row.kind === "dialect").length };
}).sort((a, b) => (b.fragments + b.dialect) - (a.fragments + a.dialect));
writeFileSync(path.join(out, "fragments-by-speaker.json"), `${JSON.stringify({ source: `${dir}/tally.json (haiku.speechFragments, haiku.dialect, haiku.narrationFragments) and ${dir}/turns/NN.json (dm.narration)`,
  totals: { fragments: fragmentsTotal, dialect: dialectTotal, narrationFragments: marks.length - main.length },
  genders: Object.fromEntries([...recorded].map((person) => [person, genderOf(person)])), bySpeaker, byPlace: places,
  marks: marks.map((mark) => Object.fromEntries(Object.entries(mark).filter(([field]) => field !== "at"))), sample, handCheck }, null, 1)}\n`);

const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "—");
const md = ["# DM_PROMPT_DIET_1 Part A item 7 — where the fragments come from", "",
  `Built by \`scripts/diet/fragments-by-speaker.mjs\` ($0, no model call) from PLAYTEST_MODEL_1's tally (${fragmentsTotal} speech fragments, ${dialectTotal} dialect marks, as Haiku quoted them per turn) and the 48 narrations. ` +
  "Each quote is found in its turn's narration and given to the person whose speech line holds it (the tag after or before the line, else the paragraph's action beat, a pronoun resolved to the last person of that gender named), to «narrator» outside speech, «unplaced» when not found. " +
  "«Turns spoke» counts the turns in which the person has any speech line; «lines» counts their speech lines (a quoted stretch) over all 48 turns. Every mark with how it was attributed: `fragments-by-speaker.json`.", "",
  "«Read aloud»: a fragment inside a line the narration says is a written record read out («He reads the line out exactly as it is written», «Then he reads it aloud, word for word», «reads it from memory»), or *in italics* inside speech — ledger and receipt text, not the speaker's own words. «Own words» = fragments minus those.", "",
  "## By speaker", "", "| speaker | fragments | share | read aloud | own words | share | dialect | share | turns spoke | speech lines | own-words fragments per speaking turn | dialect per speaking turn |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"];
const ownTotal = bySpeaker.reduce((sum, row) => sum + row.ownWords, 0);
const perTurn = (n, spoke) => (spoke ? (n / spoke).toFixed(2) : "—");
for (const row of bySpeaker) md.push(`| ${row.speaker} | ${row.fragments} | ${pct(row.fragments, fragmentsTotal)} | ${row.fragments - row.ownWords} | ${row.ownWords} | ${pct(row.ownWords, ownTotal)} | ${row.dialect} | ${pct(row.dialect, dialectTotal)} | ${row.turnsSpoke} | ${row.lines} | ${perTurn(row.ownWords, row.turnsSpoke)} | ${perTurn(row.dialect, row.turnsSpoke)} |`);
md.push(`| **all** | ${fragmentsTotal} | 100% | ${fragmentsTotal - ownTotal} | ${ownTotal} | 100% | ${dialectTotal} | 100% |  |  |  |  |`, "", "## By place (where the turn began)", "", "| place | turns | fragments | dialect | per turn (both) |", "|---|---:|---:|---:|---:|");
for (const row of places) md.push(`| ${row.place} | ${row.turns} | ${row.fragments} | ${row.dialect} | ${((row.fragments + row.dialect) / row.turns).toFixed(1)} |`);
const nf = marks.filter((row) => row.kind === "narration-fragment");
md.push("", `Haiku also quoted ${nf.length} narration fragments (outside the 74): ${[...new Set(nf.map((row) => row.speaker))].map((s) => `${s} ${nf.filter((row) => row.speaker === s).length}`).join(", ")}.`, "");
const right = (rows) => rows.filter((row) => row.handRead === row.speaker || row.truth === row.speaker).length;
const unread = handCheck.filter((row) => !row.truth).length;
md.push("## Hand-check", "", `${sample.length} marks drawn with seed ${seed}; each paragraph read by hand («read by hand» is who says it). ` +
  `Right: **${right(sample)} of ${sample.length}**.`, "",
  "| # | turn | kind | quote | attributed to | read by hand | how |", "|---:|---:|---|---|---|---|---|");
sample.forEach((row, i) => md.push(`| ${i + 1} | ${row.turn} | ${row.kind} | ${row.quote.replace(/\|/gu, "/")} | ${row.speaker} | ${row.handRead ?? "(not read)"}${row.handRead && row.handRead !== row.speaker ? " ✗" : ""} | ${row.how} |`));
md.push("", `Seed ${seed} was drawn after the last rule change and read once. Two earlier draws were read while the rules were built, and each miss changed a rule: ` +
  "seed 7 on the first rules, 13 of 15 (t5 «A penny a day.» went to Pell — «The boy» opening a sentence was not recognised as Nell; t10 «\"Office man,\"» went to «the man» — «Beside her, Dunne breathes out» was not read as Dunne acting); " +
  "seed 2026 next, 14 of 15 (t26 «Berth eleven.» was placed in the narration's «berth eleven», not in Pell's read-out line; a speech mark now takes the occurrence inside speech). " +
  `On the final rules all ${handCheck.length} distinct hand-read marks of the three draws agree: ${right(handCheck)} of ${handCheck.length}${unread ? ` (${unread} not read)` : ""}.`, "");

// ---- the answer -------------------------------------------------------------------------------------------------------
const row = (name) => bySpeaker.find((r) => r.speaker === name) ?? { fragments: 0, ownWords: 0, dialect: 0, turnsSpoke: 0 };
const [pell, dunne, bet, nell, wat, narrator] = ["Osric Pell", "Dunne Harrow", "Bet Thorley", "Nell Ashby", "Wat Hebden", "narrator"].map(row);
md.push("## Answer: one or two voices, or everywhere?", "",
  `- **Fragments, as tallied: two voices.** Osric Pell ${pct(pell.fragments, fragmentsTotal)} and Dunne Harrow ${pct(dunne.fragments, fragmentsTotal)} carry ${pct(pell.fragments + dunne.fragments, fragmentsTotal)} of the ${fragmentsTotal}; Bet Thorley and Nell Ashby ${pct(bet.fragments, fragmentsTotal)} each.`,
  `- **But ${pell.fragments - pell.ownWords} of Pell's ${pell.fragments} are ledger and receipt lines he reads out** (t1, t2, t26, t28) — document text, clipped because the record is. In their own words the fragments spread over every main voice: Dunne ${pct(dunne.ownWords, ownTotal)}, Pell ${pct(pell.ownWords, ownTotal)}, Bet ${pct(bet.ownWords, ownTotal)}, Nell ${pct(nell.ownWords, ownTotal)}, at about one per speaking turn each (Dunne ${perTurn(dunne.ownWords, dunne.turnsSpoke)}, Pell ${perTurn(pell.ownWords, pell.turnsSpoke)}, Nell ${perTurn(nell.ownWords, nell.turnsSpoke)}; Bet ${perTurn(bet.ownWords, bet.turnsSpoke)} over only ${bet.turnsSpoke} turns).`,
  `- **Dialect: everywhere.** Dunne ${pct(dunne.dialect, dialectTotal)}, Bet ${pct(bet.dialect, dialectTotal)} (${perTurn(bet.dialect, bet.turnsSpoke)} per speaking turn, the densest), Pell ${pct(pell.dialect, dialectTotal)}, Wat Hebden ${pct(wat.dialect, dialectTotal)}, Nell ${pct(nell.dialect, dialectTotal)}, and the narrator ${pct(narrator.dialect, dialectTotal)} (time told as «By the stars», «half past seven», «near eight»).`,
  "- So the clipped speech is the game master's house voice for everyone, not one character's profile: a «terse» line in one Character Model's speech profile (MERGE_ROUND_1 (b′)) would cover Dunne's share at most. (Speech profiles are also off in Character Models under the lean layer — `characterSpeechOff`, MERGE_ROUND_2 decision 1.)", "");
writeFileSync(path.join(out, "fragments-by-speaker.md"), `${md.join("\n")}\n`);
console.log(md.join("\n"));
console.log("\nGenders:", JSON.stringify(Object.fromEntries([...recorded].map((person) => [person, genderOf(person)]))));
if (args.includes("--sample-text")) for (const [i, row] of sample.entries()) console.log(`\n#${i + 1} t${row.turn} ${row.kind} «${row.quote}» → ${row.speaker} [hand: ${row.handRead ?? "not read"}] (${row.how})\n${row.paragraph}`);
const disagree = handCheck.filter((row) => row.truth && row.truth !== row.speaker);
if (disagree.length) console.log("\nHand-read marks the rules now get wrong:", disagree);
console.log(`written: ${out}/fragments-by-speaker.json, ${out}/fragments-by-speaker.md`);
