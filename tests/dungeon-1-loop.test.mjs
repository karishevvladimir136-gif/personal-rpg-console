// DUNGEON_1 Part 2 end to end, on disposable PGlite with a scripted DM: the DM lays the level's graph whole at the
// first step and a room's contents in the turn the party reaches it, through the one dungeon tool; the turn reads the
// records after its claim and saves after its commit; the encounter starts on the level's grid. No model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { LEVEL1_PLAN, LEVEL1_ADIT, LEVEL1_GALLERY, walkToward } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../src/lib/live2d/dungeon/records.ts";
import { fogOf, foesInSight } from "../src/lib/live2d/dungeon/explore.ts";
import { dungeonView } from "../src/lib/live2d/dungeon/view.ts";
import { parseField } from "../src/lib/live2d/battle/contracts.ts";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };

test("Part 2: scripted turns lay the mine through the dungeon tool, save it after the commit, and start the fight on the same grid", async () => {
  const c = await loopCampaign();
  try {
    const rpg = (action, payload = {}) => c.f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    const events = [];
    const deps = {
      dungeon: async () => baseOf(parseDungeonRecords(await rpg("read"))),
      afterCommit: async (event) => { events.push(event); if (event.dungeon) await rpg("turn.save", savePayload(event.operationId, event.dungeon.before, event.dungeon.after)); },
    };
    const records = async () => parseDungeonRecords(await rpg("read"));
    const surface = (await c.state()).publicState.current_location_id;
    assert.ok(surface, "the opening put the party somewhere");

    // Turn 1: the first step down — the places, the graph whole, the room they stand in, the party onto its floor.
    const plan = { ...LEVEL1_PLAN, levelRef: "mine1", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: surface }, { ...LEVEL1_PLAN.exits[1], toRef: "mine2" }] };
    const one = await c.turn("We climb down the adit.", [{ text: "The adit swallows the daylight; the torch hisses.", toolCalls: [
      { name: "upsert_place", arguments: { localKey: "mine1", name: "The Upper Drift", description: "The mine's first level.", status: "visited", parentRef: surface } },
      { name: "upsert_place", arguments: { localKey: "mine2", name: "The Lower Workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
      { name: "dungeon", arguments: plan },
      { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "mine1" } },
      { name: "move_party", arguments: { placeRef: "mine1", minutes: 10 } },
      { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } },
      finish,
    ] }], { deps });
    assert.equal(one.result.status, "committed", JSON.stringify(c.errors));
    const r1 = (await c.row(one.input.operationId)).checkpoint.dmLoop.receipts;
    assert.ok(r1.every((row) => row.result.ok), JSON.stringify(r1.filter((row) => !row.result.ok).map((row) => [row.call.name, row.result.reason])));
    const entered = r1.find((row) => row.call.name === "dungeon" && row.call.arguments.action === "enter").result.value;
    assert.match(entered.theySee, /drift|rope|winch/i, "the receipt tells the DM what the torch shows");
    let saved = await records();
    assert.equal(saved.levels.length, 1, "the level is a record after the commit");
    const level1 = saved.levels[0].level;
    assert.equal(level1.nodes.length, 6, "the graph whole at the first step");
    assert.ok(!level1.areas.some((row) => row.key === "gallery"), "the gallery is not laid before the party reaches it");
    assert.equal(level1.parentLocationId, surface, "level 1 is a child of the place above");
    assert.equal(saved.explorations[0].exploration.party.length >= 1, true);
    assert.ok(events.at(-1).dungeon, "afterCommit carries the dungeon save");

    // Turn 2: walk along the drift to the bend; the DM lays the bend and the gallery in the turn the party reaches it.
    let ex = saved.explorations[0].exploration;
    const toBend = walkToward(level1, ex, [21, 14]).exploration.party[0].cell;
    const two = await c.turn("We follow the drift east.", [{ text: "Rails run east under the rubble.", toolCalls: [
      { name: "dungeon", arguments: { action: "walk", cell: toBend } },
      { name: "dungeon", arguments: { ...LEVEL1_GALLERY } },
      finish,
    ] }], { deps });
    assert.equal(two.result.status, "committed", JSON.stringify(c.errors));
    const r2 = (await c.row(two.input.operationId)).checkpoint.dmLoop.receipts;
    // The fixture's gallery call names the fixture's level id: refused (one call, not the turn) — the DM fixes it.
    assert.equal(r2[1].result.ok, false, "an unknown levelRef is refused alone");
    assert.equal(two.result.status, "committed");
    const three = await c.turn("Round the bend, carefully.", [{ text: "The drift turns north.", toolCalls: [
      { name: "dungeon", arguments: { ...LEVEL1_GALLERY, levelRef: undefined } },
      finish,
    ] }], { deps });
    const r3 = (await c.row(three.input.operationId)).checkpoint.dmLoop.receipts;
    assert.ok(r3[0].result.ok, JSON.stringify(r3[0].result));
    saved = await records();
    const level = saved.levels[0].level;
    ex = saved.explorations[0].exploration;
    assert.ok(level.areas.some((row) => row.key === "gallery"), "laid when they reached it");
    // The payload: a foe out of the light is not there.
    const view = dungeonView(level, ex, "en");
    assert.deepEqual(view.foes, [], "the scavengers are beyond the light: not in the payload");
    assert.ok(!JSON.stringify(view).includes("scavenger"));

    // Turn 4: round the bend — the walk stops when the brazier-lit camp comes into sight; the fight starts on this grid.
    // The player's clicks toward the gallery (each a known cell), as the map would send them, until the foes show.
    const clicks = [];
    let sim = ex, goal = null;
    for (let i = 0; i < 5 && goal?.stop !== "foes"; i++) {
      goal = walkToward(level, sim, [31, 9]);
      clicks.push(goal.walked.at(-1));
      sim = goal.exploration;
    }
    assert.equal(goal.stop, "foes", `the walk stops on sight of the foes (${goal.reason})`);
    const four = await c.turn("Round the bend.", [{ text: "Light ahead — a brazier, two figures.", toolCalls: [
      ...clicks.map((cell) => ({ name: "dungeon", arguments: { action: "walk", cell } })),
      { name: "upsert_character", arguments: { localKey: "scav", name: "Scavenger", kind: "npc", description: "A scavenger by the brazier.", present: true } },
      { name: "combat", arguments: { action: "start", participantRefs: ["scav"], summary: "The scavengers' camp", hp: [{ actorRef: "scav", current: 9, max: 9, ac: 12 }] } },
      finish,
    ] }], { deps });
    assert.equal(four.result.status, "committed", JSON.stringify(c.errors));
    const r4 = (await c.row(four.input.operationId)).checkpoint.dmLoop.receipts;
    assert.ok(r4.every((row) => row.result.ok), JSON.stringify(r4.filter((row) => !row.result.ok).map((row) => [row.call.name, row.result.reason])));
    assert.match(r4[clicks.length - 1].result.value.said, /came into sight/);
    const encounter = await c.f.one("select id, public_field from public.rpg_encounters where campaign_id=$1 and status='active'", [c.cid]);
    const field = parseField(encounter.public_field);
    assert.deepEqual([field.grid.cols, field.grid.rows], [level.grid.cols, level.grid.rows], "the encounter starts on the same grid — no map switch");
    assert.ok(field.features.some((row) => row.kind === "wall"), "the known walls stand in the fight");
    const walls = new Set(field.features.filter((row) => row.kind === "wall").flatMap((row) => row.cells.map(([x, y]) => `${x},${y}`)));
    const after = (await records()).explorations[0].exploration;
    const fog = fogOf(level, after);
    for (const key of walls) { const [x, y] = key.split(",").map(Number); assert.equal(fog.known[y * level.grid.cols + x], 1, `a wall the party never saw leaked at ${key}`); }
    const participants = await c.f.query("select entity_id, public_name, public_position from public.rpg_encounter_participants where encounter_id=$1", [encounter.id]);
    const hero = participants.find((row) => row.entity_id === c.hero);
    assert.deepEqual([hero.public_position.x, hero.public_position.y], after.party.find((row) => row.ref === c.hero).cell, "the hero stands where the walk stopped");
    const scav = participants.find((row) => row.public_name === "Scavenger");
    const seenFoe = foesInSight(level, fog).find((row) => row.name === "a scavenger");
    assert.deepEqual([scav.public_position.x, scav.public_position.y], seenFoe.cell, "the named foe stands on its placed cell");
  } finally { await c.f.db.close(); }
});
