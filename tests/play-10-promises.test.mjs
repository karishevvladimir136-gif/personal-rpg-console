import assert from "node:assert/strict";
import test from "node:test";
import { runtimeFixture } from "./phase2-runtime-fixtures.mjs";
import { ShadowState } from "../src/lib/gameplay/dm-loop/shadow.ts";
import { DM_LOOP_DEFAULT_LIMITS } from "../src/lib/gameplay/dm-loop/limits.ts";
import { executeDmLoopTool } from "../src/lib/gameplay/dm-loop/execute.ts";
import { agencyNote, waivedAppointment } from "../src/lib/gameplay/dm-loop/player-agency.ts";
import { serializePlan } from "../src/lib/gameplay/dm-loop/plans.ts";

const decision = input => ({ input: { input, mode: "game" }, receipts: [], checks: [] });
const call = (name, args) => ({ name, arguments: args });
const wait = (minutes, waiting = true) => call("advance_time", { minutes, waiting, reason: "Watch" });
const breakfast = { action: "create", title: "Breakfast with Nika", kind: "promise", counterpartRef: "Nika",
  locationRefs: ["Scales"], dueInMinutes: 30, appointmentLeadMinutes: 10 };

function setup(line = "I accept.") {
  const { source, input } = runtimeFixture();
  const campaign_id = input.campaignId;
  source.snapshot.entities.push({ ...source.snapshot.entities[0], id: "sister", name: "Nika", kind: "npc" });
  source.snapshot.locations.push(...["Scales", "Hill"].map(name => ({
    id: name.toLowerCase(), name, campaign_id, revision: 1, status: "visited", description: name,
  })));
  source.snapshot.publicState.current_location_id = "hill";
  const shadow = new ShadowState(source, input.operationId);
  const ctx = { checks: [], receipts: [], toolCalls: 0, language: "en", input: { ...input, input: line }, limits: DM_LOOP_DEFAULT_LIMITS };
  const doCall = tool => {
    const { result } = executeDmLoopTool(shadow, tool, ctx);
    ctx.receipts.push({ call: tool, result });
    return result;
  };
  return { shadow, ctx, doCall };
}

test("Qualified, ambiguous and quoted words do not waive a meeting", () => {
  const titles = ["Breakfast with Nika", "Breakfast with Ivan"];
  for (const line of ["I skip breakfast.", "I skip breakfast with Nika?", "I skip breakfast with Nika if she's gone.",
    'I say "skip breakfast with Nika"', "Я не пропускаю завтрак.", "Проматываю время до завтрака."])
    assert.equal(waivedAppointment(decision(line), [...titles, "Завтрак с Никой"]), -1, line);
  assert.equal(waivedAppointment(decision("I skip breakfast with Nika and wait."), titles), 0);
  assert.equal(waivedAppointment(decision("Пропускаю завтрак и жду."), ["Завтрак с Никой"]), 0);
});

test("A confirmed public appointment competes with local signs. An earlier remote sign stays private", () => {
  for (const [where, minute, elapsed, sign, appointment] of [
    ["scales", 3, 20, false, true], ["hill", 3, 3, true, false],
    ["hill", 20, 20, true, true], ["hill", 21, 20, false, true],
  ]) {
    const { shadow, ctx, doCall } = setup();
    const created = doCall(call("quest", breakfast));
    assert.ok(created.ok, JSON.stringify(created));
    shadow.source.privateState.fact.plan_boat = serializePlan({ key: "plan_boat", status: "open",
      actorId: null, goal: "secret plan", consequence: "undiscovered result", warning: "A bell rings",
      dueWorldMinutes: 45, setAtWorldMinutes: 0, interruption: { place: where, minute } });
    ctx.input.input = "I wait for an hour.";
    const result = doCall(wait(60));
    assert.equal(result.value.minutes, elapsed);
    assert.equal(result.value.pause.remainingMinutes, 60 - elapsed);
    assert.deepEqual(result.value.pause.signs, sign ? ["A bell rings"] : []);
    assert.equal(!!result.value.pause.appointment, appointment);
    assert.doesNotMatch(JSON.stringify(result), /secret plan|undiscovered result|plan_boat/);
    assert.equal(shadow.snapshot.publicState.current_location_id, "hill");
    if (appointment) {
      assert.match(agencyNote(ctx.receipts, "", false), /Breakfast with Nika.*Scales.*10 min/);
      ctx.input.input = "I go to the scales.";
      assert.equal(doCall(call("move_party", { placeRef: "Scales", minutes: 6 })).ok, false);
      assert.equal(shadow.worldMinutes, elapsed);
    }
  }
});

test("A deadline alone, cancellation, waiver and malformed meetings cannot force a reminder", () => {
  for (const extra of [{ kind: "quest" }, { locationRefs: [] }, { appointmentLeadMinutes: 30 }, { dueInMinutes: 0 }]) {
    const { doCall, shadow } = setup();
    assert.equal(doCall(call("quest", { ...breakfast, ...extra })).ok, false);
    assert.equal(shadow.snapshot.quests.length, 0);
  }
  assert.equal(setup("I promise nothing.").doCall(call("quest", breakfast)).ok, false);
  for (const variant of ["ordinary", "cancelled", "waived", "completed"]) {
    const { ctx, doCall } = setup();
    const args = { ...breakfast };
    if (variant === "ordinary") delete args.appointmentLeadMinutes;
    const opened = doCall(call("quest", args));
    assert.ok(opened.ok, JSON.stringify(opened));
    if (variant === "cancelled" || variant === "completed")
      assert.ok(doCall(call("quest", { action: variant === "cancelled" ? "fail" : "complete", questRef: opened.value.id })).ok);
    ctx.input.input = variant === "waived" ? "I skip breakfast and wait." : "I wait.";
    const time = doCall(wait(60));
    assert.equal(time.value.minutes, 60);
    assert.equal(time.value.pause, undefined);
  }
});
