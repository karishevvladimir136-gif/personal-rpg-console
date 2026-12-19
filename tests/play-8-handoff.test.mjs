import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { dmLoopToolset } from "../src/lib/gameplay/dm-loop/loop.ts";
import { singlePages } from "../src/lib/gameplay/dm-loop/compact-single.ts";
import { handoffMemory } from "../src/lib/gameplay/dm-loop/handoff-memory.ts";
import { loanCandidate } from "../src/lib/gameplay/dm-loop/turn-review.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";

const call = (name, args) => ({ name, arguments: args });
const finish = call("finish_turn", { sceneKinds: ["conversation"], spotlight: [], playerMoment: false });
const item = (action, itemRef, ownerRef, args) => call("item", { action, itemRef, ownerRef, ...args });
const model = (state, id) => JSON.parse(state.dmState.npc?.["character_" + id] ?? "null");
const character = (name, localKey) => call("upsert_character", { kind: "npc", name, localKey, present: true });

test("the initial scene can record a relationship without loading the full speech editor", () => {
  const page = singlePages(dmLoopToolset);
  for (const provider of ["anthropic", "openai"]) {
    const schema = receipts => {
      const tool = page(false, receipts)[provider].find(t => t.name === "note_character");
      return tool.parameters ?? tool.input_schema;
    };
    const first = schema([]);
    assert.deepEqual(Object.keys(first.properties), ["actorRef", "current", "beliefs", "relationships", "episodes"]);
    assert.deepEqual(first.required, provider === "openai" ? Object.keys(first.properties) : ["actorRef"]);
    const full = schema([{ call: { name: "query_state" }, result: { ok: true } }]);
    assert.ok(full.properties.identity && full.properties.speech && full.properties.foldEpisodes);
  }
});

test("direct speech is scoped to a single recipient and object, and never copied from the DM's reason", () => {
  const hero = { id: "h", name: "Vera", kind: "player", conditions: [] };
  const recipient = { id: "r", name: "Raya", kind: "npc", conditions: [], hp: 5 };
  const transfer = (input, changes = {}, present = true, others = []) => {
    const person = { ...recipient, ...changes };
    const shadow = { entity: id => id === "h" ? hero : person, isPresent: () => present, isPlayerCharacter: () => false,
      snapshot: { entities: [person, hero, ...others] } };
    return handoffMemory(shadow, { input, mode: "game" }, { owner_entity_id: "h", name: "pin" },
      { owner_entity_id: "r" }, "transfer", false)?.episodes[0];
  };
  const request = 'I give Raya my pin. “First crossing.”';
  assert.match(transfer(request).meaning, /First crossing/);
  assert.equal(transfer('I give the pin to Raya. "First crossing."').via, "heard");
  assert.equal(transfer(request, {}, false), undefined);
  assert.equal(transfer(request, { hp: 0 }), undefined);
  assert.equal(transfer(request, { conditions: ["unconscious"] }), undefined);
  assert.equal(transfer(request, { conditions: ["deafened"] }).via, "seen");
  assert.equal(transfer(request, {}, true, [{ id: "z", name: "Raya" }]).via, "seen");
  for (const line of ['I give Raya the pin. I tell Seth "Secret."', 'I give Seth the pin. "Secret."',
    'I give Raya my coin. "Secret."', 'I give Raya the pin. "OOC Secret."', 'I give Raya the pin. "A." "Secret."']) {
    assert.doesNotMatch(transfer(line).meaning, /Secret/);
  }
  assert.equal(transfer("I slip the pin into her bag unnoticed."), undefined);
});

test("ask for missing temporary custody only after matching confirmation", () => {
  assert.equal(loanCandidate("I borrow a mirror.", "Raya lends you the mirror."), true);
  assert.equal(loanCandidate("Прошу зеркальце на минуту.", "Рая даёт тебе зеркальце."), true);
  assert.equal(loanCandidate("Прошу зеркальце на минуту.", "Рая не даёт тебе зеркальце."), false);
  assert.equal(loanCandidate("I borrow a mirror from Raya.", "Raya hands you her lantern."), false);
  const ferry = JSON.parse(readFileSync(new URL("../docs/runs/play-7-ferry-inputs.json", import.meta.url), "utf8"));
  assert.equal(loanCandidate(ferry.afterCompact49[0], "Рая приносит карманное зеркальце."), true);
  assert.equal(loanCandidate(ferry.afterCompact49[0], "Рая достаёт из кармана маленькое зеркальце и протягивает тебе."), true);
  assert.equal(loanCandidate(ferry.afterCompact49[0], "Рая приносит разводной ключ."), false);
  assert.equal(loanCandidate("I won't borrow a mirror.", "Raya lends it."), false);
});

