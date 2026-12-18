import test from "node:test";
import assert from "node:assert/strict";
import { tellsAttack, untoldBlowsOf } from "../src/lib/fight/told.ts";
import { outcomeVerdicts } from "../src/lib/gameplay/dm-loop/roll-outcome.ts";

const roster = [{ id: "hero", name: "Rowan" }, { id: "g", name: "Garrick Vane" }, { id: "r", name: "Rikka" }];
const wound = "Ты бьёшь длинным мечом поверх рукояти кирки и рассекаешь Гаррику плечо.";
const cut = "Ты режешь Гаррику бок над краем фартука.";
const reply = "Гаррик бьёт киркой сверху и промахивается.";

// Both loops check the card after its receipt offset, then the party's blows against the shadow.
function read(narration, { at = 0, people = roster, kind = "combat" } = {}) {
  const attack = { target: "Garrick Vane", atHero: false, weapon: "longsword", people };
  const card = { checkId: "sword", title: "Longsword", at, blow: s => tellsAttack(s, attack) };
  const [outcome] = outcomeVerdicts(narration, [card], "ru");
  const shadow = { runtime: {}, campaignId: "test", snapshot: { entities: people.map(p => ({ ...p, campaign_id: "test" })) },
    hero: () => people[0], partyIds: () => ["hero"] };
  const args = { actorRef: "hero", targetRef: "g", weapon: "longsword", [kind === "roll" ? "kind" : "action"]: "attack" };
  const receipt = { call: { name: kind, arguments: args }, result: { ok: true, value: { target: "Garrick Vane" }, summary: "Rowan → Garrick Vane" } };
  return { outcome, missing: untoldBlowsOf(shadow, [receipt], narration).length };
}

test("both gallery hits close the card and the party check without repeating the wound", () => {
  for (const kind of ["combat", "roll"]) for (const hit of [wound, cut]) {
    const { outcome, missing } = read(hit + "\n\n" + reply, { kind });
    assert.equal(outcome.sentence, hit);
    assert.equal(missing, 0);
  }
});

test("a miss or dodge at the right target closes the same two checks", () => {
  for (const miss of ["Гаррик уклоняется.", "Твой меч проходит мимо Гаррика.", "Garrick dodges."]) {
    const { outcome, missing } = read(miss);
    assert.equal(outcome.sentence, miss);
    assert.equal(missing, 0);
  }
});

test("a counterattack, another target or a mere swing cannot stand in for the player's result", () => {
  for (const text of [reply, "Ты рубишь Гаррика сверху. " + reply, "Ты режешь Гаррику ремень.", "Ты рассекаешь Рикке плечо.",
    "Если ты рассекаешь Гаррику плечо, он падает.", "Ты рассекаешь Гаррику плечо?",
    "Гаррик рассекает тебе плечо.", "Рикка уклоняется.", "Ты рубишь."]) {
    const { outcome, missing } = read(text);
    assert.equal(outcome.told, false, text);
    assert.equal(missing, 1, text);
  }
});

test("pre-card prose cannot close the card, and two matching names do not resolve an ambiguous hit", () => {
  assert.equal(read(wound + " " + reply, { at: wound.length }).outcome.told, false);
  const ambiguous = read(cut, { people: [...roster, { id: "other", name: "Garrik Ward" }] });
  assert.equal(ambiguous.outcome.told, false);
  assert.equal(ambiguous.missing, 1);
});

test("a completed pronoun cut has a direction and requires the actual weapon", () => {
  const text = "Ты успеваешь полоснуть его мечом по предплечью.";
  assert.equal(read(text).missing, 0);
  assert.equal(read(text).outcome.told, true);
  for (const other of [text.replace("мечом", "дубиной"), text.replace("успеваешь", "хочешь"),
    text.replace("его", "тебя"), text.replace(".", "?")]) {
    assert.equal(read(other).missing, 1);
    assert.equal(read(other).outcome.told, false);
  }
});

test("a named target of the player's blade is distinct from a foe swinging back", () => {
  for (const line of ["Твой меч достаёт Гаррика первым — на предплечье открывается длинный порез.",
    "Ты попал мечом по Гаррику.", "Твой клинок задевает Гаррика."]) {
    assert.equal(read(line).missing, 0);
    assert.equal(read(line).outcome.told, true);
  }
  for (const line of ["Твой меч достаёт Гаррика?", "Твой меч ранит Рикку.", "Твой меч задевает Рикку перед Гарриком."]) {
    assert.equal(read(line).missing, 1);
    assert.equal(read(line).outcome.told, false);
  }
});
