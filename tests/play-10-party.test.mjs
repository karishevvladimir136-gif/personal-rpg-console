import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setup, examples } from "./universal-bootstrap-fixture.mjs";
import { attachLoop } from "./dm-loop-fixture.mjs";
import { heroReviewForCommit, initialHeroReview } from "../src/lib/adventures/hero-draft.ts";
import { wizardAdventurePremise } from "../src/lib/adventures/wizard-text.ts";
import { ebbKey } from "../src/lib/adventures/ebb-key.ts";
import { ebbDraft } from "../src/lib/adventures/ebb-key-draft.ts";
import { ebbInvitation, ebbParty } from "../src/lib/adventures/ebb-party.ts";
import { detectRulesSystem } from "../src/lib/rulesets/rules-system.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], playerMoment: false, spotlight: [] });

for (const language of ["ru", "en"]) {
  const offer = ebbKey[language];
  const party = ebbParty(language);
  const adventure = wizardAdventurePremise(offer.premise, offer.companions, language);
  test("The Ebb Key · custom worlds, heroes and adventures keep the regular provider · " + language, () => {
    const ticket = { kind: "creation", profile: { modelId: "fake" }, context: { language },
      input: { language, name: offer.name, description: offer.description }, world: { ...offer.world, packVersionIds: [] } };
    assert.equal(detectRulesSystem(offer.world.premise)?.choice, "dnd5e");
    assert.equal(ebbDraft({ ...ticket, world: { ...ticket.world, packVersionIds: ["custom"] } }), null);
    assert.equal(ebbDraft({ ...ticket, world: { ...ticket.world, premise: "Elsewhere." } }), null);
    assert.equal(ebbDraft({ ...ticket, input: { ...ticket.input, description: "My own description" } }), null);
    assert.equal(ebbDraft({ ...ticket, kind: "opening", context: { language, adventure: { premise: offer.premise } } }), null);
    assert.equal(ebbInvitation(adventure + " More."), undefined);
  });

  test("The Ebb Key · reviewed draft, opening, party and persistent spell slots · " + language, async t => {
    const f = await setup({ ...examples.fantasy, ...offer, adventure }, language, Infinity);
    t.after(() => f.db.close());
    const draft = await f.service.perform({ action: "creation.propose", input: f.input });
    assert.equal(draft.proposal.schemaVersion, 3);
    assert.equal(draft.proposal.sheet.level, 3);
    assert.equal(draft.proposal.mechanics.hp, 28);
    assert.equal(draft.usage.inputTokens, 0);
    const review = heroReviewForCommit(initialHeroReview(f.input, draft.proposal));
    const created = await f.service.perform({ action: "creation.commit", input: { requestId: randomUUID(), draftId: draft.draftId, review } });
    f.cid = created.campaignId;
    f.hero = created.heroId;
    await f.startOpening();
    assert.equal(f.calls, 0);
    assert.equal(f.openingDraft.proposal.narration, offer.narration);
    const c = await attachLoop(f);
    const before = await c.state();
    const ids = party.map(member => before.entities.find(e => e.name === member.name).id);
    const input = await c.input(language === "ru" ? "Слушаю." : "I listen.");
    let result;
    if (language === "ru") {
      const writer = createScriptedDmModel([{ text: "Из-за решётки слышен шорох.<ledger>Прислушались.</ledger>" }]);
      const fold = call("note_world", { kind: "fact", operation: "set", key: "fold",
        value: "В весовой слышен шорох за решёткой. ".repeat(15).trim() });
      const keeper = createScriptedDmModel([{ toolCalls: [fold, finish] }]);
      result = await runTwoPassTurn(input, { ...await c.deps(writer),
        bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper } });
    } else {
      const attempt = await c.turn(input.input, [{ failBefore: "transport" }, { text: "A rustle behind the grate.", toolCalls: [finish] }], { input });
      assert.equal(attempt.result.status, "failed");
      assert.deepEqual((await c.state()).entities, before.entities);
      result = (await c.retry(attempt)).result;
    }
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(input.operationId)).checkpoint.dmLoop.receipts.filter(r => r.call.id.startsWith("ebb-key-"));
    assert.equal(receipts.length, 7);
    for (const row of receipts) assert.equal(row.result.ok, true, row.result.reason);
    const state = await c.state();
    assert.deepEqual(new Set(state.runtime.configuration.controlledEntityIds), new Set([c.hero, ...ids]));
    for (const [i, member] of party.entries()) {
      const actor = state.entities.find(row => row.id === ids[i]);
      assert.equal(actor.kind, "companion");
      assert.equal(actor.hp, member.hp);
      const { character_sheet: sheet } = await f.one("select character_sheet from public.rpg_entities where id=$1", [actor.id]);
      assert.equal(sheet.armorClass, member.sheet.armorClass);
      assert.ok(sheet.skills.includes(member.sheet.skills[0]));
      for (const spell of member.sheet.spells) assert.ok(sheet.spells.some(s => s.name === spell.name && s.prepared));
      for (const gear of member.gear) assert.equal(state.items.filter(row => row.owner_entity_id === actor.id && row.name === gear.name).length, 1);
    }
    const spend = call("resource", { actorRef: ids[2], resource: "spell_slots_1", delta: -1,
      spell: party[2].sheet.spells[1].name, reason: "Healing" });
    const spent = await c.turn(language === "ru" ? "Прошу помощи." : "I ask for help.",
      [{ text: language === "ru" ? "Тёплая ладонь." : "A palm warms.", toolCalls: [spend, finish] }]);
    assert.equal(spent.result.status, "committed");
    const next = await c.turn(input.input, [{ text: language === "ru" ? "Тихо." : "Quiet.", toolCalls: [finish] }]);
    assert.equal(next.result.status, "committed");
    const after = await c.state();
    assert.equal(after.entities.find(row => row.id === ids[2]).resources.spell_slots_1, 3);
    assert.equal(after.entities.find(row => row.id === ids[1]).resources.spell_slots_1, 4);
    assert.equal(after.entities.find(row => row.id === ids[1]).resources.spell_slots_2, 2);
  });
}
