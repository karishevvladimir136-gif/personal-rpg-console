// Game party 2, Step 1 (A7 by harness, 036cef52 on claude/intelligent-einstein-p2rs50): the company frame gives the
// round's close to the table. Carried to claude/play-1 by MERGE_PLAY_1 step 1b from the test «A7 v4» of
// tests/game-party-2.test.mjs @ 3b93575a — its src/ assertions verbatim. The same test's harness assertions
// (scripts/game-party-2/frozen.mjs: GUIDE_A7_TO, CLOSE_LINE, TABLE_HARNESS, HARNESS) and the rest of that file test the
// GAME_PARTY_2 harness, which is not on this line; they stay on that branch.
import test from "node:test";
import assert from "node:assert/strict";

test("A7 v4: the company frame gives the round's close to the table (no question, offer, wait or out-of-game note put to one character); the old sentence is gone", async () => {
  const company = await import("../src/lib/gameplay/dm-loop/company.ts");
  assert.ok(company.COMPANY_TABLE.includes(company.COMPANY_CLOSE));
  assert.doesNotMatch(company.COMPANY_TABLE, /When you end on a question, put it to the characters it concerns/);
  assert.match(company.COMPANY_CLOSE, /never on a question, an offer, a demand or a call put to one character/);
  assert.match(company.COMPANY_CLOSE, /never with an out-of-game note of what is still open/);
  assert.match(company.COMPANY_CLOSE, /A scene never waits on a character in another scene/);
});
