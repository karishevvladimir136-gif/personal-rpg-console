// MERGE_ROUND_4 Part 2 item 3, measured live (Part 5): one warm writer turn's cache write / read, before and after the
// scene tier moved to the cache. Before: CHAOS_RUN_1 (the same campaign, the same split and page, before the change) —
// its app ledger joined line by line with its capture (the role of each request); a warm turn is a writer's first
// request of a turn that read the cached prefix. After: Part 5's live turns — each turn's first request (the writer's
// first pass) from the part's ledger lines in the record. Provider tokens, as billed. Free: reads files only.
//   node scripts/merge-round-4/cache-before-after.mjs docs/runs/merge-round-4/part-5/part-5.json > docs/runs/merge-round-4/part-5/cache.json
import { readFileSync } from "node:fs";

const rows = (file) => readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
const app = rows("docs/runs/chaos-run-1/ledgers/app.jsonl");
const capture = rows("docs/runs/chaos-run-1/ledgers/capture.jsonl");
if (app.length !== capture.length) throw new Error(`the chaos run's ledger (${app.length}) and capture (${capture.length}) do not line up`);
const median = (values) => { const s = [...values].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

const before = [];
for (let i = 0; i < app.length; i++) {
  if (capture[i].role !== "writer" || capture[i - 1]?.role === "writer") continue; // a turn's first writer request
  const u = app[i].usage ?? {};
  if (!(u.cache_read_input_tokens > 0)) continue; // cold: nothing read yet
  before.push({ at: capture[i].at, effort: capture[i].effort, write: u.cache_creation_input_tokens ?? 0, read: u.cache_read_input_tokens ?? 0, input: u.input_tokens ?? 0, usd: app[i].usd });
}
const record = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], "utf8")) : null;
const after = (record?.turns ?? []).map((turn) => ({ turn: turn.turn, first: turn.usage.calls[0] ?? null }))
  .filter((row) => row.first && row.first.cacheRead > 0)
  .map((row) => ({ turn: row.turn, effort: row.first.effort, write: row.first.cacheWrite, read: row.first.cacheRead, input: row.first.input, usd: row.first.usd }));
const sum = (list) => ({ n: list.length, writeMedian: median(list.map((r) => r.write)), readMedian: median(list.map((r) => r.read)), usdMedian: median(list.map((r) => r.usd)) });
console.log(JSON.stringify({ measure: "a warm writer turn's first request: cache write / read (provider tokens)", before: { from: "CHAOS_RUN_1 (docs/runs/chaos-run-1/ledgers)", ...sum(before), turns: before },
  after: { from: process.argv[2] ?? null, ...sum(after), turns: after } }, null, 1));
