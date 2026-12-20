import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { example } from "../scripts/eval/play-9-player.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], spotlight: [], playerMoment: false });
const wait = minutes => call("advance_time", { minutes, reason: "Ожидание на площади" });
const move = placeRef => call("move_party", { minutes: 1, placeRef });

for (const split of [false, true]) test("A confirmed breakfast survives the skip · " + (split ? "two passes" : "Compact, retry and rewind"), async t => {
  const c = await loopCampaign({ example, language: "ru", instructions: "ru", startMinutes: 1260 });
  t.after(() => c.f.db.close());
  const { f, cid } = c;
  const start = await c.state();
  const home = start.publicState.current_location_id;
  const nika = start.entities.find(e => e.name === "Ника").id;
  const create = call("quest", { action: "create", kind: "promise", title: "Завтрак с Никой",
    counterpartRef: nika, locationRefs: [home], dueInMinutes: split ? 30 : 600, appointmentLeadMinutes: 10 });
  const setup = await c.turn("Договариваюсь с Никой о завтраке в весовой.", [
    { text: "Ника соглашается.", toolCalls: [create, finish] }]);
  assert.equal(setup.result.status, "committed", JSON.stringify(c.errors));
  const rows = (await c.row(setup.input.operationId)).checkpoint.dmLoop.receipts;
  assert.ok(rows[0].result.ok, JSON.stringify(rows));
  const go = await c.turn("Иду на площадь.", [{ text: "Ты на площади.", toolCalls: [
    call("upsert_place", { localKey: "hill", name: "Площадь", status: "known" }), move("hill"), finish] }]);
  assert.equal(go.result.status, "committed");
  const away = (await c.state()).publicState.current_location_id;
  assert.notEqual(away, home);
  const save = await f.saves(cid, "create", await f.command(cid, { kind: "manual", name: "Before wait" }));
  // The long route uses the actual Play 9 minute boundaries with an explicitly accepted meeting.
  const input = await c.input("Хочу пропустить это время до заседания. Если случится что-то важное, остановлюсь.");
  const text = "По камням стучат колёса телеги. Скоро завтрак.";
  const before = c.live.length;
  let result;
  if (split) {
    const writer = createScriptedDmModel([{ text: text + "<ledger>До выхода 19 минут.</ledger>" }]);
    const keeper = createScriptedDmModel([{ toolCalls: [wait(50), finish] }]);
    result = await runTwoPassTurn(input, { ...await c.deps(writer),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper } });
  } else {
    const pin = (await c.deps(null)).pin;
    const attempt = await c.turn(input.input, [{ toolCalls: [wait(3524)] }, { failBefore: "transport" },
      { text, toolCalls: [wait(2935), move(home), finish] }], { input, deps: {
        pin: async claim => ({ ...await pin(claim), compactSingle: true }) } });
    assert.equal(attempt.result.status, "failed");
    assert.equal(Number((await c.state()).runtime.world_minutes), 1261);
    result = (await c.retry(attempt)).result;
  }
  assert.equal(result.status, "committed", JSON.stringify(c.errors));
  const saved = await c.row(input.operationId);
  const { receipts, meta } = saved.checkpoint.dmLoop;
  assert.equal(receipts[0].result.value?.minutes, split ? 19 : 589, JSON.stringify(receipts));
  assert.equal(receipts[0].result.value.pause.remainingMinutes, split ? 31 : 2935);
  assert.match(meta.outOfGame.join(" "), /Завтрак с Никой.*Старая весовая.*10 мин/);
  assert.equal(saved.narration.trim(), text);
  assert.equal(result.narration.trim(), text);
  assert.equal(c.live.slice(before).filter(e => e.type === "text").map(e => e.text).join("").trim(), text);
  const after = await c.state();
  assert.equal(Number(after.runtime.world_minutes), split ? 1280 : 1850);
  assert.equal(after.publicState.current_location_id, away);
  assert.equal(after.quests.find(q => q.title === "Завтрак с Никой").status, "open");
  if (split) return;
  assert.deepEqual(receipts.map(r => r.result.ok), [true, false, false, true]);
  const more = await c.turn("Жду дальше.", [{ text: "Проходит четверть часа.", toolCalls: [wait(15), finish] }]);
  assert.equal(more.result.status, "committed");
  assert.equal(Number((await c.state()).runtime.world_minutes), 1865);
  await f.saves(cid, "load", await f.command(cid, { saveId: save.saveId, label: "Before wait", recovery: false }));
  const waiver = await c.turn("Пропускаю завтрак и жду.", [
    { text: "На площади собираются люди.", toolCalls: [wait(3524), finish] }]);
  assert.equal(waiver.result.status, "committed", JSON.stringify(c.errors));
  const restored = await c.state();
  assert.equal(Number(restored.runtime.world_minutes), 4785);
  assert.equal(restored.publicState.current_location_id, away);
  assert.equal(restored.quests.find(q => q.title === "Завтрак с Никой").status, "open");
});
