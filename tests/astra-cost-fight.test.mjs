import test from "node:test";
import { parseDmOptions, parseDmOptionsPatch } from "../src/lib/gameplay/dm-loop/options.ts";
import { fightOptions } from "../src/lib/fight/options.ts";
import { awardRoom, xpFor, progressOf } from "../src/lib/leveling/progress.ts";
import { statedPayment } from "../src/lib/gameplay/dm-loop/stated-payment.ts";
import { emptyPictureBoard, startingSetPlan, openingBatchQuote, openingRowCost } from "../src/lib/visual-frame/pictures.ts";
import { openingReservation } from "../src/lib/server/media/opening-reservation.ts";
import assert from "node:assert/strict";
import { battlePreview } from "../src/lib/ui/preview/live2d-battle-fixture.ts";
import { ShadowState } from "../src/lib/gameplay/dm-loop/shadow.ts";
import { executeDmLoopTool } from "../src/lib/gameplay/dm-loop/execute.ts";
import { fightKey, parseFightState } from "../src/lib/fight/state.ts";
import { emptyRecord, LEVELING_KEY } from "../src/lib/leveling/record.ts";
import { progressIn } from "../src/lib/leveling/tool.ts";
import { isFifthEdition } from "../src/lib/live2d/battle/rules-5e.ts";

function table(level = 2, xp = 300) {
  const {snapshot, play} = structuredClone(battlePreview("ford", 2));
  const party = play.participants.filter(p=>p.public_resources.side === "party").map(p=>p.entity_id);
  const [hero, ally] = party;
  const foe = play.participants.find(p=>p.public_resources.side === "foe").entity_id;
  const here = snapshot.publicState.current_location_id || snapshot.locations[0]?.id || "place";
  snapshot.publicState.current_location_id = here;
  snapshot.settings.values.rulesSystem = { label: "D&D 5e" };
  assert(isFifthEdition(snapshot.settings.values.rulesSystem));
  snapshot.entities.find(e=>e.id===hero).character_sheet = {level};
  const record = {...emptyRecord(),xp};
  const source = {snapshot,runtime:{...play,encounters:[],participants:[],turns:[],worldMinutes:0,configuration:{...play.configuration, controlledEntityIds:party}},privateState:{npc:{},fact:{[LEVELING_KEY]:JSON.stringify(record)}},dmOptions:null};
  const operationId = "54cf5d32-6994-4d47-8f0d-385fd96c6287";
  const state = new ShadowState(source,operationId);
  const ctx={input:{operationId,input:"Act."},loot:null,checks:[],random:(min,max)=>Math.min(max-1,10),narrationSceneId:"n",toolCalls:0,limits:{toolCallsPerTurn:50},language:"en",receipts:[]};
  function call(name,args,s=state) {
    const input={name,arguments:args,id:"c"+ctx.toolCalls++};
    const {result} = executeDmLoopTool(s,input,ctx);
    assert.ok(result.ok,result.summary);
    ctx.receipts.push({call:input,result});
    if (result.check) ctx.checks.push(result.check);
    return result;
  }
  function start(){
    return call("combat",{action:"start",summary:"A ford",participantRefs:[foe],hp:[{actorRef:foe,current:16,max:22,cr:"1",ac:12}],rules:true,deliberate:true});
  }
  const read = (s=state)=>progressIn(s,operationId);
  return {source,state,operationId,ctx,call,read,start,hero,ally,foe,here};
}

const fightOf = ({ state }) => parseFightState(state.privateValue("npc", fightKey(state.runtime.encounters[0].id)));
const health = ({ state }, id) => state.runtime.participants.find(p => p.entity_id === id).public_resources;
const hp = (t, actorRef, delta) => t.call("resource", { actorRef, resource: "hp", delta, reason: delta > 0 ? "Healed" : "Fall" });
const fall = (t, id) => hp(t, id, -t.state.entity(id).hp);
const end = t => t.call("combat", { action: "end", outcome: "victory", summary: "The crossing is clear." }).value;

function lethalTable(dmOptions) {
  const t = table();
  t.state.source.dmOptions = parseDmOptions(dmOptions);
  t.start();
  return t;
}

test("Instant death requires an explicit boolean, independent from heroic rollback", () => {
  assert.equal(fightOptions({ fightMode: "heroic" }).partyInstantDeath, false);
  assert.equal(fightOptions({ partyInstantDeath: "true" }).partyInstantDeath, false);
  assert.throws(() => parseDmOptionsPatch({ partyInstantDeath: 1 }), /partyInstantDeath/);
  for (const fightMode of ["saves", "heroic"]) for (const partyInstantDeath of [false, true]) {
    const t = lethalTable(parseDmOptionsPatch({ fightMode, partyInstantDeath }));
    fall(t, t.ally);
    const result = hp(t, t.hero, -36);
    const row = health(t, t.hero);
    assert.ok(row.conditions.includes(partyInstantDeath ? "dead" : "dying"));
    assert.equal(row.conditions.includes("dead"), partyInstantDeath);
    assert.equal(fightOf(t).wipe.mode, fightMode);
    assert.equal(result.player.includes("load the save"), fightMode === "saves");
    assert.equal(fightOf(t).deaths.length, partyInstantDeath ? 1 : 0);
  }
});

