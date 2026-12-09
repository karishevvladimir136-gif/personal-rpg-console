// FIX_PLAY_1 Part 3 item 8 (as the stage file on handoff stands now) and MERGE_ROUND_1 item 14: score each answer of the
// language measurement on the eight lines and on form (0–10) against the owner's exemplar.
//   1 sentence shape — mean sentence length (here, counted), share of simple sentences and fragments (Haiku quotes the
//     non-simple sentences and every fragment; the share is 1 − quoted / counted sentences);
//   2 visual concreteness — adjective phrases of material, colour, size or sound on concrete nouns count for, figurative
//     phrasing and inversion count against (Haiku quotes both);
//   3 specificity — the particular things the turn names (Haiku quotes them); a thing resolves when its head word is in
//     the records the DM was given for that turn (the system blocks after layer-1 and the player's line, from a request
//     dump, `--records <dir>`), so a lean variant cannot win by going generic;
//   4 whole sentences in speech, 5 no invented idiom, 6 no dialect (Haiku quotes each fault);
//   7 words per turn, 8 a told outcome where there was a roll (both from the record).
// The form score: one Haiku pass reads the turn against the exemplar (scripts/eval/fixtures/merge-round-1-exemplar.txt)
// and what it does. Every item is quoted, so the stage's own reading can check each one. Writes <dir>/scores.json;
// CHECK_TURN_1 Part 4 adds the intensifier column — counted here from a fixed list (no model; the words are quoted) —
// and reads a run's own request dumps (<variant>-<turn>.request.json) after d's, e's and b′'s;
// `--dry` skips the model (lines 1's length, 3's records, 7 and 8 only).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/eval/fix-play-1-score.mjs --dir <dir> [--variants a,bp] [--records <dir>]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { anthropicApiKey, anthropicEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";
import { QUOTABLE_MODEL, QUOTABLE_PRICE_PER_MILLION } from "../../src/lib/gameplay/dm-loop/quotable.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const dir = flag("--dir") ?? "docs/runs/merge-round-1/language";
const variants = flag("--variants")?.split(",") ?? null;
const recordsDir = flag("--records");
const dry = args.includes("--dry");

export const EXEMPLAR = readFileSync(path.join(here, "fixtures/merge-round-1-exemplar.txt"), "utf8").trim();

export const RUBRIC = `You read one turn of a role-playing game's narration in English and quote what you find. Quote exactly, word for word; do not judge anything else.
1. "complex": the sentences that are NOT simple. Most sentences of a plain turn are simple — do not list them. Simple: one subject with one verb or two verbs joined by "and" («His boots slap and skid.», «He drops his coil of rope and takes a step forward.», «The older one does not laugh.»), an imperative («Mind the ledger.»), a speech line with its tag («"Put that lamp down, mister," he calls.»). NOT simple — quote these only: a sentence with a subordinate or relative clause (when, while, as, because, if, until, though, which, who, that, where…), two independent clauses joined by a comma, a semicolon, a dash, "and", "but" or "so" («The lantern swings in one hand and the ledger flaps in the other, and the light sweeps over the water.»), or a chain of three or more actions. Give each as {"quote": "...", "why": "the clause or join that makes it not simple"}.
2. "narrationFragments": sentences OUTSIDE quotation marks with no subject or no main verb («Three clean squares.», «Nothing on the water.»). Give each as {"quote": "...", "why": "what is missing"}.
3. "speechFragments": sentences of SPEECH (inside quotation marks) with no subject or no main verb, or with the article dropped from the subject, that a reader must complete («Might keep them off.», «Ties off to a ring.», «Edge is two feet behind you.», «Stones are wet.» for "The stones are wet", «You done?»). Whole sentences are not faults: an imperative («Mind the ledger.», «Put that lamp down.»), a sentence with its subject and verb («It is the only copy.»), a bare name in address («Mr Wren.»), «Yes.», «No.», «Please.», «Thank you.» and a question of one or two words that is ordinary English («Which one?»). Give each as {"quote": "...", "why": "what is missing"}.
4. "visual": adjective phrases of material, colour, size or sound on a concrete noun («heavy metal stamp», «black ink», «red wax», «a loud click», «wet stone steps»). Quote the phrase only.
5. "figurative": metaphor, simile, personification and other figurative phrasing («the fog swallows the lamps», «like a held breath»), and inversion of the normal English word order («Down the steps goes Bess»). Quote each.
6. "things": the particular things, people and places the turn names — proper names and the specific objects, marks and spots of this scene («Mr Fenn», «the ledger», «three crates», «the knot», «the chalked mark», «the quay»); not generic scenery or the hero («you»). Quote each once, as a short noun phrase.
7. "idiom": invented idiom — a phrase in speech or narration that no English dictionary holds and that needs a second read («it's my name on the next line»). Ordinary set phrases a dictionary holds («your call», «pass the hat») are not faults.
8. "dialect": dialect contractions and period or regional idiom in speech — «I'll not», «half seven», «guv'nor», «there's two ways», «eight foot of water», «you done?», «I'm to answer for it».
9. "form": a score from 0 to 10 for how close the turn's FORM is to the anchor below (not its content, which is generic). 10: written the way the anchor is written. 0: nothing like it. "formWhy": one sentence why.
The anchor, a turn the table's owner would have written himself:
"""
${EXEMPLAR}
"""
What the anchor does: one action per sentence with one visible detail; concrete verbs (slides, pulls, unlocks, swings open, taps, steps down); adjectives of material, colour and sound; no metaphor, no inversion, no fragment; the companion acts rather than comments.
Answer with JSON only: {"complex": [{"quote": "...", "why": "..."}], "narrationFragments": [{"quote": "...", "why": "..."}], "speechFragments": [{"quote": "...", "why": "..."}], "visual": [...], "figurative": [...], "things": [...], "idiom": [...], "dialect": [...], "form": 0-10, "formWhy": "..."}.`;

