import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { adventureOf, evidenceOf, ROUTES_KEY, EVIDENCE_KEY, wonderNow, routesBlock } from "../src/lib/gameplay/dm-loop/adventure.ts";
import { drawPrepSeeds, parsePrep, prepWrites, seedPrepWrites, arcPrepBrief, arcPrepWrites } from "../src/lib/gameplay/dm-loop/hidden-layer.ts";
import { applyContentMark, contentAfterTurn, contentTail } from "../src/lib/gameplay/dm-loop/content-layer.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { ACT_PLAN_KEY, actPlanOf, serializeActPlan, parseActPlan, clockLine } from "../src/lib/gameplay/dm-loop/clock.ts";
import { arcEndOf, arcPrepDue, villainOf } from "../src/lib/gameplay/dm-loop/arcs.ts";
import { seedTableOf } from "../src/lib/gameplay/dm-loop/seeds.ts";

const draft = {
  truth: "The boat carried a second passenger.",
  clues: ["Two tickets were punched", "Two names on the roll", "Two tolls paid"],
  region: "Stone Ferry",
  wonder: { thing: "a lantern", history: "cast from a lost bell", question: "Whom does it call?" },
  reward: "a crossing at night",
  hooks: ["the lost passenger"],
  length: { hours: 1, turns: 10 }, errand: "Find the boat.",
  places: ["Quay", "Mill", "Bridge", "Meadow", "Sheepfold", "Jetty", "Inn", "Market", "Plaza", "Lock", "Barn", "Orchard"].map(name => ({ name, job: "a stop" })),
  villain: { name: "Reeve", reveal: { truth: "He took the toll.", clues: ["The lead seal", "An unpaid bond", "Three keys"] } },
};
const fill = {
  seeds: [{ place: "Quay", what: "forbidden" }, { place: "Meadow", what: "Names from the roll." }, { place: "Barn", what: "A tally of tolls." }],
  routes: [{ clue: 1, via: "place", source: "Quay" }, { clue: 2, via: "place", source: "Meadow" }, { clue: 3, via: "place", source: "Barn" }],
};
function setup(options = {}) {
  const source = {
    privateState: { fact: {} }, runtime: { turns: [] },
    snapshot: { settings: { values: { language: "en" } }, sessions: [], scenes: [], entities: [], items: [], quests: [], locations: [], campaign: {}, publicState: { current_session_id: "s1" } },
  };
  const rolls = [1, 1, 1, 1000, 110, 290, 390, 450, 515, 660, 820, 900];
  const prep = parsePrep(JSON.stringify(options.draft ?? draft), "en");
  const seeds = drawPrepSeeds(prep, source, () => rolls.shift());
  const result = seedPrepWrites(source, seeds.rows, JSON.stringify(options.fill ?? fill), seeds.adventure);
  const writes = [...prepWrites(prep, source), ...result.writes];
  for (const { key, value } of writes) source.privateState.fact[key] = value;
  const store = { source, setPrivate: (_kind, key, value) => { source.privateState.fact[key] = value; } };
  return { source, seeds, result, writes, store };
}
test("Only eligible new draws carry clues; a blocked route has an independent source outside the room", () => {
  const { source, seeds, result } = setup();
  assert.equal(result.ready, true);
  assert.match(seeds.ask, /"routes"/);
  assert.deepEqual(seedTableOf(source).slice(0, 3).map(r => [r.kind, r.what]), Array(3).fill(["empty", ""]));
  assert.deepEqual(adventureOf(source).routes.map(r => [r.id, r.via, r.source]), [
    ["a1_1", "witness", ""], ["a1_2", "place", "Meadow"], ["a1_3", "place", "Barn"],
  ]);
  assert.match(routesBlock(source, true), /свидетель/);
  assert.match(contentTail(source, false), /a crossing at night/);
  assert.equal(drawPrepSeeds(parsePrep(JSON.stringify(draft), "en"), source, () => 1).adventure, undefined);
});
test("Duplicate, empty or invalid placements can never block all routes; failed fill keeps a valid draft", () => {
  for (const ids of [["Mill", "Bridge", "Quay"], ["Meadow", "Meadow", "Meadow"], ["Plaza", "not a room", "Orchard"]]) {
    const { source } = setup({ fill: { ...fill, routes: ids.map((source, i) => ({ clue: i + 1, via: "place", source })) } });
    const keys = adventureOf(source).routes.map(r => r.source || r.via);
    assert.equal(new Set(keys).size, 3);
    assert.ok(keys.every(k => ["witness", "record", "event", "Meadow"].includes(k)));
  }
  const { source } = setup({ fill: {} });
  assert.deepEqual(adventureOf(source).routes.map(r => r.via), ["witness", "record", "event"]);
});
test("A thin new draft needs repair; the ordinary second request can supply missing observations and wonder", () => {
  const thin = { truth: "A toll was paid.", clues: ["Two names", "Two names"], places: draft.places };
  const broken = setup({ draft: thin });
  assert.equal(broken.result.ready, false);
  assert.equal(broken.source.privateState.fact[ROUTES_KEY], undefined);
  assert.match(broken.seeds.ask, /Complete the missing prep/);
  const repaired = setup({ draft: thin, fill: { ...fill, clues: draft.clues, wonder: draft.wonder } });
  assert.equal(repaired.result.ready, true);
  assert.equal(adventureOf(repaired.source).routes[0].text, "Two names");
  assert.ok(repaired.source.privateState.fact[ROUTES_KEY].length < 6000);
});
test("A budget does not close an unoffered arc. An actual departure can. Undelivered villain clues remain available", () => {
  const { source, store } = setup();
  source.runtime.turns = Array.from({ length: 10 }, (_, i) => ({ id: String(i), mode: "game", status: "committed", created_at: new Date(i * 60000).toISOString() }));
  assert.equal(arcEndOf(source), null);
  assert.equal(arcPrepDue(source), false);
  assert.match(clockLine(source, null), /Review pacing/);
  assert.match(clockLine(source, null, true), /Проверь темп/);
  assert.equal(villainOf(source).clues[0].arc, 1);
  assert.match(arcPrepBrief(source), /clues not yet given: 1\) The lead seal/);
  assert.equal(applyContentMark(store, "arc_end", "").ok, false);
  assert.equal(applyContentMark(store, "arc_end", "The party refused. The ferry left without them.").ok, true);
  assert.equal(arcPrepDue(source), true);
  const next = arcPrepWrites(source, JSON.stringify({ ...draft, arcTruth: "The boat was found.", bornFrom: "The ferry left.", villainClue: 1 }), () => 1);
  const plan = seedPrepWrites(source, next.rows, null, next.adventure);
  for (const row of [...next.set, ...plan.writes]) source.privateState.fact[row.key] = row.value;
  assert.equal(adventureOf(source).routes[0].id, "a2_1");
  assert.equal(arcPrepDue(source), false);
});
test("Receipts require the final public words; a missing quote cannot be credited in a later turn", () => {
  const { store, source } = setup();
  const commit = (operationId, publicText) => contentAfterTurn({ before: structuredClone(source), store, operationId, publicText, random: () => 1 });
  assert.equal(applyContentMark(store, "evidence", "a2_1: another arc").ok, false);
  assert.equal(applyContentMark(store, "evidence", "v1: The lead seal").ok, true);
  assert.equal(evidenceOf(source).shown.v1, undefined);
  commit("cut", "An ordinary ring.");
  commit("later", "The lead seal.");
  assert.deepEqual(evidenceOf(source).shown, {});
  for (const v of ["v1: The lead seal", "wonder: the lantern sings", "a1_2: Two names on the roll"]) assert.ok(applyContentMark(store, "evidence", v).ok);
  commit("game", "The lead seal. Two names on the roll. At last the lantern sings.");
  assert.equal(evidenceOf(source).shown.v1.operation, "game");
  assert.doesNotMatch(arcPrepBrief(source), /1\) The lead seal/);
  assert.match(routesBlock(source, false), /a1_2 · already shown/);
  assert.equal(wonderNow(source, false), "");
  source.snapshot.publicState.current_session_id = "s2";
  assert.match(wonderNow(source, true), /чуда/);
  assert.equal(applyContentMark(store, "evidence", "v1: The lead seal").summary, "already shown");
});
test("Private evidence belongs to one operation and a single observation cannot fill all three roads", () => {
  const { store, source } = setup();
  store.operationId = "abandoned";
  assert.ok(applyContentMark(store, "evidence", "a1_2: Two names on the roll").ok);
  assert.equal(applyContentMark(store, "evidence", "a1_1: Two names on the roll").ok, false);
  assert.equal(evidenceOf(source).pendingOperation, "abandoned");
  store.operationId = "later";
  contentAfterTurn({ before: structuredClone(source), store, operationId: "later", publicText: "Two names on the roll.", random: () => 1 });
  assert.deepEqual(evidenceOf(source), { shown: {}, pending: {} });
  delete source.privateState.fact[ROUTES_KEY];
  assert.equal(applyContentMark(store, "evidence", "wonder: A brass lantern").ok, false);
});

