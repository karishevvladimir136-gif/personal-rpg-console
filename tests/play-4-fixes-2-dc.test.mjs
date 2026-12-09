// PLAY_4_FIXES_2 item 7, from the player's case (PLAYTEST_MODEL_1 turns 14–17, 42): in a D&D 5e campaign the DM asked
// «Stealth: get along the dark wharf edge…» with the difficulty «hard»; the Ask card said «hard» and no number, though the
// outcome card then had DC 13 — the player asked for the number six times. Now the Ask card and the outcome card show
// the number in 5e, with the words beside it; a campaign that hides DCs keeps the number off the card and out of the
// public turn (the answer still rolls against it).
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { askAnswerLine } from "../src/lib/gameplay/asked-check.ts";
import { rollCardOf } from "../src/components/play-surface/turn-cards.ts";

const finish = () => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const WHARF = "The poleman goes up the Office steps with a sack on his shoulder. The window light lies across the planks; the wharf edge below it is dark.";
const STEALTH = "Stealth: get along the dark wharf edge to the Office steps unseen";

async function setRules(c, label) {
  await c.f.db.query("update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', to_jsonb($2::text)) where campaign_id=$1", [c.cid, label]);
}
async function asking(c, args, line = "I keep to the dark edge of the wharf and make for the Office steps.") {
  const played = await c.turn(line, [{ text: WHARF, toolCalls: [{ name: "ask_check", arguments: { reason: STEALTH, actorRef: c.hero, ...args } }] }],
    { deps: { rollCheck: noCheck } });
  assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
  return played;
}
const projected = async (c, operationId) => (await c.f.one("select rpg_private.runtime_public_turn(t) p from rpg_private.turns t where id=$1", [operationId])).p;

test("5e: the card asked «hard» shows DC 13 beside the word, and the outcome card keeps both (turns 14–15)", async () => {
  const c = await loopCampaign();
  try {
    await setRules(c, "D&D 5e");
    const ask = await asking(c, { difficulty: "hard" });
    const open = (await projected(c, ask.input.operationId)).askedCheck;
    assert.equal(open.difficulty, "hard", "the words stay");
    assert.equal(open.dc, 13, "and the number is beside them: the ladder's hard is 13");
    const answer = await c.turn(askAnswerLine(open), [{ text: "You keep to the shadow of the bollards all the way to the steps.", toolCalls: [finish()] }],
      { dice: [12], deps: { rollCheck: noCheck } });
    assert.equal(answer.result.status, "committed", JSON.stringify(c.errors));
    const check = (await projected(c, answer.input.operationId)).checks.find((row) => row.kind === "skill");
    assert.equal(check.dc, 13);
    assert.equal(check.difficulty, "hard");
    const card = rollCardOf(check, c.hero);
    assert.deepEqual(card.target, { label: "DC", value: 13 }, "the outcome card's corner");
    assert.equal(card.difficulty, "hard", "the words beside it (the card draws them unless the corner is an AC)");
  } finally { await c.f.db.close(); }
});

test("a world's own rules keep the words alone when the DM gave only words", async () => {
  const c = await loopCampaign();
  try {
    await setRules(c, "World Logic");
    const ask = await asking(c, { difficulty: "hard" });
    const open = (await projected(c, ask.input.operationId)).askedCheck;
    assert.equal(open.difficulty, "hard");
    assert.equal(open.dc, null, "not a 5e campaign: the ladder's number is not a number the player reads");
  } finally { await c.f.db.close(); }
});

test("hidden DCs (the exception): no number on the card or in the public turn; the answer still rolls against it", async () => {
  const c = await loopCampaign();
  try {
    await setRules(c, "D&D 5e");
    await c.f.db.query("update public.rpg_settings set values = jsonb_set(values, '{showDc}', 'false'::jsonb) where campaign_id=$1", [c.cid]);
    const ask = await asking(c, { dc: 15 });
    const turn = await projected(c, ask.input.operationId);
    assert.equal(turn.askedCheck.dc, null);
    assert.equal(turn.askedCheck.difficulty, "very_hard", "the nearest rung in words");
    assert.equal(turn.askedCheck.roll.dc, undefined, "the public turn carries no number (the report's item 12)");
    assert.doesNotMatch(JSON.stringify(turn.askedCheck), /\b15\b/u);
    const answer = await c.turn(askAnswerLine(turn.askedCheck), [{ text: "You reach the steps unseen.", toolCalls: [finish()] }],
      { dice: [14], deps: { rollCheck: noCheck } });
    assert.equal(answer.result.status, "committed", JSON.stringify(c.errors));
    const rolled = (await c.row(answer.input.operationId)).checkpoint.dmLoop.receipts.find((r) => r.call.name === "roll");
    assert.equal(rolled.result.value.dc, 15, "the server rolled against the DM's number, read from the private fact");
    assert.equal(rolled.result.value.success, false, "14 + 0 against 15");
    const check = (await projected(c, answer.input.operationId)).checks.find((row) => row.kind === "skill");
    assert.equal(check.dc, null, "the outcome card keeps it hidden too");
  } finally { await c.f.db.close(); }
});
