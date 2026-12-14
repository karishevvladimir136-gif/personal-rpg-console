// LOOT_1: the loot ledger — the DMG 2024 budget as a floor and a rate (owed by XP, a place's share, a rung lower or asleep
// past it), the slots read off DUNGEON_1's mine and a settlement, the validator (budget and consistency, never taste), the
// DM's loot tool (search / take / lore / seed / wake, the shop's purchase, the gate under the item tool), the narration's
// naming, the places closed when the party leaves, and the migration on disposable PGlite. No model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { buildMine, mineLevel, MINE_IDS } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { accrued, budgetAt, DEFAULT_PACE, DMG_2024_TABLE, PLACE_SHARE, progressOf, topRarity, wakeLevel, XP_THRESHOLDS } from "../src/lib/loot/budget.ts";
import { closeScopes, counts, emptyLedger, ledgerCounts, mechanical, openPlaces, parseLedger } from "../src/lib/loot/ledger.ts";
import { levelSlots, settlementSlots, foeOf } from "../src/lib/loot/slots.ts";
import { checkSeed, changesSomething } from "../src/lib/loot/validate.ts";
import { applySeed, lootSeedUser, LOOT_SEED_SYSTEM, parseSeedAnswer } from "../src/lib/loot/seed.ts";
import { lootGate, lootSave, lootTool, itemArgs, namedOps, replayLoot } from "../src/lib/loot/tool.ts";
import { lootHints, lootPart } from "../src/lib/loot/context-part.ts";
import { lootSavePayload, parseLootRead } from "../src/lib/loot/records.ts";

const mine = buildMine();
const L1 = mineLevel(mine, 1), L2 = mineLevel(mine, 2);
const AT = "2026-12-09T10:00:00Z";
const places = [
  { id: MINE_IDS.mouth, parentId: "town" }, { id: L1.locationId, parentId: MINE_IDS.mouth }, { id: L2.locationId, parentId: L1.locationId },
  { id: "town", parentId: null }, { id: "elsewhere", parentId: null },
];

/** A synthetic answer for the mine's first level (the scavenger's crossbow, the store's ring, the sump's lantern, the
 * gallery's blade, the drift's skeleton, the hoard). */
const answer1 = (extra = []) => JSON.stringify({ things: [
  { slot: "foe-scav-2", key: "scav-crossbow", name: "Scavenger's light crossbow", rarity: "mundane", category: "weapon", line: "A light crossbow with a cracked stock bound in wire.", fragments: ["Stolen from the mine's own guard post."] },
  { slot: "hidden-store", key: "warden-ring", name: "Ring of the Powder Warden", rarity: "uncommon", category: "ring", line: "A blackened iron ring with a ram's head.",
    change: { kind: "bonus", text: "+1 to AC", bonus: { to: "AC", value: 1 } }, fragments: ["The warden wore it the night the kegs went up.", "It was cast from the first ore of the drift."],
    scene: [{ what: "a scorched skeleton", line: "curled round the empty keg rack" }, { what: "a ledger page", line: "the last line reads «count twice»" }] },
  { slot: "hidden-sump", key: "drowned-lantern", name: "Drowned Lantern", rarity: "rare", category: "misc", line: "A green-glassed lantern that burns under water.",
    change: { kind: "ability", text: "casts light under water; once a day, water breathing for an hour" }, fragments: ["A diver's.", "Its flame was lit in the old gallery."],
    scene: [{ what: "a diver's helmet", line: "rusted shut" }, { what: "a rope", line: "cut clean" }] },
  { slot: "boss-gallery", key: "gallery-pick", name: "Foreman's Pick", rarity: "rare", category: "weapon", line: "A war pick with a brass-capped haft.",
    change: { kind: "bonus", text: "+1 to attack and damage", bonus: { to: "attack", value: 1 }, rule: { bonus: 1 } }, fragments: ["The foreman's.", "He kept it after the strike."] },
  { slot: "odd", key: "skeleton-ring", name: "Tin Wedding Band", rarity: "mundane", category: "ring", node: "drift", line: "A tin band on a skeleton's finger.",
    change: { kind: "secret", text: "the name inside is the foreman's wife" }, fragments: ["Engraved «M. to T.».", "The foreman's wife died in the flood."],
    scene: [{ what: "a skeleton", line: "sitting against the rails" }, { what: "a tin cup", line: "still in its hand" }] },
  { slot: "trimmings", key: "store-hoard", name: "Strongbox coins", rarity: "mundane", category: "misc", node: "store", line: "Wages never paid, in a canvas sack.", coins: { amount: 85, currency: "gp" } },
  ...extra,
] });
const request1 = (ledger, progress = 3) => ({ scope: { key: `level:${L1.locationId}`, kind: "level", label: L1.name }, slots: levelSlots(L1), partyLevel: Math.floor(progress), progress,
  places, here: L1.locationId, placeId: L1.locationId, ledger, language: "en", system: "D&D 5e (2024)", party: "Ardal — fighter; level 3 | Corwin Hale (companion) — level 3", secrets: "", economy: "5e gp" });
const seed1 = (ledger = emptyLedger(), progress = 3, extra = []) => {
  const request = request1(ledger, progress);
  const parsed = parseSeedAnswer(answer1(extra), request.slots, { partyLevel: Math.floor(progress), source: "seed", scope: request.scope.key });
  return applySeed(ledger, request, parsed, { at: AT, model: "test", costUsd: 0 });
};

