// VOICE_EN_1 part 3: the owner's bank file (his private project file, e.g. «голос/отрывки_en.md») converted into the
// app's passage format — the conversion REPLAY_2's planner did by hand, as a documented step. The project file holds
// entries `## N. kind` (optionally `· register: spoken | neutral | high` on the same line), then a source line, then the
// passage. The output drops the numbers and the source lines, keeps `## kind[ · register: r]`, and separates passages
// with `---`. The owner's grates (amendment 1: passages he marked as bad) never go into the bank the DM reads: they go
// to a separate negatives file for the metrics and the blind page, or are left out. Pure: no file access here (the CLI,
// scripts/eval/voice-bank-convert.mjs, reads and writes outside the repository only).
import { isAbsolute, relative, resolve } from "node:path";
import { isNegativeKind, parseVoicePassages, VOICE_REGISTERS } from "../../../src/lib/gameplay/dm-loop/voice.ts";

const ENTRY = /^##\s*(?:\d+\s*[.):]\s*)?(.+?)\s*$/u;
const SEPARATOR = /^\s*---+\s*$/u;

/** One entry's head: the kind and the register (when tagged and known). */
function headOf(text) {
  const tagged = /^(.*?)\s*[·|;]\s*register\s*:\s*(\p{L}+)\s*$/iu.exec(text);
  const register = tagged ? tagged[2].toLowerCase() : null;
  return { kind: (tagged ? tagged[1] : text).trim().toLowerCase().replace(/’/g, "'"), register: register && VOICE_REGISTERS.includes(register) ? register : null,
    unknownRegister: register && !VOICE_REGISTERS.includes(register) ? register : null };
}

/**
 * Converts the project file's text. `sourceLine: true` (the project file's shape) drops the first non-empty line of
 * each entry; `false` keeps it (a file that has no source lines). Returns the bank and the negatives in the passage
 * format and the counts — never a passage in the counts.
 */
export function convertBank(text, options = {}) {
  const dropSource = options.sourceLine !== false;
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const entries = [];
  let current = null;
  for (const line of lines) {
    const head = /^##\s/u.test(line) ? ENTRY.exec(line) : null;
    if (head) { current = { ...headOf(head[1]), body: [], source: null }; entries.push(current); continue; }
    if (!current || SEPARATOR.test(line)) continue; // the preamble before the first entry, the file's own separators
    if (dropSource && current.source === null && !current.body.length) { if (line.trim()) current.source = line; continue; }
    current.body.push(line);
  }
  const passages = entries.map((entry) => ({ ...entry, text: entry.body.join("\n").trim() })).filter((entry) => entry.text);
  const format = (rows) => rows.map((row) => `## ${row.kind}${row.register ? ` · register: ${row.register}` : ""}\n${row.text}`).join("\n---\n");
  const bank = passages.filter((row) => !isNegativeKind(row.kind));
  const negatives = passages.filter((row) => isNegativeKind(row.kind));
  const count = (rows, key) => Object.fromEntries([...rows.reduce((map, row) => map.set(row[key] ?? "(none)", (map.get(row[key] ?? "(none)") ?? 0) + 1), new Map())].sort());
  const bankText = format(bank);
  return {
    bank: bankText, negatives: format(negatives),
    counts: { entries: entries.length, empty: entries.length - passages.length, passages: bank.length, negatives: negatives.length,
      kinds: count(bank, "kind"), registers: count(bank, "register"), unknownRegisters: [...new Set(passages.map((row) => row.unknownRegister).filter(Boolean))],
      characters: bankText.length, sourceLinesDropped: dropSource ? passages.filter((row) => row.source !== null).length : 0,
      // The app's own parser reads the output back: the same number of passages, every kind kept.
      reparsed: parseVoicePassages(bankText).length },
  };
}

/** True when a path lies inside the repository (the bank is private and the repo is public). */
export function insideRepo(root, path) {
  const rel = relative(root, resolve(path));
  return !rel.startsWith("..") && !isAbsolute(rel);
}
