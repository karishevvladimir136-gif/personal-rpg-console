# PLAY_4_FIXES_2 — the frame made as honest as the story: what the model player found in 39 turns

PLAYTEST_MODEL_1 (play-4, 12-08/09; `docs/runs/playtest-model-1-report.md`, read whole by the planner): a model
played 39 turns of a synthetic river-port campaign through the app's own loop. Its verdict: «**The storytelling earns
trust, and the interface spends it.**» It praised the tone, the clues worked out by watching, people who want things,
its habits honoured, a failed roll that moved the scene, a rewind taken cleanly. Its complaints were the frame — and
the owner (12-08 23:49) said «всё давай, да». This stage fixes the frame before the owner's own game in the mine.
Everything here is small; the point is that each fault is pinned by a test that reads the player's case.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), **on `claude/play-4` itself
from 1e0bb61c** (the planner's migration rename; the playtest may still be adding run records under `docs/runs/` —
they do not touch code). Report `docs/runs/play-4-fixes-2-report.md`; progress `-progress.md`. English, briefly.
Nothing to `main`; no force-push. **Ceiling $2** (Part 3's four live turns through OpenRouter pinned,
`allow_fallbacks: false`); keys by name, never printed; every process with `APP_*` and `*_KEY` removed except the one
that calls; `.env.local` never written; synthetic fixtures only; migrations additive only. LOOT_1 runs on its own
branch beside this stage and touches `src/lib/loot/`, the dungeon plan, the town seed and the stat blocks — stay out
of those; this stage's files are the sheet's derivation, saves/rewind, the journal, the party panel, the check card,
the lean layer's one line, the wizard's companion field.

## Part 1 — the state panels tell the truth ($0)
1. **Armour class.** Two faults: the hero draft stores studded leather's base 12 as a *bonus* (AC 26 on the sheet); after
   the DM's correction the derived AC drops the Defence fighting style (14, not 15). Fix the derivation (armour base +
   Dex cap + style + shield, by the rules module), a test with the player's sheet: 15. A correction the DM announces out
   of game must change the record it names, or the DM is told it did not.
2. **A rewind goes through the saves.** The player's «take it back» was honoured in the story, but the place clock
   stayed at «day 2, 00:31» through an evening of day 1, the long rest was counted from it, the journal kept the
   undone road, and the undone farm scene came back word for word at noon. Fix: an out-of-game rewind loads the
   turn's save (PLAY_4_LANDING_1's saves carry the 2D rows and the dungeon; the clock, the journal and the log are
   part of the save) and tells the DM in one line what was undone, so the scene is not replayed from its memory.
   Test: rewind on a synthetic turn 20 → clock, journal, log and places as at turn 19.
3. **The journal is complete.** Duplicates («Pay the Patient Ann's Mooring» / «The Unpaid Mooring Fee»; the ledger
   twice), a silent cap of ten, quotes cut mid-line, an update filed under the wrong thread, an entry removed with no
   line in Changes. Fix: no cap on the list (fold with a «+N» marker the player can open), a merge rule for threads
   with the same subject (the journal seed's thread matcher, WIZARD_POLISH_1), quotes whole, a card line when an
   entry is merged or removed. Tests from the player's five cases.
4. **The purse on the screen.** A campaign about money and the player never saw its coin. Fix: the party panel shows
   the purse (the records' money), and every spend or gain is a card line with the balance after it; a payment the
   player states («two pennies, now») is honoured as paid, not recorded as a debt — the server applies it before the
   DM narrates. Test with the player's turn 26 and 34.
5. **The map's people and the Place line.** People in the scene (Nell, Pell, the poleman) were missing from the map's
   list while standing there; the Place line did not follow the hero; a moored lighter and the mist were tagged
   «moving»; bearings jumped while nobody moved. Fix in MAPS_2's things-in-sight: a person the DM names in the scene
   is in sight; the Place line follows `move_party`; `moving` only for what the DM said moves; the bearing of a thing
   that did not move does not change. Tests from turns 5, 12–16.
6. **The companion's numbers from the wizard.** Dunne's HP/AC/attack in the hero text never reached his record (an
   NPC with 8 HP). Fix: a companion field in the wizard's hero step (name, role, the numbers or «as the DM sees fit»),
   written to the companion's sheet.

## Part 2 — the check card and the layer's two lines ($0)
7. **The number on the card in 5e campaigns.** Our ladder's «hard» is DC 13; a 5e player reads «hard» as 20 — the
   player asked for the number six times. The owner (12-08 18:0x, on F&F's card): show it. Fix: in a campaign whose
   system is 5e the Ask card and the outcome card show the DC number (the «hidden DCs» setting becomes the
   exception, off by default for 5e); the difficulty words stay beside it. And strip the hidden DC's number from the
   public payload where the setting hides it (the report's item 9).
8. **One rule for darkness.** A flat +2 on one check and advantage on the next for the same dark. Fix: the rules
   module decides (5e: disadvantage to the seeker in darkness; advantage to the hider — never a flat bonus unless
   the sheet gives one), the DM's bonuses from the fiction cannot stand in for a condition the module knows.
9. **The layer's two lines** (the lean layer, EN and RU, a few words each): *a move that costs more than a scene of
   time, or breaks something the hero said or promised, is asked in one line before it is made* (the player's first
   change; an empty or garbled turn is asked, not waited); *the narration addresses the hero in the second person
   throughout* (the voice slid from «you» to «Wenna» on turn 4 and stayed). Re-score the four language turns once
   ($0.6) so the form holds.
10. **The speech fragments came back at length** — 1.7 a turn over 39 turns against 0 over 4 in round 2 — and dialect
    1.1 a turn. Not fixed here: measured. Write the per-turn counts from the tally against the turn's prompt size and
    the story's length (`mass.json`'s way), one chart, so DM_PROMPT_DIET_1 starts from the curve, not a guess.

## Part 3 — proof (≤ $2)
11. Four live DM turns on the playtest's own campaign (the sandbox keeps it; `player-conversation.json`): a spend with
    the balance on the card; a rewind through the save with the clock right; a check with the DC number; a big move
    asked before made. Screenshots. The full suite and every stage check of PLAY_4_LANDING_1's Part 5 on the final
    commit; the thirteen migrations listed in order (with the planner's rename: `202612090200_maps_2_kind_tokens.sql`).

## Part 4 — the report
12. The five lines; each fault with its test; the fragments curve; «Needs the owner» — then stop.

## Launch prompt
Read `docs/stages/PLAY_4_FIXES_2.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `docs/runs/playtest-model-1-report.md`
and its `playtest-model-1/side-file.md` and `closing-feedback.md` on `origin/claude/play-4`, whole. Work on
`claude/play-4` from 1e0bb61c — no new branch; stay out of `src/lib/loot/`, the dungeon plan, the town seed and the
stat blocks (LOOT_1 edits them beside you). Parts 1–4 in order, each fault pinned by a test from the player's case;
ceiling $2; keys by name, never printed; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures
only; nothing to main, no force-push. Write `docs/runs/play-4-fixes-2-report.md`; «Needs the owner» at the end — then
stop.
