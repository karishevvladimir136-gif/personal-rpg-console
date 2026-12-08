# SHADER_DIET_2 — progress

Branch `claude/shader-diet-2` from `origin/claude/play-3` at 26d79826 (the room patch applied). Ceiling $0; every
process run with `APP_*` and `*_KEY` removed; `.env.local` never read or written.

## Part 1 — the scene in passes (done)
- `passes.ts` (new): a chain of small programs linked beside the page (link-guard), state between passes in four
  RGBA32UI textures holding the floats' own bits; `chainPlan` (three state sets, the base kept), shared by the
  renderer and gl-check.
- `scene-shader.ts`: (b) and its sketch are 13 passes — ground (the floor's/wall's material and noise), base,
  the things (openings; objects; seven shape families), the figures (the things resolved, the material evaluated once),
  the light/weather/palette. (a) is one small program as before.
- The things passes are one loop (props × taps), no loop inside another, no material.
- Container readback (SwiftShader): scene `7d312edf`, sketch `5d5fa1d6`, painting `bea5e412` — all = stored.
- Proxy per pass: 1.8k–5.1k tokens (was one program of 28.9k).

## Part 2 — the battle, the room and the region to the budget (done)
- The battle in 4 passes (ground, light, tokens, effects), the room in 3 (effects 1–4, effects 5–8, figures), the
  region and the town in 4 (land, two families of the places' things, marks). Largest pass 4.7k tokens.
- The named cuts, each one noise in one octave loop, bit-exact: the burst with lightning's jag (`effects-glsl.ts`), the
  battle's field with the boulder (`battle-shader.ts`), the region's land with its water, moor tone and town grain
  (`region-shader.ts`). Each change was checked to move the hash when its own weight is nudged (the frames reach it).
- The proxy recalibrated on the owner's D3D11 table: the fit (battle, region, town × 2) within 0.73–1.13; 2 s ≈ 5.9k
  tokens; «≤» below 12.7k (an upper bound); «not modelled» for a heavy table nest or a nested break (flags the
  measured scene and room only).
- Container readback: every program = stored.

## Part 3 — proof (done in the container; the owner's run pending)
- `gl-check --png <folder>`: per program a contact sheet (before | after | diff mask per frame, then each pass), the
  count of pixels over 8/255, `sheets.md`.
- `--compare origin/claude/play-3`: same pixels on all nine programs; 0 pixels over 8/255 (0 differ at all).
- Typecheck, lint, suite, build: see the report.