test("the budget: the DMG 2024 table per tier, owed by XP up to the party's level, generous by default, no legendary at level 2", () => {
  assert.deepEqual(Object.values(DMG_2024_TABLE).map((row) => Object.values(row).reduce((a, b) => a + b, 0)), [11, 34, 30, 25]);
  assert.equal(DEFAULT_PACE, "generous");
  // the end of tier 1 at the table's pace: the tier's row
  assert.deepEqual(["common", "uncommon", "rare", "very-rare"].map((r) => Number(accrued(4, r, "table").toFixed(4))), [6, 4, 1, 0]);
  // 2b (ii): at 10.5 half of the eleventh level's things are owed
  const half = progressOf(10, (XP_THRESHOLDS[9] + XP_THRESHOLDS[10]) / 2);
  assert.equal(half, 10.5);
  assert.ok(Math.abs(accrued(10.5, "rare", "table") - (accrued(10, "rare", "table") + 0.5 * 11 / 6)) < 1e-9);
  assert.equal(progressOf(3, null), 3, "no XP on the record: the level's start");
  assert.equal(topRarity(2, "generous"), "rare");
  assert.equal(topRarity(1, "table"), "uncommon");
  assert.equal(topRarity(17, "generous"), "legendary");
  // owed = accrued − found; a place takes its share of what is not lying unfound elsewhere
  const b = budgetAt(3, "generous", { found: { uncommon: 1 }, open: { common: 2 } }, PLACE_SHARE);
  const row = (r) => b.rows.find((x) => x.rarity === r);
  assert.equal(row("uncommon").owed, 3.5);
  assert.equal(row("common").available, 4.75);
  assert.equal(row("common").allowance, 2);
  assert.equal(row("legendary").allowance, 0);
  // asleep: wakes a level or two ahead
  assert.equal(wakeLevel(3, "rare", "generous", 2), 5);
  assert.equal(wakeLevel(10, "rare", "table", 0), 11);
});

test("the slots of the mine: the foes' gear, the hidden places behind the locked door and the secret crawl, the boss's, the odd thing, the hoard", () => {
  assert.deepEqual(levelSlots(L1).map((row) => row.key), ["foe-scav-1", "foe-scav-2", "hidden-store", "hidden-sump", "boss-gallery", "odd", "trimmings"]);
  assert.deepEqual(levelSlots(L2).map((row) => row.key), ["foe-lurker", "boss-stope", "odd", "trimmings"]);
  assert.equal(levelSlots(L1).find((row) => row.key === "foe-scav-2").foe.attack, "crossbow");
  assert.equal(levelSlots(L2)[0].foe.beast, true);
  assert.equal(foeOf({ key: "chief", name: "Mother Gash", note: "fights with a cleaver-axe" }).named, true);
  const town = settlementSlots({ settlementId: "town", name: "Greywater", places: [{ id: "smithy", name: "Hob's Smithy", line: "a forge by the ford" }, { id: "crypt", name: "The Old Crypt", line: "under the chapel" }],
    quests: [{ id: "q1", title: "The ferryman's debt", reward: "a silver ring" }] });
  assert.deepEqual(town.map((row) => row.slot), ["hidden", "quest", "shop", "odd"]);
});

test("the validator: a planned thing past the share comes a rung lower or asleep, never refused for budget; the boss is the biggest", () => {
  const out = seed1();
  assert.deepEqual(out.refused, [], JSON.stringify(out.refused));
  assert.equal(out.accepted.length, 6);
  const by = Object.fromEntries(out.accepted.map((row) => [row.key, row]));
  // level 3, generous, a place's half: rare 1 — the boss takes it (the protected slots first), the sump's lantern a rung lower
  assert.equal(by["gallery-pick"].rarity, "rare");
  assert.equal(by["drowned-lantern"].rarity, "uncommon");
  assert.match(by["drowned-lantern"].adjusted, /a rung lower, uncommon/);
  assert.equal(by["skeleton-ring"].rarity, "mundane", "a story thing is off the ladder");
  assert.equal(by["scav-crossbow"].rarity, "mundane");
  assert.equal(counts(by["warden-ring"]), true);
  assert.equal(counts(by["skeleton-ring"]), false);
  // the scope: its place, nothing owed (both protected slots hold a thing)
  const scope = out.ledger.scopes[0];
  assert.equal(scope.placeId, L1.locationId);
  assert.deepEqual(scope.owedSlots, []);
  assert.match(lootSeedUser(request1(out.ledger)), /Party level 3 \(pace generous\)/);
  assert.match(LOOT_SEED_SYSTEM, /a \+1 ring is not a trimming/i);
  assert.match(LOOT_SEED_SYSTEM, /one fits a build not at the table/);

  // a second level at the same progress: the rares are spent and the uncommons thin — the boss's thing still comes, asleep
  const slots2 = levelSlots(L2);
  const things = parseSeedAnswer(JSON.stringify({ things: [{ slot: "boss-stope", key: "stope-crown", name: "Lurker's Crown", rarity: "legendary", category: "armor", line: "A crown of fused teeth.",
    change: { kind: "bonus", text: "+2 to AC", bonus: { to: "AC", value: 2 }, rule: { bonus: 2 } }, fragments: ["Grown, not made.", "It was the lurker's."] }] }), slots2, { partyLevel: 3, source: "seed" }).things;
  const ledger = { ...out.ledger, things: out.ledger.things.map((row) => ({ ...row, status: "found" })) };
  const lean = { ...ledger, things: [...ledger.things, ...["a", "b", "c", "d"].map((k) => ({ ...by["warden-ring"], key: `u-${k}`, name: `Spare ring ${k}`, status: "found" }))] };
  const checked = checkSeed(things, slots2, lean, 3, { share: PLACE_SHARE, source: "seed" });
  assert.equal(checked.refused.length, 0, JSON.stringify(checked.refused));
  const crown = checked.accepted[0];
  assert.match(crown.adjusted, /legendary is not yet in the budget/);
  assert.ok(crown.opens && crown.opens.level >= 4 && crown.opens.level <= 5, `asleep a level or two ahead: ${JSON.stringify(crown.opens)}`);
  assert.equal(crown.change.rule, null, "what it does sleeps");
  assert.deepEqual(crown.opens.rule, { bonus: 2 });
  assert.deepEqual(crown.opens.bonus, { to: "AC", value: 2 });
  // on the spot the same thing is refused above the budget (Part 3 item 6) — unless it fills the boss's slot
  const scene = [{ what: "a jawbone", line: "on the ledge" }, { what: "a lamp", line: "out" }];
  const spot = checkSeed(things.map((row) => ({ ...row, slot: "odd", slotKey: "odd", scene })), slots2, lean, 3, { source: "spot" });
  assert.equal(spot.accepted.length, 0);
  assert.match(spot.refused[0].reason, /not in the budget|spent/);
  const spotBoss = checkSeed(things, slots2, lean, 3, { source: "spot" });
  assert.equal(spotBoss.accepted.length, 1, "the boss's slot beats the budget on the spot too");
});

