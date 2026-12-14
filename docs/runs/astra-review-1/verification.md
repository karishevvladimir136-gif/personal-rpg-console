# Astra review 1 · Verification notes

All paths and line numbers refer to [the reviewed app](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c7e7dbff8b91e8f9e78f607058802efa15b3c04b). These are synthetic cases. No owner's game, network model or paid asset was used. The examples below are proposals in this document only.

## Three local experiments

**1. Rebuild private state once.** In `src/lib/gameplay/dm-loop/shadow.ts:82`, replace the push in **restore** with this loop. The methods at lines 350–364 mutate the read model and append one patch. Leave **clone** alone. Its source already includes those edits. Always start restore from the original claim.

```ts
    for (const patch of delta.privatePatches) {
      if (patch.operation === "advance" && patch.kind === "clock" && patch.amount !== null)
        shadow.advanceClock(patch.key, patch.amount);
      else if (patch.operation === "set" && patch.value !== null)
        shadow.setPrivate(patch.kind, patch.key, patch.value);
      else throw new Error("Invalid private checkpoint patch");
    }
```

In a synthetic level-2 encounter, call `level award` for 10 at 300 XP, advance a private clock by 2, restore from `delta()`, award 5. On the base, reads after restore were 300 and null, then 305 XP. With the change, 310 and 2, then 315 XP. Sixteen successive round trips with repeated fact, NPC and clock writes preserved state, patch order and an untouched starting source. Add a transport interruption to both runners before integrating. Check that an invalid historical patch takes the intended recoverable failure path.

**2. Reach the last rung.** Put this beside `xpFor` in `src/lib/leveling/progress.ts:74`. Replace the room calculation in `src/lib/leveling/tool.ts:89` and the second argument of the share minimum in `src/lib/leveling/fight.ts:77` with `awardRoom(before.earned, record.cap, record.xp)`. Import it in both and drop the unused `xpFor` import from fight.

```ts
export function awardRoom(earned: number, cap: number, xp: number): number {
  const ceiling = earned + 2 <= cap ? xpFor(earned + 2) - 1 : xpFor(cap);
  return Math.max(0, ceiling - xp);
}
```

With no planned beat, both a one-point award and victory at 354,999 stayed at level 19. Both earned 20 at 355,000 with this change. All 190 pairs of earned level below cap for caps 2–20 could reach the next threshold without skipping one. Keep the existing milestone hold in `src/lib/leveling/progress.ts:111`. Verify an unreached final beat and the overdue transition separately.

**3. Keep known cells at the same coordinates.** In `src/lib/live2d/dungeon/tool.ts` import `packCells` and `unpackCells` from `./sight.ts`. Insert before line 121 in `applyDungeon`, shared by execution and replay. The validator already compares coordinates in `src/lib/live2d/dungeon/plan.ts:201–209`. The reader in `src/lib/live2d/dungeon/explore.ts:75` interprets packed bits using the current width.

```ts
  if (exploration && before.grid.cols !== level.grid.cols) {
    const old = unpackCells(exploration.known, before.grid.cols * before.grid.rows);
    const bits = new Uint8Array(level.grid.cols * level.grid.rows);
    for (let i = 0; i < old.length; i++) {
      if (!old[i]) continue;
      const j = cellIndex(level.grid, i % before.grid.cols, Math.floor(i / before.grid.cols));
      if (j < 0) fail("The new grid would lose a known cell.");
      bits[j] = 1;
    }
    exploration = { ...exploration, known: packCells(bits) };
  }
```

Use `mineLevel(buildMine(), 1)`, enter with `MINE_PARTY` at [4,15], send `plan` with a 42 × 30 grid, then `replayDungeon` on that receipt. Before the change the result and replay both showed 151 known cells including the store door, despite only 80 in sight. Afterward both had 80 and no door. The known coordinate sets on replay matched the initial set for every width 40–60. This cannot reconstruct fog already corrupted in an old save.

On the separate copy with **all three** proposals, 48/48 existing tests passed in `dm-arch-two-pass`, `dungeon-1*`, `leveling-1*` and `merge-round-2-dungeon-saves`. These checks cover the candidates only. They do not satisfy the full merge gates.

## Other failures to turn into regression tests

### A turn can finish twice in different states

