// The scripted provider can call a hidden tool. Check the actual offered
// schemas alongside the accepted receipts on a disposable campaign.
import test from "node:test";
import assert from "node:assert/strict";
import { fightParty } from "./fight-feel-1-fixture.mjs";
import { compactToolset, singlePages } from "../src/lib/gameplay/dm-loop/compact-single.ts";
import { dmLoopToolset } from "../src/lib/gameplay/dm-loop/loop.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const select = singlePages(dmLoopToolset);
const full = compactToolset(dmLoopToolset);
const call = (name, args) => ({ name, arguments: args });
const fight = (action, args) => call("combat", { action, ...args });
const finish = call("finish_turn", { sceneKinds: ["combat"], spotlight: [], playerMoment: false });
const names = tools => tools.map(t => t.name);
const receipt = (name, ok) => ({ call: { name }, result: { ok } });

test("combat prefetch is limited to the original declaration until an explicit read succeeds", () => {
  const quiet = select(false, []), basic = select(true, []);
  for (const input of ["I watch.", "I don't attack.", "Если он отступит, не нападаю.", "Атакую ли я первым?", "I strike if he attacks."]) {
    assert.equal(select(false, [], input), quiet);
  }
  for (const input of ["I take cover.", "I strike.", "Не передаю ключ.", "Can I give her my key?", "I pass.", "I give up.", "Передаю ход."]) {
    assert.equal(select(true, [], input), basic);
  }
  const opening = select(false, [], "I attack the sentry.");
  assert.equal(select(false, [], "Вступаю в бой."), opening);
  const gear = select(true, [], "Передаю Таму ключ.");
  assert.equal(select(true, [], "I step closer and lend Tam the key."), gear);
  for (const provider of ["anthropic", "openai"]) {
    assert.deepEqual(names(gear[provider]).filter(name => !names(basic[provider]).includes(name)), ["item"]);
    assert.ok(names(opening[provider]).includes("upsert_character"));
    const combat = menu => menu[provider].find(tool => tool.name === "combat");
    assert.deepEqual(combat(opening), combat(full));
    assert.deepEqual(combat(gear), combat(basic));
    assert.ok(!names(quiet[provider]).includes("combat"));
    for (const menu of [opening, gear]) {
      assert.equal(menu.tools, dmLoopToolset.tools);
      assert.ok(JSON.stringify(menu[provider]).length < JSON.stringify(full[provider]).length);
    }
  }
  for (const [active, input, page] of [[true, "I hand Tam the key.", gear], [false, "Атакую стражника.", opening]]) {
    assert.equal(select(active, [receipt("query_state", false), receipt("finish_turn", false)], input), page);
    assert.deepEqual(select(active, [receipt("query_state", true)], input), full);
  }
});

