// PLAY_4_FIXES_2 Part 1 item 1 (docs/stages/PLAY_4_FIXES_2.md): the armour class, from PLAYTEST_MODEL_1's player's sheet
// (synthetic: Wenna Corr, a level-3 fighter, DEX 14, studded leather, no shield, Fighting Style (Defence) — her sheet
// said «AC 15»). The panel showed 26 (the draft stored studded leather's base 12 as a bonus), then 14 after the DM's
// correction (the derivation dropped Defence). By the rules: 12 + Dex 2 + Defence 1 = 15.
import test from "node:test";
import assert from "node:assert/strict";
import { deriveSheet5e, armourMagic, defenceStyle } from "../src/lib/live2d/battle/rules-5e.ts";
import { normalizeHeroDraft } from "../src/lib/adventures/hero-draft.ts";

const CID = "00000000-0000-4000-8000-0000000000c1";
const HERO = "00000000-0000-4000-8000-0000000000a1";
const BAG = "00000000-0000-4000-8000-0000000000b1";
const SHEET_TEXT = `Wenna Corr — human fighter, level 3 (D&D 5e), background: sailor (river pilot)
STR 15 (+2), DEX 14 (+2), CON 14 (+2), INT 10 (+0), WIS 13 (+1), CHA 10 (+0). Proficiency +2. HP 28. AC 15 (studded leather, no shield). Speed 30 ft.
Features: Fighting Style (Defence), Second Wind, Action Surge.`;
const sheet = (over = {}) => ({ schemaVersion: 2, mode: "structured_rpg", role: "Human Fighter, level 3, Battle Master", level: 3, tier: null, background: "",
  attributes: { strength: 15, dexterity: 14, constitution: 14, intelligence: 10, wisdom: 13, charisma: 10 }, skills: [], limitations: [],
  abilities: ["Proficiency bonus +2", "Fighting Style (Defence)", "Second Wind", "Action Surge"], saves: [], attacks: [], speed: "30 ft", armorClass: 15, spells: [], ...over });
const hero = (over = {}) => ({ id: HERO, campaign_id: CID, revision: 3, updated_at: "", kind: "player", name: "Wenna Corr", details: "", hp: 28, max_hp: 28,
  stats: { level: 3 }, resources: {}, conditions: [], equipment_slots: [], character_sheet: sheet(), public_profile: {}, ...over });
const leather = (detail = {}) => ({ id: "00000000-0000-4000-8000-000000000101", campaign_id: CID, revision: 1, updated_at: "", name: "Studded leather", category: "armor",
  quantity: 1, description: "", mechanics: "", owner_entity_id: HERO, storage_id: BAG, equipped_entity_id: HERO, equipped_slot: "body", detail });
const ac = (entity, items) => deriveSheet5e({ entity, items, language: "en" }).ac;

test("item 1: the player's sheet — studded leather 12 + Dex 2 + Defence 1 = 15, with the draft's «AC +12» or after the DM's correction", () => {
  // As the playtest's hero draft stored it: the base 12 written as a bonus (the panel showed 26).
  const drafted = ac(hero(), [leather({ bonuses: [{ to: "AC", value: 12 }] })]);
  assert.equal(drafted.value, 15);
  assert.equal(drafted.text, "Studded leather 12 + Dex 2 + Defence style 1 = 15");
  // After the DM's correction took the bonus off (the panel showed 14 for 38 turns).
  assert.equal(ac(hero(), [leather()]).value, 15);
  // Defence counts only in armour: unarmoured she is 10 + 2.
  assert.equal(ac(hero(), [{ ...leather(), equipped_entity_id: null, equipped_slot: null }]).value, 12);
  // Without the style, the same armour is 14; a real +1 armour still counts its magic.
  const plain = hero({ character_sheet: sheet({ abilities: ["Second Wind"] }) });
  assert.equal(ac(plain, [leather()]).value, 14);
  assert.equal(ac(hero(), [leather({ bonuses: [{ to: "AC", value: 1 }] })]).value, 16);
  assert.equal(armourMagic({ name: "Studded leather", category: "armor", mechanics: "", detail: { bonuses: [{ to: "AC", value: 12 }] } }, 12), 0);
  // The style's wordings.
  for (const line of ["Fighting Style (Defence)", "Fighting Style: Defense", "Defense fighting style", "Боевой стиль: Оборона", "Боевой стиль (защита)"]) assert.ok(defenceStyle({ abilities: [line] }), line);
  for (const line of ["Fighting Style (Dueling)", "Second Wind", "Defensive Duelist"]) assert.ok(!defenceStyle({ abilities: [line] }), line);
});

