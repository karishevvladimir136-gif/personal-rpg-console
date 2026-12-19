import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { guardTime, guardCommitment, guardPayment, guardItem } from "../src/lib/gameplay/dm-loop/player-agency.ts";

const request = (input, receipts = [], checks = []) => ({ input: { input, mode: "game" }, receipts, checks });
const shadow = { minutesAdvanced: 0, hero: () => ({ id: "hero" }) };
const move = (input, checks = []) => guardTime(shadow, request(input, [], checks), "move_party", 3);
const refusal = /player-choice/;

test("A question, refusal or unresolved condition does not authorize travel", () => {
  for (const line of ["Прошу Раю оспорить мой вывод. Что я упустила?", "I ask Raya to come over.",
    "I stay here.", "Я не ухожу.", "«Если я сейчас уйду, что ты будешь делать?»",
    'I ask her, "Can I walk inside?"', "If the gate is open, I go inside.", "Если будет безопасно, я иду к мосту."])
    assert.throws(() => move(line), refusal, line);
  for (const line of ["Иду обратно к Рае и прошу ее высказаться.", "I walk to Raya and ask for her opinion.",
    "I ask her to wait, then walk back.", "Я ухожу с причала одна. Не беру новых поручений и не сажусь на паром.",
    "I walk to the pier and ask if I can buy a ticket.", "Иду к кассе. Спрашиваю, если я вернусь, будет ли рейс?",
    "I follow the trail.", "We run to the gate. What do we see?", "Я выйду через окно."])
    assert.doesNotThrow(() => move(line), line);
  const check = { success: true, visibility: "player", actorId: "hero" };
  const line = "If I succeed, I enter the tower.";
  for (const diff of [{ success: false }, { visibility: "private" }, { actorId: "npc" }])
    assert.throws(() => move(line, [{ ...check, ...diff }]), refusal);
  move(line, [check]);
  assert.throws(() => move("If Raya agrees, I enter the tower.", [check]), refusal);
});

test("Time: independent observation, inclusive limits, explicit refusals, and interrupted waits", () => {
  move("We take the quay watch together.");
  for (const text of ["I watch the quay.", "Watch for the ferry.", "For ten minutes we watch the boat."])
    assert.throws(() => move(text), refusal);
  const travel = { call: { name: "move_party" }, result: { ok: true, value: { minutes: 4 } } };
  const at = { ...shadow, minutesAdvanced: 4 };
  const watch = request("Иду на самый дальний конец причала. Пятнадцать минут остаюсь там одна и смотрю на берег.", [travel]);
  guardTime(at, watch, "advance_time", 15);
  assert.throws(() => guardTime(at, watch, "advance_time", 16), /15 min remain/);
  const both = request("I spend ten minutes in total including the walk.", [travel]);
  guardTime(at, both, "advance_time", 6);
  assert.throws(() => guardTime(at, both, "move_party", 7), /6 min remain/);
  assert.throws(() => guardTime(at, request("Без ожидания."), "rest", 60), refusal);
  const pause = { call: { name: "advance_time" }, result: { ok: true, value: { minutes: 4, pause: { signs: ["bell"] } } } };
  assert.throws(() => guardTime(at, request("I wait ten minutes.", [pause]), "advance_time", 6), refusal);
});

test("Explicit refusals are scoped to the relevant action", () => {
  for (const s of ["Пока ничего не плачу.", "I won’t pay.", "How much for a ticket?", "Спрашиваю цену."])
    assert.throws(() => guardPayment(request(s)), refusal);
  for (const s of ["Я не обещаю.", "I promise nothing."]) {
    assert.throws(() => guardCommitment(request(s), "promise"), refusal);
    guardCommitment(request(s), "quest");
  }
  for (const s of ["Не беру новых поручений.", "I decline the job."]) {
    assert.throws(() => guardCommitment(request(s), "quest"), refusal);
    guardCommitment(request(s), "thread");
  }
  assert.throws(() => guardCommitment(request("I don't borrow money."), "debt"), refusal);
  assert.throws(() => guardItem(request("Не пью зелье."), "consume", "зелье"), refusal);
  assert.throws(() => guardItem(request("I keep the key."), "transfer", "brass key"), refusal);
  const mixed = request("I don't hand over the key. I give her the rope.");
  assert.throws(() => guardItem(mixed, "transfer", "brass key"), refusal);
  guardItem(mixed, "transfer", "rope");
  assert.throws(() => guardItem(request("I lend her the rope."), "transfer", "rope"), /temporary loan/);
  guardItem(request("I lend her the rope."), "lend", "rope");
});