test("the validator refuses for consistency only, each with its reason", () => {
  const extra = [
    { slot: "foe-scav-1", key: "scav-sword", name: "Notched shortsword", rarity: "mundane", category: "weapon", line: "Notched." },
  ];
  const ok = seed1(emptyLedger(), 3, extra);
  assert.equal(ok.refused.length, 0, "a foe without a named attack may carry a weapon");
  const bad = (row, re, slots = levelSlots(L1), ledger = emptyLedger(), opts = {}) => {
    const things = parseSeedAnswer(JSON.stringify({ things: [row] }), slots, { partyLevel: 3, source: "seed" }).things;
    const out = checkSeed(things, slots, ledger, 3, { source: "seed", ...opts });
    assert.equal(out.accepted.length, 0, `refused: ${row.name}`);
    assert.match(out.refused[0].reason, re);
  };
  bad({ slot: "foe-scav-2", key: "k1", name: "Rusty longsword", rarity: "mundane", category: "weapon", line: "A sword." }, /fights with crossbow/);
  bad({ slot: "foe-lurker", key: "k2", name: "Lurker's fang blade", rarity: "uncommon", category: "weapon", line: "A blade.", change: { kind: "bonus", text: "+1", bonus: { to: "attack", value: 1 } } }, /beast/, levelSlots(L2));
  bad({ slot: "hidden-store", key: "k3", name: "Glowing ring", rarity: "uncommon", category: "ring", line: "It glows.", scene: [{ what: "a", line: "b" }, { what: "c", line: "d" }] }, /changes nothing/);
  bad({ slot: "hidden-store", key: "k4", name: "Iron ring", rarity: "uncommon", category: "ring", line: "Iron.", change: { kind: "bonus", text: "+1 AC", bonus: { to: "AC", value: 1 } } }, /scene of three records/);
  bad({ slot: "trimmings", key: "k5", name: "Ring of Protection", rarity: "uncommon", category: "ring", node: "store", line: "A ring.", change: { kind: "bonus", text: "+1 AC", bonus: { to: "AC", value: 1 } } }, /a \+1 or a new action is a thing/);
  bad({ slot: "boss-gallery", key: "k6", name: "The foreman's diary", rarity: "mundane", category: "misc", line: "A diary.", change: { kind: "secret", text: "the strike" }, fragments: ["a", "b"] }, /moves a number/);
  bad({ slot: "boss-gallery", key: "k7", name: "Mega Sword", rarity: "rare", category: "weapon", line: "Huge.", change: { kind: "bonus", text: "+2", bonus: { to: "attack", value: 2 } } }, /wish line/, levelSlots(L1), emptyLedger(), { playerLine: "I want a mega sword" });
  bad({ slot: "boss-gallery", key: "k8", name: "Cleaver", rarity: "rare", category: "weapon", line: "Big.", change: { kind: "bonus", text: "+5", bonus: { to: "attack", value: 5 } } }, /\+1 … \+3/);
  const seeded = seed1().ledger;
  bad({ slot: "trimmings", key: "k9", name: "Ring of the Powder Warden", rarity: "mundane", category: "misc", node: "drift", line: "Again." }, /no repeats/, levelSlots(L1), seeded);
  const shop = settlementSlots({ settlementId: "town", name: "Greywater", places: [{ id: "smithy", name: "Hob's Smithy", line: "a forge" }] });
  bad({ slot: "shop-smithy", key: "k10", name: "Fine dagger", rarity: "common", category: "weapon", line: "Fine.", change: { kind: "bonus", text: "+1", bonus: { to: "attack", value: 1 } } }, /price/, shop);
  // a +1 called mundane is on the ladder at common
  const plus = parseSeedAnswer(JSON.stringify({ things: [{ slot: "foe-scav-1", key: "k11", name: "Keen knife", rarity: "mundane", category: "weapon", line: "Keen.", change: { kind: "bonus", text: "+1 to attack", bonus: { to: "attack", value: 1 } } }] }), levelSlots(L1), { partyLevel: 3, source: "seed" }).things;
  const checked = checkSeed(plus, levelSlots(L1), emptyLedger(), 3, { source: "seed" });
  assert.equal(checked.accepted[0].rarity, "common");
  assert.equal(mechanical(checked.accepted[0]), true);
  assert.equal(changesSomething({ change: { kind: "secret", text: "x", bonus: null, rule: null }, opens: null, fragments: ["one"] })?.includes("two fragments"), true);
});

