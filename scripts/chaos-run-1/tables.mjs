// CHAOS_RUN_1 Parts 1 and 3: the report's tables, built from the run's own files (no model, no network, no key).
//   <dir>/table.md         — the turn table: turn · the player's line · check asked · rolled · fight (rating, rounds) ·
//                            level · the «This turn» card the DM saw · the player's note · the tally's flags · context
//                            tokens per call · cost
//   <dir>/tally.md         — the tally (Part 3): the ten items and the language lines per turn and in total, with the
//                            quotes; side by side with PLAYTEST_MODEL_1's numbers (its tally.json, read from git)
//   <dir>/costs.md         — the cost per turn and per session end, and the run's totals from both ledgers
//   node scripts/chaos-run-1/tables.mjs --dir docs/runs/chaos-run-1 --ledger <run.jsonl> --app-ledger <app.jsonl> [--fight <fight ledger>] [--app-log <the app's event log>]
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dir = opt("--dir", "docs/runs/chaos-run-1");
const jsonl = (file) => (file && existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const runLedger = jsonl(opt("--ledger", null)), appLedger = jsonl(opt("--app-ledger", null)), fightLedger = jsonl(opt("--fight", null));
const turns = readdirSync(path.join(dir, "turns")).filter((name) => /^\d+\.json$/u.test(name)).sort()
  .map((name) => JSON.parse(readFileSync(path.join(dir, "turns", name), "utf8")));
const sessionEnds = existsSync(path.join(dir, "sessions")) ? readdirSync(path.join(dir, "sessions")).filter((n) => n.endsWith(".json")).sort()
  .map((name) => JSON.parse(readFileSync(path.join(dir, "sessions", name), "utf8"))) : [];
const tally = existsSync(path.join(dir, "tally.json")) ? JSON.parse(readFileSync(path.join(dir, "tally.json"), "utf8")) : { turns: [], notes: [] };
const tallyOf = new Map(tally.turns.map((row) => [row.n, row]));
const cell = (text, max = 9999) => { const flat = String(text ?? "").replace(/\s+/gu, " ").replace(/\|/gu, "\\|").trim(); return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat; };
const firstSentence = (text) => (String(text ?? "").match(/^.*?[.!?](?=\s|$)/u)?.[0] ?? String(text ?? "")).trim();
const usd = (n) => (n == null ? "—" : `$${Number(n).toFixed(3)}`);
const k = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

// the notes about turn n sit in the side file's block «After turn n» (written when the player read turn n's screen)
const side = existsSync(path.join(dir, "side-file.md")) ? readFileSync(path.join(dir, "side-file.md"), "utf8") : "";
const sideNotes = new Map(side.split(/\n## After turn /u).slice(1).map((block) => {
  const after = Number(block.split("\n")[0]);
  const field = (name) => (block.match(new RegExp(`^- ${name}: (.*)$`, "mu")) ?? [])[1]?.trim() ?? "";
  return [after, { noticed: field("Noticed"), mismatch: field("Did not match"), wanted: field("Wanted") }];
}));
const quiet = (text) => !text || text === "—" || /^(nothing|none|no mismatch|n\/a)\b/iu.test(text);
function noteOf(n) {
  const note = sideNotes.get(n);
  if (!note) return "—";
  const parts = [];
  if (!quiet(note.mismatch)) parts.push(`≠ ${firstSentence(note.mismatch)}`);
  if (!quiet(note.wanted)) parts.push(`→ ${firstSentence(note.wanted)}`);
  if (!parts.length && !quiet(note.noticed)) parts.push(firstSentence(note.noticed));
  return parts.join(" ") || "—";
}
const ITEM_LABEL = { decidedFor: "decided for", movedUntold: "moved untold", cardMissing: "card line missing", appearedActed: "appeared and acted", toldBeforeResult: "told before the roll",
  companionVoice: "two voices", chip: "chip", journalThread: "journal", namedUnresolved: "named, no record", soundNotListed: "sound not listed" };
