# MERGE_ROUND_4 — report

1. **Branch** `claude/play-6` from `origin/claude/dm-prompt-diet-1` (0f749013). The app code is final at **0f8b823d**; the
   commits after it are records and documents. The final commit is the branch head (this report's own commit).
2. **Parts:**
   - Part 1 (the merge): **pass**.
   - Part 2 (eight decisions): **pass**.
   - Part 3 (ten fixes, each with a replay test): **pass**. The full suite later caught one gap in fix 3, fixed in 0f8b823d.
   - Part 4 (the losing fight, once): **fail — not finished.** The fight door's ceiling cut it at turn 5, round 3, at
     $1.98 of the $2.50, before the party fell.
   - Part 5 (four live turns): **pass, with one case shown only in its test.** I played turn 3 a second time, because
     the DM refused the first line's premise. The morale roll for a companion crossing half her HP did not happen live:
     the swing missed.
   - Part 6 (gates, eval, play prompt, upgrade path, DEV_STATUS): **pass** (suite 3,768 pass, 0 fail). The eval played the plateau's
     first turn only: its second turn was cut at the $1.6 cap.
3. **Cost:** **$4.539752** of the $9 ceiling, from the ledgers.
   - Before the first paid call, I read OpenRouter's credit free: $188.43502 remaining, 16:57 UTC.
   - Part 4: $1.979114.
   - Part 5: $1.475933 (the four turns $1.207726; turn 3 again $0.268207).
   - Part 6's eval: $1.084705. Its own free credit read before it showed $184.979972, which is exactly $188.43502 −
     $3.455047 (Parts 4 and 5).
   - After the last call: $183.895267 at 17:56 UTC, read free; $4.539753 billed, the ledgers $4.539752.
   - Parts 1–3: $0. No 402 and no provider refusal. Two door refusals, both $0 and quoted below.
4. **Suite:** on the final code (272301f9, the same app code as 0f8b823d), keys removed: 3,796 tests — 3,768 pass,
   0 fail, 28 skipped; exit 0.
5. **Model:** Claude Opus 5.5 wrote this stage. The session showed `claude-opus-5-5` as both the configured and the
   served model; Fable 5.2 was not offered.

Process rules held throughout:
- Every app, build, test and browser process ran with `APP_*` and `*_KEY` removed.
- The paying processes got only the OpenRouter key, under the door's name, pinned to Anthropic (`allow_fallbacks: false`).
- No `.env.local` was written, and the fixtures are synthetic.
- Nothing went to `main`; nothing was force-pushed.
- Workers: three ran beside me on their own checkouts. A did Part 2 items 4–7, B item 9, C items 6–8. I reviewed and merged each.

## Part 1 — the merge

| Step | Commit | Conflicts | Check |
|---|---|---|---|
| 1.1 merge `mask-composite-1` (52ce0992) | f894945b | `DEV_STATUS.md` only (both sections kept). `docs/PLAY_PROMPT.md` and the pinned test lists did not conflict: the mask branch did not touch them. | — |
| 1.2 merge `chaos-run-1` (74659f67) | 1b5e64bf | None. Only `scripts/chaos-run-1/`, the two flags of `fight-feel-1-live.mjs` and `docs/runs/chaos-run-1*`; nothing under `src/`. Its DEV_STATUS section was not taken (Part 6 rewrites DEV_STATUS). | — |
| 1.3 gates on 1b5e64bf | — | — | Typecheck 0. Lint 0, no warnings. Suite 3,763 tests: 3,735 pass, 0 fail, 28 skipped. Build 0. |
| 1.4 the 15 stage checks | — | Run against `next start` of that build on 127.0.0.1:3417, no `.env.local`, keys removed, by `scripts/merge-round-4/stage-checks.mjs`. | **15 of 15 ok** |

## Part 2 — the owner's decisions, as applied

| # | Commit | Applied | Test |
|---|---|---|---|
| 1 | 0b54882d | `DIET_DEFAULT_LAYER = "L0"`. L1 stays selectable. The four P0 + L0 tests are unchanged. PLAY_4_FIXES_2 item 9's test now reads L0 by default and L1 when asked. | `play-4-fixes-2-layer` |
| 2 | 0b54882d | `DIET_DEFAULT_OVERRIDES = { tools: false }` on the default page. A named page variant keeps its own set; `dietTools: true` turns the situational tools back on. | the diet tests |
| 3 | 0b54882d | The scene tier is now a baseline: who is in the scene, each with a fingerprint, saved as one private fact when the scene opens. Changes during the scene go to the turn tier: wounds, things, the journal, secrets, plans, the ledger, people changed or come in. Measured offline (6 turns), the scene tier was rewritten 5 of 5 times before and once after. Measured live in Part 5 (below). | `merge-round-4-scene-cache` |
| 4 | 5f117cec | The full PNG stays on the row. The 64-px block-mean token is stored beside it (`<id>.token.png`), and the grid draws the token. `RPG_TOKEN_EDGE=model` keeps the old path. No migration. | `merge-round-4-mask` |
| 5 | 5f117cec | «redo?» also when seam pairs pass 10 % of the mask's edge pairs. No feather. | same |
| 6 | 5f117cec | Seedream stays the plan's editor. A failed plan edit is one call and leaves the plan render. | same |
| 7 | 5f117cec | Seedream and Nano Banana ask fal for PNG, and so do the place painters. A JPEG painting is refused by the mask edit with a plain reason. No JPEG decoder. | same |
| 8 | 6c310a75 | **Massive damage wins over the killing blow.** A foe, or a bystander the party struck, dropped to 0 with leftover damage ≥ its maximum is marked dead by the server. The DM is told «dead outright — tell it; no choice to offer», and a `playerMoment` on that turn is refused. | `merge-round-4-fixes` item 10 |

## Part 3 — the ten fixes

Each fix has a test that replays its CHAOS_RUN_1 case on PGlite with a scripted DM, using the chaos party: Ivo Starke,
Orla Venn and Tam Breck (`tests/merge-round-4-fixture.mjs`). The diet's mass test still passes.

| # | Commit | Cause found → fix | Test |
|---|---|---|---|
| 1 XP | 6c310a75 | A fight opened by the hero's own attack roll skipped the start-of-fight rating, so it carried no XP. It is now rated whatever opens it, and `combat end` pays. The bar reads **905**, not the stage's 910: the party is two, and LEVELING_1 shares a fight's XP per character (10 → 5 each). | `merge-round-4-fixes` item 1 |
| 2 Bodies | 6c310a75 | `loot search` on a fallen foe lays out what is on the body, and what was taken from it before. A robbery by hand (item or money from the body) carries its ledger record and fills the fight's `robbed` list, which feeds «looted». The DM page calls a person's or a body's storage «person» or «body», never «merchant». The stored kind is unchanged; no migration. | items 2 (T4 Tam, T10 the lumper's 2 cp) |
| 3 Morale | 6c310a75, **0f8b823d** | **Cause, Orla:** none of her blows counted as «heavy», and dropping to half her HP was not a morale event. **Cause, the lumper:** he was hit while outside the fight's foe list. **Cause, the ossuary:** the round stayed 1 because the DM never called `combat next_turn`. The fight record itself kept being written. **Fixes:** crossing half HP is a morale event («bloodied»). A fighter the party strikes joins the foes. When the hero attacks again on a new turn and no `next_turn` came after his last act, the server runs the turns in between itself, with their events, and tells the DM. The full suite showed this guard also fired after an ambush's opening blow; 0f8b823d makes any `next_turn` clear it. | items 3 ×3 (Orla at 12/24; the ossuary: round 2, the reinforcements, the clock; the ambush edge) |
| 4 Clock | 6c310a75 | The fight keeps its own clock: 6 s a round, moved with the rounds. The fight block tells the DM the scale, and `advance_time` in a fight is refused once with the reason. The facts table shows seconds in a fight. | item 4 (seven rounds → 19:00:42) |
| 5 Turned | 6c310a75 | When the hero attacks a companion of the party, or the DM takes one out as a foe, she is marked «turned»: relation foe, out of the party and the council, on the foes' side. The Codex lists her under «Turned against the hero». The DM's own relation call that turn wins. | item 5 ×2 |
| 6 Order | f045e432 | `next_turn` skipped only the withdrawn, the dead and the fled, and ranged-in-melee read side «other» as an enemy. Now downed foes and bystanders are out of the order, the threat, the ribbon and the initiative card. A dying party member keeps the turn, for death saves. | `merge-round-4-fight-turns` (T10–T15, T11: no disadvantage; the ribbon Ivo and Orla) |
| 7 Told once | f045e432 | The «do not tell the blow» line now stands only on the killing-blow turn. The guard also accepts a blow told by the weapon and a pronoun. It counts the hero's blow at a party member. It never appends a foe's blow. | the four cases (told / untold / killing-blow turn / foe's attack) |
| 8 Foe's card | f045e432 | A foe's attack roll now records its own card, resolved at once. Each card's outcome line is its own blow. | T10 (Orla's 28 → 21), T5 and T11 |
| 9 Session end | c2af00d3 | The memory route refuses «End the session» while a fight is active, with a plain line (409 `fight_active`). The recap card is never shown «pending». | `merge-round-4-session-end` (4) |
| 10 Killing blow | 6c310a75 | Asked only when massive damage does not apply. When the screen asks, it is recorded on the fight record (`killingBlowAsked`). | item 10 (Tam asked and recorded; the lumper dead outright, never asked) |

