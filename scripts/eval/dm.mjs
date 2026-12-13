// `pnpm eval:dm` — DM_PROMPT_DIET_1 item 8: one command for the DM's regression check, at the app's own defaults (the
// page and the layer the app plays with, on the writer + bookkeeper split as the owner plays). $1 cap.
//   1. The OpenRouter credit, read free first (GET /credits).
//   2. MERGE_ROUND_1's four turns (scripts/eval/fix-play-1-language.mjs, variant «app»: the app's default page and
//      layer on the split; the writer real, the bookkeeper a scripted stand-in that closes the turn — the voice is the
//      writer's).
//   3. The plateau's first three turns (scripts/diet/plateau-live.mjs --turns 3 --writer-only: the plateau stand, the
//      scripted player, the real writer; the bookkeeper a scripted stand-in, as in step 2 — with the real bookkeeper the
//      three turns alone cost ≈ $2). A turn the cap cannot fit is not played, and the file says so.
//   4. The Haiku table (scripts/diet/score.mjs): form, sentence shape, fragments, dialect, intensifiers, words, second
//      person, told before the roll, asked at the right moment, and the last column against the plateau's truth file.
//   5. docs/runs/eval-dm/<date>.md: the table, the mass per call, the calls and the cost per turn, the cache write/read —
//      and the change against the previous file in that folder. The run's records stay beside it (<date>/).
// Money: every paid call goes through FIGHT_FEEL_1's door (OpenRouter pinned to Anthropic, `allow_fallbacks: false`,
// one ledger, the hard ceiling of $1 over the whole run) with ANTHROPIC_PROVIDER=openrouter. The key is read by name —
// OPENROUTER_API_KEY, else APP_OPENROUTER_API_KEY — and handed to the paying children only; every child runs with every
// other APP_* and *_KEY removed. Nothing is printed of it. Synthetic fixtures only; never the owner's database.
//   pnpm eval:dm [--cap 1] [--skip-mr1] [--skip-plateau] [--dry]
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dry = args.includes("--dry");
const cap = Number(flag("--cap", "1"));
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const outRoot = path.join(root, "docs/runs/eval-dm");
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const runDir = path.join(outRoot, stamp);
const ledger = path.join(runDir, "ledger.jsonl");
mkdirSync(runDir, { recursive: true });

const KEY_NAMES = ["OPENROUTER_API_KEY", "APP_OPENROUTER_API_KEY"];
const keyName = KEY_NAMES.find((name) => process.env[name]);
if (!dry && !keyName) { console.log(`not configured: ${KEY_NAMES.join(" or ")} is not set (the paid calls go through OpenRouter)`); process.exit(2); }

