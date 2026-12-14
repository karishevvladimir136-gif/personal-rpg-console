// Play 7. A new dependency set stands for each reconnection. No provider,
// network, browser or owner database is involved.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { askAnswerLine, askStateOf, openAskOf } from "../src/lib/gameplay/asked-check.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runCampaignTurn, resumeCampaignTurn } from "../src/lib/gameplay/dm-loop/two-pass/runtime.ts";
import { DmError } from "../src/lib/gameplay/dm-errors.ts";
import { emptyLedger } from "../src/lib/loot/ledger.ts";
import { parseSeedAnswer } from "../src/lib/loot/seed.ts";
import { lootSavePayload, parseLootRead } from "../src/lib/loot/records.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const spend = { name: "advance_time", arguments: { minutes: 7, reason: "Loosening the stone" } };
const take = (thing) => ({ name: "loot", arguments: { action: "take", thing } });
const open = "One stone in the quay wall shifts under your thumb.";
const outcome = "The stone comes loose. You pocket the Brass Token and leave the Silver Pin on the ledge.";
const question = "What do you do?";
const marker = "PRIVATE_WHARF_MARKER";
const ledger = "<ledger>intentions: " + marker + "</ledger>";
const text = (events) => events.filter((e) => e.type === "text").map((e) => e.text).join("");
const command = (input, action) => ({ commandId: randomUUID(), campaignId: input.campaignId, operationId: input.operationId,
  timeline: input.timeline, action, checkId: null });

async function quay(split) {
  const c = await loopCampaign({ language: "en" });
  const here = (await c.state()).publicState.current_location_id;
  const rpc = async (action, payload = {}) => (await c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result",
    [c.owner, c.cid, action, JSON.stringify(payload)])).result;
  const loot = async () => parseLootRead(await rpc("read"));
  const slots = ["brass-token", "silver-pin"].map((key) => ({ key, slot: "hidden",
    where: { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "quay" },
    why: "hidden", changing: false, scene: false, foe: null }));
  const seed = parseSeedAnswer(JSON.stringify({ things: slots.map(({ key }, i) => ({
    key, slot: key, name: i ? "Silver Pin" : "Brass Token", rarity: "mundane", category: "misc", placeId: here,
    line: i ? "The head is bent." : "A ferry punch." })) }), slots,
    { partyLevel: 1, source: "seed", scope: `settlement:${here}` });
  assert.equal(seed.things.length, 2);
  await rpc("save", lootSavePayload(randomUUID(), await loot(), { ...emptyLedger(), things: seed.things.map((t) => ({ ...t, scope: null })) }));
  let rolls = 0;
  const connect = async (rounds = [], records = []) => {
    const writer = createScriptedDmModel(rounds, { chunk: 2 });
    const keeper = createScriptedDmModel(records);
    const base = await c.deps(writer, { loot, random: (min, max) => {
      if (min === 1 && max === 21) { rolls++; return 18; }
      return c.random(min, max);
    } });
    const bookkeeper = { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper };
    return { ...base, split: split ? { bookkeeper } : null, bookkeeper };
  };
  const view = async () => (await connect()).store.readPlay(c.cid);
  const snapshot = async () => {
    const { scenes, items, runtime } = await c.state();
    return { scenes: scenes.map((s) => [s.role, s.body]), minutes: runtime.world_minutes,
      items: items.filter((item) => ["Brass Token", "Silver Pin"].includes(item.name)).map((item) => [item.id, item.name, item.quantity, item.owner_entity_id]),
      things: (await loot()).ledger.things.map((thing) => [thing.key, thing.status, thing.itemId, thing.holderId]) };
  };
  const save = async (name) => (await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name }))).saveId;
  const restore = async (saveId) => c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId, label: "Quay", recovery: false }));
  const turn = (story, calls) => connect([{ text: story + (split ? "\n" + ledger : ""), toolCalls: split ? [] : calls }], [{ toolCalls: calls }]);
  return { c, view, snapshot, connect, turn, save, restore, rolls: () => rolls };
}

