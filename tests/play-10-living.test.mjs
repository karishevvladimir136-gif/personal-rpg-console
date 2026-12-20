import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { runtimeFixture } from "./phase2-runtime-fixtures.mjs";
import { livingWorldCue } from "../src/lib/gameplay/dm-loop/living-world.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { estimateTokens } from "../src/lib/gameplay/dm-loop/tokens.ts";

function scene() {
  const { source, input, actorId } = runtimeFixture();
  const { snapshot, runtime, privateState } = source;
  const people = new Map();
  function add(name, goal) {
    const actor = { ...snapshot.entities[0], id: randomUUID(), kind: "npc", name };
    snapshot.entities.push(actor);
    runtime.configuration.presentEntityIds.push(actor.id);
    const evidence = { kind: "scene", id: randomUUID(), version: "1", part: 0, visibility: "public" };
    const model = { schemaVersion: 1, actorId: actor.id, basisOperationId: null,
      identity: { values: [], wants: [], boundaries: ["Protect the crew"], loyalties: [], signatures: [], observableVoice: "Slow." },
      current: { goal, preoccupation: null, obligation: null, stress: "settled" },
      relationships: [{ actorId, trust: "guarded", affection: "open", respect: "mixed", unresolvedHurt: null, evidence }],
      beliefs: [{ text: "The skiff leaked.", via: "inferred", confidence: "tentative", aboutActorId: null, evidence }],
      episodes: [] };
    people.set(actor.id, model);
    return { actor, model };
  }
  const first = add("Mara", "Recover the salvage");
  const second = add("Olin", "RIVAL_ONLY");
  const cue = (line, ru = false) => livingWorldCue(source, { ...input, input: line }, people, ru);
  function persist() {
    privateState.npc = Object.fromEntries([...people].map(([id, model]) => ["character_" + id, JSON.stringify(model)]));
  }
  return { first, second, add, cue, source, input, people, persist };
}

test("A personal decision uses one actor's own stakes and uncertainty without changing the save", () => {
  const { first, second, source, cue, people } = scene();
  const before = structuredClone({ source, people });
  const line = "Mara, I offer to ask Olin about the skiff.";
  const result = cue(line);
  assert.match(result, /Recover the salvage/);
  assert.match(result, /Protect the crew/);
  assert.match(result, /guarded/);
  assert.match(result, /inferred.*tentative/);
  assert.match(result, /could be wrong/);
  assert.doesNotMatch(result, /RIVAL_ONLY|Olin|skiff leaked/);
  assert.equal(cue(line), result);
  assert.deepEqual({ source, people }, before);
  second.model.current.goal = "OTHER_SECRET";
  assert.equal(cue(line), result);
  first.model.beliefs = [];
  assert.match(cue(line), /set terms/);
  assert.doesNotMatch(cue(line), /tentative/);
  first.model.current.goal = "Close the gate";
  first.model.relationships[0].trust = "earned";
  assert.match(cue(line), /Close the gate.*earned/);
  assert.equal(cue("I wait to see what they do."), ""); // equally plausible speakers
  assert.equal(cue("I study the hinges."), "");
  assert.equal(cue("Mara, I look away."), "");
  assert.equal(cue("Stranger, I offer help."), "");
  first.model.current.goal = "Never " + "abandon ".repeat(75);
  assert.equal(cue(line), "");
});

test("An open plan belongs to its actor, a deadline is no proof of success and withdrawal removes the cue", () => {
  const { source, first, cue } = scene();
  first.model.current.goal = null;
  const plan = { actorId: first.actor.id, status: "open", setAtWorldMinutes: 10, dueWorldMinutes: 20,
    goal: "Bring the cargo home", consequence: "SECRET_OUTCOME", warning: "SECRET_WARNING" };
  const set = () => { source.privateState.fact.plan_boat = JSON.stringify(plan); };
  set();
  const line = "Mara, I offer help.";
  assert.equal(cue(line), "");
  source.runtime.worldMinutes = 15;
  assert.match(cue(line), /Bring the cargo home.*pending/);
  source.runtime.worldMinutes = 20;
  assert.match(cue(line), /cannot guarantee success[\s\S]+due/);
  assert.doesNotMatch(cue(line), /SECRET|plan_boat/);
  assert.doesNotMatch(cue("Olin, I offer help."), /cargo|due|SECRET/);
  plan.status = "dropped";
  set();
  assert.equal(cue(line), "");
});

test("An allied companion does not erase the sole hero’s relationship or borrow it", () => {
  const { second, source, cue } = scene();
  second.actor.kind = "companion";
  source.runtime.configuration.controlledEntityIds.push(second.actor.id);
  assert.match(cue("Mara, I offer help."), /guarded/);
  assert.equal(cue("Olin, I offer help."), "");
  second.actor.kind = "player";
  assert.doesNotMatch(cue("Mara, I offer help."), /guarded/);
});

test("A cue requires real presence and does not commandeer controlled characters or specialist modes", () => {
  for (const mutate of [
    (a, c) => { c.presentEntityIds = c.presentEntityIds.filter(id => id !== a.id); },
    (a, c) => { a.kind = "companion"; c.controlledEntityIds.push(a.id); },
    a => { a.hp = 0; },
    a => { a.public_profile = { unmet: true }; },
    a => { a.conditions = ["Без сознания"]; },
    a => { a.campaign_id = randomUUID(); },
    (a, c, s) => { s.runtime.encounters.push({ status: "active" }); },
    (a, c, s) => { s.astraResponseMode = "public-unified"; },
    (a, c, s) => { s.dmOptions = { pureSimulation: true }; },
    (a, c, s, i) => { i.mode = "companion"; i.companionId = a.id; },
    (a, c, s, i) => { i.mode = "ooc"; },
    (a, c, s, i) => { i.mechanic = { kind: "roll" }; },
  ]) {
    const { first, source, input, cue } = scene();
    mutate(first.actor, source.runtime.configuration, source, input);
    assert.equal(cue("Mara, I offer help."), "", String(mutate));
  }
});

test("Yielding the floor in Russian can invite silence and cannot attribute an absent woman's goals to a bystander", () => {
  const { first, second, source, cue } = scene();
  first.actor.name = "Ника";
  first.model.current.goal = "Сохранить работу";
  first.model.current.obligation = "Защитить сестру";
  source.runtime.configuration.presentEntityIds = [first.actor.id, source.snapshot.entities[0].id];
  const result = cue("Хочу увидеть, на что она решится сама. Минуту молчу.", true);
  assert.match(result, /промолчать/);
  assert.match(result, /Сохранить работу.*Защитить сестру/);
  assert.ok(estimateTokens(result) <= 165);
  source.runtime.configuration.presentEntityIds = [second.actor.id, source.snapshot.entities[0].id];
  assert.equal(cue("Предлагаю Нике уйти со мной.", true), "");
});

test("The single, compact and split pages carry private initiative in the changing tier only", () => {
  const { source, input, persist } = scene();
  input.input = "Mara, I offer you half.";
  persist();
  for (const options of [{}, { compactSingle: true }, { role: "writer" }]) {
    const page = buildDmLoopContext(source, input, options);
    const text = page.system.map(b => b.text).join("\n");
    assert.equal(text.split("trustInPlayer").length - 1, 1);
    assert.match(page.parts.now, /trustInPlayer/);
    assert.doesNotMatch(page.user + page.parts.howToDm + page.parts.world, /trustInPlayer/);
    assert.doesNotMatch(text, /RIVAL_ONLY/);
  }
});
