// Offline only. Supply an exported synthetic Play 9 record. Compare exactly the
// same pre-turn transcript at each step, including responses to checks. No
// real campaign, hidden state, model, tool menu or provider billing implied.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runtimeFixture } from "../../tests/phase2-runtime-fixtures.mjs";
import { buildDmLoopContext, estimateTokens } from "../../src/lib/gameplay/dm-loop/context.ts";

if (process.argv.length !== 3) throw Error("Pass the synthetic public record.json as the only argument.");
const game = JSON.parse(readFileSync(process.argv[2], "utf8"));
assert.ok(typeof game.opening === "string" && Array.isArray(game.history) && game.history.length);
const { source, input, sessionId } = runtimeFixture();
source.snapshot.settings.values.language = "ru";
source.dmOptions = { instructions: "ru", memory: "standard" };
const rows = source.snapshot.scenes;
const append = (role, body) => {
  assert.equal(typeof body, "string");
  rows.push({ id: "s" + rows.length, role, body, sequence: rows.length, session_id: sessionId, campaign_id: input.campaignId });
};
append("narration", game.opening);
const measure = ctx => {
  const text = ctx.system.filter(b => b.story).map(b => b.text).join("\n\n");
  return { bytes: Buffer.byteLength(text), tokens: estimateTokens(text) };
};
const results = [];
for (const move of game.history) {
  input.input = move.input;
  const full = buildDmLoopContext(source, input);
  const compact = buildDmLoopContext(source, input, { compactSingle: true });
  assert.equal(compact.compactSingle, "scene");
  assert.deepEqual(compact.user, full.user);
  const previous = measure(full), projected = measure(compact);
  results.push({ previous, projected, retrieved: compact.system.some(b => b.story && !b.cache) });
  append("player", move.input);
  append("narration", move.text);
}
function report(group) {
  const sum = (version, key) => group.reduce((n, r) => n + r[version][key], 0);
  const mean = version => Math.round(sum(version, "tokens") / group.length);
  const previousBytes = sum("previous", "bytes"), projectedBytes = sum("projected", "bytes");
  return { turns: group.length, previousBytes, projectedBytes, byteReductionPct: +(100 * (1 - projectedBytes / previousBytes)).toFixed(2),
    meanPreviousEstimatedTokens: mean("previous"), meanProjectedEstimatedTokens: mean("projected"),
    turnsWithOlderExcerpts: group.filter(r => r.retrieved).length };
}
console.log(JSON.stringify({ scope: "Only the public history blocks, once per turn. No real cache or cost measurement.",
  all: report(results), last50: report(results.slice(-50)), last: report(results.slice(-1)) }, null, 2));
