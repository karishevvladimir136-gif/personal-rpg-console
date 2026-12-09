// CHECK_TURN_1 Part 4: the row «(e) adopted + check-turn» beside MERGE_ROUND_2's «(e) adopted» — the eight lines and
// the form score per turn (Haiku, pass 3's rubric, the owner's exemplar as anchor), the stage's own reading of lines
// 4-6, the intensifier column (a fixed list, no model: scripts/eval/fix-play-1-score.mjs INTENSIFIERS), what each turn
// ended on, and the mass before the story (derived at $0 as MERGE_ROUND_2 derived (e adopted): each part of the ea t1
// request at the tokens per character MERGE_ROUND_1 measured). $0 — it only reads files. Writes
// docs/runs/check-turn-1/table.md and prints it.
//   node scripts/eval/check-turn-1-table.mjs
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { intensifiersOf } from "./fix-play-1-score.mjs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const MR2 = "docs/runs/merge-round-2";
const HERE = "docs/runs/check-turn-1";
const TURNS = ["t1", "t2", "t5", "tc"];

// The derived mass (tokens before the story): MERGE_ROUND_2's mass.json for (e adopted); for this stage's two runs the
// same derivation on their ea-t1 request dumps (the request bodies of a paid run, not kept in the repo): layer-1 37,614
// and 37,672 characters, campaign 587, tools 63,979 (JSON) — at 0.32194 (layer-1) and 0.40978 (tools + campaign).
const MASS = {
  mr2: { mass: 37488, layer: 11884, note: "MERGE_ROUND_2 mass.json (derived)" },
  run1: { mass: 38567, layer: 12109, note: "derived: layer-1 37,614 ch, tools 63,979 ch, campaign 587 ch" },
  run2: { mass: 38586, layer: 12128, note: "derived: layer-1 37,672 ch, tools 63,979 ch, campaign 587 ch" },
};

const RUNS = [
  { id: "mr2", name: "(e) adopted", what: "MERGE_ROUND_2 on play-4: the DM rolls inside the turn", dir: `${MR2}/language`, scores: `${MR2}/language/scores.json`, own: `${MR2}/own-reading.json`, ownKey: (v, t) => `${v}-${t}` },
  { id: "run1", name: "(e) adopted + check-turn, run 1", what: "ask_check; the layer's check line", dir: `${HERE}/language/run1`, scores: `${HERE}/language/run1/scores.json`, own: `${HERE}/own-reading.json`, ownKey: (v, t) => `run1/${v}-${t}` },
  { id: "run2", name: "(e) adopted + check-turn, run 2", what: "ask_check; the check line with «short halves»", dir: `${HERE}/language`, scores: `${HERE}/language/scores.json`, own: `${HERE}/own-reading.json`, ownKey: (v, t) => `run2/${v}-${t}` },
];

const mean = (values) => (values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null);
const fixed = (value, digits = 1) => (value === null || value === undefined ? "—" : Number(value).toFixed(digits));
const pct = (value) => (value === null || value === undefined ? "—" : `${Math.round(value * 100)} %`);
const recordOf = (dir, variant, turn) => { try { return read(path.join(dir, `${variant}-${turn}.json`)); } catch { return null; } };

const perTurn = [];
for (const run of RUNS) {
  const scores = read(run.scores);
  const own = read(run.own).rows;
  for (const variant of ["ea", "eo"]) for (const turn of TURNS) {
    const record = recordOf(run.dir, variant, turn);
    const score = scores.find((row) => row.variant === variant && row.turn === turn);
    if (!record?.narration || !score?.lines) continue;
    // An outcome turn («eo») opens on the player's roll (the Roll button's answer, receipt 0), then tells what came of it.
    const opened = variant === "eo" && record.checks?.[0] ? `the player's roll ${record.checks[0].total} vs ${record.checks[0].dc} (${record.checks[0].success ? "success" : "failure"}) → ` : "";
    const endedOn = opened + (record.askedCheck ? `the check: ${record.askedCheck.reason} (${record.askedCheck.dc !== null ? `DC ${record.askedCheck.dc}` : record.askedCheck.difficulty})`
      : variant !== "eo" && record.checks?.length ? `rolled inside the turn (${record.checks.length})` : record.choice ? `a choice (${record.choice.options.length})` : "an open question");
    perTurn.push({ run, variant, turn, record, lines: score.lines, mine: own[run.ownKey(variant, turn)] ?? null, endedOn,
      intensifiers: score.lines.intensifiers ?? intensifiersOf(record.narration) });
  }
}

