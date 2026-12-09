// MERGE_ROUND_3 decision 11 (docs/stages/MERGE_ROUND_3.md): the out-of-game question's HTTP 409 on PLAYTEST_MODEL_1's
// campaign. Rebuilt on the sandbox (scripts/merge-round-3/rebuild-409.mjs: a campaign through the wizard's routes, turns
// laid by the scripted DM, a take-back): the out-of-game turn's claim came back without the timeline fence and runTurn
// refused it «conflict» before any model call. A wizard campaign has the World Logic takeover active; two older Astra
// claim wrappers guard their branch with «runtime_identity<>'astra-primary-v1' or not takeover», which is null — not
// true — for an out-of-game turn (no runtime identity), so they put the turn's unstamped stored source in place of the
// fenced one. Migration 202612120106 stamps the claim's source with the current fence as the outermost step.
// Disposable PGlite, synthetic turns, scripted models; no model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { runTurn } from "../src/lib/gameplay/turn-engine.ts";
import { loopFeedbackProvider } from "../src/lib/gameplay/dm-loop/feedback.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const never = { plan: async () => { throw new Error("never"); }, narrate: async () => { throw new Error("never"); }, feedback: async () => { throw new Error("never"); } };

/** The takeover the opening applies to a wizard campaign (migration 202610060043: the same call, the same expectations). */
async function takeOver(c) {
  const f = c.f;
  // The structured hero's opening sets this profile before the takeover (tests/dm-model-choice.test.mjs does the same).
  const foundation = await f.one("select world from rpg_private.world_foundations where campaign_id=$1", [c.cid]);
  const play = await f.runtime(c.cid, "play");
  await f.runtime(c.cid, "configure", { requestId: randomUUID(), campaignId: c.cid, expectedRevision: play.revision,
    configuration: { profile: "console-basic-v1", controlledEntityIds: [c.hero], presentEntityIds: foundation.world.actors.map((actor) => actor.entityId),
      nearbyStorageIds: play.configuration?.nearbyStorageIds ?? [], safeLocationIds: play.configuration?.safeLocationIds ?? [], itemRules: play.configuration?.itemRules ?? [] } });
  const row = await f.one(`select r.revision runtime_revision,p.revision public_revision,w.revision world_revision,
    encode(sha256(convert_to(w.world::text,'UTF8')),'hex') world_digest,t.head_manifest_id head_id,
    (select coalesce(max(sequence),0) from rpg_private.world_events where campaign_id=r.campaign_id) world_event_sequence
    from rpg_private.runtime_state r join public.rpg_public_state p using(campaign_id) join rpg_private.world_foundations w using(campaign_id)
    join rpg_private.timeline_campaigns tc using(campaign_id) join rpg_private.timelines t on t.id=tc.active_timeline_id where r.campaign_id=$1`, [c.cid]);
  await f.runtime(c.cid, "astra_takeover", { requestId: randomUUID(), campaignId: c.cid, timeline: await f.fence(c.cid),
    expectedRuntimeRevision: row.runtime_revision, expectedWorldRevision: row.world_revision, expectedPublicRevision: row.public_revision,
    expectedHeadId: row.head_id, expectedWorldDigest: row.world_digest, expectedWorldEventSequence: row.world_event_sequence });
  return (await f.one("select rpg_private.astra_takeover_active($1) active", [c.cid])).active;
}
const ask = async (c, text, answer) => {
  const model = createScriptedDmModel([{ text: JSON.stringify({ narration: answer.narration, guidanceProposal: null, teachingCandidate: null, ...(answer.rewind ? { rewind: answer.rewind } : {}) }) }]);
  const { store } = await c.deps(createScriptedDmModel([]));
  const input = await c.input(text, "ooc");
  return { input, result: await runTurn(input, { store, provider: loopFeedbackProvider(model, "medium", never), ...(answer.deps ?? {}) }) };
};