test("an empty boss's slot is owed: the DM's on-the-spot seed fills it whatever the budget; places close when the party leaves", () => {
  const request = request1(emptyLedger());
  const parsed = parseSeedAnswer(answer1().replace("boss-gallery", "no-such-slot"), request.slots, { partyLevel: 3, source: "seed", scope: request.scope.key });
  const out = applySeed(emptyLedger(), request, parsed, { at: AT, model: "test", costUsd: 0 });
  assert.deepEqual(out.ledger.scopes[0].owedSlots.map((row) => row.key), ["boss-gallery"]);
  assert.match(out.ledger.scopes[0].flag, /owed on the spot/);
  // open places: here, above, below; a place elsewhere closes
  const open = openPlaces(places, L1.locationId);
  assert.equal(open(L1.locationId), true);
  assert.equal(open(L2.locationId), true, "a deeper level stays open");
  assert.equal(open(MINE_IDS.mouth), true);
  assert.equal(open("elsewhere"), false);
  assert.equal(open("laid-this-turn"), true, "a place the records do not know yet is open");
  const left = closeScopes(out.ledger, openPlaces(places, "elsewhere"), AT);
  assert.ok(left.scopes[0].closed, "the level closes when the party is elsewhere");
  assert.match(left.scopes[0].flag, /owed on the spot/);
  const counted = ledgerCounts(left);
  assert.deepEqual(counted.open, {}, "a closed place's unfound things stop holding the budget");
  // the stored ledger reads back
  assert.deepEqual(parseLedger(JSON.parse(JSON.stringify(left))), left);
});

/** A small shadow for the tool: the hero and a companion in the mine's first level, the store's node. */
function shadowAt(here = L1.locationId, extra = {}) {
  const entities = [{ id: "hero", name: "Ardal", kind: "player", stats: { level: 3, ...extra } }, { id: "corwin", name: "Corwin Hale", kind: "companion", stats: { level: 3 } }];
  return { snapshot: { publicState: { current_location_id: here }, locations: places.map((row) => ({ id: row.id, name: row.id, detail: { parentId: row.parentId } })), entities },
    resolve: (value) => { const row = entities.find((e) => e.id === value || e.name === value); if (!row) throw new Error(`no ${value}`); return { id: row.id }; }, partyIds: () => ["hero", "corwin"] };
}
const doorsLog = () => {
  const calls = [];
  return { calls, doors: { item: (args) => { calls.push(["item", args]); return { ok: true, value: { id: `item-${calls.length}` }, player: `+ ${args.name ?? "changed"}` }; },
    money: (args) => { calls.push(["money", args]); return args.action === "spend" && args.amount > 100 ? { ok: false, reason: "Not enough gp: Ardal has 100, this costs 120." } : { ok: true, value: {}, player: `${args.action} ${args.amount} gp` }; } } };
};
const call = (base, receipts, args, checks = [], extra = {}) => lootTool(shadowAt(), args, { loot: base, receipts, checks, operationId: "op-1", language: "en", ...extra }, doorsLog().doors);
const receipt = (args, value) => ({ call: { name: "loot", arguments: args }, result: { ok: true, value } });

