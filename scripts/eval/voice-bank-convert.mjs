// VOICE_EN_1 part 3: convert the owner's bank (the project file: `## N. kind` + a source line + the passage) into the
// app's passage format (`## kind[ · register: r]`, `---` between), for «Voice samples» and the replay's --examples-file.
// Reads a file OUTSIDE the repository and writes OUTSIDE it (the repo is public; the bank never enters git, a log, a
// fixture or a sample). Prints counts only, never a word of a passage.
//
//   node --experimental-transform-types scripts/eval/voice-bank-convert.mjs --in <exports>/voice/otryvki_en.md \
//        --out <exports>/voice/bank-en.md [--grates-out <exports>/voice/grates-en.md] [--no-source-line] [--check]
//
// --grates-out: where the owner's grates go (the metrics' and the blind page's negatives); without it they are left
// out and counted. --no-source-line: the input has no source lines (keep each entry's first line). --check: parse
// and print the counts, write nothing.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { convertBank, insideRepo } from "./lib/voice-bank.mjs";
import { ROOT } from "./real-replay/lib/ledger.mjs";

const args = { in: null, out: null, gratesOut: null, sourceLine: true, check: false };
for (let i = 2; i < process.argv.length; i++) {
  const flag = process.argv[i], value = () => process.argv[++i];
  if (flag === "--in") args.in = value();
  else if (flag === "--out") args.out = value();
  else if (flag === "--grates-out") args.gratesOut = value();
  else if (flag === "--no-source-line") args.sourceLine = false;
  else if (flag === "--check") args.check = true;
  else throw new Error(`unknown argument ${flag}`);
}
if (!args.in) throw new Error("--in <the bank file outside the repo> is required");
if (!args.check && !args.out) throw new Error("--out <path outside the repo> is required (or --check)");
for (const [flag, path] of [["--in", args.in], ["--out", args.out], ["--grates-out", args.gratesOut]])
  if (path && insideRepo(ROOT, path)) throw new Error(`${flag} must point outside the repository (got ${path})`);

const result = convertBank(await readFile(resolve(args.in), "utf8"), { sourceLine: args.sourceLine });
const c = result.counts;
console.log(`entries ${c.entries} (empty ${c.empty}); bank passages ${c.passages} (re-parsed ${c.reparsed}); negatives (owner's grates) ${c.negatives}; source lines dropped ${c.sourceLinesDropped}; ${c.characters} characters`);
console.log(`kinds: ${Object.entries(c.kinds).map(([kind, n]) => `${kind} ${n}`).join(", ") || "–"}`);
console.log(`registers: ${Object.entries(c.registers).map(([register, n]) => `${register} ${n}`).join(", ") || "–"}${c.unknownRegisters.length ? `; unknown register tags ignored: ${c.unknownRegisters.join(", ")}` : ""}`);
if (c.reparsed !== c.passages) throw new Error(`the app's parser reads ${c.reparsed} passages back, not ${c.passages}: check the file for a line «---» inside a passage`);
if (args.check) process.exit(0);
await writeFile(resolve(args.out), `${result.bank}\n`, "utf8");
console.log(`bank written: ${resolve(args.out)}`);
if (args.gratesOut && c.negatives) { await writeFile(resolve(args.gratesOut), `${result.negatives}\n`, "utf8"); console.log(`negatives written: ${resolve(args.gratesOut)}`); }
else if (c.negatives) console.log(`${c.negatives} owner's grate(s) left out (give --grates-out <path outside the repo> to keep them for the metrics)`);
