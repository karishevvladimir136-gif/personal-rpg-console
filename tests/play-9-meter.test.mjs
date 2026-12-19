import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { bound, meter, meteredModel, checkPrice, endpoint, route } from "../scripts/eval/play-9-meter.mjs";

const body = JSON.stringify({ model: route, provider: { allow_fallbacks: false, order: ["openai"] },
  reasoning: { effort: "low" }, max_tokens: 3000, stream: true, messages: [{}] });
const temporary = t => {
  const dir = mkdtempSync(join(tmpdir(), "p9-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "charges.jsonl");
};

test("an uncertain bill survives a process restart and blocks all dispatches", t => {
  const file = temporary(t);
  const first = meter(file, 60, () => 4);
  first.reserve(body);
  const next = meter(file, 60, () => 5);
  assert.throws(() => next.reserve(body), /unverified/);
  assert.equal(next.totals().held, bound(body) / 1e9);
  assert.equal(next.totals().paid, 0);
  assert.throws(() => meter(file, 60.01, () => 1));
});

test("over-budget, route switches and changed prices fail before a call", t => {
  const file = temporary(t);
  assert.throws(() => meter(file, 0.1, () => 1).reserve(body), /budget/);
  assert.throws(() => bound(body.replace("openai/", "other/")));
  assert.throws(() => bound(body.replace("3000", "3001")));
  const model = { id: route, pricing: { prompt: "0.000008", completion: "0.00004" }, supported_parameters: ["tools"] };
  checkPrice(model);
  assert.throws(() => checkPrice({ ...model, pricing: { ...model.pricing, completion: 0.00005 } }));
  assert.equal(meter(file, 1, () => 1).totals().calls, 0);
});

test("a measured zero and an interrupted but priced response are each recorded once", async t => {
  const file = temporary(t);
  const m = meter(file, 2, () => 1);
  let calls = 0;
  const make = opts => ({ async *stream() {
    await opts.fetcher(endpoint, { method: "POST", body });
    if (calls === 1) yield { type: "usage", usage: { providerCostUsd: 0 } };
    else throw Object.assign(Error("dropped"), { detail: { billedUsage: { providerCostUsd: 0.0157654 } } });
  } });
  const dm = meteredModel(make, "stand-in-secret", m, async (url, init) => {
    calls++;
    assert.equal(url, endpoint);
    assert.equal(init.redirect, "error");
    assert.equal(JSON.parse(init.body).provider.max_price.prompt, 8);
  });
  await Array.fromAsync(dm.stream({}));
  await assert.rejects(Array.fromAsync(dm.stream({})), /dropped/);
  assert.deepEqual(meter(file, 2, () => 2).totals(), { calls: 2, paid: 0.0157654, remaining: 1.9842346, held: 0 });
});
