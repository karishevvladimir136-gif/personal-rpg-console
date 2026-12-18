import test from "node:test";
import assert from "node:assert/strict";
import { dietArguments, dietMessages } from "../src/lib/gameplay/dm-loop/diet/runtime-hooks.ts";
import { gateCampaign } from "../scripts/eval/brass-gate.mjs";
import { dmLoopToolset } from "../src/lib/gameplay/dm-loop/loop.ts";
import { compactToolset, compactSingleRole, singlePages, reserveNames } from "../src/lib/gameplay/dm-loop/compact-single.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";

function shape(value) {
  const copy = structuredClone(value);
  function visit(schema) {
    delete schema.description;
    if (schema.items) visit(schema.items);
    for (const prop of Object.values(schema.properties ?? {})) visit(prop);
  }
  for (const tool of copy) {
    delete tool.description;
    visit(tool.input_schema ?? tool.parameters);
  }
  return copy;
}

test("both transports retain the original constraints, including fields literally named description", () => {
  const before = JSON.stringify(dmLoopToolset);
  const small = compactToolset(dmLoopToolset);
  assert.equal(small.tools, dmLoopToolset.tools);
  for (const provider of ["anthropic", "openai"]) {
    assert.deepEqual(shape(small[provider]), shape(dmLoopToolset[provider]));
    assert.ok(JSON.stringify(small[provider]).length < 0.72 * JSON.stringify(dmLoopToolset[provider]).length);
  }
  assert.equal(before, JSON.stringify(dmLoopToolset));
});

test("a successful read opens all tools while a narration correction keeps the prefix", () => {
  const select = singlePages(dmLoopToolset);
  for (const combat of [true, false]) {
    const start = select(combat, []);
    assert.equal(select(combat, [{ call: { name: "roll" }, result: { ok: true } }]), start);
    for (const provider of ["openai", "anthropic"]) {
      const first = start[provider].map(tool => tool.name);
      assert.equal(first.includes("combat"), combat);
      if (combat) {
        const tool = start[provider].find(tool => tool.name === "combat");
        const schema = tool.parameters ?? tool.input_schema;
        assert.equal(schema.properties.action.enum.includes("start"), false);
        assert.equal(schema.properties.action.enum.includes("attack"), true);
        assert.ok(schema.required.every(key => Object.hasOwn(schema.properties, key)));
        assert.equal(schema.properties.hp, undefined);
        if (provider === "openai") assert.deepEqual(schema.required, Object.keys(schema.properties));
      }
      for (const name of ["query_state", "roll", "finish_turn", "ask_check"]) assert.ok(first.includes(name));
      const guide = start[provider].find(tool => tool.name === "query_state").description;
      for (const name of dmLoopToolset.tools.map(tool => tool.name)) assert.ok(first.includes(name) || guide.includes(name));
    }
    assert.deepEqual(select(combat, [{ call: { name: "query_state" }, result: { ok: true } }]), compactToolset(dmLoopToolset));
    for (const name of ["finish_turn", "roll", "query_state"]) {
      assert.equal(select(combat, [{ call: { name }, result: { ok: false } }]), start);
    }
  }
});

