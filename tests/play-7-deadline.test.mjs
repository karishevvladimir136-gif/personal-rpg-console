// Exercise the production clock, its save format and the private per-turn guide.
// An estimate never advances an event or asserts what the player has perceived.
import test from "node:test";
import { contentNow } from "../src/lib/gameplay/dm-loop/content-layer.ts";
import assert from "node:assert/strict";
import {
  advanceFronts, deadlineGuide, frontFact, frontsBlock, markFrontStance, parseFront,
} from "../src/lib/gameplay/dm-loop/fronts.ts";

const start = 16 * 60 + 40;
const water = {
  key: "water", threat: "Rising water", doom: "The iron tread is submerged.", people: [],
  portents: ["Wet boots", "No dry landing"], segments: 6, filled: 0, landed: 0,
  pending: [], shown: 0, late: 0, stance: null, lastSession: null, done: false,
  timed: { minutesPerSegment: 5, cursor: start },
};
const advance = (front, end, from) => advanceFronts([front], null, 1, start + end, start + from).fronts[0];

test("two readings inside one segment differ, without changing the cached tail or the save", () => {
  const before = JSON.stringify(water);
  const tail = frontsBlock([water], false);
  assert.match(deadlineGuide([water], start + 1, false), /water ≈ 29 min/);
  assert.match(deadlineGuide([water], start + 3, true), /water ≈ 27 мин/);
  assert.equal(frontsBlock([water], false), tail);
  assert.equal(JSON.stringify(water), before);
});

test("one measured minute of pumping buys exactly one minute, including after reload", () => {
  const six = advance(water, 6, 0);
  const paused = advance(markFrontStance(six, "shift", "against"), 7, 6);
  const resumed = advance(paused, 8, 7);
  const restored = parseFront("water", frontFact(resumed).value);
  assert.equal(restored.timed.cursor, start + 6);
  assert.match(deadlineGuide([restored], start + 8, false), /water ≈ 23 min/);
  assert.match(deadlineGuide([advance(six, 8, 6)], start + 8, false), /water ≈ 22 min/);
  assert.equal(advance(restored, 30, 8).done, false);
  const done = advance(restored, 31, 8);
  assert.equal(done.done, true);
  assert.equal(deadlineGuide([done], start + 31, false), "");
});

test("a new session does not reset elapsed time or disclose a future branch", () => {
  const current = advance(water, 8, 0);
  const next = advanceFronts([current], "later", 9, start + 8).fronts[0];
  assert.equal(deadlineGuide([next], start + 8, false), deadlineGuide([current], start + 8, false));
  assert.equal(deadlineGuide([next], start, false), "");
  assert.match(deadlineGuide([water], start, false), /water ≈ 30 min/);
});

test("leave unknown, suspended, dramatic and exhausted clocks alone", () => {
  for (const timed of [undefined, { cursor: null, minutesPerSegment: 5 },
    { cursor: start, minutesPerSegment: Number.MAX_SAFE_INTEGER }]) {
    assert.equal(deadlineGuide([{ ...water, timed }], start, false), "");
  }
  assert.equal(deadlineGuide([water], Number.NaN, false), "");
  assert.equal(deadlineGuide([water], start + 30, false), "");
  assert.equal(deadlineGuide([markFrontStance(water, "shift", "against")], start, false), "");
});

test("multiple private estimates put the soonest first, without repeating future events", () => {
  const list = [water, { ...water, key: "bridge", filled: 5 }];
  const guide = deadlineGuide(list, start + 2, false);
  assert.match(guide, /bridge ≈ 3 min.*water ≈ 28 min/);
  assert.equal(guide.includes(water.doom), false);
  assert.equal(guide.includes(water.portents[0]), false);
  assert.equal(list[0].key, "water");
});

test("only the private turn page needs the unrounded remainder", () => {
  const row = frontFact(water);
  const source = {
    privateState: { fact: { [row.key]: row.value } },
    runtime: { turns: [], worldMinutes: start + 1, configuration: { presentEntityIds: [] } },
    snapshot: { publicState: { current_session_id: "shift" }, entities: [], locations: [] },
  };
  assert.match(contentNow(source, "I check the chalk.", false), /water ≈ 29 min/);
  source.runtime.worldMinutes += 2;
  assert.match(contentNow(source, "Смотрю на черту.", true), /water ≈ 27 мин/);
  assert.equal(source.privateState.fact[row.key], row.value);
});

test("an uninterrupted advance lands at the estimated minute, including after a hold", () => {
  for (let segments = 4; segments <= 8; segments++) {
    for (let interval = 1; interval <= 30; interval++) {
      const initial = { ...water, segments, timed: { minutesPerSegment: interval, cursor: start } };
      for (let elapsed = 0; elapsed < interval * segments; elapsed++) {
        const actual = advance(initial, elapsed, 0);
        const held = advance(markFrontStance(actual, "shift", "against"), elapsed + 3, elapsed);
        for (const [clock, now] of [[actual, elapsed], [held, elapsed + 3]]) {
          const guide = deadlineGuide([clock], start + now, false);
          const left = Number(guide.match(/water ≈ (\d+) min/)[1]);
          assert.equal(advance(clock, now + left - 1, now).done, false);
          assert.equal(advance(clock, now + left, now).done, true);
        }
      }
    }
  }
});
