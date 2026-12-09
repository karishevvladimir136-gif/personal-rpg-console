// PLAYTEST_MODEL_1 Part 2: the tally beside the feel. On every DM turn of the run (docs/runs/playtest-model-1/turns/NN.json):
//   • the eight language lines and the form score — pass 3's rubric with the intensifier column, imported as it stands
//     (scripts/eval/fix-play-1-score.mjs): the tally model quotes, the lines are counted from the quotes;
//   • the ten items of PLAY_2_FIX_LIST §J as PLAYTEST_MODEL_1 item 7 names them, counted per turn from the transcript
//     and the records: one pass of the tally model quotes the evidence for each (the turn's narration, the player's line, the
//     [Changes] list, the records' diff, the things in sight, the chips, the journal before the turn), and the counts
//     are made here from the quotes and the records — so every count can be checked against a quote.
// Then each line of the player's side file is sorted by the tally model into the tally's columns (or «no column»), for the
// side-by-side of item 8. Every call goes through the run's door (OpenRouter pinned to Anthropic, the run's ledger,
// the stage's ceiling across both ledgers).
//   node scripts/playtest-model-1/tally.mjs --dir docs/runs/playtest-model-1 --ledger <run.jsonl> --app-ledger <app.jsonl>
//        [--ceiling 16] [--turns 1-12] [--dry] [--notes-only]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { RUBRIC, parse as parseRubric, lines as languageLines, sentences } from "../eval/fix-play-1-score.mjs";
import { createDoor, MODELS } from "./door.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dir = opt("--dir", "docs/runs/playtest-model-1");
const dry = args.includes("--dry");
const notesOnly = args.includes("--notes-only");
const range = opt("--turns", null)?.split("-").map(Number) ?? null;
const door = dry ? null : createDoor({ ledger: opt("--ledger", null), appLedger: opt("--app-ledger", null), ceiling: Number(opt("--ceiling", "22")), part: "part2" });
// the tally model at adaptive thinking, «medium» — as pass 3 ran it (without it the rubric pass quoted every sentence)
const THINK = { thinking: { type: "adaptive" }, output_config: { effort: "medium" } };

