// Replays of the zero-price trials. Only invented actors, disposable PGlite, scripted models.
import test from "node:test";
import assert from "node:assert/strict";
import { fightParty } from "./fight-feel-1-fixture.mjs";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";

const call = (name, args) => ({ name, arguments: args });
const combat = (action, args = {}) => call("combat", { action, ...args });
const finish = call("finish_turn", { sceneKinds: ["exploration"], spotlight: [], playerMoment: false });
const npc = name => call("upsert_character", { localKey: "visitor", name, kind: "npc", present: true, description: "A synthetic visitor.", hp: 9, maxHp: 9 });
const receiptsOf = async (c, played) => {
  const row = await c.row(played.input.operationId);
  const receipts = row.checkpoint?.dmLoop?.receipts ?? [];
  assert.equal(played.result.status, "committed", JSON.stringify([c.errors, receipts.map(r => r.result.summary)]));
  assert.equal(row.narration, played.result.narration);
  return receipts;
};
async function gallery(c, objective) {
  const r = await c.turn("I watch the gallery.", [{ text: "Rikka draws her bow.", toolCalls: [
    npc("Rikka"), combat("start", { summary: "Gallery", rules: true, grid: { cols: 12, rows: 8 }, ...(objective ? { objective } : {}),
      placements: [{ actorRef: c.hero, x: 1, y: 2, initiative: 18 }, { actorRef: c.tam, x: 1, y: 3, initiative: 12 }, { actorRef: "Rikka", x: 8, y: 2, initiative: 8 }],
      hp: [{ actorRef: "Rikka", current: 9, max: 9, ac: 13, kind: "scavenger", cr: "1/8" }] }), finish] }]);
  assert.ok((await receiptsOf(c, r)).every(r => r.result.ok));
}
const end = combat("end", { outcome: "objective-completion", summary: "The gallery is clear." });
const refused = [{ text: "The door still shakes.", toolCalls: [end, finish] }, { toolCalls: [finish] }];
test("a round boundary is not an objective win, failed strikes cannot be charged as damage", async () => {
  const c = await fightParty();
  try {
    await gallery(c);
    const damage = extra => call("resource", { actorRef: c.hero, resource: "hp", delta: -2, reason: "Rikka lunges", ...extra });
    const shot = combat("attack", { actorRef: "Rikka", targetRef: c.hero, attackBonus: 2, ac: 18, ranged: true, damage: "1d6", reason: "Shortbow" });
    const strike = combat("attack", { actorRef: "Rikka", targetRef: c.hero, attackBonus: 2, ac: 18, damage: "1d6", reason: "Scimitar" });
    const played = await c.turn("I hold the shield up.", [
      { text: "Rikka releases the arrow.", toolCalls: [shot] },
      { text: "Rikka misses. The arrow hits the wall.", toolCalls: [damage({}), strike, damage({}), end, finish] },
      { toolCalls: [finish] }], { dice: [1] });
    const rows = await receiptsOf(c, played);
    assert.equal(rows[0].result.value.attacks[0].hit, false);
    assert.match(rows[1].result.reason, /already resolved/);
    assert.match(rows[2].result.reason, /out of melee reach/);
    assert.match(rows[3].result.reason, /rejected/);
    assert.match(rows[4].result.reason, /met objective/);
    assert.deepEqual(played.result.outOfGame, ["Hero HP at the end of the turn: 24/24."]);
    assert.doesNotMatch(played.result.narration, /manual HP|turn-review|resource/);
    const state = await c.state();
    assert.equal(state.entities.find(e => e.id === c.hero).hp, 24);
    assert.equal(state.encounters[0].status, "active");
    assert.equal(state.encounters[0].outcome, null);
    const next = await c.turn("I take cover.", [{ text: "The mine roof sheds a stone.", toolCalls: [
      strike, damage({ reason: "Falling stone", independentDamage: "Loose rock falls from the gallery roof" }), finish] }, { toolCalls: [finish] }]);
    const rr = await receiptsOf(c, next);
    assert.equal(rr[1].result.value.after, 22);
  } finally { await c.f.db.close(); }
});
test("an off-turn shot is remembered only on the shooter's next initiative without consuming a legal action", async () => {
  const c = await fightParty();
  try {
    await gallery(c);
    const shot = combat("attack", { actorRef: "Rikka", targetRef: c.hero, attackBonus: 2, ac: 18, ranged: true, damage: "1d6", reason: "Shortbow" });
    const next = () => combat("next_turn");
    const played = await c.turn("I hold the shield up.", [
      { text: "Rikka releases the arrow.", toolCalls: [shot] },
      { text: "Rikka misses. The arrow hits the wall.", toolCalls: [next(), next(), next(), next(), next(), finish] },
      { toolCalls: [finish] }], { dice: [1] });
    const rows = await receiptsOf(c, played);
    assert.equal(rows[0].result.value.offTurnRound, 1);
    assert.match(rows[0].result.value.guidance, /Never repeat/);
    assert.equal(rows[1].result.value.guidance, undefined);
    assert.equal(rows[2].result.value.active, "Rikka");
    assert.equal(rows[2].result.value.economy.action, true);
    assert.match(rows[2].result.value.guidance, /Do not replay/);
    assert.equal(rows[5].result.value.active, "Rikka");
    assert.equal(rows[5].result.value.round, 2);
    assert.equal(rows[5].result.value.guidance, undefined);
    assert.equal(rows.filter(r => r.result.ok && r.result.value.attacks).length, 1);
    assert.doesNotMatch(played.result.narration, /Do not replay|Never repeat/);
    // The public result omits an empty note list entirely.
    assert.equal(played.result.outOfGame, undefined);
  } finally { await c.f.db.close(); }
});
test("a timed objective cannot be marked met early, then can end after the required round", async () => {
  const c = await fightParty();
  try {
    await gallery(c, { text: "Keep the cage open", rounds: 1 });
    const met = combat("plan", { objectiveStatus: "met" });
    const early = await c.turn("I hold the chain.", [{ ...refused[0], toolCalls: [met, end, finish] }, refused[1]]);
    const rows = await receiptsOf(c, early);
    assert.match(rows[0].result.reason, /Full rounds remaining: 1/);
    assert.match(rows[1].result.reason, /met objective/);
    const next = combat("next_turn");
    const late = await c.turn("I keep holding.", [{ text: "The cage comes up.", toolCalls: [next, next, next, met, end, finish] }]);
    assert.ok((await receiptsOf(c, late)).every(r => r.result.ok));
    assert.equal((await c.state()).encounters[0].outcome, "objective-completion");
  } finally { await c.f.db.close(); }
});
test("an explicit approach gets one measured recovery, no roll before movement, no duplicate after interruption", async () => {
  const c = await fightParty();
  try {
    await gallery(c);
    const hit = call("roll", { kind: "attack", actorRef: c.hero, targetRef: "Rikka", weapon: "longsword", formula: "1d20+4",
      damage: "1d8+2", reason: "Sword stroke", visibility: "player" });
    const played = await c.turn("I move forward to close with Rikka and strike.", [
      { text: "I see the gap.", toolCalls: [hit, finish] },
      { toolCalls: [combat("move", { actorRef: c.hero, x: 7, y: 2 }), hit] },
      { failBefore: "transport" },
      { text: "Rikka dodges. The sword misses her.", toolCalls: [combat("next_turn"), finish] }], { dice: [1] });
    assert.equal(played.result.status, "failed");
    const recovered = await c.retry(played);
    const rows = await receiptsOf(c, recovered);
    assert.match(rows[0].result.hint, /"x":7,"y":2/);
    assert.match(rows[1].result.reason, /turn-review/);
    assert.equal(rows.filter(r => r.call.name === "roll" && r.result.ok).length, 1);
    const moves = rows.filter(r => r.result.ok && r.call.arguments.action === "move");
    assert.equal(moves.length, 1);
    assert.equal(moves[0].result.value.movementLeft, 0);
    assert.equal(moves[0].result.value.actionAvailable, true);
    assert.equal(moves[0].result.value.actionSpentByMove, false);
    assert.match(moves[0].result.value.guidance, /declared attack now/);
    assert.ok(rows.some(r => r.result.ok && r.call.arguments.action === "next_turn"));
    assert.equal((await c.state()).entities.find(e => e.name === "Rikka").hp, 9);
  } finally { await c.f.db.close(); }
});

