import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { pinDmLoopModel, dmLoopProfile } from "../src/lib/production/dm-loop-pin.ts";
import { compactTable, turnSelection, turnProfile } from "../src/lib/production/compact-astra.ts";
import { compactSingleRole } from "../src/lib/gameplay/dm-loop/compact-single.ts";
import { compactWriter, WRITER_TOOLS } from "../src/lib/gameplay/dm-loop/writer-guidance.ts";
import { dmRoleText, writerRoleText, bookkeeperRoleText } from "../src/lib/gameplay/dm-loop/roles.ts";

const router = { providerId: "openai", modelId: "gpt-6.3-astra", reasoning: "low" };
const base = { providerId: "openai", modelId: "gpt-6-astra", reasoning: "high" };
const settings = { dmTurn: base, split: null, boostNext: true, options: { continuation: "lighter" }, depth: { min: "high", max: "max" } };

test("a named pilot is scoped to single DM and cannot fall back when disabled", async () => {
  assert.equal(compactTable("one", undefined), false);
  assert.equal(compactTable("one", "all"), false);
  assert.equal(compactTable("one", " two "), false);
  assert.equal(compactTable("one", " ONE "), true);
  assert.deepEqual(turnSelection(settings, false), base);
  assert.deepEqual(turnSelection(settings, true), router);
  const split = { ...settings, split: { writer: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" } } };
  assert.equal(turnSelection(split, true), split.split.writer);
  const other = turnProfile(dmLoopProfile(null, base), settings, false);
  assert.equal(other.compactSingle, undefined);
  assert.equal(other.depth, settings.depth);
  const hook = registerHooks({ resolve(specifier, context, next) {
    return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : next(specifier, context);
  } });
  try {
    const { createDmModel } = await import("../src/lib/server/dm/model/index.ts");
    assert.throws(() => createDmModel(router), /disabled/);
    assert.equal(createDmModel(router, {}, true).modelId, router.modelId);
  } finally { hook.deregister(); }
});

test("the compact profile is server-pinned, bounded and immutable across a broken connection", async t => {
  const c = await loopCampaign();
  t.after(() => c.f.db.close());
  const current = await c.settings.read();
  const pin = async claim => turnProfile(await pinDmLoopModel(c.profileRpc, {
    ownerId: c.owner, campaignId: c.cid, operationId: claim.lease.operationId, timeline: await c.f.fence(c.cid),
  }, async () => ({ policy: null, dmTurn: turnSelection(current, true) })), current, false);
  const attempt = await c.turn("I make a promise.", [{ failBefore: "transport" }], { deps: { pin } });
  assert.equal(attempt.result.status, "failed");
  const saved = await c.row(attempt.input.operationId);
  const persisted = saved.checkpoint.dmLoop.pin;
  assert.equal(persisted.effort, "low");
  assert.equal(persisted.compactSingle, true);
  assert.equal(persisted.modelId, router.modelId);
  const { profile } = await c.f.one("select profile from rpg_private.execution_profiles where operation_id=$1 and task='dm.turn'", [attempt.input.operationId]);
  assert.equal(profile.modelId, router.modelId);
  attempt.model.prepare([{ text: "She nods.", toolCalls: [{ name: "finish_turn", arguments: { playerMoment: false, sceneKinds: ["quiet"], spotlight: [] } }] }]);
  const retry = await c.retry(attempt);
  assert.equal(retry.result.status, "committed");
  assert.deepEqual((await c.row(attempt.input.operationId)).checkpoint.dmLoop.pin, persisted);
  assert.ok(retry.model.requests.every(request => request.effort === "low" && request.maxOutputTokens === 3000));
  assert.deepEqual((await c.settings.read()).dmTurn, current.dmTurn);
  for (const [role, reasoning] of [["turn", "low"], ["writer", "low"], ["bookkeeper", "low"], ["pin", "high"]])
    await assert.rejects(c.f.one("select rpg_private.dm_turn_model_selection($1::jsonb,$2)", [JSON.stringify({ ...router, reasoning }), role]));
});

test("both languages distinguish a timed watch from an indefinite wait, in both prompt layouts", () => {
  for (const ru of [true, false]) {
    for (const page of [dmRoleText(ru), writerRoleText(ru), compactSingleRole(ru), compactWriter(WRITER_TOOLS, ru)]) {
      assert.match(page, ru ? /остаток/ : /remaining time/);
      assert.match(page, ru ? /собеседник не слышит/ : /out of earshot/);
      assert.match(page, ru ? /жесте/ : /gesture/);
    }
    for (const page of [dmRoleText(ru), compactSingleRole(ru), bookkeeperRoleText()]) assert.match(page, /returnSign/);
  }
});
