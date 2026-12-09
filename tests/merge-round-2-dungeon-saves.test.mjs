// MERGE_ROUND_2 decision 13: saves and timelines carry the dungeon state (migration 202612100401). A save made on
// level 1, then more exploration and the way down to level 2, then the load: the levels, the fog and the party's level
// are as at the save. A save from before the dungeon loads with no level. Each timeline reads its own line's dungeon.
// The per-turn autosave (taken inside the commit) carries the turn's own dungeon save (which runs after it). A replayed
// turn save is a no-op. Disposable PGlite with the synthetic three-level mine; no model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fixture, world } from "./phase35-storage-fixture.mjs";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { MINE_IDS, LEVEL1_PLAN, LEVEL1_ADIT, walkToward } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { MINE_WALK, mineWalkState } from "../src/lib/live2d/dungeon/mine-walk.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../src/lib/live2d/dungeon/records.ts";
import { fogOf, fogCounts } from "../src/lib/live2d/dungeon/explore.ts";
import { dungeonLevelsView } from "../src/lib/live2d/dungeon/view.ts";

const MIGRATION = "202612100401_merge_round_2_dungeon_saves.sql";
const rpgDungeon = (f, owner, cid, action, payload = {}) =>
  f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [owner, cid, action, JSON.stringify(payload)]).then((row) => row.result);
const records = async (f, owner, cid) => parseDungeonRecords(await rpgDungeon(f, owner, cid, "read"));
/** The documents only (row revisions differ after a load by design): by place. */
const docs = (r) => ({
  levels: Object.fromEntries(r.levels.map((row) => [row.locationId, row.level])),
  explorations: Object.fromEntries(r.explorations.map((row) => [row.locationId, row.exploration])),
});
const known = (r, locationId) => {
  const level = r.levels.find((row) => row.locationId === locationId)?.level;
  const exploration = r.explorations.find((row) => row.locationId === locationId)?.exploration;
  return level && exploration ? fogCounts(fogOf(level, exploration)).known : 0;
};
const here = async (f, cid) => (await f.one("select current_location_id from public.rpg_public_state where campaign_id=$1", [cid])).current_location_id;
const versions = async (f, cid) => ({
  levels: (await f.query("select id, location_id, revision, operation_id from rpg_private.dungeon_level_versions where campaign_id=$1 order by id", [cid])),
  explorations: (await f.query("select id, location_id, revision, operation_id from rpg_private.dungeon_exploration_versions where campaign_id=$1 order by id", [cid])),
});

