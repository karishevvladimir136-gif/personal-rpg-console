// PLAY_4_FIXES_2 Part 1 item 6 (docs/stages/PLAY_4_FIXES_2.md): the companion's numbers from the wizard. PLAYTEST_MODEL_1
// (synthetic): Dunne Harrow — «HP 22, AC 13, cudgel +4 (1d6+2)» in the hero's text — became an NPC with 8 HP.
import test from "node:test";
import assert from "node:assert/strict";
import { companionLine, companionNumbers, companionOf, withCompanionLine } from "../src/lib/adventures/wizard-companion.ts";

const DUNNE = { name: "Dunne Harrow", role: "a retired river-marine, Wenna's bodyguard", numbers: "HP 22, AC 13, cudgel +4 (1d6+2)" };
const FINISH = { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } };

test("item 6: the wizard's companion block is one fixed line of the hero's text, read back with its numbers", () => {
  const line = companionLine(DUNNE, "en");
  assert.equal(line, "Companion: Dunne Harrow — a retired river-marine, Wenna's bodyguard. Numbers: HP 22, AC 13, cudgel +4 (1d6+2).");
  const text = withCompanionLine("Wenna Corr, a lighter-pilot. AC 15.", line);
  assert.deepEqual(companionOf(text), DUNNE);
  // Written again: replaced, never twice.
  const again = withCompanionLine(text, companionLine({ ...DUNNE, numbers: null }, "en"));
  assert.equal(again.match(/Companion:/g).length, 1);
  assert.deepEqual(companionOf(again), { ...DUNNE, numbers: null });
  assert.match(again, /Numbers: as the DM sees fit\.$/);
  assert.equal(companionLine({ name: " ", role: "x", numbers: null }, "en"), null, "no name, no companion");
  assert.equal(companionOf("Wenna Corr. Her companion Dunne has HP 22."), null, "only the wizard's own line counts");
  // The numbers.
  assert.deepEqual(companionNumbers(DUNNE.numbers), { hp: 22, armorClass: 13, attacks: ["cudgel +4 (1d6+2)"] });
  assert.deepEqual(companionNumbers("Хиты 18; КД 12; короткий меч +3 (1к6+1); лук +3 (1к8+1)"), { hp: 18, armorClass: 12, attacks: ["короткий меч +3 (1к6+1)", "лук +3 (1к8+1)"] });
  assert.deepEqual(companionNumbers(null), { hp: null, armorClass: null, attacks: [] });
  // Russian.
  const ru = companionLine({ name: "Данн", role: "телохранитель", numbers: null }, "ru");
  assert.equal(ru, "Спутник: Данн — телохранитель. Числа: на усмотрение ведущего.");
  assert.deepEqual(companionOf(ru), { name: "Данн", role: "телохранитель", numbers: null });
});

test("item 6 in the DM loop: the first turn writes the wizard's companion to the record — in the party, HP 22, AC 13, the cudgel — once; an NPC of that name made by the opening becomes the companion", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign({ language: "en" });
  try {
    // The opening made Dunne an NPC with 8 HP (the playtest's record); the hero's text carries the wizard's line.
    const made = await c.turn("I look round.", [{ text: "Dunne waits by the door. ", toolCalls: [
      { name: "upsert_character", arguments: { name: "Dunne Harrow", kind: "npc", present: true, hp: 8, maxHp: 8 } }, FINISH] }]);
    assert.equal(made.result.status, "committed", JSON.stringify(c.errors));
    // (That turn found no companion line: nothing applied.)
    assert.ok(!(await c.row(made.input.operationId)).checkpoint.dmLoop.receipts.some((r) => r.call.id === "wizard-companion"));
    await c.f.query("update public.rpg_entities set details = details || $2, revision = revision + 1 where id = $1", [c.hero, `\n\n${companionLine(DUNNE, "en")}`]);

    const first = await c.turn("I nod to Dunne and we go out.", [{ text: "Dunne follows. ", toolCalls: [FINISH] }]);
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(first.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts[0].call.id, "wizard-companion");
    assert.ok(receipts[0].result.ok, JSON.stringify(receipts[0].result));
    assert.match(JSON.stringify(first.model.requests[0].messages[0]), /now on record, in the party: Dunne Harrow \(HP 22\/22, AC 13, cudgel \+4 \(1d6\+2\)\)\. These are their numbers/);
    const state = await c.state();
    const dunne = state.entities.filter((row) => row.name === "Dunne Harrow");
    assert.equal(dunne.length, 1, "the opening's NPC is the companion, not a second Dunne");
    assert.deepEqual([dunne[0].kind, dunne[0].hp, dunne[0].max_hp], ["companion", 22, 22]);
    assert.ok(state.runtime.configuration.controlledEntityIds.includes(dunne[0].id), "in the party");
    const sheet = (await c.f.one("select character_sheet from public.rpg_entities where id = $1", [dunne[0].id])).character_sheet;
    assert.equal(sheet.armorClass, 13);
    assert.deepEqual(sheet.attacks, ["cudgel +4 (1d6+2)"]);

    // Once a campaign: the next turn applies nothing.
    const next = await c.turn("We walk on.", [{ text: "The wharf is quiet. ", toolCalls: [FINISH] }]);
    assert.ok(!(await c.row(next.input.operationId)).checkpoint.dmLoop.receipts.some((r) => r.call.id === "wizard-companion"));
    assert.doesNotMatch(JSON.stringify(next.model.requests[0].messages[0]), /campaign wizard/);
  } finally { await c.f.db.close(); }
});

test("item 6 in the DM loop: «as the DM sees fit» — the companion joins with no numbers, and the DM is told the numbers are its to set", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign({ language: "en" });
  try {
    await c.f.query("update public.rpg_entities set details = details || $2, revision = revision + 1 where id = $1", [c.hero, `\n\n${companionLine({ ...DUNNE, numbers: null }, "en")}`]);
    const first = await c.turn("We set out.", [{ text: "The road is wet. ", toolCalls: [FINISH] }]);
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    const state = await c.state();
    const dunne = state.entities.find((row) => row.name === "Dunne Harrow");
    assert.deepEqual([dunne.kind, dunne.hp], ["companion", null]);
    assert.match(JSON.stringify(first.model.requests[0].messages[0]), /Their numbers are yours to set: give them with upsert_character/);
  } finally { await c.f.db.close(); }
});
