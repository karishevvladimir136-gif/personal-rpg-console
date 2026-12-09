// PLAYTEST_MODEL_1 Part 3: the report's tables, built from the run's own files (no model, no network).
//   docs/runs/playtest-model-1/table.md  — the turn table: turn · what the player did · check asked / rolled · fight ·
//                                          level · the player's note on that turn · the tally's flags
//   docs/runs/playtest-model-1/tally.md  — per turn: the eight language lines and the ten items, with the quotes behind
//                                          each count; the totals beside MERGE_ROUND_2's rows
//   docs/runs/playtest-model-1/costs.md  — the cost per turn (the DM turn's own figure, the app's ledger in the turn's
//                                          window, the player, the tally) and the run's totals from both ledgers
//   node scripts/playtest-model-1/tables.mjs --dir docs/runs/playtest-model-1 --ledger <run.jsonl> --app-ledger <app.jsonl>
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dir = opt("--dir", "docs/runs/playtest-model-1");
const jsonl = (file) => (file && existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const runLedger = jsonl(opt("--ledger", null)), appLedger = jsonl(opt("--app-ledger", null));
const turns = readdirSync(path.join(dir, "turns")).filter((name) => /^\d+\.json$/u.test(name)).sort()
  .map((name) => JSON.parse(readFileSync(path.join(dir, "turns", name), "utf8")));
const tally = existsSync(path.join(dir, "tally.json")) ? JSON.parse(readFileSync(path.join(dir, "tally.json"), "utf8")) : { turns: [], notes: [] };
const tallyOf = new Map(tally.turns.map((row) => [row.n, row]));
const cell = (text, max = 9999) => { const flat = String(text ?? "").replace(/\s+/gu, " ").replace(/\|/gu, "\\|").trim(); return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat; };
const firstSentence = (text) => (String(text ?? "").match(/^.*?[.!?](?=\s|$)/u)?.[0] ?? String(text ?? "")).trim();
const usd = (n) => (n == null ? "—" : `$${Number(n).toFixed(3)}`);
// the notes about turn n were written when the player read turn n's screen: they sit on record n + 1 (aboutTurn n);
// the notes on the last turn are in the side file's last block (written by --close)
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
  if (l.idiom) lang.push(`idiom ${l.idiom}`);
  return [...items, ...lang].join(" · ");
}
const kindWord = (kind) => (kind === "line" ? "" : kind === "roll" ? "**Roll** " : kind === "council" ? "**Council** " : kind === "chip" ? "**Chip** " : kind.startsWith("scripted") ? "**Script → mine** " : kind.startsWith("script fallback") ? "**Script fallback** " : `${kind} `);

// the second session (the owner, 12-08 23:49): from the turn after the table's out-of-game word
const tableWord = existsSync(path.join(dir, "table-word.json")) ? JSON.parse(readFileSync(path.join(dir, "table-word.json"), "utf8")) : null;
const split = tableWord ? tableWord.after + 1 : null;

// ---- the turn table ----
const table = ["| Turn | What the player did | Check asked · rolled | Fight | Level | The player's note on the turn | The tally's flags |", "|---|---|---|---|---|---|---|"];
for (const t of turns) {
  if (split && t.n === split) table.push(`| — | **Out of game, the table's word** (the second session begins): ${cell(tableWord.word, 160)} | — | | | ${tableWord.pinned ? "the app's out-of-game question answered HTTP 409 and stayed pending (no model call; cancelled with the app's Cancel); the word went to the DM as an owner-pinned fact" : "the DM answered out of game; the story did not move"} | |`);
  const dm = t.dm ?? {};
  const asked = dm.askedCheck ? `asked: ${cell(dm.askedCheck.reason, 60)}` : "";
  const rolled = (dm.checks ?? []).map((c) => `${cell(c.reason ?? c.kind, 40)} ${c.total}${c.dc != null ? ` vs ${c.dc}` : ""} ${c.success ? "✓" : "✗"}`).join("; ");
  const level = t.level ? (t.records?.after?.dungeon ?? []).find((l) => l.includes("the party is here"))?.replace(" — the party is here", "") ?? (t.records?.after?.dungeon ?? [])[0] ?? "yes" : "";
  table.push(`| ${t.n} | ${kindWord(t.kind)}${cell(t.sent, 110)} | ${[asked, rolled && `rolled: ${rolled}`].filter(Boolean).join(" · ") || "—"} | ${t.fight ? "yes" : ""} | ${cell(level, 40)} | ${cell(noteOf(t.n), 220)} | ${flags(tallyOf.get(t.n))} |`);
}
writeFileSync(path.join(dir, "table.md"), `# The turn table\n\nOne row per DM turn. «The player's note» is the first sentence of its «Did not match» (≠) and «Wanted» (→) lines about that turn, or of «Noticed» when both were empty. The side file holds them whole. «The tally's flags» lists the ten items that counted on the turn, then the form score and any language faults. [\`tally.md\`](tally.md) has the quotes behind each one.\n\n${table.join("\n")}\n`);