const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["conversation"], spotlight: [], playerMoment: false });
const check = async (c, turn) => {
  const row = await c.row(turn.input.operationId);
  assert.equal(turn.result.status, "committed", JSON.stringify([c.errors, row.checkpoint.dmLoop?.receipts]));
  assert.equal(row.narration, turn.result.narration);
  return row.checkpoint.dmLoop.receipts;
};

for (const split of [false, true]) test("Ferry decision 31: the party stays put, accepted actions survive and the public correction survives reload, " + (split ? "split" : "single"), async () => {
  const c = await loopCampaign({ language: "ru", instructions: "ru" });
  try {
    const place = call("upsert_place", { localKey: "pier", name: "Причал", status: "known" });
    await check(c, await c.turn("Осматриваюсь.", [{ text: "Причал далеко.", toolCalls: [place, finish] }]));
    const before = await c.state();
    const action = "Прошу Раю оспорить мой вывод. Что я упустила?";
    const input = await c.input(action);
    const tale = "За три минуты ты возвращаешься к сходням.";
    const calls = [call("move_party", { placeRef: "Причал", minutes: 3 }),
      call("quest", { action: "create", kind: "thread", title: "Трос" }), finish];
    const writer = createScriptedDmModel([{ text: tale + "<ledger>Переход на причал. След — трос.</ledger>" }]);
    const keeper = createScriptedDmModel([{ toolCalls: calls }]);
    const start = c.live.length;
    const turn = split ? { input, result: await runTwoPassTurn(input, {
      ...await c.deps(writer), bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper },
    }) } : await c.turn(action, [{ text: tale, toolCalls: calls }], { input });
    const rows = await check(c, turn);
    assert.match(rows[0].result.reason, refusal);
    assert.deepEqual(rows.map(r => r.result.ok), [false, true, true]);
    assert.equal((split ? keeper : turn.model).requests.length, 1);
    assert.equal(c.live.slice(start).filter(e => e.type === "text").map(e => e.text).join("").trim(), tale);
    assert.deepEqual(turn.result.outOfGame, ["Герой остался на прежнем месте. Переход не состоялся."]);
    const loaded = (await c.f.runtime(c.cid, "play")).turns.find(t => t.id === input.operationId);
    assert.deepEqual(loaded.outOfGame, turn.result.outOfGame);
    const state = await c.state();
    assert.equal(state.publicState.current_location_id, before.publicState.current_location_id);
    assert.equal(state.runtime.world_minutes, before.runtime.world_minutes);
    assert.ok(state.quests.some(q => q.title === "Трос"));
    assert.equal(state.locations.find(p => p.name === "Причал").status, "known");
    await c.f.saves(c.cid, "policy", await c.f.command(c.cid, { policy: { autosave: "turn", retention: 15, loadMode: "unrestricted" } }));
    const { saveId } = await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Before travel" }));
    const travel = await c.turn("Иду на причал и прошу Раю оспорить мой вывод.", [{ text: "Рая у сходней.", toolCalls: [calls[0], finish] }]);
    assert.ok((await check(c, travel)).every(r => r.result.ok));
    assert.equal((await c.state()).runtime.world_minutes, Number(before.runtime.world_minutes) + 3);
    await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId, label: "Before travel", recovery: false }));
    const restored = await c.state();
    assert.deepEqual(restored.publicState, state.publicState);
    assert.equal(restored.runtime.world_minutes, state.runtime.world_minutes);
    assert.deepEqual(restored.quests, state.quests);
    const reread = (await c.f.runtime(c.cid, "play")).turns.find(t => t.id === input.operationId);
    assert.deepEqual(reread.outOfGame, loaded.outOfGame);
  } finally { await c.f.db.close(); }
});

