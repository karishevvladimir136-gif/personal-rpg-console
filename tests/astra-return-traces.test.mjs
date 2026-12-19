import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { localTraces, parsePlan, serializePlan, settleAwayPlans } from "../src/lib/gameplay/dm-loop/plans.ts";
import { parseDigest } from "../src/lib/gameplay/dm-loop/digest.ts";
import { ShadowState } from "../src/lib/gameplay/dm-loop/shadow.ts";
import { PRIVATE_PATCHES_FOR_CALLS } from "../src/lib/gameplay/dm-loop/limits.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const trace = { place: "quay", sign: "A new plank across the window" };
const plan = { status: "open", goal: "Stop the illicit trade", actorId: "guild", consequence: "Trading suspended",
  warning: "", dueWorldMinutes: 16, setAtWorldMinutes: 4, returnTrace: trace };

function snapshot(at = "hill", now = 20, row = {}) {
  return { snapshot: { campaign: { id: "test" }, publicState: { current_location_id: at }, locations: [{ id: "quay", campaign_id: "test" }],
    entities: [{ id: "guild", campaign_id: "test", kind: "faction", hp: null, conditions: [], ...row }] },
    runtime: { worldMinutes: now, configuration: { controlledEntityIds: [], presentEntityIds: [] } },
    privateState: { fact: { plan_guild: serializePlan(plan) } } };
}

test("A trace crosses its deadline only in the party's absence, once, without touching public records", () => {
  const base = snapshot();
  const s = new ShadowState(base, "turn");
  assert.deepEqual(settleAwayPlans(s, 10), { due: [], settledPlanKeys: ["plan_guild"] });
  assert.deepEqual(settleAwayPlans(s, 10), { due: [], settledPlanKeys: [] });
  assert.equal(s.privatePatches.length, 1);
  assert.deepEqual(s.snapshot, base.snapshot);
  const restored = ShadowState.restore(base, "turn", s.delta());
  assert.deepEqual(settleAwayPlans(restored, 20), { due: [], settledPlanKeys: [] });
  assert.equal(restored.privatePatches.length, 1);
  const state = restored.source.privateState;
  assert.deepEqual(localTraces(state, "hill", 40), []);
  assert.deepEqual(localTraces(state, "quay", 15), []);
  assert.deepEqual(localTraces(state, "quay", 40), [{ key: "plan_guild", sign: trace.sign }]);
  assert.equal(JSON.parse(state.fact.plan_guild).returnTrace.landedAt, 16);
  const crossing = new ShadowState(snapshot("quay", 17), "out");
  assert.equal(settleAwayPlans(crossing, 15, "hill").due.length, 0);
  assert.equal(crossing.privatePatches.length, 1);
});

test("An exact arrival, interrupted plan, controlled actor or missed deadline still needs ordinary adjudication", () => {
  const seenElsewhere = snapshot("quay", 17, { kind: "npc" });
  seenElsewhere.runtime.configuration.presentEntityIds.push("guild");
  for (const [source, before, travel] of [
    [snapshot("quay", 16), 5, "hill"], [snapshot("quay"), 5, null], [snapshot(), 16, null],
    [snapshot("hill", 20, { kind: "player" }), 5, "quay"], [snapshot("hill", 20, { hp: 0 }), 5, null],
    [seenElsewhere, 5, "hill"],
  ]) {
    const s = new ShadowState(source, "t");
    assert.equal(settleAwayPlans(s, before, travel).due.length, 1);
    assert.equal(s.privatePatches.length, 0);
  }
  const b = snapshot();
  b.runtime.configuration.controlledEntityIds.push("guild");
  assert.equal(settleAwayPlans(new ShadowState(b, "t"), 5).due.length, 1);
  const paused = new ShadowState(snapshot("hill", 14), "paused");
  assert.equal(settleAwayPlans(paused, 5).due.length, 0);
  assert.equal(paused.privatePatches.length, 0);
  const s = new ShadowState(snapshot(), "t");
  s.source.privateState.fact.plan_guild = serializePlan({ ...plan, status: "dropped" });
  s.source.privateState.fact.plan_old = serializePlan({ ...plan, returnTrace: undefined });
  assert.deepEqual(settleAwayPlans(s, 10).due.map(p => p.key), ["plan_old"]);
  assert.equal(s.privatePatches.length, 0);
});

