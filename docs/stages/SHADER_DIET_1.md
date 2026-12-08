# SHADER_DIET_1 — every GL program links in under two seconds on D3D11

The owner's first real game (2026-12-07, an RTX 5070, Edge) was the first time the engine met a real GPU, and its
default backend on Windows, D3D11, did not link the composed-scene program at all: his local session's bisect
(`claude/play-2b-hotfix`, f528635e, the numbers in its notes and in `docs/stages/PLAY_2_FIX_LIST.md` section A) found
the D3D11 compiler inlining `drawShape` into `drawProp` ~76 times — the whole program not linked in 1500 s, one
`drawProp` with `drawShape` over 900 s, without it 58 s, with a simplified material 6.6 s. **The other programs are
slow too: the battle 26–41 s, the region 37–47 s, the battle room 39 s** — all under 2 s on Vulkan. The show runs on
Windows laptops; D3D11 is what they will use. The hotfix made the link non-blocking (a text line after 10 s). This
stage makes the programs link fast.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/shader-diet-1` from `origin/claude/play-2b-hotfix`** (f528635e). **This stage edits only
`src/lib/live2d-gl/*-shader.ts`, `src/lib/live2d-gl/glsl.ts`, `src/lib/live2d-gl/shapes-glsl.ts`, `src/lib/live2d-gl/effects-glsl.ts` and their tests, plus
one new check script** — VIEWS_1 runs in parallel on the renderers, the lifecycle and the surface, and the two merge
after. Report `docs/runs/shader-diet-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no
force-push; no rewriting pushed commits. **Ceiling $0** — no paid model calls; every app, build, test and browser
process with `APP_*` and `*_KEY` removed; `.env.local` never written; nothing from any third-party engine.

## Part 1 — the measure, before anything moves
1. A script `scripts/gl-check.mjs` (Playwright, the pre-installed Chromium) that links every program the engine has —
   the composed scene, the sketch, the battle top-down, the battle room, the region, the town — and reports per
   program: link time, the shader's source size, and a pixel readback of one frame (a hash and three sampled pixels)
   against a stored expectation. It runs on SwiftShader in the container and on a real backend when given
   `--backend d3d11 | vulkan | gl` (the flags Chromium takes: `--use-angle=…`; the report states which backend actually
   ran — the hotfix found `--use-angle=gl` falling back to WARP, so the script reads `chrome://gpu`'s active backend
   and refuses to report a backend it did not get). The owner runs it on his machine before and after; the container
   numbers are not the proof.
2. The baseline table from the container and from the hotfix's numbers.

## Part 2 — the diet, program by program
3. **Props and figures**: the cause is a material/shape function expanded at every call. Make it one call: the shape
   and material as data — a small lookup texture (shape id → the rows the function needs) or a `switch` with the per-
   case work hoisted out — so `drawProp` and `drawFigure` call one body each; the loops over `uProp`/`uFig` keep their
   constant bounds. The procedural look (ENGINE_2D_1 figures, 3C props) must not change: the pixel readback holds.
4. **Passes instead of one program** where a program still exceeds the budget: the base (floor, walls, sky) → a
   texture; things (props, figures) → a second pass over it; light/weather/grade → a third; the effects pass as it
   is (EFFECTS_1). Each pass small enough to link in < 2 s on D3D11 by the size proxy (the container cannot measure
   D3D11; the proxy is the expanded-source size, calibrated on the hotfix's table: 6.6 s ≈ the simplified material).
5. The battle, room and region programs get the same treatment; the sketch program (flat, no light) should already be
   under budget — confirm.
6. No visual change: the readback hashes before and after match on every program in the container; where a hash must
   change (a pass boundary rounds differently), the three sampled pixels are within 2/255 and the report says so.

## Part 3 — proof
7. The script's table before/after in the container; the full suite; typecheck; zero-warning lint. The report's first
   line names the budget for the owner's run: **every program < 2 s on D3D11 on the RTX 5070** — the owner runs
   `scripts/gl-check.mjs --backend d3d11` and sends the table to the planner's room; the stage is closed by that
   table, not by the container's.

## What the report holds
The five lines at the top; the before/after table (program × source size × link time × readback); what moved into
passes and what became data; the model that wrote the stage. «Needs the owner — answered in the main room»: the D3D11
table from his machine; any program the proxy could not bring under budget without a visual change.

## Launch prompt
Read `docs/stages/SHADER_DIET_1.md`, `docs/stages/PLAY_2_FIX_LIST.md` (section A) and `docs/CLOUD.md` on
`origin/claude/handoff`; the hotfix's commits on `origin/claude/play-2b-hotfix` and its notes line for Bug 6 in
`docs/runs/play-2-owner-notes.md` on `origin/claude/play-2-owner-notes` if it exists. Branch `claude/shader-diet-1` from
`origin/claude/play-2b-hotfix`. Only the shader files, `glsl.ts`, `shapes-glsl.ts`, `effects-glsl.ts`, their tests and the new check
script. Parts 1–3 in order; ceiling $0; every process with `APP_*` and `*_KEY` removed. Write
`docs/runs/shader-diet-1-report.md` with the table; the «Needs the owner» list at the end — then stop.
