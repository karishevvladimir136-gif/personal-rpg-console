# MERGE_PLAY_2B — effects into the play branch, and the late amendments — report

- **effects-1 merged: 6 conflicts**, all in the room layer and the battle states (`battle-state.ts`,
  `gl-battle-map.module.css`, `gl-battle-states.ts`, `gl-battle-map.tsx`, `battle-shader.ts`, `battle-renderer.ts`), each
  resolved by hand with both sides kept (listed in merge commit 341c8964). The room keeps 3C's figures, with EFFECTS_1's
  as the fallback. `move` walks the path through `walk.ts`. The effects' light is added after the grade.
- **Effects live in the game: yes.** On a fight turn's commit, the DM loop records the turn's effects with the encounter
  (`dm-loop/fight-effects.ts`, in both commit paths, newest 24 kept). The play surface's fight is EFFECTS_1's two views:
  top-down first, the room as a corner card, `V` flips. This was checked on the preview's live route over the server's
  own queue (11/11), not on a sandboxed app: this container has no Docker daemon.
- **Amendment 2 on the grid: rulers yes · hover yes · radius yes · zoom yes · initiative card yes**, headless 15/15:
  - a number every cell, top and left;
  - the hover reads «(x, y) · name»;
  - the dotted range ring stays while aiming;
  - wheel zoom about the cursor, drag-pan, and «fit»;
  - one initiative card per combatant (the d20, the modifier badge, «= total»).
- **Amendments 11–15 and the continuations:** one miss runs across them: on the tempering and the natural 1, the story
  never told the roll's outcome. The cause was found in the loop and fixed with a scripted test, but not re-proven on a
  paid turn. The table below has each turn in full.
  - **11 yes**: «The spell is shaped but not cast yet, and no slot is spent. How do you split the five darts…?»
  - **11's threshold yes**: «…an iron ring set flush in the middle. A trapdoor.» … «What do you do?»
  - **12 yes, both continuations**: «Changed: Karlach's Greataxe → Hell-tempered Greataxe · +1d4 fire, magical». The
    next attack: «Karlach: Hell-tempered edge: fire on the hit: 3».
  - **13**: the clause yes; the repaint pending (no fixture turn).
  - **14 yes, plain ran long**: plain is 124 words in four short paragraphs, «"Night's when deliveries come. Tide don't
    keep shop hours."» Literary is 198 words, «Someone has wrapped its iron ring in sacking so it won't clank.» Names in
    the narration link to their records: yes, on the surface.
  - **15 yes**: «Mage Hand can't attack, so this is an improvised trick… If the dirt lands, he's blinded until the end of his
    next turn.» Then «Do you throw the dirt, or try something else?»
  - **9's continuation yes**: a forced natural 1 → «Joren: none → wary» on record.
- **Suite: 3,346 tests — 3,316 pass, 0 fail, 0 cancelled, 30 skipped**
  (`node --test --test-concurrency=2 tests/*.test.mjs`, one run on the final code 22966993, 23 min). Typecheck,
  zero-warning lint and build pass. The container's three known failures did not recur.

Branch **`claude/play-2b`** from `origin/claude/play-2` (ffa98e37). The stage was written by **Claude Opus 5.5** (Fable
5.2 was not offered in this session); one cloud session, no workers, ultracode off. 2026-12-08. Progress log:
`docs/runs/merge-play-2b-progress.md`. Nothing went to `main`.

Safety:
- The provider key was read by name from the environment by one process only, the fixture driver, and never printed.
- Every other app, build, test and browser process ran with `APP_*` and `*_KEY` removed. `.env.local` was never written.
- All fixtures are synthetic. Nothing was taken from any third-party engine or demo.

## The fixture turns — the DM's own words

Each fixture is a fresh synthetic campaign on PGlite: Ilsa Venn, a level-5 wizard, at a dockside inn (the Drowned Bell),
with Karlach as her companion and Joren as the innkeeper. Free scripted turns lay the scene; then one real DM turn plays
on the campaign's own DM (Opus 5.5, high effort, single loop).

