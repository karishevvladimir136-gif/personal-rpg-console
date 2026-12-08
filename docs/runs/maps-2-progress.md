# MAPS_2 — progress

Branch `claude/maps-2` from `origin/claude/play-3` at 26d79826 (MERGE_ROUND_1 Part 1; MERGE_ROUND_1 is still running on
play-3 and its later commits are not merged here — the planner merges after). Every app, build, test and browser process
runs with `APP_*` and `*_KEY` removed; the one paying process gets `OPENROUTER_API_KEY` and `FAL_KEY` by name, the Claude
door set to OpenRouter and the pinned door preload (`provider.order [anthropic]`, `allow_fallbacks: false`, ledger,
$4 guard). Synthetic fixtures only. `docs/runs/merge-round-1-report.md` does not exist yet on play-3.

1. **Baseline on 26d79826.** Typecheck 0 errors, lint 0 warnings.
2. **Part 1 — PINS.** `src/lib/live2d/pins.ts` (the request, the answer, the rule), `locatePins` in `vision.ts` (Haiku 5.5,
   one call per painting), `place-pins.ts` (run once per painting, kept on the painting's own picture row as its review;
   after `paint`, after `adopt`, and `POST /api/place/pins` once for a painting from before the stage). The painted
   Scene (rings, tokens, card «approx.»), the Story rail's thumbnail markers and the Map page's pins read it; the sketch
   and the top-down keep the plan. Proof on 21 paintings (15 ENGINE_2D_3C Greywater over the sketch + 6 coast): $0.0086;
   by eye 109 → 135 of 142 pins on their thing, 5 made worse. Tests `tests/maps-2.test.mjs` (7).
3. **Part 2 — TOKENS.**
   - One additive migration (`202612090201_maps_2_kind_tokens.sql`) adds the picture composition `token`.
   - The combat tool's stat block rows take an optional public `kind`. Without one, the kind is the fighter's name
     without its count.
   - `foe-kinds.ts`: a kind's token is drawn once per campaign at the fast tier, from the kind's record line in the
     campaign's style, and cached by kind (the caption).
   - `queueKindTokens` / `pictures.kinds` (the screen asks once).
   - The autopilot draws the portraits of the people present first; the opening batch draws the others right after
     the party.
   - Fight tokens carry the portraits and kind tokens, cut to a disc.
   - Discs are 40 px on the place from above (the rail's copy is 22–40 px) and 32 px on the Town tab, with the
     companions beside the hero. The walker is not drawn under them.
   - Paid check on PGlite (FLUX.2 [klein] 9B edit, style reference):
     - 3 portraits, present first;
     - 4 kind tokens — the first try drew three people with animal heads; the framing was fixed and the four drawn
       again.
     - $0.242 at fal's page price.
   - Tests: `tests/maps-2-tokens.test.mjs` (8).
4. **Part 3 — SCENE_THINGS.**
   - `finish_turn` takes `inSight`: the things in the hero's sight at the end of the turn that are not records. Each entry
     has a name, a kind (boat | cart | animal | person | object | light), a bearing (`n 200`, or a fight's `cell 7,3`) and
     whether it moves.
   - The server parses each entry. A bad one is dropped with its reason in the receipt; the turn is never refused for it.
   - It is stored on the turn record and shown on the public turn through one additive migration
     (`202612090211_maps_2_things_in_sight.sql`).
   - The DM's rule, in English and Russian: what appears at a threshold is exactly this list. The rule reaches the single
     DM, the writer's ledger and the bookkeeper. The current state shows the last turn's list.
   - MERGE_ROUND_1 item 12's sentence is copied word for word from `claude/play-3`.
   - The place from above draws the latest committed game turn's list on the party's own place
     (`live2d-gl/sight-things.ts`):
     - each bearing is read from the hero's cell, 5 ft a cell;
     - a thing past the grid stands on the edge cell with an arrow and its distance;
     - a boat floats on the place's water when there is some within 3 cells, else on its own patch;
     - a new turn's list replaces the old one.
   - Real DM, turn 7 «i wait» ($0.370): the lighter appears at `n 200` with the two men aboard. The turn stops on the
     figure at the stern looking at the hero, then «What do you do?».
   - The leaving turn ($0.135): the fog closes and the lighter leaves the list. The DM also listed a sound as an object.
   - Tests: `tests/maps-2-sight.test.mjs` (7).
5. **Part 4 — proof.**
   - `scripts/maps-2/check.mjs` runs on the VIEWS_1 preview page with the same stand-in, plus MAPS_2's records:
     - a pins pass with a known answer on the inn's painting;
     - a portrait for every person present;
     - two foe kinds with tokens and one without;
     - the real DM's in-sight lists from Part 3, then a turn with an empty list, then a fight.
   - Result: **24/24** at 1440 × 900, with no page errors, nothing offsite and every request known (the music endpoint is
     answered as «no music»).
   - The check found the lighter's name hidden under the names of the men aboard. Names of things side by side now take
     turns below and above their markers.
   - Two read-only attributes help the check: `data-hotspot-points` on the painted scene and `data-portraits` on the
     fight map.
   - Earlier checks against the same build:
     - VIEWS_1: 46/46;
     - FIX_PLAY_1: 10/10;
     - MERGE_PLAY_2 town: 11/11;
     - MERGE_PLAY_2B: 41/43. The two misses are VIEWS_1's deliberate square in the town and region hover.
   - Gates: typecheck 0 errors, lint 0 warnings, build ok, full suite 3433 tests, 3404 passed, 28 skipped, 1 failed. The failure was the in-sight label at 11 px, under the house's 13 px minimum; it is fixed in 6a50175e, and the 18 test files that read the fight map's code then passed 159/159. Code at 6a50175e (the check and the 13 px fix); the checks re-run on that build: 24/24 and VIEWS_1 46/46.