function flags(row) {
  if (!row) return "(not tallied)";
  if (row.error) return row.error;
  const items = Object.entries(row.items).filter(([key, value]) => key !== "detail" && value).map(([key, value]) => `${ITEM_LABEL[key]} ${value}`);
  const l = row.language;
  const lang = [`form ${l.form ?? "—"}`];
  if (l.intensifiers?.length) lang.push(`intensifiers ${l.intensifiers.length}`);
  if (l.speechWhole) lang.push(`speech fragments ${l.speechWhole}`);
  if (l.dialect) lang.push(`dialect ${l.dialect}`);
  return [...items, ...lang].join(" · ");
}
const kindWord = (kind) => (kind === "line" ? "" : kind === "roll" ? "**Roll** " : kind === "council" ? "**Council** " : kind === "chip" ? "**Chip** " : kind === "reaction" ? "**Reaction** " : kind === "level up" ? "**Level up** " : `*${kind}* `);

/** The fights this turn touched: active after it, or ended on it. */
function fightCell(t, previous) {
  const before = new Map((previous?.fights ?? []).map((f) => [f.encounter, f]));
  const touched = (t.fights ?? []).filter((f) => f.status === "active" || (before.get(f.encounter)?.status === "active" && f.status !== "active") || !before.has(f.encounter));
  return touched.map((f) => {
    const rating = f.rating?.difficulty ? `${f.rating.difficulty}${f.rating.aimed && f.rating.aimed !== f.rating.difficulty ? ` (aimed ${f.rating.aimed})` : ""}` : "unrated";
    const extra = [f.moraleRolls ? `morale ${f.moraleRolls}${f.fled?.length ? `, fled ${f.fled.length}` : ""}${f.surrendered?.length ? `, surrendered ${f.surrendered.length}` : ""}` : "",
      f.killingBlowAsked?.length ? `asked ${f.killingBlowAsked.length}` : "", f.deaths?.length ? `deaths: ${f.deaths.join(", ")}` : "", f.wipe ? "WIPE" : ""].filter(Boolean).join("; ");
    return `${rating}, r${f.rounds ?? "?"}${f.status !== "active" ? ` ${f.status}${f.outcome ? ` (${f.outcome})` : ""}` : ""}${extra ? ` — ${extra}` : ""}`;
  }).join("; ") || "—";
}
const cardCell = (t) => { const card = t.seen?.card; if (!card) return "—"; const lines = card.split("\n").slice(1).filter((l) => l.trim()); return `${lines.length}: ${cell(lines.join(" / "), 140)}`; };
// The DM's own requests per turn from the app's event log (`dm_loop_request`: the operation, the request's number, its
// input tokens with the cache counted in; `dm_loop_writer_finished` says how many of them were the writer's). The
// capture's pages and the ledger's calls are not paired by order: a background call that starts before a turn's window
// and ends inside it shifts them (turn 1).
const appEvents = (() => {
  const file = opt("--app-log", null);
  if (!file || !existsSync(file)) return null;
  const rows = readFileSync(file, "utf8").split("\n").filter((line) => line.startsWith("{")).map((line) => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
  const byOp = new Map();
  for (const row of rows) {
    if (!row.operationId) continue;
    const op = byOp.get(row.operationId) ?? { requests: [], writer: null };
    if (row.event === "dm_loop_request") op.requests.push(row);
    if (row.event === "dm_loop_writer_finished") op.writer = row.requests;
    byOp.set(row.operationId, op);
  }
  return byOp;
})();
const contextCell = (t) => {
  const op = appEvents?.get(t.operationId);
  if (op?.requests.length) return op.requests.map((r, i) => `${op.writer !== null && i >= op.writer ? "b" : "w"} ${k(r.inputTokens)}${r.stop && r.stop !== "tool_use" && r.stop !== "end" ? ` (${r.stop})` : ""}`).join(" · ");
  return (t.seen?.calls ?? []).filter((c) => !c.refused).map((c) => k(c.context)).join(" · ") || "—";
};

// ---- the turn table ----
const table = ["| Turn | The player's line | Check asked · rolled | Fight (rating, rounds) | Level | «This turn» card (lines) | The player's note on the turn | The tally's flags | Context tokens per call | Cost (DM · player) |", "|---|---|---|---|---|---|---|---|---|---|"];
turns.forEach((t, i) => {
  const dm = t.dm ?? {};
  const asked = dm.askedCheck ? `asked: ${cell(dm.askedCheck.reason, 50)}` : "";
  const rolled = (dm.checks ?? []).map((c) => `${cell(c.actorName, 14)} ${cell(c.reason ?? c.kind, 30)} ${c.total}${c.dc != null ? ` vs ${c.dc}` : ""} ${c.success ? "✓" : "✗"}`).join("; ");
  const level = t.level ? (t.records?.after?.dungeon ?? []).find((l) => l.includes("the party is here"))?.replace(" — the party is here", "") ?? "yes" : "";
  table.push(`| ${t.n}${t.status !== "committed" ? ` (${t.status})` : ""} | ${kindWord(t.kind)}${cell(t.sent, 110)} | ${[asked, rolled && `rolled: ${rolled}`].filter(Boolean).join(" · ") || "—"} | ${cell(fightCell(t, turns[i - 1]), 160)} | ${cell(level, 30)} | ${cardCell(t)} | ${cell(noteOf(t.n), 200)} | ${flags(tallyOf.get(t.n))} | ${contextCell(t)} | ${usd(t.cost?.appUsdInWindow)} · ${usd(t.cost?.playerUsd)} |`);
  const end = sessionEnds.find((s) => s.afterTurn === t.n);
  // the session-end card's recap was still «pending» when the script read it; the session's own record holds it
  const recap = end?.recap?.text ?? (end?.sessions ?? []).find((s) => s.id === end.sessionId)?.recap ?? null;
  if (end) table.push(`| — | **The session ends** (the app's own route) | | | | | digest: ${end.digest?.state ?? "?"}; the card's recap ${end.recap?.status ?? "?"} when read; the session's recap: ${recap ? `«${cell(recap, 120)}»` : "none"} | | ${(end.seen?.calls ?? []).map((c) => k(c.context)).join(" · ") || "—"} | ${usd(end.seen?.usd)} |`);
});
writeFileSync(path.join(dir, "table.md"), `# The turn table

One row per DM turn, and one per session end.

- **The player's note** is the first sentence of its «Did not match» (≠) and «Wanted» (→) lines about that turn. Where both were empty, it is the first sentence of «Noticed». The side file holds them whole.
- **Fight** gives the rating the server gave the fight, the rounds so far, and the counters from FIGHT_FEEL_1 (\`countsOf\`).
- **«This turn» card** gives the number of lines the writer's page carried under «This turn:», as the capture saw them.
- **Context tokens** are per DM request, from the app's event log (w writer, b bookkeeper): input plus cache read plus cache write. Background calls are in the costs.
- **Cost** is the app's ledger in the turn's window, then the player.

${table.join("\n")}
`);

// ---- the tally beside PLAYTEST_MODEL_1 ----
function totalsOf(rows) {
  const sum = (fn) => rows.reduce((total, row) => total + (fn(row) ?? 0), 0);
  const mean = (fn) => { const values = rows.map(fn).filter((v) => typeof v === "number"); return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null; };
  return {
    turns: rows.length, form: mean((r) => r.language.form), words: mean((r) => r.language.words), meanWords: mean((r) => r.language.shape.meanWords),
    fragments: sum((r) => r.language.shape.fragments), speech: sum((r) => r.language.speechWhole), dialect: sum((r) => r.language.dialect), intensifiers: sum((r) => r.language.intensifiers?.length ?? 0),
    items: Object.fromEntries(Object.keys(ITEM_LABEL).map((key) => [key, sum((r) => r.items[key])])),
    itemTurns: Object.fromEntries(Object.keys(ITEM_LABEL).map((key) => [key, rows.filter((r) => r.items[key]).length])),
    asked: rows.filter((r) => r.items.detail.askedCheck).length, closed: rows.filter((r) => r.items.detail.closed).length, usd: sum((r) => r.usd),
  };
}
const rows = tally.turns.filter((row) => !row.error);
let playtest = null;
try {
  const raw = execFileSync("git", ["show", "origin/claude/play-5:docs/runs/playtest-model-1/tally.json"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: Object.fromEntries(Object.entries(process.env).filter(([n]) => !/^APP_|_KEY$/u.test(n))) });
  playtest = JSON.parse(raw);
} catch { playtest = null; }
if (rows.length) {
  const ours = totalsOf(rows), theirs = playtest ? totalsOf(playtest.turns.filter((row) => !row.error)) : null;
  const per = (t, key) => (t ? `${(t[key] / t.turns).toFixed(2)} (${t[key]} in ${t.turns})` : "—");
  const fix = (x, d = 2) => (x == null ? "—" : x.toFixed(d));
  const item = (t, key) => (t ? `${t.items[key]} in ${t.itemTurns[key]} of ${t.turns} turns` : "—");
  const side = ["| | Form (mean) | Words / turn | Mean sentence | Fragments / turn | Speech fragments / turn | Dialect / turn | Decided for | Moved untold |", "|---|---|---|---|---|---|---|---|---|",
    `| **CHAOS_RUN_1** (this run) | ${fix(ours.form)} | ${fix(ours.words, 0)} | ${fix(ours.meanWords, 1)} | ${per(ours, "fragments")} | ${per(ours, "speech")} | ${per(ours, "dialect")} | ${item(ours, "decidedFor")} | ${item(ours, "movedUntold")} |`,
    `| PLAYTEST_MODEL_1 (origin/claude/play-5) | ${fix(theirs?.form)} | ${fix(theirs?.words, 0)} | ${fix(theirs?.meanWords, 1)} | ${per(theirs, "fragments")} | ${per(theirs, "speech")} | ${per(theirs, "dialect")} | ${item(theirs, "decidedFor")} | ${item(theirs, "movedUntold")} |`];
  const items = ["| Item | This run | PLAYTEST_MODEL_1 |", "|---|---|---|", ...Object.entries(ITEM_LABEL).map(([key, label]) => `| ${label} | ${item(ours, key)} | ${item(theirs, key)} |`)];
  const perTurn = ["| Turn | Form | Words | Mean sentence · fragments | Speech · dialect | Intensifiers | Ten items |", "|---|---|---|---|---|---|---|"];
  const quotes = [];
  for (const row of tally.turns) {
    if (row.error) { perTurn.push(`| ${row.n} | ${row.error} | | | | | |`); continue; }
    const l = row.language;
    perTurn.push(`| ${row.n} | ${l.form ?? "—"} | ${l.words} | ${l.shape.meanWords} · ${l.shape.fragments ?? "—"} | ${l.speechWhole ?? "—"} · ${l.dialect ?? "—"} | ${l.intensifiers?.length ? l.intensifiers.join(", ") : 0} | ${Object.entries(row.items).filter(([key, value]) => key !== "detail" && value).map(([key, value]) => `${ITEM_LABEL[key]} ${value}`).join(" · ") || "—"} |`);
    const lines = [];
    for (const [key, label] of Object.entries({ decidedFor: "decided for", movedUntold: "moved untold", cardMissing: "card line missing", appearedActed: "appeared and acted", toldBeforeResult: "told before the roll", journalFaults: "journal" }))
      for (const q of row.quotes?.[key] ?? []) lines.push(`- *${label}:* «${cell(q.quote, 240)}»${q.why || q.who ? ` — ${cell(q.why || q.who, 200)}` : ""}`);
    if (lines.length) quotes.push(`### Turn ${row.n}\n${lines.join("\n")}`);
  }
  const notes = tally.notes ?? [];
  const byColumn = notes.reduce((acc, n) => { acc[n.column] = (acc[n.column] ?? 0) + 1; return acc; }, {});
  writeFileSync(path.join(dir, "tally.md"), `# The tally (Part 3)

The tally model is the small model PLAYTEST_MODEL_1 used. It read every DM turn through the run's door (OpenRouter, pinned to Anthropic), with PLAYTEST_MODEL_1's own script (\`scripts/playtest-model-1/tally.mjs\`):

- the language lines (pass 3's rubric with the intensifier column);
- the ten items. The tally model quotes the evidence, and the script counts from the quotes and the records.

Tally cost: $${ours.usd.toFixed(4)}.

## Side by side with PLAYTEST_MODEL_1

${side.join("\n")}

PLAYTEST_MODEL_1 was a careful player on a story campaign, over ${theirs?.turns ?? "?"} turns. This run is a maniac over ${ours.turns} turns. The numbers are per turn where the column says so.

## The ten items

${items.join("\n")}

- This run had ${ours.asked} turns that asked for a check.
- ${ours.closed} turns ended on a closed question.

## The player's notes, sorted into the tally's columns

${Object.entries(byColumn).sort((a, b) => b[1] - a[1]).map(([column, count]) => `- ${column}: ${count}`).join("\n") || "(not sorted)"}

## Per turn

${perTurn.join("\n")}

## The quotes behind the counts

${quotes.join("\n\n")}
`);
}

// ---- the costs ----
const costRows = ["| Turn | DM turn (its own figure) | App's ledger in the turn's window | Player |", "|---|---|---|---|"];
for (const t of turns) {
  costRows.push(`| ${t.n} | ${usd(t.cost?.dmTurnUsd)} | ${usd(t.cost?.appUsdInWindow)} | ${usd(t.cost?.playerUsd)} |`);
  const end = sessionEnds.find((s) => s.afterTurn === t.n);
  if (end) costRows.push(`| session end after ${t.n} | — | ${usd(end.seen?.usd)} | — |`);
}
const sumOf = (list) => list.reduce((s, r) => s + (r.usd ?? 0), 0);
const appTotal = sumOf(appLedger);
// PLAYTEST_MODEL_1's tally script names its own part «part2»: its lines are this run's Part 3 (the tally)
const partOf = (r) => (/^tally|^readings/u.test(r.label ?? "") ? "part3 (tally)" : /closing/u.test(r.label ?? "") ? "part3 (closing feedback)" : /^notes .*last/u.test(r.label ?? "") ? "part3 (last notes)" : `${r.part} (the player)`);
const byPart = runLedger.reduce((acc, r) => { const key = partOf(r); acc[key] = (acc[key] ?? 0) + (r.usd ?? 0); return acc; }, {});
const refused = [...appLedger, ...runLedger, ...fightLedger].filter((r) => r.refused || r.status === 402 || r.stop);
const firstTurnAt = turns[0]?.sentAt ?? null;
const beforeTurn1 = firstTurnAt ? sumOf(appLedger.filter((r) => r.at < firstTurnAt)) : 0;
const inTurns = turns.reduce((s, t) => s + (t.cost?.appUsdInWindow ?? 0), 0), inEnds = sessionEnds.reduce((s, e) => s + (e.seen?.usd ?? 0), 0);
writeFileSync(path.join(dir, "costs.md"), `# Cost

The figures come from the ledgers:

- the app's door preload, for every call the app made;
- the run's door, for the player and the tally;
- the fight door, for Part 2.

Each prices at OpenRouter's \`usage.cost\` where OpenRouter gives it.

- **The app (Parts 0 and 1):** $${appTotal.toFixed(4)} in ${appLedger.length} calls.
  - The campaign's build before turn 1 (hero draft, opening, world sheet): $${beforeTurn1.toFixed(4)}.
  - The turns' windows: $${inTurns.toFixed(4)}.
  - The two session ends: $${inEnds.toFixed(4)}.
  - Background work outside those windows: $${(appTotal - beforeTurn1 - inTurns - inEnds).toFixed(4)}.
- **The run's door:** ${Object.entries(byPart).map(([key, value]) => `${key} $${value.toFixed(4)}`).join(" · ") || "—"}.
- **The fight (Part 2):** $${sumOf(fightLedger).toFixed(4)} in ${fightLedger.length} lines.
- **Total: $${(appTotal + sumOf(runLedger) + sumOf(fightLedger)).toFixed(4)}** of the $16 ceiling.
- Refused or stopped calls: ${refused.length}.

${costRows.join("\n")}
`);
console.log(JSON.stringify({ turns: turns.length, sessionEnds: sessionEnds.length, tallied: rows.length, app: Number(appTotal.toFixed(4)), run: byPart, fight: Number(sumOf(fightLedger).toFixed(4)) }));