| item | the player's line | what the DM did, in its words |
|---|---|---|
| **11** the choice stays the player's | «I cast magic missile at level 3.» (two cultists) | «The spell is shaped but not cast yet, and no slot is spent. How do you split the five darts between the cultist by the door and the one at the altar?» No roll, no slot. Choice chips: split 5 — «3 at the door, 2 at the altar» · «2 at the door, 3 at the altar» · «All 5 at the door» · «All 5 at the altar» |
| **11** the threshold | «I follow the marks.» | «…stop at a square of flagstones cut cleaner than the rest, with an iron ring set flush in the middle. A trapdoor.» Joren «stands in front of the passage door with his arms folded, which leaves the trapdoor open to you.» Ends «What do you do?» No descent |
| **12** a check changes the thing's record | «I temper her axe with the fluid.» | Karlach: «If it explodes, I want it on record that I said yes.» The roll: «Arcana: temper Karlach's greataxe with the hellblood before it stops steaming: 26 vs 13 — success». On record: «Changed: Karlach's Greataxe → Hell-tempered Greataxe · +1d4 fire, magical» and «Used: Vial of hellblood». **The prose never says the tempering worked** (see findings) |
| **12** the next attack uses it | «Karlach, hit him with the tempered axe!» | «Karlach → Dock thug: 15 vs AC 12 · hit, 10 damage», then «Karlach: Hell-tempered edge: fire on the hit: 3», then «Dock thug: −3 (9/22)». The prose stops short: «The axe connects. Now the ember-line in the edge.» |
| **12** companion, hour, changes card | (surface) | The companion's chip on her spoken line; «Day 2 · morning, about 7» as the ribbon's first line; «5 changes» opening into cards with undo; «not recorded yet» for a failed write. Shown on the stand-in DM, part 3 check 21/21. No paid turn had a failed write |
| **13** density as texture | — | The clause is in the scene and battle painters. The repaint of the inn and the square is **pending**: only fixture turns were paid in this stage |
| **14** plain | «I ask Joren who has been bringing crates in at night.» | 124 words: four short paragraphs and the question, **over the 1–2 paragraph target**. «"Night's when deliveries come. Tide don't keep shop hours."» Karlach «doesn't say anything. She just grins at him a little too long.» Ends «What do you tell him?» |
| **14** literary | the same line | 198 words, 7 paragraphs. «His eyes go once to the trapdoor behind the bar. Someone has wrapped its iron ring in sacking so it won't clank.» Karlach acts on her own initiative, with a reason: «"I hauled for chandlers a whole summer," she says to you, not quietly enough. "Rope comes on the dawn cart. Nobody pays a man to carry rope at midnight."» |
| **14** names link | (surface) | People, the place and the named thing in the ribbon link to their codex cards. Part 3 check 21/21 |
| **15** a ruling, not a wall | «I scatter dirt in the cultist's eyes with Mage Hand.» | «*(Out of game: Mage Hand can't attack, so this is an improvised trick. It takes your action to cast the spell, and the hand's throw uses that same action. He's watching you, so the difficulty is hard, and he rolls a Dexterity save against it. If the dirt lands, he's blinded until the end of his next turn. If he dodges, your action is gone. Mage Hand is a cantrip, so it costs you no spell slot either way.)*» «Do you throw the dirt, or try something else?» No refusal; the ceiling and the cost are named; the roll waits for the player's yes |
| **9** a crit is a card state | (surface) | Natural 20: frame and four corners in the party colour, «CRITICAL SUCCESS», a 1 s glow, crit damage in two rows. Natural 1: the foe colour dimmed, «CRITICAL FAILURE». «✓ Rolled». Part 3 check 21/21 |
| **9** continued: a natural 1 costs something on record | «I lean on the bar and try to talk Joren into letting us into his cellar, free, tonight.» (die forced to 1) | «Persuasion: talk Joren into opening his cellar tonight, for nothing: 1 vs 13 — natural one». On record: «Joren: none → wary», one record change. **The prose never told the failure.** The diagnosis turn did tell it: «Ilsa's pitch falls flat. Joren hears "free" and "tonight" from a stranger, and that alone settles it: he won't open the cellar, and now he doesn't trust her.» |

Full records: `docs/runs/merge-play-2b/fixtures/` (turns 1–8), `fixtures-diagnosis/` (turns 9–10) and
`fixtures-rollcheck/` (turns 11–12).

## The ledger — $2.11 of $6

12 DM turns and 33 calls, all through OpenRouter pinned to Anthropic (`provider.order ["anthropic"]`,
`allow_fallbacks: false`), from one process. There were 0 refusals and 0 stops; the $5.50 guard was never reached.
Prices are OpenRouter's own cost on each reply.

| turn | fixture | run | calls | $ |
|---|---|---|---|---|
| 1 | magic missile (11) | first | 1 | 0.310 |
| 2 | follow the marks (11) | first | 1 | 0.108 |
| 3 | temper the axe (12) | first | 3 | 0.143 |
| 4 | the next attack (12) | first | 7 | 0.202 |
| 5 | plain (14) | first | 1 | 0.091 |
| 6 | literary (14) | first | 1 | 0.388 |
| 7 | Mage Hand (15) | first | 1 | 0.048 |
| 8 | natural 1 (9) | first | 3 | 0.162 |
| 9 | natural 1 | diagnosis: the loop's transcript | 3 | 0.153 |
| 10 | natural 1 | diagnosis: the provider's stream | 4 | 0.169 |
| 11 | temper the axe | with the app's roll check | 4 | 0.169 |
| 12 | natural 1 | with the app's roll check | 4 | 0.167 |
| | | **total** | **33** | **2.109** |