// ---- the tally, per turn and in total ----
const rows = tally.turns.filter((row) => !row.error);
function totalsOf(rows) {
const sum = (fn) => rows.reduce((total, row) => total + (fn(row) ?? 0), 0);
const mean = (fn) => { const values = rows.map(fn).filter((v) => typeof v === "number"); return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null; };
return {
  turns: rows.length,
  form: mean((r) => r.language.form), meanWords: mean((r) => r.language.shape.meanWords), simple: mean((r) => r.language.shape.simpleShare),
  fragments: sum((r) => r.language.shape.fragments), speech: sum((r) => r.language.speechWhole), idiom: sum((r) => r.language.idiom), dialect: sum((r) => r.language.dialect),
  visualFor: sum((r) => r.language.visual?.for), visualAgainst: sum((r) => r.language.visual?.against), resolved: sum((r) => r.language.specific?.resolved), named: sum((r) => r.language.specific?.named),
  words: mean((r) => r.language.words), intensifiers: sum((r) => r.language.intensifiers?.length ?? 0),
  rolls: rows.filter((r) => r.language.told !== "no roll").length, told: rows.filter((r) => r.language.told === "told").length,
  items: Object.fromEntries(Object.keys(ITEM_LABEL).map((key) => [key, sum((r) => r.items[key])])),
  itemTurns: Object.fromEntries(Object.keys(ITEM_LABEL).map((key) => [key, rows.filter((r) => r.items[key]).length])),
  asked: rows.filter((r) => r.items.detail.askedCheck).length, closed: rows.filter((r) => r.items.detail.closed).length, withChips: rows.filter((r) => r.items.detail.chips.length).length,
  tallyUsd: sum((r) => r.usd),
};
}
const totals = totalsOf(rows);
const sessions = split ? [[`turns 1–${split - 1}`, totalsOf(rows.filter((r) => r.n < split))], [`turns ${split}–${Math.max(...rows.map((r) => r.n))}`, totalsOf(rows.filter((r) => r.n >= split))]] : [];
const pct = (x) => (x == null ? "—" : `${Math.round(x * 100)} %`);
const fix = (x, d = 1) => (x == null ? "—" : x.toFixed(d));
const perTurn = ["| Turn | Form | Mean words · simple · fragments | Visual + / − | Specific resolved / named | Speech · idiom · dialect | Words | Intensifiers | Told | Ten items (count) |", "|---|---|---|---|---|---|---|---|---|---|"];
for (const row of tally.turns) {
  if (row.error) { perTurn.push(`| ${row.n} | ${row.error} | | | | | | | | |`); continue; }
  const l = row.language;
  const items = Object.entries(row.items).filter(([key, value]) => key !== "detail" && value).map(([key, value]) => `${ITEM_LABEL[key]} ${value}`).join(" · ") || "—";
  perTurn.push(`| ${row.n} | ${l.form ?? "—"} | ${l.shape.meanWords} · ${pct(l.shape.simpleShare)} · ${l.shape.fragments ?? "—"} | +${l.visual?.for ?? "—"} / −${l.visual?.against ?? "—"} | ${l.specific?.resolved ?? "—"}/${l.specific?.named ?? "—"} | ${l.speechWhole ?? "—"} · ${l.idiom ?? "—"} · ${l.dialect ?? "—"} | ${l.words} | ${l.intensifiers?.length ? l.intensifiers.join(", ") : 0} | ${l.told} | ${items} |`);
}
const quotes = [];
const QUOTE_KEYS = { decidedFor: "decided for", movedUntold: "moved untold", cardMissing: "card line missing", appearedActed: "appeared and acted", toldBeforeResult: "told before the roll", journalFaults: "journal" };
for (const row of tally.turns) {
  if (row.error || !row.quotes) continue;
  const lines = [];
  for (const [key, label] of Object.entries(QUOTE_KEYS)) for (const q of row.quotes[key] ?? []) lines.push(`- *${label}:* «${cell(q.quote, 240)}»${q.why || q.who ? ` — ${cell(q.why || q.who, 200)}` : ""}`);
  const d = row.items.detail;
  if (row.items.companionVoice) lines.push(`- *two voices close the turn:* ${(row.quotes.closingQuestions ?? []).map((q) => `${q.voice}: «${cell(q.quote, 120)}»`).join("; ")}`);
  if (row.items.chip) lines.push(`- *chip:* ${d.closed ? `closed question «${cell(d.closed.quote, 160)}», no chips` : `chips ${d.chips.map((c) => `[${c}]`).join(" ")} with no closed question`}`);
  if (d.unresolved.length) lines.push(`- *named, no place record:* ${d.unresolved.map((p) => `«${p}»`).join(", ")}`);
  if (row.items.soundNotListed) lines.push(`- *sound heard, not listed as a sound:* ${(row.quotes.unseenSounds ?? []).map((q) => `«${cell(q.quote, 160)}»`).join("; ")} (sounds on the map: ${d.sightSounds})`);
  if (row.language.intensifiers?.length) lines.push(`- *intensifiers:* ${row.language.intensifiers.join(", ")}`);
  if (lines.length) quotes.push(`### Turn ${row.n}\n${lines.join("\n")}`);
}
// MERGE_ROUND_2's summary rows (docs/runs/merge-round-2/table.md): the two the round adopted and measured last. Its
// speech / idiom / dialect cells read «own (tally model)»; the tally model's counts are compared here, per turn.
const rate = (count, turns) => (turns ? `${(count / turns).toFixed(2)} (${count} in ${turns})` : "—");
const mr2 = [
  ["(e), MERGE_ROUND_2", "5.00", "10.1", "75 %", rate(1, 4), rate(0, 4), rate(1, 4), "+1.00 / −0.50", "86 % (37/43)", "122", "1 of 2", "—"],
  ["(e adopted), MERGE_ROUND_2 + PLAY_4_LANDING_1", "4.50", "12.6", "59 %", rate(0, 4), rate(0, 4), rate(3, 4), "+1.75 / −0.25", "79 % (37/47)", "108", "2 of 3", "—"],
];
const oursOf = (label, t) => { const n = t.turns; return [label, fix(t.form, 2), fix(t.meanWords), pct(t.simple), rate(t.speech, n), rate(t.idiom, n), rate(t.dialect, n),
  `+${(t.visualFor / n).toFixed(2)} / −${(t.visualAgainst / n).toFixed(2)}`, `${pct(t.resolved / Math.max(1, t.named))} (${t.resolved}/${t.named})`, fix(t.words, 0), `${t.told} of ${t.rolls}`, String(t.intensifiers)]; };
