// MERGE_ROUND_3 Part 2 seam 5: saves and timelines carry the loot ledger (migration 202612120104), as 202612100401 made
// them carry the dungeon. Seed → take a thing → save → take another → load → the second is back in place (the first
// stays taken). A save from before any loot loads with no ledger; the per-turn autosave carries the turn's own loot
// save (which runs after its commit); the restored ledger's revision lies past its history. Disposable PGlite with the
// loop fixture's campaign and a scripted DM; no model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { emptyLedger } from "../src/lib/loot/ledger.ts";
import { parseSeedAnswer } from "../src/lib/loot/seed.ts";
import { lootSavePayload, parseLootRead } from "../src/lib/loot/records.ts";

const MIGRATION = "202612120104_merge_round_3_loot_saves.sql";
const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };

test("seam 5: seed → take a thing → save → take another → load — the second is back in place; a save before the loot has none; the autosave carries the turn's loot", async () => {
  const c = await loopCampaign();
  try {
    assert.ok(c.f.files.includes(MIGRATION) && c.f.files.indexOf(MIGRATION) > c.f.files.indexOf("202612120102_loot_1_ledger.sql"), "the migration applies after the ledger's");
    const rpg = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const read = async () => parseLootRead(await rpg("read"));
    const status = async () => Object.fromEntries(((await read()).ledger?.things ?? []).map((row) => [row.key, row.status]));
    const save = async (name) => (await c.f.saves(c.cid, "create", await c.f.command(c.cid, { kind: "manual", name }))).saveId;
    const load = async (saveId, label) => c.f.saves(c.cid, "load", await c.f.command(c.cid, { saveId, label, recovery: false }));
    const items = async () => (await c.f.query("select name from public.rpg_items where campaign_id=$1 and name in ('Bone Flute', 'Copper lamp') order by name", [c.cid])).map((row) => row.name);
    const deps = {
      loot: async () => parseLootRead(await rpg("read")),
      afterCommit: async (event) => { if (event.loot) await rpg("save", lootSavePayload(event.operationId, event.loot.before, event.loot.after)); },
    };

    const beforeLoot = await save("Before the loot");
    const here = (await c.state()).publicState.current_location_id;
    const where = { levelId: null, node: null, foe: null, placeId: here, questRef: null, label: "here" };
    const slots = [{ key: "odd", slot: "odd", where, why: "odd", changing: false, scene: true, foe: null },
      { key: "trimmings", slot: "trimmings", where, why: "hoard", changing: false, scene: false, foe: null }];
    const things = parseSeedAnswer(JSON.stringify({ things: [
      { slot: "odd", key: "bone-flute", name: "Bone Flute", rarity: "uncommon", category: "misc", placeId: here, line: "A flute of a heron's bone.", change: { kind: "ability", text: "once a day, calms a beast that hears it" },
        fragments: ["A shepherd's.", "Played at a drowning."], scene: [{ what: "a drowned hat", line: "on the reeds" }, { what: "a shepherd's crook", line: "snapped" }] },
      { slot: "trimmings", key: "copper-lamp", name: "Copper lamp", rarity: "mundane", category: "misc", placeId: here, line: "A dented copper lamp." },
    ] }), slots, { partyLevel: 1, source: "seed", scope: `settlement:${here}` }).things;
    await rpg("save", lootSavePayload("loot-seed:test", { ledger: emptyLedger(), revision: null }, { ...emptyLedger(), things: things.map((row) => ({ ...row, scope: null })) }));
    assert.deepEqual(await status(), { "bone-flute": "seeded", "copper-lamp": "seeded" }, "seeded");

    const one = await c.turn("I search the reeds.", [{ text: "In the reeds lies a Bone Flute.", toolCalls: [
      { name: "loot", arguments: { action: "search" } }, { name: "loot", arguments: { action: "take", thing: "bone-flute" } }, finish] }], { deps });
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    assert.deepEqual(await status(), { "bone-flute": "taken", "copper-lamp": "found" }, "the first taken (the search laid the lamp out)");
    const afterFlute = await save("After the flute");
    const atSave = (await read()).ledger;

    const two = await c.turn("I take the lamp too.", [{ text: "You lift the copper lamp.", toolCalls: [
      { name: "loot", arguments: { action: "take", thing: "copper-lamp" } }, finish] }], { deps });
    assert.equal(two.result.status, "committed", JSON.stringify(c.errors));
    assert.deepEqual(await status(), { "bone-flute": "taken", "copper-lamp": "taken" }, "the second taken");
    assert.deepEqual(await items(), ["Bone Flute", "Copper lamp"]);
    // the turn's rewind point (taken inside the commit) was completed by its loot save, which ran after it
    const point = async (op) => c.f.one(`select m.operation_id, v.ledger from rpg_private.save_points sp
      join rpg_private.loot_manifest_ledgers m on m.campaign_id = sp.campaign_id and m.manifest_id = sp.manifest_id
      join rpg_private.loot_ledger_versions v on v.id = m.ledger_version_id
      where sp.campaign_id = $1 and sp.trigger_key = $2`, [c.cid, `rewind:${op}`]);
    const carried = await point(two.input.operationId);
    assert.equal(carried?.operation_id, two.input.operationId, "the rewind point carries the turn's loot save");
    assert.equal(carried.ledger.things.find((row) => row.key === "copper-lamp").status, "taken");

    // the take-back of the lamp's turn: the ledger as the turn before left it (not one turn stale)
    const saves = await c.f.saves(c.cid, "read");
    await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
      timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId: two.input.operationId, label: "Taken back", note: "the copper lamp" })]);
    assert.deepEqual(await status(), { "bone-flute": "taken", "copper-lamp": "found" }, "the take-back puts the lamp back");
    assert.deepEqual(await items(), ["Bone Flute"]);
    const retake = await c.turn("I take the lamp after all.", [{ text: "You lift the copper lamp.", toolCalls: [
      { name: "loot", arguments: { action: "take", thing: "copper-lamp" } }, finish] }], { deps });
    assert.equal(retake.result.status, "committed", JSON.stringify(c.errors));
    assert.deepEqual(await status(), { "bone-flute": "taken", "copper-lamp": "taken" }, "the second taken again");
    const history = (await c.f.query("select revision, operation_id from rpg_private.loot_ledger_versions where campaign_id=$1 order by id", [c.cid]));

    // the load: the lamp lies where it lay; the flute stays taken; the inventory as at the save
    await load(afterFlute, "Back after the flute");
    const restored = await read();
    assert.deepEqual(restored.ledger, atSave, "the ledger as at the save");
    assert.deepEqual(await status(), { "bone-flute": "taken", "copper-lamp": "found" }, "the second is back in place");
    assert.deepEqual(await items(), ["Bone Flute"]);
    const after = (await c.f.query("select revision, operation_id from rpg_private.loot_ledger_versions where campaign_id=$1 order by id", [c.cid]));
    assert.deepEqual(after.slice(0, history.length), history, "history only grows");
    assert.equal(after.length, history.length + 1);
    assert.match(after.at(-1).operation_id, /^restore:/);
    assert.ok(restored.revision > Math.max(...history.map((row) => row.revision)), "the restored revision lies past its history");

    // play on from the load: the lamp can be taken again on this line
    const again = await c.turn("I take the lamp.", [{ text: "The lamp is yours.", toolCalls: [
      { name: "loot", arguments: { action: "take", thing: "copper-lamp" } }, finish] }], { deps });
    assert.equal(again.result.status, "committed", JSON.stringify(c.errors));
    assert.ok((await c.row(again.input.operationId)).checkpoint.dmLoop.receipts[0].result.ok);
    assert.deepEqual(await status(), { "bone-flute": "taken", "copper-lamp": "taken" });

    // a save from before the loot: no ledger; a seed after it writes anew past the history
    await load(beforeLoot, "Back before the loot");
    assert.equal((await rpg("read")).ledger, null, "no ledger");
    const seededAgain = await rpg("save", lootSavePayload(`loot-seed:${randomUUID()}`, { ledger: emptyLedger(), revision: null }, { ...emptyLedger(), things: [] }));
    assert.equal(seededAgain.replayed, false);
    assert.ok(seededAgain.revision > after.at(-1).revision);

    // private: only the definer functions reach the new table
    const reach = await c.f.query(`select r.role, has_table_privilege(r.role, 'rpg_private.loot_manifest_ledgers', 'select') can from (values ('anon'), ('authenticated')) r(role)`);
    assert.deepEqual(reach.filter((row) => row.can), []);
  } finally { await c.f.db.close(); }
});

