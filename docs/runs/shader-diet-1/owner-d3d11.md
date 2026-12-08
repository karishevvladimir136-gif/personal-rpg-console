# SHADER_DIET_1 — the owner's D3D11 table (RTX 5070 Laptop GPU, Edge, 2026-12-08 01:34 → 01:44 LA)

Run by the planner on the owner's machine (a `.cmd` in `C:\Dev\rpg-exports`, a git worktree of `claude/shader-diet-1`
at 4de588d6, `playwright-core` 1.65.2 from the registry, Node 24.22.1):
`node scripts/gl-check.mjs --backend d3d11 --channel msedge --compare origin/claude/play-2b-hotfix`.
chrome://gpu: `ANGLE_D3D11 · NVIDIA GeForce RTX 5070 Laptop GPU (0x00002D58) Direct3D11 vs_5_0 ps_5_0, D3D11-32.0.15.7290`.
The raw JSON: `gl-check-d3d11-rtx5070.json` beside this file. Timeout 120 s per program.

| program | hotfix (f528635e) | diet (4de588d6) | proxy said | under 2 s? | readback before → after |
|---|---|---|---|---|---|
| the composed scene (b) | > 120 s | **> 120 s** | ~6.3 s | no | — |
| the sketch (b, flat) | > 120 s | **> 120 s** | ~6.3 s | no | — |
| the battle top-down | 20.9 s | **3.54 s** | ~1.6 s | no (×5.9) | pixels differ (samples ≈ stored, 8/255) |
| the battle room | 19.8 s | 13.4 s | ~3.8 s | no (room patch not applied) | same pixels |
| the region | 26.4 s | **3.88 s** | ~1.5 s | no (×6.8) | pixels differ (samples ≈ stored, 8/255) |
| the town | 25.8 s | **3.98 s** | ~1.5 s | no (×6.5) | same pixels |
| the painted scene (a) | 0.10 s | 0.20 s | ~0.1 s | yes | same pixels |
| the map's painting pass | 0.04 s | 0.04 s | ~0.0 s | yes | same pixels |
| the blit | 0.04 s | 0.04 s | ~0.0 s | yes | same pixels |

## What the table says
1. The diet does what it promised where it promised: the battle, the region and the town link 6–7× faster. It does
   not reach the budget: 3.5–4 s against 2 s, and the proxy underestimates by ~2.4× at this size (13k tokens → 3.5–4 s,
   not 1.5).
2. The composed scene and its sketch **still do not link in 120 s** where the proxy said ~6 s: something in that
   program FXC chews on regardless of the counted size (the `N + ROLL` loop bounds may still be unrolled or
   optimised at its slowest level; the hotfix's own «nested break» finding points the same way). Until it links, a
   place before its painting lands is the 10 s fallback text on D3D11.
3. The battle's and the region's readback hashes differ between hotfix and diet on the GPU (the container said bit
   for bit the same on SwiftShader); the three samples are within 8/255. A PNG comparison (`--png`) is owed before
   this is called «no visual change» on the GPU.

## Decisions for the planner (recorded 01:5x LA)
- SHADER_DIET_1 closes as «measured, partial»: the stage's own budget line is not met; the branch is still worth
  merging (×6–7 on three programs, same pixels where checked).
- **SHADER_DIET_2 after VIEWS_1 merges**: passes for the scene/sketch (renderer work), the room patch applied, a
  second cut for the battle and the region (the cuts the report names), a PNG before/after on the GPU for all
  programs, and the proxy recalibrated on this table (the scene's point is a lower bound, not a fit point).
- **For the show, a safety line**: Edge launched with `--use-angle=vulkan` (the hotfix: every program under 2 s on
  Vulkan) until D3D11 is within budget; the launcher the owner uses for the show sets it.