test("the loot tool: a search lays out what is seeded, a hidden thing on a passed check only, a failed check finds trimmings; take, lore, wake", () => {
  const base = { ledger: seed1().ledger, revision: 1 };
  const none = call(base, [], { action: "search", node: "store" });
  assert.deepEqual(none.value.found.map((row) => row.name), ["Strongbox coins"], "no check: the hoard, not the hidden ring");
  assert.match(none.value.said, /end the turn on ask_check/);
  const search = (success) => {
    const check = { id: "check-1", kind: "skill", actorId: "hero", targetId: null, success };
    const roll = { call: { name: "roll", arguments: { skill: "Investigation" } }, result: { ok: true,
      value: { checkId: check.id, search: { actorId: check.actorId, here: L1.locationId, node: "store", foe: null } } } };
    return call(base, [roll], { action: "search", node: "store" }, [check]);
  };
  const failed = search(false);
  assert.deepEqual(failed.value.found.map((row) => row.name), ["Strongbox coins"]);
  assert.match(failed.value.said, /a second try costs something/);
  const passed = search(true);
  assert.deepEqual(passed.value.found.map((row) => row.name).sort(), ["Ring of the Powder Warden", "Strongbox coins"]);
  const ring = passed.value.found.find((row) => row.key === "warden-ring");
  assert.equal(ring.fragment, "The warden wore it the night the kegs went up.", "the first fragment, one piece");
  assert.equal(ring.scene.length, 2);
  const receipts = [receipt({ action: "search", node: "store" }, passed.value)];
  // take: through the item tool's own path (the «gained» card line), into the companion who claims it
  const { calls, doors } = doorsLog();
  const taken = lootTool(shadowAt(), { action: "take", thing: "warden-ring", holderRef: "Corwin Hale" }, { loot: base, receipts, checks: [], operationId: "op-2", language: "en" }, doors);
  assert.equal(calls[0][0], "item");
  assert.equal(calls[0][1].ownerRef, "corwin");
  assert.equal(calls[0][1].rarity, "magic");
  assert.deepEqual(calls[0][1].bonuses, [{ to: "AC", value: 1 }]);
  assert.match(calls[0][1].description, /ram's head\. The warden wore it/);
  assert.equal(taken.player, "+ Ring of the Powder Warden");
  const after = [...receipts, receipt({ action: "take" }, taken.value)];
  assert.throws(() => call(base, after, { action: "take", thing: "warden-ring" }), /held already by Corwin Hale/);
  // lore: the next piece, one at a time; the item's description grows
  const lore = call(base, after, { action: "lore", thing: "warden-ring" });
  assert.equal(lore.value.fragment, "It was cast from the first ore of the drift.");
  assert.equal(lore.value.left, 0);
  const told = [...after, receipt({ action: "lore" }, lore.value)];
  assert.match(call(base, told, { action: "lore", thing: "warden-ring" }).value.said, /All of its story/);
  // coins: one grant from the source
  const { calls: money, doors: moneyDoors } = doorsLog();
  lootTool(shadowAt(), { action: "take", thing: "store-hoard" }, { loot: base, receipts, checks: [], operationId: "op-3", language: "en" }, moneyDoors);
  assert.deepEqual([money[0][1].action, money[0][1].amount, money[0][1].sourceRef], ["grant", 85, "loot:store-hoard"]);
  // a hidden thing is not taken without a passed check this turn
  assert.throws(() => call(base, [], { action: "take", thing: "drowned-lantern" }), /hidden: it is found only on a passed check/);
  // the ledger replays from the receipts
  assert.equal(replayLoot(base, told).things.find((row) => row.key === "warden-ring").told, 2);
});

test("asleep things wake at their level; a shop's thing is bought; the DM's spot seed is refused above budget and fills an owed slot", () => {
  const sleepy = { ...seed1().ledger.things.find((row) => row.key === "gallery-pick") };
  const sleeping = { ...sleepy, key: "sleeping-blade", name: "Sleeping Blade", status: "taken", itemId: "item-9", holderId: "hero",
    change: { ...sleepy.change, rule: null, bonus: null }, opens: { level: 4, attunement: null, text: "+1 to attack and damage", rule: { bonus: 1 }, bonus: { to: "attack", value: 1 } } };
  const base = { ledger: { ...emptyLedger(), things: [sleeping] }, revision: 1 };
  assert.throws(() => call(base, [], { action: "wake", thing: "sleeping-blade" }), /opens at level 4; the party is level 3/);
  const { calls, doors } = doorsLog();
  const woke = lootTool(shadowAt(L1.locationId, { level: 4 }), { action: "wake", thing: "sleeping-blade" }, { loot: base, receipts: [], checks: [], language: "en" }, doors);
  assert.match(woke.value.said, /wakes/);
  assert.deepEqual(calls[0][1].rule, { bonus: 1 });
  assert.deepEqual(calls[0][1].bonuses, [{ to: "attack", value: 1 }]);
  // MERGE_ROUND_3 Part 4: what wakes is owed to the player — the loot's line on the «this turn» card
  assert.match(lootHints({ loot: { ledger: base.ledger, revision: 1 }, snapshot: { ...shadowAt(L1.locationId, { level: 4 }).snapshot, settings: { values: {} } } })[0].line, /^Loot owed — wakes now: \[sleeping-blade\]/);
  // item args of an asleep thing carry no bonus until it wakes
  assert.equal(itemArgs({ ...sleeping, status: "seeded" }, "hero", false).bonuses, undefined);
  assert.match(itemArgs({ ...sleeping, status: "seeded" }, "hero", false).properties, /Sleeps until level 4/);

  // the shop: take is the purchase
  const ware = { ...sleepy, key: "smith-blade", name: "Hob's Good Blade", slot: "shop", value: 120, where: { levelId: null, node: null, foe: null, placeId: L1.locationId, questRef: null, label: "Hob's" } };
  const shop = { ledger: { ...emptyLedger(), things: [ware, { ...ware, key: "smith-knife", name: "Hob's Knife", value: 40 }] }, revision: 1 };
  assert.throws(() => call(shop, [], { action: "take", thing: "smith-blade" }), /Not enough gp/);
  const { calls: buy, doors: buyDoors } = doorsLog();
  const bought = lootTool(shadowAt(), { action: "take", thing: "smith-knife" }, { loot: shop, receipts: [], checks: [], language: "en" }, buyDoors);
  assert.deepEqual(buy.map((row) => [row[0], row[1].action]), [["money", "spend"], ["item", "create"]]);
  assert.match(bought.summary, /bought, 40 gp/);

  // the spot seed: the ledger first, then refused above the owed budget, and an owed boss's slot filled whatever the budget
  const owing = seed1(emptyLedger(), 3).ledger;
  assert.throws(() => call({ ledger: owing, revision: 1 }, [], { action: "seed", node: "store", things: [{ key: "x", slot: "odd", name: "X", rarity: "mundane", category: "misc", line: "x" }] }), /search first/);
  const request = request1(emptyLedger());
  const parsed = parseSeedAnswer(answer1().replace("boss-gallery", "no-such-slot"), request.slots, { partyLevel: 3, source: "seed", scope: request.scope.key });
  const unbossed = applySeed(emptyLedger(), request, parsed, { at: AT, model: null, costUsd: 0 }).ledger;
  const full = { ledger: { ...unbossed, things: unbossed.things.map((row) => ({ ...row, status: "taken" })) }, revision: 1 };
  const big = { key: "big", slot: "odd", name: "Wyrm Crown", rarity: "legendary", category: "armor", line: "A crown.", change: { kind: "bonus", text: "+3 AC", bonus: { to: "AC", value: 3 } },
    scene: [{ what: "a", line: "b" }, { what: "c", line: "d" }] };
  assert.throws(() => call(full, [], { action: "seed", node: "drift", things: [big] }), /not in the budget/);
  const search = call(full, [], { action: "search", node: "gallery" });
  assert.match(search.value.said, /Owed here: the boss slot/);
  const filled = call(full, [], { action: "seed", node: "gallery", things: [{ ...big, slot: "boss" }] });
  assert.equal(filled.value.placed.length, 1);
  assert.match(filled.value.placed[0].adjusted, /not yet in the budget/);
  const ledger = replayLoot(full, [receipt({ action: "seed" }, filled.value)]);
  assert.deepEqual(ledger.scopes.find((row) => row.key.startsWith("level:")).owedSlots, [], "the owed slot is settled");
});

test("the gate under the item tool; a named thing lights as found; the save closes the places the party left", () => {
  const base = { ledger: seed1().ledger, revision: 1 };
  assert.match(lootGate({ action: "create", name: "Sword of Fire", rarity: "magic" }, { loot: base, receipts: [] }, 3), /comes from the loot ledger/);
  assert.equal(lootGate({ action: "create", name: "Rope", rarity: "common" }, { loot: base, receipts: [] }, 3), null, "trimmings pass");
  assert.equal(lootGate({ action: "create", name: "Sword", rarity: "magic" }, { loot: { ledger: emptyLedger(), revision: null }, receipts: [] }, 3), null, "no ledger: no gate");
  assert.equal(lootGate({ action: "create", name: "Sword", rarity: "magic" }, { loot: base, receipts: [], lootCall: true }, 3), null);
  const ops = namedOps(base.ledger, "On the rails sits a skeleton with a Tin Wedding Band on one finger.", L1.locationId, "op");
  assert.deepEqual(ops.map((row) => row.key), ["skeleton-ring"]);
  assert.deepEqual(namedOps(base.ledger, "Behind the kegs, the Ring of the Powder Warden.", L1.locationId, "op"), [], "a hidden thing is found by search, not by a word");
  const snapshot = (here) => ({ publicState: { current_location_id: here }, locations: places.map((row) => ({ id: row.id, detail: { parentId: row.parentId } })) });
  const saved = lootSave(base, [], "A Tin Wedding Band glints.", snapshot(L1.locationId), "op");
  assert.equal(saved.after.things.find((row) => row.key === "skeleton-ring").status, "found");
  assert.equal(saved.after.scopes[0].closed, null);
  const away = lootSave(base, [], "", snapshot("elsewhere"), "op");
  assert.ok(away.after.scopes[0].closed);
  assert.equal(lootSave(base, [], "", snapshot(L1.locationId), "op"), null, "nothing changed: nothing saved");
});

test("the migration: rpg_loot reads, saves once per operation, refuses a stale revision, keeps versions immutable", async () => {
  const c = await loopCampaign();
  try {
    const rpg = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const first = parseLootRead(await rpg("read"));
    assert.equal(first.revision, null);
    assert.equal(first.ledger.pace, "generous");
    const op = randomUUID();
    const after = seed1().ledger;
    const saved = await rpg("save", lootSavePayload(op, first, after));
    assert.equal(saved.revision, 1);
    assert.equal((await rpg("save", lootSavePayload(op, first, after))).replayed, true, "a replayed operation writes nothing");
    const read = parseLootRead(await rpg("read"));
    assert.equal(read.revision, 1);
    assert.equal(read.ledger.things.length, after.things.length);
    await assert.rejects(rpg("save", lootSavePayload(randomUUID(), first, after)), /rpg_conflict/);
    assert.equal((await rpg("save", lootSavePayload(randomUUID(), read, after))).revision, 2);
    await assert.rejects(c.f.db.query("update rpg_private.loot_ledger_versions set ledger = '{}'::jsonb"), /rpg_conflict/);
    await assert.rejects(rpg("save", { operationId: randomUUID(), expectedRevision: 2, ledger: { things: "no" } }), /rpg_validation/);
    await assert.rejects(c.f.one("select public.rpg_loot($1,$2,'read','{}'::jsonb) r", [randomUUID(), c.cid]), /rpg_forbidden|rpg_not_found/);
  } finally { await c.f.db.close(); }
});

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };

test("a scripted turn: the loop reads the ledger after its claim, the loot tool lays out a thing and takes it, the save follows the commit", async () => {
  const c = await loopCampaign();
  try {
    const rpg = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const here = (await c.state()).publicState.current_location_id;
    // a settlement-like seed at the party's place: an odd thing and a hoard (synthetic)
    const slots = [{ key: "odd", slot: "odd", where: { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "here" }, why: "odd", changing: false, scene: true, foe: null },
      { key: "trimmings", slot: "trimmings", where: { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "here" }, why: "hoard", changing: false, scene: false, foe: null }];
    const things = parseSeedAnswer(JSON.stringify({ things: [
      { slot: "odd", key: "bone-flute", name: "Bone Flute", rarity: "uncommon", category: "misc", placeId: here, line: "A flute of a heron's bone.", change: { kind: "ability", text: "once a day, calms a beast that hears it" },
        fragments: ["A shepherd's.", "Played at a drowning."], scene: [{ what: "a drowned hat", line: "on the reeds" }, { what: "a shepherd's crook", line: "snapped" }] },
      { slot: "trimmings", key: "reed-purse", name: "Reed purse", rarity: "mundane", category: "misc", placeId: here, line: "A purse woven of reeds.", coins: { amount: 12, currency: "gp" } },
    ] }), slots, { partyLevel: 1, source: "seed", scope: `settlement:${here}` }).things;
    const ledger = { ...emptyLedger(), things: things.map((row) => ({ ...row, scope: null })) };
    await rpg("save", lootSavePayload(randomUUID(), { ledger: emptyLedger(), revision: null }, ledger));
    const events = [];
    const deps = {
      loot: async () => parseLootRead(await rpg("read")),
      afterCommit: async (event) => { events.push(event); if (event.loot) await rpg("save", lootSavePayload(event.operationId, event.loot.before, event.loot.after)); },
    };
    const one = await c.turn("I search the reeds.", [{ text: "In the reeds lies a Bone Flute.", toolCalls: [
      { name: "loot", arguments: { action: "search" } },
      { name: "loot", arguments: { action: "take", thing: "bone-flute" } },
      finish,
    ] }], { deps });
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(one.input.operationId)).checkpoint.dmLoop.receipts;
    assert.ok(receipts.every((row) => row.result.ok), JSON.stringify(receipts.filter((row) => !row.result.ok).map((row) => [row.call.name, row.result.reason])));
    const take = receipts.find((row) => row.call.arguments.action === "take");
    assert.ok(take.result.player, "the take carries the «gained» card line");
    const stored = parseLootRead(await rpg("read")).ledger;
    assert.equal(stored.things.find((row) => row.key === "bone-flute").status, "taken");
    assert.ok(stored.things.find((row) => row.key === "bone-flute").itemId);
    const items = await c.f.db.query("select name, rarity from public.rpg_items where campaign_id = $1 and name = 'Bone Flute'", [c.cid]);
    assert.equal(items.rows.length, 1, "the thing is an inventory item");
    // a magic thing made with the item tool outside the ledger is refused, the turn goes on
    const two = await c.turn("I carve a magic whistle.", [{ text: "You whittle.", toolCalls: [
      { name: "item", arguments: { action: "create", name: "Whistle of Storms", category: "misc", rarity: "magic", description: "A whistle.", properties: "calls lightning" } },
      finish,
    ] }], { deps });
    assert.equal(two.result.status, "committed");
    const r2 = (await c.row(two.input.operationId)).checkpoint.dmLoop.receipts;
    assert.equal(r2[0].result.ok, false);
    assert.match(r2[0].result.reason, /comes from the loot ledger/);
  } finally { await c.f.db.close(); }
});

