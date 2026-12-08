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
