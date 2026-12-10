// DM_PROMPT_DIET_1 Part A items 2–4 ($0, from the records): calls a turn by kind, thinking's share of a turn's price, and
// the cache — from PLAYTEST_MODEL_1's per-turn records (requests, cost, cache-read share, the checker's cost, the turn's
// window) and from the per-call ledgers this repository keeps of the same app and door (MERGE_ROUND_3's live mine turns,
// its fights and its language turns: every call's thinking, output, cache writes 5m/1h and reads). The playtest's own
// per-call ledger was a file outside the repository, in another session's container; its 232 calls are split here by
// what the turn records name.
//   node scripts/diet/audit-calls.mjs --out docs/runs/dm-prompt-diet-1/part-a
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/dm-prompt-diet-1/part-a";
mkdirSync(out, { recursive: true });
const OPUS = { input: 4, output: 20, write5m: 5, write1h: 8, read: 0.2 };
const r6 = (x) => Number(x.toFixed(6));

// ---- the playtest's turns ----
const dir = "docs/runs/playtest-model-1/turns";
const turns = readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));
const APP_CALLS = 232, APP_USD = 26.5919, CREATION_USD = 0.6726;
let prevDone = null;
const perTurn = turns.map((t) => {
  const s = t.dm?.stats ?? {};
  const gapMin = prevDone ? (Date.parse(t.sentAt) - Date.parse(prevDone)) / 60000 : null;
  prevDone = t.doneAt;
  const council = t.mode === "companion";
  // writer + bookkeeper: on the split a game turn is at least one writer request and one bookkeeper request; a council
  // line is one request (the council's own page); the rest are tool rounds, outcome halves and retries
  const writerBookkeeper = council ? 1 : Math.min(2, s.requests ?? 0);
  return { n: t.n, mode: t.mode, kind: t.kind.split(" ")[0], requests: s.requests ?? 0, base: writerBookkeeper, extra: Math.max(0, (s.requests ?? 0) - writerBookkeeper),
    rejected: s.rejectedCalls ?? 0, checker: s.checkerUsd != null ? 1 : 0, checkerUsd: s.checkerUsd ?? 0, usd: s.costUsd ?? 0, cacheReadShare: s.cacheReadShare ?? null,
    askedCheck: !!t.dm?.askedCheck, roll: t.kind.startsWith("roll"), effort: s.effort ?? null, gapMin: gapMin === null ? null : Number(gapMin.toFixed(1)), latencyMs: s.latencyMs ?? null };
});
const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] ?? 0), 0);
const dmRequests = sum(perTurn, "requests"), checkerCalls = sum(perTurn, "checker");
const kinds = {
  "writer + bookkeeper (one each a game turn; the council's one)": sum(perTurn, "base"),
  "further requests (tool rounds, the outcome half, a retry after a refusal)": sum(perTurn, "extra"),
  "the ledger checker (Haiku, one a game turn)": checkerCalls,
  "background (campaign creation, world sheet, town seed, digest work outside a turn's window)": APP_CALLS - dmRequests - checkerCalls,
};
const extraTurns = perTurn.filter((r) => r.extra > 0);
const cold = perTurn.filter((r) => r.cacheReadShare === 0);

// ---- per call, from the ledgers in the repo ----
const ledgers = ["docs/runs/merge-round-3/live/ledger.jsonl", "docs/runs/merge-round-3/fight/ledger.jsonl", "docs/runs/merge-round-3/language/ledger.jsonl"];
const callRows = ledgers.flatMap((file) => readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => ({ file, ...JSON.parse(l) })))
  .filter((r) => r.usage && /opus/.test(r.model ?? ""));