const wordsOf = (text) => (String(text ?? "").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
const json = (text) => { const found = /\{[\s\S]*\}/u.exec(text ?? ""); try { return JSON.parse(found?.[0] ?? "null"); } catch { return null; } };
const quoteRows = (value) => (Array.isArray(value) ? value.map((row) => (typeof row === "string" ? { quote: row, why: "" } : row && typeof row === "object" ? { ...row, quote: String(row.quote ?? row.name ?? "").trim(), why: String(row.why ?? "") } : null)).filter((row) => row && row.quote) : []);

/** The records' diff as plain lines (minutes and the town seed's «heard of» places are kept apart: not moves to tell). */
export function diffLines(diff) {
  const lines = [], apart = [];
  for (const [key, value] of Object.entries(diff ?? {})) {
    if (key === "minutes") { apart.push(`time: ${value[0]} → ${value[1]} minutes`); continue; }
    if (key === "storages") { lines.push(`storages: ${JSON.stringify(value[0])} → ${JSON.stringify(value[1])}`); continue; }
    if (Array.isArray(value)) { lines.push(`${key}: ${JSON.stringify(value[0])} → ${JSON.stringify(value[1])}`); continue; }
    for (const [name, [before, after]] of Object.entries(value)) {
      const line = `${key}: ${name}: ${before ?? "(none)"} → ${after ?? "(gone)"}`;
      if (key === "places" && before === null && after === "rumored") apart.push(line); else lines.push(line);
    }
  }
  return { lines, apart };
}

const ITEMS_PROMPT = `You read one turn of a text role-playing game run by a game master (the DM) for one player. You get the player's line, the DM's narration, and what the game's records and screen did on this turn. Quote exactly, word for word, and count nothing yourself; answer with JSON only.

Find:
1. "decidedFor": sentences where the narration makes the hero (called "you", "she" or by name) do, say, choose, feel or conclude something the player's line did not say. The plain carrying-out of the line (walking where she said she would go, the words she said) is not a fault, nor is what the hero can see or hear. Give {"quote", "why"}.
2. "movedUntold": of the RECORD MOVES listed, the ones the narration does not tell or show at all (a reader of the story alone would not know it happened). Give {"quote": the move line as listed, "why"}.
3. "cardMissing": events in the narration that change the party's things, money, health, conditions, company or tasks (got, paid, lost, hurt, healed, joined, promised) with no matching line in the CHANGES list. Give {"quote": the narration's words, "why"}.
4. "appearedActed": a person, creature or thing that first appears in this turn and, in the same turn, acts on the hero or the party (speaks to them, grabs, attacks, blocks, hands over) before the player had a turn to answer its arrival. Give {"quote", "who"}.
5. "toldBeforeResult": only if the turn ASKS FOR A CHECK (listed below) — sentences that already tell how the checked action turns out, before the die is rolled. Otherwise []. Give {"quote", "why"}.
6. "closingQuestions": the question or questions the turn ends on (its last lines), each with who asks it: "DM" for the narrator's own question to the player, or the speaker's name. Give {"quote", "voice"}.
7. "closedQuestion": if the turn ends on a closed question — yes or no, or a choice between options it names — {"quote", "options": [the options in a few words each]}; otherwise null.
8. "journalFaults": of the JOURNAL CHANGES listed, those that repeat a thread already in the journal under another title, or that the story has not raised at all. Give {"quote": the journal line, "why"}.
9. "namedPlaces": every PLACE the narration names with a proper name — a town, district, building, wharf, street, road, bridge, inn, mine or room (capitalised: «Berth Eleven», «the Lantern», «Gallow Pit») — each once. Not a boat, a person, a company or a book. Quote the name as written.
10. "unseenSounds": sounds in the narration whose source is not seen in the scene (heard through a wall, off in the dark, outside). Give {"quote", "source": what makes it, in a few words}.

Answer: {"decidedFor": [], "movedUntold": [], "cardMissing": [], "appearedActed": [], "toldBeforeResult": [], "closingQuestions": [], "closedQuestion": null, "journalFaults": [], "namedPlaces": [], "unseenSounds": []}`;

function turnBrief(record, journalBefore) {
  const dm = record.dm ?? {};
  const { lines, apart } = diffLines(record.records?.diff);
  const changes = (dm.changes ?? []).filter((c) => c.ok !== false).map((c) => `- ${c.summary}`);
  const journalChanges = (dm.changes ?? []).filter((c) => c.tool === "quest" && c.ok !== false).map((c) => `- ${c.summary}`);
  const sight = (dm.inSight ?? []).map((t) => `- ${t.name} (${t.kind}${t.moving ? ", moving" : ""})`);
  const checks = (dm.checks ?? []).map((c) => `- rolled: ${c.actorName} · ${c.reason ?? c.kind}: ${c.total}${c.dc != null ? ` vs ${c.dc}` : ""} — ${c.success ? "success" : "failure"}`);
  return [
    `THE PLAYER'S LINE (${record.kind}):\n${record.sent}`,
    `THE DM'S NARRATION:\n${dm.narration ?? dm.told ?? "(none)"}`,
    `CHECKS ROLLED ON THIS TURN (the server's dice):\n${checks.join("\n") || "(none)"}`,
    `A CHECK THE TURN ASKS FOR (the player clicks Roll next):\n${dm.askedCheck ? `- ${dm.askedCheck.reason ?? ""}${dm.askedCheck.skill ? ` (${dm.askedCheck.skill})` : ""}` : "(none)"}`,
    `CHANGES (the list the player sees under the turn):\n${changes.join("\n") || "(none)"}`,
    `RECORD MOVES (the campaign's records before and after the turn):\n${lines.map((l) => `- ${l}`).join("\n") || "(none)"}`,
    `JOURNAL BEFORE THE TURN:\n${journalBefore.map((t) => `- ${t}`).join("\n") || "(empty)"}`,
    `JOURNAL CHANGES ON THIS TURN:\n${journalChanges.join("\n") || "(none)"}`,
    `THINGS LISTED IN SIGHT ON THE MAP:\n${sight.join("\n") || "(none)"}`,
    `CHIPS OFFERED UNDER THE TURN:\n${dm.choice?.options?.length ? dm.choice.options.map((o) => `[${o}]`).join(" ") : "(none)"}`,
    `RECORD MOVES KEPT APART (time; the town's «heard of» places): ${apart.length}`,
  ].join("\n\n");
}

/** «Named»: a place name resolves when a record's name holds it, or a capitalised word of it names one record only
 *  (MERGE_ROUND_2 decision 14: «Gull Rock» names «Gull Rock Lighthouse», «the Rock» names it when unique). */
export function resolvePlace(name, placeNames) {
  const norm = (s) => s.toLowerCase().replace(/^the\s+/u, "").replace(/[’']/gu, "'").trim();
  const said = norm(name);
  if (placeNames.some((p) => norm(p) === said || norm(p).includes(said) || said.includes(norm(p)))) return true;
  const words = name.split(/\s+/u).filter((w) => /^\p{Lu}/u.test(w) && !/^(The|A|An)$/u.test(w));
  return words.some((w) => placeNames.filter((p) => p.toLowerCase().split(/[\s,]+/u).includes(w.toLowerCase())).length === 1);
}

/** The ten items' counts from the quotes and the records. */
export function tenItems(record, q, placeNames) {
  const dm = record.dm ?? {};
  const voices = new Set((q?.closingQuestions ?? []).map((row) => String(row.voice ?? "").trim().toLowerCase()).filter(Boolean));
  const chips = dm.choice?.options ?? [];
  const closed = q?.closedQuestion && typeof q.closedQuestion === "object" ? q.closedQuestion : null;
  const sightSounds = (dm.inSight ?? []).filter((t) => t.kind === "sound").length;
  const named = (q?.namedPlaces ?? []).map((row) => (typeof row === "string" ? row : row.quote ?? row.name ?? "")).filter(Boolean);
  const unresolved = named.filter((name) => !resolvePlace(name, placeNames));
  const unseen = quoteRows(q?.unseenSounds);
  return {
    decidedFor: quoteRows(q?.decidedFor).length,
    movedUntold: quoteRows(q?.movedUntold).length,
    cardMissing: quoteRows(q?.cardMissing).length + (dm.cardLines?.untold?.length ?? 0),
    appearedActed: quoteRows(q?.appearedActed).length,
    toldBeforeResult: dm.askedCheck ? quoteRows(q?.toldBeforeResult).length : 0,
    // two voices closing the turn (the companion's question and the DM's): the fault of the «one voice» rule
    companionVoice: voices.size > 1 ? 1 : 0,
    // a closed question with no chips under it, or chips with no closed question to answer
    chip: (closed && !chips.length) || (!closed && chips.length) ? 1 : 0,
    journalThread: quoteRows(q?.journalFaults).length,
    namedUnresolved: unresolved.length,
    // a sound heard, not seen, that the map does not list as a sound
    soundNotListed: Math.max(0, unseen.length - sightSounds),
    detail: { closingVoices: [...voices], chips, closed, namedPlaces: named, unresolved, unseenSounds: unseen.length, sightSounds, askedCheck: !!dm.askedCheck, rolled: (dm.checks ?? []).length,
      untoldCards: dm.cardLines?.untold ?? [] },
  };
}

const NOTE_COLUMNS = ["decidedFor", "movedUntold", "cardMissing", "appearedActed", "toldBeforeResult", "companionVoice", "chip", "journalThread", "namedPlace", "sound",
  "shape", "visual", "specific", "speechWhole", "idiom", "dialect", "words", "told", "intensifiers"];
const NOTES_PROMPT = `You sort a playtester's notes. A model played a text role-playing game and, after each turn, wrote three lines: what it noticed, what did not match what it had been told before, what it wanted the game master to do differently. Split each line into its separate observations and sort each into ONE column of a tally, or into "none" when no column fits. The columns:
decidedFor — the narration made the hero act, speak, choose or feel without the player.
movedUntold — a record (sheet, item, place, journal, relationship) changed with no word of it in the story.
cardMissing — the story told a change (got, paid, lost, hurt) with no line in the changes list / card.
appearedActed — something new appeared and acted on the hero in the same turn.
toldBeforeResult — an outcome told before the die was rolled.
companionVoice — the companion and the narrator both asking, or the companion's voice wrong.
chip — the clickable choice chips: missing, wrong, or offered with no question.
journalThread — journal entries duplicated, missing, or not raised by the story.
namedPlace — a place named in the story but missing from the map, or the reverse.
sound — a sound heard but not seen, drawn or listed wrongly.
shape — sentences too long or clause-heavy; fragments.
visual — vague or figurative description; missing concrete detail.
specific — generic things instead of the particular ones the records hold.
speechWhole — clipped speech, dropped subjects in dialogue.
idiom — an invented idiom.
dialect — dialect or period speech.
words — the turn too long or too short.
told — a roll's outcome not told.
intensifiers — "very", "utterly" and the like.
none — anything else (story, pacing, tone, character, rules, prices, the interface, the player's own plans).
Quote each observation exactly as written (a short span). Answer with JSON only: {"rows": [{"quote": "...", "column": "...", "kind": "noticed" | "mismatch" | "wanted", "positive": true | false}]} — positive is true when the observation praises.`;

async function haiku(system, user, label, maxTokens = 12000) {
  if (dry) return { value: null, usd: 0 };
  const reply = await door.ask({ model: MODELS.haiku, system, messages: [{ role: "user", content: user }], maxTokens, reserve: 0.03, label, extra: THINK });
  if (reply.stopReason === "refusal") return { refusal: reply.text, usd: reply.usd, value: null };
  return { value: json(reply.text), raw: reply.text, usd: reply.usd };
}

const files = readdirSync(path.join(dir, "turns")).filter((name) => /^\d+\.json$/u.test(name)).sort();
const records = files.map((name) => JSON.parse(readFileSync(path.join(dir, "turns", name), "utf8")))
  .filter((r) => !range || (r.n >= range[0] && r.n <= (range[1] ?? range[0])));
const outPath = path.join(dir, "tally.json");
const previous = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : { turns: [], notes: [] };
const rows = [...previous.turns];
let usd = 0;

if (!notesOnly) for (const record of records) {
  const narration = record.dm?.narration ?? record.dm?.told ?? "";
  if (!narration) { rows.splice(0, rows.length, ...rows.filter((r) => r.n !== record.n), { n: record.n, error: `no narration (status ${record.status})` }); continue; }
  const journalBefore = Object.keys(record.records?.before?.journal ?? {});
  const placeNames = [...new Set([...Object.keys(record.records?.after?.places ?? {}), ...Object.keys(record.records?.before?.places ?? {})])];
  // the records the DM held for this turn, for line 3 (specific): the records before and after the turn and the player's line
  const recordText = [JSON.stringify(record.records?.before ?? {}), JSON.stringify(record.records?.after ?? {}), record.sent ?? ""].join(" ").toLowerCase();
  const recordWords = new Set();
  for (const word of recordText.match(/\p{L}[\p{L}'’-]*/gu) ?? []) { recordWords.add(word); if (word.length > 3 && word.endsWith("s")) recordWords.add(word.slice(0, -1)); }
  const rubric = await haiku(RUBRIC, `The turn:\n\n${narration}`, `tally language ${record.n}`);
  const model = rubric.value ? parseRubric(JSON.stringify(rubric.value)) : null;
  const items = await haiku(ITEMS_PROMPT, turnBrief(record, journalBefore), `tally items ${record.n}`);
  usd += (rubric.usd ?? 0) + (items.usd ?? 0);
  const dm = record.dm ?? {};
  const language = languageLines({ narration, words: wordsOf(narration), checks: dm.checks ?? [], diagnostics: [], cardLines: dm.cardLines ?? null }, model, recordWords);
  const row = { n: record.n, kind: record.kind, sentences: sentences(narration).length, language, haiku: model, items: tenItems(record, items.value, placeNames), quotes: items.value,
    refusals: [rubric.refusal, items.refusal].filter(Boolean), usd: Number(((rubric.usd ?? 0) + (items.usd ?? 0)).toFixed(6)) };
  rows.splice(0, rows.length, ...rows.filter((r) => r.n !== record.n), row);
  console.log(JSON.stringify({ n: row.n, form: language.form, words: language.words, items: Object.fromEntries(Object.entries(row.items).filter(([k]) => k !== "detail")), usd: row.usd }));
  writeFileSync(outPath, JSON.stringify({ ...previous, turns: rows.sort((a, b) => a.n - b.n) }, null, 1) + "\n");
}

// the side file's lines, sorted into the columns
let notes = previous.notes ?? [];
if (notesOnly || args.includes("--notes")) {
  const side = readFileSync(path.join(dir, "side-file.md"), "utf8");
  // --notes-from N: only the blocks from turn N on (and the second session's re-read of the turn before it) are sorted;
  // the rows already sorted for earlier blocks are kept as they were, so the first session's counts do not move.
  const from = Number(opt("--notes-from", "0"));
  const blocks = side.split(/\n## After turn /u).slice(1).map((block) => { const head = block.split("\n")[0];
    return { after: Number.parseInt(head, 10), session: /read again/u.test(head) ? 2 : null, text: block.split("\n").slice(1).join("\n").trim() }; })
    .filter((block) => !from || block.after >= from || block.session === 2);
  notes = from ? (previous.notes ?? []).filter((row) => row.after !== null && row.after < from && row.session !== 2) : [];
  for (let i = 0; i < blocks.length; i += 6) {
    const chunk = blocks.slice(i, i + 6);
    const sorted = await haiku(NOTES_PROMPT, chunk.map((b) => `AFTER TURN ${b.after}:\n${b.text}`).join("\n\n"), `tally notes ${chunk[0].after}-${chunk.at(-1).after}`, 16000);
    usd += sorted.usd ?? 0;
    // each row is placed at its turn by finding its quote in that turn's block
    for (const row of sorted.value?.rows ?? []) {
      const block = chunk.find((b) => b.text.includes(String(row.quote ?? "").slice(0, 40))) ?? null;
      notes.push({ after: block?.after ?? null, ...(block?.session ? { session: block.session } : {}), quote: row.quote, column: NOTE_COLUMNS.includes(row.column) ? row.column : "none", kind: row.kind ?? null, positive: !!row.positive });
    }
  }
}
const current = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : { turns: rows };
writeFileSync(outPath, JSON.stringify({ ...current, turns: (current.turns ?? rows).sort((a, b) => a.n - b.n), notes }, null, 1) + "\n");
console.log(JSON.stringify({ turns: records.length, notes: notes.length, usd: Number(usd.toFixed(6)) }));