test("the take-back in the mine: the rewind point carries its turn's dungeon save, so the fog comes back as the turn before left it (not one turn stale)", async () => {
  const { LEVEL1_PLAN, LEVEL1_ADIT, walkToward } = await import("../src/lib/live2d/dungeon/mine-fixture.ts");
  const { parseDungeonRecords, baseOf, savePayload } = await import("../src/lib/live2d/dungeon/records.ts");
  const c = await loopCampaign();
  try {
    const rpg = (action, payload = {}) => c.f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const read = async () => parseDungeonRecords(await rpg("read"));
    const docs = (r) => ({ levels: r.levels.map((row) => row.level), explorations: r.explorations.map((row) => row.exploration) });
    const deps = { dungeon: async () => baseOf(await read()),
      afterCommit: async (event) => { if (event.dungeon) await rpg("turn.save", savePayload(event.operationId, event.dungeon.before, event.dungeon.after)); } };
    const surface = (await c.state()).publicState.current_location_id;
    const plan = { ...LEVEL1_PLAN, levelRef: "mine1", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "mine2" }] };
    const one = await c.turn("We climb down the adit.", [{ text: "The adit swallows the daylight.", toolCalls: [
      { name: "upsert_place", arguments: { localKey: "mine1", name: "The Upper Drift", description: "The mine's first level.", status: "visited", parentRef: surface } },
      { name: "upsert_place", arguments: { localKey: "mine2", name: "The Lower Workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
      { name: "dungeon", arguments: plan }, { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "mine1" } },
      { name: "move_party", arguments: { placeRef: "mine1", minutes: 10 } }, { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } }, finish] }], { deps });
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const afterOne = await read();
    const two = await c.turn("We follow the drift east.", [{ text: "Rails run east.", toolCalls: [
      { name: "dungeon", arguments: { action: "walk", cell: walkToward(afterOne.levels[0].level, afterOne.explorations[0].exploration, [21, 14]).exploration.party[0].cell } }, finish] }], { deps });
    assert.equal(two.result.status, "committed", JSON.stringify(c.errors));
    assert.notDeepEqual(docs(await read()), docs(afterOne), "the walk lifted more fog");
    const saves = await c.f.saves(c.cid, "read");
    await c.f.one("select public.rpg_rewind($1,$2,$3::jsonb) result", [c.owner, c.cid, JSON.stringify({ requestId: randomUUID(), campaignId: c.cid,
      timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, operationId: two.input.operationId, label: "Taken back", note: "the walk east" })]);
    assert.deepEqual(docs(await read()), docs(afterOne), "the level and its fog as the first turn left them");
  } finally { await c.f.db.close(); }
});