test("A direct request for quiet defers one reminder without treating a quote or a declined job as a campaign switch", () => {
  const { source } = setup();
  assert.equal(wonderNow(source, false, "I return to the gate. I want a quiet moment."), "");
  assert.equal(wonderNow(source, true, "Возвращаюсь. Хочу минуту тишины."), "");
  for (const input of ['She says "I want a quiet moment."', "I decline the job and follow the wire.", "A quiet lever clicks.", "I inspect the lantern."])
    assert.match(wonderNow(source, false, input), /a lantern/);
  assert.match(wonderNow(source, false, "I return to the lamp."), /A wonder is available/);
});

test("Scripted turn persists the proof with the operation in disposable PGlite", async () => {
  const c = await loopCampaign();
  const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
  const mark = value => ({ name: "note_world", arguments: { operation: "set", kind: "content", key: "evidence", value } });
  try {
    await c.turn("I watch.", [{ text: "Nothing moves. ", toolCalls: [finish] }]);
    const play = await (await c.deps(null)).store.readPlay(c.cid);
    await c.dossier("private_notes", { set: setup().writes, remove: [] }, play.timeline);
    const turn = await c.turn("I read.", [{ text: "Two names on the roll. ", toolCalls: [mark("a1_2: Two names on the roll"), mark("v1: The missing seal"), finish] }]);
    assert.equal(turn.result.status, "committed", JSON.stringify(c.errors));
    const source = { privateState: (await c.state()).dmState };
    assert.equal(evidenceOf(source).shown.a1_2.operation, turn.input.operationId);
    assert.equal(evidenceOf(source).shown.v1, undefined);
    assert.deepEqual(evidenceOf(source).pending, {});
    const writer = createScriptedDmModel([{ text: "The lantern sings.\n\n<ledger>content: evidence — wonder: The lantern sings.\ncontent: evidence — v1: a seal in the ledger</ledger>" }]);
    const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [mark("wonder: The lantern sings."), mark("v1: a seal in the ledger"), finish] }]);
    const input = await c.input("I listen.");
    const split = await runTwoPassTurn(input, { ...(await c.deps(writer)), bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } });
    assert.equal(split.status, "committed", JSON.stringify(c.errors));
    const after = evidenceOf({ privateState: (await c.state()).dmState });
    assert.equal(after.shown.wonder.operation, input.operationId);
    assert.equal(after.shown.v1, undefined, "a private ledger quote alone earns no credit");
    assert.equal(after.shown.a1_2.operation, turn.input.operationId);
    const publicPlay = JSON.stringify(await (await c.deps(null)).store.readPlay(c.cid));
    assert.ok(!publicPlay.includes(EVIDENCE_KEY) && !publicPlay.includes(ROUTES_KEY));
  } finally { await c.f.db.close(); }
});

test("An arc may start after turn 400 without truncating its stored deadlines", () => {
  const plan = parseActPlan({ length: { hours: 2, turns: 22 } });
  const late = { ...plan, turns: 422, acts: plan.acts.map(a => ({ ...a, untilTurn: a.untilTurn + 400 })) };
  assert.deepEqual(actPlanOf({ privateState: { fact: { [ACT_PLAN_KEY]: serializeActPlan(late) } } }), late);
  assert.equal(parseActPlan({ length: { hours: 60, turns: 600 } }).turns, 400);
});