for (const split of [false, true]) test(`Play 7 interrupted roll, lost receipt response and restored timeline (${split ? "split" : "single"})`, async () => {
  const { c, view, snapshot, connect, turn, save, restore, rolls } = await quay(split);
  try {
    const ask = { name: "ask_check", arguments: { actorRef: c.hero, reason: "Investigation: what lies behind the loose stone", difficulty: "normal",
      ...(split ? { privateHandoff: { changes: "A stone shifts.", people: "Nobody else here.", intentions: marker } } : {}) } };
    const asked = await runCampaignTurn(await c.input("I pry at the loose stone."), await connect([{ text: open, toolCalls: [ask] }], [{ toolCalls: [finish] }]));
    assert.equal(asked.status, "committed", JSON.stringify(c.errors));
    const reopened = await view();
    const { ask: card, state: cardState } = openAskOf(reopened.turns);
    assert.equal(cardState, "open");
    assert.equal(askStateOf(reopened.turns, asked.id).state, "open");
    assert.equal(rolls(), 0);
    const before = await snapshot();
    const answer = await c.input(askAnswerLine(card));
    const eventsStart = c.live.length;
    // The die reached SQL, but its acknowledgement never reached the runner.
    // Reconnecting must offer the same unconfirmed die, never play past it.
    const first = await connect();
    const saveRoll = first.store.recordDmTool;
    first.store.recordDmTool = async (...args) => {
      const receipt = await saveRoll(...args);
      if (receipt.call.name === "roll") throw new DmError("unavailable", true);
      return receipt;
    };
    const lostRoll = await runCampaignTurn(answer, first);
    assert.equal(lostRoll.status, "failed");
    const pending = await resumeCampaignTurn(command(answer, "retry"), await connect());
    assert.equal(pending.status, "awaiting_confirmation", JSON.stringify(c.errors));
    assert.deepEqual(pending.checks.map((row) => row.dice), [[18]]);
    const reconnect = await runCampaignTurn(answer, await connect());
    assert.deepEqual(reconnect.checks, pending.checks);
    assert.equal(rolls(), 1);
    const paused = await save("Unconfirmed die");
    const note = { name: "note_world", arguments: { kind: "fact", key: "wharf-secret", operation: "set", value: marker } };
    const takeToken = [spend, note, take("brass-token"), finish];
    const deps = await turn(outcome + "\n\n" + question, takeToken);
    const { recordDmTool } = deps.store;
    let lost = 0, replayed = false;
    deps.store.recordDmTool = async (...args) => {
      const receipt = await recordDmTool(...args);
      if (receipt.call.name === "loot" && receipt.call.arguments.action === "take" && receipt.result.ok) {
        lost++;
        // A duplicate RPC must not replace the accepted delta, even when its
        // sender presents an obsolete shadow for the same call.
        const [lease, position, call, result, afterTool] = args;
        const duplicate = await recordDmTool(lease, position, call, result, { ...afterTool,
          shadow: { ...afterTool.shadow, changes: [], worldMinutes: 41 } });
        replayed = duplicate.id === receipt.id;
        throw new DmError("unavailable", true);
      }
      return receipt;
    };
    const failed = await resumeCampaignTurn(command(answer, "continue"), deps);
    assert.equal(lost, 1, JSON.stringify((await c.row(answer.operationId)).checkpoint.dmLoop.receipts.map((r) => [r.call.name, r.result.reason])));
    assert.ok(replayed);
    assert.equal(failed.status, "failed");
    assert.ok(failed.canRetry);
    assert.deepEqual(await snapshot(), before, "a receipt alone does not publish inventory or time");
    const retry = command(answer, "retry");
    const resumed = await resumeCampaignTurn(retry, await connect());
    assert.equal(resumed.status, "committed", JSON.stringify(c.errors));
    assert.equal((await resumeCampaignTurn(retry, await connect())).id, resumed.id);
    const completed = await snapshot();
    assert.equal(completed.items.length, 1, JSON.stringify(completed.things));
    assert.deepEqual(completed.items[0].slice(1), ["Brass Token", 1, c.hero]);
    assert.deepEqual(completed.things, [["brass-token", "taken", completed.items[0][0], c.hero], ["silver-pin", "found", null, null]]);
    assert.equal(completed.minutes, before.minutes + 7);
    assert.match(JSON.stringify((await c.state()).dmState.fact["wharf-secret"]), new RegExp(marker));
    assert.equal(rolls(), 1);
    const receipts = (await c.row(resumed.id)).checkpoint.dmLoop.receipts;
    assert.equal(receipts.filter((r) => r.call.name === "roll").length, 1);
    assert.equal(receipts.filter((r) => r.call.name === "loot" && r.call.arguments.action === "take" && r.result.ok).length, 1);
    assert.deepEqual(resumed.checks.map((row) => row.dice), [[18]]);
    assert.equal(resumed.narration, outcome + "\n\n" + question);
    const events = c.live.slice(eventsStart);
    assert.equal(text(events), resumed.narration);
    assert.equal(events.filter((e) => e.type === "tool" && e.name === "roll").length, 1);
    assert.equal(events.filter((e) => e.type === "tool" && e.name === "loot" && e.summary.startsWith("loot search")).length, 1);
    assert.equal(completed.scenes.filter(([, body]) => body === resumed.narration).length, 1);
    assert.doesNotMatch(JSON.stringify([c.live, completed, reopened, await view()]), new RegExp(marker));
    const point = await save("Left the pin");
    const old = await turn("You take the Silver Pin.", [take("silver-pin"), finish]);
    const abandoned = await c.input("I go back for the pin.");
    const lateCommit = old.store.commit;
    let latePacket;
    old.store.commit = (...args) => { latePacket = structuredClone(args); return lateCommit(...args); };
    const later = await runCampaignTurn(abandoned, old);
    assert.equal(later.status, "committed");
    assert.equal((await snapshot()).items.length, 2);
    await restore(point);
    const restored = await view();
    assert.notEqual(restored.timeline.epoch, abandoned.timeline.epoch);
    assert.equal(restored.turns.some((row) => row.id === later.id), false);
    assert.equal(restored.turns.find((row) => row.id === resumed.id).narration, resumed.narration);
    assert.equal(askStateOf(restored.turns, asked.id).state, "answered");
    await assert.rejects(lateCommit(...latePacket), { code: "conflict" });
    await assert.rejects(runCampaignTurn(abandoned, old), { code: "conflict" });
    await assert.rejects(resumeCampaignTurn(command(answer, "continue"), old), { code: "conflict" });
    assert.deepEqual(await snapshot(), completed);
    assert.equal(rolls(), 1);
    assert.doesNotMatch(JSON.stringify(restored), new RegExp(marker));

    // Loading the pending die itself creates a new epoch for the same
    // operation ID. Play through the public Continue command on that branch.
    await restore(paused);
    const pendingAgain = await view();
    const carried = pendingAgain.turns.find((row) => row.id === answer.operationId);
    assert.equal(carried.status, "awaiting_confirmation");
    assert.deepEqual(carried.checks.map((row) => row.dice), [[18]]);
    assert.deepEqual(await snapshot(), before);
    const next = { ...answer, timeline: pendingAgain.timeline };
    const continued = await resumeCampaignTurn(command(next, "continue"), await turn(outcome + "\n\n" + question, takeToken));
    assert.equal(continued.status, "committed", JSON.stringify(c.errors));
    assert.deepEqual(await snapshot(), completed);
    assert.equal(rolls(), 1);
  } finally { await c.f.db.close(); }
});

