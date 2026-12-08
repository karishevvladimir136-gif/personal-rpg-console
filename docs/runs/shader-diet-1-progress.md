# SHADER_DIET_1 — progress

Branch `claude/shader-diet-1` from `origin/claude/play-2b-hotfix` (f528635e). Ceiling $0: every process ran with
`APP_*` and `*_KEY` removed; no `.env.local`; no paid call.

## Part 1 — the measure (done)

- `scripts/gl-check.mjs`: links every program in a real Chromium (Playwright; a full Chromium so `chrome://gpu` is
  served), checks the backend that actually ran (the `chrome://gpu` GL_RENDERER and Display type lines and the WebGL
  renderer string; WARP is refused when D3D11 is asked), times the link beside the page (KHR_parallel_shader_compile)
  and the first frame, reads back fixed synthetic frames (a hash over all frames, three samples of the first), and
  prints the expanded-size proxy. `--compare <ref>` runs a git ref's shaders beside the working tree's; `--png` saves
  the frames.
- The proxy, calibrated on the hotfix's D3D11 numbers: loops of ≤ 6 constant iterations unrolled, every call inlined;
  seconds ≈ e^-15.99 · tokens^1.736; **2 s ≈ 14.9k tokens**, target 10k (the fit scatters about ×3).
- Baseline (container, SwiftShader, before any change):

| program | source | proxy | link | first frame (SwiftShader's compile) | readback |
|---|---|---|---|---|---|
| composed scene (b) | 61.0 KB | 1931k tok (~9300 s) | 0.04 s | 10.8 s | 7d312edf |
| sketch (b) | same program | 1931k | 0.04 s | 7.3 s | 5d5fa1d6 |
| battle top-down | 37.3 KB | 60.4k (~23 s) | 0.02 s | 2.8 s | d692d4e3 |
| battle room | 21.7 KB | 45.3k (~14 s) | 0.01 s | 2.7 s | 9a5eec59 |
| region | 35.2 KB | 125.5k (~81 s) | 0.02 s | 3.8 s | 86678260 |
| town | same program | 125.5k | 0.02 s | 3.0 s | dd9c959f |
| painted scene (a) | same source | 3.0k (~0.1 s) | 0.01 s | 0.04 s | bea5e412 |
| map painting pass | 1.9 KB | 0.7k | 0.00 s | 0.03 s | c9d7634c |
| blit | 0.5 KB | 0.2k | 0.00 s | 0.04 s | c3c5d29f |

## Part 2 — the diet (in progress)