for (const split of [false, true]) for (const implicit of [false, true]) test("a handoff is reviewed once, " + (split ? "split" : "single") + (implicit ? " implicit" : " explicit"), async () => {
  const c = await loopCampaign({ language: "ru", instructions: "ru" });
  const f = c.f;
  try {
    const key = "латунный ключ";
    const setup = await c.turn("Зову Мокея.", [{ text: "Мокей у двери.", toolCalls: [npc("Мокей"),
      call("item", { action: "create", category: "misc", name: key, ownerRef: c.hero, quantity: 1, description: "Ключ от двери." }), finish] }]);
    assert.ok((await receiptsOf(c, setup)).every(r => r.result.ok));
    const before = await c.state();
    const recipient = before.entities.find(e => e.name === "Мокей");
    const item = before.items.find(i => i.name === key);
    assert.equal(item.owner_entity_id, c.hero);
    const input = "Передаю Мокею ключ от решётки — держите выход открытым.";
    const text = implicit ? "Мокей берёт ключ и открывает дверь." : "Лада сует ключ Мокею в мокрую ладонь.";
    const transfer = call("item", { action: "transfer", itemRef: item.id, ownerRef: recipient.id });
    const first = { toolCalls: implicit ? [call("advance_time", { minutes: 1, reason: "Проверка замка" })] : [finish] };
    const rest = [...(implicit ? [{ text: "" }] : []), { toolCalls: [transfer, finish] }];
    const writer = createScriptedDmModel([{ text: text + "<ledger>Мокей берёт ключ.</ledger>" }]);
    const keeper = createScriptedDmModel([first, ...rest]);
    const request = await c.input(input);
    const start = c.live.length;
    const played = split ? { input: request, result: await runTwoPassTurn(request, {
      ...await c.deps(writer), bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: keeper },
    }) } : await c.turn(input, [{ ...first, text }, ...rest], { input: request });
    const rows = await receiptsOf(c, played);
    if (implicit) {
      assert.equal(rows[0].call.name, "advance_time");
      assert.match(JSON.stringify((split ? keeper : played.model).requests.at(-1).messages), /turn-review/);
    } else assert.match(rows[0].result.reason, /turn-review/);
    assert.deepEqual(rows.map(r => r.result.ok), [implicit, true, true]);
    assert.equal(played.result.narration, text);
    assert.equal(c.live.slice(start).filter(e => e.type === "text").map(e => e.text).join("").trim(), text);
    const verify = async () => {
      const state = await c.state();
      assert.deepEqual(state.items.filter(i => i.name === key && i.quantity > 0).map(i => [i.owner_entity_id, i.quantity]), [[recipient.id, 1]]);
    };
    await verify();
    await f.saves(c.cid, "policy", await f.command(c.cid, { policy: { autosave: "turn", retention: 15, loadMode: "unrestricted" } }));
    const { saveId } = await f.saves(c.cid, "create", await f.command(c.cid, { kind: "manual", name: "After handoff" }));
    await c.turn("Жду.", [{ text: "Мокей вернул ключ.", toolCalls: [call("item", { action: "transfer", itemRef: item.id, ownerRef: c.hero }), finish] }]);
    assert.equal((await c.state()).items.find(i => i.name === key).owner_entity_id, c.hero);
    await f.saves(c.cid, "load", await f.command(c.cid, { saveId, label: "At the grate", recovery: false }));
    await verify();
  } finally { await f.db.close(); }
});

