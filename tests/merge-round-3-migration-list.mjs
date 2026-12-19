// MERGE_ROUND_3: the migrations since the owner's last play branch, shared by the version test
// (tests/merge-round-3-migrations.test.mjs) and the upgrade-path test (tests/merge-round-3-upgrade-path.test.mjs).

/** claude/play-2b's 103 migrations (the owner's sandbox before play-5): their count, last name and the names' hash. */
export const PLAY_2B = { count: 103, last: "202612080901_merge_play_2b_choice.sql", sha256: "65affd4d28ffed855b0b27f705fb42d236f3709fe7c0b1a3d9923195a0777476" };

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
  "202612130101_astra_turn_loot.sql",
  "202612130102_astra_world_publish.sql",
  "202612130103_astra_digest.sql",
  "202612140101_play_7_tool_checkpoint.sql",
  "202612190101_astra_compact_pin.sql",
];
