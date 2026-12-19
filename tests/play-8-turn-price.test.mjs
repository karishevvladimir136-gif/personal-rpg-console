import test from "node:test";
import assert from "node:assert/strict";
import { cachePercent, recordedTurnCost, turnPrice } from "../src/lib/ui/turn-costs.ts";

test("turn prices distinguish missing usage, a genuine zero and a fraction of a cent", () => {
  const cost = (costUsd, cacheReadShare, requests = 1) =>
    turnPrice(recordedTurnCost({ requests, costUsd, cacheReadShare }));
  assert.equal(cost(0, null), "—");
  assert.equal(cost(0, 0, 0), "—");
  assert.equal(cost(0, 0), "$0.00");
  assert.equal(cost(0.00003, 0.25), "<$0.0001");
  assert.equal(cost(0.00376, 0.25), "$0.0038");
  assert.equal(cost(0.1563, null), "$0.1563");
  assert.equal(cost(1.547, 0), "$1.55");
  assert.equal(cachePercent(null), "—");
  assert.equal(cachePercent(0), "0%");
  assert.equal(cachePercent(0.546), "54.6%");
});
