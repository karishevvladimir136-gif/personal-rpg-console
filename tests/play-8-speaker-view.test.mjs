// Counterfactual private inputs should not change an uninformed witness's player-facing DM request.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { buildCouncilContext, buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { directSpeaker, personalMatch, sharedCouncilHistory } from "../src/lib/gameplay/dm-loop/speaker-view.ts";
import { runtimeFixture } from "./phase2-runtime-fixtures.mjs";

function ferry() {
  const { source, input, actorId } = runtimeFixture();
  const { entities } = source.snapshot;
  const evidence = { id: randomUUID(), kind: "scene", part: 0, version: "1", visibility: "public" };
  const person = (name) => {
    const actor = { ...entities[0], id: randomUUID(), kind: "npc", name };
    entities.push(actor);
    source.runtime.configuration.presentEntityIds.push(actor.id);
    return { schemaVersion: 1, actorId: actor.id, basisOperationId: null,
      identity: { values: [], wants: [], boundaries: [], loyalties: [], signatures: [], observableVoice: "Dry." },
      current: { goal: null, stress: "settled", preoccupation: null, obligation: null },
      relationships: [], episodes: [], beliefs: [] };
  };
  const raya = person("Рая"), cashier = person("Иво");
  raya.episodes.push({ meaning: "Получила вместо сдачи за первое плавание.", cue: "медная чайка", via: "heard", evidence });
  raya.beliefs.push({ text: "Чайка приносит удачу.", via: "inferred", confidence: "tentative", aboutActorId: null, evidence });
  raya.relationships.push({ actorId, affection: "open", respect: "high", trust: "earned", unresolvedHurt: "A broken promise.", evidence });
  raya.current.obligation = "Wait for the mechanic.";
  cashier.episodes.push({ meaning: "Видел только жест.", cue: null, via: "seen", evidence });
  const store = () => {
    source.privateState.npc = Object.fromEntries([raya, cashier].map((model) => ["character_" + model.actorId, JSON.stringify(model)]));
  };
  source.snapshot.settings.values.language = "ru";
  source.dmOptions = { instructions: "ru" };
  store();
  return { source, input, evidence, raya, cashier, store };
}
const asText = (context) => context.system.map((block) => block.text).join("\n");
const modes = [{ role: "dm" }, { role: "dm", compactSingle: true }, { role: "writer" }];

test("changing another witness's secret does not change a direct addressee's private cards", () => {
  const { source, input, raya, cashier, store } = ferry();
  input.input = "Иво, что ты знаешь о медной чайке?";
  assert.equal(directSpeaker(source, input), cashier.actorId);
  const before = modes.map((mode) => buildDmLoopContext(source, input, mode).system);
  raya.episodes[0].meaning = "Унаследовала от отца.";
  store();
  for (const [index, mode] of modes.entries()) {
    const context = buildDmLoopContext(source, input, mode);
    assert.deepEqual(context.system, before[index]);
    assert.doesNotMatch(asText(context), /сдачи|Унаследовала|удачу|broken promise/);
    assert.match(asText(context), /только жест/);
    if (mode.role === "writer") assert.match(context.parts.tailBase, /Унаследовала/, "separate records still available to bookkeeper");
  }
  input.input = "Иво, почему Рая носит чайку?";
  assert.equal(directSpeaker(source, input), cashier.actorId, "a topic is not an addressee");
  assert.doesNotMatch(asText(buildDmLoopContext(source, input)), /Унаследовала/);
  input.input = "Рая, как у тебя оказалась чайка?";
  assert.match(asText(buildDmLoopContext(source, input)), /Унаследовала/);
  input.input = "Рая и Иво, кто видел подарок?";
  assert.equal(directSpeaker(source, input), null);
  input.input = "Иво, Рая, кто видел подарок?";
  assert.equal(directSpeaker(source, input), null);
  input.input = "Спрашиваю Раю о подарке.";
  assert.equal(directSpeaker(source, input), raya.actorId);
  source.runtime.configuration.presentEntityIds = [cashier.actorId];
  assert.equal(directSpeaker(source, input), null, "a mention is not presence");
  assert.doesNotMatch(buildDmLoopContext(source, input).parts.now, /Унаследовала/);
});

