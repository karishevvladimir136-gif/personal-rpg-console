# MERGE_PLAY_2B — progress log

Branch `claude/play-2b` from `origin/claude/play-2` (ffa98e37). `docs/runs/merge-play-2-report.md` is present and holds
no `{{…}}` placeholder, so the stage goes ahead. Session model: Opus 5.5 (Fable 5.2 was not offered).

## Part 1 — `effects-1` merged ($0) — pushed 341c8964
- `git merge origin/claude/effects-1`: six files conflicted (battle-state.ts, gl-battle-map.module.css,
  gl-battle-states.ts, gl-battle-map.tsx, battle-shader.ts, battle-renderer.ts); each resolved by hand, both sides kept.
  The full list is in the merge commit.
- The room keeps 3C's figures. `EngineScenePerson.entityId` was added; the room's people are matched by record
  (`room-people.ts`). On a composed scene, 3C draws the figures and the room layer draws only the effects and the poses
  the scene lacks. EFFECTS_1's own figures are the fallback.
- `move` plays through `walk.ts`: along the path, 0.25 s a cell, eased.
- The effects pass runs after the grade.
- The recorder (`dm-loop/fight-effects.ts`) runs before the commit in both commit paths; the queue is kept in the
  encounter's `public_field`, newest 24. The surface hosts the two views.
- No Docker daemon in this container (starting one was refused), so no sandbox. The live path is checked on
  `/preview/live2d/effects?set=live`: the ford's two committed turns, built by the surface's own builders. 11/11.
  `two-hands-1-check.mjs` gained the fight-with-effects steps for a sandbox run.
- Gate: typecheck ✓, zero-warning lint ✓, stage files 148/148, EFFECTS_1's own check 18/18.

## Part 2 — EFFECTS_1 amendment 2, on the grid ($0)
- `cell-address.ts`: compass words, the move line («Bren moves 4 cells north-east to (7, 3)», which the combat tool now
  writes as the party's line), and the address parser. The bridge's `acceptIntent` takes «go to (7, 3)» as that cell's
  legal move; the surface and the preview mark the cell the box names.
- The grid is always on in battle (quiet lines); `#` makes them heavier. Two older pins (3B, MERGE_PLAY_2 decision 2)
  were updated, with a comment saying they are superseded.
- The range radius is dotted (about three dots a cell) and held while aiming; the template still draws under the
  pointer on a spell.
- Rulers: an 18 px margin on the top and left with a number every cell; the canvas sits inside the margin. They follow
  the zoom.
- The hover reads «(x, y) · name». The name keeps its own `hover-name` span, so EFFECTS_1's check is unchanged.
- The zoom gains an always-present «fit» button. The region and town maps already had the hover name and zoom; they
  gain a test hook.
- The initiative card (`initiative-cards.ts`, `initiative-card.tsx`): from the record — totals from combat start,
  die and modifier from a recorded initiative roll, else the sheet's Dexterity; no number the record lacks. It shows in
  the ribbon on the turn that opened the fight; folded, the turn-order row stays. Reduced motion: no roll-in.
- Tests `tests/merge-play-2b-grid.test.mjs` 6/6; headless check part 2 15/15.