- **Split commit.** In the disposable campaign from `tests/merge-round-3-loot-saves.test.mjs:17–52`, seed a brass tag, read ledger R, write the same ledger as a distinct background operation to advance its revision, then return R to the turn. Search and take the tag. The scripted turn committed, inventory held one tag, the second write failed with `rpg_conflict` and the ledger still said `seeded`. This forces a real stale version, without measuring its frequency. Both runners publish success before the side writes (`src/lib/gameplay/dm-loop/loop.ts:1131–1154`, `src/lib/gameplay/dm-loop/two-pass/runtime.ts:851–873`). The service logs and continues (`src/lib/server/gameplay-service.ts:180–191`). Give SQL one fenced payload containing the validated state deltas and expected revisions. Capture the rewind point from that same transaction. Keep rule decisions in TypeScript. Inject failure before and after each write and require all or none.
- **Replay after load.** Save before seeding, seed a settlement, restore, repeat the **same** seed operation ID. The RPC returned `replayed: true` and the live ledger was null. The existing test at line 100 changes the ID. Production reuses it in `src/lib/loot/server/schedule.ts:29–36`. Compare `supabase/migrations/202612120102_loot_1_ledger.sql:72–77` with `supabase/migrations/202612120104_merge_round_3_loot_saves.sql:48–56`. Scope deduplication to the timeline generation, reject a late result from an abandoned line and verify the scope exists before reporting success.
- **False undo.** In the fixture from `tests/merge-round-3-take-back-line.test.mjs:34–53`, play just one five-minute game turn. Script a rewind request with an affirmative reply. The reply committed and appeared in the feed, the clock stayed at five, and zero rewinds completed. The first turn lacks a prior point (`supabase/migrations/202612120101_play_4_fixes_2_rewind.sql:51–58`). Ask the model to request an undo. Only the successful restore should announce it. Test a waiting roll and a stale revision too.

### The DM's page and the player's page

- **Stream vs saved story.** Use `twoPass` in `tests/dm-arch-two-pass.test.mjs:16–35`, a normal `finish_turn` by the bookkeeper, and these two writer requests. In the actual scripted runtime the private marker streamed to the live text callback, while the saved narration was clean. A single request with two complete blocks retained the second in the saved story. A test on delta boundaries inside a single response misses both.

```js
const cut = [
  { text: "The bridge is still.\n<ledger>plans: ", stop: "max_tokens" },
  { text: "PRIVATE_ONE</ledger>" },
]
const repeated = [
  { text: "The bridge creaks.\n<ledger>A</ledger>\nThe bell rings.\n<ledger>PRIVATE_TWO</ledger>" },
]
```

Use one parser for all requests. Restore its state from the raw writer parts before any prose separator is added. Test a cut inside the opening tag, retry, mixed case, incomplete closing tag, and real public text between two blocks. Require that no private marker reaches a live event, public checkpoint or saved story and that the bell sentence survives.

- **Pinned corrections.** Send twelve synthetic pins, each `FLAG_nn`, a space and 267 Cyrillic letters. Only flags 00–05 reached either page. The writer reported no drops. See `src/lib/gameplay/dm-loop/context.ts:113,145–154,501–505,1053` and `src/lib/gameplay/dm-loop/diet/page.ts:26–28`. Reserve space for accepted pins before optional detail, carry the actual drop list, and test the final provider messages.
- **Long scene.** Put a unique boat name in a first player row, then 24 rows of 2,500 characters in the same session with no folds. Supply that exact player row in historical retrieval. Neither prompt contained the name. Changing only `dietHistory` to false restored it to both. Deduplicate against included rows. Keep a returned fact if a summary may have omitted it. See `src/lib/gameplay/dm-loop/diet/history.ts:49–57` and `src/lib/gameplay/dm-loop/context.ts:646,982–984`.
- **Undo and perception.** A synthetic last sighting and owner item move reached the bookkeeper only. After a further committed turn the raw rewind marker still reached both. Reserve `rewound` in private notes and recall, and send the writer only the current corrections, bearings and one-turn rewind note. Check the actual marker. See `src/lib/gameplay/dm-loop/context.ts:507–524,694–701,782–792,1052`, `src/lib/gameplay/dm-loop/execute.ts:854–856` and `tests/play-4-fixes-2-rewind.test.mjs:65–71`.
- **Out-of-game boundaries.** Synthetic world and campaign secret markers reached both the teaching and out-of-game model requests. This does not establish that either marker appeared in player text. `src/lib/gameplay/turn-engine.ts:39–43` keeps `dmSecrets` when clearing private state. `src/lib/gameplay/dm-loop/feedback.ts:82–92` builds the game page and `src/lib/gameplay/dm-loop/context.ts:513–521` includes them. Use a public field list and add both markers to `tests/stage4-dossier.test.mjs:377–393`. Keep a game-mode positive control.

