// MERGE_ROUND_4 Part 6 item 2: MERGE_ROUND_3's upgrade path extended to claude/play-6. play-6 brings no migration of its
// own (the diet, the mask composite, the chaos run and MERGE_ROUND_4's fixes are code), so the owner's sandbox applies
// the same nineteen after play-2b's 103 — none if it already ran play-5. A disposable PGlite database at play-2b holds a
// campaign made by the wizard and a save; the nineteen land in file order; then the chaos party's first fight plays on
// play-6's code (the fight the hero's swing opened is rated and pays its XP, the 6-second clock, the killing blow asked,
// the body a loot slot), and the save from before the upgrade loads and plays on. Synthetic records; a scripted DM.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { setup } from "./universal-bootstrap-fixture.mjs";
import { attachLoop } from "./dm-loop-fixture.mjs";
import { PLAY_2B, SINCE_PLAY_2B } from "./merge-round-3-migration-list.mjs";
import { chaosParty, combat, fightOne } from "./merge-round-4-fixture.mjs";

test("the upgrade path to play-6: play-2b's 103 → the nineteen and atomic turn, world, digest, receipt and compact pin changes → the chaos fight plays on the fixes, and the save from before loads", async () => {
  const f = await setup(undefined, "en", PLAY_2B.count);
  try {
    await f.create();
    await f.startOpening();
    const saveId = (await f.saves(f.cid, "create", await f.command(f.cid, { kind: "manual", name: "Before play-6" }))).saveId;
    assert.ok(saveId);

    // ---- the upgrade: every later migration, in file order; including the atomic turn, world, digest, receipt and compact pin changes ----
    const all = (await readdir(f.folder)).filter((name) => name.endsWith(".sql")).sort();
    const later = all.slice(PLAY_2B.count);
    assert.deepEqual(later, SINCE_PLAY_2B, "all later files, in the order supabase migration up lands them");
    assert.equal(all.length, PLAY_2B.count + 24, "includes the scoped compact execution pin (127 files)");
    for (const file of later) await f.db.exec(await readFile(new URL(file, f.folder), "utf8"));

    // ---- the chaos party's first fight on play-6's code ----
    const c = await chaosParty({ campaign: await attachLoop(f) });
    const { t1, t3 } = await fightOne(c);
    const start = t1.ok.find((row) => row.call.name === "combat" && row.call.arguments.action === "start");
    assert.equal(start.result.value.budget.opened, true, "the fight the hero's swing opened is rated (item 1)");
    assert.ok(t3.ok.some((row) => row.result.value?.killingBlow), "11 on 8 HP: the killing blow asked (item 10)");
    const state = await c.fightOf("Tam Breck");
    assert.deepEqual([state.clock.seconds, state.heroActed.round], [6, 2], "round 2: the clock at 6 s (item 4)");
    const t4 = await c.play("I go through his belt and pockets.", [{ name: "loot", arguments: { action: "search", foe: "Tam Breck" } },
      combat({ action: "end", outcome: "victory", summary: "The lantern-man is down." })], { text: "On Tam Breck's body: a Cudgel, a Brass Watch whistle and a Watch coat." });
    assert.deepEqual(t4.refused.map((row) => row.result.reason), []);
    assert.match(t4.ok.find((row) => row.call.name === "loot").result.value.said, /^On the body: (?=.*Cudgel)(?=.*Brass Watch whistle)(?=.*Watch coat)/, "the body is a loot slot (item 2)");
    assert.match(t4.ok.find((row) => row.call.name === "combat").result.summary, /XP: 10 for the fight, 5 each \(2 in the party\)/);

    // ---- the save from before the upgrade loads, and the loaded timeline plays on ----
    assert.ok(await f.saves(f.cid, "load", await f.command(f.cid, { saveId, label: "Back to before play-6", recovery: false })), "the save loads");
    const onward = await c.turn("I look around.", [{ text: "The square is as it was.", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } }] }]);
    assert.equal(onward.result.status, "committed", JSON.stringify(c.errors));
  } finally { await f.db.close(); }
});
