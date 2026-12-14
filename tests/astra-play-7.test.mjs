import test from "node:test";
import assert from "node:assert/strict";
import { pairedTrial } from "../scripts/eval/second-shift-paired.mjs";

test("Second shift on one save: both writer modes preserve the paid rescue, cost, refusal and quiet return", { timeout: 240000 }, async () => {
  const { report, packets } = await pairedTrial();
  assert.equal(report.trace.length, 7);
  assert.equal(packets.first.transcript.length, 1);
  assert.equal(packets.return.transcript.length, 7);
  const [gate, rescue, test, , cost, declined, back] = packets.return.transcript;
  assert.match(gate.narration, /copper wire.*second wire.*brass memorial.*Twenty-three names.*Daro Vale.*Kit Fenn/);
  assert.match(rescue.narration, /eight coins.*One tin instead of two.*other five dry.*intake/);
  assert.match(rescue.narration, /pump falls silent.*keeps tapping/);
  assert.match(test.player, /copy the names.*follow the tapping wire.*call the roll/);
  assert.match(test.narration, /Daro Vale, here![\s\S]*Kit Fenn. Here.*twenty-three replies/);
  assert.match(cost.narration, /intake stays shut.*last tin keeps the five above water for about four minutes/);
  assert.match(back.narration, /unopened tin/);
  assert.match(declined.player, /last tin for the five/);
  assert.match(back.narration, /Nia sleeps.*lamp is still dark/);
  for (const packet of Object.values(packets)) assert.doesNotMatch(JSON.stringify(packet), /SHIFT_PRIVATE|cl_routes|cl_evidence|layerChars|<ledger>/);
});