test("item 1: the wizard's hero draft no longer stores studded leather's base as a bonus (a note says so); a shield's own +2 likewise", () => {
  const draft = normalizeHeroDraft({ mode: "structured_rpg", role: "Human Fighter", level: 3, abilities: { strength: 15, dexterity: 14, constitution: 14, intelligence: 10, wisdom: 13, charisma: 10 },
    features: ["Fighting Style (Defence)"], armorClass: 15,
    items: [{ name: "Studded leather", kind: "armor", slot: "body", bonuses: [{ to: "AC", value: 12 }] }, { name: "Shield", kind: "shield", slot: "offhand", bonuses: [{ to: "AC", value: 2 }] },
      { name: "+1 Shield", kind: "shield", bonuses: [{ to: "AC", value: 1 }] }] }, { name: "Wenna Corr", description: SHEET_TEXT, language: "en" });
  const studded = draft.possessions.find((row) => row.name === "Studded leather");
  assert.equal(studded.detail.bonuses, undefined, "the base is not a bonus");
  assert.equal(draft.possessions.find((row) => row.name === "Shield").detail.bonuses, undefined);
  assert.deepEqual(draft.possessions.find((row) => row.name === "+1 Shield").detail.bonuses, [{ to: "AC", value: 1 }], "a magic shield keeps its +1");
  assert.ok(draft.notes.some((note) => /Studded leather.*AC 12 is the armour's base/.test(note)), draft.notes.join(" / "));
  // The sheet the draft makes, worn: 15.
  const items = [leather(draft.possessions.find((row) => row.name === "Studded leather").detail)];
  assert.equal(ac(hero({ character_sheet: { ...draft.sheet } }), items).value, 15);
});

test("item 1: an AC the DM announces out of game must stand — the tool result names the rules' number, and the next turn tells the DM when it did not", async () => {
  const { announcedArmourClass, unmetAnnouncements } = await import("../src/lib/gameplay/dm-loop/announced.ts");
  // The playtest's turn-1 note, word for word.
  assert.equal(announcedArmourClass("your sheet counts the studded leather twice and shows armour 26. Your real armour is 15, and I will use 15."), 15);
  assert.equal(announcedArmourClass("Твой КД теперь 16."), 16);
  assert.equal(announcedArmourClass("No roll: a pilot reads a boat's pole."), null);

  const { loopCampaign } = await import("./dm-loop-fixture.mjs");
  const c = await loopCampaign({ language: "en" });
  try {
    await c.f.query("update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '\"D&D 5e (2014)\"') where campaign_id = $1", [c.cid]);
    // The sheet as the record had it: Defence missing from the abilities (the playtest's 14).
    await c.f.query("update public.rpg_entities set character_sheet = $2::jsonb, revision = revision + 1 where id = $1", [c.hero, JSON.stringify(sheet({ abilities: ["Second Wind"] }))]);
    const note = "(Out of game: your sheet counts the studded leather twice and shows armour 26. Your real armour is 15, and I will use 15.)";
    const first = await c.turn("Mooring, the Patient Ann.", [{ text: `The clerk opens the book. ${note}`, toolCalls: [
      { name: "item", arguments: { action: "create", name: "Studded leather", category: "armor", ownerRef: c.hero } },
      { name: "item", arguments: { action: "equip", itemRef: "Studded leather", slot: "body" } },
      { name: "item", arguments: { action: "modify", itemRef: "Studded leather", description: "Studded leather, well oiled.", reason: "Correction: the armour's base 12 was counted a second time as a bonus." } },
      { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } }] }]);
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(first.input.operationId)).checkpoint.dmLoop.receipts;
    const modified = receipts.find((r) => r.call.name === "item" && r.call.arguments.action === "modify");
    assert.ok(modified?.result.ok, JSON.stringify(receipts.map((r) => [r.call.name, r.call.arguments.action, r.result.ok, r.result.reason ?? r.result.error ?? null])));
    assert.match(modified.result.value.armourClassNow, /AC 14 by the rules \(Studded leather 12 \+ Dex 2 = 14\)/, "the DM sees the number the panel shows");
    // The next turn: the DM is told its announced 15 did not stand.
    const second = await c.turn("I pay two shillings.", [{ text: "He writes it. ", toolCalls: [
      { name: "upsert_character", arguments: { ref: c.hero, sheet: { abilities: ["Fighting Style (Defence)", "Second Wind"] }, reason: "Defence was on the sheet text and missing from the record." } },
      { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } }] }]);
    assert.equal(second.result.status, "committed", JSON.stringify(c.errors));
    const told = JSON.stringify(second.model.requests[0]);
    assert.match(told, /yourAnnouncedCorrectionDidNotStand/);
    assert.match(told, /AC is 15; the record counts 14/);
    const fixed = (await c.row(second.input.operationId)).checkpoint.dmLoop.receipts.find((r) => r.call.name === "upsert_character");
    assert.match(fixed.result.value.armourClassNow, /AC 15 by the rules \(Studded leather 12 \+ Dex 2 \+ Defence style 1 = 15\)/);
    // The record now matches the note: no line on the turn after.
    const third = await c.turn("I wait.", [{ text: "Nothing stirs. ", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: [], playerMoment: false } }] }]);
    assert.doesNotMatch(JSON.stringify(third.model.requests[0]), /yourAnnouncedCorrectionDidNotStand/);
    // Pure: a non-5e campaign never reads AC by the 5e rules.
    assert.deepEqual(unmetAnnouncements({ turns: [], operationId: "x", entities: [], items: [], campaignId: c.cid, fifth: false, language: "en" }), []);
  } finally { await c.f.db.close(); }
});
