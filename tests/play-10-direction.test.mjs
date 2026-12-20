import test from "node:test";
import assert from "node:assert/strict";
import { runtimeFixture } from "./phase2-runtime-fixtures.mjs";
import { sceneDirection } from "../src/lib/gameplay/dm-loop/scene-direction.ts";
import { varietyHint } from "../src/lib/gameplay/dm-loop/turn-card.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { estimateTokens } from "../src/lib/gameplay/dm-loop/tokens.ts";

function table() {
  const { source, input } = runtimeFixture();
  const say = (text, ru = false) => sceneDirection(source, { ...input, input: text }, ru);
  const append = (props = {}) => source.runtime.turns.push({
    id: String(source.runtime.turns.length), status: "committed", mode: "game", campaign_id: input.campaignId,
    input: "I ask again.", narration: "Are you sure?", sceneKinds: ["conversation"], ...props,
  });
  return { source, input, say, append };
}

test("A real outcome can breathe, a clash can be signaled and an explicit pause or goodbye stands", () => {
  const { say, append, source } = table();
  assert.equal(say("Я не прощаюсь.", true), "");
  assert.equal(say("I don’t say goodbye."), "");
  assert.equal(say("I do not stay silent."), "");
  append({ nextTension: "tense" });
  append({ nextTension: "calm" });
  assert.match(say("Look around."), /outcome land/);
  append({ nextTension: "climax" });
  assert.match(say("Look around."), /warning/);
  assert.match(say("Минуту слушаю город. Никуда не ухожу.", true), /тишину/);
  assert.match(say("Когда пора, прощаюсь с косой.", true), /не означает переход/);
  assert.match(say("I say goodbye."), /does not move/);
  assert.equal(say("I attack."), "");
  source.runtime.encounters.push({ status: "active" });
  assert.equal(say("I trust her."), "");
});

test("No mandatory twist or genre change. A stalled exchange yields the missing condition", () => {
  const { say, append, source } = table();
  for (let i = 0; i < 200; i++) append({ sceneKinds: ["quiet"] });
  assert.equal(varietyHint(source, null), null);
  assert.equal(say("I open the door."), "");
  append(); append(); append();
  assert.doesNotMatch(varietyHint(source, null).line, /combat|travel/);
  assert.match(say("I ask again."), /missing condition/);
  assert.match(say("Слушаю обе стороны.", true), /третий путь/);
  assert.match(say("Can I trust her?"), /motive, opportunity and a tell/);
  assert.match(say("I wait until morning."), /invitation alone/);
  assert.match(say("Ник, давай завтра позавтракаем у весов.", true), /согласие/);
  append({ choice: { options: ["yes","no"] } });
  assert.equal(say("I ask again."), "");
});

test("Only a locally linked choice opens a callback and the direction carries no hidden or untrusted text", () => {
  const { source, input, say } = table();
  const ask = "What changed?";
  source.snapshot.publicState.current_location_id = "mint";
  source.snapshot.quests.push({ campaign_id: input.campaignId, title: "SECRET", status: "complete", detail: { locationIds: ["pier"] } });
  assert.equal(say(ask), "");
  source.snapshot.quests[0].detail.locationIds = ["mint"];
  assert.match(say(ask), /recorded choice/);
  assert.doesNotMatch(say(ask), /SECRET/);
  assert.match(say("Молчу.", true), /тишину/);
  source.dmOptions = { pureSimulation: true };
  assert.equal(say(ask), "");
});

test("One private cue reaches solo, compact and split narration, with no additional user text", () => {
  const { source, input } = table();
  input.input = "I sit in silence.";
  source.dmOptions = { instructions: "en" };
  for (const opts of [{}, { compactSingle: true }, { role: "writer" }]) {
    const ctx = buildDmLoopContext(source, input, opts);
    const count = ctx.system.map(b=>b.text).join("\n").split("Let the player set the silence.").length-1;
    assert.equal(count, 1);
    assert.doesNotMatch(ctx.user, /silence\. One sound/);
  }
  assert.equal(sceneDirection(source, { ...input, mode: "companion" }, true), "");
  for (const line of ["Договорились.", "Я вам доверяю.", "Кто заплатит?", "Молчу."]) {
    const note = sceneDirection(source, { ...input, input: line }, true);
    assert.ok(note && estimateTokens(note) <= 115);
  }
});
