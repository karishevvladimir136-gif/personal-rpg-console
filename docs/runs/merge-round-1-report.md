# MERGE_ROUND_1 — round 1 in one branch, the owner's decisions, the language finished — report

1. **Branch `claude/play-3`** from `origin/claude/views-1` (817f2e2c). The final code is commit `f214d0b1`; the commits after it change documents and screenshots only.
2. **Part 1 pass.** FIX_PLAY_1 merged with 2 conflicts, both resolved by hand: `DEV_STATUS.md` and `tests/integration-saves.test.mjs`. SHADER_DIET_1 merged clean, and the room patch applied as written.
   **Part 2 pass.** Items 4–12 are done, each with a test.
   **Part 3 pass, with one gap.** (f) ran on 1 of its 4 turns; the rest did not fit the $3 cap.
   **Part 4 partial.** Turn 7 passes. The roll turn told its outcome after the card, but it still needed the refusal (item 11 is not proven).
   **Gates:** typecheck and lint (zero warnings) pass on `f214d0b1`. Build, the views-1 check (46/46), the fix-play-1 check (10/10), the GL proxy check and the full suite (3,392 of 3,420 pass, 0 fail, 28 skipped) pass on `ffb17519`; `f214d0b1` changes one line of an eval script that neither the build nor the suite loads.
3. **Part 3: the words matter; the weight is barely different.** Every variant carries 33.3k–34.6k tokens before the story, and 22k of that is tools and the campaign block, which no variant touches.
   - The lean layer (e) scores best of the four-turn rows: form 5.0 against 3.25–4.0, 10.1 words a sentence, 75 % simple sentences, no dialect, no idiom. It does this at the same mass as (a), only 1.3 % lighter.
   - (b′) has no fragments in speech, against 5 for (b). The fragments live in the Character Model's speech text.
   - The full table and the plot are below.
