// PLAY_4_LANDING_1 Part 2 (docs/stages/PLAY_4_LANDING_1.md): loading a save in a campaign with a 2D scene sheet. The
// live2d rows (scene sheets, points of interest, battle maps; 202610210200 / 202610210201) hold a foreign key to the
// place records, and a load deletes and re-inserts every place record — so before 202612101502 the load failed. Now a
// save carries the live2d rows (as pointers into an append-only, content-addressed history) and a load writes them back
// in the same transaction, in dependency order: the scene sheet, the points of interest, the battle map and the DM's
// seed are as at the save; a place made after the save goes with its rows; a picture drawn after the save for the same
// sheet is kept; a save from before this migration keeps the current rows of the places that come back. Disposable
// PGlite; synthetic records; no model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fixture, world } from "./phase35-storage-fixture.mjs";

const MIGRATION = "202612101502_play_4_landing_1_live2d_saves.sql";
const sheet = (name, extra = []) => ({ name, features: [{ key: "hearth", kind: "feature", label: "The hearth" }, { key: "bar", kind: "object", label: "The long bar" }, ...extra] });
const poi = (key, label, extra = {}) => ({ id: randomUUID(), key, kind: "object", label, note: "", entityId: null, targetLocationId: null, x: 0.4, y: 0.6, confidence: 0.9, approximate: false, source: "locator", hidden: false, ...extra });

async function campaign() {
  const f = await fixture();
  const w = await world(f);
  const live = (action, payload = {}) => f.one("select public.rpg_live2d($1,$2,$3,$4::jsonb) result", [f.owner, w.cid, action, JSON.stringify(payload)]).then((row) => row.result);
  const place = async (name) => (await f.mutation("location.save", w.cid, { name, description: "A synthetic place", status: "visited" })).id;
  const save = async (name) => (await f.saves(w.cid, "create", await f.command(w.cid, { kind: "manual", name }))).saveId;
  const load = async (saveId, label) => f.saves(w.cid, "load", await f.command(w.cid, { saveId, label, recovery: false }));
  const rows = async () => ({
    scenes: await f.query("select location_id, revision, sheet, status, picture_id from rpg_private.live2d_scenes where campaign_id=$1 order by location_id", [w.cid]),
    pois: await f.query("select id, location_id, key, label, hidden, x, y, revision from rpg_private.live2d_pois where campaign_id=$1 order by key", [w.cid]),
    battles: await f.query("select location_id, sheet_revision, status, grid from rpg_private.live2d_battle_maps where campaign_id=$1 order by location_id", [w.cid]),
    seeds: await f.query("select id, status, discovered_poi_id from rpg_private.live2d_seeds where campaign_id=$1 order by key", [w.cid]),
    places: (await f.query("select id from public.rpg_locations where campaign_id=$1", [w.cid])).map((row) => row.id),
  });
  return { f, w, live, place, save, load, rows };
}

test("PLAY_4_LANDING_1 Part 2: save → play on → load in a campaign with a scene sheet, points of interest, a battle map and a seed — the load succeeds and the 2D rows are as at the save", async () => {
  const { f, w, live, place, save, load, rows } = await campaign();
  try {
    assert.ok(f.files.includes(MIGRATION));
    const inn = await place("The Lamp and Anchor");
    await live("scene.save", { locationId: inn, sheet: sheet("The Lamp and Anchor"), source: "model", expectedRevision: null });
    const [hearth, cellar] = [poi("hearth", "The hearth"), poi("cellar", "The cellar door", { kind: "exit", hidden: true, source: "sheet" })];
    await live("poi.replace", { locationId: inn, pois: [hearth, cellar] });
    await live("battle.save", { locationId: inn, sheetRevision: 1, pictureId: null, status: "ready", grid: { cols: 24, rows: 18, feetPerCell: 5 } });
    const seed = randomUUID();
    await live("seed.plant", { id: seed, areaLocationId: inn, key: "poi_seed_inn_1", theme: "smuggling", premise: "A ledger hidden behind the cellar door." });
    const atSave = await rows();
    const mainLine = (await f.saves(w.cid, "read")).timelines.find((row) => row.active).id;
    const saveId = await save("At the inn");

    // play on: the sheet is redrawn (revision 2), the cellar door found (no longer hidden), the seed discovered by it,
    // the battle map redrawn for the new sheet, and a new place with its own scene and point of interest
    await live("scene.save", { locationId: inn, sheet: sheet("The Lamp and Anchor", [{ key: "cellar", kind: "exit", label: "The cellar door" }]), source: "model", expectedRevision: 1 });
    const cellarNow = atSave.pois.find((row) => row.key === "cellar");
    await live("poi.save", { id: cellarNow.id, expectedRevision: cellarNow.revision, x: 0.1, y: 0.2, hidden: false });
    await live("seed.discover", { id: seed, poiId: cellarNow.id });
    await live("battle.save", { locationId: inn, sheetRevision: 2, pictureId: null, status: "drawing" });
    const cellarRoom = await place("The smugglers' cellar");
    await live("scene.save", { locationId: cellarRoom, sheet: sheet("The smugglers' cellar"), source: "model", expectedRevision: null });
    await live("poi.replace", { locationId: cellarRoom, pois: [poi("ledger", "A ledger")] });
    const later = await rows();
    assert.equal(later.scenes.length, 2);
    assert.equal(later.seeds[0].status, "discovered");

    // the load (before the fix: the place records could not be cleared — the live2d rows held them)
    await load(saveId, "Back at the inn");
    const after = await rows();
    assert.ok(!after.places.includes(cellarRoom), "the place made after the save is gone");
    assert.deepEqual(after.scenes, atSave.scenes, "the scene sheet is as at the save");
    assert.deepEqual(after.pois, atSave.pois, "the points of interest are as at the save — the cellar door hidden again");
    assert.deepEqual(after.battles, atSave.battles, "the battle map is as at the save");
    assert.deepEqual(after.seeds, atSave.seeds, "the DM's seed is latent again");

    // the 2D layer reads its own records after the load
    const read = await live("read");
    assert.equal(read.scenes.length, 1);
    assert.equal(read.pois.filter((row) => row.locationId === inn).length, 2);

    // and the line played on is still there: switching back to it brings back its rows (the cellar and its ledger)
    await f.saves(w.cid, "switch", await f.command(w.cid, { timelineId: mainLine, recovery: false }));
    const back = await rows();
    assert.ok(back.places.includes(cellarRoom));
    assert.deepEqual(back.scenes, later.scenes, "the played-on line's scenes");
    assert.deepEqual(back.pois, later.pois);
    assert.equal(back.seeds[0].status, "discovered");
  } finally { await f.db.close(); }
});