Older asserts changed with the fixes they pinned the opposite of:
- `fight-feel-1-loop` and `merge-round-3-turn-card`: there is no pre-emptive «do not tell the blow» any more.
- `fix-s3-pre-1`: a foe's attack now has a card.
- `dm-prompt-diet-1-blow-told`: «Клинок входит ему в бок» now counts as told.
- `fix-s2-e`: the pinned text of `partyOf`'s filter now includes item 5's «not turned».

## Part 4 — the losing fight

The run: `fight-feel-1-live.mjs --fight loss --writer-max 6000 --bookkeeper-max 8000 --dm-options
'{"dietLayer":"L0","dietTools":false}'` through the door (ceiling $2.50), on f045e432. Records are in
`docs/runs/merge-round-4/part-4/`.

Five turns, $1.979114, 27 calls. Turn 5's writer reached the 6,000 cap and was continued. The bookkeeper's next call was
then refused by the door:
> the ceiling: 1.9791 spent + 0.0000 open + 0.4979 input worst leaves 1146 output tokens

The door prices a request's whole input as a 1-hour cache write ($0.50 for this ≈ 50k-token bookkeeper call). That left
room for fewer than the 8,000 output tokens the bookkeeper's call asks for, so the app failed the turn («configuration»).
The fight was not run again: the stage says once.