test("a nine-request battle closes before forced wrap-up, keeping a handoff and choices through retry", async t => {
  const c = await fightParty();
  t.after(() => c.f.db.close());
  const pin = (await c.deps(null)).pin;
  const deps = { pin: async claim => ({ ...await pin(claim), compactSingle: true }) };
  const token = "Blue token";
  const opening = await c.turn("I start a fight with the sentry.", [{ text: "The sentry steps forward.", toolCalls: [
    call("item", { action: "create", name: token, category: "misc", quantity: 1, ownerRef: c.hero }),
    call("upsert_character", { localKey: "sentry", name: "Sentry", kind: "npc", hp: 25, maxHp: 25, present: true, description: "At the gate." }),
    fight("start", { summary: "At the gate", rules: true, grid: { cols: 12, rows: 8 },
      placements: [{ actorRef: c.hero, x: 1, y: 2, initiative: 18 }, { actorRef: c.tam, x: 1, y: 3, initiative: 8 }, { actorRef: "Sentry", x: 2, y: 2, initiative: 12 }],
      hp: [{ actorRef: "Sentry", current: 25, max: 25, ac: 15, kind: "guard", cr: "1/4" }] }),
    finish,
  ] }], { deps });
  const check = async played => {
    const row = await c.row(played.input.operationId);
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    assert.ok(row.checkpoint.dmLoop.receipts.every(r => r.result.ok), JSON.stringify(row.checkpoint.dmLoop.receipts.map(r => r.result.reason)));
    assert.equal(row.narration, played.result.narration);
    return row.checkpoint.dmLoop;
  };
  await check(opening);
  assert.equal(opening.model.requests.length, 1);
  const schema = opening.model.requests[0].toolset.openai.find(tool => tool.name === "combat")?.parameters;
  assert.ok(schema?.properties.action.enum.includes("start"));
  const owners = async () => (await c.state()).items.filter(i => i.name === token).map(i => [i.owner_entity_id, i.quantity]);
  const play = () => c.f.runtime(c.cid, "play");
  const next = fight("next_turn");
  const attack = (actorRef, targetRef) => fight("attack", { actorRef, targetRef, attackBonus: 2, damage: "1d6", ac: 15, reason: "Spear" });
  const offset = c.live.length;
  const turn = await c.turn("I hand Tam the blue token and strike the sentry. Tam circles and attacks.", [
    { toolCalls: [call("item", { action: "transfer", itemRef: token, ownerRef: c.tam })] },
    { toolCalls: [attack(c.hero, "Sentry")] },
    { text: "Tam pockets the token. You miss the Sentry.", toolCalls: [next] },
    { toolCalls: [attack("Sentry", c.hero)] },
    { failBefore: "transport" },
    { text: "The Sentry misses you.", toolCalls: [next] },
    { toolCalls: [fight("move", { actorRef: c.tam, x: 2, y: 3 })] },
    { toolCalls: [attack(c.tam, "Sentry")] },
    { toolCalls: [next] },
    { text: "Tam misses the Sentry.", toolCalls: [finish] },
  ], { deps, dice: [1, 1, 1] });
  assert.equal(turn.result.status, "failed");
  const checkpoint = (await c.row(turn.input.operationId)).checkpoint.dmLoop;
  assert.equal(checkpoint.requests, 4);
  assert.equal(checkpoint.receipts.length, 4);
  assert.deepEqual(await owners(), [[c.hero, 1]]);
  const resumed = await c.retry(turn);
  const done = await check(resumed);
  assert.equal(done.pin.compactSingle, true);
  assert.equal(done.pin.limits.modelRequestsPerTurn, 10);
  assert.equal(done.requests, 9);
  assert.equal(done.receipts.at(-1).call.name, "finish_turn");
  assert.deepEqual(done.receipts.slice(0, 4).map(r => r.id), checkpoint.receipts.map(r => r.id));
  assert.equal(done.receipts.filter(r => r.call.name === "item").length, 1);
  assert.equal(done.receipts.filter(r => r.call.name === "query_state").length, 0);
  assert.deepEqual(done.receipts.filter(r => r.call.arguments.action === "attack").map(r => r.result.value.attacks[0].hit), [false, false, false]);
  assert.deepEqual(await owners(), [[c.tam, 1]]);
  const page = select(true, [], turn.input.input);
  for (const request of turn.model.requests) {
    assert.deepEqual(request.toolset.openai, page.openai);
    assert.ok(names(request.toolset.openai).includes("item"));
  }
  const state = await play();
  assert.equal(state.encounters.find(e => e.status === "active").round, 2);
  assert.equal(state.participants.find(p => p.public_resources.active).entity_id, c.hero);
  assert.equal(state.turns.find(r => r.id === turn.input.operationId).narration, resumed.result.narration);
  assert.equal(c.live.slice(offset).filter(e => e.type === "text").map(e => e.text).join("").trim(), resumed.result.narration);
  // Try to answer a newly offered choice, attack and skip initiative before
  // the player can reply. The same operation resumes after a dropped call.
  const offer = await c.turn("I hold my ground.", [
    { toolCalls: [next, fight("move", { actorRef: "Sentry", x: 5, y: 2 }),
      fight("reaction", { targetRef: c.hero, trigger: "Sentry breaks away", options: ["Strike", "Let him go"] }), next] },
    { failBefore: "transport" },
    { toolCalls: [fight("reaction", { resolved: true }), next,
      fight("attack", { actorRef: "Sentry", targetRef: c.hero, attackBonus: 2, ranged: true, damage: "1d6", ac: 15, reason: "Sling" })] },
    { text: "The Sentry breaks away.", toolCalls: [finish] },
  ], { deps });
  assert.equal(offer.result.status, "failed");
  const prompt = await c.retry(offer);
  assert.equal(prompt.result.status, "committed");
  const gate = (await c.row(prompt.input.operationId)).checkpoint.dmLoop;
  assert.deepEqual(gate.receipts.map(r => r.result.ok), [true, true, true, false, false, false, false, true]);
  for (const denied of gate.receipts.slice(3, 7)) assert.match(denied.result.reason, /^\[player-choice\]/);
  assert.equal((await play()).participants.find(p => p.public_resources.active).public_name, "Sentry");
  assert.ok(!names(prompt.model.requests[0].toolset.openai).includes("item"));
  const active = async () => (await play()).encounters.find(e => e.status === "active");
  assert.deepEqual((await active()).public_field.pendingReaction.options, ["Strike", "Let him go"]);
  const decline = await c.turn("I let him go.", [
    { toolCalls: [fight("reaction", { resolved: true }), next, next] },
    { text: "He reaches the gate.", toolCalls: [finish] },
  ], { deps });
  await check(decline);
  assert.equal((await active()).public_field.pendingReaction, null);
  assert.equal((await play()).participants.find(p => p.public_resources.active).entity_id, c.hero);
  assert.deepEqual(await owners(), [[c.tam, 1]]);

  // The split runtime must respect the same boundary even when bookkeeping
  // happens after every word of the scene has already been delivered.
  const input = await c.input("I wait by the gate.");
  const line = "The Sentry aims a sling in your direction.";
  const writer = createScriptedDmModel([{ text: line + "\n<ledger>combat: sling in flight</ledger>" }]);
  const keeper = createScriptedDmModel([{ toolCalls: [next,
    fight("reaction", { targetRef: c.hero, trigger: "Sling in flight", options: ["Block", "Dodge"] }), next, finish] }]);
  const split = await runTwoPassTurn(input, { ...await c.deps(writer),
    bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper } });
  assert.equal(split.status, "committed", JSON.stringify(c.errors));
  assert.equal(split.narration, line);
  const rows = (await c.row(input.operationId)).checkpoint.dmLoop.receipts;
  assert.deepEqual(rows.map(r => r.result.ok), [true, true, false, true]);
  assert.match(rows[2].result.reason, /^\[player-choice\]/);
  assert.deepEqual((await active()).public_field.pendingReaction.options, ["Block", "Dodge"]);
  assert.equal((await play()).participants.find(p => p.public_resources.active).public_name, "Sentry");
});
