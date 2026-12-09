// MERGE_ROUND_3 Part 4 item 3: the context before and after the «this turn» card, on two sources — the playtest's turn 39
// (the rebuilt PLAYTEST_MODEL_1 campaign's stored source, dumped from the isolated sandbox by scripts/merge-round-3/
// rebuild-409.mjs's run) and the mine's first fight turn (FIGHT_FEEL_1's goblin band in the mine's gallery, on disposable
// PGlite with the scripted DM: the turn after the combat starts, the first whose context carries the fight).
// «Before» is the context builder of the commit before Part 4 (a git worktree, `--before <root>`); «after» is this tree's.
// The same source goes to both. No model is called; $0.
//   node scripts/merge-round-3/card-measure.mjs --before <worktree root> --turn39 <turn json: {input, source}> [--out <json>]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const arg = (name) => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? process.argv[at + 1] : null; };
const beforeRoot = arg("before"), turn39 = arg("turn39"), out = arg("out");
if (!beforeRoot || !turn39) { console.error("usage: --before <worktree root> --turn39 <turn json> [--out <json>]"); process.exit(2); }

const after = await import("../../src/lib/gameplay/dm-loop/context.ts");
const before = await import(pathToFileURL(resolve(beforeRoot, "src/lib/gameplay/dm-loop/context.ts")).href);
const { estimateTokens } = await import("../../src/lib/gameplay/dm-loop/tokens.ts");
const { turnCard } = await import("../../src/lib/gameplay/dm-loop/turn-card.ts");

function measure(build, source, input) {
  const context = build(source, input);
  const system = context.system.reduce((sum, block) => sum + estimateTokens(block.text), 0);
  return { total: system + estimateTokens(context.user), system, tail: estimateTokens(context.parts.tail), now: estimateTokens(context.parts.now),
    card: context.parts.card ? estimateTokens(context.parts.card) : 0, cardText: context.parts.card ?? null };
}
function compare(label, source, input) {
  const b = measure(before.buildDmLoopContext, source, input), a = measure(after.buildDmLoopContext, source, input);
  const card = turnCard(source, input.operationId);
  const row = { label, before: { total: b.total, tail: b.tail, now: b.now }, after: { total: a.total, tail: a.tail, now: a.now, card: a.card },
    delta: a.total - b.total, card: { text: a.cardText, shown: card.shown.map((h) => ({ key: h.key, tier: h.rank })), waiting: card.waiting.map((h) => ({ key: h.key, tier: h.rank, waited: h.waited })) } };
  console.log(`${label}: before ${b.total} tokens (tail ${b.tail}, now ${b.now}) → after ${a.total} (tail ${a.tail}, now ${a.now}, card ${a.card}); Δ ${row.delta}`);
  if (a.cardText) console.log(a.cardText.split("\n").map((line) => `    ${line}`).join("\n"));
  return row;
}

const rows = [];
// 1. the playtest's turn 39 (the rebuilt campaign's stored source)
const t39 = JSON.parse(readFileSync(turn39, "utf8"));
rows.push(compare("the playtest's turn 39 (rebuilt)", t39.source, t39.input));

// 2. the mine's first fight turn (the goblin band, the turn after the combat starts)
const { fightParty, FIGHTS } = await import("../../tests/fight-feel-1-fixture.mjs");
const c = await fightParty();
let first = null;
c.onTurn = async ({ turn, operationId }) => { if (turn === 2) { const row = await c.row(operationId); first = { source: row.source, input: { ...row.source && {}, operationId, ...(await c.f.one("select input from rpg_private.turns where id=$1", [operationId])).input } }; } };
try { await FIGHTS.find((fight) => fight.name === "goblin band").run(c); } finally { await c.f.db.close(); }
rows.push(compare("the mine's first fight turn (goblin band, round 1 → 2)", first.source, first.input));

if (out) { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, `${JSON.stringify({ at: new Date().toISOString(), rows }, null, 2)}\n`); console.log(`written: ${out}`); }