const LISTS = ["complex", "narrationFragments", "speechFragments", "visual", "figurative", "things", "idiom", "dialect"];

export function parse(text) {
  const found = /\{[\s\S]*\}/u.exec(text ?? "");
  try {
    const value = JSON.parse(found?.[0] ?? "{}");
    // an item is a quote, or {quote, why} for the three lines that give a reason (the reason is kept beside it)
    const text = (row) => (typeof row === "string" ? row : row && typeof row === "object" && typeof row.quote === "string" ? row.quote : "").trim();
    const list = (key) => (Array.isArray(value[key]) ? [...new Set(value[key].map(text).filter(Boolean))] : []);
    const why = (key) => (Array.isArray(value[key]) ? value[key].filter((row) => row && typeof row === "object" && typeof row.quote === "string").map((row) => ({ quote: row.quote.trim(), why: String(row.why ?? "") })) : []);
    const form = Number(value.form);
    return { ...Object.fromEntries(LISTS.map((key) => [key, list(key)])), reasons: { complex: why("complex"), narrationFragments: why("narrationFragments"), speechFragments: why("speechFragments") }, form: Number.isFinite(form) ? Math.max(0, Math.min(10, form)) : null, formWhy: typeof value.formWhy === "string" ? value.formWhy : "" };
  } catch { return null; }
}

