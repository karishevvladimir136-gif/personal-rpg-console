// PLAY_4_FIXES_2 item 8, from the player's case (PLAYTEST_MODEL_1 turns 14–16): on the dark wharf the DM asked one Stealth
// check with a flat «+2 The dark edge of the wharf, below the window light» and the next with advantage for the same dark.
// In a 5e campaign the rules module decides: the one who hides in darkness has advantage, the one who seeks has
// disadvantage, a flat bonus for the dark is dropped; the DM's tool result says why.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { darknessRuling, lightRole } from "../src/lib/live2d/battle/light-5e.ts";
import { askAnswerLine } from "../src/lib/gameplay/asked-check.ts";

const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const DARK_EDGE = { value: 2, source: "The dark edge of the wharf, below the window light" };
const STEALTH = "Stealth: get along the dark wharf edge to the Office steps unseen while the poleman is up the stair and the clerk is at the window";
const BOARD = "Perception: read the name board or family mark on the black lighter's stern, at night, in the edge of the lamp";
const rule = (extra) => darknessRuling({ system: { label: "D&D 5e" }, skill: "", reason: STEALTH, bonuses: [], advantage: "normal", advantageReason: null, language: "en", ...extra });

test("the module's rule: hide → advantage, seek → disadvantage, the flat bonus dropped; not 5e → untouched", () => {
  assert.equal(lightRole("", STEALTH), "hide");
  assert.equal(lightRole("", BOARD), "seek");
  assert.equal(lightRole("Athletics", "Athletics: climb the wet wall in the dark"), null);
  const turn14 = rule({ bonuses: [DARK_EDGE] });
  assert.deepEqual(turn14.bonuses, [], "the +2 for the dark is gone");
  assert.equal(turn14.advantage, "advantage");
  assert.match(turn14.note, /never a flat bonus/u);
  const turn16 = rule({ advantage: "advantage", advantageReason: "the failing light and his divided attention" });
  assert.equal(turn16, null, "advantage for the dark on a hider is the rule already: nothing to change");
  const seeker = rule({ reason: BOARD, bonuses: [{ value: -2, source: "night" }] });
  assert.equal(seeker.advantage, "disadvantage");
  assert.deepEqual(seeker.bonuses, []);
  const cancel = rule({ reason: BOARD, bonuses: [{ value: 2, source: "darkness" }], advantage: "advantage", advantageReason: "Dunne points at the mark" });
  assert.equal(cancel.advantage, "normal", "another cause's advantage and the dark's disadvantage cancel");
  const climb = rule({ reason: "Athletics: climb the wet wall", bonuses: [{ value: 2, source: "the dark hides the ladder" }, { value: 1, source: "rope" }] });
  assert.deepEqual(climb.bonuses, [{ value: 1, source: "rope" }], "neither hiding nor seeking: only the flat dark bonus goes");
  assert.equal(climb.advantage, "normal");
  assert.equal(darknessRuling({ system: { label: "World Logic" }, skill: "", reason: STEALTH, bonuses: [DARK_EDGE], advantage: "normal", advantageReason: null, language: "en" }), null);
  assert.equal(rule({ bonuses: [{ value: 2, source: "the window light behind her" }] }), null, "light is not darkness");
});

test("turn 14 on the record: the asked Stealth check has advantage for the dark, not +2, and the DM is told why", async () => {
  const c = await loopCampaign();
  try {
    await c.f.db.query("update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '\"D&D 5e\"'::jsonb) where campaign_id=$1", [c.cid]);
    const played = await c.turn("I keep to the dark edge of the wharf and make for the Office steps.", [{
      text: "The poleman goes up the steps with a sack. The wharf edge below the window is dark.",
      toolCalls: [{ name: "ask_check", arguments: { reason: STEALTH, actorRef: c.hero, difficulty: "hard", bonuses: [DARK_EDGE] } }] }],
    { deps: { rollCheck: noCheck } });
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const ask = played.result.askedCheck;
    assert.equal(ask.advantage, "advantage");
    assert.match(ask.advantageReason, /darkness: the one who hides has advantage/u);
    assert.ok(!ask.addends.some((row) => /dark edge/u.test(row.source)), "no flat +2 on the card");
    const receipt = (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts.find((r) => r.call.name === "ask_check");
    assert.match(receipt.result.value.darkness, /Darkness is the rules' in 5e/u);
    // the answer rolls by the same rule: two dice, the higher kept, no +2
    const answer = await c.turn(askAnswerLine(ask), [{ text: "You keep to the shadow of the bollards all the way.", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } }] }],
      { dice: [6, 15], deps: { rollCheck: noCheck } });
    assert.equal(answer.result.status, "committed", JSON.stringify(c.errors));
    const rolled = (await c.row(answer.input.operationId)).checkpoint.dmLoop.receipts.find((r) => r.call.name === "roll");
    assert.ok(rolled, "the server rolled the asked check");
    assert.equal(rolled.result.value.advantage, "advantage");
    assert.equal(rolled.result.value.kept, 15);
    assert.ok(!rolled.result.value.bonuses.some((row) => /dark edge/u.test(row.source)));
  } finally { await c.f.db.close(); }
});
