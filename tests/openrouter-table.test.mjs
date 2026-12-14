// Offline. All keys, requests and HTTP responses below are synthetic.
import test from "node:test";
import assert from "node:assert/strict";
import { playTable, routerKey, tableMeter, tableOptions } from "../scripts/eval/openrouter-table.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";

const endpoint = "https://openrouter.ai/api/v1/messages";
const request = (extra = {}) => ({ method: "POST", body: JSON.stringify({
  model: "anthropic/claude-opus-5.5", stream: true, max_tokens: 64000, messages: ["шахта"], ...extra,
}) });
const sse = (model = "claude-opus-5-5", cost = 0.01) => new Response([
  { type: "message_start", message: { model, provider: "Anthropic", usage: { input_tokens: 100,
    cache_creation_input_tokens: 20, cache_read_input_tokens: 30 } } },
  { type: "message_delta", usage: { output_tokens: 25, cost } }, { type: "message_stop" },
].map(event => "data: " + JSON.stringify(event) + "\n\n").join(""));

test("live table requires an explicit opt-in, bounded decimal cap and known options", () => {
  for (const args of [[], ["--go"], ["--cap", "3"], ["--go", "--cap", "1", "--go"],
    ["--go", "--cap", "2", "--env-file"], ["--go", "--cap", "2", "--model", "x"],
    ...["0", "-3", "0.005", "3e0", "NaN", "Infinity", "5.01", "6"].map(v => ["--go", "--cap", v])]) {
    assert.throws(() => tableOptions(args), /Usage/);
  }
  assert.deepEqual(tableOptions(["--cap", "2.50", "--go", "--env-file", "test.env"]), { cap: 2500000, file: "test.env" });
  for (const cap of [NaN, Infinity, 0, -1, 5000001]) assert.throws(() => tableMeter(cap, assert.fail), /Usage/);
});

test("only the two OpenRouter names are eligible, with no implicit file or environment fallback", () => {
  assert.equal(routerKey(undefined, { APP_OPENROUTER_API_KEY: "placeholder" }, assert.fail), "placeholder");
  assert.equal(routerKey("mock", {}, () => 'OTHER=value\r\nexport OPENROUTER_API_KEY="test" # ignored'), "test");
  assert.throws(() => routerKey("mock", { OPENROUTER_API_KEY: "unused" }, () => "OTHER=value"), /Set OPENROUTER/);
  assert.throws(() => routerKey(null, { ANTHROPIC_API_KEY: "unused" }), /Set OPENROUTER/);
});

test("every HTTP request holds its full UTF-8 and output allowance before dispatch", async () => {
  let sent, url, reserved;
  const meter = tableMeter(1e6, async (target, init) => {
    url = target;
    sent = init;
    reserved = meter.stats().held;
    return sse();
  });
  const reply = await meter.fetcher(endpoint, request());
  assert.equal(url, endpoint);
  assert.equal(sent.redirect, "error");
  const body = JSON.parse(sent.body);
  assert.equal(body.max_tokens, 8192);
  assert.deepEqual(body.provider, { order: ["anthropic"], allow_fallbacks: false });
  assert.equal(reserved, (Buffer.byteLength(sent.body) + 2048) * 8 + 8192 * 20);
  assert.match(await reply.text(), /message_stop/);
  assert.deepEqual(meter.stats(), { held: 10000, cap: 1e6, calls: 1, input: 150, output: 25 });
  let dispatched = 0;
  const tight = tableMeter(reserved, async () => { dispatched++; return sse(); });
  await tight.fetcher(endpoint, request());
  await assert.rejects(tight.fetcher(endpoint, request()), /cap reached/);
  assert.equal(dispatched, 1);
});

test("wrong route, model, tiny budget and malformed allowances cannot dispatch", async () => {
  let calls = 0;
  for (const [url, init, cap] of [["https://example.invalid", request(), 1e6], [endpoint, request({ model: "auto" }), 1e6],
    [endpoint, request(), 10000], [endpoint, request({ max_tokens: -1 }), 1e6]]) {
    const meter = tableMeter(cap, async () => { calls++; return sse(); });
    await assert.rejects(meter.fetcher(url, init));
  }
  assert.equal(calls, 0);
});

test("failed or ambiguous responses retain the hold, suppress private text and prevent retries", async () => {
  for (const reply of [() => { throw Error("private"); }, () => new Response("private", { status: 402 }),
    () => sse("wrong-model"), () => new Response("data: private\n\n"), () => new Response(""), () => sse(undefined, 2)]) {
    let calls = 0;
    const meter = tableMeter(3e6, async () => { calls++; return reply(); });
    for (let i = 0; i < 2; i++) await assert.rejects(meter.fetcher(endpoint, request()), error => !error.message.includes("private"));
    assert.ok(meter.stats().held > 0);
    assert.equal(calls, 1);
    assert.throws(() => meter.check());
  }
});

test("solo Russian campaign prints opening and committed narration, then quits", async () => {
  const model = createScriptedDmModel([{ text: "На проволоке блестит капля.", toolCalls: [
    { name: "finish_turn", arguments: { sceneKinds: ["other"], playerMoment: false, spotlight: [] } },
  ] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const lines = [];
  let turns = 0;
  await playTable(model, ["", "/roll", "Смотрю на проволоку.", "/quit", "ignored"], text => lines.push(text), () => { turns++; });
  assert.equal(turns, 1);
  assert.equal(model.requests.length, 1);
  assert.match(lines.join("\n"), /На проволоке блестит капля/);
  assert.doesNotMatch(lines.join("\n"), /finish_turn|private_notes|Сорок лет назад|ignored/);
});