test("Declining a job, payment and key transfer protects the real wallet, journal and inventory", async () => {
  const c = await loopCampaign();
  try {
    await c.f.query("update public.rpg_entities set resources = resources || '{\"currency_pennies\": 9}'::jsonb, revision = revision + 1 where id = $1", [c.hero]);
    await check(c, await c.turn("I meet Ada.", [{ text: "Ada turns up.", toolCalls: [
      call("upsert_character", { localKey: "ada", name: "Ada", kind: "npc", present: true }),
      call("item", { action: "create", category: "misc", quantity: 1, name: "brass key", ownerRef: c.hero }), finish] }]));
    const action = "I decline the job. I do not pay. I do not give Ada the key. I promise nothing.";
    const turn = await c.turn(action, [{ text: "Ada waits.", toolCalls: [
      call("quest", { action: "create", title: "Repair the ferry" }),
      call("quest", { action: "create", title: "Escort Ada", kind: "promise" }),
      call("item", { action: "transfer", itemRef: "brass key", ownerRef: "Ada" }),
      call("money", { action: "spend", currency: "pennies", fromRef: c.hero, amount: 3 }),
      call("money", { action: "transfer", currency: "pennies", fromRef: c.hero, toRef: "Ada", amount: 3 }),
      call("money", { action: "grant", currency: "pennies", toRef: "Ada", amount: 1, reason: "Refund" }), finish] }]);
    const rows = await check(c, turn);
    assert.deepEqual(rows.map(r => r.result.ok), [false, false, false, false, false, true, true]);
    for (const r of rows.slice(0, 5)) assert.match(r.result.reason, refusal);
    const s = await c.state();
    assert.equal(s.entities.find(e => e.id === c.hero).resources.currency_pennies, 9);
    assert.equal(s.entities.find(e => e.name === "Ada").resources.currency_pennies, 1);
    assert.equal(s.items.find(i => i.name === "brass key").owner_entity_id, c.hero);
    assert.ok(!s.quests.some(q => q.title === "Escort Ada" || q.title === "Repair the ferry"));
  } finally { await c.f.db.close(); }
});

test("An interrupted wait cannot silently spend the remaining seven minutes on reconnect", async () => {
  const c = await loopCampaign();
  try {
    const privatePlan = call("note_world", { kind: "fact", operation: "set", key: "plan_launch", value: "Private launch",
      warning: "A bell rings", warningInMinutes: 3, dueInMinutes: 20, consequence: "Off to the island" });
    await check(c, await c.turn("I stand by the ferry.", [{ text: "The sky darkens.", toolCalls: [privatePlan, finish] }]));
    const before = await c.state();
    const wait = minutes => call("advance_time", { minutes, reason: "By the water" });
    const attempt = await c.turn("I wait exactly ten minutes.", [
      { toolCalls: [wait(10)] }, { failBefore: "transport" },
      { text: "Three minutes in, a bell rings.", toolCalls: [wait(7), finish] }]);
    assert.equal(attempt.result.status, "failed");
    const resumed = await c.retry(attempt);
    const rows = await check(c, resumed);
    assert.deepEqual(rows.map(r => r.result.ok), [true, false, true]);
    assert.equal(rows[0].result.value.minutes, 3);
    assert.equal(rows[0].result.value.pause.remainingMinutes, 7);
    assert.deepEqual(rows[0].result.value.pause.signs, ["A bell rings"]);
    assert.match(rows[1].result.reason, refusal);
    const state = await c.state();
    assert.equal(Number(state.runtime.world_minutes) - Number(before.runtime.world_minutes), 3);
    assert.doesNotMatch(JSON.stringify(state.scenes), /Private launch|Off to the island|player-choice/);
    const approved = await c.turn("I wait the remaining seven minutes.", [{ text: "The bell is still.", toolCalls: [wait(7), finish] }]);
    assert.ok((await check(c, approved)).every(r => r.result.ok));
    assert.equal(Number((await c.state()).runtime.world_minutes) - Number(before.runtime.world_minutes), 10);
  } finally { await c.f.db.close(); }
});
