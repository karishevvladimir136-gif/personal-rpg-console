import test from "node:test";
import assert from "node:assert/strict";
import { readerPacket, checkReading } from "../scripts/eval/adventure-reader.mjs";

const journal = { truth: "SECRET", sessions: [{ title: "SECRET", turns: [
  { n: "SECRET", player: "I look for a fare.", narration: "Two tickets.", receipts: ["SECRET"], place: "SECRET" },
  { player: "I check both dates.", narration: "Faded ink.", meta: { hidden: "SECRET" }, present: ["SECRET"] },
  { player: "I rub the paper.", narration: "Still illegible.", diagnostics: ["SECRET"] },
  { player: "Leave me here in peace.", narration: "A quiet evening." },
  { player: "I refuse the job.", narration: "She leaves." },
  { player: "I check the sailings.", narration: "The boats ran a year apart." },
] }] };
const proof = (turn, quote) => ({ turn, quote, answer: "A reading." });
const attempts = [proof(2, "check both dates"), proof(3, "rub the paper")];

test("A blind reader sees only public text through the requested turn", () => {
  const packet = readerPacket(journal, 3);
  assert.doesNotMatch(JSON.stringify(packet), /SECRET|quiet evening|boats ran/);
  assert.deepEqual(packet.transcript[0], { turn: 1, player: "I look for a fare.", narration: "Two tickets." });
  for (const n of [0, -1, NaN, 1.2, 7]) assert.throws(() => readerPacket(journal, n));
  assert.throws(() => readerPacket({ sessions: [{ turns: [{ player: { hidden: "SECRET" }, narration: "" }] }] }));
});
test("An observation, attempted tests and an answer are separate. Duplicate references are only one attempt", () => {
  const packet = readerPacket(journal);
  const next = proof(1, "Two tickets");
  assert.equal(checkReading(packet, { next }).review, "possible-next-step");
  assert.equal(checkReading(packet, { attempts: [attempts[0], attempts[0]] }).attemptsSinceAnswer, 1);
  assert.equal(checkReading(packet, { attempts }).review, "check-blocked-route");
  assert.equal(checkReading(packet, { attempts, next }).review, "review-unanswered-attempts");
  assert.equal(checkReading(packet, { attempts, settled: proof(6, "a year apart") }).review, "public-progress");
  assert.equal(checkReading(packet, { inference: next }).review, "check-citations");
  assert.equal(checkReading(readerPacket(journal, 3), { settled: proof(6, "a year apart") }).review, "check-citations");
});
test("A cited refusal or quiet request is respected. Narrator words cannot stand in for player intent", () => {
  const packet = readerPacket(journal);
  for (const [mode, turn, quote] of [["quiet", 4, "in peace"], ["declined", 5, "refuse the job"]]) {
    const choice = { mode, turn, quote };
    assert.equal(checkReading(packet, { attempts, choice }).review, "respect-" + mode);
    assert.equal(checkReading(packet, { attempts: [...attempts, proof(6, "check the sailings")], choice }).review, "check-blocked-route");
  }
  assert.equal(checkReading(packet, { attempts, choice: { mode: "quiet", turn: 4, quote: "A quiet evening" } }).review, "check-citations");
});
