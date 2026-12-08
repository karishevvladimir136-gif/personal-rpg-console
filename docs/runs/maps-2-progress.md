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