test("decision 13: a save on level 1, more exploration and level 2, then the load — fog and level as at the save; a save before the mine has no level; each timeline reads its own line", async () => {
  const f = await fixture();
  try {
    // PLAY_4_LANDING_1: later migrations (the world sheet, the Library's formats, the 2D saves) sort after it;
    // CHECK_TURN_1's (202612110101, the public turn's projection) too.
    assert.ok(f.files.includes(MIGRATION) && f.files.indexOf(MIGRATION) > f.files.indexOf("202612090231_dungeon_1_levels.sql"), "the migration applies after the levels'");
    const w = await world(f);
    const dungeon = (action, payload = {}) => rpgDungeon(f, f.owner, w.cid, action, payload);
    const read = () => records(f, f.owner, w.cid);
    const place = async (name) => (await f.mutation("location.save", w.cid, { name, description: "Synthetic mine level", status: "visited" })).id;
    const L1 = await place("Mine level 1"), L2 = await place("Mine level 2"), L3 = await place("Mine level 3");
    const ids = { [MINE_IDS.mouth]: w.location, [MINE_IDS.level1]: L1, [MINE_IDS.level2]: L2, [MINE_IDS.level3]: L3 };
    /** The synthetic walk's documents after `turns` turns, moved onto this campaign's places. */
    const walked = (turns) => {
      const state = mineWalkState(MINE_WALK.slice(0, turns));
      const text = Object.entries(ids).reduce((acc, [from, to]) => acc.split(from).join(to),
        JSON.stringify({ levels: Object.values(state.levels), explorations: Object.values(state.explorations) }));
      return JSON.parse(text);
    };
    /** One turn's dungeon save, naming the revisions it read (what the app's afterCommit does). */
    const store = async (turns, op = randomUUID()) => ({ op, result: await dungeon("turn.save", savePayload(op, baseOf(await read()), walked(turns))) });
    const moveTo = async (locationId) => {
      const s = await f.one("select revision, summary, current_session_id, current_scene_id from public.rpg_public_state where campaign_id=$1", [w.cid]);
      await f.mutation("state.save", w.cid, { summary: s.summary, current_session_id: s.current_session_id, current_scene_id: s.current_scene_id, current_location_id: locationId }, s.revision);
    };
    const save = async (name) => (await f.saves(w.cid, "create", await f.command(w.cid, { kind: "manual", name }))).saveId;
    const load = async (saveId, label) => f.saves(w.cid, "load", await f.command(w.cid, { saveId, label, recovery: false }));
    const activeTimeline = async () => (await f.saves(w.cid, "read")).timelines.find((row) => row.active).id;

    // Before the mine: the places exist, no level is laid yet.
    const beforeMine = await save("Before the mine");
    const mainLine = await activeTimeline();

    // Level 1: the adit (turn 1), the store (turn 4), back on the drift (turn 6) — three saves, three revisions.
    await store(1); await moveTo(L1); await store(4); await store(6);
    const atSave = await read();
    assert.deepEqual(atSave.levels.map((row) => row.locationId), [L1], "only level 1 is laid");
    const fogAtSave = dungeonLevelsView(baseOf(atSave), L1, "en");
    assert.ok(fogAtSave.here, "the party stands on level 1");
    const onLevel1 = await save("On level 1");

    // More: round the bend and the fight (7–10), down the winze (11), along the low passage (12).
    await store(8); await store(10); await store(11); await moveTo(L2); await store(12);
    const deeper = await read();
    assert.deepEqual(deeper.levels.map((row) => row.locationId).sort(), [L1, L2].sort());
    assert.ok(known(deeper, L1) > known(atSave, L1), `level 1 was explored further (${known(atSave, L1)} → ${known(deeper, L1)})`);
    assert.ok(known(deeper, L2) > 0);
    const historyBefore = await versions(f, w.cid);

    // The load: the fog and the level as at the save; level 2 is not laid on this line.
    const first = await load(onLevel1, "Back on level 1");
    const restored = await read();
    assert.deepEqual(docs(restored), docs(atSave), "the level and the exploration documents as at the save");
    assert.equal(await here(f, w.cid), L1, "the party's level as at the save");
    assert.deepEqual(dungeonLevelsView(baseOf(restored), L1, "en"), fogAtSave, "the fog the player sees, cell for cell");
    assert.equal(known(restored, L1), known(atSave, L1));
    // History only grows: every earlier version is still there; the restore is one new version per document.
    const historyAfter = await versions(f, w.cid);
    assert.deepEqual(historyAfter.levels.slice(0, historyBefore.levels.length), historyBefore.levels);
    assert.deepEqual(historyAfter.explorations.slice(0, historyBefore.explorations.length), historyBefore.explorations);
    assert.deepEqual(historyAfter.levels.slice(historyBefore.levels.length).map((row) => [row.location_id, row.operation_id.slice(0, 8)]), [[L1, "restore:"]]);
    assert.deepEqual(historyAfter.explorations.slice(historyBefore.explorations.length).map((row) => [row.location_id, row.operation_id.slice(0, 8)]), [[L1, "restore:"]]);
    assert.ok(restored.levels[0].revision > Math.max(...historyBefore.levels.filter((row) => row.location_id === L1).map((row) => row.revision)),
      "the restored row's revision lies past its history: a turn that read the old rows conflicts");

    // Play on from the loaded save: the walk again, and level 2 laid anew on its place (its old revisions stay history).
    const resumed = await store(11);
    assert.equal(resumed.result.replayed, false);
    const replayedTwice = await dungeon("turn.save", savePayload(resumed.op, null, walked(11)));
    assert.equal(replayedTwice.replayed, true, "the same operation again is a no-op");
    await moveTo(L2);
    const branchB = await read();
    assert.deepEqual(branchB.levels.map((row) => row.locationId).sort(), [L1, L2].sort());

    // A save from before the mine: no level, the party at the surface; the DM may lay level 1 again.
    const second = await load(beforeMine, "Back before the mine");
    assert.deepEqual(await read(), { levels: [], explorations: [] }, "no dungeon state");
    assert.equal(await here(f, w.cid), w.location);
    await store(1);
    assert.deepEqual((await read()).levels.map((row) => row.locationId), [L1], "a level laid anew on a place a load emptied");

    // Timelines: the main line (left at the first load) and the first branch each read their own dungeon.
    await f.saves(w.cid, "switch", await f.command(w.cid, { timelineId: mainLine, recovery: false }));
    const main = await read();
    assert.deepEqual(docs(main), docs(deeper), "the main line: level 2 and level 1 as explored further");
    assert.equal(await here(f, w.cid), L2);
    await f.saves(w.cid, "switch", await f.command(w.cid, { timelineId: first.timelineId, recovery: false }));
    assert.deepEqual(docs(await read()), docs(branchB), "the first branch: its own walk");
    assert.equal(await here(f, w.cid), L2);
    await f.saves(w.cid, "switch", await f.command(w.cid, { timelineId: second.timelineId, recovery: false }));
    assert.deepEqual((await read()).levels.map((row) => row.locationId), [L1]);
    assert.equal(await here(f, w.cid), w.location);

    // The dungeon's new records are private: only the definer functions reach them.
    const reach = await f.query(`select r.role, t.name, has_table_privilege(r.role, 'rpg_private.' || t.name, 'select') can
      from (values ('anon'), ('authenticated')) r(role), (values ('dungeon_exploration_versions'), ('dungeon_manifest_levels')) t(name)`);
    assert.deepEqual(reach.filter((row) => row.can), []);
    await assert.rejects(f.query("update rpg_private.dungeon_exploration_versions set exploration='{}'::jsonb"), /rpg_conflict/);
  } finally {
    await f.db.close();
  }
});

