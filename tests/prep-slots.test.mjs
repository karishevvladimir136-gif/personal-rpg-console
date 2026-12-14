// PLAY_PACKAGE_1 Part 4 regression: the hidden-layer prep's slot is taken when it is scheduled, so reads that arrive
// before Next's after() begins the paid call (the Game screen's music poll) cannot schedule a second prep.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPrepSlots } from "../src/lib/gameplay/dm-loop/prep-slots.ts";

test("a scheduled prep holds its slot before it begins; reads in between see it running", async () => {
  const slots = createPrepSlots();
  const begins = [];
  let calls = 0;
  const schedule = () => { if (slots.has("c1")) return false; slots.take("c1", async () => { calls++; }, (begin) => begins.push(begin)); return true; };
  // Four reads before after() fires: only the first schedules.
  assert.deepEqual([schedule(), schedule(), schedule(), schedule()], [true, false, false, false]);
  assert.equal(calls, 0, "nothing begins before the response");
  const job = slots.get("c1");
  begins.forEach((begin) => begin());
  await job;
  assert.equal(calls, 1);
  assert.equal(slots.has("c1"), false, "the slot is free once the work ends");
});

test("a failed prep frees its slot; a throwing defer begins at once; campaigns do not share a slot", async () => {
  const slots = createPrepSlots();
  await slots.take("a", async () => { throw new Error("provider"); });
  assert.equal(slots.has("a"), false);
  let ran = false;
  await slots.take("b", async () => { ran = true; }, () => { throw new Error("outside a request"); });
  assert.equal(ran, true);
  let release;
  const held = slots.take("c", () => new Promise((resolve) => { release = resolve; }));
  assert.equal(slots.has("c"), true);
  assert.equal(slots.has("d"), false);
  release(); await held;
});

test("the server scheduler takes the slot at schedule time", () => {
  const text = readFileSync(new URL("../src/lib/server/hidden-layer-prep.ts", import.meta.url), "utf8");
  // MERGE_PLAY_2 a9: the slot is one per server process (prepProcessState), not one per copy of this module.
  assert.match(text, /const \{ running, failedAt, known, waited, arcRunning \} = prepProcessState\(\);/);
  assert.match(text, /running\.take\(campaignId, \(\) => prepHiddenLayer\(campaignId, ownerId, reason, expectedTimeline\), later \? \(begin\) => after\(begin\) : undefined\)/);
  assert.doesNotMatch(text, /after\(run\)/);
});
