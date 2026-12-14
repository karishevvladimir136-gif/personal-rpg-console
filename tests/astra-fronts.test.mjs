import test from "node:test";
import assert from "node:assert/strict";
import { advanceFronts, frontsOf, frontsBlock, parsePrepFronts, portentHint } from "../src/lib/gameplay/dm-loop/fronts.ts";
import { applyContentMark, contentAfterTurn, frontsBetweenSessions } from "../src/lib/gameplay/dm-loop/content-layer.ts";
import { contentPrepWrites } from "../src/lib/gameplay/dm-loop/hidden-layer.ts";

const flood = { key: "flood", threat: "Spring thaw", impendingDoom: "The mill is gone.", segments: 6, minutesPerSegment: 30,
  grimPortents: ["The steps are wet.", "The sluice shakes.", "The wheel stops."] };
function setup() {
  const source = { privateState: { fact: {} }, runtime: { turns: [], worldMinutes: 240 },
    snapshot: { publicState: { current_session_id: "s1" }, campaigns: [], sessions: [], scenes: [], locations: [], entities: [], items: [], quests: [] } };
  const store = { source, setPrivate: (_kind, key, value) => { source.privateState.fact[key] = value; } };
  for (const { key, value } of contentPrepWrites({ fronts: parsePrepFronts([flood]) }, source)) store.setPrivate("fact", key, value);
  return { store, source };
}

test("A / AAA / ABC do not change a physical deadline. A dramatic front still gets its beat", () => {
  const { source } = setup();
  const [start] = frontsOf(source);
  assert.equal(start.timed.cursor, 240);
  for (const sessions of ["A", "AAA", "ABC"]) {
    let current = [start];
    for (const session of sessions) current = advanceFronts(current, session, 8, 301).fronts;
    assert.equal(current[0].filled, 2);
    assert.deepEqual(current[0].pending, [{ index: 0, sinceTurn: 8, late: false }]);
    assert.equal(current[0].timed.cursor, 300);
  }
  assert.deepEqual(frontsBetweenSessions(source, "s1"), { writes: [], moves: [] });
  const dramatic = parsePrepFronts([{ ...flood, minutesPerSegment: null }]);
  assert.equal(advanceFronts(dramatic, "s1", 8, 240).fronts[0].filled, 1);
  assert.match(frontsBlock([start], true), /30 мин/);
  assert.match(frontsBlock([start, ...dramatic], false), /Deadlines use world time, other threats change between sessions/);
});

test("Partial time carries through a targeted intervention. A long jump shows the aftermath", () => {
  const { source, store } = setup();
  const advance = (minutes, against = false) => {
    const before = structuredClone(source);
    if (against) assert.ok(applyContentMark(store, "against", "flood").ok);
    source.runtime.worldMinutes += minutes;
    contentAfterTurn({ before, store, operationId: String(source.runtime.worldMinutes), random: () => 1 });
    return frontsOf(source)[0];
  };
  assert.equal(advance(29).filled, 0);
  assert.equal(advance(71, true).filled, 0);
  assert.equal(advance(1).filled, 1);
  const warning = advance(30);
  assert.equal(warning.filled, 2);
  assert.match(portentHint([warning], 3, false).line, /steps are wet/);
  const done = advance(600);
  assert.ok(done.done);
  assert.equal(done.pending.length, 1);
  assert.match(frontsBlock([done], false), /passed unseen/);
  assert.match(portentHint([done], 4, false).line, /mill is gone/);
  assert.deepEqual(frontsBetweenSessions(source, "s2"), { writes: [], moves: [] });
});
