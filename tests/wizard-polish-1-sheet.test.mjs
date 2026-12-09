// WIZARD_POLISH_1 Part 2 (the sheet and the inventory, $0): the prepared-spell guard (item 6), charges read from a
// thing's words (item 7), the `focus` kind and the head that takes an accessory (item 8), the companion sheet's tiles,
// passive perception and class subtitle (item 9), the spell card's value column (item 10). Pure model checks, one
// scripted DM turn on a disposable PGlite campaign, and source checks of the layout rules. Synthetic records only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ITEM_KINDS, chargesFromText, equipPlan, fileKind, guessKind, needsUniversalSlots, obviousKind, preparedCount, preparedOver, prepareRefusal,
  universalSlots, wornOnHead } from "../src/lib/inventory/model.ts";
import { canWear, kindFilter, refileOffers } from "../src/lib/inventory/grid.ts";
import { applyPlan, itemChargeCounters, planEquip, planRefile } from "../src/lib/inventory/owner-moves.ts";
import { heroBlockedReason, initialHeroReview, normalizeHeroDraft } from "../src/lib/adventures/hero-draft.ts";
import { sheetPlates, sheetSubtitle } from "../src/lib/ui/campaign-view.ts";
import { POLISH_SHEET_IDS, POLISH_SPELLS, polishSheetSnapshot } from "../src/lib/ui/preview/wizard-polish-1-sheet.ts";
import { wizard1HeroAnswer } from "../src/lib/ui/preview/wizard-polish-1-fixture.ts";
import { loopCampaign } from "./dm-loop-fixture.mjs";

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const ctx = () => ({ language: "en", at: 600, newId: (() => { let n = 0; return () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`; })() });
const input = { name: "Edric Vane", description: "A wizard of the Brassward yards.", language: "en" };

// --- item 8: the focus kind and the head ----------------------------------------------------------------------------
test("item 8: `focus` is a kind held in either hand; the head takes an accessory or a jewel; the Carried filter has «Focus» beside the weapons", () => {
  assert.ok(ITEM_KINDS.includes("focus"));
  const slots = Object.fromEntries(universalSlots("en").map((slot) => [slot.id, slot.accepts]));
  assert.deepEqual(slots.head, ["armor", "clothing", "accessory", "jewelry"]);
  assert.ok(slots.hand.includes("focus") && slots.offhand.includes("focus"));
  assert.ok(!slots.amulet.includes("focus") && !slots.belt.includes("focus"), "a rod is held, not hung on a belt slot");
  assert.deepEqual(kindFilter([], "en").map((chip) => chip.label).slice(0, 3), ["All", "Weapons", "Focus"]);
  assert.ok(canWear({ category: "focus" }, universalSlots("en")), "«Wear» on a focus");
});

test("item 8: new things are filed by their names — rods, wands, staves, orbs, crystals as focus; goggles, spectacles, monocles as accessory on the head; the shared guess stays the database's", () => {
  for (const name of ["Rod of the Furnace Heart", "Wand of lightning bolts", "Wizard's staff", "Crystal orb", "Жезл огня", "Посох архимага"]) assert.equal(fileKind(name), "focus", name);
  for (const name of ["Quarterstaff", "Боевой посох", "Longsword"]) assert.equal(fileKind(name), "weapon", name);
  for (const name of ["Brass goggles", "Spectacles of reading", "Monocle", "Очки ночного зрения"]) { assert.equal(fileKind(name), "accessory", name); assert.ok(wornOnHead(name), name); }
  assert.equal(fileKind("Circlet of blasting"), "jewelry");
  assert.equal(fileKind("Potion of healing"), "consumable");
  // guessKind is the database's rpg_private.guess_item_kind (migration 76) word for word — unchanged.
  assert.equal(guessKind("Посох"), "weapon");
  assert.equal(guessKind("Wand of lightning bolts"), "ammunition", "the old guess: the reason fileKind exists");
  // A record's own kind is refiled only when it is obviously wrong.
  assert.equal(obviousKind("Rod of the Furnace Heart", "accessory"), "focus");
  assert.equal(obviousKind("Wand of lightning bolts", "ammunition"), "focus");
  assert.equal(obviousKind("Wizard's staff", "gear"), "focus");
  assert.equal(obviousKind("Wizard's staff", "weapon"), null, "a staff the DM filed as a weapon stays one");
  assert.equal(obviousKind("Brass goggles", "gear"), "accessory");
  assert.equal(obviousKind("Brass goggles", "accessory"), null);
  assert.equal(obviousKind("Longsword", "weapon"), null);
  assert.equal(obviousKind("Potion of crystal sight", "consumable"), null);
});

test("item 8: on the doll a rod goes to the main hand, a wand to the off hand beside it, goggles to the head; an older doll gets the new slots on the first move", () => {
  const hero = { id: "h", name: "Edric", kind: "player", equipment_slots: universalSlots("en") };
  const thing = (id, name, category, extra = {}) => ({ id, campaign_id: "c", revision: 1, updated_at: "", name, category, quantity: 1, description: "", mechanics: "",
    owner_entity_id: "h", storage_id: "bag", equipped_entity_id: null, equipped_slot: null, detail: {}, ...extra });
  const rod = thing("rod", "Rod of the Furnace Heart", "focus");
  assert.equal(equipPlan(hero, [], rod, null, "en").slot.id, "hand");
  const wand = thing("wand", "Wand of lightning bolts", "focus");
  assert.equal(equipPlan(hero, [{ ...rod, equipped_entity_id: "h", equipped_slot: "hand" }], wand, null, "en").slot.id, "offhand");
  assert.equal(equipPlan(hero, [], thing("g", "Brass goggles", "accessory"), null, "en").slot.id, "head");
  assert.equal(equipPlan(hero, [], thing("c", "Circlet of blasting", "jewelry"), null, "en").slot.id, "head");
  // A record whose eleven are older (a head for armour and clothing only) needs the new set; the owner's «Wear» gives it.
  const older = universalSlots("en").map((slot) => (slot.id === "head" ? { ...slot, accepts: ["armor", "clothing"] } : slot.id === "hand" ? { ...slot, accepts: ["weapon", "tool"] } : slot));
  assert.equal(needsUniversalSlots({ kind: "player", equipment_slots: older }), true);
  assert.equal(needsUniversalSlots({ kind: "player", equipment_slots: universalSlots("ru") }), false);
  const data = polishSheetSnapshot();
  data.entities = data.entities.map((row) => (row.id === POLISH_SHEET_IDS.hero ? { ...row, equipment_slots: older } : row));
  data.items = data.items.map((row) => (row.equipped_entity_id === POLISH_SHEET_IDS.hero ? { ...row, equipped_entity_id: null, equipped_slot: null } : row));
  const plan = planEquip(data, POLISH_SHEET_IDS.goggles, POLISH_SHEET_IDS.hero, {}, ctx());
  assert.equal(plan.ok, true, plan.reason);
  assert.deepEqual(plan.steps.map((step) => step.operation), ["entity.save", "item.save"], "the new slots first, then the goggles");
  assert.deepEqual(plan.steps[0].payload.equipment_slots, universalSlots("en"));
  assert.equal(plan.steps[1].payload.equipped_slot, "head");
});

// --- item 7: charges from the thing's words --------------------------------------------------------------------------
test("item 7: «1/day», «N charges», «max N», «recharges at dawn» are charges; a rope, rations or «+1» are not", () => {
  const cases = [
    ["Once per day you can cast fireball from it (1/day).", 1], ["A forked copper wand. 7 charges; it regains 1d6+1 expended charges daily at dawn.", 7],
    ["max 3 charges", 3], ["regains 1d6+1 charges at dawn; it has seven charges", 7], ["Recharges at dawn.", 1], ["Furnace Heart fireball (daily)", 1],
    ["3 заряда, восстанавливаются на рассвете", 3], ["1 раз в день", 1], ["2/long rest", 2], ["twice per day", 2],
    ["Wand of lightning bolts (max 7)", 7], ["maximum 3", 3], ["Жезл, макс. 5", 5], ["charges: 4", 4],
    ["A plain rope, 50 feet.", null], ["Daily rations", null], ["+1 to attack rolls", null], ["1d6+1 piercing", null], ["max 3 creatures", null], ["max HP +5", null],
  ];
  for (const [text, max] of cases) assert.deepEqual(chargesFromText(text), max === null ? null : { value: max, max }, text);
});

test("item 7–8: the hero draft files the rod and the wand as focus with their charges, puts worn goggles on the head, and says what it refiled", () => {
  const answer = { ...wizard1HeroAnswer, items: [
    { name: "Rod of the Furnace Heart", kind: "accessory", slot: "amulet", description: "An arcane focus. Once per day you can cast fireball from it (1/day)." },
    { name: "Brass goggles", kind: "accessory", slot: "gloves", description: "Tinted lenses on a strap." },
    { name: "Wand of lightning bolts", kind: "accessory", description: "7 charges; regains 1d6+1 expended charges daily at dawn." },
    { name: "Wand of secrets", description: "3 charges." },
    { name: "Potion of healing", quantity: 2, kind: "consumable", description: "Drink: 2d4+2 (1/day is not a charge for a potion)." },
  ] };
  const proposal = normalizeHeroDraft(answer, input);
  const by = Object.fromEntries(proposal.possessions.map((item) => [item.name, item]));
  assert.deepEqual([by["Rod of the Furnace Heart"].kind, by["Rod of the Furnace Heart"].slot, by["Rod of the Furnace Heart"].detail.charges], ["focus", "hand", { value: 1, max: 1 }]);
  assert.deepEqual([by["Brass goggles"].kind, by["Brass goggles"].slot], ["accessory", "head"]);
  assert.deepEqual([by["Wand of lightning bolts"].kind, by["Wand of lightning bolts"].slot, by["Wand of lightning bolts"].detail.charges], ["focus", null, { value: 7, max: 7 }]);
  assert.deepEqual([by["Wand of secrets"].kind, by["Wand of secrets"].detail.charges], ["focus", { value: 3, max: 3 }]);
  assert.equal(by["Potion of healing"].detail.charges, undefined, "a consumable is used up, it has no charges");
  assert.ok(proposal.notes.some((note) => /Rod of the Furnace Heart.*focus/.test(note)), proposal.notes.join(" | "));
});

test("item 7–8: the one-time refile chip offers the wand (focus, 7 charges) and nothing already right; «Refile» saves it; the sheet then counts its charges, the rod's once", () => {
  const data = polishSheetSnapshot();
  const offers = refileOffers(data.items.filter((row) => row.owner_entity_id === POLISH_SHEET_IDS.hero));
  assert.deepEqual(offers.map((offer) => [offer.name, offer.kind, offer.charges]), [["Wand of lightning bolts", "focus", { value: 7, max: 7 }]]);
  const hero = data.entities.find((row) => row.id === POLISH_SHEET_IDS.hero);
  assert.deepEqual(itemChargeCounters(data.items, hero, "en"), [], "the rod's charge is the sheet's «Furnace Heart fireball (daily)» counter — not twice");
  const plan = planRefile(data, offers, ctx());
  assert.equal(plan.ok, true, plan.reason);
  assert.equal(plan.steps.length, 1);
  assert.equal(plan.steps[0].payload.category, "focus");
  assert.deepEqual(plan.steps[0].payload.detail.charges, { value: 7, max: 7 });
  assert.equal(plan.steps[0].payload.detail.history.at(-1).event, "owner_refile");
  const after = applyPlan(data, plan.steps);
  assert.deepEqual(refileOffers(after.items.filter((row) => row.owner_entity_id === POLISH_SHEET_IDS.hero)), [], "asked once: nothing left to offer");
  assert.deepEqual(itemChargeCounters(after.items, hero, "en").map((row) => [row.label, row.value, row.max]), [["Wand of lightning bolts", 7, 7]]);
  assert.equal(planRefile(after, offers, ctx()).ok, false, "a second refile changes nothing");
});

// --- item 6: the prepared-spell guard ----------------------------------------------------------------------------------
test("item 6: the class's maximum is a guard — the 16th tick is refused with the number; an untick, a cantrip and a sheet with room are not", () => {
  const counter = POLISH_SPELLS.find((spell) => spell.name === "Counterspell");
  assert.equal(preparedCount(POLISH_SPELLS), 15);
  assert.match(prepareRefusal(POLISH_SPELLS, 15, counter, true, "en"), /at most 15 \(15 are prepared\)/);
  assert.match(prepareRefusal(POLISH_SPELLS, 15, counter, true, "ru"), /не больше 15 \(подготовлено 15\)/);
  assert.equal(prepareRefusal(POLISH_SPELLS, 15, POLISH_SPELLS.find((spell) => spell.name === "Fireball"), false, "en"), null, "an untick");
  assert.equal(prepareRefusal(POLISH_SPELLS, 15, { name: "Light", level: 0 }, true, "en"), null, "a cantrip");
  assert.equal(prepareRefusal(POLISH_SPELLS, 16, counter, true, "en"), null, "room for one more");
  assert.equal(prepareRefusal(POLISH_SPELLS, null, counter, true, "en"), null, "no maximum on the sheet");
  assert.equal(preparedOver(POLISH_SPELLS, 15, "en"), null);
  assert.equal(preparedOver(POLISH_SPELLS, 13, "en"), "15 spells are prepared; the class prepares 13 — untick 2.");
});

test("item 6: the wizard's hero sheet cannot be approved with 16 prepared of 15 — the reason says by how many", () => {
  // The DM's draft as in the owner's game: one spell more prepared than the class's 15.
  const proposal = normalizeHeroDraft({ ...wizard1HeroAnswer, spells: [...wizard1HeroAnswer.spells, { name: "Slow", level: 3, prepared: true }] }, input);
  const review = initialHeroReview(input, proposal);
  assert.equal(preparedCount(review.sheet.spells), 16);
  assert.equal(heroBlockedReason(review, "en"), "16 spells are prepared; the class prepares 15 — untick 1.");
  const fixed = { ...review, sheet: { ...review.sheet, spells: review.sheet.spells.map((spell) => (spell.name === "Dispel Magic" ? { ...spell, prepared: false } : spell)) } };
  assert.equal(heroBlockedReason(fixed, "en"), null);
  // The screens refuse the tick (hero-sheet.tsx and the spells tab) and show the refusal.
  for (const file of ["src/components/bootstrap/hero-sheet.tsx", "src/components/registry/spells-tab.tsx"]) {
    assert.match(source(file), /prepareRefusal\(/, file);
    assert.match(source(file), /data-prepared-refusal/, file);
  }
});

// --- items 9–10: the companion sheet and the spell card --------------------------------------------------------------
test("item 9: the companion's subtitle carries the class («Fighter, 7th level»); the hero's role that says its level stands alone; the PERCEPTION tile is passive perception and says so", () => {
  const data = polishSheetSnapshot();
  const hero = data.entities.find((row) => row.id === POLISH_SHEET_IDS.hero);
  const companion = data.entities.find((row) => row.id === POLISH_SHEET_IDS.companion);
  assert.equal(sheetSubtitle(companion, "en"), "Fighter, 7th level", "the class from her record's words");
  assert.equal(sheetSubtitle(companion, "ru"), "Воин, 7-й уровень");
  assert.equal(sheetSubtitle({ ...companion, details: "", character_sheet: { ...companion.character_sheet, role: "Fighter" } }, "en"), "Fighter, 7th level", "the class the DM recorded");
  assert.equal(sheetSubtitle({ ...companion, details: "" }, "en"), "Level 7", "no class anywhere: the level alone");
  assert.equal(sheetSubtitle(hero, "en"), "Wizard, 10th level, School of Evocation");
  const plates = sheetPlates(data, companion, Object.entries(companion.stats));
  const passive = plates.find((plate) => plate.key === "passive");
  assert.deepEqual([passive.label, passive.value, passive.text], ["Passive perception", 14, "10 + 4 (Perception +4)"]);
  assert.ok(!plates.some((plate) => /^perception$/i.test(plate.label)), "no second «Perception 4» beside the skill line");
  const css = source("src/components/registry/character.module.css");
  assert.match(css, /\.stats\.tiles \{\s*display: flex;\s*flex-wrap: wrap;/);
  assert.match(css, /\.stats\.tiles > \* > :first-child \{\s*white-space: nowrap;\s*overflow-wrap: normal;/);
  assert.match(source("src/components/registry/character-screen.tsx"), /data-sheet-subtitle>\{sheetSubtitle\(entity, c\.language\)\}/);
});

test("item 9 (the DM layer): a companion's sheet keeps its class — `role` in the sheet call", () => {
  assert.match(source("src/lib/gameplay/dm-loop/tools.ts"), /role: opt\(str\("Class or calling in a few words/);
  assert.match(source("src/lib/inventory/sheet.ts"), /if \(patch\.role !== undefined\) next\.role = /);
});

test("item 10: the spell card spans the parchment (it sat in the 96–140px picture column); a value keeps its words on one line", () => {
  const css = source("src/components/registry/spells.module.css");
  assert.match(css, /\.card \{\s*grid-column: 1 \/ -1;/);
  assert.match(css, /\.fields > div \{\s*display: flex;\s*flex-wrap: wrap;/);
  assert.match(css, /\.fields dd \{\s*flex: 1 0 auto;\s*max-width: 100%;/);
  assert.match(source("src/components/registry/registry.module.css"), /\.parchment \{\s*display: grid;\s*grid-template-columns: minmax\(96px, 140px\) minmax\(0, 1fr\);/, "the cause, unchanged");
});

// --- the DM's side, on a disposable campaign ---------------------------------------------------------------------------
const time = () => ({ name: "advance_time", arguments: { minutes: 5, reason: "a moment" } });
const finish = () => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, nextTension: "calm" } });

test("items 6–9 on the loop: a wand filed as an accessory is stored as a focus with its 7 charges; goggles go on the head of an older doll; the 16th prepared spell is refused, one call not the turn; a companion keeps its class", async () => {
  const c = await loopCampaign();
  try {
    const receipts = async (played) => (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
    const find = async (name) => c.f.one("select category,detail,equipped_slot from public.rpg_items where campaign_id=$1 and name=$2", [c.cid, name]);
    // The hero's doll as an older record keeps it: a head for armour and clothing only, hands without a focus.
    const older = universalSlots("en").map((slot) => (slot.id === "head" ? { ...slot, accepts: ["armor", "clothing"] } : ["hand", "offhand"].includes(slot.id) ? { ...slot, accepts: slot.accepts.filter((kind) => kind !== "focus") } : slot));
    await c.f.db.query("update public.rpg_entities set equipment_slots=$2::jsonb where id=$1", [c.hero, JSON.stringify(older)]);
    const played = await c.turn("I take out my things.", [{ text: "Edric lays out the wand and the goggles. ", toolCalls: [
      { name: "item", arguments: { action: "create", localKey: "wand", name: "Wand of lightning bolts", category: "accessory", ownerRef: c.hero, properties: "7 charges; regains 1d6+1 at dawn." } },
      { name: "item", arguments: { action: "create", localKey: "goggles", name: "Brass goggles", category: "gear", ownerRef: c.hero } },
      { name: "item", arguments: { action: "equip", itemRef: "goggles" } },
      { name: "item", arguments: { action: "equip", itemRef: "wand" } },
      { name: "upsert_character", arguments: { ref: c.hero, reason: "the morning's preparation", sheet: { preparedMax: 1, spells: [{ name: "Shield", level: 1, prepared: true }] } } },
      { name: "upsert_character", arguments: { ref: c.hero, reason: "one more", sheet: { spells: [{ name: "Magic Missile", level: 1, prepared: true }] } } },
      { name: "upsert_character", arguments: { localKey: "brenna", name: "Brenna Holt", kind: "companion", party: true, present: true, hp: 58, maxHp: 58,
        sheet: { role: "Fighter", level: 7, skills: ["Perception +4"] } } },
      time(), finish()] }]);
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const wand = await find("Wand of lightning bolts");
    assert.equal(wand.category, "focus");
    assert.deepEqual(wand.detail.charges, { value: 7, max: 7 });
    assert.equal(wand.equipped_slot, "hand", "a focus is held in the hand");
    const goggles = await find("Brass goggles");
    assert.deepEqual([goggles.category, goggles.equipped_slot], ["accessory", "head"]);
    const hero = await c.f.one("select equipment_slots, character_sheet from public.rpg_entities where id=$1", [c.hero]);
    assert.deepEqual(hero.equipment_slots, universalSlots("en"), "the older doll got the new slots on the equip");
    const all = await receipts(played);
    const created = all.find((r) => r.call.name === "item" && r.call.arguments.localKey === "wand");
    assert.equal(created.result.value.filedAs, "focus (not accessory)");
    const sheets = all.filter((r) => r.call.name === "upsert_character" && r.call.arguments.ref === c.hero);
    assert.equal(sheets[0].result.ok, true);
    assert.equal(sheets[1].result.ok, false, "the 2nd prepared spell over a maximum of 1 is refused");
    assert.match(sheets[1].result.reason, /prepares at most 1 spells; this call leaves 2 prepared/);
    assert.deepEqual(hero.character_sheet.spells.map((spell) => [spell.name, spell.prepared]), [["Shield", true]]);
    const brenna = await c.f.one("select character_sheet from public.rpg_entities where campaign_id=$1 and name='Brenna Holt'", [c.cid]);
    assert.equal(brenna.character_sheet.role, "Fighter");
  } finally { await c.f.db.close(); }
});