const label = (row) => `${row.run.id === "mr2" ? "ea" : row.run.id === "run1" ? "ea·1" : "ea·2"} ${row.variant === "eo" ? `${row.turn} → outcome` : row.turn}`;
const rows = perTurn.map((row) => {
  const { lines, mine } = row;
  const speech = mine?.speech === null ? "— (no speech)" : `${lines.speechWhole} · ${mine?.speech?.length ?? "?"}`;
  const intens = row.intensifiers.length ? `${row.intensifiers.length} (${row.intensifiers.join(", ")})` : "0";
  return `| ${label(row)} | ${fixed(lines.shape.meanWords)} · ${pct(lines.shape.simpleShare)} · ${lines.shape.fragments} | +${lines.visual.for} / −${lines.visual.against} | ${lines.specific.resolved}/${lines.specific.named} | ${speech} | ${lines.idiom} · ${mine?.idiom ?? "?"} | ${lines.dialect} · ${mine?.dialect ?? "?"} | ${lines.words} | ${intens} | ${row.endedOn} | ${lines.told} | **${lines.form}** | \`${row.record.commit}\` |`;
});

const summary = RUNS.map((run) => {
  const measured = perTurn.filter((row) => row.run === run && row.variant === "ea");
  const outcomes = perTurn.filter((row) => row.run === run && row.variant === "eo");
  const same = measured.filter((row) => row.turn === "t1" || row.turn === "t2");
  const sum = (rows, pick) => rows.reduce((total, row) => total + pick(row), 0);
  return { run, turns: measured.length, form: mean(measured.map((row) => row.lines.form)), formSame: mean(same.map((row) => row.lines.form)),
    meanWords: mean(measured.map((row) => row.lines.shape.meanWords)), simple: mean(measured.map((row) => row.lines.shape.simpleShare)),
    speechOwn: sum(measured, (row) => row.mine?.speech?.length ?? 0), speechHaiku: sum(measured, (row) => row.lines.speechWhole),
    visualFor: sum(measured, (row) => row.lines.visual.for), visualAgainst: sum(measured, (row) => row.lines.visual.against),
    words: mean(measured.map((row) => row.lines.words)), intensifiers: sum([...measured, ...outcomes], (row) => row.intensifiers.length),
    asked: measured.filter((row) => row.record.askedCheck).map((row) => row.turn), outcomes: outcomes.map((row) => `${row.turn} ${row.lines.form}`) };
});

const md = [
  "| Turn | 1 · sentence shape: mean words · simple · fragments | 2 · visual + / figurative − | 3 · specific: resolved / named | 4 · fragments in speech: Haiku · own | 5 · idiom: Haiku · own | 6 · dialect: Haiku · own | 7 · words | Intensifiers | Ended on (an outcome turn: opened on) | 8 · told outcome | Form 0–10 | Code |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows,
  "",
  "| Variant | What | Turns | Mass before the story (tokens, derived) | of it layer-1 | Mean form | Mean form, t1 + t2 (the turns (e) adopted ran) | Mean sentence (words) | Simple | Speech fragments own (Haiku) | Visual + / − | Words / turn | Intensifiers | Ended on a check | Outcome turns (form) |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
  ...summary.map((row) => `| **${row.run.name}** | ${row.run.what} | ${row.turns} | ${MASS[row.run.id].mass.toLocaleString("en-US")} | ${MASS[row.run.id].layer.toLocaleString("en-US")} | **${fixed(row.form, 2)}** | **${fixed(row.formSame, 2)}** | ${fixed(row.meanWords)} | ${pct(row.simple)} | ${row.speechOwn} (${row.speechHaiku}) | +${row.visualFor} / −${row.visualAgainst} | ${Math.round(row.words)} | ${row.intensifiers} | ${row.asked.length ? row.asked.join(", ") : "— (no ask_check then)"} | ${row.outcomes.length ? row.outcomes.join(", ") : "—"} |`),
].join("\n");
writeFileSync(path.join(HERE, "table.md"), md + "\n");
console.log(md);