const priced = callRows.map((r) => {
  const u = r.usage, thinking = u.output_tokens_details?.thinking_tokens ?? 0;
  const w1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0, w5m = (u.cache_creation_input_tokens ?? 0) - w1h;
  const parts = { thinking: thinking * OPUS.output / 1e6, text: ((u.output_tokens ?? 0) - thinking) * OPUS.output / 1e6, write1h: w1h * OPUS.write1h / 1e6,
    write5m: w5m * OPUS.write5m / 1e6, read: (u.cache_read_input_tokens ?? 0) * OPUS.read / 1e6, uncached: (u.input_tokens ?? 0) * OPUS.input / 1e6 };
  return { set: r.file.split("/").at(-2), at: r.at, effort: r.effort, usd: r.usd, input: u.input_tokens ?? 0, read: u.cache_read_input_tokens ?? 0, w5m, w1h, output: u.output_tokens ?? 0, thinking,
    page: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), parts };
});
const share = (rows) => {
  const total = rows.reduce((a, r) => a + Object.values(r.parts).reduce((x, y) => x + y, 0), 0);
  const of = (k) => rows.reduce((a, r) => a + r.parts[k], 0);
  return { calls: rows.length, usd: r6(total), thinking: r6(of("thinking")), text: r6(of("text")), write1h: r6(of("write1h")), write5m: r6(of("write5m")), read: r6(of("read")), uncached: r6(of("uncached")),
    thinkingShare: Number((of("thinking") / total).toFixed(3)), outputShare: Number(((of("thinking") + of("text")) / total).toFixed(3)), writeShare: Number(((of("write1h") + of("write5m")) / total).toFixed(3)),
    readShare: Number((of("read") / total).toFixed(3)), meanPage: Math.round(rows.reduce((a, r) => a + r.page, 0) / rows.length),
    meanThinking: Math.round(rows.reduce((a, r) => a + r.thinking, 0) / rows.length), meanOutput: Math.round(rows.reduce((a, r) => a + r.output, 0) / rows.length) };
};
const bySet = Object.fromEntries(["live", "fight", "language"].map((s) => [s, share(priced.filter((r) => r.set === s))]));

// ---- the hour-long cache: what turn 40 (88.8 min after turn 39) paid and what the 1h marks change ----
// The app already marks layer 1, the world and the history 1h (context.ts); the living dossier is 5m. Turn 40 came 88.8
// minutes after turn 39's end: past the hour, so every layer was cold either way. Turn 29 (3.5 min) and turn 11 (the
// council, 0.2 min) read nothing from the cache though the gap was short: the prefix itself changed (the council's page
// and its five tools differ from a game turn's; Anthropic's cache prefix begins with the tools).
const result = { calls: { total: APP_CALLS, dmRequests, checkerCalls, kinds, turnsWithExtra: extraTurns.length, extraByTurn: extraTurns.map((r) => ({ n: r.n, requests: r.requests, rejected: r.rejected, askedCheck: r.askedCheck })),
  perTurn: Number((APP_CALLS / turns.length).toFixed(2)), dmPerTurn: Number((dmRequests / turns.length).toFixed(2)), appUsd: APP_USD, creationUsd: CREATION_USD },
  thinking: { bySet, all: share(priced), owner: "the owner's rule «one notch below max» stands; this is the number beside it" },
  cache: { coldTurns: cold.map((r) => ({ n: r.n, gapMin: r.gapMin, usd: r.usd, mode: r.mode })), meanReadShare: Number((perTurn.filter((r) => r.cacheReadShare !== null).reduce((a, r) => a + r.cacheReadShare, 0) / perTurn.length).toFixed(3)),
    gapsOver5Min: perTurn.filter((r) => r.gapMin !== null && r.gapMin > 5).map((r) => ({ n: r.n, gapMin: r.gapMin })), turn40: perTurn.find((r) => r.n === 40) },
  perTurn };
writeFileSync(path.join(out, "calls.json"), JSON.stringify(result, null, 1) + "\n");
console.log(JSON.stringify({ calls: result.calls.kinds, dmPerTurn: result.calls.dmPerTurn, thinking: result.thinking.all, cold: result.cache.coldTurns, gaps: result.cache.gapsOver5Min, readShare: result.cache.meanReadShare }, null, 1));
