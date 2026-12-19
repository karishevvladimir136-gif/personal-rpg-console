// node scripts/eval/long-return.mjs [--quick]
// Scripted decisions, real PGlite. Both plans predate the fork.
// The renderer at the end receives only the local arrival receipt.
import assert from "node:assert/strict";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { buildDmLoopContext } from "../../src/lib/gameplay/dm-loop/context.ts";
import { pinDmLoopModel } from "../../src/lib/production/dm-loop-pin.ts";
import { turnProfile, turnSelection } from "../../src/lib/production/compact-astra.ts";

const end = process.argv.includes("--quick") ? 17 : 100;
const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], playerMoment: false, spotlight: [] });
const move = placeRef => call("move_party", { placeRef, minutes: 2 });
const plan = (key, data) => call("note_world", { kind: "fact", key, operation: "set", ...data });
const courier = "За оградой сохнут синие куртки почтовой бригады.";
const market = "Под навесом стоят ящики с грушами. Сквозь щели лезут осы.";
const privateFact = "Шифр ночного склада";
const story = "вместо сдачи за первое плавание";
const things = ["Северный буй", "Западная мель", "Каменная гряда", "Заросли ивы", "Старая дамба"];
const example = {
  world: { title: "River survey", premise: "A ferry accepts fruit and mail twice a day." },
  name: "Вера", description: "Механик и картограф", caps: [], limits: [], item: null, npc: "Рая",
  adventure: "Замеры реки перед ярмаркой", location: "Переправа",
  situation: "У трапа Рая ждёт опоздавшие обозы.", narration: "На рейде виден чужой буксир.",
};
const c = await loopCampaign({ example, language: "ru", instructions: "ru", startMinutes: 480 });
const { f, cid } = c;
const save = async name => (await f.saves(cid, "create", await f.command(cid, { kind: "manual", name }))).saveId;
const load = async saveId => f.saves(cid, "load", await f.command(cid, { saveId, label: "Река", recovery: false }));
const current = await c.settings.read();
const pin = async claim => turnProfile(await pinDmLoopModel(c.profileRpc, {
  ownerId: c.owner, campaignId: cid, operationId: claim.lease.operationId, timeline: await f.fence(cid),
}, async () => ({ policy: null, dmTurn: turnSelection(current, true) })), current, false);
let count = 0;
// Give a fresh scripted speaker only the perceptible details, after movement.
// The fixture author chose both signs as externally visible in this scene.
// The speaker cannot read the player's choice, tool keys or expected answer.
const describe = signs => ["У трапа звенит цепь.", ...signs].join(" ");
async function play(input, text, ...commands) {
  const from = c.live.length;
  const arriving = text === null;
  const model = createScriptedDmModel(arriving ? [{ toolCalls: commands }] : [{ text, toolCalls: [...commands, finish] }]);
  const streamRound = model.stream;
  if (arriving) model.stream = request => {
    if (model.requests.length === 1) {
      const message = request.messages.at(-1);
      assert.equal(message.role, "tool_results");
      const landed = JSON.parse(message.results[0].output);
      assert.ok(landed.ok && landed.localTraces.length);
      text = describe(landed.localTraces.map(t => t.sign).sort());
      model.prepare([{ text, toolCalls: [finish] }]);
    }
    return streamRound(request);
  };
  const step = await c.turn(input, [], { deps: { pin, model: () => model } });
  const record = await c.row(step.input.operationId);
  const loop = record.checkpoint?.dmLoop;
  assert.equal(step.result.status, "committed", JSON.stringify({ count, failure: record.failure, errors: c.errors, input }));
  assert.equal(loop.pin.modelId, "gpt-6.3-astra");
  assert.equal(loop.pin.compactSingle, true);
  assert.equal(loop.pin.effort, "low");
  assert.equal(model.requests[0].maxOutputTokens, 3000);
  if (arriving) assert.equal(model.requests.length, 2);
  const refused = loop.receipts.filter(r => !r.result.ok);
  assert.deepEqual(refused, [], input + JSON.stringify(refused));
  const stream = c.live.slice(from).filter(e => e.type === "text").map(e => e.text).join("").trim();
  assert.deepEqual([stream, step.result.narration.trim(), record.narration.trim()], [text, text, text]);
  assert.ok(!stream.includes(privateFact));
  count++;
  return { receipts: loop.receipts, visible: record.narration.trim() };
}
const observe = n => play("Наблюдаю 5 минут. Сверяю глубину у метки " + n + ".",
  things[n % things.length] + ". Отметка " + n + " на рейке чуть выше воды.",
  call("advance_time", { minutes: 5, reason: "Промер" }));
