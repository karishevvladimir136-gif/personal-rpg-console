// PLAY_4_FIXES_2 Part 1 item 3 (docs/stages/PLAY_4_FIXES_2.md): the journal is complete. PLAYTEST_MODEL_1's player's five
// cases, synthetic: (1) duplicates — «Pay the Patient Ann's Mooring» / «The Unpaid Mooring Fee» seeded before turn 1, and
// «The Red-Spined Ledger» created on turn 1 while «The Clerk's Unclosed Ledger» was open; (2) a silent cap of ten; (3) a
// quote cut mid-line («Received of W. Due at month's end»); (4) turn 6's Beckfoot answer filed under the mooring fee;
// (5) an entry merged or removed with no line in Changes.
import test from "node:test";
import assert from "node:assert/strict";
import { headOf, sameSubject, sentencesOf, wholeSentences } from "../src/lib/gameplay/journal-subject.ts";
import { newFact } from "../src/lib/gameplay/dm-loop/receipt-text.ts";
import { parseJournalSeed } from "../src/lib/adventures/journal-seed.ts";
import { foldList } from "../src/lib/ui/journal-fold.ts";

const openQuests = async (c) => (await c.dump()).quests.map((row) => (typeof row === "string" ? JSON.parse(row) : row)).filter((row) => row.status === "open");
const FINISH = { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } };

test("item 3 case 1: one subject, one entry — the seed keeps the mooring once; the matcher keeps different subjects apart", () => {
  assert.ok(sameSubject("Pay the Patient Ann's Mooring", "The Unpaid Mooring Fee"));
  assert.ok(sameSubject("The Clerk's Unclosed Ledger", "The Red-Spined Ledger"));
  // A shared word is not a shared subject.
  for (const [a, b] of [["Tobin's Ore Contract", "Ore Lighters at the Office Steps After Dark"], ["Nell Minds the Patient Ann", "Pay the Patient Ann's Mooring"],
    ["The Man with the Knotted Cord", "Tobin's Ore Contract"], ["The Second Book", "The Red-Spined Ledger"], ["Where Did Tobin Go?", "Tobin's Ore Contract"]]) {
    assert.ok(!sameSubject(a, b), `${a} / ${b}`);
  }
  assert.deepEqual(headOf("The Clerk's Unclosed Ledger"), { head: "ledger", before: "unclosed" }, "a possessive is never the subject");
  // The seed before turn 1, as the playtest's small model answered.
  const seeded = parseJournalSeed({ quest: { title: "Pay the Patient Ann's Mooring", text: "Pay what you can of the Patient Ann's mooring fee before the month ends." },
    leads: [{ title: "The Unpaid Mooring Fee", text: "Four shillings for the month on berth eleven.", from: "opening" },
      { title: "The Clerk's Unclosed Ledger", text: "Pell left a red-spined ledger open.", from: "opening" },
      { title: "Tobin's Ore Contract", text: "Tobin went to cart ore under a contract.", from: "sheet" }] });
  assert.deepEqual(seeded.map((row) => row.title), ["Pay the Patient Ann's Mooring", "Tobin's Ore Contract", "The Clerk's Unclosed Ledger"]);
  // An open entry on record counts too.
  assert.deepEqual(parseJournalSeed({ leads: [{ title: "The Red-Spined Ledger", text: "A ledger.", from: "opening" }] }, [{ title: "The Clerk's Unclosed Ledger", status: "open" }]), []);
});

test("item 3 case 2: no cap — every open entry is listed; past the shown ones a «+N» marker the player opens", () => {
  const entries = Array.from({ length: 17 }, (_, i) => ({ id: `q${i}`, title: `Entry ${i}` }));
  const fold = foldList(entries, 6, "en");
  assert.equal(fold.shown.length, 6);
  assert.equal(fold.folded.length, 11);
  assert.equal(fold.marker, "+11 more");
  assert.deepEqual([...fold.shown, ...fold.folded], entries, "nothing dropped");
  assert.equal(foldList(entries, 6, "ru").marker, "ещё +11");
  assert.equal(foldList(entries.slice(0, 6), 6, "en").marker, null, "no marker when all show");
});

test("item 3 case 3: quotes whole — «Received of W. Corr…» is never split at the initial, never joined to the next sentence, never cut", () => {
  const before = "Four shillings for the month on berth eleven, nothing paid yet.";
  const after = `${before} The mooring book reads: «Received of W. Corr, two shillings on account. Due at month's end.» Pell blotted the line.`;
  assert.deepEqual(sentencesOf(after).slice(1), ["The mooring book reads: «Received of W. Corr, two shillings on account. Due at month's end.»", "Pell blotted the line."]);
  // The journal line: whole sentences, the quote kept whole even past the line's length.
  const line = newFact(before, after, 60);
  assert.equal(line, "The mooring book reads: «Received of W. Corr, two shillings on account. Due at month's end.» …");
  assert.doesNotMatch(line, /Received of W\.\s+Due/);
  assert.equal(newFact("", "Mr. Pell nodded. St. Ebba's bell rang.", 140), "Mr. Pell nodded. St. Ebba's bell rang.");
  assert.equal(wholeSentences(["One.", "Two."], 140), "One. Two.");
});