### Decisions the server gets wrong

- **Healing and defeat.** Use `battlePreview("ford", 2)`, a 5e party and `executeDmLoopTool`. Start combat, drop the hero to zero, record three successful death saves, heal six, drop the ally. The hero still had `dying`, three successes and 6 HP. The fight recorded a wipe. In `src/lib/gameplay/dm-loop/execute.ts:1822–1823,2203–2209,2804–2815` handle stabilization and recovery together for every HP path. Clear only the conditions caused by dying. Keep actual death and unrelated incapacitation distinct. Verify both party members and a real wipe through `src/lib/fight/hooks.ts:66,344–352`.
- **Search.** In the same fixture put a hidden object on a shelf. A failed party check alone found nothing. Inserting a successful foe attack before `loot search` found the object. `src/lib/loot/tool.ts:115,163–164,178–180` accepts any success from the list collected in `src/lib/gameplay/dm-loop/two-pass/runtime.ts:338–345`. Require the relevant resolved check, actor and target on search and direct take. Also check location and access again when taking from a body. `src/lib/loot/bodies.ts:20,40–49` can expose a healthy non-party holder. Allow a legitimate handover explicitly.
- **Money.** With cp available, `statedPayment` plus `statedPaymentCall` proposed spending 2 cp for “I count the two coppers in my purse”, “I paid two coppers yesterday” and putting two coins in one's own pocket in Russian. Compare “I count two coppers into her hand”. Only an unambiguous current transfer should run before narration. See `src/lib/gameplay/dm-loop/stated-payment.ts:25–27,45–65,85–89,116–121`, `src/lib/gameplay/dm-loop/two-pass/runtime.ts:295–296` and `src/lib/gameplay/dm-loop/execute.ts:1800–1805`. This was a parser probe, not a committed wallet test.
- **Retreat.** A failed morale roll without movement counted as a flight, and an actual move off the field without such a roll counted as zero flights. `src/lib/fight/hooks.ts:435–442,622` counts intended responses including hiding. `src/lib/gameplay/dm-loop/execute.ts:2715–2722` records an exit. Count exits once per actor. Keep hiding, surrender, attempted retreat and actual escape distinct. The scripted wipe in `docs/runs/fight-feel-1-report.md:169` and the unfinished live run in `docs/runs/merge-round-4-report.md:98` are different results.

### Screens, pictures and world