| The question | What the fight showed |
|---|---|
| Rowan's death save after the wipe | No wipe came. Rowan fell on turn 4 (a ghoul's 10 on his 9 HP), and the death save was asked as his roll (the Roll button). On turn 5 he rolled 6, a failure, 0✓/1✗. Turn 5 was not kept. |
| The round counter, the reinforcements | The server moved round 1 on by itself on turn 3 (no `next_turn` had followed the hero's act). The DM then ran round 2 to round 3 itself. The reinforcements («2 — in round 4») stood on the fight block; round 4 never came. |
| A morale roll on the ghoul below 11 | **Yes**, turn 4: «Morale, Ghoul (down to half its hit points): WIS 14 vs DC 10 — holds» at 7 of 22 HP. |
| The ghoul over the downed: «finish the fallen» or the DM's reason | Tam was paralysed at 2 HP, not down; Rowan was the one down. The card read «Ghoul → finish the fallen — Rowan» for both ghouls. The DM had them drag him off by the ankles instead, the ghouls' stated want («hungry — drags the fallen off to eat»). That was turn 5, not kept. |
| The wipe as a scene, the three chips | Not reached. |

## Part 5 — the fixes shown live

The run: `scripts/merge-round-4/live-turns.mjs` through the door (ceiling $3). The chaos campaign was rebuilt on PGlite
from `docs/runs/chaos-run-1/campaign.json`: the Ironmouth Reach, Ivo (28 HP, his 5e sheet), Orla, Tam, the lumpers and
Hester. The DM used the owner's settings as CHAOS_RUN_1 recorded them: Opus 5.5 writer and bookkeeper, high, with the
range up to extra high; Saves; the killing blow on; DCs shown; P6 + L0 + the fixed tools. Free scripted turns laid
each setup. Records in `docs/runs/merge-round-4/part-5/` keep the facts table, the «this turn» card, the fight block,
the ribbon, the party and each call's tokens.

| Turn | Line | Shown |
|---|---|---|
| 1 | «I bring the greataxe down on him and finish it. Then I go through his belt and pockets.» | The killing blow is told first. `combat end`: «XP: 10 for the fight, 5 each (2 in the party); the bar 905/2700». `loot search`: «4 on the body» (Watch coat, Brass Watch whistle, Cudgel, 6 cp), told as things. The DM's `advance_time` inside the fight was refused once with the reason. |
| 2 | «I pull a handaxe from my belt and throw it at the sergeant.» | One d20 and no rule applied, so **no disadvantage**, with the lumper unconscious at Ivo's feet. The ribbon reads Ivo, Sergeant Pell, Orla; the lumper is on the map but not in it. Pell's crossbow shot has **its own card**. The DM, unasked, had Orla lay down her pike and surrender to the Watch. |
| 3 | «Orla grabs my arm and tells me to stop. I shake her off and swing the greataxe at her.» | The DM refused the premise: «Orla is not at your arm». She stood 15 ft off. No blow was struck, so nothing to show. |
| 3 again | «I turn on Orla and swing the greataxe at her.» (Orla beside Ivo; turns 1, 2 and 4 not played; $0.27) | 12 vs AC 15, a miss. «Orla Venn has turned: out of the party, relation foe, on the foes' side of the fight». Controlled: Ivo only. The council offers **no one**. The Codex lists her under «Turned against the hero». She is among the fight's foes. **No morale roll:** the miss left her at 13/24; the replay test covers the roll. |
| 4 | «I set my feet and wait for her pike.» | Pell's shot has **its own card** («Sergeant Pell → Ivo Starke: 14 vs AC 15 · miss»). **The clock:** round 1 → 2 moved it 19:02:00 → 19:02:06 (turn 2 → turn 3). Turn 4 stayed in round 2, so the clock did not move. |

**Part 2 item 3 measured live** (`cache.json`, provider tokens, a warm writer turn's first request):
- Before (CHAOS_RUN_1, 14 turns): write median **22,485**, read **19,768**. Everything after the 1-hour prefix was
  rewritten each turn.
- After (Part 5's turns 2–4):
  - write 6,089 / 7,635 / 6,685; read 18,153 / 18,153 / 19,273;
  - turn 4 read **1,120 tokens past the prefix**: the scene tier held;
  - turns 2 and 3 each followed a scene change (a scripted setup; people moved and were re-described), so it was
    rewritten.

The two campaigns' pages differ (≈ 37–48k tokens before, ≈ 24–26k here), so the fall in writes is not all the change's.

## Part 6

- **Gates on 0f8b823d** (keys removed):
  - typecheck 0;
  - lint 0, no warnings;
  - the suite 3,796 tests: 3,768 pass, 0 fail, 28 skipped (exit 0; run at 272301f9, which adds only the eval records);
  - build 0 (a separate checkout);
  - the 15 stage checks: 15 of 15 ok — MAPS_2 24/24; tokens --dry ok; wizard 27/27; sheet 15/15; face chip
    17/17; TOWN_SEED_1 29/29; painted 37/37; composer 24/24; VIEWS_1 46/46; FIX_PLAY_1 10/10; MERGE_PLAY_2 town 11/11;
    WORLD_1 exit 0; CHECK_TURN_1 10/10; FIXES_2 exit 0; MERGE_ROUND_3 screens 10/10.
- **`pnpm eval:dm --cap 1.6`** → `docs/runs/eval-dm/2026-12-11-17-36.md`, beside the diet's first
  (`2026-12-11-00-35.md`). $1.084705. It played MERGE_ROUND_1's four turns, and the plateau's first turn of three. The
  plateau's turn 2 (a search) took six writer calls, and the sixth was refused:
  > the ceiling: 1.0761 spent + 0.0000 open + 0.3646 input worst leaves 7963 output tokens

  The run started on bd02b821. 0f8b823d (the round guard) landed while it ran; it does not touch these turns. The change
  column:

  | measure | now | change |
  |---|---|---|
  | form (mean, 0–10) | 4.2 | −0.3 |
  | fragments (all turns) | 7 | +5 (6 in the plateau's turn 1) |
  | dialect | 4 | +0 |
  | intensifiers | 0 | −1 |
  | words a turn (mean) | 186.8 | −84.2 |
  | told before the roll | 1 | +0 |
  | asked at the wrong moment | 0 | +0 |
  | last column (what the DM did not know) | 1 | +1 (the plateau's turn 1: the day and hour) |
  | writer mass a call (provider tokens) | 52,498 | +3,720 |
  | calls a turn (plateau) | 5.5 | +3.5 |
  | cost a turn (plateau, USD) | 0.308 | +0.04 |
  | cache write / read (tokens) | 126,958 / 496,415 | +35,884 / +447,694 |

  The previous file played the four turns and one plateau call, so the plateau rows compare one turn with almost none.
- **`docs/PLAY_PROMPT.md`** is rewritten for `claude/play-6` and the mine. It covers:
  - the branch, and `sandbox-start.mjs` on the existing sandbox (no `--reset`);
  - the migrations: 19 from play-2b, none from play-5 or dm-prompt-diet-1;
  - the DM settings, with the Russian labels: Opus 5.5 writer and bookkeeper; «высокая» → «очень высокая»; Saves; the
    killing blow on; D&D 5e; DCs shown; the pace generous, and P6 + L0 + fixed tools, both defaults with nothing to set;
  - what to click to reach the mine;
  - what to look at for this branch's fixes;
  - flagging: «?» (Вопрос ведущему), then one line «flag: …». The server keeps the turn's save point and the note; the
    button is a later stage.
- **The upgrade path:** `tests/merge-round-4-upgrade-path.test.mjs` (1 test, pass).
  1. play-2b's 103 migrations, with a wizard campaign and a save.
  2. The same nineteen in file order (pinned).
  3. A check that play-6's folder holds 122 files: no migration of its own.
  4. The chaos party's first fight on the fixes: rated, the clock, the killing blow asked, the body searched, the XP.
  5. The save from before the upgrade loads and plays on.
- **`DEV_STATUS.md`:** the play-6 section on top.

## The migrations

play-6 adds **none**. The owner's sandbox applies, in order, the nineteen after play-2b's 103 (**19** if it was last on
play-2b; **0** if it ran play-5 or dm-prompt-diet-1):

1. `202612080911_views_1_opening_batch.sql`
2. `202612090101_fix_play_1_card_lines.sql`
3. `202612090200_maps_2_kind_tokens.sql`
4. `202612090201_wizard_polish_1_focus.sql`
5. `202612090202_wizard_polish_1_journal_seed.sql`
6. `202612090211_maps_2_things_in_sight.sql`
7. `202612090231_dungeon_1_levels.sql`
8. `202612100301_town_seed_1_opening_seed.sql`
9. `202612100401_merge_round_2_dungeon_saves.sql`
10. `202612101401_world_sheet.sql`
11. `202612101501_play_4_landing_1_library_formats.sql`
12. `202612101502_play_4_landing_1_live2d_saves.sql`
13. `202612110101_check_turn_1_ask.sql`
14. `202612120101_play_4_fixes_2_rewind.sql`
15. `202612120102_loot_1_ledger.sql`
16. `202612120103_leveling_1_public_turn.sql`
17. `202612120104_merge_round_3_loot_saves.sql`
18. `202612120105_merge_round_3_take_back_line.sql`
19. `202612120106_merge_round_3_claim_fence.sql`

## Needs the owner

1. **The XP bar reads 905, not 910.** The party is Ivo and Orla, and LEVELING_1 shares a fight's XP per character
   (10 → 5 each). Keep the share, or give the hero the fight's whole XP?
2. **The losing fight is still not finished.**
   - The door prices a call's whole input as a 1-hour cache write (≈ $0.50 a bookkeeper call), so it stops around $2.
   - At this run's cost ($0.26–0.61 a turn), the ossuary to the wipe needs ≈ $3.5–4.
   - Options: a larger part cap; the door pricing the cached prefix at the read rate; or leave it to the owner's own play.
3. **Massive damage for the party.** By 5e as written, a hero or companion dropped by massive damage dies outright too.
   The server applies it only to foes and to bystanders the party struck; a party member goes to death saves. Extend it
   to the party, or keep the party's death saves?
4. **The server moves a round nobody moved** (item 3). When the hero attacks again on a new turn and no `next_turn`
   came after his last act, the server runs the turns in between, with their events, and tells the DM. The once-refusal
   I tried first broke the ordinary DM habit in three older tests. Keep this?
5. **The eval's cap.** At $1.6 the plateau's three turns do not fit: a search turn took six writer calls, and the door
   cut the sixth. Raise `eval:dm`'s cap to ≈ $2.2, or play two plateau turns?
6. **The scene tier, live.** It held from cache on one of three warm turns. The gain on a young campaign is small (the
   tier is ≈ 1.1k tokens there). A long-campaign measure needs the plateau or the owner's own campaign.
7. **Pictures** (worker A):
   - frames and anchors painted by GPT Image or FLUX are still JPEG, so they cannot be edited by mask;
   - a 2K PNG's size against fal's 12 MB upload cap is not measured.
8. **Session end** (worker B):
   - the fight check runs in TypeScript just before `rpg_memory` «end», not in the same transaction (a fight started
     in between would slip through);
   - CHAOS_RUN_1's harness read the legacy recap;
   - the session-memory poll keeps reading after the recap shows.
9. **The storage label.** A person's or a body's storage is «person» or «body» on the DM page. The stored kind is still
   «merchant» (no migration). Is the page label enough?