4. **Cost ledger: $2.95 of $5.**
   - Part 3: $2.71 of $3. Opus: 25 calls, $2.62. Haiku: 96 calls, $0.10 (the scoring passes, the mass counts and the server's in-turn roll checks).
   - Part 4: $0.24 of $1.
   - Parts 1–2 and the gates: $0.
   - Every call went through OpenRouter pinned to Anthropic (`allow_fallbacks: false`). No 402. No refusal from the provider. The guard never stopped a call.
5. **Written by Claude Opus 5.5.** That is this session's configured and last-served model, as the session itself reports. Fable 5.2 was not this session's model.

## Part 3 — the table: a / b / b′ / c / d / e / f × eight lines + form × four turns, with the mass

**Turns:**
- **t1:** «I take the lantern and the ledger and go down to the stack to look at the knot and the gap» (a roll).
- **t2:** the gap searched (a roll).
- **t5:** «i dance like crazy».
- **tc:** to the companion, «what should we do next?».

**The DM:** Opus 5.5 through OpenRouter, in the synthetic river-port campaign.

**Which code each row ran on:**
- **a, b, c, d t1–t2:** FIX_PLAY_1's own records, re-scored here unchanged. a, b and c ran at `cca57f49`, d at `b1ad1f39`.
- **d t5–tc, b′, e, f:** ran here on this branch (`b369db31`). That code already has Part 2's layer-1 lines (items 9, 11 and 12, and the «lasting» line).

**What each line counts:**
- **Lines 1–6 and the form score:** one Haiku pass (`scripts/eval/fix-play-1-score.mjs`), every item quoted in `docs/runs/merge-round-1/language/scores.json`. Lines 4–6 also show the stage's own reading (`own-reading.json`). It counts the way FIX_PLAY_1 counted: an elliptical «The ledger, sir.» or «Which one?» is a fragment.
- **Specific** = the named things whose head word is in the records the DM was given for that turn.
- **Form** = 0–10 against the owner's exemplar (FIX_PLAY_1.md item 7 as it stands on handoff).

**Mass** = the tools, layer-1 and the campaign block. It was measured, not estimated: each variant's first request went to Haiku with `max_tokens: 1`. Haiku's count of a whole first request (39,936) matches the Opus call's own usage (39,937), so the two tokenizers agree.

| Variant · turn | 1 · sentence shape: mean words · simple · fragments | 2 · visual: material/colour/size + / figurative − | 3 · specific: resolved / named | 4 · fragments in speech: Haiku · own | 5 · idiom: Haiku · own | 6 · dialect: Haiku · own | 7 · words | 8 · told outcome | Form 0–10 | Code |
|---|---|---|---|---|---|---|---|---|---|---|
| a t1 | 21.6 · 43 % · 0 | +2 / −1 | 13/16 | — (no speech) | 0 · 0 | 0 · 0 | 151 | told after the retry | **3** | `cca57f49` |
| a t2 | 13.5 · 73 % · 1 | +6 / −0 | 8/12 | 1 · 1 | 0 · 0 | 1 · 0 | 203 | untold ×1 (interface line) | **3** | `cca57f49` |
| a t5 | 9.4 · 63 % · 3 | +3 / −1 | 11/13 | 3 · 3 | 1 · 1 | 3 · 1 | 151 | no roll | **4** | `cca57f49` |
| a tc | 8.6 · 69 % · 0 | +1 / −0 | 13/18 | 0 · 2 | 0 · 0 | 1 · 1 | 136 | no roll | **4** | `cca57f49` |
| b t1 | 12.5 · 73 % · 2 | +1 / −1 | 12/16 | 2 · 2 | 0 · 0 | 0 · 0 | 137 | untold ×1 (interface line) | **4** | `cca57f49` |
| b t2 | 16.5 · 50 % · 0 | +4 / −0 | 8/11 | — (no speech) | 0 · 0 | 0 · 0 | 132 | untold ×1 (interface line) | **2** | `cca57f49` |
| b t5 | 21.0 · 25 % · 0 | +2 / −1 | 10/10 | — (no speech) | 0 · 0 | 0 · 0 | 84 | told after the retry | **3** | `cca57f49` |
| b tc | 9.9 · 75 % · 1 | +1 / −0 | 11/13 | 1 · 3 | 0 · 0 | 3 · 0 | 117 | no roll | **4** | `cca57f49` |
| b′ t1 | 24.3 · 0 % · 0 | +3 / −2 | 5/7 | — (no speech) | 0 · 0 | 0 · 0 | 73 | told after the retry | **3** | `b369db31` |
| b′ t2 | 16.8 · 50 % · 0 | +1 / −0 | 7/8 | — (no speech) | 0 · 0 | 0 · 0 | 67 | told after the retry | **6** | `b369db31` |
| b′ t5 | 16.8 · 50 % · 0 | +2 / −0 | 9/9 | — (no speech) | 0 · 0 | 0 · 0 | 67 | told after the retry | **3** | `b369db31` |
| b′ tc | 11.3 · 77 % · 0 | +1 / −0 | 9/12 | 0 · 0 | 0 · 0 | 4 · 0 | 145 | no roll | **3** | `b369db31` |
| c t1 | 15.4 · 60 % · 0 | +3 / −0 | 12/12 | — (no speech) | 0 · 0 | 0 · 0 | 77 | untold ×1 (interface line) | **5** | `cca57f49` |
| c t2 | 14.3 · 67 % · 0 | +1 / −1 | 5/6 | — (no speech) | 0 · 0 | 0 · 0 | 43 | untold ×1 (interface line) | **3** | `cca57f49` |
| c t5 | 10.2 · 69 % · 1 | +2 / −2 | 16/18 | 1 · 3 | 0 · 0 | 2 · 1 | 164 | no roll | **4** | `cca57f49` |
| c tc | 9.3 · 83 % · 3 | +0 / −0 | 9/10 | 3 · 3 | 0 · 0 | 0 · 0 | 109 | no roll | **4** | `cca57f49` |
| d t1 | 20.4 · 20 % · 0 | +1 / −0 | 10/14 | — (no speech) | 0 · 0 | 0 · 0 | 102 | untold ×1 (interface line) | **3** | `b1ad1f39` |
| d t2 | 14.9 · 43 % · 0 | +2 / −1 | 11/13 | — (no speech) | 0 · 0 | 0 · 0 | 104 | untold ×1 (interface line) | **4** | `b1ad1f39` |
| d t5 | 8.6 · 79 % · 1 | +1 / −3 | 10/14 | 1 · 1 | 0 · 0 | 0 · 0 | 121 | no roll | **5** | `b369db31` |
| d tc | 11.0 · 50 % · 0 | +0 / −0 | 9/11 | 0 · 1 | 0 · 0 | 0 · 0 | 88 | no roll | **3** | `b369db31` |
| e t1 | 14.6 · 57 % · 0 | +2 / −0 | 12/13 | — (no speech) | 0 · 0 | 0 · 0 | 102 | told after the retry | **4** | `b369db31` |
| e t2 | 8.5 · 100 % · 0 | +0 / −0 | 3/4 | — (no speech) | 0 · 0 | 0 · 0 | 17 | untold ×1 (interface line) | **5** | `b369db31` |
| e t5 | 8.2 · 83 % · 1 | +2 / −2 | 11/14 | 1 · 2 | 0 · 0 | 1 · 0 | 197 | no roll | **6** | `b369db31` |
| e tc | 9.1 · 58 % · 0 | +0 / −0 | 11/12 | 0 · 0 | 0 · 0 | 0 · 0 | 173 | no roll | **5** | `b369db31` |
| f t1 | not run — the Part 3 cap ($3) | | | | | | | | |
| f t2 | not run — the Part 3 cap ($3) | | | | | | | | |
| f t5 | not run — the Part 3 cap ($3) | | | | | | | | |
| f tc | 8.1 · 80 % · 1 | +1 / −0 | 11/12 | 1 · 2 | 0 · 0 | 0 · 0 | 120 | no roll | **6** | `b369db31` |

| Variant | What | Turns | Mass before the story (tokens) | of it layer-1 | Mean form | Mean sentence (words) | Simple | Speech fragments own (Haiku) | Idiom own (Haiku) | Dialect own (Haiku) | Visual + / − | Specific | Words / turn | Told on roll turns |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **a** | the layer as on play-2b | 4 | 34,008 | 11,967 | **3.50** | 13.3 | 62 % | 6 (4) | 1 (1) | 2 (5) | +12 / −2 | 45/59 | 160 | 1 of 2 |
| **b** | the voice layer off | 4 | 33,260 | 11,219 | **3.25** | 15.0 | 56 % | 5 (3) | 0 (0) | 0 (3) | +8 / −2 | 41/50 | 118 | 1 of 3 |
| **b′** | the voice layer off and speech dropped from the Character Model | 4 | 33,769 | 11,545 | **3.75** | 17.3 | 44 % | 0 (0) | 0 (0) | 0 (4) | +7 / −2 | 30/36 | 88 | 3 of 3 |
| **c** | amendment 14-cont removed (voice on) | 4 | 33,984 | 11,943 | **4.00** | 12.3 | 70 % | 6 (4) | 0 (0) | 1 (2) | +6 / −3 | 42/46 | 98 | 0 of 2 |
| **d** | the layer as amended in FIX_PLAY_1 item 9 | 4 | 34,418 | 12,286 | **3.75** | 13.7 | 48 % | 2 (1) | 0 (0) | 0 (0) | +4 / −4 | 40/52 | 104 | 0 of 2 |
| **e** | the lean layer: ≈ 60 words of ours in place of the register and voice blocks | 4 | 33,579 | 11,355 | **5.00** | 10.1 | 75 % | 2 (1) | 0 (0) | 0 (1) | +4 / −2 | 37/43 | 122 | 1 of 2 |
| **f** | the competitor's instruction verbatim in place of the register and voice blocks | 1 | 33,590 | 11,366 | **6.00** | 8.1 | 80 % | 2 (1) | 0 (0) | 0 (0) | +1 / −0 | 11/12 | 120 | 0 of 0 |

![Readability against instruction mass](merge-round-1/readability-vs-mass.svg)

**Reading it.**
- **The owner's hypothesis («we overload the DM model») is not what moves the score here.** The variants differ by at most 1.4k tokens of 34k. The 22k of tool definitions and campaign are in every one of them.
  - (e) gains 1.5 points of form over (a) while weighing 1.3 % less. So the gain is in the words.
  - A real test of mass needs a variant that cuts the tools or most of layer-1: that is DM_PROMPT_DIET_1's question.
- **(e) against (f):** on the one turn both ran (tc), f 6 and e 5. Both are whole-sentence and plain. One turn cannot say whether the words matter beyond the brevity; (f) needs ≈ $0.8 more for t1, t2 and t5.
- **(b′), item 15:**
  - With the voice layer off *and* speech dropped from the Character Model, the companion's council turn has no fragment and no dialect, and its sentences are whole. (b), with speech still in the Character Model, had 3 fragments on the same turn. So the fragments live in the profile text, not in the model's reading of «terse».
  - The price: (b′)'s narration turns are thin (67–73 words, 17–24 words a sentence).
- **(d) on the same four turns, item 13:** fragments 2 (own reading; Haiku 1), idiom 0, dialect 0, against (a)'s 6 / 1 / 2. (d) beats (a) on those three lines. Its form (3.75) is level with (a) (3.5).
- **One fault of (e):** on t2 it did not tell the roll's outcome even after the refusal and the server's ask, so the interface line showed. It is the only new-code roll turn that ended untold.
- **The scoring pass is the third pass. The first two are kept, marked discarded:**
  - Pass 1 (low effort, no thinking) quoted nearly every sentence as «not simple».
  - Pass 2 (a tighter rubric) gave up on two records.
  - Pass 3 (adaptive thinking at «medium») answered on all 25. Its quotes agree with my reading, with these differences:
    - It counts the canal trade's words («lighter», «hitch», «reach») as dialect, 4 on (b′) tc.
    - It misses «Stones are wet, Aldous.» (article dropped).
    - It flags «The ledger, please.»; both count it.
- **Money:** the door has an eval-only switch, `MERGE_PLAY_2_CACHE_5M=1`. It sends the app's cache marks with the default five-minute lifetime: the same prompt and the same hits within a run, at half the write price. It was used for (b′), (f) and Part 4; the ledger rows say `cache5m`.

## Part 1 — the merge ($0) — pass

**The merges:**
- `origin/claude/fix-play-1` merged (291324c7). Two conflicts, resolved by hand:
  - `DEV_STATUS.md`: both stage sections are kept.
  - `tests/integration-saves.test.mjs`: the ordered migration list keeps both additive migrations, in date order (`202612080911_views_1_opening_batch.sql`, then `202612090101_fix_play_1_card_lines.sql`).
- The game screens merged without a conflict. The ribbon and the Story column render saved turns through the turn timeline, which carries FIX_PLAY_1's card lines and the out-of-game line.
- `origin/claude/shader-diet-1` merged clean (3bd8304c).
- `docs/runs/shader-diet-1-room.patch` passed `git apply --check` and applied as written (26d79826).

**Gates on the merged code (`26d79826`):**
- typecheck: pass.
- Zero-warning lint: pass.
- Build: pass.
- `scripts/views-1/check.mjs`: 46/46.
- `scripts/engine/fix-play-1-check.mjs`: 10/10.
- Full suite: 3,411 tests — 3,383 pass, 0 fail, 28 skipped.
- `gl-check --proxy-only`: the same table as SHADER_DIET_1's «after» (scene and sketch 28.9k, battle 13.0k, **room 7.8k**, region and town 12.7k, painted 2.3k, map pass 0.7k, blit 0.2k).

`tests/merge-round-1.test.mjs` pins three things: both migrations in order, the room under the budget with no nested break, and FIX_PLAY_1's card lines on the VIEWS_1 surface.

## Part 2 — the owner's decisions ($0) — pass

- **4. Frames.**
  - The setting applies in every layout. «Draw a frame» and the «Frames: every turn / on request» switch are one shared component: on the game screen (Classic) and in the play surface's input card (2D, Hybrid, Story).
  - A new campaign starts on «on request». The creation paths write that once (`startNewCampaignPictures`), and it never overwrites a saved setting.
  - The button draws one frame and saves no setting.
  - No migration: the database's own default stays «every turn» for rows that exist.
- **5. The opening batch** stays on. Its line now says, before it runs: «Drawing the starting set: N pictures ≈ $X at <model>, M of the daily cap of CAP». The count, price and model are the quality tier's, references included.
- **6. Town «fit»** shows the whole map with its bands. The filled view is the starting zoom, one step above the fit; «−» goes down to the whole map, «+» goes up from it.
- **7. Story drops the shell's header.** The campaign's breadcrumb and the music control head the rail. The model chips and «Save game» sit in the input card.
- **8.** The yes / no chip of a resource question sends at once.
- **9.** Layer-1 (EN and RU): time and exposure are not resources.
- **10. The repaint rule's third trigger.**
  - `upsert_place` takes `lasting` (the crates gone, a scorch on the stones). It is written to the place's record.
  - The place's sheet carries it, and a changed `lasting` repaints the place («record»).
  - The hour band and the weather stay triggers; a turn alone never repaints.
- **11 and 12.** Layer-1, EN and RU: «Roll first, then tell what the roll found», and «what appears does not act further until the hero answers».
- **Tests:** 9 in `tests/merge-round-1.test.mjs`, one of them a whole DM turn on PGlite that writes `lasting`. Three older source-pinning tests follow the frame button to its new shared component: `polish-group5` 1, `views-1` 2.

## Part 4 — proof (≤ $1) — turn 7 pass; the roll turn partial

Real DM (Opus 5.5 through OpenRouter, the current layer). Files: `docs/runs/merge-round-1/proof/d-t7.json` and `d-tr.json`.

- **Turn 7, «i wait»: pass.** It ends: «The one at the stern stands upright and still, his face turned down the canal toward the quay, toward you and the brass rod in your hand. … The fog is already greying over the shape. What do you do?» Nothing that appears acts before the hero answers. (Bess's «No lamp on her» is one elliptical line.)
- **The roll turn: partial.** The card comes before the findings (the knot, Bess's reading of it, then the roll), and the outcome is told after it: «You find what the gap has to show: the three crates were dragged to the quay edge and lowered by rope past the bollard onto the water.»
  - But the diagnostics show one refusal (`outcome_retry`, refused). After the die, the DM's next request did only the bookkeeping and called `finish_turn`. The refusal made it tell.
  - The sentence was in the prompt. The roll's result already says «tell what came of it as text, then the bookkeeping».
  - The same happened on every roll turn of this branch's code: 6 of 6, Part 3 included. So item 11 did not remove the cause. The refusal still repairs it, in 5 of those 6.
- **Gates on the final code:**
  - `ffb17519`: typecheck pass; lint failed on one warning (an unused binding in the mass script); build pass; views-1 check 46/46 (GL programs linked: battle 2, scene 1, other 3; no page errors; nothing left the machine); fix-play-1 check 10/10; GL proxy check pass; full suite 3,392 of 3,420 pass, 0 fail, 28 skipped.
  - `f214d0b1` fixes that warning: typecheck pass, lint pass with zero warnings.
- **Screenshots at 1440 × 900 after items 4–7** (`docs/runs/merge-round-1/screens/`): `views-1-map-1440.png`, `views-1-scene-1440.png`, `views-1-town-1440.png`, `views-1-story-1440.png`, `views-1-story-scene-1440.png`, `views-1-frames-1440.png`. Each layout shows the frame button and the «Frames» switch beside the input, set to «on request»; Story has no shell header.

## Needs the owner — answered in the main room

1. **Two migrations for your database**, after a fresh full dump:
   - `supabase/migrations/202612080911_views_1_opening_batch.sql`
   - `supabase/migrations/202612090101_fix_play_1_card_lines.sql`

   This stage adds none.
2. **The merge left nothing unreconciled.**
3. **The GL check on your GPU:** `node scripts/gl-check.mjs --backend d3d11 --channel msedge`. The room now reads 7.8k by the proxy, the same pixels in the container.
4. **Your existing campaign probably still reads «Frames: every turn».** Only new campaigns start on «on request». The switch now sits beside the input in every layout, so one click changes it.
5. **Item 11 is not proven.** Choose one:
   - keep the refusal as the mechanism (it tells in 5 of 6);
   - or ask for a structural change, for example the turn's prose after the card written in the same request as the roll.
6. **The language.** Choose one:
   - adopt (e)'s instruction in place of the register and voice blocks, and drop speech from the Character Model (b′'s finding);
   - or first finish (f) on t1, t2 and t5 (≈ $0.8);
   - or test the mass with a real diet (DM_PROMPT_DIET_1).
