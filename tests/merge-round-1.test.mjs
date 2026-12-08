// MERGE_ROUND_1 (docs/stages/MERGE_ROUND_1.md): the three round-1 branches merged into claude/play-3, the room patch of
// SHADER_DIET_1 applied, and the owner's decisions of 2026-12-08 (Part 2). Source-level and pure-model checks; no
// browser, no network, no key.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expandedSize, loadPrograms, nestedBreaks, BUDGET_TOKENS } from "../scripts/gl-check.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");

// ---- Part 1 -------------------------------------------------------------------------------------------------------

test("MERGE_ROUND_1 Part 1: both round-1 migrations are in the tree, in date order, after MERGE_PLAY_2B's", () => {
  const files = readdirSync(path.join(ROOT, "supabase/migrations")).filter((file) => file.endsWith(".sql")).sort();
  const at = (name) => files.indexOf(name);
  assert.ok(at("202612080901_merge_play_2b_choice.sql") >= 0);
  assert.ok(at("202612080911_views_1_opening_batch.sql") > at("202612080901_merge_play_2b_choice.sql"));
  assert.ok(at("202612090101_fix_play_1_card_lines.sql") > at("202612080911_views_1_opening_batch.sql"));
});

test("MERGE_ROUND_1 Part 1: the room patch is applied — the battle room is under the budget, with no nested break", async () => {
  const programs = Object.fromEntries((await loadPrograms(ROOT)).map((program) => [program.id, program]));
  // SHADER_DIET_2: the room is drawn in passes (effects-room.ts roomPasses); each pass is a program of its own
  for (const room of programs.room.passes ? programs.room.passes.map((pass) => pass.fragment) : [programs.room.fragment]) {
    // SHADER_DIET_1's report: 21.6k tokens as merged, 7.8k with docs/runs/shader-diet-1-room.patch (the same pixels)
    assert.ok(expandedSize(room).total < 9000, `room: ${expandedSize(room).total}`);
    assert.ok(expandedSize(room).total < BUDGET_TOKENS);
    assert.deepEqual(nestedBreaks(room), []);
    assert.ok(room.includes("#define ROLL min(uFigCount, 0)"), "the room declares its opaque zero");
    assert.ok(room.indexOf("#define ROLL") < room.indexOf("#ifndef ROLL"), "before NOISE");
  }
});

test("MERGE_ROUND_1 Part 1: FIX_PLAY_1's card lines reach the VIEWS_1 surface (the ribbon renders saved turns through the timeline)", () => {
  const ribbon = read("src/components/play-surface/ribbon.tsx");
  assert.match(ribbon, /<GameplayTurn turn=\{turn\}/, "the ribbon's saved turns are GameplayTurn");
  const timeline = read("src/components/registry/turn-timeline.tsx");
  assert.match(timeline, /turn\.cardLines/);
  assert.match(timeline, /turn\.outOfGame/);
  const cards = read("src/components/play-surface/turn-cards.ts");
  assert.match(cards, /turn\.cardLines/);
});