test("decision 11: on a campaign with the World Logic takeover (as the wizard makes one), the out-of-game claim carries the timeline fence and the question commits", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    // Right after the opening, as the opening's own step applies it to a wizard campaign.
    assert.equal(await takeOver(c), true, "the takeover is active, as on the playtest's campaign");
    for (let n = 1; n <= 3; n++) {
      const played = await c.turn(`I watch the Office steps (${n}).`, [{ text: `Turn ${n}. `, toolCalls: [{ name: "advance_time", arguments: { minutes: 5, reason: "Talk" } }, finish] }]);
      assert.equal(played.result.status, "committed", `a DM-loop game turn plays on after the takeover: ${JSON.stringify(c.errors)}`);
    }

    // The cause, pinned: the older chain hands back the out-of-game source without the fence; the outer step stamps it.
    const fence = await c.f.fence(c.cid);
    const probe = await c.input("Out of game: a probe.", "ooc");
    await c.f.runtime(c.cid, "begin", { operationId: probe.operationId, campaignId: c.cid, expectedRevision: probe.expectedRevision,
      mode: "ooc", input: probe.input, companionId: null, listenerIds: [], mechanic: null }, fence);
    const inner = (await c.f.one("select public.rpg_runtime_before_claim_fence($1,$2,'claim',$3::jsonb,$4::jsonb) result",
      [c.owner, c.cid, JSON.stringify({ operationId: probe.operationId }), JSON.stringify(fence)])).result;
    assert.equal(inner.source.runtime.timeline, undefined, "the older chain drops the fence (the cause)");
    assert.ok(inner.source.astraSettlementJobs !== undefined || inner.source.astraProgressionState !== undefined, "through the Astra-only branch");
    await c.f.one("update rpg_private.turns set lease_until=now()-interval '1 second' where id=$1", [probe.operationId]);
    const outer = await c.f.runtime(c.cid, "claim", { operationId: probe.operationId }, fence);
    assert.deepEqual(outer.source.runtime.timeline, fence);
    assert.deepEqual(outer.source.snapshot.timeline, fence);
    assert.ok(outer.source.runtime.turns.every((turn) => JSON.stringify(turn.timeline) === JSON.stringify(fence)));

    // The out-of-game question itself, as the app runs it: it commits; before, it was «conflict» before any model call.
    const word = "Out of game, from the table: we have about ten turns left tonight. Please move the story toward the mine.";
    const asked = await ask(c, word, { narration: "Understood — I'll bring the road to the pit within the next few turns." });
    assert.equal(asked.result.status, "committed", JSON.stringify(c.errors));
    assert.equal((await c.f.one("select narration from rpg_private.turns where id=$1", [asked.input.operationId])).narration,
      "Understood — I'll bring the road to the pit within the next few turns.");
    // And a game turn after it still plays.
    const after = await c.turn("We set off.", [{ text: "The road climbs. ", toolCalls: [finish] }]);
    assert.equal(after.result.status, "committed", JSON.stringify(c.errors));
  } finally { await c.f.db.close(); }
});

test("decision 11: a stamped source is unchanged by the outer stamp (a game turn's claim, a campaign without the takeover)", { timeout: 240_000 }, async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    await c.turn("I look.", [{ text: "Dusk. ", toolCalls: [finish] }]);
    assert.equal((await c.f.one("select rpg_private.astra_takeover_active($1) active", [c.cid])).active, false);
    const fence = await c.f.fence(c.cid);
    const probe = await c.input("Out of game: a probe.", "ooc");
    await c.f.runtime(c.cid, "begin", { operationId: probe.operationId, campaignId: c.cid, expectedRevision: probe.expectedRevision,
      mode: "ooc", input: probe.input, companionId: null, listenerIds: [], mechanic: null }, fence);
    const inner = (await c.f.one("select public.rpg_runtime_before_claim_fence($1,$2,'claim',$3::jsonb,$4::jsonb) result",
      [c.owner, c.cid, JSON.stringify({ operationId: probe.operationId }), JSON.stringify(fence)])).result;
    const restamped = (await c.f.one("select rpg_private.timeline_stamp($1::jsonb,$2::jsonb,false) result", [JSON.stringify(inner.source), JSON.stringify(fence)])).result;
    assert.deepEqual(restamped, inner.source, "without the takeover the source was already stamped; the outer step changes nothing");
  } finally { await c.f.db.close(); }
});