- **First descent.** The statement in `docs/runs/fix-from-flags-1-report.md:27` needs qualification. For a fresh mine under the split, `dietOf({})` gave both roles the dungeon tool. Explicit `dietPage: "P6"` gave it to neither. See `src/lib/gameplay/dm-loop/diet/flags.ts:25,36,54`, `src/lib/gameplay/dm-loop/diet/tools.ts:21,31,40` and `src/lib/live2d/dungeon/context-part.ts:15–26`. Preserve named experiment presets. In regular play provide a way to start the first level and record the actual tool list and accepted calls. Availability alone cannot explain what happened in a past session.
- **Object visibility.** At the mine entrance the public view and memory included the fixture rope and an explicitly unplaced synthetic snare. The DM's sight text omitted both. `src/lib/live2d/dungeon/level.ts:147` collapses omitted and false. Compare `src/lib/live2d/dungeon/words.ts:64`, `src/lib/live2d/dungeon/explore.ts:89`, `src/lib/live2d/dungeon/view.ts:97–99`. Share a visibility rule, version ambiguous old props carefully and keep unplaced foes hidden.
- **Picture quote.** One hero and one present NPC on an empty board gave image estimates of 87,550 vs 127,550 microdollars when presence was omitted vs supplied. No job submitted. Compare `src/components/registry/frames-switch.tsx:146–147,165`, `src/lib/server/media/pictures-service.ts:689–700,725–732` and `src/lib/visual-frame/pictures.ts:551–559`. Use one server quote with subject IDs, model, revision and ceiling. Re-quote any expansion. Reserve before asynchronous reads and test two tabs.
- **Audio.** Resolve two synthetic buffer loads in reverse order. The older selection can replace the new one. Stopping during load also allowed a late start. Use a per-channel request counter invalidated on stop, checked after decoding. See `src/lib/audio/web-player.ts:132–150,188–194` and `src/components/registry/music-player.tsx:150–179`. Tested with a fake audio context.
- **Navigation, code trace.** The breadcrumb updates the tier but the mounted zoom reads `start` only during initialization. Its level callback is not connected back. Drive the zoom target from a breadcrumb command and commit the settled tier to the page without remounting the renderer. Test three tier clicks, wheel back and compare title, selected breadcrumb and canvas. See `src/components/live2d/live2d-screen.tsx:232,271,315–318`, `src/components/live2d/world/world-level.tsx:108` and `src/components/live2d/world/world-zoom.tsx:49–55,166`.
- **World build, code trace.** `src/lib/world/server/job.ts:128–133` can publish a sheet after failures writing its canon or private pages. It writes both before the final version check. Stage all three against the same generation, activate together, and inject a failed page write and a late superseded job. Keep town research playback separate. `src/lib/ui/preview/town-player.tsx:10–12` already shares the renderer without needing research agents in a play turn.

## Scope and repeatability

The app and planner trees were indexed separately, including 1,102 files under `src`, 122 SQL migrations and 153 planner stage files. A local play-6 export was reconciled against the GitHub tree. Source, tests and migrations matched the reviewed Git blobs after line-ending normalization. This was a cross-system review with selected end-to-end paths, not a line-by-line certification of every module. `docs/MODELS.md` and `docs/THIRD_PARTY.md` were on the app revision. Reviewed stored synthetic Story, map, place and die images. The [wide Story capture](../fix-from-flags-1/f2-story-2560-after.jpg) still shows the old card. I judged the die from the [separate final card](../fix-from-flags-1/f9-f10-card-after.jpg). No new browser, WebGL or paid vision evaluation.

Reproduction on Node 24.24.0 used the repository's scripted models, disposable PGlite and local package copies. Remove every `APP_*` and `*_KEY` from the child environment and use a clean checkout without local app credentials. Initial runs hit missing local packages and Windows line endings. The final unchanged-source selections passed 297/297 and 196/196, with no skips. The two smoke checks also passed with zero actual charges. Their stub data does not establish the quality of generated worlds. For an exported tree the smoke runner requires `SOURCE_COMMIT.txt` containing its source SHA.

```sh
node --test --test-concurrency=4 tests/fix-from-flags-1-*.test.mjs tests/dm-arch-two-pass.test.mjs tests/dm-prompt-diet-1-*.test.mjs tests/dungeon-1*.test.mjs tests/fight-feel-1*.test.mjs tests/leveling-1*.test.mjs tests/loot-1.test.mjs tests/merge-round-*.test.mjs tests/play-4-fixes-2-rewind.test.mjs tests/world-1-*.test.mjs tests/check-turn-1*.test.mjs tests/stage4-dossier.test.mjs
node --test --test-concurrency=3 tests/phase35-memory.test.mjs tests/wave1-memory.test.mjs tests/wave1-rulesets.test.mjs tests/wave4-commerce.test.mjs tests/world-lab-continuation-*.test.mjs tests/picture-composer-1.test.mjs tests/music-stage.test.mjs tests/media-frame-closed-world.test.mjs tests/visual-frame-sql-lifecycle.test.mjs tests/adventure-loot-*.test.mjs tests/wave1-world*.test.mjs tests/merge-play-2-gl.test.mjs tests/live2d-ui.test.mjs tests/maps-2-tokens.test.mjs tests/town-seed-1*.test.mjs
node --experimental-transform-types scripts/researcher-smoke.mjs --mode company
node --experimental-transform-types scripts/researcher-smoke.mjs --mode solo
```

I did not run the full suite, typecheck, lint or production build. This host had no pnpm on PATH and the local dependency set lacked the locked unpdf package. The branch changes documents only.
