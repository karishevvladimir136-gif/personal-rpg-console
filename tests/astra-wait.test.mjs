import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { firstInterruption, serializePlan } from "../src/lib/gameplay/dm-loop/plans.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";

test("A wait stops at the first local opportunity, regardless of the nearest secret or remote deadline", () => {
  const base = { key: "plan_boat", goal: "leave", warning: "a bell", status: "open", dueWorldMinutes: 25, setAtWorldMinutes: 1,
    actorId: null, consequence: "hidden", interruption: { place:"quay", minute:16 } };
  const fact = {
    plan_boat: serializePlan(base),
    plan_rival: serializePlan({...base, interruption:undefined, dueWorldMinutes:3}),
    plan_bird: serializePlan({...base, interruption:{ place:"woods", minute:4 }}),
    plan_dropped: serializePlan({...base, status:"dropped", interruption:{ place:"quay", minute:5 }}),
    plan_boat2: serializePlan({...base, warning:"rope falls", interruption:{place:"quay",minute:16}}),
    plan_flood: serializePlan({...base, warning:"water", interruption:{place:"quay",minute:18}}),
  };
  assert.deepEqual(firstInterruption({fact}, "quay", 2, 36), {elapsed:14,warnings:["a bell","rope falls"]});
  assert.equal(firstInterruption({fact}, "quay", 2, 13), null);
  assert.equal(firstInterruption({fact}, null, 2, 40), null);
  assert.equal(firstInterruption({fact}, "quay", 18, 40), null);
  assert.deepEqual(firstInterruption({fact}, "quay", 16, 30), {elapsed:2,warnings:["water"]});
});

test("An actual advance_time wait records the interval exactly once, both DM roles get the cue in advance", async () => {
  const c = await loopCampaign();
  const finish = { name:"finish_turn", arguments:{ sceneKinds:["exploration"], spotlight:[], playerMoment:false } };
  try {
    const before = await c.state();
    const note = { name:"note_world", arguments:{ kind:"fact", operation:"set", key:"plan_departure", value:"Private departure",
      warning:"The boat draws level", warningInMinutes:7, dueInMinutes:30, consequence:"Gone beyond the bend" }};
    const start = await c.turn("I stand at the quay.", [{ text:"It is quiet.",toolCalls:[note,finish] }]);
    assert.equal(start.result.status,"committed",JSON.stringify(c.errors));
    const source = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r",[c.owner,c.cid])).r;
    const input = await c.input("I wait for the boat and wave when it arrives.");
    for (const role of ["writer","bookkeeper"]) {
      const ctx = buildDmLoopContext(source,input,{role});
      assert.match(JSON.stringify([ctx.system,ctx.messages]),/waiting=true/,role);
    }
    const wait = { name:"advance_time", arguments:{ minutes:50, waiting:true, reason:"By the water" } };
    const turn = await c.turn(input.input,[{text:"",toolCalls:[wait]},{text:"The boat draws level. You wave.",toolCalls:[finish]}],{input});
    assert.equal(turn.result.status,"committed",JSON.stringify(c.errors));
    const end = await c.state();
    assert.equal(Number(end.runtime.world_minutes)-Number(before.runtime.world_minutes),7);
    assert.doesNotMatch(JSON.stringify(end.scenes), /Private departure|Gone beyond/);
    assert.equal(firstInterruption(end.dmState,end.publicState.current_location_id,Number(end.runtime.world_minutes),40),null);
  } finally { await c.f.db.close(); }
});