test("item 3 cases 1, 4 and 5 in the DM loop: a same-subject create merges with a card line; an update under the wrong entry is refused with the right one named; a close says so", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign({ language: "en" });
  try {
    const opened = await c.turn("I look over the counter.", [{ text: "The clerk's ledger lies open. ", toolCalls: [
      { name: "quest", arguments: { action: "create", kind: "thread", title: "The Clerk's Unclosed Ledger", description: "Pell left a red-spined ledger open on the counter." } },
      { name: "quest", arguments: { action: "create", kind: "quest", title: "Pay the Patient Ann's Mooring", description: "Pay what you can of the mooring fee before the month ends." } },
      { name: "quest", arguments: { action: "create", kind: "thread", title: "Tobin's Ore Contract", description: "Tobin went to cart ore under a contract." } }, FINISH] }]);
    assert.equal(opened.result.status, "committed", JSON.stringify(c.errors));

    // Case 1 (turn 1): «The Red-Spined Ledger» while «The Clerk's Unclosed Ledger» is open — one entry, and the card says so.
    const ledger = await c.turn("I ask about the red book.", [{ text: "Pell shuts it. ", toolCalls: [
      { name: "quest", arguments: { action: "create", kind: "thread", title: "The Red-Spined Ledger", localKey: "red-ledger", description: "Pell shut the red-spined ledger and locked it in the cupboard. The key is in his waistcoat pocket." } },
      { name: "quest", arguments: { action: "update", questRef: "red-ledger", description: "Pell shut the red-spined ledger and locked it in the cupboard. The key is in his waistcoat pocket. He is alone until the ninth hour." } }, FINISH] }]);
    assert.equal(ledger.result.status, "committed", JSON.stringify(c.errors));
    let receipts = (await c.row(ledger.input.operationId)).checkpoint.dmLoop.receipts;
    const merged = receipts.find((r) => r.call.name === "quest" && r.call.arguments.action === "create");
    assert.ok(merged.result.ok);
    assert.equal(merged.result.player, "Journal: “The Red-Spined Ledger” merged into “The Clerk's Unclosed Ledger” — Pell shut the red-spined ledger and locked it in the cupboard. The key is in his waistcoat pocket.");
    assert.match(merged.result.summary, /call quest create again with the same title/);
    assert.ok(receipts.find((r) => r.call.arguments.action === "update").result.ok, "its local key names the open entry");
    let quests = (await openQuests(c));
    assert.equal(quests.filter((row) => /Ledger/.test(row.title)).length, 1, "one ledger entry");
    assert.match(quests.find((row) => row.title === "The Clerk's Unclosed Ledger").description, /locked it in the cupboard[\s\S]*ninth hour/);

    // The same create twice in a turn: the DM's word that it is a different thing — opened apart.
    const second = await c.turn("And the book the senior clerk writes in?", [{ text: "A second book. ", toolCalls: [
      { name: "quest", arguments: { action: "create", kind: "thread", title: "The Senior Clerk's Night Ledger", description: "A second book on the counter at night." } },
      { name: "quest", arguments: { action: "create", kind: "thread", title: "The Senior Clerk's Night Ledger", description: "A second book on the counter at night." } }, FINISH] }]);
    assert.equal(second.result.status, "committed", JSON.stringify(c.errors));
    quests = (await openQuests(c));
    assert.deepEqual(quests.filter((row) => /Ledger/.test(row.title)).map((row) => row.title).sort(), ["The Clerk's Unclosed Ledger", "The Senior Clerk's Night Ledger"]);

    // Case 4 (turn 6): the Beckfoot answer filed under the mooring — refused, the contract named; the retry lands there.
    const mooring = quests.find((row) => row.title === "Pay the Patient Ann's Mooring");
    const contract = quests.find((row) => row.title === "Tobin's Ore Contract");
    const misfiled = await c.turn("Where do the ore lighters load?", [{ text: "Nell points upriver. ", toolCalls: [
      { name: "quest", arguments: { action: "update", questRef: mooring.id, description: `${mooring.description} You also mean to ask who signed Tobin's ore contract. Where the ore lighters load: Nell Ashby says at Beckfoot Landing, upriver.` } },
      { name: "quest", arguments: { action: "update", questRef: contract.id, description: `${contract.description} Where the ore lighters load: Nell Ashby says at Beckfoot Landing, upriver.` } },
      // A line that names its own entry is kept where it is filed, even beside another's subject.
      { name: "quest", arguments: { action: "update", questRef: mooring.id, description: `${mooring.description} Nell says the mooring can wait a day if the contract pays.` } }, FINISH] }]);
    assert.equal(misfiled.result.status, "committed", JSON.stringify(c.errors));
    receipts = (await c.row(misfiled.input.operationId)).checkpoint.dmLoop.receipts.filter((r) => r.call.name === "quest");
    assert.equal(receipts[0].result.ok, false);
    assert.match(receipts[0].result.reason, /name “Tobin's Ore Contract” and nothing of “Pay the Patient Ann's Mooring”/);
    assert.match(receipts[0].result.hint, new RegExp(`questRef ${contract.id}`));
    assert.ok(receipts[1].result.ok);
    assert.equal(receipts[1].result.player, "Journal: “Tobin's Ore Contract” — Where the ore lighters load: Nell Ashby says at Beckfoot Landing, upriver.");
    assert.ok(receipts[2].result.ok, JSON.stringify(receipts[2].result));

    // Case 5: an entry closed is a line in Changes (as merged is, above).
    const closed = await c.turn("The red book is the same as the open one, drop the duplicate.", [{ text: "So be it. ", toolCalls: [
      { name: "quest", arguments: { action: "complete", questRef: "The Senior Clerk's Night Ledger" } }, FINISH] }]);
    receipts = (await c.row(closed.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts.find((r) => r.call.name === "quest").result.player, "Lead closed: The Senior Clerk's Night Ledger");
  } finally { await c.f.db.close(); }
});
