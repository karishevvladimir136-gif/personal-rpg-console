// MERGE_ROUND_3 Part 1 item 5: the migration versions, as a test. No two files share a version (the Supabase CLI
// refuses a pair — 202612090201 once, 202612120101 at this merge); no migration after the owner's last play branch
// (claude/play-2b, 103 files, the last 202612080901_merge_play_2b_choice.sql) is below its last version; the list this
// test pins is the list on disk, in file order. Files only; no database.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";

const files = readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((name) => name.endsWith(".sql")).sort();
const version = (name) => name.split("_")[0];

/** claude/play-2b's 103 migrations (the owner's sandbox before play-5): their count, last name and the names' hash. */
const PLAY_2B = { count: 103, last: "202612080901_merge_play_2b_choice.sql", sha256: "65affd4d28ffed855b0b27f705fb42d236f3709fe7c0b1a3d9923195a0777476" };

/** Every migration after play-2b, in the order `supabase migration up --local` lands them on the owner's sandbox. */
export const SINCE_PLAY_2B = [
  "202612080911_views_1_opening_batch.sql",
  "202612090101_fix_play_1_card_lines.sql",
  "202612090200_maps_2_kind_tokens.sql",
  "202612090201_wizard_polish_1_focus.sql",
  "202612090202_wizard_polish_1_journal_seed.sql",
  "202612090211_maps_2_things_in_sight.sql",
  "202612090231_dungeon_1_levels.sql",
  "202612100301_town_seed_1_opening_seed.sql",
  "202612100401_merge_round_2_dungeon_saves.sql",
  "202612101401_world_sheet.sql",
  "202612101501_play_4_landing_1_library_formats.sql",
  "202612101502_play_4_landing_1_live2d_saves.sql",
  "202612110101_check_turn_1_ask.sql",
  "202612120101_play_4_fixes_2_rewind.sql",
  // MERGE_ROUND_3 Part 1: LOOT_1's ledger and LEVELING_1's public turn, renamed from 202612120101 before their merges.
  "202612120102_loot_1_ledger.sql",
  "202612120103_leveling_1_public_turn.sql",
  // MERGE_ROUND_3 Part 2 seam 5: saves carry the loot ledger (and the rewind point the dungeon's and the loot's save).
  "202612120104_merge_round_3_loot_saves.sql",
  // MERGE_ROUND_3 Part 2 decision 10: a take-back carries the DM's answer over as one line on the restored timeline.
  "202612120105_merge_round_3_take_back_line.sql",
  // MERGE_ROUND_3 Part 2 decision 11: the claim's source stamped with the timeline fence (the out-of-game 409).
  "202612120106_merge_round_3_claim_fence.sql",
];

test("no two migration files share a version", () => {
  const seen = new Map();
  for (const name of files) {
    assert.ok(/^\d{12}_[a-z0-9_]+\.sql$/.test(name), `${name}: a 12-digit version, then a snake_case name`);
    assert.ok(!seen.has(version(name)), `${name} shares the version ${version(name)} with ${seen.get(version(name))}`);
    seen.set(version(name), name);
  }
});

test("play-2b's 103 migrations are on disk unchanged, and none after them sorts below its last", () => {
  const upTo = files.filter((name) => version(name) <= version(PLAY_2B.last));
  assert.equal(upTo.length, PLAY_2B.count);
  assert.equal(upTo.at(-1), PLAY_2B.last);
  assert.equal(createHash("sha256").update(upTo.join("\n")).digest("hex"), PLAY_2B.sha256, "the same 103 names as claude/play-2b");
  for (const name of SINCE_PLAY_2B) assert.ok(version(name) > version(PLAY_2B.last), `${name} sorts after play-2b's last`);
});

test("the list pinned here is the list on disk, in file order (sixteen since play-2b, plus Part 2's)", () => {
  assert.deepEqual(files.slice(PLAY_2B.count), SINCE_PLAY_2B);
  assert.equal(SINCE_PLAY_2B.length, 19);
  assert.deepEqual([...SINCE_PLAY_2B].sort(), SINCE_PLAY_2B, "in file order");
});
