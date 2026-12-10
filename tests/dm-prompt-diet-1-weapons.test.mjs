// DM_PROMPT_DIET_1 Part D′ fix 1 (MERGE_ROUND_3 «Needs the owner»: Pit Hand Brann's pick). The contour said Brann fights
// with the crossbow — the longest weapon word of his stat block — while the narration put a pick in his hands on turns 3
// and 4. At a fight turn's end the narration is read for the weapons it puts in a foe's hands; one the foe does not hold
// is added to its gear and body (never refused; the crossbow stays). The live turn 3's narration replayed on the
// Foreman's fixture, on the single loop and on the owner's writer + bookkeeper split. No model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { BOSS_RUN, TURN_3, fightNote, finish, foremanCampaign, foremanStart, itemsOf } from "./dm-prompt-diet-1-fixture.mjs";
import { storyWeapons, weaponFamilies, weaponLine } from "../src/lib/fight/story-weapons.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";

const FOES = [{ id: "vane", name: "Garrick Vane" }, { id: "coll", name: "Pit Hand Coll" }, { id: "brann", name: "Pit Hand Brann" }];
const PARTY = [{ id: "rowan", name: "Rowan" }, { id: "tam", name: "Tam" }];
const HELD = new Map([["vane", new Set(["pick", "dagger"])], ["coll", new Set(["crossbow"])], ["brann", new Set(["crossbow"])]]);
const read = (narration, extra = {}) => storyWeapons({ narration, foes: FOES, party: PARTY, held: HELD, partyHeld: new Set(["sword"]), ...extra });

test("fix 1, the reader: the live turns 3 and 4 put a pick in Brann's hands — and nothing else in anyone's", () => {
  assert.deepEqual(read(TURN_3).map((row) => [row.foeId, row.family]), [["brann", "pick"]], "«The point of his pick…», «Brann … with his pick drawn back»");
  assert.deepEqual(read(BOSS_RUN.turns[3].narration).map((row) => [row.foeId, row.family]), [["brann", "pick"]], "«Brann's pick»");
  assert.deepEqual(read(BOSS_RUN.turns[1].narration), [], "turn 2: «You catch the pick on your shield» is no one's pick by the subject rule");
  // the hero's own weapon, a blow with a weapon at a foe, a foe that already holds it: never added
  assert.deepEqual(read("You cut at Brann with your sword. Vane parries the longsword. Coll spans the crossbow again."), []);
  assert.deepEqual(read("Ты бьёшь киркой Бранна."), [], "Russian instrumental: a blow with a pick at Brann");
  // Russian: the subject, the genitive, the possessive
  const ru = [{ id: "brann", name: "Бранн" }, { id: "coll", name: "Колл" }, { id: "vane", name: "Гаррик Вейн" }];
  assert.deepEqual(storyWeapons({ narration: "Бранн заносит кирку над головой. Топор Колла лежит у тачки. Вейн тянет из-за пояса свой кинжал.", foes: ru, party: [{ id: "r", name: "Роуэн" }],
    held: new Map(), partyHeld: new Set() }).map((row) => [row.foeId, row.family]), [["brann", "pick"], ["coll", "axe"], ["vane", "dagger"]]);
  // the closed list reads a stat block's stems and names, and finds the stat block's own line for the weapon
  assert.deepEqual([...weaponFamilies("crossbow, pick")], ["crossbow", "pick"]);
  assert.deepEqual([...weaponFamilies("кирк")], ["pick"]);
  assert.match(weaponLine("Pit hand. Pick: Melee Weapon Attack +3 to hit, reach 5 ft., 1d6+1 piercing. Light crossbow: Ranged Weapon Attack +3 to hit, range 80/320 ft., 1d8+1 piercing.", "pick"), /^Pick: Melee Weapon Attack \+3 to hit, reach 5 ft\., 1d6\+1 piercing\.$/u);
});

/** Brann's things and his fight line after the turn. */
async function brannAfter(c, operationId) {
  const items = await itemsOf(c, c.brann);
  const { state } = await fightNote(c);
  const diagnostics = (await c.row(operationId)).checkpoint.dmLoop.diagnostics;
  return { items, weapon: state.foes.find((foe) => foe.id === c.brann).block.weapon, vaneItems: (await itemsOf(c, c.vane)).map((row) => row.name),
    collItems: (await itemsOf(c, c.coll)).map((row) => row.name), added: diagnostics.find((row) => row.kind === "foe_weapon_added")?.added ?? null };
}

test("fix 1 on the single loop: after the live turn 3's story Brann has the pick on his body, and the crossbow still", async () => {
  const c = await foremanCampaign();
  try {
    const start = await c.turn("I go straight for Vane.", [{ text: "Vane takes the pick-axe off his shoulder.", toolCalls: [foremanStart(c), finish] }]);
    assert.equal(start.result.status, "committed", JSON.stringify(c.errors));
    assert.equal((await fightNote(c)).state.foes.find((foe) => foe.id === c.brann).block.weapon, "crossbow", "the stat block's longest weapon word, as on the live run");
    const played = await c.turn("I keep on him — I won't let him get to the kegs.", [{ text: TURN_3, toolCalls: [finish] }]);
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const after = await brannAfter(c, played.input.operationId);
    assert.deepEqual(after.items.map((row) => [row.name, row.category]), [["Light crossbow", "weapon"], ["Pick", "weapon"]], "the pick added, the crossbow kept");
    assert.equal(after.items.find((row) => row.name === "Light crossbow").equipped_entity_id, c.brann, "the crossbow is not put away for it");
    assert.match(after.items.find((row) => row.name === "Pick").mechanics, /^Pick: Melee Weapon Attack \+3 to hit/u, "the stat block's own line for the pick");
    assert.equal(after.weapon, "crossbow, pick", "the fight line names both from the next turn on");
    assert.deepEqual(after.added, ["Pit Hand Brann: pick"]);
    assert.deepEqual(after.vaneItems, ["Dagger", "Pick-axe"], "Vane's pick-axe is his own already");
    assert.deepEqual(after.collItems, [], "Coll spans the crossbow his fight line holds");
    // the next turn's fight block says so to the DM
    const next = await c.turn("I attack Vane again, shield first, and try to drive him away from the powder.", [{ text: "Vane gives ground toward the kegs.", toolCalls: [finish] }]);
    assert.match(JSON.stringify(next.model.requests[0]), /Pit Hand Brann[^"]*fights with: crossbow, pick \(the one on its body\)/u);
  } finally { await c.f.db.close(); }
});

test("fix 1 on the owner's split: the writer's story arms Brann the same way", async () => {
  const c = await foremanCampaign();
  try {
    const start = await c.turn("I go straight for Vane.", [{ text: "Vane takes the pick-axe off his shoulder.", toolCalls: [foremanStart(c), finish] }]);
    assert.equal(start.result.status, "committed", JSON.stringify(c.errors));
    const writer = createScriptedDmModel([{ text: "Brann comes round the end of the cart and swings low. The point of his pick scrapes along your mail.\n\n<ledger>\ntime — a few seconds\nscene — combat\n</ledger>" }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
    const base = await c.deps(writer);
    const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
      bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
    const input = await c.input("I hold the line.");
    const result = await runTwoPassTurn(input, deps);
    assert.equal(result.status, "committed", JSON.stringify(c.errors));
    const after = await brannAfter(c, input.operationId);
    assert.deepEqual(after.items.map((row) => row.name), ["Light crossbow", "Pick"]);
    assert.equal(after.weapon, "crossbow, pick");
    assert.deepEqual(after.added, ["Pit Hand Brann: pick"]);
  } finally { await c.f.db.close(); }
});
