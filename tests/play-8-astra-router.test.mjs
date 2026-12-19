// Offline wire fixtures only. Even the PGlite turn injects a local HTTP recorder.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { gateCampaign } from "../scripts/eval/brass-gate.mjs";
import { runDmLoopTurn } from "../src/lib/gameplay/dm-loop/loop.ts";
import { OPENROUTER_ASTRA_MODEL as modelId, dmModelSpec, dmUsageCost } from "../src/lib/model-runtime/dm-models.ts";

const hook = registerHooks({ resolve(specifier, context, next) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : next(specifier, context);
} });
const { openRouterAstraRequestBody: body, createOpenRouterAstraDmModel: make } =
  await import("../src/lib/server/dm/model/openrouter-astra.ts");
const { createDmModel, createOpenAiDmModel, openAiRequestBody, compileToolset } = await import("../src/lib/server/dm/model/index.ts");
hook.deregister();

const model = "openai/gpt-6.3-astra";
const fakeKey = "fixture-only";
const toolset = compileToolset([{ name: "look", description: "Inspect the quay.",
  parameters: { type: "object", properties: { item: { type: "string" }, detail: { type: "string", optional: true } } } }]);
const system = (turn = 0) => [
  { text: "Rule", cache: true }, { text: "Canon", cache: true },
  ...Array.from({ length: 1 + turn * 2 }, (_, i) => ({ text: "Line " + i, story: true, cache: true })),
  { text: "People " + turn, cache: true, breakpoint: false }, { text: "Now " + turn, cache: false },
];
const request = (turn = 0) => ({ system: system(turn), toolset, cacheKey: "campaign-a", operationId: "op-" + turn,
  messages: [{ role: "user", text: "Что здесь? " + turn }], effort: "low", maxOutputTokens: 5000 });
const usage = { prompt_tokens: 2000, completion_tokens: 10, cost: 0.00171,
  prompt_tokens_details: { cached_tokens: 1200, cache_write_tokens: 600 },
  completion_tokens_details: { reasoning_tokens: 3 } };
const start = { model, provider: "OpenAI", choices: [{ index: 0, delta: { role: "assistant" } }] };
const piece = (delta, finish_reason = null) => ({ choices: [{ index: 0, delta, finish_reason }] });
const tool = (index, id, name, args) => ({ index, id, type: "function", function: { name, arguments: args } });
const end = piece({}, "tool_calls");
function stream(rows, done = true) {
  const events = rows.map(row => "data: " + JSON.stringify(row) + "\n\n").join("");
  return new Response(": processing\n\n" + events + (done ? "data: [DONE]\n\n" : ""));
}
const collect = async (adapter, req = request()) => Array.fromAsync(adapter.stream(req));

test("Astra uses only the router, omits optional schema fields, and keeps a model-scoped campaign key", () => {
  const a = body(request()), b = body(request(1));
  assert.equal(a.model, model);
  assert.deepEqual(a.provider, { order: ["openai"], allow_fallbacks: false, require_parameters: true });
  assert.deepEqual(a.reasoning, { effort: "low", exclude: true });
  assert.equal(a.max_tokens, 3000);
  assert.deepEqual(a.tools[0].function.parameters.required, ["item"]);
  assert.equal(a.tools[0].function.strict, false);
  assert.deepEqual(a.messages.slice(0, 3), b.messages.slice(0, 3));
  assert.equal(a.session_id, b.session_id);
  assert.equal(a.session_id, a.prompt_cache_key);
  assert.match(a.session_id, /^[a-f0-9]{64}$/);
  assert.notEqual(a.session_id, body({ ...request(), cacheKey: "campaign-b" }).session_id);
  assert.equal(body({ ...request(), cacheKey: undefined }).session_id, undefined);
  assert.doesNotMatch(JSON.stringify(a), /campaign-a|op-0/);
  assert.throws(() => body({ ...request(), effort: "medium" }), /low effort/);
  assert.throws(() => createDmModel({ providerId: "openai", modelId }), /disabled/);
  assert.equal(createDmModel({ providerId: "openai", modelId }, { fetcher: assert.fail }, true).modelId, modelId);
  assert.throws(() => createOpenAiDmModel(modelId));
  assert.throws(() => openAiRequestBody(modelId, request()));
});

