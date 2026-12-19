import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { runtimeFixture } from "./phase2-runtime-fixtures.mjs";
import { example, nextLine } from "../scripts/eval/play-9-player.mjs";
import { ShadowState } from "../src/lib/gameplay/dm-loop/shadow.ts";
import { reviewBeforeFinish } from "../src/lib/gameplay/dm-loop/turn-review.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { directSpeaker } from "../src/lib/gameplay/dm-loop/speaker-view.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const call = (name, args) => ({ name, arguments: args });
const move = placeRef => call("move_party", { placeRef, minutes: 5 });
const finish = call("finish_turn", { sceneKinds: ["exploration"], playerMoment: false, spotlight: [] });
const arrival = "Ника сидит за столом спиной к двери. Она складывает столбик чисел и вполголоса считает: «Три, четыре…»";

test("only an unambiguous local appearance after accepted travel gets one private question", () => {
  const { source, input } = runtimeFixture();
  const actor = { ...source.snapshot.entities[0], id: "nika", kind: "npc", name: "Ника" };
  source.snapshot.entities.push(actor);
  source.snapshot.publicState.current_location_id = "home";
  const shadow = new ShadowState(source, input.operationId);
  const moved = { call: move("home"), result: { ok: true, value: { placeId: "home" } } };
  const check = (text, receipts = [moved]) => reviewBeforeFinish(shadow, arrival, text, receipts, true);
  const review = check(arrival);
  assert.match(review, /Проверь.+upsert_character.+nika.+present":true/);
  assert.equal(shadow.isPresent(actor.id), false);
  assert.equal(check(arrival, []), null);
  assert.equal(check(arrival, [{ ...moved, result: { ok: false } }]), null);
  assert.equal(check(arrival, [moved, moved]), null);
  assert.equal(check(arrival, [{ ...moved, result: { ok: true, value: { placeId: "elsewhere" } } }]), null);
  assert.match(reviewBeforeFinish(shadow, "I borrow a mirror.", arrival + " Nika lends you the mirror.", [moved], false), /temporary loan/);
  assert.equal(check(arrival, [moved, { call: finish, result: { ok: false, reason: review } }]), null);
  assert.equal(check(arrival, [moved, { call: call("upsert_character", { ref: actor.id, present: false }),
    result: { ok: true, value: { id: actor.id, present: false } } }]), null);
  for (const line of ["Здесь пусто.", "Ника здесь?", "Ника сидит за столом?", "Если Ника сидит за столом, ты её увидишь.",
    "На фото Ника сидит за столом.", "Ника сидит за столом в соседнем городе.", "Ника сидела за столом.",
    "Ника не сидит за столом.", "«Смотри. Ника сидит за столом. Видишь?»", "— Смотри. Ника сидит за столом.",
    "Ника сидит за столом. Потом она уходит.", "Ника сидит за столом. Вера стоит у окна.", "Вероника сидит за столом."])
    assert.equal(check(line), null, line);
  shadow.snapshot.entities.push({ ...actor, id: "other", name: "Ника Лис" });
  assert.equal(check(arrival), null);
  shadow.snapshot.entities.pop();
  shadow.runtime.configuration.presentEntityIds.push(actor.id);
  assert.equal(check(arrival), null);
  shadow.runtime.configuration.presentEntityIds.pop();
  shadow.entity(actor.id).name = "Nika";
  const english = text => reviewBeforeFinish(shadow, "I return.", text, [moved], false);
  assert.match(english("The door opens. Nika is sitting at the table."), /Check whether Nika.+upsert_character/);
  for (const line of ["Nika sits here?", "Nika sat here.", "Nika stands by the door if she can.", "Nika sits here. She leaves.",
    "Nika stands by the door on the screen.", "He says “Nika sits here.”", "Nika is not sitting at the table."])
    assert.equal(english(line), null, line);
});

for (const split of [false, true]) test("Play 9 · an accepted presence correction restores only the listener's memory · " +
  (split ? "split" : "compact retry"), async t => {
  const c = await loopCampaign({ example, language: "ru", instructions: "ru" });
  t.after(() => c.f.db.close());
  const { f, cid } = c;
  const start = await c.state();
  const home = start.publicState.current_location_id;
  const nika = start.entities.find(e => e.name === "Ника").id;
  const meaning = "Вишня была отлита из старой пряжки.";
  const setup = await c.turn("Объясняю сестре, откуда вишня.", [{ text: "Ника кивает.", toolCalls: [
    call("upsert_character", { ref: nika, present: true }),
    call("note_character", { actorRef: nika, episodes: [{ via: "heard", meaning, cue: "медная вишня" }] }), finish,
  ] }]);
  assert.equal(setup.result.status, "committed");
  const leave = await c.turn("Иду на рынок.", [{ text: "Над прилавками висят фонари.", toolCalls: [
    call("upsert_place", { localKey: "market", name: "Рынок", status: "known" }), move("market"), finish,
  ] }]);
  assert.equal(leave.result.status, "committed");
  const away = await c.state();
  assert.ok(!away.runtime.configuration.presentEntityIds.includes(nika));
  const input = await c.input(nextLine(100));
  const correction = call("upsert_character", { ref: nika, present: true });
  const before = c.live.length;
  let result;
  if (split) {
    const writer = createScriptedDmModel([{ text: arrival + "<ledger>Возвращение в весовую.</ledger>" }]);
    // The split runtime requires a scene fold before it reviews an arrival.
    const fold = call("note_world", { kind: "fact", operation: "set", key: "fold",
      value: "Лида идёт с рынка в старую весовую. ".repeat(16).trim() });
    const keeper = createScriptedDmModel([{ toolCalls: [move(home), fold, finish] }, { toolCalls: [correction, finish] }]);
    result = await runTwoPassTurn(input, { ...await c.deps(writer),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper } });
  } else {
    const pin = (await c.deps(null)).pin;
    const attempt = await c.turn(input.input, [{ text: arrival, toolCalls: [move(home), finish] },
      { failBefore: "transport" }, { toolCalls: [correction, finish] }],
    { input, deps: { pin: async claim => ({ ...await pin(claim), compactSingle: true }) } });
    assert.equal(attempt.result.status, "failed");
    assert.equal((await c.state()).publicState.current_location_id, away.publicState.current_location_id);
    result = (await c.retry(attempt)).result;
  }
  assert.equal(result.status, "committed", JSON.stringify(c.errors));
  const row = await c.row(input.operationId);
  const { receipts } = row.checkpoint.dmLoop;
  assert.deepEqual(receipts.map(r => [r.call.name, r.result.ok]),
    [["move_party", true], ...(split ? [["note_world", true]] : []), ["finish_turn", false],
      ["upsert_character", true], ["finish_turn", true]]);
  assert.match(receipts.at(-3).result.reason, /turn-review.+upsert_character/);
  assert.equal(receipts.at(-2).result.value.id, nika);
  assert.equal(receipts.at(-2).result.value.present, true);
  assert.equal(row.narration.trim(), arrival);
  assert.equal(result.narration.trim(), arrival);
  assert.equal(c.live.slice(before).filter(e => e.type === "text").map(e => e.text).join("").trim(), arrival);
  const save = await f.saves(cid, "create", await f.command(cid, { kind: "manual", name: "Home" }));
  await c.turn("Иду на рынок.", [{ text: "На рынке пусто.", toolCalls: [move(away.publicState.current_location_id), finish] }]);
  assert.ok(!(await c.state()).runtime.configuration.presentEntityIds.includes(nika));
  await f.saves(cid, "load", await f.command(cid, { saveId: save.saveId, label: "Home", recovery: false }));
  const restored = await c.state();
  assert.ok(restored.runtime.configuration.presentEntityIds.includes(nika));
  assert.equal(restored.publicState.current_location_id, home);
  assert.equal(restored.dmState.npc["character_" + nika], away.dmState.npc["character_" + nika]);
  const visitor = await c.turn("Открываю дверь.", [{ text: "Входит Иво.", toolCalls: [
    call("upsert_character", { localKey: "ivo", kind: "npc", name: "Иво", present: true }), finish,
  ] }]);
  assert.equal(visitor.result.status, "committed");
  const ask = await c.turn(nextLine(102), [{ text: "Она поднимает глаза.", toolCalls: [finish] }]);
  assert.equal(ask.result.status, "committed");
  const { source } = await c.row(ask.input.operationId);
  source.snapshot.scenes = [];
  source.runtime.turns = [];
  source.runtime.conversations = [];
  assert.equal(directSpeaker(source, ask.input), nika);
  const outsider = { ...ask.input, input: "Иво, почему мне была так дорога медная вишня?" };
  assert.equal(directSpeaker(source, outsider), source.snapshot.entities.find(e => e.name === "Иво").id);
  for (const mode of [{ role: "writer" }, { role: "dm", compactSingle: true }]) {
    const prompt = input => buildDmLoopContext(source, input, mode).system.map(b => b.text).join("\n");
    assert.match(prompt(ask.input), /из старой пряжки/);
    assert.doesNotMatch(prompt(outsider), /из старой пряжки/);
  }
});