const ours = [oursOf(`**this run${split ? ", all turns" : ""}**`, totals), ...sessions.map(([label, t]) => oursOf(`this run, ${label}`, t))];
const compare = ["| Rows (MERGE_ROUND_2: 4 synthetic turns each) | Mean form | Mean sentence (words) | Simple | Speech fragments / turn | Idiom / turn | Dialect / turn | Visual / turn | Specific resolved | Words / turn | Told outcome | Intensifiers |", "|---|---|---|---|---|---|---|---|---|---|---|---|",
  ...[...mr2, ...ours].map((row) => `| ${row.join(" | ")} |`)];
const itemsTable = [`| Item | Count | Turns with it |${sessions.map(([label]) => ` ${label} |`).join("")}`, `|---|---|---|${sessions.map(() => "---|").join("")}`,
  ...Object.entries(ITEM_LABEL).map(([key, label]) => `| ${label} | ${totals.items[key]} | ${totals.itemTurns[key]} of ${totals.turns} |${sessions.map(([, t]) => ` ${t.items[key]} in ${t.itemTurns[key]} of ${t.turns} |`).join("")}`)];
writeFileSync(path.join(dir, "tally.md"), `# The tally

The tally model (the small model pass 3 used) read every DM turn twice, through the run's door (OpenRouter pinned to Anthropic):

- **Pass 3's rubric** with the intensifier column, imported from \`scripts/eval/fix-play-1-score.mjs\` as it stands. «Specific» resolves a thing against the campaign's records before and after the turn and the player's line. This run has no request dumps.
- **The ten items.** One pass quotes the evidence, and \`scripts/playtest-model-1/tally.mjs\` counts from the quotes and the records.

Tally cost: $${totals.tallyUsd.toFixed(4)}.

## Totals beside MERGE_ROUND_2's rows

${compare.join("\n")}

Speech, idiom and dialect are the tally model's counts in both (MERGE_ROUND_2's cells also hold its own reading's). «Specific» is not comparable: there a thing resolved against the DM's whole prompt, here against the campaign's public records only. «Told outcome» counts the turns with a roll whose outcome was told, out of all turns with a roll. With \`ask_check\`, the roll happens on the click and its outcome is the next turn.

## The ten items

${itemsTable.join("\n")}

- ${totals.asked} turns asked for a check.
- ${totals.closed} turns ended on a closed question.
- ${totals.withChips} turns offered chips.

## Per turn

${perTurn.join("\n")}

## The quotes behind the counts

${quotes.join("\n\n")}
`);