test("the foe's gear is laid by rule when the fight is laid; a thing on a node the level lacks is refused", async () => {
  const { foeGear } = await import("../src/lib/loot/foe-gear.ts");
  const seeded = seed1().ledger;
  assert.equal(foeGear(seeded, [L1], 3), null, "the seeding call's own foe slot stands");
  const ledger = { ...seeded, things: seeded.things.filter((row) => row.where.foe !== "scav-2") };
  const geared = foeGear(ledger, [L1], 3);
  const crossbow = geared.things.find((row) => row.where.foe === "scav-2");
  assert.equal(crossbow.name, "Crossbow — a scavenger with a crossbow");
  assert.equal(crossbow.rarity, "mundane");
  assert.equal(geared.things.some((row) => row.where.foe === "scav-1"), false, "a foe whose record names no weapon carries none by rule");
  assert.equal(foeGear(geared, [L1], 3), null, "laid once");
  const named = { ...L1, contents: [...L1.contents, { key: "gash", kind: "foe", name: "Mother Gash", node: "gallery", note: "fights with a cleaver-axe", cell: [1, 1], placed: true }] };
  assert.deepEqual(foeGear(geared, [named], 3).scopes[0].owedSlots.map((row) => row.key), ["foe-gash"], "a named foe's thing is owed to the DM");
  const things = parseSeedAnswer(JSON.stringify({ things: [{ slot: "trimmings", key: "lost-hoard", name: "Lost hoard", rarity: "mundane", category: "misc", node: "nowhere", line: "Coins.", coins: { amount: 5, currency: "gp" } }] }), levelSlots(L1), { partyLevel: 3, source: "seed" }).things;
  assert.match(checkSeed(things, levelSlots(L1), emptyLedger(), 3).refused[0].reason, /name its node: one of adit/);
});

test("the live run's dry pass: a thing is named only by its name in a row; the sheet's level counts; a foe's thing is on the body", async () => {
  const { narrationNamesThing } = await import("../src/lib/loot/tool.ts");
  const { recordLevel, recordProgress } = await import("../src/lib/loot/budget.ts");
  // «The Scavengers' Take» lit as found by «scavengers» and «takes» in a scripted line: the name's words in a row now
  assert.equal(narrationNamesThing("Corwin's first arrow takes the crossbowman; both scavengers lie dead.", "The Scavengers' Take"), false);
  assert.equal(narrationNamesThing("the scavengers take the rope", "The Scavengers' Take"), false, "the name's capitals kept");
  assert.equal(narrationNamesThing("In the tin: the Scavengers' Take, coin and scrip.", "The Scavengers' Take"), true);
  assert.equal(narrationNamesThing("the undertow pulls at your boots", "Undertow"), false);
  assert.equal(narrationNamesThing("Underneath the timbers, a box.", "Undertow"), false, "a word whole, not its stem");
  assert.equal(narrationNamesThing("At your hip hangs Undertow.", "Undertow"), true);
  assert.equal(narrationNamesThing("Crossbow bolts litter the floor.", "Crossbow — a scavenger with a crossbow"), false, "a one-word name at a sentence's start names nothing");
  assert.equal(narrationNamesThing("Под бочками — камнем удачи Тобина кто-то подпер полку.", "Камень удачи Тобина"), true, "a Russian case");
  assert.equal(narrationNamesThing("камень удачи тобина", "Камень удачи Тобина"), false);
  // the level: the bootstrap hero keeps none in its stats; a level up raises the sheet's — the notes read 1 before
  assert.equal(recordLevel({ stats: {}, character_sheet: { level: 3 } }), 3);
  assert.equal(recordLevel({ stats: { level: 2 }, character_sheet: { level: 4 } }), 4);
  assert.equal(recordLevel({ stats: {} }), null);
  assert.equal(recordProgress({ stats: { xp: 1800 }, character_sheet: { level: 3 } }), progressOf(3, 1800));
  const hero = { id: "hero", name: "Ardal", kind: "player", stats: {}, character_sheet: { level: 3 } };
  const notes = lootPart({ loot: { ledger: seed1().ledger, revision: 1 }, snapshot: { publicState: { current_location_id: L1.locationId },
    locations: places.map((row) => ({ id: row.id, name: row.id, detail: { parentId: row.parentId } })), entities: [hero], settings: { values: { language: "en" } } } });
  assert.match(notes.text, /Party level 3/);
  // a foe's thing is on the body: the room's search names the body; the body's own search lays it out
  const base = { ledger: seed1().ledger, revision: 1 };
  const crossbow = base.ledger.things.find((row) => row.where.foe === "scav-2");
  const room = call(base, [], { action: "search", node: crossbow.where.node });
  assert.ok(!room.value.found.some((row) => row.key === crossbow.key), "not laid out by the room's search");
  assert.match(room.value.said, /On the bodies here: .* search each with foe \(scav-2\)/);
  assert.deepEqual(call(base, [], { action: "search", foe: "scav-2" }).value.found.map((row) => row.key), [crossbow.key]);
});

