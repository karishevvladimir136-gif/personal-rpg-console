import test from "node:test";
import assert from "node:assert/strict";
import { emptyJournal, journalKey, loadJournal, prepareAttempt, reconcileJournal, reviewJournalForTimeline, saveJournal } from "../src/lib/gameplay/client-state.ts";
import { askAnswerLine } from "../src/lib/gameplay/asked-check.ts";

const timeline = { timelineId: "line-A", epoch: 4 };
const ask = { id: "request", reason: "Which morning is it?" };
const answer = askAnswerLine(ask);
const attempt = prepareAttempt(null, { campaignId:"quay", mode:"game", input:answer, timeline, expectedRevision:4, companionId:null, listenerIds:[], mechanic:null }, () => "die-1");
const turn = { id:attempt.operationId, input:answer, status:"committed" };

test("Roll is its own operation across a reload, with the exact pre-roll draft restored", () => {
  for (const text of ["", "  ", "Рута, между нами, «». ", answer]) {
    const key = journalKey("quay", "game", null, timeline);
    const memory = new Map();
    const storage = { setItem:memory.set.bind(memory), getItem:memory.get.bind(memory) };
    const sent = { ...emptyJournal(), timeline, text, attempt, rollFor:ask.id };
    assert.ok(saveJournal(storage,key,sent));
    const stored = loadJournal(storage,"quay","game",null,timeline);
    assert.equal(stored.rollFor,ask.id);
    assert.equal(stored.attempt.input,answer);
    assert.deepEqual(reconcileJournal(stored,{...turn, id:"another"}),stored);
    for(const status of ["committed","cancelled","failed"]) {
      assert.deepEqual(reconcileJournal(stored,{...turn,status,canRetry:false}),{...emptyJournal(),timeline,text});
    }
    assert.equal(reconcileJournal(stored,{...turn,status:"failed",canRetry:true}),stored);
    assert.deepEqual(reviewJournalForTimeline(stored,{...timeline, epoch:5}),{...emptyJournal(), text, timeline:{...timeline,epoch:5}});
  }
});

test("A normal typed action still clears on commit. A new timeline cannot pick up the Roll marker.", () => {
  const typed = {...emptyJournal(),timeline,text:answer,attempt};
  assert.equal(reconcileJournal(typed,turn).text,"");
  const wrong = loadJournal({getItem:()=> JSON.stringify({...typed,rollFor:ask.id})},"quay","game",null,{...timeline,timelineId:"line-B"});
  assert.deepEqual(wrong,emptyJournal());
});