// ---- the costs ----
const costRows = ["| Turn | DM turn (its own figure) | App's ledger in the turn's window | Player | Tally |", "|---|---|---|---|---|"];
for (const t of turns) costRows.push(`| ${t.n} | ${usd(t.cost?.dmTurnUsd)} | ${usd(t.cost?.appUsdInWindow)} | ${usd(t.cost?.playerUsd)} | ${usd(tallyOf.get(t.n)?.usd)} |`);
const appTotal = appLedger.reduce((s, r) => s + (r.usd ?? 0), 0);
const byPart = runLedger.reduce((acc, r) => { const key = `${r.part}${/notes|closing/u.test(r.label ?? "") ? ` (${/closing/u.test(r.label) ? "closing feedback" : "notes"})` : ""}`; acc[key] = (acc[key] ?? 0) + (r.usd ?? 0); return acc; }, {});
const refused = [...appLedger, ...runLedger].filter((r) => r.refused || r.status === 402 || r.stop);
const providers = [...new Set([...appLedger, ...runLedger].map((r) => r.provider).filter(Boolean))];
const appTurnsUsd = turns.reduce((s, t) => s + (t.cost?.appUsdInWindow ?? 0), 0);
writeFileSync(path.join(dir, "costs.md"), `# Cost

From the two ledgers: the app's door preload (every DM call) and the run's door (the player and the tally). Both price at OpenRouter's \`usage.cost\` where it is given.

- **The app:** $${appTotal.toFixed(4)} in ${appLedger.length} calls.
  - Campaign creation and the world sheet before turn 1: $${(appTotal - appTurnsUsd).toFixed(4)}. This includes background work between turns that fell outside a turn's window.
  - The turns' windows: $${appTurnsUsd.toFixed(4)}.
- **The run:** ${Object.entries(byPart).map(([k, v]) => `${k} $${v.toFixed(4)}`).join(" · ")}.
- **Total: $${(appTotal + Object.values(byPart).reduce((a, b) => a + b, 0)).toFixed(4)}** of the $30 ceiling (the owner's, from 12-08 23:49; $22 from 12-08 21:57, $16 before that).
- Providers seen: ${providers.join(", ") || "—"}. Refused or stopped calls: ${refused.length}.

${costRows.join("\n")}
`);
console.log(JSON.stringify({ turns: turns.length, tallied: rows.length, totals: { ...totals, items: totals.items }, app: Number(appTotal.toFixed(4)), run: byPart }, null, 1));
