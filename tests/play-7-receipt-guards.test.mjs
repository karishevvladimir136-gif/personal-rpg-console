import test from "node:test";
import assert from "node:assert/strict";
import { meleeApproach } from "../src/lib/fight/approach.ts";
import { confirmedHeroHp, HP_CONFLICT, handoffCandidate, reviewBeforeFinish } from "../src/lib/gameplay/dm-loop/turn-review.ts";

const field = { grid: { cols: 12, rows: 8, feetPerCell: 5 }, features: [] };
const foe = (x, budget = 30, z = 0) => ({
  participantId: String(x), placement: { x, y: 2, z }, combatant: { economy: { moveFeet: budget } },
});
test("35 ft to the boss: suggest 30 ft without spending it, remeasure elevation and terrain", () => {
  const a = foe(1), b = foe(8);
  const snapshot = structuredClone([field, a, b]);
  assert.deepEqual(meleeApproach(field, [a, b], a, b), { x: 7, y: 2, cost: 30, remaining: 5 });
  assert.deepEqual([field, a, b], snapshot);
  const raised = foe(8, 30, 15);
  assert.equal(meleeApproach(field, [a, raised], a, raised).remaining, 20);
  const mud = { ...field, features: [{ kind: "difficult", cells: [[3, 2]], key: "mud" }] };
  assert.deepEqual(meleeApproach(mud, [a, b], a, b), { x: 6, y: 2, cost: 30, remaining: 10 });
});
test("no suggestion through a wall, fire, occupied cell, reaction or spent movement", () => {
  const a = foe(1), b = foe(8);
  for (const kind of ["wall", "burning"]) {
    assert.equal(meleeApproach({ ...field, features: [{ kind, cells: [[2, 2]], key: kind }] }, [a, b], a, b), null);
  }
  assert.equal(meleeApproach(field, [a, b, foe(2)], a, b), null);
  assert.equal(meleeApproach({ ...field, pendingReaction: { targetId: "1" } }, [a, b], a, b), null);
  assert.equal(meleeApproach(field, [a, b], foe(1, 0), b), null);
  assert.equal(meleeApproach({ ...field, activeParticipantId: b.participantId }, [a, b], a, b), null);
  a.combatant.economy.action = false;
  assert.equal(meleeApproach(field, [a, b], a, b), null);
});
test("the mine handoff is a review cue only when one item and one recipient match", () => {
  const input = "Передаю Мокею ключ от решётки — держите выход открытым.";
  const scene = "Лада сует ключ Мокею в мокрую ладонь, сжимает его пальцы.";
  const key = "старая латунная ключ";
  assert.deepEqual(handoffCandidate(input, scene, [key], ["Мокей"]), { item: key, recipient: "Мокей" });
  assert.deepEqual(handoffCandidate(input, "Мокей берет ключ, тяжелый и теплый от рук.", [key], ["Мокей"]), { item: key, recipient: "Мокей" });
  assert.equal(handoffCandidate(input, scene, [key, "ключ от двери"], ["Мокей"]), null);
  assert.equal(handoffCandidate(input, "Мокей не берёт ключ.", [key], ["Мокей"]), null);
  assert.equal(handoffCandidate("Если я передаю Мокею ключ?", scene, [key], ["Мокей"]), null);
  const check = (a, b) => handoffCandidate(a, b, ["brass key"], ["Tam"]);
  assert.ok(check("I hand Tam the key.", "Tam takes the brass key."));
  assert.equal(check("I offer Tam the key.", "Tam refuses the key."), null);
  assert.equal(check("I keep the key.", "Tam takes the brass key."), null);
  assert.equal(check("I keep the key in my hand beside Tam.", "Tam watches the key in your hand."), null);
  assert.equal(check("I give Tam the key.", "Tam takes the rope."), null);
});

test("a move to reach leaves the action open, a roll or player reaction stops the nudge", () => {
  const shadow = { hero: () => ({ id: "h" }), resolve: value => ({ id: value }), runtime: { encounters: [{ status: "active" }] } };
  const rejected = { call: { name: "roll", arguments: { actorRef: "h", kind: "attack" } },
    result: { ok: false, reason: "Out of reach", hint: 'call combat {"action":"move","x":7,"y":2}' } };
  const ok = (action, value = {}) => ({ call: { name: "combat", arguments: { actorRef: "h", action } }, result: { ok: true, value } });
  const review = rows => reviewBeforeFinish(shadow, "I move forward and strike him.", "The lamp swings.", rows, false);
  const move = ok("move", { actionAvailable: true, guidance: "Action available" });
  assert.match(review([rejected, move]), /Do not move again/);
  assert.equal(review([rejected, move, ok("attack")]), null);
  assert.equal(review([rejected, move, ok("reaction")]), null);
  assert.equal(review([rejected, ok("move", { actionAvailable: false })]), null);
  assert.equal(review([rejected, { call: { name: "finish_turn" }, result: { ok: false, reason: "[turn-review] Check" } }]), null);
});

test("a correction never identifies an NPC and uses final HP only", () => {
  const shadow = { hero: () => ({ id: "hero", hp: 20, max_hp: 24 }), resolve: id => ({ id }) };
  const refused = actorRef => ({ call: { name: "resource", arguments: { actorRef } }, result: { ok: false, reason: HP_CONFLICT + "private target" } });
  assert.equal(confirmedHeroHp(shadow, [refused("npc")], true), null);
  assert.equal(confirmedHeroHp(shadow, [refused("hero"), refused("hero")], true), "Здоровье героя в конце хода: 20/24.");
});
