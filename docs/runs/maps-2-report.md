# MAPS_2 — pins by the painting, faces on the discs, things in sight — report

- **Branch** `claude/maps-2` from `origin/claude/play-3` at 26d79826 (MERGE_ROUND_1 Part 1). None of play-3's later
  commits are merged; the planner merges after. **Code at 6a50175e**; this report and the status pages sit on top.
- **Parts:**
  - Part 1 (pins): **pass**.
  - Part 2 (tokens): **pass**.
  - Part 3 (things in sight): **pass**.
  - Part 4 (proof): **pass**. The headless check scores 24/24; typecheck, lint, the full suite and the build are listed
    under Part 4.
- **Cost:** ≈ **$0.76 of $4** at the providers' page prices, every OpenRouter call pinned. The door's ledger says $0.635; the
  difference is fal's reference input (see the ledger below).
  - Part 1: $0.0086 of $1.
  - Part 2: $0.242 of $1.5.
  - Part 3: $0.505 of $1.5.
  - Part 4: $0.
- **Model:** this session ran on Opus 5.5. Fable 5.2 was not offered. The DM in Part 3's proofs was Opus 5.5 at high
  effort; the pins pass is Haiku 5.5; the token pictures are FLUX.2 [klein] 9B edit on fal.
- **Top line:** pins now follow the painting (109 → 135 of 142 on their thing). Every disc can carry a face; foes get a
  token per kind. The DM lists what the hero sees, and the place from above draws it until it is gone. Two additive
  migrations wait for the owner.

## Part 1 — pins by the painting

After a painting lands, one Haiku call with the image finds each hotspot by its name and record line. The answer is a
point and a confidence, stored with that painting version; a repaint runs the pass again.

- **The rule:**
  - A thing found with confidence ≥ 0.6 moves to the found point.
  - Anything else keeps its sketch point and says «approx.» in its card.
  - A person standing at a thing moves with it.
  - The owner's own pins never move.
- **Where it shows:** the Scene tab's rings, the Story rail's thumbnail markers and the Map page's pins follow the pass.
  The sketch and the place from above keep the plan.
- **Proof:** 21 paintings ($0.0086 in all, about $0.0004 a painting):
  - 15 synthetic Greywater paintings from ENGINE_2D_3C, over the sketch;
  - 6 coast paintings.
  - The MERGE_PLAY_2 walk paintings have no hotspot records, so they could not be used.

**Contact sheet** — each painting with its pins before (the sketch's) and after (the pass's), and the pass's confidence:

![The pins before and after the pass, on 21 paintings](maps-2/pins-sheet.jpg)

| Pins asked | Found | Moved | Kept (already within 2 %) | Left «approx.» |
|---|---|---|---|---|
| 142 | 141 | 122 | 4 | 16 |

Read by eye on the sheet: **109 of 142 pins on their thing before, 135 after; 5 made worse.** The per-painting counts
are in `docs/runs/maps-2/pins/results.json` and `eye.json`.

## Part 2 — faces on the discs

- **Portraits everywhere:** every disc carries its person's portrait on the place from above, the fight, the Town tab
  and the Story rail.
  - A companion or NPC present with no portrait gets one drawn on demand. The autopilot draws the people present first;
    the opening batch draws the rest right after the party.
- **Foes by kind:** one token picture per foe kind per campaign (constable, dock hand, cutthroat, wolf).
  - It is drawn once at the cheap model, in the campaign's style, from the kind's record line, and cached by kind.
  - A named foe uses the kind's token until a portrait of their own is drawn.
  - The DM can give the kind with the fight's stat block; without one, the kind is the name without its number
    («Dock hand 2» → «dock hand»).
- **The town walker:** its pixel figure is gone wherever discs stand.
- **Sizes:** discs are 32 px on the Town tab and 40 px on the place from above. Rings are in the side's colour; the
  hero's ring is gold.
- **Paid check** ($0.242): 3 portraits and 4 kind tokens.
  - The first try drew three of the four foes as people with animal heads. The framing was fixed and all four drawn
    again; the first try is kept in `docs/runs/maps-2/tokens/try1/`.
- **Migration** `202612090201_maps_2_kind_tokens.sql` (additive) allows the picture composition `token`.

## Part 3 — things in sight

- **The DM's new output:** the DM ends a turn with a list of what is in the hero's sight and not on record. Each entry
  has a name, a kind (boat, cart, animal, person, object, light), a bearing and whether it moves.
  - A bearing is a compass point and feet from the hero («n 200»; north is the far side of the place), or a cell in a
    fight.
  - The threshold rule now says that what appears is exactly this list.
  - The rule is in English and Russian, for the single DM, the writer's ledger and the bookkeeper.
- **Bad entries:** the server drops a bad entry with its reason in the receipt; the turn is never refused for one.
- **The map:** the place from above draws the latest turn's list on the party's own place.
  - Something past the edge stands on the edge with an arrow and its distance.
  - A boat floats on the place's water if there is some within 3 cells, else on a small patch of its own.
  - The next turn's list replaces the last.
- **Migration** `202612090211_maps_2_things_in_sight.sql` (additive) shows the list on the public turn.
- **Proof with the real DM** (2 turns: 4 Opus calls and 1 small Haiku call, $0.505; records in `docs/runs/maps-2/sight/`):
  - **Turn 7, «i wait»** ($0.370):
    - The lighter appears at `n 200`, with the man at its stern and a second man aboard.
    - The turn stops on the man at the stern who «hasn't looked away. What do you do?».
  - **The leaving turn, «I keep still and watch what they do.»** ($0.135, 3 calls: a roll and one `finish_turn` the server sent back once):
    - The fog closes and the lighter leaves the list.
    - The lightermen's skiff at the bollard joins the list.
