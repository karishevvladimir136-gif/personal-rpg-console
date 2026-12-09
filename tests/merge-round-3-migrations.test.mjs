// MERGE_ROUND_3 Part 1 item 5: the migration versions, as a test. No two files share a version (the Supabase CLI
// refuses a pair — 202612090201 once, 202612120101 at this merge); no migration after the owner's last play branch
// (claude/play-2b, 103 files, the last 202612080901_merge_play_2b_choice.sql) is below its last version; the list this
// test pins is the list on disk, in file order. Files only; no database.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { PLAY_2B, SINCE_PLAY_2B } from "./merge-round-3-migration-list.mjs";

const files = readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((name) => name.endsWith(".sql")).sort();
const version = (name) => name.split("_")[0];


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