/** A child's environment: every APP_*, *_KEY and *SECRET* removed; the paying child gets the one key by name. */
function childEnv(paying) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^APP_|_KEY$|SECRET/u.test(name)));
  if (paying && !dry) Object.assign(env, { OPENROUTER_API_KEY: process.env[keyName], ANTHROPIC_PROVIDER: "openrouter",
    FIGHT_FEEL_1_LEDGER: ledger, FIGHT_FEEL_1_CEILING_USD: String(cap), FIGHT_FEEL_1_CACHE_5M: "1", FIGHT_FEEL_1_BYTES_PER_TOKEN: "2.4" });
  return env;
}
function run(label, script, scriptArgs, { paying = true, door = paying, part = label } = {}) {
  const node = [...(door && !dry ? ["--import", "./scripts/fight/fight-feel-1-door.mjs"] : []), "--experimental-transform-types", "--no-warnings", script, ...scriptArgs];
  console.log(`— ${label}`);
  const result = spawnSync(process.execPath, node, { cwd: root, env: { ...childEnv(paying), FIGHT_FEEL_1_PART: `eval-dm ${part}` }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const tail = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split("\n").slice(-6).join("\n");
  console.log(tail);
  return { status: result.status, tail };
}
const ledgerRows = () => (existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const spent = () => ledgerRows().reduce((sum, row) => sum + (row.usd ?? 0), 0);

// 1. the credit (free)
const credit = dry ? null : run("the credit (free)", "scripts/merge-round-3/credit.mjs", [], { paying: true, door: false, part: "credit" });

// 2. MERGE_ROUND_1's four turns
const mr1Dir = path.join(runDir, "mr1");
if (!args.includes("--skip-mr1")) run("MERGE_ROUND_1's four turns (the app's defaults; the writer real)", "scripts/eval/fix-play-1-language.mjs",
  ["--out", mr1Dir, "--variants", "app", "--writer-only", ...(dry ? ["--dry"] : [])]);
// 3. the plateau's first three turns
const plateauDir = path.join(runDir, "plateau");
if (!args.includes("--skip-plateau")) run("the plateau's first three turns (the writer real)", "scripts/diet/plateau-live.mjs",
  // the first turn is projected at its cold call ($0.27) plus the door's worst case for the next call ($0.30 for a cached
  // ≈60k-token input, priced as a write): a turn that cannot finish under the cap is not started (the first run's
  // turn 1 was cut by the door after its first call, 2026-12-11)
  ["--out", plateauDir, "--turns", "3", "--writer-only", "--cap", String(cap - 0.03), "--first", "0.6", "--floor", "0.5", ...(dry ? ["--dry"] : [])]);
// 4. the Haiku table (the plateau's last column against its truth file)
if (existsSync(mr1Dir)) run("Haiku: MERGE_ROUND_1's turns", "scripts/diet/score.mjs", ["--dir", mr1Dir, "--kind", "mr1", ...(dry ? ["--dry"] : [])]);
if (existsSync(plateauDir)) run("Haiku: the plateau's turns", "scripts/diet/score.mjs", ["--dir", plateauDir, "--kind", "plateau", "--variant", "app", "--truth", path.join(plateauDir, "plateau-truth.json"), ...(dry ? ["--dry"] : [])]);

// 5. the file
const readJson = (file) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return null; } };
const scores = [...(readJson(path.join(mr1Dir, "scores.json")) ?? []).map((row) => ({ ...row, set: "MERGE_ROUND_1" })), ...(readJson(path.join(plateauDir, "scores.json")) ?? []).map((row) => ({ ...row, set: "plateau" }))];
const plateauTurns = existsSync(plateauDir) ? readdirSync(plateauDir).filter((name) => /^turn-\d+/.test(name)).sort().map((name) => readJson(path.join(plateauDir, name))) : [];
const mean = (values) => { const list = values.filter((v) => typeof v === "number"); return list.length ? Number((list.reduce((s, v) => s + v, 0) / list.length).toFixed(2)) : null; };
const rows = ledgerRows();
const opus = rows.filter((row) => /opus/.test(row.model ?? ""));
const writerCalls = plateauTurns.flatMap((t) => t.calls.filter((c) => c.phase === "writer"));
const data = {
  at: new Date().toISOString(), dry, cap, spentUsd: Number(spent().toFixed(6)),
  form: mean(scores.map((s) => s.form)), fragments: scores.reduce((s, r) => s + (r.fragments ?? 0), 0), dialect: scores.reduce((s, r) => s + (r.dialect ?? 0), 0),
  intensifiers: scores.reduce((s, r) => s + (r.intensifiers ?? 0), 0), notSecondPerson: scores.reduce((s, r) => s + (r.notSecondPerson?.length ?? 0), 0),
  // FIX_FROM_FLAGS_1 Part 5: the out-of-game brackets (the target is 0)
  outOfGameBrackets: scores.reduce((s, r) => s + (r.outOfGameBrackets?.length ?? 0), 0),
  toldBeforeRoll: scores.reduce((s, r) => s + (r.toldBeforeRoll?.length ?? 0), 0), askedWrong: scores.filter((r) => r.askedRight?.verdict === "no").length,
  lastColumn: scores.reduce((s, r) => s + (r.lastColumn?.length ?? 0), 0), words: mean(scores.map((s) => s.words)),
  writerMass: mean(writerCalls.map((c) => c.provider?.total ?? null)), writerMassEstimate: mean(writerCalls.map((c) => c.estimate.total)),
  callsPerTurn: plateauTurns.length ? Number((plateauTurns.reduce((s, t) => s + t.calls.length, 0) / plateauTurns.length).toFixed(2)) : null,
  costPerTurn: plateauTurns.length ? Number((plateauTurns.reduce((s, t) => s + (t.usage?.usd ?? 0), 0) / plateauTurns.length).toFixed(4)) : null,
  cacheWrite: opus.reduce((s, r) => s + (r.usage?.cache_creation_input_tokens ?? 0), 0), cacheRead: opus.reduce((s, r) => s + (r.usage?.cache_read_input_tokens ?? 0), 0),
  uncached: opus.reduce((s, r) => s + (r.usage?.input_tokens ?? 0), 0),
};
const previousFile = readdirSync(outRoot).filter((name) => /^\d{4}-.*\.md$/.test(name) && name !== `${stamp}.md`).sort().at(-1) ?? null;
const plateauStop = readJson(path.join(plateauDir, "summary.json"))?.stoppedBy ?? null;
const previous = previousFile ?(() => { const m = /<!-- eval-dm-data (.*) -->/u.exec(readFileSync(path.join(outRoot, previousFile), "utf8")); try { return m ? JSON.parse(m[1]) : null; } catch { return null; } })() : null;
const delta = (key) => (previous && typeof previous[key] === "number" && typeof data[key] === "number" ? `${data[key] - previous[key] >= 0 ? "+" : ""}${Number((data[key] - previous[key]).toFixed(2))}` : "—");
const fmt = (v) => (v === null || v === undefined ? "—" : typeof v === "number" ? v.toLocaleString("en-US") : String(v));
const lines = [
  `# pnpm eval:dm — ${data.at.slice(0, 16).replace("T", " ")} UTC`, "",
  `Branch commit ${spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim()}; the app's defaults; the Opus 5.5 writer real (high), the bookkeeper a scripted stand-in; OpenRouter pinned to Anthropic. ` +
  `Spent $${data.spentUsd} of $${cap}${dry ? " (dry: stand-ins, $0)" : ""}.${credit?.tail ? ` Credit before: ${(/"remaining":([\d.]+)/.exec(credit.tail) ?? [])[1] ?? "?"} USD.` : ""}`, "",
  `Played: MERGE_ROUND_1 ${scores.filter((s) => s.set === "MERGE_ROUND_1").length} of 4, the plateau ${plateauTurns.filter((t) => t.status === "committed").length} of 3` +
  `${plateauTurns.some((t) => t.status !== "committed") ? ` (not committed: ${plateauTurns.filter((t) => t.status !== "committed").map((t) => `turn ${t.n} ${t.status}${t.failure ? ` «${t.failure}»` : ""}`).join(", ")})` : ""}.` +
  `${plateauStop ? ` Stopped: ${plateauStop}.` : ""}`, "",
  `Previous file: ${previousFile ?? "none (this is the first)"}.`, "",
  "| measure | now | change |", "|---|---|---|",
  ...[["form (mean, 0–10)", "form"], ["fragments (all turns)", "fragments"], ["dialect", "dialect"], ["intensifiers", "intensifiers"], ["words a turn (mean)", "words"],
    ["not second person", "notSecondPerson"], ["out-of-game bracket (target 0)", "outOfGameBrackets"], ["told before the roll", "toldBeforeRoll"], ["asked at the wrong moment", "askedWrong"], ["last column (what the DM did not know)", "lastColumn"],
    ["writer mass a call (provider tokens)", "writerMass"], ["writer mass a call (app estimate)", "writerMassEstimate"], ["calls a turn (plateau)", "callsPerTurn"], ["cost a turn (plateau, USD)", "costPerTurn"],
    ["cache write (tokens)", "cacheWrite"], ["cache read (tokens)", "cacheRead"], ["uncached input (tokens)", "uncached"]].map(([label, key]) => `| ${label} | ${fmt(data[key])} | ${delta(key)} |`),
  "", "## Turns", "", "| set | turn | form | fragments | dialect | intensifiers | words | out-of-game bracket | told before roll | asked | last column |", "|---|---|---|---|---|---|---|---|---|---|---|",
  ...scores.map((s) => `| ${s.set} | ${s.turn} | ${fmt(s.form)} | ${fmt(s.fragments)} | ${fmt(s.dialect)} | ${fmt(s.intensifiers)} | ${fmt(s.words)} | ${s.outOfGameBrackets?.length ?? "—"} | ${s.toldBeforeRoll?.length ?? "—"} | ${s.askedRight?.verdict ?? "—"} | ${s.lastColumn?.length ?? "—"}${s.lastColumn?.length ? `: ${s.lastColumn.map((x) => x.fact).join("; ").slice(0, 160)}` : ""} |`),
  "", `Records: \`docs/runs/eval-dm/${stamp}/\` (the turns, the scores with every quote, the ledger).`, "",
  `<!-- eval-dm-data ${JSON.stringify(data)} -->`, "",
];
writeFileSync(path.join(outRoot, `${stamp}.md`), lines.join("\n"));
console.log(`wrote docs/runs/eval-dm/${stamp}.md — form ${fmt(data.form)}, last column ${fmt(data.lastColumn)}, $${data.spentUsd}`);
