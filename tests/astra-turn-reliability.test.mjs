// Disposable PGlite and scripted models only.
import test from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { ShadowState } from "../src/lib/gameplay/dm-loop/shadow.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn, resumeTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createLedgerGate } from "../src/lib/gameplay/dm-loop/two-pass/prompts.ts";
import { runTurn } from "../src/lib/gameplay/turn-engine.ts";
import { DmError } from "../src/lib/gameplay/dm-errors.ts";
import { emptyLedger } from "../src/lib/loot/ledger.ts";
import { parseSeedAnswer } from "../src/lib/loot/seed.ts";
import { lootSavePayload, parseLootRead } from "../src/lib/loot/records.ts";
import { lootTool } from "../src/lib/loot/tool.ts";
import { searchRoll } from "../src/lib/loot/search.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };

test("checkpoint replay rebuilds the private view once, including multiple advances", () => {
  const source = { snapshot: { campaign: { id: "c" } }, runtime: { configuration: null, worldMinutes: 5 }, privateState: { clock: { tide: 3 } } };
  const live = new ShadowState(source, "turn");
  live.advanceClock("tide", 2);
  live.setPrivate("fact", "bell", "rung");
  live.advanceClock("tide", 1);
  const resumed = ShadowState.restore(source, "turn", live.delta());
  assert.equal(resumed.privateValue("clock", "tide"), 6);
  assert.equal(resumed.clone().privateValue("fact", "bell"), "rung");
  assert.deepEqual(resumed.delta(), live.delta());
  assert.deepEqual(source.privateState, { clock: { tide: 3 } });
});

test("a transport failure between two private advances is recoverable in either DM mode", async () => {
  const c = await loopCampaign();
  try {
    for (const split of [false, true]) {
      const key = split ? "pier-split" : "pier-single";
      const advance = (amount) => ({ name: "note_world", arguments: { kind: "clock", key, operation: "advance", amount } });
      const steps = [{ text: split ? "" : "The tide turns.", toolCalls: [advance(2)] }, { failBefore: "transport" }, { toolCalls: [advance(1), finish] }];
      let played;
      if (split) {
        const writer = createScriptedDmModel([{ text: "The tide turns.<ledger>plans: tide rises.</ledger>" }]);
        const deps = { ...await c.deps(writer), bookkeeper: {
          providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: createScriptedDmModel(steps),
        } };
        const input = await c.input("I watch the tide.");
        played = { input, result: await runTwoPassTurn(input, deps), deps };
      } else played = await c.turn("I watch the tide.", steps);
      assert.equal(played.result.status, "failed");
      assert.equal(played.result.canRetry, true);
      const { input } = played;
      const retried = split ? await resumeTwoPassTurn({ commandId: randomUUID(), campaignId: c.cid,
        operationId: input.operationId, timeline: input.timeline, action: "retry", checkId: null }, played.deps)
        : (await c.retry(played, "retry")).result;
      assert.equal(retried.status, "committed");
      const receipts = (await c.row(input.operationId)).checkpoint.dmLoop.receipts;
      assert.deepEqual(receipts.filter(({ call }) => call.name === "note_world").map(({ result }) => result.value.value), [2, 3]);
      assert.equal((await c.state()).dmState.clock[key], 3);
    }
  } finally { await c.f.db.close(); }
});

test("ledger filtering is independent of chunk boundaries, nesting and case", () => {
  const text = "İĦ<LeDgEr>private<ledger>x</ledger>private</LEDGER>α<ledger>secret</ledger>ω";
  for (let i = 0; i < text.length; i++) {
    const gate = createLedgerGate();
    const visible = gate.push(text.slice(0, i)) + gate.push(text.slice(i)) + gate.flush();
    assert.equal(visible, "İĦαω");
    assert.match(gate.result(visible).ledger, /secret/);
  }
});

