import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { parseCharacterModel } from "../src/lib/gameplay/character-model.ts";
import { updateMemories } from "../src/lib/gameplay/dm-loop/witnesses.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } };
const note = (actorRef, changes) => ({ name: "note_character", arguments: { actorRef, ...changes } });
const newPerson = (name, present = true) => ({ name: "upsert_character", arguments: { localKey: name.toLowerCase(), name, kind: "npc", present } });
const promise = { meaning: "A promise to return the brass bell.", via: "heard" };
const gate = { meaning: "The gate crashed shut.", via: "heard" };
const modelOf = async (c, name) => {
  const { dmState, entities } = await c.state();
  return JSON.parse(dmState.npc["character_" + entities.find((row) => row.name === name).id]);
};

test("Marta keeps the promise through a full-list replay, save and reload. Ivo only hears the gate", async () => {
  const c = await loopCampaign();
  try {
    const run = async (input, text, ...toolCalls) => {
      const turn = await c.turn(input, [{ text, toolCalls: [...toolCalls, finish] }]);
      assert.equal(turn.result.status, "committed", JSON.stringify(c.errors));
      const row = await c.row(turn.input.operationId);
      for (const receipt of row.checkpoint.dmLoop.receipts) assert.equal(receipt.result.ok, true, receipt.result.reason);
      return { source: row.source, input: turn.input };
    };
    await run("I promise to bring it back.", "Marta nods.", newPerson("Marta"), note("marta", { episodes: [promise] }));
    const first = (await modelOf(c, "Marta")).episodes[0];
    assert.ok(first.id);
    await run("I close the gate.", "Ivo startles.", newPerson("Ivo"),
      note("Marta", { episodes: [promise, { ...gate, via: "seen" }] }), note("ivo", { episodes: [gate] }));
    const saved = await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Gate" }));
    const { source, input } = await run("Marta and Ivo, where next?", "They wait.", note("Marta", { episodes: [{ meaning: "A new road." }] }));
    assert.equal((await modelOf(c, "Marta")).episodes.length, 3);
    // Force the writer's budget trim with a long personal history.
    const martaKey = "character_" + (await c.state()).entities.find((row) => row.name === "Marta").id;
    const long = JSON.parse(source.privateState.npc[martaKey]);
    long.episodes.splice(1, 0, ...Array.from({ length: 38 }, (_, i) => ({
      meaning: ("Long-ago event " + i + ". ").repeat(30), cue: null, evidence: first.evidence,
    })));
    source.privateState.npc[martaKey] = JSON.stringify(long);
    for (const role of ["writer", "dm"]) {
      const system = buildDmLoopContext(source, input, { role }).system.map((block) => block.text).join("\n");
      const marta = system.split("\n").find((line) => line.startsWith("- Marta ") && line.includes("model:"));
      const ivo = system.split("\n").find((line) => line.startsWith("- Ivo ") && line.includes("model:"));
      assert.match(marta, /brass bell/);
      assert.match(marta, /seen/);
      if (role === "writer") assert.match(marta, /Partial memory/);
      assert.match(ivo, /gate crashed/);
      assert.match(ivo, /heard/);
      assert.doesNotMatch(ivo, /brass bell/);
    }
    await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId: saved.saveId, label: "Back at gate", recovery: false }));
    const marta = await modelOf(c, "Marta"), ivo = await modelOf(c, "Ivo");
    assert.equal(marta.episodes.length, 2);
    assert.deepEqual(marta.episodes[0], first);
    assert.notEqual(marta.episodes[1].evidence.id, first.evidence.id);
    assert.equal(ivo.episodes.length, 1);
    assert.equal(ivo.episodes[0].via, "heard");
    assert.equal(ivo.episodes[0].evidence.id, marta.episodes[1].evidence.id);
  } finally { await c.f.db.close(); }
});

test("50 scene updates, two folds, stable source sets, one belief and relationship revised", () => {
  const actor = { id: randomUUID(), name: "Marta" }, first = randomUUID(), second = randomUUID();
  const relationship = (actorRef) => ({ actorRef, trust: "guarded", respect: "mixed", affection: "open" });
  const evidence = () => ({ kind: "scene", id: randomUUID(), version: "1", part: 0, visibility: "public" });
  const scenes = Array.from({ length: 50 }, evidence);
  const empty = { schemaVersion: 1, actorId: actor.id, basisOperationId: null,
    identity: { values: [], wants: [], boundaries: [], loyalties: [], signatures: [], observableVoice: "Quiet" },
    current: { goal: null, stress: "settled", preoccupation: null, obligation: null }, beliefs: [], relationships: [], episodes: [] };
  const update = (model, i, changes) => parseCharacterModel({ ...model,
    ...updateMemories(actor, true, model, scenes[i], changes, (id) => id) });
  let model = update(empty, 0, { episodes: [promise], relationships: [relationship(first), relationship(second)],
    beliefs: [{ text: "Danger", confidence: "tentative", via: "inferred" }, { text: "Home", confidence: "supported" }] });
  const before = structuredClone(model);
  for (let i = 1; i < 50; i++) {
    if (i === 40) assert.throws(() => update(model, i, { episodes: [gate] }), /too many episodes/);
    model = update(model, i, { episodes: [{ meaning: "Gate " + i, via: "heard" }],
      ...([40, 46].includes(i) ? { foldEpisodes: { keep: 4, summary: "Following the promise " + i } } : {}) });
  }
  const revised = update(model, 49, { beliefs: [{ revises: model.beliefs[0].id, text: "Shelter", via: "seen", confidence: "supported" }],
    relationships: [{ ...relationship(first), trust: "earned" }] });
  assert.equal(revised.beliefs[0].id, before.beliefs[0].id);
  assert.equal(revised.beliefs[0].text, "Shelter");
  assert.deepEqual(revised.beliefs[1], before.beliefs[1]);
  assert.deepEqual(revised.relationships[1], before.relationships[1]);
  assert.deepEqual(revised.episodes.flatMap((e) => e.origins?.map((row) => row.evidence.id) ?? e.evidence.id), scenes.map((s) => s.id));
  const legacy = { ...empty, episodes: [{ meaning: "Old", cue: null, evidence: scenes[0] }] };
  assert.deepEqual(parseCharacterModel(legacy), legacy);
  const upgraded = update(legacy, 1, { episodes: [gate] });
  assert.equal(upgraded.episodes[0].via, undefined);
  assert.deepEqual(upgraded.episodes[0].evidence, legacy.episodes[0].evidence);
  assert.throws(() => updateMemories(actor, false, model, evidence(), { episodes: [gate] }, (id) => id), /not present/);
  assert.throws(() => update(model, 1, { beliefs: [{ revises: "wrong", text: "Mine", confidence: "supported" }] }), /No such belief/);
});
