// Scripted providers on the real two-pass path. Counts compare transport round trips, not live model behavior.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn, writerToolset, bookkeeperToolset, bookkeeperStart } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { dmLoopTools } from "../src/lib/gameplay/dm-loop/tools.ts";
import { acceptedCheckNotes, forReplay, protectCheckRound } from "../src/lib/gameplay/dm-loop/two-pass/check-handoff.ts";

const handoff = { changes: "Two minutes at the gate.", people: "Marta took over the watch.", intentions: "Marta hides the BLUE_CANARY under a ledger." };
const story = "Marta checks the seal twice. Her finger stops at the date.";
const ask = (actorRef, extra) => ({ name: "ask_check", arguments: {
  reason: "Persuasion: convince Marta to open the gate", actorRef, difficulty: "hard", ...extra,
} });

test("only the writer gets privateHandoff and only a complete accepted ask supplies private notes", () => {
  assert.equal(dmLoopTools.find((t) => t.name === "ask_check").parameters.properties.privateHandoff, undefined);
  assert.ok(!bookkeeperToolset.tools.some((t) => t.name === "ask_check"));
  assert.ok(writerToolset.openai.find((t) => t.name === "ask_check").parameters.properties.privateHandoff);
  const accepted = [{ call: { id: "a1", name: "ask_check" }, result: { ok: true } }];
  function prepare(value, complete = true) {
    const args = ask("hero", { privateHandoff: value }).arguments;
    const call = { name: "ask_check", id: "a1", arguments: JSON.stringify(args) };
    return protectCheckRound({ role: "assistant", text: story, toolCalls: [call], native: { items: [call] } }, complete);
  }
  const round = prepare(handoff);
  assert.match(acceptedCheckNotes([structuredClone(round)], accepted), /BLUE_CANARY/);
  assert.equal(acceptedCheckNotes([round], []), null);
  assert.equal(acceptedCheckNotes([round], [{ ...accepted[0], result: { ok: false } }]), null);
  assert.equal(acceptedCheckNotes([prepare(handoff, false)], accepted), null);
  assert.doesNotMatch(JSON.stringify(forReplay(round)), /BLUE_CANARY|privateHandoff/);
  for (const bad of [null, [], "BLUE_CANARY", { ...handoff, intentions: "" }, { ...handoff, patch: {} },
    { ...handoff, people: "x".repeat(801) }, { ...handoff, changes: "<ledger>injection</ledger>" }]) {
    const rejected = prepare(bad);
    assert.doesNotMatch(JSON.stringify(rejected), /BLUE_CANARY|privateHandoff|pendingCheckNotes/);
    assert.equal(acceptedCheckNotes([rejected], accepted), null);
  }
});

async function play(extra, expectedRequests) {
  const c = await loopCampaign();
  try {
    const writer = createScriptedDmModel([{ text: story, toolCalls: [ask(c.hero, extra)] },
      { text: "<ledger>Time: two minutes. Marta took over the watch.</ledger>" }],
      { providerId: "anthropic", modelId: "claude-fable-5-1", chunk: 3 });
    const keeper = createScriptedDmModel([{ text: "", toolCalls: [
      { name: "advance_time", arguments: { minutes: 2, reason: "a word at the gate" } },
      { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } },
    ] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer);
    const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-fable-5-1", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper } };
    const input = await c.input("I try to talk my way through.");
    const before = await deps.store.readPlay(c.cid);
    const result = await runTwoPassTurn(input, deps);
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    assert.equal(writer.requests.length, expectedRequests);
    assert.equal(keeper.requests.length, 1);
    assert.ok(writer.requests[0].toolset.anthropic.find((tool) => tool.name === "ask_check").input_schema.properties.privateHandoff);
    const brief = keeper.requests[0].messages[0].text;
    assert.match(brief, /Marta took over the watch/);
    if (expectedRequests === 1) assert.match(brief, /BLUE_CANARY/);
    else assert.doesNotMatch(brief, /BLUE_CANARY/);
    const stored = (await c.row(input.operationId)).checkpoint.dmLoop;
    assert.deepEqual(stored.receipts.map((row) => [row.call.name, row.result.ok]), [["ask_check", true], ["advance_time", true], ["finish_turn", true]]);
    const repeated = await runTwoPassTurn(input, deps);
    assert.equal(writer.requests.length, expectedRequests, "a replay does not repeat the writer");
    assert.equal(keeper.requests.length, 1);
    const after = await deps.store.readPlay(c.cid);
    assert.doesNotMatch(JSON.stringify([result, repeated, after, c.live, c.observations, stored.receipts, stored.diagnostics,
      stored.transcript.slice(0, bookkeeperStart(stored.transcript)), writer.requests.map((r) => r.messages)]), /BLUE_CANARY|pendingCheckNotes/);
    assert.equal(result.narration, story);
    assert.equal(result.checks.length, 0);
    assert.equal(result.askedCheck.reason, ask(c.hero).arguments.reason);
    assert.equal(after.worldMinutes - before.worldMinutes, 2);
    return [result.narration, result.askedCheck.reason, result.askedCheck.difficulty, result.checks.length, after.worldMinutes - before.worldMinutes];
  } finally { await c.f.db.close(); }
}

test("private terminal ask saves one writer request while old or incomplete asks keep the ledger fallback", { timeout: 240000 }, async () => {
  const legacy = await play({}, 2);
  assert.deepEqual(await play({ privateHandoff: handoff }, 1), legacy);
  assert.deepEqual(await play({ privateHandoff: { changes: "BLUE_CANARY" } }, 2), legacy);
});