test("an inflected cue brings back a middle memory, its source and a tentative belief after the dialogue is gone", () => {
  const { source, input, raya, store, evidence } = ferry();
  input.input = "Рая, расскажешь о медной чайке?";
  const long = Array.from({ length: 38 }, (_, i) => ({ meaning: ("An earlier event " + i + ". ").repeat(27), cue: null, evidence }));
  raya.episodes = [...long.slice(0, 14), ...raya.episodes, ...long.slice(14)];
  for (const text of ["Yesterday.", "Next week."]) raya.beliefs.push({ text, confidence: "supported", aboutActorId: null, evidence });
  store();
  const original = structuredClone(source.privateState);
  for (const mode of modes) {
    const context = buildDmLoopContext(source, input, mode);
    const turn = context.system.at(-1).text;
    assert.match(turn, /Личная память/);
    assert.match(turn, /вместо сдачи.+heard/);
    assert.match(turn, /приносит удачу.+inferred.+tentative/);
    assert.doesNotMatch(turn, new RegExp(evidence.id));
    const card = asText(context).split("\n").find((line) => line.startsWith("- Рая ") && line.includes("model:"));
    if (mode.role === "writer") assert.match(card, /Partial memory/);
    assert.match(card, /broken promise/);
    assert.match(card, /Wait for the mechanic/);
    assert.match(card, /earned/);
  }
  assert.deepEqual(source.privateState, original);
});

test("cue search uses whole words, gives newer evidence priority and cannot reassign a stored witness", () => {
  const { source, input, raya, cashier } = ferry();
  raya.episodes = ["old", "updated"].map((meaning) => ({ ...raya.episodes[0], meaning, cue: "bell" }));
  assert.equal(personalMatch(raya, "rebellion").episode, undefined);
  assert.equal(personalMatch(raya, "The BELL").episode.meaning, "updated");
  source.privateState.npc["character_" + cashier.actorId] = JSON.stringify({ ...raya, actorId: raya.actorId });
  input.input = "Рая, слышали звон?";
  assert.doesNotMatch(asText(buildDmLoopContext(source, input)), /"meaning":"updated"/);
});

test("council uses only the speaker's own record and conversations everybody attended", () => {
  const { source, input, raya, cashier } = ferry();
  input.mode = "companion";
  input.input = "What did you hear?";
  input.companionId = cashier.actorId;
  input.listenerIds = [raya.actorId];
  source.snapshot.scenes.push({ role: "player", body: "OTHER_SCENE_SECRET" });
  source.snapshot.quests.push({ status: "open", kind: "quest", title: "OTHER_JOB_SECRET", description: "", detail: {} });
  const talk = (reply, overrides = {}) => ({ id: randomUUID(), campaign_id: input.campaignId, status: "committed",
    mode: "companion", companionId: raya.actorId, listenerIds: [cashier.actorId], input: "An exchange.", narration: reply, ...overrides });
  source.runtime.turns.push(talk("WHOLE_GROUP"), talk("PRIVATE", { listenerIds: [] }), talk("FAILED", { status: "failed" }),
    talk("NEW", { id: input.operationId }), talk("STRANGER", { campaign_id: randomUUID() }),
    talk("STALE", { timeline: { timelineId: randomUUID(), epoch: 1 } }));
  assert.equal(sharedCouncilHistory(source, input, 1).length, 0);
  const request = buildCouncilContext(source, input);
  assert.equal(request.system.length, 2);
  const text = request.system[1].text;
  assert.match(text, /WHOLE_GROUP/);
  assert.match(text, /только жест/);
  assert.doesNotMatch(text, /PRIVATE|FAILED|NEW|STALE|STRANGER|OTHER_SCENE_SECRET|OTHER_JOB_SECRET|сдачи|удачу/);
  input.companionId = raya.actorId;
  input.listenerIds = [];
  assert.match(buildCouncilContext(source, input).system[1].text, /PRIVATE/);
});

test("a real council request remembers a shared exchange and excludes a private aside to someone else", { timeout: 120000 }, async () => {
  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign();
  const finish = { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } };
  try {
    const join = await c.turn("Marta and Ivo join the group.", [{ text: "Two porters join you.", toolCalls: [
      ...["Marta", "Ivo"].map((name) => ({ name: "upsert_character", arguments: { localKey: name.toLowerCase(), name,
        kind: "companion", present: true, party: true } })), finish,
    ] }]);
    assert.equal(join.result.status, "committed");
    const { entities } = await c.state();
    const marta = entities.find((e) => e.name === "Marta").id;
    const ivo = entities.find((e) => e.name === "Ivo").id;
    const talk = async (who, input, answer, listenerIds = []) => {
      const result = await c.turn(input, [{ text: answer, toolCalls: [finish] }], { mode: "companion", companionId: who, listenerIds });
      assert.equal(result.result.status, "committed", JSON.stringify(c.errors));
      return result;
    };
    await talk(marta, "Just between us, the password is acorn.", "Marta hides the acorn under her collar.");
    await talk(marta, "The road to the harbour is shut.", "Marta suggests a detour.", [ivo]);
    const next = await talk(ivo, "Any thoughts?", "Ivo points north.", [marta]);
    const context = asText(next.model.requests[0]);
    assert.match(context, /road to the harbour is shut/);
    assert.match(context, /Marta suggests a detour/);
    assert.doesNotMatch(context, /acorn/);
    const withMarta = await talk(marta, "And you?", "Marta shakes her head.");
    assert.match(asText(withMarta.model.requests[0]), /acorn/);
  } finally { await c.f.db.close(); }
});
