// Voice stage part 6: the voice metrics per variant over any set of samples.
//   node scripts/eval/voice-metrics.mjs <sample dir | sample.json | run.jsonl> [...] [--by voice|variant|file] [--json]
//        [--lang auto|ru|en] [--examples-file <bank outside the repo>] [--reference <bank outside the repo>]
// Samples: the blind JSON files of a replay or the bake-off (docs/samples/…; the variant inside each
// file — its `voice` label when the replay ran with --voice, else its id). Runs: a bench record
// (docs/runs/*.jsonl, one `turn` row per turn; the variant is the run's model/writer label). The
// quotable flags come from a sample turn's `quotable.flags` (the replay tool writes them) or a
// turn record's `quotable`. Prints a markdown table; --json prints the numbers.
// VOICE_EN_1 part 6: --lang picks the metric set — auto (default: each file's language, a sample's `language`, a run's
// `lang`, else the narration's letters), ru (the voice stage's set) or en (the English set: contractions, the English
// quotes, the over-used-phrase list, the LAMP markers, register drift, the StoryScope flags). With --examples-file the
// English set adds the verbatim 5-gram overlap with that bank (the «all» mode copying phrases); --reference (repeatable) adds rows
// for the owner's bank itself and for his grates (amendment 1's negatives) as baselines, their phrases never printed.
// Both files are read from OUTSIDE the repository only; nothing of them is written anywhere.
import { readdir, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { voiceMetrics, voiceMetricsTable } from "./lib/voice-metrics.mjs";
import { insideRepo } from "./lib/voice-bank.mjs";
import { ROOT } from "./real-replay/lib/ledger.mjs";
import { isNegativeKind, parseVoicePassages, passageLanguage } from "../../src/lib/gameplay/dm-loop/voice.ts";

const args = { paths: [], by: "voice", json: false, lang: "auto", examplesFile: null, references: [] };
for (let i = 2; i < process.argv.length; i++) {
  const flag = process.argv[i];
  if (flag === "--by") args.by = process.argv[++i];
  else if (flag === "--json") args.json = true;
  else if (flag === "--lang") args.lang = process.argv[++i];
  else if (flag === "--examples-file") args.examplesFile = process.argv[++i];
  else if (flag === "--reference") args.references.push(process.argv[++i]);
  else args.paths.push(flag);
}
if (!args.paths.length && !args.references.length) throw new Error("give sample directories, sample files or run records");
if (!["voice", "variant", "file"].includes(args.by)) throw new Error("--by must be voice, variant or file");
if (!["auto", "ru", "en"].includes(args.lang)) throw new Error("--lang must be auto, ru or en");
for (const [flag, path] of [["--examples-file", args.examplesFile], ...args.references.map((path) => ["--reference", path])])
  if (path && insideRepo(ROOT, path)) throw new Error(`${flag} must point outside the repository (got ${path})`);

async function files(path) {
  const info = await stat(path);
  if (info.isDirectory()) return (await readdir(path)).filter((name) => name.endsWith(".json") || name.endsWith(".jsonl")).map((name) => join(path, name));
  return [path];
}
const langOf = (declared, narration) => (args.lang !== "auto" ? args.lang : declared === "ru" || declared === "en" ? declared : passageLanguage(narration) === "Russian" ? "ru" : "en");

/** One row per turn: {variant, lang, narration, flags|undefined, names}. */
async function turnsOf(file) {
  const text = await readFile(file, "utf8");
  if (file.endsWith(".jsonl")) {
    const rows = text.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
    const run = rows.find((row) => row.type === "run") ?? {};
    const label = run.writer ? `${run.writer}${run.bookkeeper ? `+${run.bookkeeper}` : ""}` : run.model ?? "run";
    return rows.filter((row) => row.type === "turn" && row.narration).map((row) => ({
      variant: args.by === "file" ? file : label, lang: langOf(run.lang, row.narration), narration: row.narration, flags: row.quotable?.flags,
      names: [...(row.party ?? []).map((p) => (typeof p === "string" ? p : p?.name)), ...(row.partyNames ?? [])].filter((name) => typeof name === "string") }));
  }
  const sample = JSON.parse(text);
  const variant = args.by === "file" ? file : args.by === "voice" ? `${sample.variant?.voice ?? "live"} · ${sample.variant?.id ?? "?"}` : sample.variant?.id ?? "?";
  return (sample.turns ?? []).filter((turn) => turn.narration).map((turn) => ({ variant, lang: langOf(sample.language, turn.narration), narration: turn.narration, flags: turn.quotable?.flags, names: sample.names ?? [] }));
}

const all = [];
for (const path of args.paths) for (const file of await files(path)) all.push(...await turnsOf(file));
if (!all.length && !args.references.length) throw new Error("no turn with a narration found");
// Names for the per-character phrases: the attributions themselves name the people; collect capitalised words
// that follow an attribution verb as candidates («сказал Фрол», «говорит Марта», «says Osric»), and in English the
// name before one («Osric says»), plus any names the samples carry.
const NOT_NAMES = new Set(["She", "He", "They", "It", "I", "You", "We", "The", "A", "An", "And", "But", "Then", "Now", "Someone", "Nobody", "Everyone"]);
const names = new Set(all.flatMap((turn) => turn.names).filter((name) => typeof name === "string"));
for (const turn of all) {
  for (const m of turn.narration.matchAll(/(?:сказал[аи]?|говорит|цедит|бросает|отвечает|буркнул[аи]?|кивает|усмехается|says|said|asks|asked|replies|replied|mutters|whispers)\s+([А-ЯЁA-Z]\p{L}+)/gu)) if (!NOT_NAMES.has(m[1])) names.add(m[1]);
  if (turn.lang === "en") for (const m of turn.narration.matchAll(/(?<![\p{L}])(\p{Lu}\p{L}+)\s+(?:says|said|asks|asked|replies|replied|mutters|muttered|whispers|whispered)(?![\p{L}])/gu)) if (!NOT_NAMES.has(m[1])) names.add(m[1]);
}
const examplesText = args.examplesFile ? parseVoicePassages(await readFile(resolve(args.examplesFile), "utf8")).filter((row) => !isNegativeKind(row.kind)).map((row) => row.text).join("\n\n") : null;
const groups = new Map();
for (const turn of all) { const key = `${turn.lang}\u0000${turn.variant}`; (groups.get(key) ?? groups.set(key, []).get(key)).push(turn); }
const rows = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, turns]) => {
  const [lang, variant] = key.split("\u0000");
  return { variant, lang, metrics: voiceMetrics(turns, [...names], { lang, reference: examplesText }) };
});
// The owner's bank and grates as baseline rows (each passage counted as one «turn»; no flags; phrases not printed).
// --reference may be given more than once (the converted bank and the grates file).
for (const reference of args.references) {
  const passages = parseVoicePassages(await readFile(resolve(reference), "utf8"));
  for (const [label, chosen] of [["reference · the bank", passages.filter((row) => !isNegativeKind(row.kind))], ["reference · the owner's grates", passages.filter((row) => isNegativeKind(row.kind))]]) {
    if (!chosen.length) continue;
    const lang = args.lang !== "auto" ? args.lang : passageLanguage(chosen.map((row) => row.text).join("\n")) === "Russian" ? "ru" : "en";
    rows.push({ variant: `${label} (${chosen.length} passages)`, lang, hidePhrases: true, metrics: voiceMetrics(chosen.map((row) => ({ narration: row.text })), [...names], { lang }) });
  }
}
if (args.json) console.log(JSON.stringify(rows.map((row) => (row.hidePhrases ? { ...row, metrics: { ...row.metrics, repeatedPhrases: [] } } : row)), null, 2));
else for (const lang of ["ru", "en"]) {
  const chosen = rows.filter((row) => row.lang === lang).map((row) => (row.hidePhrases && lang === "ru" ? { ...row, metrics: { ...row.metrics, repeatedPhrases: [] } } : row));
  if (!chosen.length) continue;
  if (rows.some((row) => row.lang !== lang)) console.log(`\n${lang === "ru" ? "Russian" : "English"} set:\n`);
  console.log(voiceMetricsTable(chosen, { lang }));
}
