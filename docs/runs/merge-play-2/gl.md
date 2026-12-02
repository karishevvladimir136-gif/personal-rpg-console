# MERGE_PLAY_2 — GL worker notes (`gl`)

Worktree branch from `claude/play-2` @ 1c8a93e6. Renderer side only: no server, settings, `lifecycle.ts` or
`play-surface/**` file touched. No paid call; every process ran through `clean.sh` (keys removed); no `.env.local`.

## Packet items

| item | state | one line |
|---|---|---|
| 1a portrait tokens by default | **done** | `/preview/live2d/gl` defaults to `figures=tokens` (`figures=procedural` for the figures alone); a token whose picture is missing or fails keeps its procedural figure (renderer unchanged). |
| 1b grid only by `#` | **done (confirmed)** | the play surface hosts the same `GlBattleMap`; `gridAll` starts false and the `#` button (`data-testid="grid-toggle"`) is its only setter; the shader draws only the reach outline otherwise. Pinned in the test. |
| 1c side colours | **done** | `EngineBattleState.sideColors?: { party; foe } \| null` (contract 2): procedural cloth (`uSideParty` / `uSideFoe`), a side-coloured rim under every token picture, a 2-px edge under each mark; absent → verdigris/rust (`DEFAULT_SIDE_COLORS`). |
| 1d ford, lair, inn paintings out | **done** | `paintingOf` returns null for a field whose `paintings.json` verdict is `accepted: false`, whatever painter is asked → those fields draw tiles in every preview; the 3B headless check gains a `refused` look (ford-1 / inn-1 must draw `tiles`). No app path paints battles (3B), so no other chooser exists. |
| 2(i) an office is a house; a way out a signpost | **done** | `placeIsBuilding(role)` (scene-state.ts): head noun office/house/shop/store/warehouse/… or a compound (`smokehouse`) and a kind that is not itself a building → `EngineRegionMark.thing = "building"` → map thing 21 «a house with a sign» (shader, sketch, tick read-back). Every way out is drawn as the signpost (`markThing`). Greywater's Mine Office is a house with a sign; the way to the mine a signpost. |
| 2(ii) a bridge where the way crosses the water | **done** | town places with *bridge / ford / ferry* (+ мост / брод / паром / переправа) go to the rim; in a river town they stand where the first way out's road crosses the river, else where the most downward street (or straight down) meets it; `EngineRegionMark.crossing = true`; the shader runs that street on over the far bank and sits the thing on the water. Vell's Reach's Old Bridge: on the river, the street continues south. Coast towns unchanged (no river). |
| 3 the grade | **done** | contract 1 exactly (`grade.ts`: `EngineGrade`, `rgbToHsv`, `meanSatVal`, `gradeRgb`, + `withGrade`, `gradeTargets`, `gradePixels`); GLSL twin in `grade-gl.ts`; scene (a), battle painting and map painting are measured once on load (64-px read) and graded; sketch, (b), hotspots, figures untouched. |
| 4 quiet hotspots | **done** | contract 3 exactly on `GlScene` (both variants): 4-px accent dot at 60 % at rest, none with `quietFocus`; ring + name (the tip) on hover, on a 450 ms touch-hold (the release is no pick) and on keyboard focus (each hotspot is a Tab-reachable button, Enter picks it); `pulse` → one CSS ring pulse per list change (reduced motion: a fade); `showAllHotspots` → today's rings, names and initials. Battle grid and map marks unchanged. |
| 5 (b) render first, painting fades in | **done (renderer side)** | `GlRegion` always draws the (b) render; the colour-coded sketch exists only with `createRegionRenderer(…, { sketch: true })` (the offscreen export). New `EngineRegionState.painting` → a last pass mixes the graded painting over the (b) render, fading in over 1 s (reduced motion: cut), with the party figure and the active ring kept on top. ENGINE_TOWN_0's town painting is an `<img>` in its own player, so there was no GL painting layer to reuse. |

## The grade — the curve and the test (say which strength)

Per HSV channel (S, V; hue untouched), picture mean P → target T = P + strength·(R − P):
pull down `x·T/P` (exact on the mean); pull up `x' = g·x / (1 + (g−1)·x)` with `g = odds(T)/odds(P)` capped at 4 (black
stays black, white stays white, a grey pixel never gets a hue; lands just under T on a spread picture). A first version
lifted the value linearly (`1 − (1−x)·k`) and fogged the blacks of the inn painting; replaced before the shots.
**Test** (`tests/merge-play-2-gl.test.mjs`, first test): a synthetic 64 × 48 picture, random hues, S 0.75–1, V 0.7–1
(means ≈ 0.87 / 0.85) against the Greywater reference (S 0.136, V 0.443): **at strength 1, |ΔS| and |ΔV| ≤ 0.01**
(asserted ≤ 0.10 and ≤ 0.01); **at the default 0.6**, a picture 0.10–0.20 above the reference in both channels ends
within 0.10 (asserted; it closes 60 % of the gap ± 0.01). Preview reference means (`preview-look.ts`): Greywater style
S 0.136 / V 0.443, coast S 0.078 / V 0.572 (64-px read of each `style.jpg`).

## For the lead / the other workers to wire

- **`GlScene`** (contract 3): `showAllHotspots?: boolean` (Settings → World style), `pulse?: readonly string[]` (hotspot
  keys the DM named this turn), `quietFocus?: boolean` (the composer has focus), `accent?: string` (campaign accent hex;
  default `#c8a25a`). On the play surface the **fading (b) layer under the painting** is a second `GlScene`: give its
  wrapper `inert` (or pass `quietFocus`) so its dots and Tab buttons do not double for that second.
