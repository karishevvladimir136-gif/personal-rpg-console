// DUNGEON_1 Part 1: migration 202612090231 — the dungeon level and the party's exploration are records on a Location;
// one save per turn operation; level versions are append-only history; only the service role calls it. Disposable PGlite only.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fixture, world } from "./phase35-storage-fixture.mjs";
import { buildMine, mineLevel, MINE_PARTY } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { enterLevel } from "../src/lib/live2d/dungeon/explore.ts";
import { parseDungeonRecords, savePayload, baseOf, emptyRecords } from "../src/lib/live2d/dungeon/records.ts";

const dungeon = (f, cid, action, payload = {}, user = f.owner) =>
  f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [user, cid, action, JSON.stringify(payload)]).then((row) => row.result);
const fails = (promise, code) => assert.rejects(promise, (error) => error.message.includes(code));
/** The mine's level 1 and its exploration, moved onto the test world's place. */
function levelOn(locationId) {
  const state = buildMine();
  const level = { ...mineLevel(state, 1), locationId, parentLocationId: null };
  const exploration = enterLevel(level, null, MINE_PARTY, [4, 15]).exploration;
  assert.equal(exploration.locationId, locationId);
  return { level, exploration };
}

test("migration 202612090231: a level and its exploration save once per operation, read back whole, and keep their history", async () => {
  const f = await fixture();
  try {
    assert.ok(f.files.includes("202612090231_dungeon_1_levels.sql"));
    const w = await world(f);
    const first = await dungeon(f, w.cid, "read");
    assert.deepEqual(parseDungeonRecords(first), emptyRecords());
    const { level, exploration } = levelOn(w.location);
    const op1 = randomUUID();
    const saved = await dungeon(f, w.cid, "turn.save", savePayload(op1, null, { levels: [level], explorations: [exploration] }));
    assert.equal(saved.explorations, 1);
    assert.equal(saved.replayed, false);
    assert.equal(saved.levels, 1);
    // The same operation again is a no-op (a resumed turn).
    assert.equal((await dungeon(f, w.cid, "turn.save", savePayload(op1, null, { levels: [level], explorations: [] }))).replayed, true);
    const records = parseDungeonRecords(await dungeon(f, w.cid, "read"));
    assert.equal(records.levels.length, 1);
    assert.equal(records.levels[0].revision, 1);
    assert.deepEqual(records.levels[0].level, level, "the level comes back whole");
    // A second save must name the revision it read; a stale one is a conflict.
    const changed = { ...level, reason: `${level.reason} (extended)`.slice(0, 240) };
    await fails(dungeon(f, w.cid, "turn.save", savePayload(randomUUID(), null, { levels: [changed], explorations: [] })), "rpg_conflict");
    const op2 = randomUUID();
    await dungeon(f, w.cid, "turn.save", savePayload(op2, baseOf(records), { levels: [changed], explorations: [] }));
    const again = parseDungeonRecords(await dungeon(f, w.cid, "read"));
    assert.equal(again.levels[0].revision, 2);
    assert.equal(baseOf(again).levels[0].reason, changed.reason);
    // History: two versions, immutable.
    const versions = await f.query("select revision, operation_id from rpg_private.dungeon_level_versions order by revision");
    assert.deepEqual(versions.map((row) => [row.revision, row.operation_id]), [[1, op1], [2, op2]]);
    await fails(f.query("update rpg_private.dungeon_level_versions set level='{}'::jsonb"), "rpg_conflict");
    await fails(f.query("delete from rpg_private.dungeon_level_versions"), "rpg_conflict");
    // An exploration on a place with no level, a level on an unknown place, a document for another place: refused.
    const nowhere = randomUUID();
    const otherPlace = (await f.mutation("location.save", w.cid, { name: "Mine level 2", description: "Synthetic", status: "visited" })).id;
    await fails(dungeon(f, w.cid, "turn.save", { operationId: randomUUID(), levels: [], explorations: [{ locationId: otherPlace, expectedRevision: null, exploration: { ...exploration, locationId: otherPlace } }] }), "rpg_not_found");
    await fails(dungeon(f, w.cid, "turn.save", { operationId: randomUUID(), levels: [], explorations: [{ locationId: w.location, expectedRevision: 1, exploration: { ...exploration, locationId: otherPlace } }] }), "rpg_validation");
    await fails(dungeon(f, w.cid, "turn.save", { operationId: randomUUID(), levels: [{ locationId: nowhere, expectedRevision: null, level: { ...level, locationId: nowhere } }], explorations: [] }), "rpg_not_found");
    await fails(dungeon(f, w.cid, "turn.save", { operationId: randomUUID(), levels: [{ locationId: otherPlace, expectedRevision: null, level }], explorations: [] }), "rpg_validation");
    await fails(dungeon(f, w.cid, "turn.save", { operationId: randomUUID(), levels: [], explorations: [], extra: 1 }), "rpg_validation");
    await fails(dungeon(f, w.cid, "write", {}), "rpg_validation");
    await fails(dungeon(f, w.cid, "read", {}, f.other), "rpg_forbidden");
    // Only the service role may call it.
    const grants = await f.query("select grantee from information_schema.routine_privileges where routine_name='rpg_dungeon' and privilege_type='EXECUTE'");
    assert.deepEqual(grants.map((row) => row.grantee).filter((name) => ["anon", "authenticated", "PUBLIC"].includes(name)), []);
    assert.ok(grants.some((row) => row.grantee === "service_role"));
  } finally {
    await f.db.close();
  }
});