test("PLAY_4_LANDING_1 Part 2: a picture drawn after the save for the same sheet stays; a draw in flight at the save comes back «failed», never stuck", async () => {
  const { f, live, place, save, load, rows } = await campaign();
  try {
    const hall = await place("Guild hall");
    await live("scene.save", { locationId: hall, sheet: sheet("Guild hall"), source: "model", expectedRevision: null });
    await live("battle.save", { locationId: hall, sheetRevision: 1, pictureId: null, status: "drawing" });
    const saveId = await save("Drawing");
    // the draw finishes after the save, for the same sheet revision
    await live("battle.save", { locationId: hall, sheetRevision: 1, pictureId: null, status: "ready" });
    await f.one("update rpg_private.live2d_scenes set status='checked' where location_id=$1 returning 1", [hall]);
    await load(saveId, "After the draw");
    const after = await rows();
    assert.equal(after.scenes[0].status, "checked", "the same sheet keeps the picture's progress");
    assert.equal(after.battles[0].status, "ready");
    // a different sheet revision at the save: the save's row, a draw in flight then is «failed» now
    await live("scene.save", { locationId: hall, sheet: sheet("Guild hall", [{ key: "board", kind: "object", label: "The board" }]), source: "model", expectedRevision: 1 });
    await live("battle.save", { locationId: hall, sheetRevision: 2, pictureId: null, status: "drawing" });
    const second = await save("Drawing again");
    await live("scene.save", { locationId: hall, sheet: sheet("Guild hall", [{ key: "door", kind: "exit", label: "The door" }]), source: "model", expectedRevision: 2 });
    await live("battle.save", { locationId: hall, sheetRevision: 3, pictureId: null, status: "ready" });
    await load(second, "Back to the second");
    const back = await rows();
    assert.equal(back.scenes[0].revision, 2);
    assert.equal(back.battles[0].sheet_revision, 2);
    assert.equal(back.battles[0].status, "failed", "the draw that was in flight at the save is not left «drawing»");
  } finally { await f.db.close(); }
});

test("PLAY_4_LANDING_1 Part 2: a save from before the migration (no 2D rows captured) loads and keeps the current rows of the places that come back", async () => {
  const { f, w, live, place, save, load, rows } = await campaign();
  try {
    const inn = await place("The Lamp and Anchor");
    await live("scene.save", { locationId: inn, sheet: sheet("The Lamp and Anchor"), source: "model", expectedRevision: null });
    await live("poi.replace", { locationId: inn, pois: [poi("hearth", "The hearth")] });
    const saveId = await save("Old save");
    // as a save made before the migration: its manifest carries no 2D capture
    const manifest = (await f.one("select manifest_id from rpg_private.save_points where campaign_id=$1 and id=$2", [w.cid, saveId])).manifest_id;
    await f.one("delete from rpg_private.live2d_manifest_rows where campaign_id=$1 and manifest_id=$2 returning 1", [w.cid, manifest]).catch(() => undefined);
    await f.one("delete from rpg_private.live2d_manifests where campaign_id=$1 and manifest_id=$2 returning 1", [w.cid, manifest]);
    await live("scene.save", { locationId: inn, sheet: sheet("The Lamp and Anchor", [{ key: "stair", kind: "exit", label: "The stair" }]), source: "model", expectedRevision: 1 });
    const current = await rows();
    await load(saveId, "Old line");
    const after = await rows();
    assert.deepEqual(after.scenes, current.scenes, "the current scene of a place that comes back is kept");
    assert.deepEqual(after.pois, current.pois);
  } finally { await f.db.close(); }
});
