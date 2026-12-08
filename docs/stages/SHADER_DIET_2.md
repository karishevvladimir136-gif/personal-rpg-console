# SHADER_DIET_2 — the scene in passes, the battle and the region within budget, pictures compared on the GPU

SHADER_DIET_1 measured on the owner's RTX 5070 (D3D11, Edge; `docs/runs/shader-diet-1/owner-d3d11.md` on
`origin/claude/handoff`, the JSON beside it): the battle 20.9 → 3.54 s, the region 26.4 → 3.88 s, the town 25.8 → 3.98 s —
six to seven times faster and **not under the 2 s budget**; the battle room 19.8 → 13.4 s with its patch not applied
(MERGE_ROUND_1 applies it); **the composed scene and its sketch still do not link in 120 s** where the size proxy said
~6 s; and the battle's and the region's readback hashes differ between hotfix and diet on the GPU (the sampled pixels
within 8/255) where the container said bit for bit the same. The proxy is miscalibrated by ~2.4× at 13k tokens and is
not a model of the scene at all. VIEWS_1 took the composed program off the painted place; the sketch before a painting
lands still links it, and on D3D11 that is the 10 s fallback text — not for the show.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/shader-diet-2` from `origin/claude/play-3`** (after MERGE_ROUND_1's Part 1, which holds SHADER_DIET_1 and the
room patch). This stage edits the shader files, `glsl.ts`, `shapes-glsl.ts`, `effects-glsl.ts`, **and the renderers
that wire passes** (`scene-renderer.ts`, `effects-room.ts`, the battle and region renderers), their tests and
`scripts/gl-check.mjs`; it does not touch the play surface, the DM layer or the pictures. Report
`docs/runs/shader-diet-2-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push; no
rewriting pushed commits. **Ceiling $0**; every process with `APP_*` and `*_KEY` removed; `.env.local` never written.
The «Needs the owner» list is answered in the planner's room: write it and stop.

## Part 1 — the scene in passes
1. **The composed scene and its sketch become passes**: the base (floor, walls, water, sky) → a texture; the things
   (props, figures) → a second pass over it, **split by shape family** so that no single program carries `drawShape`
   for every family (the hotfix: one `drawProp` with `drawShape` > 900 s; the props alone ~18k tokens); the
   light/weather/grade → a third pass; the effects pass as it is (EFFECTS_1). The sketch is the same passes with the
   flat flags. Each pass's fragment small enough that the owner's table, not the proxy, says < 2 s.
2. No visual change by the container's readback and by a PNG per pass on the GPU (Part 3).

## Part 2 — the battle, the room and the region to the budget
3. The cuts SHADER_DIET_1 named for the battle (the burst's fbm and lightning's noise in one octave loop; the feature's
   boulder noise into the field's noise loop) and the region (the same shape of cut on its land and water); the room
   with its patch in, then the same. Where a program still exceeds the budget by the owner's table, the pass split of
   Part 1 applies to it too.
4. **The proxy recalibrated** on the owner's D3D11 table (the scene's row is a lower bound, not a fit point; the
   battle's, region's and town's rows are the fit) so that its estimate is within 1.5× of the GPU for the programs it
   can model, and it says «not modelled» for a program with a nested loop over a large table rather than a number.

## Part 3 — proof
5. `scripts/gl-check.mjs` gains `--png <folder>` as a first-class before/after on every program and pass (it exists;
   make the comparison a contact sheet with a diff mask and a count of pixels over 8/255), so the «pixels differ» of
   the battle and the region on the GPU is seen, not inferred.
6. Typecheck, zero-warning lint, the full suite, build; the container's table; and **the owner's run**: the planner
   runs `node scripts/gl-check.mjs --backend d3d11 --channel msedge --compare origin/claude/play-3 --png
   C:\Dev\rpg-exports\gl-png` from the owner's machine (the launcher `.cmd` of 12-08 01:3x, pointed at this branch)
   and brings the table and the contact sheet to the planner's room; **the stage closes on that table**: every program
   and pass under 2 s on D3D11, or the report says which is not and why.

## Needs the owner — answered in the main room
The D3D11 table and the PNG sheet from his machine (the planner runs them); whether the show's launcher may set
`--use-angle=vulkan` as the safety line regardless (the hotfix: everything under 2 s on Vulkan).

## Launch prompt
Read `docs/stages/SHADER_DIET_2.md`, `docs/runs/shader-diet-1/owner-d3d11.md` and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/runs/shader-diet-1-report.md` on `origin/claude/shader-diet-1`;
`docs/runs/merge-round-1-report.md` on `origin/claude/play-3`. Branch `claude/shader-diet-2` from `origin/claude/play-3`.
The shader files, the renderers that wire passes, their tests and `scripts/gl-check.mjs` only. Parts 1–3 in order;
ceiling $0; every process with `APP_*` and `*_KEY` removed. Write `docs/runs/shader-diet-2-report.md` with the table
and the pass map; the «Needs the owner» list at the end — then stop.