test("One hit can kill at the exact threshold, while a multiattack total cannot", () => {
  for (const [damage, count, lethal] of [["3d10+6",1,true], ["3d10+5",1,false], ["1d10+2",3,false]]) {
    const t = lethalTable({ partyInstantDeath: true });
    const r = t.call("combat", { action: "attack", actorRef: t.foe, targetRef: t.hero, attackBonus: 8, ac: 10, damage, count, ranged: true });
    assert.equal(r.value.totalDamage, damage === "3d10+5" ? 35 : 36);
    assert.equal(health(t, t.hero).conditions.includes("dead"), lethal);
    assert.equal(!!r.value.partyInstantDeath, lethal);
    assert.equal(r.summary.includes("death saves follow"), !lethal);
    if (lethal) {
      assert.match(r.player, /instant death/);
      assert.throws(() => t.call("combat", { action: "condition", actorRef: t.hero, deathSave: "success" }), /Death saves have ended/);
    }
  }
});

test("A companion takes the same rule on a failed save. An HP correction cannot kill.", () => {
  const t = lethalTable({ partyInstantDeath: true });
  t.call("resource", { actorRef: t.hero, resource: "hp", set: 0, reason: "Correction" });
  assert.ok(health(t, t.hero).conditions.includes("dying"));
  const result = t.call("roll", { kind: "save", visibility: "player", actorRef: t.ally, formula: "1d20", dc: 19, damage: "2d10", reason: "Falling stone" });
  assert.equal(result.value.damage.total, 20);
  assert.equal(result.value.damage.applied.band, "dead");
  assert.ok(health(t, t.ally).conditions.includes("dead"));
  assert.equal(health(t, t.ally).deathSaves ?? null, null);
});

test("When every party member dies instantly the wipe still honors Saves without asking for more saves", () => {
  const t = lethalTable({ partyInstantDeath: true });
  hp(t, t.hero, -36);
  const result = hp(t, t.ally, -20);
  assert.ok(fightOf(t).wipe);
  assert.doesNotMatch(result.summary, /death saves go on/);
  assert.match(result.player, /load the save/);
  assert.equal(fightOf(t).deaths.length, 2);
});

test("The party setting never changes the existing foe massive damage rule", () => {
  for (const partyInstantDeath of [false, true]) {
    const t = lethalTable({ partyInstantDeath });
    const result = hp(t, t.foe, -38);
    assert.ok(result.value.deadOutright);
    assert.equal(result.value.killingBlow, undefined);
    assert.ok(health(t, t.foe).conditions.includes("dead"));
  }
});

test("The last point of XP reaches the cap, for a story award and a victory", () => {
  const a = table(19,354999), b = table(19,354999);
  a.call("level", { action: "award", xp: 1, reason: "Solved the riddle" });
  b.start();
  end(b);
  for (const t of [a,b]) {
    assert.equal(t.read().earned, 20);
    assert.equal(t.read().xp, 355000);
  }
});

test("Every XP cap remains reachable, no award skips a level, and a planned beat still holds", () => {
  for (let cap = 2; cap <= 20; cap++) {
    assert.equal(awardRoom(cap, cap, xpFor(cap)), 0);
    for (let level = 1; level < cap; level++) {
      const xp = xpFor(level) + awardRoom(level, cap, xpFor(level));
      const record = { ...emptyRecord(), cap, xp };
      const input = { level, quests: [], turn: 1, on: true };
      assert.equal(progressOf(record, input).earned, level + 1);
      record.beats.push({ key: "bridge", title: "Cross", level: level + 1, reachedTurn: null, questId: null, placeId: null });
      assert.equal(progressOf(record, input).earned, level);
      assert.equal(progressOf(record, { ...input, turn: 99999 }).earned, level + 1);
    }
  }
});

test("Three saves stabilize a party member, healing preserves unrelated conditions and prevents a false wipe", () => {
  for (const who of ["hero", "ally"]) {
    const t = table();
    t.start();
    const actorRef = t[who];
    t.call("combat", { action: "condition", actorRef, add: ["poisoned"] });
    fall(t, actorRef);
    for (let i = 0; i < 3; i++) t.call("combat", { action: "condition", actorRef, deathSave: "success" });
    assert.deepEqual(health(t, actorRef).conditions, ["poisoned", "stable"]);
    assert.equal(health(t, actorRef).deathSaves ?? null, null);
    hp(t, actorRef, 6);
    assert.equal(t.state.entity(actorRef).hp, 6);
    assert.deepEqual(health(t, actorRef).conditions, ["poisoned"]);
    fall(t, who === "hero" ? t.ally : t.hero);
    assert.ok(!fightOf(t).wipe);
  }
});