test("Play 7 a delayed successful response cannot publish or schedule work on the restored timeline", async () => {
  const { c, view, snapshot, turn, save, restore } = await quay(true);
  try {
    const before = await snapshot();
    const point = await save("Before a late answer");
    const input = await c.input("I wait for the ferry.");
    const deps = await turn("The bell rings.\n\n" + question, [spend, finish]);
    const commit = deps.store.commit;
    let stale, published = 0;
    deps.afterCommit = async () => { published++; };
    deps.store.commit = async (lease, packet) => {
      stale = await commit(lease, packet);
      assert.equal(stale.status, "committed");
      await restore(point);
      return stale;
    };
    await assert.rejects(runCampaignTurn(input, deps), { code: "conflict" });
    assert.equal(stale.status, "committed", "the previous branch had really committed");
    assert.equal(published, 0);
    assert.equal(c.live.filter((e) => e.type === "status" && e.status === "committed").length, 0);
    assert.doesNotMatch(text(c.live), /What do you do\?|PRIVATE_WHARF_MARKER/);
    const restored = await view();
    assert.notEqual(restored.timeline.epoch, input.timeline.epoch);
    assert.equal(restored.turns.some((row) => row.id === stale.id), false);
    assert.deepEqual(await snapshot(), before);
  } finally { await c.f.db.close(); }
});

for (const split of [false, true]) test(`Play 7 lost mid-scene die receipt keeps the Onward choice (${split ? "split" : "single"})`, async () => {
  const { c, connect, turn, rolls } = await quay(split);
  try {
    const input = await c.input("I step across the gap.");
    const deps = await connect([{ text: "The plank tips.", toolCalls: [{ name: "roll", arguments: {
      formula: "1d20", reason: "Athletics: cross the gap", difficulty: "normal", visibility: "player", actorRef: c.hero } }] }]);
    const record = deps.store.recordDmTool;
    deps.store.recordDmTool = async (...args) => {
      const receipt = await record(...args);
      if (receipt.call.name === "roll") throw new DmError("unavailable", true);
      return receipt;
    };
    const failed = await runCampaignTurn(input, deps);
    assert.equal(failed.status, "failed");
    const resume = await turn("Both boots land on the pier.", [finish]);
    const pending = await resumeCampaignTurn(command(input, "retry"), resume);
    assert.equal(pending.status, "awaiting_confirmation", JSON.stringify(c.errors));
    assert.deepEqual(pending.checks.map((row) => row.dice), [[18]]);
    assert.equal(pending.told, "The plank tips.");
    const done = await resumeCampaignTurn(command(input, "continue"), resume);
    assert.equal(done.status, "committed", JSON.stringify(c.errors));
    assert.equal(text(c.live), done.narration);
    assert.equal(rolls(), 1);
    assert.doesNotMatch(JSON.stringify([c.live, done]), new RegExp(marker));
  } finally { await c.f.db.close(); }
});