const results = [];
try {
  const home = (await c.state()).publicState.current_location_id;
  const active = present => call("upsert_character", { ref: "Рая", present });
  await play("Знакомлюсь с кассиром.", "Семён поднимает ставню. Рая у сходней.",
    active(true), call("upsert_character", { localKey: "cash", kind: "npc", name: "Семён", present: true }),
    call("item", { action: "create", name: "медная чайка", category: "misc", ownerRef: c.hero }));
  await play("Смотрю в карту.", "Отсюда две минуты до отмели.",
    call("upsert_place", { localKey: "spit", name: "Отмель", status: "rumored" }));
  await play("Жду, пока Семён уйдёт.", "Семён заходит в кассу.", call("upsert_character", { ref: "Семён", present: false }));
  await play("Дарю Рае мою медную чайку. «Это тебе, насовсем. Она у меня вместо сдачи за первое плавание».",
    "Рая прикалывает значок к воротнику.", call("item", { action: "transfer", ownerRef: "Рая", itemRef: "медная чайка" }));
  for (let i = 5; i < 9; i++) await observe(i);
  await play("Проверяю расписание.", "Почтари едут с севера, садоводы с юга. Обе дороги завалены ветками.",
    plan("plan_mail", { actorRef: "world", value: privateFact, dueInMinutes: 10, consequence: "Почтари добрались.", returnSign: courier }),
    plan("plan_fruit", { actorRef: "world", value: "Разобрать ветки", dueInMinutes: 14, consequence: "Садоводы добрались.", returnSign: market }));
  const checkpoint = await save("Две дороги");
  const baseline = await c.dump();
  for (const [choice, stop, expect] of [
    ["Перенаправляю почтарей в город.", "plan_mail", [market]],
    ["Оставляю оба обоза на прежних маршрутах.", null, [market, courier]],
    ["Перенаправляю садоводов в город.", "plan_fruit", [courier]],
  ]) {
    await load(checkpoint);
    assert.deepEqual(await c.dump(), baseline);
    await play(choice, "Диспетчер сворачивает карту.", ...(stop ? [plan(stop, { planStatus: "dropped" })] : []));
    await play("Иду на отмель.", "Сапоги вязнут в иле.", active(false), move("Отмель"));
    for (let i = 12; i < end; i++) await observe(i);
    const arrival = await play("Возвращаюсь на переправу.", null, move(home), active(true));
    const signs = arrival.receipts[0].result.value.localTraces.map(t => t.sign).sort();
    assert.deepEqual(signs, expect.sort());
    assert.equal(arrival.visible, describe(expect));
    const after = await save("Снова дома");
    await load(after);
    const state = await c.state();
    const gull = state.items.filter(item => item.name === "медная чайка");
    assert.deepEqual(gull.map(i => i.owner_entity_id), [c.npc]);
    assert.equal(state.runtime.world_minutes, 504 + 5 * (end - 12));
    const source = (await f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner,cid])).r;
    const input = await c.input("Рая, откуда у тебя медная чайка?");
    for (const compactSingle of [true, false]) {
      const blocks = buildDmLoopContext(source, input, { compactSingle }).system.filter(b => !b.story);
      const dossier = blocks.map(b => b.text).join(" ");
      assert.ok(dossier.includes(story), "missing gift after reload");
      assert.ok(!dossier.includes(privateFact), "private plan leaked after arrival");
      for (const detail of [market, courier]) assert.equal(dossier.includes(detail), expect.includes(detail));
    }
    const clerk = state.entities.find(e => e.name === "Семён");
    assert.ok(!String(state.dmState.npc?.["character_" + clerk.id]).includes(story));
    results.push({ choice, minute: state.runtime.world_minutes, signs, visible: arrival.visible });
    console.error("Verified return", results.length, "after", end, "decisions");
  }
  assert.equal(new Set(results.map(r => r.signs.join())).size, 3);
  console.log(JSON.stringify({ mode: "scripted", turn: end, committed: count, results }, null, 2));
} finally { await f.db.close(); }
