# MERGE_PLAY_2 — the DM worker's notes (step 3 + amendment 10 + the wizard race)

Branch: the worker's worktree, from `claude/play-2` @ 1c8a93e6. No paid call, no `.env.local`, no sandbox. Every command
ran through `scratchpad/bin/clean.sh` (no `APP_*` / `*_KEY` in the environment).

## What changed (files)

- `src/lib/ui/campaign-view.ts` — `hourWords`, `worldClock(…, { hour })`, `foldChanges`.
- `src/components/registry/shell.tsx`, `party-screen.tsx` — the status line passes `{ hour: true }`.
- `src/components/registry/turn-aftermath.tsx` — the change list goes through `foldChanges`.
- `src/lib/gameplay/dm-loop/difficulty.ts` (new) — the ladder as one table + `DIFFICULTY_RULE` (en/ru).
- `src/lib/gameplay/dm-loop/execute.ts` — the ladder re-exported from the table; the hero-side chips (`ours`, `sideOurs`,
  `heldCount`, `arrivalLine`); split / empty modify silent; `questFact` (journal line with its fact); `placeThings`
  (upsert_place `things`); `spotlightPresence` (finish_turn's spotlight → present).
- `src/lib/gameplay/dm-loop/receipt-text.ts` — `newFact`, `chip.itemHere`, `chip.itemStored`, `chip.itemCount`, `chip.questUpdated(…, fact)`.
- `src/lib/gameplay/dm-loop/presentation.ts` — `dropRestatedRollAside`; applied in `loop.ts` and `two-pass/runtime.ts`.
- `src/lib/gameplay/dm-loop/roles.ts`, `roles-ru.ts` — `MERGE_PLAY_2_RULES(_RU)` close the players' rules (hour, ladder rule,
  out of game, length); `MAP_RECORDS(_RU)` in the single DM's role and the bookkeeper's; the writer's ledger lines for
  places / people; the ladder text interpolated from the table (also `tools.ts`).