test("decision 13: where a level existed before this migration, the load works again; a save from before it carries no dungeon, and undoing the load brings the level back", async () => {
  // Every migration but this one: DUNGEON_1's level on a place, then a save (its manifest has no dungeon rows).
  const all = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter((name) => name.endsWith(".sql")).sort();
  // PLAY_4_LANDING_1: migrations now sort after this one (the world sheet, the Library's formats, the 2D saves);
  // the fixture stops just before it, and the later ones apply after it, so the load runs the whole chain.
  const at = all.indexOf(MIGRATION);
  assert.ok(at > 0);
  const f = await fixture(at);
  try {
    const w = await world(f);
    const state = mineWalkState(MINE_WALK.slice(0, 1));
    const text = JSON.stringify({ levels: Object.values(state.levels), explorations: Object.values(state.explorations) })
      .split(MINE_IDS.level1).join(w.location).split(MINE_IDS.mouth).join(randomUUID());
    await rpgDungeon(f, f.owner, w.cid, "turn.save", savePayload(randomUUID(), null, JSON.parse(text)));
    const saveId = (await f.saves(w.cid, "create", await f.command(w.cid, { kind: "manual", name: "Old save" }))).saveId;
    const loadOld = async () => f.saves(w.cid, "load", await f.command(w.cid, { saveId, label: "Old", recovery: false }));
    await assert.rejects(loadOld(), /dungeon_levels/, "before the migration a level blocks every load");
    await f.db.exec(await readFile(new URL(MIGRATION, f.folder), "utf8"));
    // and the migrations after it (the world sheet, the Library's formats, the 2D saves, CHECK_TURN_1's), in order
    for (const later of all.slice(at + 1)) await f.db.exec(await readFile(new URL(later, f.folder), "utf8"));
    assert.equal((await f.one("select count(*)::int n from rpg_private.dungeon_exploration_versions where campaign_id=$1", [w.cid])).n, 1,
      "the stored exploration is backfilled into its history");
    await loadOld();
    assert.deepEqual(await records(f, f.owner, w.cid), { levels: [], explorations: [] }, "a save from before the migration carries no dungeon");
    // The «Before load» safety save, taken with the migration in place, holds the level: loading it brings it back.
    const safety = (await f.query("select id from rpg_private.save_points where campaign_id=$1 and kind='safety' order by created_at desc, id", [w.cid]))[0].id;
    await f.saves(w.cid, "load", await f.command(w.cid, { saveId: safety, label: "Undo", recovery: false }));
    const back = await records(f, f.owner, w.cid);
    assert.equal(back.levels.length, 1, "undoing the load restores the level");
    assert.deepEqual(back.explorations[0].exploration, JSON.parse(text).explorations[0], "and its fog");
  } finally {
    await f.db.close();
  }
});