test("an unknown attack target is never guessed and only a confirmed roll closes the warning", async () => {
  const c = await fightParty();
  try {
    await gallery(c);
    const badId = "9423038b-d220-48b2-8b44-e7fa3c25edc9";
    const shot = targetRef => call("roll", { kind: "attack", actorRef: c.hero, targetRef, formula: "1d20+4", ranged: true,
      damage: "1d6", reason: "Throw a javelin", visibility: "player" });
    const opening = { text: "I draw my arm back.", toolCalls: [shot(badId), finish] };
    const unresolved = await c.turn("I throw at the bowyer.", [opening, { toolCalls: [finish] }]);
    const failed = await receiptsOf(c, unresolved);
    assert.match(failed[0].result.hint, /attack-reference.*Rikka/);
    assert.match(failed[1].result.reason, /turn-review/);
    assert.equal(failed[2].result.ok, true);
    assert.equal(unresolved.diceRolled, 0);
    assert.deepEqual(unresolved.result.outOfGame, ["Hero attack unresolved. The target was not found and no attack was rolled."]);
    assert.doesNotMatch(JSON.stringify(unresolved.result.outOfGame), /Rikka|9423038b|attack-reference/);
    const resolved = await c.turn("I throw at Rikka.", [opening, { toolCalls: [shot("Rikka")] },
      { text: "Rikka dodges. The javelin misses.", toolCalls: [finish] }], { dice: [1] });
    const rows = await receiptsOf(c, resolved);
    assert.equal(rows.filter(r => r.call.name === "roll" && r.result.ok).length, 1);
    assert.equal(resolved.result.outOfGame?.length ?? 0, 0);
    assert.equal((await c.state()).entities.find(e => e.name === "Rikka").hp, 9);
  } finally { await c.f.db.close(); }
});