- **States** (all optional, all re-key the state): `withGrade(state, grade)` (`src/lib/live2d/engine/grade.ts`) for scene,
  region/town and battle (`grade?: EngineGrade | null`); `withSideColors(state, { party, foe })` (battle-state.ts,
  `sideColors?`); `withRegionPainting(state, { url, width, height })` (region-state.ts, `painting?: RegionPainting | null`).
  The map painting is stretched over the map's 320 × 192 frame (5 : 3) — paint it at that aspect; read it through the
  same-origin picture route (a cross-origin URL taints the texture and the grade's read).
- **Pipeline (painter words)**: use `markThing(mark)` / `markThingWords(mark)` (`src/lib/live2d-gl/region-things.ts`)
  instead of `mapThingWords(mark.placeKind)` — a way out is a signpost, a trade building a house with a sign. The sketch
  export's marks now also carry `words`. `tickToCentre(corner, mark)` accepts the mark.
- `GlRegion` needs no new prop: it fades the painting in itself and reports `data-look="map|painting"` on its wrapper.

## Files

New: `src/lib/live2d/engine/grade.ts`, `src/lib/live2d-gl/grade-gl.ts`, `src/components/live2d/engine/preview-look.ts`,
`public/preview/live2d/greywater/maps/{region,town-reach,town-greywater}.jpg` + `NOTICE.md` (ENGINE_2D_3A's Nano paintings,
re-encoded; no new call), `tests/merge-play-2-gl.test.mjs`, this file, `docs/runs/merge-play-2/shots/*.jpg`.
Changed: `src/lib/live2d/engine/{battle-state,region-state,scene-state}.ts`; `src/lib/live2d-gl/{scene-shader,scene-renderer,
battle-shader,battle-renderer,figures-2x,region-shader,region-renderer,region-things}.ts`; `src/components/live2d/engine/
{gl-scene,gl-region,gl-battle-map,gl-host,gl-battle-states,region-states,sketch-export}.tsx|ts` and `gl-battle-map.module.css`;
`src/app/preview/live2d/{gl,region-gl,scene-gl}/page.tsx`; `scripts/engine/engine-2d-3b-check.mjs` (routes below).

**Pins:** no earlier test needed a change (ENGINE_2D_0/1/2/3A/3B/3C, two-hands-1 all green as they were). The 3B check
script's looks now name `figures=procedural` (tokens are the default now; the looks keep measuring what they measured), its
`painting` look runs on winter-1 → mine-1 (the ford's and the lair's paintings are refused), and a new `refused` look
checks that a refused field draws tiles.

## Verification

- `tests/merge-play-2-gl.test.mjs` **11/11**: grade ≤ 0.10 (strength 1 and 0.6) · grade properties (hue, grey, black/white,
  no-op, determinism) · grade only on painting layers in all three shaders · `withGrade` re-keys · side colours · tokens
  default, `#` only, refused paintings · a1 (i) house with a sign / signposts · a1 (ii) Vell's Reach bridge on the river,
  street on · a1 (ii) crossing on a way's road, ford/ferry, coast unchanged · a6 painting field, fade, never in the sketch ·
  a5 dots, focus, hold, pulse, show-all, battle/map untouched.
- Focused runs (keys removed): engine-2d-0/1/2/3a/3b/3c + two-hands-1 + fix-s2-f2 + wave1-qa-boundaries + this file
  **98/98**; engine-town-0, dm-layer-2, fix-s3-accept-b/d/g, fix-s3-pre-4, i18n, live2d-battle-ui, live2d-prepare-twice,
  live2d-region-redraw, live2d-ui **83/83**.
- `pnpm typecheck` ✓ · `eslint --max-warnings 0` on every changed file ✓.
- Headless checks (against `next dev` with `LIVE2D_ENGINE_PREVIEW=1`, software GL, no cold runs; not the production build):
  `check-gl-screens.mjs scene-a` **9/9** (clicks still reach the canvas through the new keyboard buttons; a hotspot
  click gives its exact words); `engine-2d-3b-check.mjs refused` **12/12** (ford-1 asks for the painting and gets
  `tiles`; # switch, phone steps); `check-gl-screens.mjs region` **10/10** (the Greywater village opens with the Mine Office
  as a house with a sign and both ways out as signposts). 0 page errors, 0 off-site requests. The other routes (formula,
  tiles, painting, tokens, scene-b, battle) were not re-run here.
- Screenshots (`docs/runs/merge-play-2/shots/`, 1280-wide page, dpr 1): `scene-rest.jpg` (Greywater inn, GPT painting —
  the dots are 4 px at 60 %, quiet by design, hard to see in a downscaled jpg), `scene-hover.jpg` (ring + «Counter — …»),
  `scene-show-all.jpg` (the old look), `scene-graded-0.6.jpg`; `town-reach-b.jpg` (the (b) render: the Old Bridge on the
  river with the street running on, the Counting House a house with a sign, «→ Greywater» a signpost), `town-greywater-b.jpg`
  (the Mine Office a house with a sign, both ways out signposts), `town-reach-painted-graded.jpg` (3A's painting faded in
  and graded 0.6 — painted from 3A's layout, before a1: its cairn and village are the old things);
  `battle-winter-tokens-sides.jpg` (token pictures by default, `sides=look` rims, grade 0.6).

## Known / not done

- The dots follow the owner's numbers exactly (4 px, 60 %); on a busy painting they nearly vanish — the owner's eye decides.
- The preview's map paintings predate a1; a real town painted after this stage gets the house/signpost/bridge words.
- No production build or full suite run here (the lead's chain).