test("An eventful day respects the private write budget and limits reminders to a few local signs", () => {
  const state = snapshot();
  for (let i = 1; i < 10; i++) state.privateState.fact["plan_" + i] = serializePlan(plan);
  const s = new ShadowState(state, "t");
  assert.equal(settleAwayPlans(s, 10).due.length, 6);
  assert.equal(localTraces(s.source.privateState, "quay", 20).length, 3);
  const full = new ShadowState(state, "t");
  for (let i = 1; i < PRIVATE_PATCHES_FOR_CALLS; i++) full.setPrivate("fact", "other_" + i, "value");
  const { due, settledPlanKeys } = settleAwayPlans(full, 10);
  assert.equal(due.length, 9);
  assert.deepEqual(settledPlanKeys, [full.privatePatches.at(-1).key]);
  assert.equal(full.privatePatches.length, PRIVATE_PATCHES_FOR_CALLS);
});

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const key = "plan_customs";
const sign = "Three coats hang drying from the rail.";
const note = args => ({ name: "note_world", arguments: { kind: "fact", operation: "set", key, ...args } });
const move = placeRef => ({ name: "move_party", arguments: { placeRef, minutes: 4 } });
const sourceOf = async c => (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner,c.cid])).r;

test("The DM learns about a return locally, even with history removed. A recap cannot undo the landing", async () => {
  const c = await loopCampaign({ startMinutes: 20 });
  try {
    const home = (await c.state()).publicState.current_location_id;
    const play = async (line, text, calls) => {
      const played = await c.turn(line, [{ text, toolCalls: [...calls, finish] }]);
      assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
      return (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
    };
    const details = { value: "Hide the patrol from internal affairs", consequence: "The diver team arrived", dueInMinutes: 18, returnSign: sign };
    const start = await play("I look around.", "A pair of dark flags hang limp.", [
      { name: "upsert_character", arguments: { localKey: "guild", kind: "faction", name: "Customs", description: "River Office" } },
      note({ ...details, actorRef: "guild" }),
      note({ ...details, key: "plan_hero", actorRef: c.hero }),
      note({ ...details, key: "plan_canceled" }),
      note({ key: "plan_canceled", planStatus: "dropped" }),
    ]);
    assert.equal(start[1].result.ok, true, JSON.stringify(start));
    assert.equal(start[2].result.ok, false);
    assert.ok(start[4].result.ok);
    const left = await play("I go up to the hill.", "On the hill a red leaf stirs.", [
      { name: "upsert_place", arguments: { localKey: "hill", name: "Hill", description: "Dry", status: "rumored" } }, move("hill")]);
    assert.ok(left[1].result.ok, JSON.stringify(left));
    const waiting = await c.turn("I wait 25 minutes.", [
      { toolCalls: [{ name: "advance_time", arguments: { minutes: 25, reason: "Watch" } }] },
      { failBefore: "transport" }, { text: "A thin layer of frost forms.", toolCalls: [finish] }]);
    assert.equal(waiting.result.status, "failed");
    const held = await c.state();
    assert.equal(Number(held.runtime.world_minutes), 24);
    assert.equal(JSON.parse(held.dmState.fact[key]).status, "open");
    const resumed = await c.retry(waiting);
    assert.equal(resumed.result.status, "committed", JSON.stringify(c.errors));
    const waited = (await c.row(waiting.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(waited.filter(r => r.call.name === "advance_time").length, 1);
    assert.ok(waited[0].result.ok, JSON.stringify(waited));
    assert.equal(waited[0].result.value.duePlans, undefined);
    assert.deepEqual(waited[0].result.value.settledPlanKeys, [key]);
    assert.doesNotMatch(JSON.stringify(waited[0].result), /Three coats|internal affairs|diver team/);
    const away = await sourceOf(c);
    const landed = parsePlan(key, away.privateState.fact[key]);
    assert.equal(landed.status, "done");
    assert.equal(landed.returnTrace.landedAt, 38);
    assert.equal(landed.returnTrace.place, home);
    assert.equal(JSON.parse(away.privateState.fact.plan_canceled).status, "dropped");
    assert.equal(parseDigest(JSON.stringify({ title:"Watch", recap:"They left.", plans:[{ key, status:"open", dueWorldMinutes:300 }] }), away, 49).plans.length, 0);
    const input = await c.input("What can I see?");
    const prompt = (source, role) => buildDmLoopContext(source, input, { role }).system.filter(b => !b.story).map(b => b.text).join(" ");
    assert.doesNotMatch(prompt(away, "writer"), /Three coats|internal affairs/);
    const back = await play("I walk back to where I started.", "You reach the rail.", [move(home)]);
    assert.deepEqual(back[0].result.value.localTraces, [{ key, sign }]);
    const state = await c.state();
    assert.doesNotMatch(JSON.stringify([state.scenes, state.publicState, state.entities, state.quests]), /Three coats|internal affairs|diver team/);
    const returned = await sourceOf(c);
    for (const role of ["writer", "bookkeeper"]) {
      assert.match(prompt(returned, role), /Three coats/);
      assert.match(prompt(returned, role), /operation=set, kind=fact, key, planStatus=done/);
      assert.doesNotMatch(prompt(returned, role), /internal affairs|diver team/);
    }
    const writer = createScriptedDmModel([{ text: sign + "\n<ledger>Scene: exploration</ledger>" }], { providerId: "anthropic", modelId: "claude-fable-5-1" });
    const bookkeeper = createScriptedDmModel([{ toolCalls: [note({ planStatus: "done" }), finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer);
    const result = await runTwoPassTurn(await c.input("I inspect the rail."), { ...base,
      pin: async claim => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-fable-5-1", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } });
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    assert.match(JSON.stringify(writer.requests[0].system), /Three coats/);
    const after = await c.state();
    assert.equal(after.scenes.at(-1).body, sign);
    assert.equal(JSON.parse(after.dmState.fact[key]).returnTrace.retired, true);
    assert.deepEqual(localTraces(after.dmState, home, 53), []);
    assert.equal(Number(after.runtime.world_minutes), 53);
  } finally { await c.f.db.close(); }
});

test("Travel reports completed keys privately, distinguishes pending work and only retires a used sign locally", async () => {
  const c = await loopCampaign({ startMinutes: 491 });
  try {
    const home = (await c.state()).publicState.current_location_id;
    const opened = await c.turn("I look around.", [{ text: "The rail is bare.", toolCalls: [
      note({ value: "Hide the patrol", consequence: "Divers arrived", dueInMinutes: 2, returnSign: sign }),
      note({ key: "plan_dock", value: "Check the tide", dueInMinutes: 2 }), finish,
    ] }]);
    assert.equal(opened.result.status, "committed", JSON.stringify(c.errors));
    const done = note({ planStatus: "done" });
    const close = note({ operation: "close", planStatus: "done" });
    const left = await c.turn("I walk up to the hill.", [
      { toolCalls: [{ name: "upsert_place", arguments: { localKey: "hill", name: "Hill", description: "Dry", status: "rumored" } }, move("hill")] },
      { toolCalls: [done, close] },
      { text: "Dry grass rustles.", toolCalls: [note({ key: "plan_dock", planStatus: "done" }), finish] },
    ]);
    assert.equal(left.result.status, "committed", JSON.stringify(c.errors));
    const travel = (await c.row(left.input.operationId)).checkpoint.dmLoop.receipts;
    const receipt = travel[1].result;
    assert.deepEqual(receipt.value.settledPlanKeys, [key]);
    assert.deepEqual(receipt.value.duePlans.map(p => p.key), ["plan_dock"]);
    assert.match(receipt.value.settledHint, /Already done/);
    assert.match(receipt.value.hint, /duePlans only/);
    const outputs = left.model.requests[1].messages.filter(m => m.role === "tool_results");
    assert.match(JSON.stringify(outputs), /settledPlanKeys/);
    assert.doesNotMatch(JSON.stringify([outputs, receipt]), /Three coats|Hide the patrol|Divers arrived/);
    assert.doesNotMatch(JSON.stringify([c.live, left.result, receipt.player, receipt.summary]), /plan_customs|plan_dock|Three coats|Hide the patrol|Divers arrived/);
    assert.equal(travel[2].result.ok, false);
    assert.equal(travel[3].result.ok, false);
    const away = parsePlan(key, (await c.state()).dmState.fact[key]);
    assert.equal(away.returnTrace.landedAt, 493);
    assert.equal(away.returnTrace.retired, false);

    const back = await c.turn("I walk back and look at the rail.", [
      { toolCalls: [move(home)] },
      { toolCalls: [close, note({ planStatus: "done", amount: 1 })] },
      { text: sign, toolCalls: [done, finish] },
    ]);
    assert.equal(back.result.status, "committed", JSON.stringify(c.errors));
    const returned = (await c.row(back.input.operationId)).checkpoint.dmLoop.receipts;
    assert.deepEqual(returned[0].result.value.localTraces, [{ key, sign }]);
    assert.equal(returned[0].result.value.settledPlanKeys, undefined);
    assert.match(returned[0].result.value.traceHint, /operation=set, kind=fact, key, planStatus=done/);
    assert.equal(returned[1].result.ok, false);
    assert.match(returned[1].result.reason, /operation=set/);
    assert.equal(returned[2].result.ok, false);
    assert.deepEqual(returned[3].result.value.plan, { status: "done", retired: true });
    assert.deepEqual(localTraces((await c.state()).dmState, home, 499), []);
  } finally { await c.f.db.close(); }
});