test("writer continuations cannot leak private text in the stream or saved narration", async () => {
  const c = await loopCampaign();
  try {
    for (const rounds of [
      [{ text: "The bridge is still.\n<ledger>plans: ", stop: "max_tokens" }, { text: "PRIVATE_ONE</ledger>" }],
      [{ text: "The bridge creaks.\n<ledger>plans: A</ledger>\nThe bell rings.\n<ledger>plans: PRIVATE_TWO</ledger>" }],
      [{ text: "The bridge sways.\n<led", stop: "max_tokens" }, { text: "ger>PRIVATE_THREE</ledger>" }],
    ]) {
      const offset = c.live.length;
      const writer = createScriptedDmModel(rounds, { chunk: 3 });
      const model = createScriptedDmModel([{ toolCalls: [finish] }]);
      const result = await runTwoPassTurn(await c.input("I listen."), {
        ...await c.deps(writer), bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model },
      });
      assert.equal(result.status, "committed");
      const streamed = c.live.slice(offset).filter((e) => e.type === "text").map((e) => e.text).join("");
      for (const line of [streamed, result.narration]) {
        assert.match(line, /bridge/);
        assert.doesNotMatch(line, /PRIVATE|ledger|plans:/i);
        if (rounds[0].text.includes("bell")) assert.match(line, /bell/);
      }
    }
  } finally { await c.f.db.close(); }
});

test("only a party member's own search in this room can reveal or take a hidden thing", () => {
  const shadow = { snapshot: { publicState: { current_location_id: "pier" }, locations: [], entities: [] }, partyIds: () => ["hero"] };
  const ring = { name: "Ring", key: "ring", slot: "hidden", status: "seeded", told: 1, scene: [], fragments: [], where: { placeId: "pier", foe: null, node: null } };
  const ctx = { loot: { ledger: { ...emptyLedger(), things: [ring] } }, receipts: [], checks: [] };
  const roll = (id, success, skill, actorId = "hero", here = "pier") => {
    const check = { id, kind: "skill", success, actorId, targetId: null };
    const search = searchRoll(ctx, here, check, skill);
    ctx.checks.push(check);
    ctx.receipts.push({ call: { name: "roll", arguments: { skill } }, result: { ok: true, value: { checkId: id, search } } });
  };
  const found = () => lootTool(shadow, { action: "search" }, ctx, {}).value.found;
  roll("lost", false, "Investigation");
  roll("unrelated", true, "Athletics");
  roll("other", true, "Investigation", "outsider");
  roll("elsewhere", true, "Perception", "hero", "ship");
  assert.deepEqual(found(), []);
  assert.throws(() => lootTool(shadow, { action: "take", thing: "ring" }, ctx, {}), /hidden/);
  roll("correct", true, "Investigation");
  assert.equal(found()[0].key, "ring");
  assert.deepEqual(lootTool(shadow, { action: "search", node: "other-room" }, ctx, {}).value.found, []);
});

test("a healthy NPC cannot be searched as a body, and reviving or moving blocks a stale take", () => {
  const person = { id: "visitor", name: "Visitor", kind: "npc", hp: 4 };
  const shadow = { snapshot: { publicState: { current_location_id: "pier" }, locations: [], entities: [person],
    items: [{ id: "whistle", name: "Whistle", owner_entity_id: person.id, quantity: 1 }] },
    partyIds: () => ["hero"], resolve: () => person };
  const ctx = { loot: { ledger: emptyLedger() }, receipts: [], checks: [] };
  const search = () => lootTool(shadow, { action: "search", foe: person.name }, ctx, {});
  assert.throws(search, /fallen/);
  person.hp = 0;
  const { value } = search();
  ctx.receipts.push({ call: { name: "loot" }, result: { ok: true, value } });
  const take = () => lootTool(shadow, { action: "take", thing: value.found[0].key }, ctx, {});
  person.hp = 1;
  assert.throws(take, /fallen/);
  person.hp = 0;
  shadow.snapshot.publicState.current_location_id = "ship";
  assert.throws(take, /not here/);
});