test("the live run's camp search: things laid out and never told refuse finish_turn once; the HELD line points to lore", async () => {
  const { untoldFinds } = await import("../src/lib/loot/told.ts");
  const found = (things) => [{ call: { name: "loot", arguments: { action: "search" } }, result: { ok: true, value: { found: things } } }];
  const blade = { key: "undertow", name: "Undertow", line: "A longsword with a river-blackened blade", change: "+2 Longsword" };
  const coins = { key: "hoard", name: "The Scavengers' Take", line: "A lead-lined powder tin stuffed with mixed coin" };
  assert.deepEqual(untoldFinds(found([blade, coins]), "Corwin keeps his bow in his hand. You start with the camp."), { untold: ["Undertow", "The Scavengers' Take"], refuse: true });
  assert.equal(untoldFinds(found([blade, coins]), "Under the bedroll lies a longsword, its blade river-black.").refuse, false, "the trimmings may go untold when the thing is told");
  assert.equal(untoldFinds(found([coins]), "A powder tin rattles with coin.").refuse, false);
  assert.equal(untoldFinds([], "Nothing.").refuse, false);
  const c = await loopCampaign();
  try {
    const rpg = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const here = (await c.state()).publicState.current_location_id;
    const slots = [{ key: "odd", slot: "odd", where: { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "here" }, why: "odd", changing: false, scene: true, foe: null }];
    const things = parseSeedAnswer(JSON.stringify({ things: [{ slot: "odd", key: "bone-flute", name: "Bone Flute", rarity: "uncommon", category: "misc", placeId: here, line: "A flute of a heron's bone.",
      change: { kind: "ability", text: "once a day, calms a beast that hears it" }, fragments: ["A shepherd's.", "Played at a drowning."], scene: [{ what: "a drowned hat", line: "on the reeds" }, { what: "a crook", line: "snapped" }] }] }),
    slots, { partyLevel: 1, source: "seed", scope: `settlement:${here}` }).things;
    await rpg("save", lootSavePayload(randomUUID(), { ledger: emptyLedger(), revision: null }, { ...emptyLedger(), things: things.map((row) => ({ ...row, scope: null })) }));
    const deps = { loot: async () => parseLootRead(await rpg("read")), afterCommit: async (event) => { if (event.loot) await rpg("save", lootSavePayload(event.operationId, event.loot.before, event.loot.after)); } };
    const one = await c.turn("I search the reeds.", [
      { text: "You wade into the reeds.", toolCalls: [{ name: "loot", arguments: { action: "search" } }, finish] },
      { text: "Among them, a Bone Flute: a heron's bone. A shepherd's.", toolCalls: [finish] },
    ], { deps });
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const receipts = (await c.row(one.input.operationId)).checkpoint.dmLoop.receipts;
    const finishes = receipts.filter((row) => row.call.name === "finish_turn");
    assert.equal(finishes[0].result.ok, false);
    assert.match(finishes[0].result.reason, /not told .* Bone Flute/);
    assert.equal(finishes[1].result.ok, true, "told, the turn closes");
    // the refusal is followed by its own note (run 3: the refusal alone was answered with a bare finish_turn)
    const asked = JSON.stringify(one.model.requests[1].messages);
    assert.match(asked, /The player has not read what was laid out: Bone Flute\. Narrate those things now/);
    // a held thing with story left gets its line (MERGE_ROUND_3 Part 4: on the «this turn» card, not in the ledger's block)
    const held = parseLootRead(await rpg("read")).ledger;
    const ledger = { ...held, things: held.things.map((row) => ({ ...row, status: "taken", told: 1, itemId: "i1", holderId: c.hero })) };
    const away = { loot: { ledger, revision: 1 }, snapshot: { publicState: { current_location_id: "elsewhere" }, locations: [], entities: [], settings: { values: { language: "en" } } } };
    assert.match(lootHints(away).find((row) => row.key === "loot-held:bone-flute").line, /^Held: \[bone-flute\] Bone Flute — 1 more piece\(s\) of its story: loot lore/);
    assert.equal(lootPart(away).text, "", "nothing lies here: no block");
  } finally { await c.f.db.close(); }
});
