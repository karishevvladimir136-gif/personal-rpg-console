// From the repository root, run node --experimental-transform-types scripts/eval/second-shift-choice.mjs
// Single-loop companion to second-shift-paired.mjs. All dialogue, costs and tool requests are scripted.
// The final reply is selected from Orin's actual prompt card, never from the branch name or the global transcript.
import assert from "node:assert/strict";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { secondShift } from "../../src/lib/adventures/second-shift.ts";

const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], playerMoment: false, spotlight: [] });
const move = placeRef => call("move_party", { placeRef, minutes: 1 });
const present = value => call("upsert_character", { ref: "Orin", present: value });
const heard = meaning => call("note_character", { actorRef: "Orin", episodes: [{ via: "heard", meaning }] });
const terms = "The surveyor knows my price. Eight coins a head.";
const reports = {
  name: ["I tell Orin that Daro Vale answered and asked for his little boy.", "Daro Vale asked for me as a child.", "“My father still thinks I’m six.” Orin traces the name on the brass."],
  count: ["I tell Orin twenty-three voices answered. I leave the names out.", "The surveyor counted twenty-three replies.", "“Twenty-three, you said. Did any of them give a name?”"],
  silence: ["I keep the replies to myself.", null, "“I can spare you a dry coat.” Orin holds out his own."],
};
const example = {
  world: { title: secondShift.en.title, premise: "A mining town above a flooded gallery." },
  name: "Wren", description: "I survey the old works.", caps: [], limits: [], item: null,
  adventure: secondShift.en.premise, location: "Mine gate", npc: "Orin",
  situation: "The foreman starts the pump.", narration: "Six lamps burn above a brass memorial. A wire taps against it.",
};
const c = await loopCampaign({ example });
const { f, cid } = c;
const save = async name => (await f.saves(cid, "create", await f.command(cid, { kind: "manual", name }))).saveId;
const load = async saveId => f.saves(cid, "load", await f.command(cid, { saveId, label: "Mine gate", recovery: false }));
const read = async () => {
  const s = await c.state();
  const hero = s.entities.find(e => e.id === c.hero);
  const quest = s.quests.find(q => q.title === "Bring Nia out");
  const card = JSON.parse(s.dmState.npc?.["character_" + c.npc] ?? "{}");
  const location = s.locations.find(p => p.id === s.publicState.current_location_id);
  const fuel = s.items.filter(i => i.owner_entity_id === c.hero && i.name === "Pump fuel").reduce((n, i) => n + i.quantity, 0);
  return { nia: s.entities.some(e => e.name === "Nia"), coins: hero.resources.currency_coins ?? 0, minutes: s.runtime.world_minutes, place: location.name, fuel,
    paidBy: quest.reward_operation_id, job: quest.status, episodes: card.episodes ?? [] };
};
async function play(player, text, calls = [], { refused = false, responder } = {}) {
  const start = c.live.length;
  const turn = await c.turn(player, responder ? [] : [{ text, toolCalls: [...calls, finish] }],
    { autoContinue: false, deps: responder ? { model: () => responder } : {} });
  const row = await c.row(turn.input.operationId);
  const failed = row.checkpoint.dmLoop.receipts.filter(r => !r.result.ok);
  assert.equal(turn.result.status, "committed", JSON.stringify([c.errors, failed]));
  assert.deepEqual(failed.map(r => r.call.name), refused ? ["note_character"] : []);
  if (refused) assert.match(failed[0].result.reason, /not present/);
  const view = await f.runtime(cid, "play");
  const saved = view.turns.find(t => t.id === turn.input.operationId);
  const stream = c.live.slice(start).filter(e => e.type === "text").map(e => e.text).join("").trim();
  assert.deepEqual([stream, saved.narration, row.narration], [text, text, text]);
  const visible = JSON.stringify([turn.result, c.live.slice(start), view, await f.saves(cid, "campaign")]);
  for (const hidden of [terms, "HEARD_FROM_AFAR", reports.name[1], reports.count[1]]) assert.ok(!visible.includes(hidden));
  return saved;
}

// A deterministic test reader of the real page. The player and the DM know all the names in every branch.
function reader() {
  const scripted = createScriptedDmModel();
  return { ...scripted, stream(request) {
    const card = request.system.flatMap(b => b.text.split("\n")).find(line => line.startsWith("- Orin ") && line.includes("model:"));
    assert.ok(card?.includes(terms));
    const answers = Object.values(reports).filter(([, fact]) => fact && card.includes(fact));
    assert.ok(answers.length <= 1);
    scripted.prepare([{ text: (answers[0] ?? reports.silence)[2], toolCalls: [finish] }]);
    return scripted.stream(request);
  } };
}

