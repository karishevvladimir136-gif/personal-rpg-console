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
