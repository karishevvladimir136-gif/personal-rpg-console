// PLAY_4_FIXES_2 Part 1 item 4 (docs/stages/PLAY_4_FIXES_2.md): the purse on the screen. PLAYTEST_MODEL_1, synthetic:
// turn 26 — «I set two shillings on the counter, keeping the eight pennies back for bread. "Two shillings against the
// Patient Ann, Master Pell."» — the card said «−2 shillings (…)» and no balance; turn 34 — «I count two coppers into his
// palm. "Now. You've kept your word so far, Nell."» — the journal said «You owe him two pennies when you come back».
import test from "node:test";
import assert from "node:assert/strict";
import { statedPayment } from "../src/lib/gameplay/dm-loop/stated-payment.ts";

const FINISH = { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } };
const PEOPLE = [{ id: "nell", name: "Nell Ashby" }, { id: "pell", name: "Osric Pell" }, { id: "dunne", name: "Dunne Harrow" }];
const pay = (text, language = "en", people = PEOPLE, currencies = ["shillings", "pennies"]) => statedPayment(text, { language, currencies, people, partyIds: ["dunne"] });

test("item 4: the player's own deed is a payment — the amount, the coin of the campaign, the person paid; an offer, a kept coin and speech are not", () => {
  const t34 = pay(`I count two coppers into his palm. "Now. You've kept your word so far, Nell." Then I go back to Dunne and lift my end of the pole. "Have you any coin on you, Dunne? I've seven pennies left for the both of us."`);
  assert.deepEqual({ ...t34, phrase: undefined }, { amount: 2, coin: "coppers", currency: "pennies", toId: "nell", toName: "Nell Ashby", phrase: undefined });
  const t26 = pay(`I set two shillings on the counter, keeping the eight pennies back for bread. "Two shillings against the Patient Ann, Master Pell. Write it, and I'll have the receipt."`);
  assert.equal(t26.amount, 2);
  assert.equal(t26.currency, "shillings");
  assert.equal(t26.toId, "pell");
  // Turn 6: a single penny pressed into a hand.
  assert.equal(pay(`I press a copper penny into his hand. "Done, Nell. Mind the Patient Ann for me."`).amount, 1);
  // Not payments: an offer, a promise, a question, a coin kept, a sum said aloud, no coin of the campaign.
  for (const line of [`"I'll pay you two pennies when I'm back, Nell."`, `I offer Nell two pennies to watch the boat.`, `I'll give him two pennies later.`,
    `Would you take two pennies, Nell?`, `I keep two pennies back for bread.`, `I count my coin: seven pennies left.`, `"Two shillings against the Patient Ann," I say.`,
    `I give Nell two apples.`, `I set two candles on the counter.`]) assert.equal(pay(line), null, line);
  // No person named: a spend from the purse, nobody's.
  assert.equal(pay(`I drop three pennies in the ferryman's bowl.`).toId, null);
  // Two strangers named: nobody chosen.
  assert.equal(pay(`I pay four pennies. "For you, Nell, and you, Master Pell."`).toId, null);
  // Russian.
  const ru = pay("Отсчитываю ему в ладонь два медяка. «Сейчас. Ты держишь слово, Нелл».", "ru", [{ id: "nell", name: "Нелл Эшби" }], ["пенни", "шиллинги"]);
  assert.deepEqual([ru.amount, ru.currency, ru.toId], [2, "пенни", "nell"]);
  assert.equal(pay("Я предлагаю Нелл два медяка.", "ru", [{ id: "nell", name: "Нелл Эшби" }], ["пенни"]), null);
  // A campaign with no money on record: nothing to pay from.
  assert.equal(pay("I pay two pennies.", "en", PEOPLE, []), null);
});

