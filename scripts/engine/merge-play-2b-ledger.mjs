// MERGE_PLAY_2B Part 3: the stage's ledger — every paid call of the fixture turns, as the door preload
// (merge-play-2-door.mjs) wrote them, one line each, attributed to its fixture turn by the call order; totals by turn,
// model and run. No key, no network.
//   node scripts/engine/merge-play-2b-ledger.mjs <ledger.jsonl> <out.json> <turns.json>
// turns.json: [{ "turn": 1, "fixture": "a11-magic-missile", "run": "first", "calls": [1, 1], "rollCheck": "off" }, …]
import { readFileSync, writeFileSync } from "node:fs";

const [source, out, turnsFile] = process.argv.slice(2);
const rows = readFileSync(source, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
const turns = JSON.parse(readFileSync(turnsFile, "utf8"));
const turnOf = (n) => turns.find((row) => n >= row.calls[0] && n <= row.calls[1]) ?? null;
const usd = (list) => Number(list.reduce((sum, row) => sum + (row.usd ?? 0), 0).toFixed(6));
const lines = rows.map((row, index) => {
  const turn = turnOf(index + 1);
  const u = row.usage ?? {};
  return { n: index + 1, at: row.at, turn: turn?.turn ?? null, fixture: turn?.fixture ?? null, door: row.door, model: row.model, pinned: row.pinned ?? null,
    status: row.status, stream: row.stream, effort: row.effort ?? null, input: u.input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0,
    cacheWrite: u.cache_creation_input_tokens ?? 0, output: u.output_tokens ?? 0, usd: row.usd, priced: row.priced ?? null, refused: !!row.refused };
});
const group = (key) => Object.fromEntries([...new Set(lines.map(key))].map((value) => [value, { calls: lines.filter((row) => key(row) === value).length, usd: usd(lines.filter((row) => key(row) === value)) }]));
const ledger = {
  stage: "MERGE_PLAY_2B", part: 3, ceilingUsd: 6, guardUsd: 5.5,
  door: "OpenRouter /messages pinned to Anthropic (provider.order [anthropic], allow_fallbacks false), from one process (scripts/eval/merge-play-2b-fixtures.mjs) holding OPENROUTER_API_KEY by name; priced by OpenRouter's own cost in the reply",
  dmModel: "the campaign's own: Anthropic Opus 5.5, effort high, the single loop (no split)",
  totalUsd: usd(lines), calls: lines.length, refused: lines.filter((row) => row.refused).length, stops: rows.filter((row) => row.stop).length,
  dmTurns: turns.length,
  byModel: group((row) => row.model),
  byTurn: turns.map((turn) => ({ ...turn, usd: usd(lines.filter((row) => row.turn === turn.turn)), callsMade: lines.filter((row) => row.turn === turn.turn).length })),
  tokens: { input: lines.reduce((s, r) => s + r.input, 0), cacheRead: lines.reduce((s, r) => s + r.cacheRead, 0), cacheWrite: lines.reduce((s, r) => s + r.cacheWrite, 0), output: lines.reduce((s, r) => s + r.output, 0) },
  lines,
};
writeFileSync(out, JSON.stringify(ledger, null, 1) + "\n");
console.log(JSON.stringify({ totalUsd: ledger.totalUsd, calls: ledger.calls, dmTurns: ledger.dmTurns, refused: ledger.refused, stops: ledger.stops, byModel: ledger.byModel }, null, 1));