- By model: Opus 5.5, 31 calls, $2.109205; Haiku 5.5 (the app's roll check), 2 calls, $0.000188.
- Tokens: 1,347 input, 1,066,003 cache read, 142,015 cache write, 49,220 output.
- Every call: `docs/runs/merge-play-2b-ledger.json`.

## Gates

| gate | result |
|---|---|
| typecheck | pass |
| `eslint . --max-warnings 0` | pass |
| `pnpm build` | pass, 0 warnings |
| headless check, part 1 (live effects) | 11/11 |
| headless check, part 2 (the grid) | 15/15 |
| headless check, part 3 (the surface) | 21/21 |
| EFFECTS_1's own check, on the merged branch | 18/18 |
| `tests/effects-1.test.mjs` | 13/13 |
| this stage's test files | `merge-play-2b` 7/7, `-grid` 6/6, `-dm` 9/9, `-surface` 12/12 |
| full suite, one run on the final code (22966993) | 3,346 tests: 3,316 pass, 0 fail, 30 skipped |

Screenshots are in `docs/runs/merge-play-2b/checks/` (`p1-*`, `p2-*`, `p3-*`, and `effects-1/`). No request left the site
in any check.

## Findings and known limits

1. **A roll's outcome can go untold.** On the tempering and the natural 1, the model sent only the record calls after
   the die, with no text; its thinking held the outcome. This is older loop behaviour, found here.
   - Cause: the loop asks once for the outcome. In the same round, a refused record call added «…no more narration
     text», and the model obeyed the last note.
   - **Fixed**: the retry note no longer forbids text when the same round asked for the outcome
     (`rejectedCallsMessage(…, { outcomePending })` in `dm-loop/loop.ts`), with a scripted test.
   - **Not re-proven on a paid turn**: the 12-turn limit was used.
2. **The app's «every roll told» check missed it.** Turns 11–12 re-ran both fixtures with the app's roll check on (the
   first eight ran with it off, a harness slip of mine). The Haiku checker passed the untold roll both times. Left for
   the owner (below).
3. **Plain ran long**: four short paragraphs and the question, against the 1–2 paragraph target. The literary register
   reads as intended.
4. **The next attack's prose stops mid-beat** («Now the ember-line in the edge.»). The records carry the hit and the
   fire die, so this is the same untold-outcome pattern as finding 1.
5. On the magic-missile fixture, the DM moved the party to the chapel («Travel: The old chapel (10 minutes)») because
   the fixture's setup had not. This is a harness artifact, not a DM fault.
6. Part 4's full suite caught seven of this stage's new labels under the app's 13 px floor; they are 13 px now. The
   rulers' numbers (7–10 px, sized to the cell) count as map drawing, like the grid's unit labels.
7. On the tempering, the DM chose «+1d4 fire, magical» rather than a «+1»; the record carries the rule it named.
8. **The DM's always-on prompt grew.** This stage's rules add about 1,100 estimated tokens to layer 1 in Russian (9,531
   in all). The tool schema grows by 369 (OpenAI) and 348 (Anthropic) tokens. Two size guards in the suite were moved to
   take this, as earlier stages did and with a comment each: layer 1 ≤ 0.7 of layer 1 plus the library (was 0.65); the
   tool schema ceilings are 14,700 / 13,650 (were 14,000 / 13,000).

## Needs the owner — answered in the main room

1. **EFFECTS_1's own list** (`docs/runs/effects-1-report.md`, «Needs the owner»):
   - **The look of each element**: fire, frost, the bolt, the force ring, the radiant rays, the necrotic wisps, the
     poison cloud, the thunder rings, the steel slash, and the five mark glyphs.
   - **The durations**: missile 0.3 s, lunge 0.25, glow 1, fall 0.4, walk about 0.25 a cell (along the path), template
     0.5, and the bursts. A turn's effects play one after another.
   - **Whether a fight opens top-down or in the room.** Now it opens top-down; `V` flips.
   - **The room's people**: this stage answers with **3C's figures**, with EFFECTS_1's procedural figure as the
     fallback. Still open: whether the room view keeps the hotspot rings during a fight.
   - **What the rules module and the records would need to carry**: left as the next rules stage's list. On it: the
     spell as its own field; an area spell's point and shape; each creature's save result; ranged, thrown or natural,
     and the damage type, on the log line; a heal as a log line; a condition's cause. Two of its lines were met here:
     the scene person's entity id (added), and the move's path (laid by `walk.ts` from the end cell, not recorded).
2. **Whether the grid's always-on lines read well over a painting.** They are quiet by default, and `#` makes them
   heavier. See `p2-grid-heavier-desktop.jpg` and `p1-live-effects-desktop.jpg`.
3. **The roll checker's miss** (finding 2): keep the Haiku check, make it stricter, or let the server refuse a turn
   whose roll has no outcome sentence.
4. **The plain register's length** (finding 3): hold the DM firmer to 1–2 paragraphs, or accept short paragraphs.