try {
  await play("I ask the price and trace the tapping wire.",
    "“Eight coins for each one.” Orin hands you two tins of fuel. The wire leads to the old intake.",
    [call("upsert_place", { localKey: "intake", name: "Old intake", status: "known" }),
      call("upsert_place", { localKey: "hut", name: "Hut", status: "known" }),
      present(true), heard(terms),
      call("quest", { action: "create", localKey: "rescue", title: "Bring Nia out", description: "Rescue Nia.",
        issuerRef: c.npc, reward: { currency: "coins", amount: 8 } }),
      call("item", { action: "create", localKey: "fuel", name: "Pump fuel", ownerRef: c.hero, quantity: 2, category: "consumable" })]);
  const questRef = (await c.state()).quests.find(q => q.title === "Bring Nia out").id;
  await play("I take a rubbing of the names and go alone to the intake.",
    "The pipe bends out of earshot of the gate.", [move("Old intake"), present(false)]);
  const roll = await play("Before the rescue I call the roll through the pipe.",
    "Twenty-three replies. Daro Vale speaks first. “Will you send my little boy Orin home before dark?”",
    [heard("HEARD_FROM_AFAR")], { refused: true });
  await play("I return alone to Orin.", "All six lamps are still burning.", [move("Mine gate"), present(true)]);
  const fork = await save("Before I speak");
  const initial = await read();
  assert.deepEqual(initial.episodes.map(e => e.meaning), [terms]);
  assert.deepEqual([initial.job, initial.fuel, initial.paidBy, initial.nia], ["open", 2, null, false]);
  const branches = [];
  for (const choice of ["name", "count", "silence", "leave"]) {
    await load(fork);
    assert.deepEqual(await read(), initial);
    const rescue = choice !== "leave";
    const [message, fact, answer] = reports[rescue ? choice : "silence"];
    const told = await play(message, "Orin checks the pump gauge.", fact ? [heard(fact)] : []);
    const witness = (await read()).episodes;
    assert.deepEqual(witness.map(e => e.meaning), fact ? [terms, fact] : [terms]);
    if (fact) {
      assert.equal(witness[1].via, "heard");
      assert.equal(witness[1].evidence.id, told.narrationSceneId);
      assert.notEqual(witness[1].evidence.id, roll.narrationSceneId);
    }
    let payment = null;
    if (rescue) {
      payment = (await play("I spend one tin to lift Nia by the drain and collect my eight coins.",
        "Nia grips the rail. Her lamp goes dark. Orin pays you eight coins.",
        [call("upsert_character", { localKey: "nia", kind: "npc", name: "Nia", present: true }),
          call("item", { action: "consume", itemRef: "Pump fuel", quantity: 1 }),
          call("advance_time", { minutes: 2, reason: "Lift Nia" }),
          call("quest", { action: "complete", questRef }), call("quest", { action: "claim_reward", questRef })])).id;
    }
    await play(rescue ? "I decline the next rescue and go to the hut." : "I decline the rescue and go to the hut.", "Rain drums on the hut roof.", [move("Hut"), present(false)]);
    const away = await save("Hut " + choice);
    const before = await read();
    assert.equal(before.place, "Hut");
    await load(away);
    assert.deepEqual(await read(), before);
    await play("I go back to the gate.", "Orin lays down his wrench.", [move("Mine gate"), present(true)]);
    const reply = await play("I sit beside Orin and wait for him to speak.", answer, [], { responder: reader() });
    const end = await read();
    assert.deepEqual(end.episodes, witness);
    assert.equal(end.paidBy, payment);
    assert.equal(end.nia, rescue);
    const result = { coins: end.coins - initial.coins, minutes: end.minutes - initial.minutes, fuel: end.fuel, job: end.job };
    assert.deepEqual(result, rescue ? { coins: 8, minutes: 4, fuel: 1, job: "complete" } : { coins: 0, minutes: 2, fuel: 2, job: "open" });
    assert.equal(end.place, initial.place);
    assert.equal(told.input, message);
    branches.push({ choice, player: told.input, rescued: end.nia, reply: reply.narration, ...result });
  }
  console.log(JSON.stringify({
    scope: "Disposable PGlite, scripted DM. The reader chooses authored lines using only Orin's card. Minutes and coins are changes since returning from roll call. Fuel is the balance.",
    discovery: roll.narration, branches, checks: { absentWitnessRejected: true, evidenceBoundToReport: true, restoreMatched: true, streamMatched: true, privateMarkersAbsent: true, rewardAndTimeMatched: true },
  }, null, 2));
} finally {
  await f.db.close();
}