- `src/lib/gameplay/dm-loop/tools.ts` — roll description and `difficulty` enum from the table; upsert_place `things`.
- `src/lib/gameplay/dm-loop/place-things.ts` (new) — `placeThingChanges`, `featureForThing`, `sheetWithThings`, `linkSheetPeople`.
- `src/lib/gameplay/dm-loop/loop.ts`, `two-pass/runtime.ts` — `afterCommit` gets `thingChanges`.
- `src/lib/server/gameplay-service.ts` — `afterCommit` schedules `scheduleThingStates`.
- `src/lib/live2d/server/thing-schedule.ts` (new), `scenes.ts` (`applyThingStates`) — the new sheet revision.
- `src/lib/gameplay/dm-loop/prep-slots.ts` (`prepProcessState`), `src/lib/server/hidden-layer-prep.ts` — one prep state per process.
- `src/lib/live2d/server/region.ts` (`ensureRegionPrep`), `service.ts` (action `region.prep`).
- `src/lib/live2d/server/vision.ts` — `buildSheet` ties a named person present on record to the sheet (`linkSheetPeople`).
- `src/lib/live2d/engine/lifecycle.ts` — only `sheetLayout` (reads the rough place).
- Outside my list, tiny (said so): `src/lib/live2d/contracts.ts` (optional `SheetFeature.place` + `parseSheetPlace`),
  `src/lib/live2d/scene.ts` (two prompt lines + the JSON template's `place`), `src/lib/live2d/client.ts` (the
  `"region.prep"` member of `Live2dAction`), `src/components/adventures/worlds.tsx` (the picker — the race's root is there).
- `src/components/bootstrap/world-list.ts` (new) — `worldListView`.
- `tests/merge-play-2-dm.test.mjs` (new).

## The items

1. **The hour** — done. `worldClock(m, lang, rests, { hour: true })` → «Day 2 · morning, about 7» / «День 2 · утро, около
   7» (nearest hour, 12-hour face, noon / midnight by name; never minutes — polish group 6 holds); `{ hour: "light" }` →
   «…, by the light, about 7». Shell header and Party plate pass `{ hour: true }`. DM line: «The hour is part of the story…
   by the light («by the light, about seven»). About the hour, never minutes.» (both languages; the DM already sees
   `day 2 07:10`). The default without the option is unchanged (old tests keep their strings).
2. **The change list without noise** — done. Server: another person's gain / exchange / payment / receipt / spend / change
   makes no line (`ours`: the hero, a party member, the party's storage); a thing the holder already had (by name) is
   «Dagger: 1 → 2», never «Gained» (and the DM's receipt says «already had … if this is the same thing, nothing new was
   gained»); `split` is silent; `modify` speaks only for a new name, properties/category/rarity, or a reason in words; a
   pile «here» is «Here: X», a holding says its own name (no more «In the camp» for those). Screen: `foldChanges` nets a
   thing got and given up in the same turn (it leaves the list) and counts a repeated line «(×2)».
3. **Journal lines say what changed** — done. `questFact`: the description's new sentences, «done: …» / «next: …» for arc
   steps, «now “title”»; the chip «Journal: “Anwen on the list” — The new moon is six nights off, five at worst.». The bare
   «updated» stays only when nothing reads, and then the DM's receipt says «no new fact in words: write it into
   description». DM / bookkeeper line: a journal update writes the new fact into its description.
4. **Out of game only when the prose did not carry it** — done (prompt line + a narrow guard). Line: «A roll's outcome is
   told once, in the story, never again in brackets; a failure is told once… never count the calls that needed no roll
   («none of the four»), never correct what the player did not say». Guard `dropRestatedRollAside`: a CLOSING «(Out of game:
   …)» / «(Вне игры: …)» line that names a roll outcome AND says it restates («said plainly», «in the paragraph», «сказано
   прямо», …) is dropped from the saved narration (both runtimes). Only at the end, so the chips' text positions stay true;
   a reroll offer stays. The live stream still showed it (the guard acts at commit). Session 3's «failed roll narrated
   twice» is covered by the line («a failure is told once — the next paragraph moves on»).
5. **The DC ladder** — done. `difficulty.ts` is the one table (`DIFFICULTY_LADDER` moved there; `execute.ts` re-exports it,
   the old test still sees the same object): the roll tool's description and enum, the DM's and the writer's dice
   paragraphs (both languages) interpolate it. `DIFFICULTY_RULE`: «very easy — no roll at all; easy 8 … nearly_impossible 19.
   A check with a person who can notice or answer the attempt — the man under the floor… — is hard at least; normal is for
   an unwatched task…». No `very_easy` enum value was added (it would change the card's labels and the turn contracts; very
   easy means no roll here).
6. **The length reminder** — done. «Get to what is new. Do not re-describe what the hero just did or said; open on the
   world's answer and move to what changed.» (both languages, both roles).
7. **(a) places a scene names → `known`** — done as a prompt line (`MAP_RECORDS`, single DM + bookkeeper; the writer's
   ledger «places — entered, seen or learned of (every place the scene names that the hero could go to)»). No deterministic
   extraction from prose (not cheap or safe); the measure is the next walk-through's count of known places.
8. **(b) who is present** — done. `finish_turn`'s `spotlight` (the people in focus) marks them present: npc / companion,
   not dead, not marked `present false` this turn, not on a turn the party moved. Receipt `markedPresent: [names]`. Plus the
   line «a person on record who is on the spot now is marked present… otherwise the player cannot talk to them on the map».
9. **(c) one hidden-layer prep in flight** — done. Cause: the slot was module state; a Next server loads one copy of a
   server module per route bundle, so each copy had its own slot. `prepProcessState()` keeps `running`, `failedAt`, `known`,
   `waited`, `arcRunning` on `globalThis` under `Symbol.for("rpg.hiddenLayerPrep.v1")`; the test imports the module twice
   (two copies) and sees one slot. No DB «in flight» record exists to check, and none was added (one home server process).
10. **(d) a feature change → a new sheet revision** — done. upsert_place gains `things: [{ name, state }]` (state from the
   sheet's own `FEATURE_STATES`); the receipt carries them; `afterCommit({ thingChanges })` → `scheduleThingStates` (after the
   response) → `applyThingStates`: the place's stored sheet, the feature the words name (stems, so Russian endings match),
   the new state, `saveScene(source: "model")` → the store keeps the painting and sets `draft` → the lifecycle reads
   `changed`. An owner-set state stays; a place with no sheet yet is left alone; an unknown thing is skipped. No paid call.
   Limitation: the DM does not see the sheet's labels in its context, so it names the thing in its own words.
11. **(e) the sheet writer's rough place and people** — done. The sheet prompt asks `place: "<left|middle|right>,
   <back|middle|front>"` per thing and `"people": []` when nobody is there; `SheetFeature.place` is parsed (optional,
   older sheets unchanged); `sheetLayout` puts a placed thing there (a way out on its edge, several side by side) and lays
   out the rest as before. A person the writer names without the id is tied to the person present on record by name
   (`buildSheet` → `linkSheetPeople`). Not done: making a NEW entity for a name with no record — the DM's records are the
   authority on people; with (b) the people the DM puts in focus are present and arrive in the sheet writer's list with ids.
12. **(f) the region prep when a map first needs it** — done server-side: action `region.prep` (`ensureRegionPrep`): the
   prep alone (one DM text call, no picture), only when the region has places the prep lacks; one in flight per campaign +
   region and each set of missing places asked once per process. **The lead wires the call** (see below).
13. **The wizard's «Loading Worlds…»** — done at the root: the picker's list and its wait come from what it holds —
   `worldListView(own, given, reading)`: a list given after mount is used, and a read cancelled for it never holds the wait
   (`worlds.tsx` uses it; `onBusy` too, so «Next» is not held). Regression test on the pure view + the picker's wiring.

## Tests

`tests/merge-play-2-dm.test.mjs` — 13 tests, 13 pass (one plays two scripted turns on PGlite: chips, journal fact, presence,
thing changes). Focused runs, all green: the stage files (dm-layer-2, engine-2d-0/1/2/3a/3b/3c, two-hands-1, fix-s2-f2,
wave1-qa-boundaries) 102/102; the older tests that read the files changed here (dm-fake-model, dm-model-adapters,
fix-s3-pre-2, multi-hero-1-app, polish3-split, stage4-dossier, fix-s3-accept-a, fix-s3-pre-4, fix-s4-run-1-roll,
fix-s4-run-1-table, polish-group1/2/6, stage5-ui, fix-s4-run-1-start, p0c-onboarding-ui, adventure-media-preview,
fix-s2-c-ui, fix-s2-b) 198/198; the DM loop runs (fix-s4-run-1-pending, dm-arch-two-pass, dm-loop-play,
findings-s3-batches, dm-loop-runtime, fix-s2-a1, fix-s2-d, live2d-fights) 88/88; engine-town-0 + this file 24/24;
prep-slots, game-player-2, fix-s3-pre-3 28/28. One old assertion changed (outside my file, said so): `tests/prep-slots.test.mjs`
read `const running = createPrepSlots();` in hidden-layer-prep.ts — it now reads the process-wide
`const { running, failedAt, known, waited, arcRunning } = prepProcessState();` (the slot is still taken at schedule time).
`pnpm typecheck` clean; `eslint --max-warnings 0` on every changed file clean. Not run: build, the full suite (the lead's chain).

## For the lead

- **The surface's clock**: wherever the play surface draws a status line, call `worldClock(minutes, lang, restRecords, { hour: true })`
  (`{ hour: "light" }` if the campaign has no clocks — nothing records that today, so `true` is the default).
- **`foldChanges`**: if the surface shows the turn's changes itself (not through `turn-aftermath.tsx`), run the list through it.
- **`region.prep`**: when the surface's region map (or the look-ahead) finds the region's `prep` missing or lacking a known
  place, send `live2dAction "region.prep"` with `{ anchorId }` once (same body as `region.draw`); the answer is
  `queued | existing | running | empty`; the board's next read carries the prep (kinds, routes).
- `paint-place.ts` (media, not mine) uses `buildSheet`, so it gets the rough places and the linked people with no change.
- The things → sheet path needs the place to have a stored sheet; a check in the next paid walk-through: break a barrel
  in the story and see the surface go `changed` → patch.