- **Findings:**
  - The DM listed «sound of a pole knocking, moving away up the reach» as an object. A sound now gets a marker on the
    map (a question for the owner below).
  - MERGE_ROUND_1's item 12 sentence is copied word for word from `claude/play-3`, so the merge should be clean there.
  - The FIX_PLAY_1 language harness's «look» setup step fails on this branch, as it does on play-3 before this stage.
    This stage's proof script answers that step with its outcome instead.

## Part 4 — proof

- **The new check** `scripts/maps-2/check.mjs`: **24/24** at 1440 × 900. It runs on the VIEWS_1 preview page; every
  request is answered from synthetic records and nothing leaves the machine. It checks:
  - **pins:** a pass with a known answer on the inn's painting:
    - every surely-found thing stands on the answer's point, in the Scene tab and on the Story rail's thumbnail;
    - one unsure thing and one not found keep the sketch's point and say «approx.»;
  - **portrait discs** on the place from above, the Scene tab, the Town tab, the Story rail and the fight;
  - **foe-kind tokens:** both dock hands and the constable on their kinds' tokens; the cutthroat, with no token yet,
    keeps its figure and is asked for once;
  - **the town:** no walker figure, discs 32 px;
  - **things in sight:** the real DM's turn-7 list on the place from above, with the lighter on its own water at the top
    edge, 200 ft. After the leaving turn the lighter is gone; a turn with an empty list draws nothing.
- **One defect found and fixed:** the lighter's name was hidden under the names of the men aboard. Names of things side
  by side now take turns below and above their markers.
- **Earlier checks against the same build:**
  - VIEWS_1: 46/46. It sees 3 requests to the music endpoint, which arrived after VIEWS_1.
  - FIX_PLAY_1: 10/10.
  - MERGE_PLAY_2 town: 11/11.
  - MERGE_PLAY_2B: 41/43. The two misses expect the town and region hover to show no square, but VIEWS_1 Part 5
    (16adebea) added the square at the owner's request. The old check is out of date; nothing is broken.
- **Gates on the final code:**
  - typecheck: 0 errors;
  - lint: 0 warnings;
  - full suite: 3433 tests, 3404 passed, 28 skipped, 1 failed. The failure was the in-sight label at 11 px, under the house's 13 px minimum; it is fixed in 6a50175e, and the 18 test files that read the fight map's code then passed 159/159;
  - build: ok.
- **Screenshots** in `docs/runs/maps-2/check/`:
  - the scene with pins;
  - the map with things in sight, and after the beat;
  - the town;
  - the Story layout;
  - the fight.
- **Seen in the fight screenshot, not changed (older code):**
  - The initiative strip's portrait circles peek out from behind the view tabs in the 2D layout.
  - Constable Harl and Corwin Hale both carry the initials «CH».

## Cost ledger

`docs/runs/maps-2/ledger.jsonl` has every paid call (37 rows), cleaned to time, door, model, status, tokens and dollars.
Every OpenRouter call was pinned (`order [anthropic]`, `allow_fallbacks: false`). There were no 402s and no refusals.

| Part | Calls | Door's ledger | At page price |
|---|---|---|---|
| 1 — pins (Haiku 5.5, vision) | 21 | $0.0086 | $0.0086 |
| 2 — tokens (FLUX.2 [klein] 9B edit, fal) | 11 pictures | $0.121 | **$0.242** |
| 3 — things in sight (Opus 5.5, high) | 4 + 1 Haiku (the DM's side call) | $0.505 | $0.505 |
| 4 — proof | 0 | $0 | $0 |
| **Total** | | $0.635 | **≈ $0.76** of $4 |

The door prices a klein edit at $0.011 a picture. fal's page price for an edit with a reference picture is about
$0.022, so this report counts the page price.

## Merge notes for the planner

- **Play-3's later commits** also raise the tool schema's size. The size ceiling lines in `tests/stage4-dossier.test.mjs`
  (raised here to 15 200 / 14 100) may conflict; keep the higher of the two.
- **Item 12's sentence** is identical on both branches.
- **`docs/runs/merge-round-1-report.md`** did not exist on play-3 when the stage started.

## Needs the owner

1. **Apply two new migrations** at the next start. Both are additive and change no old records:
   - `202612090201_maps_2_kind_tokens.sql` (the token picture);
   - `202612090211_maps_2_things_in_sight.sql` (the list on the public turn).
2. **A sound with a direction:** the DM listed a pole knocking up the reach as an object, so it gets a marker on the
   map. Keep that, or should the list hold only things the hero can see?
3. **Kind tokens cost about $0.022 a kind** and are drawn only while the pictures autopilot is on with fal. Is that the
   right switch?
4. **The pins pass costs about $0.0004 a painting** and runs once after every painting and repaint. Is that OK?
5. **Please look at the fight and the place from above on your own computer.** The headless check draws the GL screens
   in software.
6. **MERGE_PLAY_2B's screen check** still expects the hover with no square. Update it, or retire those two lines.
7. **The FIX_PLAY_1 language harness** fails at its «look» step on play-3, before this stage too. It needs a fix in its
   own stage.
