import test from "node:test";
import assert from "node:assert/strict";
import { meleeApproach } from "../src/lib/fight/approach.ts";
import { handoffCandidate } from "../src/lib/gameplay/dm-loop/turn-review.ts";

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
});
test("the mine handoff is a review cue only when one item and one recipient match", () => {
  const input = "Передаю Мокею ключ от решётки — держите выход открытым.";
  const scene = "Лада сует ключ Мокею в мокрую ладонь, сжимает его пальцы.";
  const key = "старая латунная ключ";
  assert.deepEqual(handoffCandidate(input, scene, [key], ["Мокей"]), { item: key, recipient: "Мокей" });
  assert.equal(handoffCandidate(input, scene, [key, "ключ от двери"], ["Мокей"]), null);
  assert.equal(handoffCandidate(input, "Мокей не берёт ключ.", [key], ["Мокей"]), null);
  assert.equal(handoffCandidate("Если я передаю Мокею ключ?", scene, [key], ["Мокей"]), null);
  const check = (a, b) => handoffCandidate(a, b, ["brass key"], ["Tam"]);
  assert.ok(check("I hand Tam the key.", "Tam takes the brass key."));
  assert.equal(check("I offer Tam the key.", "Tam refuses the key."), null);
  assert.equal(check("I keep the key.", "Tam takes the brass key."), null);
  assert.equal(check("I give Tam the key.", "Tam takes the rope."), null);
});