test("only the single DM opts in and a retry retains the profile and the accepted item", async t => {
  const c = await gateCampaign();
  t.after(() => c.f.db.close());
  const close = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
  const pin = (await c.deps(null)).pin;
  const text = "Ты подбираешь синюю бусину.";
  const item = { name: "item", arguments: { action: "create", name: "Синяя бусина", category: "misc", quantity: 1, ownerRef: c.hero } };
  const attempt = await c.turn("Подбираю синюю бусину.", [
    { text, toolCalls: [item] }, { failBefore: "transport" },
  ], { deps: { pin: async claim => ({ ...await pin(claim), compactSingle: true }) } });
  assert.equal(attempt.result.status, "failed");
  const prior = await c.row(attempt.input.operationId);
  assert.equal(prior.checkpoint.dmLoop.pin.compactSingle, true);
  assert.ok(prior.checkpoint.dmLoop.receipts.some(r => r.call.name === "item" && r.result.ok));
  const { source } = prior;
  const build = (extra, options, input = attempt.input) =>
    buildDmLoopContext({ ...source, ...extra }, input, options);
  const full = build({}, {});
  const small = build({}, { compactSingle: true });
  assert.equal(full.compactSingle, undefined);
  assert.equal(small.compactSingle, "scene");
  assert.ok(small.system[0].text.length < full.system[0].text.length * 0.5);
  assert.deepEqual(small.system.slice(1), full.system.slice(1));
  assert.equal(small.user, full.user);
  assert.equal(small.memoryQuery, full.memoryQuery);
  assert.deepEqual(build({}, { role: "writer", compactSingle: true }), build({}, { role: "writer" }));
  for (const change of [{ company: true }, { pureSimulation: true }, { narration: "literary" }]) {
    const data = { dmOptions: { ...source.dmOptions, ...change } };
    assert.deepEqual(build(data, { compactSingle: true }), build(data, {}));
  }
  attempt.model.prepare([{ toolCalls: [close] }]);
  const retry = await c.retry(attempt);
  assert.equal(retry.result.status, "committed");
  assert.equal(retry.result.narration.trim(), text);
  const last = retry.model.requests.at(-1);
  assert.ok([true, false].some(ru => last.system[0].text.startsWith(compactSingleRole(ru))));
  assert.deepEqual(last.toolset.anthropic, singlePages(dmLoopToolset)(false, []).anthropic);
  const rows = (await c.state()).items.filter(i => i.name === "Синяя бусина");
  assert.deepEqual(rows.map(i => [i.quantity, i.owner_entity_id]), [[1, c.hero]]);
  const reread = await c.f.runtime(c.cid, "play");
  assert.equal(reread.turns.find(x => x.id === attempt.input.operationId).narration.trim(), text);
  const load = await c.turn("Сколько времени?", [
    { toolCalls: [{ name: "query_state", arguments: { topic: "time" } }] },
    { text: "У шахты всё ещё светло.", toolCalls: [close] },
  ], { deps: { pin: async claim => ({ ...await pin(claim), compactSingle: true }) } });
  assert.equal(load.result.status, "committed");
  assert.equal(load.model.requests[0].toolset.anthropic.some(tool => tool.name === "combat"), false);
  assert.deepEqual(load.model.requests[1].toolset.anthropic, compactToolset(dmLoopToolset).anthropic);
  const normal = await c.turn("Стою.", [{ text: "На ступенях блестит вода.", toolCalls: [close] }]);
  assert.equal(normal.result.status, "committed");
  assert.deepEqual(normal.model.requests[0].toolset, dmLoopToolset);
});

test("combat abbreviations stay in the provider payload and cannot replace local keys or player prose", () => {
  const id = "e256d666-9385-4227-8dd5-2b0b886fe3eb";
  const context = { combatHandles: { toHandle: new Map([[id, "p2"]]), toId: new Map([["p2", id]]) } };
  const args = { actorRef: "p2", spotlight: ["p2"], reason: "p2", alias: "p2" };
  assert.deepEqual(dietArguments(context, args, { localKeys: new Set() }), { ...args, actorRef: id, spotlight: [id] });
  assert.deepEqual(dietArguments(context, args, { localKeys: new Set(["p2"]) }), args);
  const text = { role: "user", text: id };
  const receipt = { role: "tool_results", results: [{ output: id, callId: id, isError: false }] };
  const [user, tools] = dietMessages(context, [text, receipt]);
  assert.equal(user, text);
  assert.equal(tools.results[0].output, "p2");
  assert.equal(tools.results[0].callId, id);
  assert.equal(receipt.results[0].output, id);
  reserveNames(context.combatHandles, [" P2 "]);
  assert.deepEqual(dietArguments(context, args, { localKeys: new Set() }), args);
  assert.equal(dietMessages(context, [receipt])[0].results[0].output, id);
});