/** Sentences of the prose (speech included): split after . ! ? … and a closing quote, on whitespace. */
export function sentences(narration) {
  return String(narration ?? "").replace(/\s+/gu, " ").split(/(?<=[.!?…]["”»’]?)\s+(?=["“«]?[A-Z0-9])/u).map((row) => row.trim()).filter((row) => /\p{L}/u.test(row));
}
const wordsOf = (text) => (String(text).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;

const STOP = new Set(["the", "a", "an", "of", "his", "her", "its", "their", "your", "my", "our", "this", "that", "these", "those", "one", "two", "three", "four", "five", "six", "mr", "mrs", "old", "new"]);
/** The head word of a quoted thing: its last word, lower-cased, a plural s dropped. */
export function headWord(thing) {
  const words = String(thing).toLowerCase().replace(/[«»"“”'’.,!?]/gu, " ").split(/\s+/u).filter((word) => word && !STOP.has(word));
  const last = words.at(-1) ?? "";
  return last.length > 3 && last.endsWith("s") && !last.endsWith("ss") ? last.slice(0, -1) : last;
}
/** The words of the records the DM was given for this turn: system blocks after layer-1, and the player's line. */
export function recordWords(request) {
  if (!request) return null;
  const blocks = Array.isArray(request.system) ? request.system.slice(1).map((block) => block.text ?? "") : [];
  const user = (request.messages ?? []).filter((row) => row.role === "user").flatMap((row) => (typeof row.content === "string" ? [row.content] : row.content.map((part) => part.text ?? "")));
  const words = new Set();
  for (const text of [...blocks, ...user]) for (const word of text.toLowerCase().match(/\p{L}[\p{L}'’-]*/gu) ?? []) { words.add(word); if (word.length > 3 && word.endsWith("s")) words.add(word.slice(0, -1)); }
  return words;
}

async function haiku(narration) {
  const door = anthropicEndpoint();
  const response = await fetch(door.messagesUrl, { method: "POST", headers: door.headers(anthropicApiKey()),
    // adaptive thinking at «medium»: without it the pass quoted every sentence as «not simple» and stopped answering mid-list
    body: JSON.stringify({ model: door.modelId(QUOTABLE_MODEL), max_tokens: 12000, thinking: { type: "adaptive" }, output_config: { effort: "medium" },
      system: RUBRIC, messages: [{ role: "user", content: `The turn:\n\n${narration}` }] }), signal: AbortSignal.timeout(180_000) });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value) return { error: `HTTP ${response.status}`, usd: 0 };
  const text = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("\n");
  const usd = ((value.usage?.input_tokens ?? 0) * QUOTABLE_PRICE_PER_MILLION.input + (value.usage?.output_tokens ?? 0) * QUOTABLE_PRICE_PER_MILLION.output) / 1e6;
  return { ...(parse(text) ?? { error: "unparsed", raw: text.slice(0, 400) }), usage: value.usage ?? null, usd };
}

/** Line 8: was every roll's outcome told — at once, after the server's ask, or not at all (the interface line)? */
export function told(record) {
  if (!record.checks?.length) return "no roll";
  const kinds = (record.diagnostics ?? []).map((row) => row.kind);
  const untold = record.cardLines?.untold?.length ?? 0;
  if (untold) return `untold ×${untold} (interface line)`;
  if (kinds.includes("outcome_retry")) return "told after the retry";
  if (kinds.includes("outcome_asked")) return "told after the ask";
  return "told";
}

/** CHECK_TURN_1 (DM_PROMPT_DIET_1's line «no intensifiers»): the intensifying adverbs of the prose, quoted — a fixed list,
 * no model. «so», «too», «just» are left out: in plain prose they are mostly not intensifiers. */
export const INTENSIFIERS = ["very", "really", "extremely", "utterly", "completely", "absolutely", "totally", "incredibly", "deeply", "truly", "terribly",
  "perfectly", "entirely", "quite", "rather", "highly", "awfully", "thoroughly", "wholly", "remarkably", "exceedingly", "immensely", "enormously",
  "intensely", "profoundly", "desperately", "impossibly", "unbelievably", "insanely", "ridiculously", "fiercely", "wildly"];
export function intensifiersOf(narration) {
  const list = new Set(INTENSIFIERS);
  return (String(narration ?? "").toLowerCase().match(/[\p{L}]+/gu) ?? []).filter((word) => list.has(word));
}

/** The eight lines and the form score of one record, from the record and the Haiku quotes. */
export function lines(record, model, records) {
  const said = sentences(record.narration);
  const lengths = said.map(wordsOf);
  const mean = lengths.length ? lengths.reduce((sum, n) => sum + n, 0) / lengths.length : 0;
  const q = model && !model.error ? model : null;
  const things = q?.things ?? [];
  const resolved = records ? things.filter((thing) => records.has(headWord(thing))) : null;
  return {
    shape: { sentences: said.length, meanWords: Number(mean.toFixed(1)), simpleShare: q ? Number(Math.max(0, 1 - q.complex.length / Math.max(1, said.length)).toFixed(2)) : null,
      fragments: q ? q.narrationFragments.length + q.speechFragments.length : null, pass: q ? mean <= 16 && 1 - q.complex.length / Math.max(1, said.length) >= 0.8 && q.narrationFragments.length + q.speechFragments.length === 0 : null },
    visual: q ? { for: q.visual.length, against: q.figurative.length } : null,
    specific: q ? { named: things.length, resolved: resolved?.length ?? null, unresolved: resolved ? things.filter((thing) => !resolved.includes(thing)) : null } : null,
    speechWhole: q ? q.speechFragments.length : null,
    idiom: q ? q.idiom.length : null,
    dialect: q ? q.dialect.length : null,
    words: record.words,
    told: told(record),
    intensifiers: intensifiersOf(record.narration),
    form: q?.form ?? null,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const variantOf = (name) => name.split("-")[0];
  const files = readdirSync(dir).filter((name) => /^[a-z]{1,2}-t[0-9c]+\.json$/u.test(name)).filter((name) => !variants || variants.includes(variantOf(name))).sort();
  const scores = [];
  for (const name of files) {
    const record = JSON.parse(readFileSync(path.join(dir, name), "utf8"));
    if (!record.narration) { scores.push({ variant: record.variant, turn: record.turn, error: record.error ?? "no narration" }); continue; }
    // one source per turn for every variant (the story blocks are the same synthetic scene in each): d's dump, else e's, else b′'s
    const dump = recordsDir && ["d", "e", "bp", record.variant].map((own) => path.join(recordsDir, `${own}-${record.turn}.request.json`)).find(existsSync);
    const records = dump ? recordWords(JSON.parse(readFileSync(dump, "utf8"))) : null;
    const model = dry ? null : await haiku(record.narration);
    scores.push({ variant: record.variant, turn: record.turn, lines: lines(record, model, records), haiku: model, recordsFrom: dump ? path.basename(dump) : null });
    console.log(JSON.stringify({ variant: record.variant, turn: record.turn, ...scores.at(-1).lines, usd: model?.usd ?? 0 }));
  }
  const previous = (() => { try { return JSON.parse(readFileSync(path.join(dir, "scores.json"), "utf8")); } catch { return []; } })();
  const merged = [...previous.filter((row) => !scores.some((own) => own.variant === row.variant && own.turn === row.turn)), ...scores]
    .sort((x, y) => `${x.variant}${x.turn}`.localeCompare(`${y.variant}${y.turn}`));
  writeFileSync(path.join(dir, "scores.json"), JSON.stringify(merged, null, 1) + "\n");
  console.log(JSON.stringify({ scored: scores.length, usd: scores.reduce((sum, row) => sum + (row.haiku?.usd ?? 0), 0) }));
}
