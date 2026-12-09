// MERGE_ROUND_3 Part 6 item 2: the owner's upgrade path, as his sandbox will take it. A disposable PGlite database at
// claude/play-2b's 103 migrations holds a campaign made by the wizard (the world, the hero, the first adventure, the
// opening), a 2D scene sheet on its place and a save; then every later migration lands in file order — the nineteen
// `supabase migration up --local` applies (sixteen merged stages' and MERGE_ROUND_3's three) — and then the campaign
// opens and plays a turn on the DM loop, the dungeon's and the loot ledger's records read, and the save from before the
// upgrade loads (its 2D scene kept), and a save made after the upgrade brings its scene sheet back. Pinned: the 103 and the nineteen names (merge-round-3-migration-list.mjs).
// Synthetic records; no model is called (a scripted DM plays the turn).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { setup } from "./universal-bootstrap-fixture.mjs";
import { attachLoop } from "./dm-loop-fixture.mjs";
import { PLAY_2B, SINCE_PLAY_2B } from "./merge-round-3-migration-list.mjs";

const finish = { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } };
const SHEET = { name: "The square", features: [{ key: "well", kind: "feature", label: "The old well" }, { key: "gate", kind: "exit", label: "The north gate" }] };

test("the upgrade path: play-2b's 103 migrations with a wizard-made campaign, a 2D scene and a save → the nineteen later ones in file order → the campaign plays, the dungeon and the ledger are there, the save loads", async () => {
  const f = await setup(undefined, "en", PLAY_2B.count);
  try {
    // ---- at play-2b ----
    assert.equal(f.files.slice(0, PLAY_2B.count).at(-1), PLAY_2B.last, "the database stands at play-2b's last migration");
    await f.create();
    await f.startOpening();
    const place = (await f.one("select current_location_id from public.rpg_public_state where campaign_id=$1", [f.cid])).current_location_id;
    assert.ok(place, "the wizard's opening put the hero somewhere");
    const live = (action, payload) => f.one("select public.rpg_live2d($1,$2,$3,$4::jsonb) result", [f.owner, f.cid, action, JSON.stringify(payload)]).then((row) => row.result);
    await live("scene.save", { locationId: place, sheet: SHEET, source: "model", expectedRevision: null });
    const sceneAtSave = await f.one("select revision, sheet from rpg_private.live2d_scenes where campaign_id=$1 and location_id=$2", [f.cid, place]);
    const saveId = (await f.saves(f.cid, "create", await f.command(f.cid, { kind: "manual", name: "Before play-5" }))).saveId;
    assert.ok(saveId);
    for (const name of ["rpg_dungeon", "rpg_loot"])
      assert.equal((await f.one("select count(*)::int n from pg_proc where proname=$1", [name])).n, 0, `${name} does not exist yet at play-2b`);

    // ---- the upgrade: every later migration, in file order ----
    const later = (await readdir(f.folder)).filter((name) => name.endsWith(".sql")).sort().slice(PLAY_2B.count);
    assert.deepEqual(later, SINCE_PLAY_2B, "the nineteen, in the order supabase migration up lands them");
    for (const file of later) await f.db.exec(await readFile(new URL(file, f.folder), "utf8"));

    // ---- the campaign opens and plays on the DM loop ----
    const c = await attachLoop(f);
    const state = await c.state();
    assert.equal(state.publicState.current_location_id, place, "the campaign opens where the hero stood");
    const played = await c.turn("I look around the square.", [{ text: "The square is as you left it: the old well, the north gate.", toolCalls: [finish] }]);
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));

    // ---- the dungeon and the loot ledger are there (their records read, empty) ----
    const dungeon = (await f.one("select public.rpg_dungeon($1,$2,'read','{}'::jsonb) result", [f.owner, f.cid])).result;
    assert.ok(Array.isArray(dungeon.levels) && dungeon.levels.length === 0, JSON.stringify(dungeon).slice(0, 200));
    const loot = (await f.one("select public.rpg_loot($1,$2,'read','{}'::jsonb) result", [f.owner, f.cid])).result;
    assert.ok(loot && typeof loot === "object", "the loot ledger's record reads");

    // ---- the save from before the upgrade loads (before 202612101502 a load in a campaign with a scene sheet failed); a
    // save older than that migration carries no 2D rows, so the place's current sheet is kept (PLAY_4_LANDING_1's rule) ----
    const after = { ...SHEET, name: "The square, after" };
    await live("scene.save", { locationId: place, sheet: after, source: "model", expectedRevision: sceneAtSave.revision });
    const loaded = await f.saves(f.cid, "load", await f.command(f.cid, { saveId, label: "Back to before play-5", recovery: false }));
    assert.ok(loaded, "the save loads");
    const sceneNow = await f.one("select revision, sheet from rpg_private.live2d_scenes where campaign_id=$1 and location_id=$2", [f.cid, place]);
    assert.deepEqual(sceneNow.sheet, after, "the place's 2D scene sheet is kept, not lost");
    // a save made after the upgrade carries the sheet: change it, load, and it is as at that save
    const newSave = (await f.saves(f.cid, "create", await f.command(f.cid, { kind: "manual", name: "On play-5" }))).saveId;
    await live("scene.save", { locationId: place, sheet: { ...SHEET, name: "The square, later" }, source: "model", expectedRevision: sceneNow.revision });
    await f.saves(f.cid, "load", await f.command(f.cid, { saveId: newSave, label: "Back to play-5's save", recovery: false }));
    assert.deepEqual((await f.one("select sheet from rpg_private.live2d_scenes where campaign_id=$1 and location_id=$2", [f.cid, place])).sheet, after, "the 2D scene sheet as at the save");
    // and the loaded timeline plays on
    const onward = await c.turn("I walk to the well.", [{ text: "The well's stones are cold.", toolCalls: [finish] }]);
    assert.equal(onward.result.status, "committed", JSON.stringify(c.errors));
    assert.ok((await f.one("select public.rpg_dungeon($1,$2,'read','{}'::jsonb) result", [f.owner, f.cid])).result, "the dungeon's records still read after the load");
  } finally { await f.db.close(); }
});