test("decision 13: a save taken mid-turn — the turn resumed on the loaded line saves its dungeon there; a committed turn's save stays a replay", async () => {
  const f = await fixture();
  try {
    const w = await world(f);
    const state = mineWalkState(MINE_WALK.slice(0, 1));
    const docsOn = () => JSON.parse(JSON.stringify({ levels: Object.values(state.levels), explorations: Object.values(state.explorations) })
      .split(MINE_IDS.level1).join(w.location).split(MINE_IDS.mouth).join(randomUUID()));
    const input = { operationId: randomUUID(), campaignId: w.cid, expectedRevision: (await f.runtime(w.cid, "play")).revision,
      mode: "game", input: "We climb down.", companionId: null, listenerIds: [], mechanic: null };
    await f.runtime(w.cid, "begin", input);
    const midTurn = (await f.saves(w.cid, "create", await f.command(w.cid, { kind: "manual", name: "Mid-turn" }))).saveId;
    const claim = await f.runtime(w.cid, "claim", { operationId: input.operationId });
    const committed = await f.runtime(w.cid, "commit", { ...claim.lease, packet: { narration: "Down the adit.", visualDescription: "",
      resolution: { changes: [], worldMinutes: claim.source.runtime.worldMinutes, configuration: claim.source.runtime.configuration, outcomes: [] },
      privatePatches: [], checks: [], guidanceProposal: null } });
    assert.equal(committed.status, "committed");
    const turnSave = () => rpgDungeon(f, f.owner, w.cid, "turn.save", savePayload(input.operationId, null, docsOn()));
    assert.equal((await turnSave()).replayed, false);
    const afterTurn = (await f.saves(w.cid, "create", await f.command(w.cid, { kind: "manual", name: "After the turn" }))).saveId;
    // Back to the mid-turn save: the turn is pending again on this line, the level is gone; its save lands once more.
    await f.saves(w.cid, "load", await f.command(w.cid, { saveId: midTurn, label: "Mid-turn", recovery: false }));
    assert.equal((await f.one("select status from rpg_private.turns where id=$1", [input.operationId])).status, "pending");
    assert.deepEqual(await records(f, f.owner, w.cid), { levels: [], explorations: [] });
    assert.equal((await turnSave()).replayed, false, "the resumed turn's dungeon save is not taken for a replay");
    assert.equal((await records(f, f.owner, w.cid)).levels.length, 1);
    // To the save after the commit: the turn is committed on that line, so its save stays a replay.
    await f.saves(w.cid, "load", await f.command(w.cid, { saveId: afterTurn, label: "After", recovery: false }));
    assert.equal((await turnSave()).replayed, true);
  } finally {
    await f.db.close();
  }
});

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };

test("decision 13 in the DM loop: the per-turn autosave carries the turn's own dungeon save; loading it restores that turn's fog; a replayed save adds nothing", async () => {
  const c = await loopCampaign();
  try {
    const { f } = c;
    const rpg = (action, payload = {}) => rpgDungeon(f, c.owner, c.cid, action, payload);
    const read = () => records(f, c.owner, c.cid);
    const saved = [];
    const deps = {
      dungeon: async () => baseOf(parseDungeonRecords(await rpg("read"))),
      // As the app does (gameplay-service): the dungeon save first, after the commit.
      afterCommit: async (event) => { if (event.dungeon) { const payload = savePayload(event.operationId, event.dungeon.before, event.dungeon.after); saved.push(payload); await rpg("turn.save", payload); } },
    };
    await f.saves(c.cid, "policy", await f.command(c.cid, { policy: { autosave: "turn", retention: 15, loadMode: "unrestricted" } }));
    const surface = (await c.state()).publicState.current_location_id;

    // Turn 1: the graph, the adit, the party onto its floor.
    const plan = { ...LEVEL1_PLAN, levelRef: "mine1", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "mine2" }] };
    const one = await c.turn("We climb down the adit.", [{ text: "The adit swallows the daylight.", toolCalls: [
      { name: "upsert_place", arguments: { localKey: "mine1", name: "The Upper Drift", description: "The mine's first level.", status: "visited", parentRef: surface } },
      { name: "upsert_place", arguments: { localKey: "mine2", name: "The Lower Workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
      { name: "dungeon", arguments: plan },
      { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "mine1" } },
      { name: "move_party", arguments: { placeRef: "mine1", minutes: 10 } },
      { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } },
      finish,
    ] }], { deps });
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const afterOne = await read();
    const level1 = afterOne.levels[0].locationId;
    assert.equal((await c.state()).publicState.current_location_id, level1);
    const autosave = async (op) => f.one("select id, manifest_id from rpg_private.save_points where campaign_id=$1 and trigger_key=$2", [c.cid, `turn:${op}`]);
    const auto1 = await autosave(one.input.operationId);
    assert.ok(auto1, "the per-turn autosave exists");
    const carried = await f.query("select location_id, operation_id from rpg_private.dungeon_manifest_levels where manifest_id=$1", [auto1.manifest_id]);
    assert.deepEqual(carried.map((row) => [row.location_id, row.operation_id]), [[level1, one.input.operationId]],
      "the autosave, taken inside the commit, carries the level its turn saved after the commit");

    // Turn 2: east along the drift — more fog lifted.
    const toBend = walkToward(afterOne.levels[0].level, afterOne.explorations[0].exploration, [21, 14]).exploration.party[0].cell;
    const two = await c.turn("We follow the drift east.", [{ text: "Rails run east under the rubble.", toolCalls: [
      { name: "dungeon", arguments: { action: "walk", cell: toBend } }, finish] }], { deps });
    assert.equal(two.result.status, "committed", JSON.stringify(c.errors));
    const afterTwo = await read();
    assert.ok(known(afterTwo, level1) > known(afterOne, level1));

    // A replayed turn save (a resumed afterCommit) adds nothing: no version, no change to the autosave.
    const before = await versions(f, c.cid);
    assert.equal((await rpg("turn.save", saved.at(-1))).replayed, true);
    assert.deepEqual(await versions(f, c.cid), before);

    // Load turn 1's autosave: the fog of turn 1, the party on level 1.
    await f.saves(c.cid, "load", await f.command(c.cid, { saveId: auto1.id, label: "After turn 1", recovery: false }));
    const restored = await read();
    assert.deepEqual(docs(restored), docs(afterOne), "turn 1's level and fog");
    assert.equal((await c.state()).publicState.current_location_id, level1);
    assert.deepEqual(dungeonLevelsView(baseOf(restored), level1, "en"), dungeonLevelsView(baseOf(afterOne), level1, "en"));

    // Play goes on from there: the next turn reads the restored rows and its save lands.
    const three = await c.turn("East again, slowly.", [{ text: "The drift again.", toolCalls: [
      { name: "dungeon", arguments: { action: "walk", cell: toBend } }, finish] }], { deps });
    assert.equal(three.result.status, "committed", JSON.stringify(c.errors));
    assert.equal((await rpg("turn.save", saved.at(-1))).replayed, true, "the third turn's save landed (its replay is a no-op)");
    assert.deepEqual(docs(await read()).explorations[level1].known, afterTwo.explorations[0].exploration.known, "the same walk lifts the same fog");
  } finally {
    await c.f.db.close();
  }
});