test("the rolling history cache leaves fresh rows and the live dossier together in original order", () => {
  const native = n => openAiRequestBody("gpt-6-astra", request(n)).input;
  const text = message => Array.isArray(message.content) ? message.content[0].text : message.content;
  for (const n of [0, 1, 3, 4, 5, 100, 101]) {
    const rows = system(n);
    for (const messages of [native(n), body(request(n)).messages]) {
      assert.equal(messages.slice(0, -1).map(text).join("\n\n"), rows.map(row => row.text).join("\n\n"));
      assert.ok(!text(messages[2]).includes("People"));
      assert.ok(text(messages[3]).includes("People " + n));
    }
  }
  assert.deepEqual(native(4).slice(0, 3), native(5).slice(0, 3));
  assert.deepEqual(native(100).slice(0, 3), native(101).slice(0, 3));
  assert.notDeepEqual(native(3)[2], native(4)[2]);
  const edit = request(5);
  edit.system[2].text = "Owner correction";
  assert.notDeepEqual(body(edit).messages[2], body(request(5)).messages[2]);
});

test("metered fragments are reassembled in call order, with no reasoning or native state on replay", async () => {
  let sent;
  const adapter = make({ apiKey: fakeKey, fetcher: async (url, init) => {
    sent = { url, init };
    return stream([start, piece({ content: "Дождь.", reasoning: "SPOILER" }),
      piece({ tool_calls: [tool(1, "b", "second", "{}"), tool(0, "a", "look", '{"item":')] }),
      piece({ tool_calls: [{ index: 0, function: { arguments: '"руда"}' } }] }), end, { choices: [], usage }]);
  } });
  const events = await collect(adapter);
  assert.equal(sent.url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(sent.init.redirect, "error");
  assert.equal(sent.init.headers.authorization, "Bearer " + fakeKey);
  assert.deepEqual(events.map(e => e.type), ["text_delta", "tool_call", "tool_call", "usage", "stop"]);
  assert.deepEqual(events.slice(1, 3).map(e => [e.id, e.arguments]), [["a", '{"item":"руда"}'], ["b", "{}"]]);
  assert.equal(events.at(-1).reason, "tool_use");
  assert.deepEqual(events.at(-2).usage, { inputTokens: 2000, outputTokens: 10, cacheReadTokens: 1200,
    cacheWriteTokens: 600, reasoningTokens: 3, providerCostUsd: usage.cost });
  assert.equal(dmUsageCost(dmModelSpec("openai", modelId), events.at(-2).usage), usage.cost);
  const later = body({ ...request(), messages: [
    ...request().messages,
    { role: "assistant", text: events[0].text, toolCalls: events.slice(1, 3), native: { items: ["SPOILER"] } },
    { role: "tool_results", results: [{ callId: "a", output: "wet", isError: false },
      { callId: "b", output: "declined", isError: true }] },
  ] });
  assert.deepEqual(later.messages.at(-3).tool_calls.map(call => call.id), ["a", "b"]);
  assert.deepEqual(later.messages.at(-1), { role: "tool", tool_call_id: "b", content: "ERROR: declined" });
  assert.doesNotMatch(JSON.stringify([events, later]), /SPOILER|fixture-only/);
});

test("missing charge, wrong upstream, incomplete data or duplicate tool IDs fail before any tool is released", async () => {
  const call = piece({ tool_calls: [tool(0, "a", "look", "{}")] });
  for (const reply of [
    () => stream([{ ...start, model: "other" }, piece({ content: "private" }, "stop"), { usage }]),
    () => stream([{ ...start, provider: "other" }, call, end, { usage }]),
    () => stream([start, call, end, { usage }], false),
    () => stream([start, call, end]),
    ...[null, undefined, -1, "0"].map(cost => () => stream([start, call, end, { usage: { ...usage, cost } }])),
    () => stream([start, call, piece({ tool_calls: [tool(1, "a", "look", "{}")] }), end, { usage }]),
    () => new Response("private " + fakeKey, { status: 520 }),
    () => new Response("private " + fakeKey, { status: 402 }),
    () => { throw Error("private " + fakeKey); },
  ]) {
    let calls = 0;
    const adapter = make({ apiKey: fakeKey, maxRetries: 9, fetcher: async () => { calls++; return reply(); } });
    const emitted = [];
    await assert.rejects(async () => {
      for await (const event of adapter.stream(request())) emitted.push(event);
    }, error => !/private|fixture-only/.test(error.message));
    assert.equal(calls, 1);
    assert.deepEqual(emitted, []);
  }
  await assert.rejects(collect(make({ apiKey: " ", fetcher: assert.fail })), /OPENROUTER_API_KEY/);
});

test("text written after an interactive roll stays behind the call in the stream", async () => {
  const events = await collect(make({ apiKey: fakeKey, fetcher: async () => stream([
    start, piece({ content: "Осматриваешь ворота." }),
    piece({ tool_calls: [tool(0, "a", "ask_check", "{}")] }),
    piece({ content: "Скрытая подсказка." }), end, { usage },
  ]) }));
  assert.deepEqual(events.map(event => event.type), ["text_delta", "tool_call", "text_delta", "usage", "stop"]);
});

test("a reported zero survives, cut commands and refusals do not execute", async () => {
  for (const [finish, reason] of [["length", "max_tokens"], ["content_filter", "refusal"]]) {
    const events = await collect(make({ apiKey: fakeKey, fetcher: async () => stream([
      start, piece({ tool_calls: [tool(0, "a", "look", "{")] }, finish), { usage: { ...usage, cost: 0 } },
    ]) }));
    assert.deepEqual(events.map(e => e.type), ["usage", "stop"]);
    assert.equal(dmUsageCost(dmModelSpec("openai", modelId), events[0].usage), 0);
    assert.equal(events[1].reason, reason);
  }
});

test("two real compact turn requests share their first three wire layers, and persist exactly the router cost", async t => {
  const c = await gateCampaign();
  t.after(() => c.f.db.close());
  const requests = [];
  const adapter = createDmModel({ providerId: "openai", modelId }, { apiKey: fakeKey, fetcher: async (_, init) => {
    requests.push(JSON.parse(init.body));
    return stream([start, piece({ content: "На проводе капля." }),
      piece({ tool_calls: [tool(0, "close-" + requests.length, "finish_turn",
        JSON.stringify({ spotlight: [], sceneKinds: ["quiet"], playerMoment: false }))] }),
      end, { usage }]);
  } }, true);
  const pin = async () => ({ providerId: "openai", modelId, effort: "low", compactSingle: true });
  for (const text of ["Поднимаю глаза.", "Осматриваю провод."]) {
    const input = await c.input(text);
    const turn = await runDmLoopTurn(input, await c.deps(adapter, { pin }));
    assert.equal(turn.status, "committed");
    assert.equal(turn.narration.trim(), "На проводе капля.");
    const saved = (await c.row(input.operationId)).checkpoint.dmLoop;
    assert.equal(saved.pin.modelId, modelId);
    assert.equal(saved.usage.length, 1);
    assert.equal(saved.usage[0].costUsd, usage.cost);
    assert.equal(saved.usage[0].providerCostUsd, usage.cost);
    assert.equal(saved.receipts[0].result.ok, true);
  }
  assert.equal(requests.length, 2);
  const [a, b] = requests;
  assert.equal(a.session_id, b.session_id);
  assert.deepEqual(a.tools, b.tools);
  assert.deepEqual(a.messages.slice(0, 3), b.messages.slice(0, 3));
  assert.notDeepEqual(a.messages[3], b.messages[3]);
  assert.match(b.messages[3].content, /На проводе капля/);
  assert.equal(b.messages.at(-1).content.includes("Осматриваю провод."), true);
  const stable = Buffer.byteLength(JSON.stringify([a.tools, ...a.messages.slice(0, 3)]));
  t.diagnostic(`${stable} identical UTF-8 bytes of tools and initial system messages. No network or provider cache measurement.`);
});