test("Terminal failures remain fatal, ordinary healing cannot revive them, and a party actually down registers", () => {
  const t = table();
  t.start();
  fall(t, t.hero);
  for (let i = 0; i < 3; i++) t.call("combat", { action: "condition", actorRef: t.hero, deathSave: "fail" });
  assert.ok(health(t, t.hero).conditions.includes("dead"));
  assert.throws(() => hp(t, t.hero, 1), /revive/);
  assert.equal(t.state.entity(t.hero).hp, 0);
  fall(t, t.ally);
  assert.ok(fightOf(t).wipe);
});

test("The fight summary counts a retreat through the edge exactly once, separately from surrender", () => {
  const t = table();
  t.start();
  const move = t.call("combat", { action: "move", actorRef: t.foe, x: 24, y: 0 });
  assert.equal(move.value.withdrawn, true);
  const { ended } = end(t);
  assert.equal(ended.fled, 1);
  assert.equal(ended.surrendered, 0);
  const s = table();
  s.start();
  s.call("combat", { action: "condition", actorRef: s.foe, add: ["surrendered"] });
  const surrender = end(s).ended;
  assert.equal(surrender.fled, 0);
  assert.equal(surrender.surrendered, 1);
});

test("Counting money and pocketing it leave the purse alone, a stated payment remains binding", () => {
  const spend = (line, language = "en") => statedPayment(line, { language, currencies: ["pennies", "медяк"], people: [] });
  for (const line of ["I count two pennies.", "I count two pennies in my purse.", "I put two pennies into my pocket.", "I count two pennies into my palm."]) assert.equal(spend(line), null);
  for (const line of ["Отсчитываю два медяка.", "Я кладу два медяка в свой карман.", "Отсчитываю себе два медяка."]) assert.equal(spend(line, "ru"), null);
  assert.equal(spend("I pay two pennies for my dinner.").amount, 2);
  assert.equal(spend("I count two pennies into her hand.").amount, 2);
  assert.equal(spend("Плачу два медяка за свой ужин.", "ru").amount, 2);
  assert.equal(spend("Кладу два медяка на стойку.", "ru").amount, 2);
});

test("An opening quote binds the actual present people, amount, branch and model", () => {
  const { source, foe } = table();
  const snapshot = source.snapshot;
  snapshot.timeline = { timelineId: "original", epoch: 1 };
  const cid = snapshot.campaign.id;
  snapshot.entities = snapshot.entities.map(e => ({ ...e, campaign_id: cid }));
  snapshot.entities.push({ ...snapshot.entities.find(e => e.id === foe), id: "another", kind: "npc" });
  const board = structuredClone(emptyPictureBoard(cid));
  Object.assign(board.settings.autopilot, { portraits: true, figures: false, provider: "fal" });
  board.settings.dailyCap = 20;
  const plan = ids => startingSetPlan(snapshot, board, ids);
  const quote = ids => openingBatchQuote(plan(ids), board, snapshot);
  const initial = quote([]), first = quote([foe]), second = quote(["another"]);
  assert.equal(first.estimate.count, initial.estimate.count + 1);
  assert.ok(first.estimate.usdMicros > initial.estimate.usdMicros);
  assert.equal(first.estimate.usdMicros, second.estimate.usdMicros);
  assert.notEqual(first.signature, second.signature);
  assert.equal(first.signature, quote([foe, foe]).signature);
  const row = plan([foe]).plan[0];
  const timeline = { ...snapshot.timeline };
  assert.ok(openingRowCost(row, board, board, timeline, snapshot.timeline) > 0);
  const restyled = { ...board, styles: [{ scope: "campaign", id: "another", active: true }] };
  assert.equal(openingRowCost(row, board, restyled, timeline, snapshot.timeline), null);
  assert.notEqual(first.signature, openingBatchQuote(plan([foe]), restyled, snapshot).signature);
  snapshot.timeline.epoch++;
  assert.equal(openingRowCost(row, board, board, timeline, snapshot.timeline), null);
  assert.notEqual(first.signature, quote([foe]).signature);
});

test("Concurrent opening requests serialize per campaign, even across a failed reservation", async () => {
  const reserve = openingReservation();
  const order = [];
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const first = reserve("a", async () => { order.push(1); await gate; throw Error("stale"); });
  const second = reserve("a", async () => { order.push(3); return "ready"; });
  await reserve("b", async () => { order.push(2); });
  assert.deepEqual(order, [1,2]);
  release();
  await assert.rejects(first, /stale/);
  assert.equal(await second, "ready");
  assert.deepEqual(order, [1,2,3]);
});