test("no rewind point or stale restore cannot produce a false confirmation", async () => {
  const c = await loopCampaign({ language: "en" });
  try {
    const { store } = await c.deps(createScriptedDmModel([]));
    const provider = { feedback: async () => ({ output: { narration: "Done! It never happened.", rewind: "the watch", guidanceProposal: null, teachingCandidate: null },
      usage: { model: "script", inputTokens: 1, outputTokens: 1, calls: 1, latencyMs: 0 } }) };
    let attempts = 0;
    const ask = async () => runTurn(await c.input("Rewind.", "ooc"), { store, provider, rewindTurn: async () => { attempts++; throw new DmError("conflict"); } });
    const play = async () => c.turn("I wait.", [{ text: "The lamp burns.", toolCalls: [
      { name: "advance_time", arguments: { minutes: 5, reason: "Watch the pier" } }, finish] }]);
    await play();
    assert.match((await ask()).narration, /no restore point/);
    assert.equal(attempts, 0);
    await play();
    assert.match((await ask()).narration, /timeline changed/);
    assert.equal(attempts, 1);
    const feed = (await store.readPlay(c.cid)).turns;
    assert.ok(feed.every((turn) => !turn.narration?.includes("Done!")));
    assert.equal((await c.f.one("select world_minutes from rpg_private.runtime_state where campaign_id=$1", [c.cid])).world_minutes, 10);
  } finally { await c.f.db.close(); }
});

test("a stale ledger rolls back inventory and a pre-seed save permits the original operation again", async () => {
  const c = await loopCampaign();
  try {
    const rpc = async (action, data = {}) => (await c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(data)])).result;
    const read = async () => parseLootRead(await rpc("read"));
    const save = async (key, before, after) => rpc("save", lootSavePayload(key, before, after));
    const blank = (await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Before seed" }))).saveId;
    const here = (await c.state()).publicState.current_location_id, key = "loot-seed:settlement:" + here;
    const where = { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "here" };
    const things = parseSeedAnswer(JSON.stringify({ things: [{ slot: "trimmings", key: "brass-tag", name: "Brass Tag", rarity: "mundane",
      category: "misc", placeId: here, line: "A curved brass tag." }] }),
    [{ key: "trimmings", slot: "trimmings", where, why: "hoard", changing: false, scene: false, foe: null }],
    { partyLevel: 1, source: "seed", scope: "settlement:" + here }).things;
    const timeline = async () => (await c.f.one("select rpg_private.timeline_fence($1) fence", [c.cid])).fence;
    const original = await timeline();
    const scope = { key: "settlement:" + here, kind: "settlement", label: "Pier", level: 1, seededAt: "2026-12-13", model: null, costUsd: 0,
      placeId: here, placed: 1, closed: null, flag: null, owedSlots: [] };
    const seed = async (fence = original, scopes = [scope]) => {
      const payload = lootSavePayload(key, await read(), { ...emptyLedger(), things, scopes });
      return (await c.f.one("select public.rpg_loot_seed($1,$2,$3::jsonb,$4::jsonb) result", [c.owner, c.cid, JSON.stringify(payload), JSON.stringify(fence)])).result;
    };
    assert.equal((await seed()).replayed, false);
    assert.equal((await seed()).replayed, true);
    const deps = { loot: async () => {
      const before = await read();
      await save("loot-seed:concurrent", before, before.ledger);
      return before;
    } };
    const { result } = await c.turn("I search for the tag.", [{ text: "You take the brass tag.", toolCalls: [
      { name: "loot", arguments: { action: "search" } }, { name: "loot", arguments: { action: "take", thing: "brass-tag" } }, finish] }], { deps });
    assert.notEqual(result.status, "committed");
    assert.equal((await c.state()).items.filter((i) => i.name === "Brass Tag").length, 0);
    assert.equal((await read()).ledger.things[0].status, "seeded");
    await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId: blank, label: "Before seed", recovery: false }));
    await assert.rejects(seed(original), /rpg_conflict/);
    const current = await timeline();
    await assert.rejects(seed(current, []), /rpg_conflict/);
    assert.equal((await read()).ledger.things.length, 0);
    assert.equal((await seed(current)).replayed, false);
    assert.equal((await read()).ledger.things.length, 1);
  } finally { await c.f.db.close(); }
});