for (const split of [false, true]) test("the gull's history travels with the witnessed handoff · " + (split ? "split" : "compact retry"), async t => {
  const c = await loopCampaign({ language: "ru", instructions: "ru" });
  t.after(() => c.f.db.close());
  const { f, cid } = c;
  const pin = "медная чайка";
  const setup = await c.turn("Иду к кассе.", [{ text: "У выхода Рая и Семён.", toolCalls: [
    character("Рая", "raya"), character("Семён", "clerk"),
    call("item", { action: "create", name: pin, category: "misc", ownerRef: c.hero }),
    call("note_character", { actorRef: "clerk", episodes: [{ via: "seen", meaning: "Видел очередь." }] }), finish,
  ] }]);
  assert.equal(setup.result.status, "committed", JSON.stringify(c.errors));
  const pre = await c.state();
  const raya = pre.entities.find(e => e.name === "Рая").id, clerk = pre.entities.find(e => e.name === "Семён").id;
  const line = "Дарю Рае мою медную чайку. «Это тебе, насовсем. Она у меня вместо сдачи за первое плавание».";
  const text = "Рая прикалывает значок к воротнику.";
  const give = item("transfer", pin, raya, { reason: "Unheard backstage secret." });
  const input = await c.input(line);
  const before = c.live.length;
  let result;
  if (split) {
    const writer = createScriptedDmModel([{ text: text + "<ledger>Рая взяла значок.</ledger>" }]);
    const keeper = createScriptedDmModel([{ toolCalls: [give, finish] }]);
    result = await runTwoPassTurn(input, { ...await c.deps(writer),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper } });
  } else {
    const pinModel = (await c.deps(null)).pin;
    const attempt = await c.turn(line, [{ text, toolCalls: [give] }, { failBefore: "transport" }, { toolCalls: [finish] }],
      { input, deps: { pin: async claim => ({ ...await pinModel(claim), compactSingle: true }) } });
    assert.equal(attempt.result.status, "failed");
    assert.equal(model(await c.state(), raya), null);
    result = (await c.retry(attempt)).result;
  }
  assert.equal(result.status, "committed", JSON.stringify(c.errors));
  assert.equal(result.narration.trim(), text);
  assert.equal(c.live.slice(before).filter(e => e.type === "text").map(e => e.text).join("").trim(), text);
  const savedTurn = await c.row(input.operationId);
  assert.equal(savedTurn.narration.trim(), text);
  assert.equal(savedTurn.checkpoint.dmLoop.receipts.filter(r => r.call.name === "item" && r.result.ok).length, 1);
  const state = await c.state(), card = model(state, raya);
  assert.equal(state.items.find(i => i.name === pin).owner_entity_id, raya);
  assert.equal(card.basisOperationId, input.operationId);
  assert.equal(card.episodes.length, 1);
  assert.equal(card.episodes[0].via, "heard");
  assert.equal(card.episodes[0].cue, pin);
  assert.match(card.episodes[0].meaning, /вместо сдачи за первое плавание/);
  assert.doesNotMatch(JSON.stringify(card), /backstage/);
  assert.deepEqual(model(state, clerk), model(pre, clerk));
  const save = await f.saves(cid, "create", await f.command(cid, { kind: "manual", name: "Gull" }));
  const next = await c.turn("Рая, как ты получила значок?", [{ text: "Рая смотрит на воротник.", toolCalls: [
    call("note_character", { actorRef: raya, current: { obligation: "Присматривать за значком" },
      relationships: [{ actorRef: c.hero, affection: "open", trust: "guarded", respect: "high" }],
      episodes: [{ meaning: "Теперь находит особую сдачу для новичков.", cue: "первый рейс", via: "inferred" }] }), finish] }]);
  assert.equal(next.result.status, "committed", JSON.stringify(c.errors));
  const { source } = await c.row(next.input.operationId);
  for (const compactSingle of [true, false]) {
    const prompt = buildDmLoopContext(source, next.input, { compactSingle }).system.filter(b => !b.story).map(b => b.text).join("\n");
    assert.match(prompt, /вместо сдачи за первое плавание/);
  }
  const changed = model(await c.state(), raya);
  assert.equal(changed.relationships[0].respect, "high");
  assert.equal(changed.episodes.length, 2);
  assert.deepEqual(changed.episodes[0], card.episodes[0]);
  await f.saves(cid, "load", await f.command(cid, { saveId: save.saveId, label: "Gull", recovery: false }));
  assert.deepEqual(model(await c.state(), raya), card);
});

test("an incidental loan can be reconciled, returned and restored without a new owner", async t => {
  const c = await loopCampaign();
  t.after(() => c.f.db.close());
  await c.turn("I approach the quay.", [{ text: "Raya waits.", toolCalls: [character("Raya", "raya"), finish] }]);
  const lender = (await c.state()).entities.find(e => e.name === "Raya").id;
  const mirror = "pocket mirror";
  const loan = await c.turn("I borrow a pocket mirror.", [
    { text: "Raya lends you her pocket mirror.", toolCalls: [finish] },
    { toolCalls: [call("item", { action: "create", name: mirror, category: "misc", ownerRef: lender }),
      item("lend", mirror, c.hero, { condition: "Return at sunset" }), finish] },
  ]);
  assert.equal(loan.result.status, "committed", JSON.stringify(c.errors));
  const receipts = (await c.row(loan.input.operationId)).checkpoint.dmLoop.receipts;
  assert.match(receipts[0].result.reason, /turn-review/);
  assert.ok(receipts.slice(1).every(r => r.result.ok), JSON.stringify(receipts));
  const read = async () => c.f.one("select owner_entity_id, detail from public.rpg_items where campaign_id=$1 and name=$2", [c.cid, mirror]);
  const held = await read();
  assert.equal(held.owner_entity_id, lender);
  assert.equal(held.detail.holderId, c.hero);
  assert.match(model(await c.state(), lender).episodes[0].meaning, /Return at sunset/);
  const save = await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name: "Borrowed" }));
  const back = await c.turn("I return the mirror to Raya.", [{ text: "Raya folds it away.", toolCalls: [item("transfer", mirror, lender), finish] }]);
  assert.equal(back.result.status, "committed");
  assert.equal((await read()).detail.holderId, undefined);
  assert.equal((await read()).owner_entity_id, lender);
  assert.match(model(await c.state(), lender).episodes[1].meaning, /Returned to owner/);
  await c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId: save.saveId, label: "Mirror", recovery: false }));
  assert.deepEqual(await read(), held);
  assert.equal(model(await c.state(), lender).episodes.length, 1);
});