test("item 4 in the DM loop: turn 34 — the server pays Nell before the DM's first word, the card shows the purse after it, the DM is told; a second record of it is refused. Turn 26 — the DM's spend shows the balance", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign({ language: "en" });
  try {
    // The purse as the playtest had it at turn 26: 2 shillings 9 pennies.
    await c.f.query("update public.rpg_entities set resources = resources || '{\"currency_shillings\": 2, \"currency_pennies\": 9}'::jsonb, revision = revision + 1 where id = $1", [c.hero]);
    const met = await c.turn("I go to the Office counter.", [{ text: "Pell is at the counter; Nell splices a line on the steps. ", toolCalls: [
      { name: "upsert_character", arguments: { name: "Osric Pell", kind: "npc", present: true, localKey: "pell" } },
      { name: "upsert_character", arguments: { name: "Nell Ashby", kind: "npc", present: true, localKey: "nell" } }, FINISH] }]);
    assert.equal(met.result.status, "committed", JSON.stringify(c.errors));

    // Turn 26: the DM records the spend itself (no person paid by name in the call) — the card line carries the purse after it.
    const t26 = await c.turn(`I set two shillings on the counter, keeping the eight pennies back for bread.`, [{ text: "Pell takes the coins into a drawer. ", toolCalls: [FINISH] }]);
    assert.equal(t26.result.status, "committed", JSON.stringify(c.errors));
    let receipts = (await c.row(t26.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts[0].call.id, "stated-payment");
    assert.equal(receipts[0].result.player, "−2 shillings (paid as the player wrote it: «I set two shillings on the counter, keeping the eight pennies back for bread.») · Purse: 9 pennies");
    assert.match(JSON.stringify(t26.model.requests[0].messages[0]), /Paid as the player wrote it \(the server applied it before you\)/);

    // A DM's own spend also shows the balance (the playtest's turn 26 card line, with the purse added).
    const spend = await c.turn("I buy bread.", [{ text: "The baker wraps a loaf. ", toolCalls: [
      { name: "money", arguments: { action: "spend", fromRef: c.hero, amount: 1, currency: "pennies", reason: "a loaf of bread" } }, FINISH] }]);
    receipts = (await c.row(spend.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts.find((r) => r.call.name === "money").result.player, "−1 penny (a loaf of bread) · Purse: 8 pennies");

    // Turn 34: the payment the player wrote is paid to Nell before the DM narrates; the DM's own record of it is refused.
    const t34 = await c.turn(`I count two coppers into his palm. "Now. You've kept your word so far, Nell." Then I go back to Dunne. "Have you any coin on you? I've six pennies left for the both of us."`,
      [{ text: "Nell closes his hand on the coins. ", toolCalls: [
        { name: "money", arguments: { action: "transfer", fromRef: c.hero, toRef: "Nell Ashby", amount: 2, currency: "pennies" } }, FINISH] }]);
    assert.equal(t34.result.status, "committed", JSON.stringify(c.errors));
    receipts = (await c.row(t34.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts[0].call.id, "stated-payment");
    assert.equal(receipts[0].result.player, "−2 pennies → Nell Ashby · Purse: 6 pennies");
    const twice = receipts.find((r) => r.call.name === "money" && r.call.id !== "stated-payment");
    assert.equal(twice.result.ok, false);
    assert.match(twice.result.reason, /Already paid: the server paid this as the player wrote it/);
    const opening = t34.model.requests[0].messages[0];
    assert.match(JSON.stringify(opening), /It is paid now: tell it as paid; never record it again, and never as a debt/);
    const dump = await c.dump();
    const rows = dump.entities.map((row) => (typeof row === "string" ? JSON.parse(row) : row));
    const hero = rows.find((row) => row.id === c.hero), nell = rows.find((row) => row.name === "Nell Ashby");
    assert.equal(hero.resources.currency_pennies, 6);
    assert.equal(nell.resources.currency_pennies, 2);

    // A payment past the purse is not made; the DM hears why.
    const broke = await c.turn("I pay Nell twenty shillings.", [{ text: "Nell laughs. ", toolCalls: [FINISH] }]);
    receipts = (await c.row(broke.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts[0].result.ok, false);
    assert.match(JSON.stringify(broke.model.requests[0].messages[0]), /the payment did not go through: Not enough shillings/);
  } finally { await c.f.db.close(); }
});

// The playtest ran on the owner's split (the writer and the bookkeeper): the same server steps run there.
test("items 4 and 5 on the writer and bookkeeper split: turn 34's payment is paid before the writer's first word; the bookkeeper's second record is refused; a named person on record joins the map", async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const { runTwoPassTurn } = await import("../src/lib/gameplay/dm-loop/two-pass/index.ts");
  const { createScriptedDmModel } = await import("../src/lib/gameplay/dm-loop/scripted-model.ts");
  const c = await loopCampaign({ language: "en" });
  try {
    await c.f.query("update public.rpg_entities set resources = resources || '{\"currency_pennies\": 8}'::jsonb, revision = revision + 1 where id = $1", [c.hero]);
    const met = await c.turn("I walk down to the steps.", [{ text: "Nell splices a line on the steps. ", toolCalls: [
      { name: "upsert_character", arguments: { name: "Nell Ashby", kind: "npc", present: true, localKey: "nell" } },
      { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false,
        inSight: [{ name: "the black lighter", kind: "boat", bearing: "n 100", moving: false }] } }] }]);
    assert.equal(met.result.status, "committed", JSON.stringify(c.errors));
    const writer = createScriptedDmModel([{ text: "Nell closes his hand on the coins and nods. The black lighter still lies off the wharf, her lamp dark.\n\n<ledger>\ntime: 1 minute\n</ledger>" }],
      { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [
      { name: "money", arguments: { action: "transfer", fromRef: c.hero, toRef: "Nell Ashby", amount: 2, currency: "pennies" } },
      { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false,
        inSight: [{ name: "the black lighter", kind: "boat", bearing: "n 110", moving: true }] } }] }],
      { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer, { rollCheck: noCheckSplit });
    const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
    const input = await c.input(`I count two coppers into his palm. "Now. You've kept your word so far, Nell."`);
    const result = await runTwoPassTurn(input, deps);
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(receipts[0].call.id, "stated-payment");
    assert.equal(receipts[0].result.player, "−2 pennies → Nell Ashby · Purse: 6 pennies");
    assert.match(JSON.stringify(writer.requests[0].messages[0]), /Paid as the player wrote it \(the server applied it before you\)/);
    const twice = receipts.find((r) => r.call.name === "money" && r.call.id !== "stated-payment");
    assert.equal(twice.result.ok, false, "the bookkeeper's record of the same payment");
    const rows = (await c.dump()).entities.map((row) => (typeof row === "string" ? JSON.parse(row) : row));
    assert.equal(rows.find((row) => row.id === c.hero).resources.currency_pennies, 6);
    const sight = result.inSight ?? [];
    const lighter = sight.find((thing) => thing.name === "the black lighter");
    assert.deepEqual([lighter.bearing, !!lighter.moving], [{ direction: "n", feet: 100 }, false], "a moored boat stays where it was and is not moving");
    assert.ok(sight.some((thing) => thing.name === "Nell Ashby"), "Nell, named in the scene, is on the map");
  } finally { await c.f.db.close(); }
});
const noCheckSplit = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
