# MERGE_PLAY_2 — one branch for the owner's test game — report

- **Merged with 2 conflicts**, both `DEV_STATUS.md` (3A↔3B; 3C/3A/3B↔DM_LAYER_2 — every section kept) — `engine-2d-3a` + `engine-2d-3b`, `engine-2d-3c`, `two-hands-1`, `engine-town-0` (its report was in: amendment 2), `dm-layer-2`, in the stage's order; **`effects-1` left out** (no report on its branch: amendment 8).
- **The owner's decisions applied: 6/6** — tokens the default figure way (procedural the fallback), the grid only round the legal moves with `#`, side colours from the campaign's palette, the three adding paintings out, the painter by task (amendment 1: **Sunburst for the scenes by 3C's Way B — the best found/lost on 3C's table, 32/35, 3 lost, 0 other — Nano Banana Pro edit for the maps**, each the other's fallback), the rim list and the detail pass for every town.
- **The player's-notes fixes: 6 of 6** — the hour in the status line («Day 2 · morning, about 7»; «by the light, about …» in the DM's words), the change list without noise, journal lines that say what changed, out-of-game notes only when the prose did not carry it, the DC ladder, the length reminder; plus amendment 10 (a)–(f) and the wizard's «Loading Worlds…» race.
- **Suite: 3,299 tests — 3,271 pass, 0 fail, 0 cancelled, 28 skipped** (`node --test --test-concurrency=2 tests/*.test.mjs`, fresh, on the final code c0554395); typecheck, zero-warning lint, build, `pnpm check:researcher` ✓.
- **The paid walk-through: 12/12 turns committed** on the surface in the 2D position (the app's own doors, one paying server); **sketch median 9.3 s / max 47.4 s, painting median 38.9 s / max 88.0 s after arrival** (n = 4 places that opened; TWO_HANDS_1: 3.7 / 16.2 and 17.0 / 45.1 — Sunburst paints a scene in a median 45.5 s after its sketch, Nano on TWO_HANDS_1 17.4–22.6 s); **$4.91** of the $10 ceiling ($5.21 with the fixture twins); found and fixed on the run: the region prep paid and lost (no map could paint) — now saved, the maps painted.

Branch **`claude/play-2`** from `origin/claude/engine-2d-3a` (c2ca5c57). Cloud session, Claude Opus 5.5 (the lead) with
four workers in worktrees (Opus 5.5, no paid call of their own). 2026-12-02. Progress log: `docs/runs/merge-play-2-progress.md`.
Nothing to `main`. `APP_*` and `*_KEY` removed from every process but the one paying server (and the one twin script);
`.env.local` never written; the researcher kit untouched.

## The merge — conflicts and resolutions

| # | merged | conflicts | resolution |
|---|---|---|---|
| 1 | `engine-2d-3b` → bdf55929 | `DEV_STATUS.md` | both top sections kept (3A, then 3B). `sketch/page.tsx` (3A `?set=`, 3B `?kind=battle`) auto-merged, both kept |
| 2 | `engine-2d-3c` → cf66d481 | none | 3C is built on 3A: its `scene-state` / `region-state` / `region-shader` / `fal-ledger` changes are on top of 3A's |
| 3 | `two-hands-1` → f0a28a28 | none | new files only (`play-surface/*`, `lifecycle.ts`, `walk.ts`, `paint-place.ts`, `/api/place`) |
| 4 | `engine-town-0` → bf266488 | none | amendment 10 in the merge commit: `eslint.config.mjs` ignores the frozen TOWN harness `scripts/town-*`; `tests/anthropic-providers-1.test.mjs` allows `scripts/town-1/providers.mjs` (byte-identical to town-11) with a comment |
| 5 | `dm-layer-2` → 1c8a93e6 | `DEV_STATUS.md` | both kept (DM_LAYER_2 after 3B). `clock.ts`'s `Front` re-export: TWO_HANDS_1 does not read `clock.ts` — no overlap |

The expected overlaps did not conflict: `figures.ts` is unchanged by all (3B's figures are `figures-2x.ts`); `gl-host.tsx`
only 3A; `scene-state.ts` / `region-state.ts` 3A → 3C in one line. ENGINE_2D_2's last commit 3b7e89e3 (the two
`fix-s3-accept-b` texts) came in with 3B, so 3A's two base failures of that file are gone.

## Steps 2–3 and the amendments — what was built on the merged branch

Four workers by file ownership (`docs/runs/merge-play-2/{dm,gl,pipeline,surface}.md`, shared names in `contracts.md`),
then the lead's integration (the surface wired to the contracts, the region prep call, the damage dice, the clock).

**The owner's decisions (step 2), 6/6**
1. **Portrait tokens the default** where the campaign has them (`battleStateOf` takes a token map by entity; the preview
   battle defaults to `figures=tokens`); the procedural figure is the fallback. *The app has no token-picture path yet*
   (3B's tokens are preview files), so in play every figure is procedural until one exists.
2. **The grid only round the legal moves**; the `#` button (`grid-toggle`) is its only switch — the surface's battle is the
   same `GlBattleMap` (pinned in a test).
3. **Side colours from the campaign's look**: `sideColorsOf(palette)` (the palette's most saturated cool / warm swatch, ≥ 90°
   apart, lifted to ≥ 3.2 : 1 on the charcoal; today's verdigris/rust where the palette has no such colour) →
   `EngineBattleState.sideColors` → cloth, token rims, mark edges.
4. **The three adding paintings out**: ford, lair, inn draw tiles everywhere (a refused painting is never chosen).
5. **The painter by task** (amendment 1 settles step 2's «way per scene»; the owner had not picked on 3C's rows): **scenes by
   3C's Way B on `gpt-image-2.5-sunburst`** through the app's OpenAI door (the sketch + the style picture + the depth line) —
   the best found/lost on 3C's table (B·GPT 32/35, 3 lost, 0 other; B·Nano 18/35) — **Nano Banana Pro edit for the region,
   the towns and the battlefield**, each the other's fallback when its key is absent or a call fails; the picture row
   records the painter.
6. **The rim list and the detail pass for every town**: every town map's painting is followed by the 2K pass, kept (no
   ruler in the app), the base on record (hide the detail picture to go back).

**The player's notes (step 3), 6/6** (`docs/runs/merge-play-2/dm.md`; tests `tests/merge-play-2-dm.test.mjs` 13/13)
1. **The hour**: `worldClock(…, { hour: true })` → «Day 2 · morning, about 7» in the shell's status line, the Party plate and
   the ribbon's head (never minutes — polish group 6 holds); the DM's line: tell the hour in the story, «by the light, about
   seven» where the setting has no bells.
2. **The change list without noise**: another person's exchange never in the hero's changes; a thing already held is
   «Dagger: 1 → 2», never «Gained»; split silent; `foldChanges` nets a thing got and given up in the turn and counts repeats —
   the classic list and the surface's cards alike.
3. **Journal lines say what changed**: «Journal: “Anwen on the list” — The new moon is six nights off, five at worst.»
4. **Out of game only when the prose did not carry it**: a prompt line, and a narrow guard that drops a closing «(Out of
   game: …)» that restates a roll from the saved text.
5. **The DC ladder**: one table (`difficulty.ts`) for the roll tool, the DM's and the writer's dice paragraphs: «very easy —
   no roll; easy 8 … nearly impossible 19; a check with a person who can notice or answer is hard at least».
6. **The length reminder**: «Get to what is new. Do not re-describe what the hero just did or said.»

**Amendment 10** — (a) places a scene names → `known` (a line in the DM's and the bookkeeper's records rules; no extraction
from prose); (b) the people in `finish_turn`'s spotlight are marked present (not the dead, not on a turn the party moved);
(c) one hidden-layer prep in flight per campaign — the slot lived in module state and Next loads one copy per route bundle;
it is now one per process on `globalThis`; (d) `upsert_place … things: [{ name, state }]` → a new sheet revision after the
response → the surface's `changed` → patch; (e) the sheet writer gives each thing a rough place and ties a person it names
to the one present on record; `sheetLayout` uses the place; (f) `region.prep` — the prep alone, asked by the surface when a
map first needs it. The wizard's «Loading Worlds…»: fixed at its root (the picker uses a list given after mount; a read
cancelled for it never holds the wait) — the paid walk-through pressed «New campaign» after half a second and the world step opened.

**Amendment 1 — the layout lines** (`tests/merge-play-2-gl.test.mjs`): a place whose role names an office, house, hall,
shop, counting house… is «a house with a sign» on the map whatever its kind (Greywater's Mine Office no longer a headframe);
a way out is a signpost, never the destination's thing; a rim place with bridge / ford / ferry stands where a way out's road
crosses the river (Vell's Reach's Old Bridge on the road, not mid-river). The map painter's words follow the same rule.

**Amendments 3–4 — one look for two painters**: (1) **the grade** in the GL light pass of every painting layer (scene,
map, battle): each painting pulled towards the campaign reference's mean saturation and value, strength 0.6 by default
(Settings → World style); test: a synthetic over-saturated picture ends within 0.01 at strength 1, within 0.10 at 0.6;
(2) **the map twin**: the look step's pick makes `style-map` (Nano edit, the landscape as reference, $0.15 once); the
fixtures' twins made here ($0.30, `docs/runs/merge-play-2-twins-ledger.json`); (3) **the palette in words**: eight k-means
swatches of the reference (computed in the browser on the pick, kept as a palette card beside the reference) → «Only this
palette: …; muted, dim, overcast; no bright greens …» in both painters' prompts.

**Amendment 5 — quiet hotspots**: at rest a 4-px dot in the campaign's warm accent at 60 %, none while the box has focus;
ring and name on hover, a 450 ms touch-hold and keyboard focus (each hotspot a Tab-reachable button); a thing the DM named
this turn pulses once; «Show all hotspots» in Settings → World style. Battle grid and map marks unchanged.

**Amendment 6 — the first frame is the (b) render; maps paint too**: the player sees the (b) scene / the procedural town
and region first; the colour-coded sketch is drawn offscreen for the painter only. The region and town maps run the same
lifecycle (sketch → Nano edit with the map twin → the painting fades in over the (b) render), one queue with the places,
prepared on approach (the region from the campaign's start, the town ahead).

**Amendment 7 — the ribbon and the slider**: the DM's reply in a ribbon beside the picture (desktop right, phone below), the
box at its foot, the clock at its head; NPC lines as speech lines by their figures; record changes and rolls as cards at the
picture's edge; a big reply (scene change, fight start, > 180 words) opens the page with the picture as a corner card, `F`
or «Page» flips it; the slider 2D / hybrid / classic (70/30, 50/50, the old screen), remembered per campaign.

**Amendment 9 — the roll card, the damage card, the turn toast**: the actor's portrait or initials, the check's name, the
bonuses spelled out, AC/DC in the corner, one large d20 face, «2 + 8 = 10», the verdict in its colour (natural 20 / 1 their
own); the damage roll its own card after the hit, each die drawn in its shape (d4–d20, procedural SVG), the DM's one line
between them; the dice come from the server's own public line («damage 9 [2d6+3: 4, 2]» — added to the roll chip here, no
schema change); «Your turn, Bren» when the initiative reaches the hero. Preview: `/preview/live2d/cards`.

**Integration fixes found on the way**: the surface's height left the ribbon's foot below the fold at 1440 × 900 (the
shell's header is ≈ 113 px, the rule subtracted 72) — fixed; the GL screens check's phone gestures could land on the scene
page's «ways out» row while the (b) page settled after the phone screenshot — the check now waits for the stage under the
finger (as 3C's scroll fix); the surface checks' screenshots wait up to 120 s (software GL draws the places' and maps'
sketches offscreen in the first seconds); the surface check waits for the classic screen itself, not 800 ms.

## Step 4 — the chain

All with `APP_*` and `*_KEY` removed (`clean.sh`), Node 24, on 4 vCPU.

- **Every stage's own test file** (engine-2d-0/1/2/3a/3b/3c, two-hands-1, engine-town-0, dm-layer-2) and the merge's five
  (`merge-play-2`, `-dm`, `-gl`, `-pipeline`, `-surface`): green in the full suite below (right after the merge, before any of this
  stage's work: 110/110; after integration with the neighbours they touch: 220/220).
- **The headless checks of all routes** (`docs/runs/merge-play-2/checks/`, `next start` with `LIVE2D_ENGINE_PREVIEW=1`, software GL):
  scene (a) 9/9 · scene (b) 9/9 · scene over the paintings 9/9 · scene over 3C's candidates 9/9 · region 10/10 · battle formula 9/9 and
  tiles 9/9 (ENGINE_2D_1's check) · 3B's battle looks formula 12/12, tiles 12/12, painting 12/12, painting + token pictures 12/12, and
  the refused paintings 12/12 · **the town replay 11/11** (`scripts/engine/merge-play-2-town-check.mjs`, new: ENGINE_TOWN_0 had
  screenshots only). **The surface** on the sandbox's stand-in DM: **24/24** (desktop + phone; `two-hands-1-check.mjs`) · **the walk
  10/10** (`two-hands-1-walkcheck.mjs`). 0 page errors, 0 off-site requests.
  Check-side changes, each found and its cause named: the GL check's phone gestures wait until the stage's centre is the stage (the (b)
  page could still be settling after the phone screenshot — the touch reached the «ways out» row; like 3C's scroll fix); the surface
  checks' screenshots wait up to 120 s (software GL draws the places' and the maps' sketches offscreen in the first seconds); the
  surface check waits for the classic screen itself, not 800 ms; the walk check records every `data-walk` change (a MutationObserver).
  App-side fixes they found: the surface's height (the box below the fold at 1440 × 900); on a phone the picture unfolds a moment after
  the box loses focus (a tap on the slider after typing moved the button from under the finger).
- **The full chain, first run** on f016967a: `pnpm install` ✓ · typecheck ✓ · zero-warning lint ✓ · build ✓ · `node --test
  --test-concurrency=2 tests/*.test.mjs`: **3,299 tests — 3,268 pass, 3 fail, 28 skipped, 0 cancelled** · `pnpm check:researcher` ✓
  ($0). The three failures were this merge's, fixed at their causes: two in `astra-first-startup-gate` (its module map lacked the new
  `thing-schedule` import of amendment 10 (d) — a stub added); one in `live2d-region-redraw` (`ensureRegionPrep` repeated the
  «drawing» rule the file keeps in one helper — it now asks `regionDrawDecision`). Earlier stages' base failures are gone: 3A's four
  (`fix-s3-accept-b` Б2/Б3 came fixed with ENGINE_2D_2's last commit; the two `mega-dm` history tests pass on a full clone), 3C's three
  `d2a-composition` cancels did not recur, ENGINE_TOWN_0's #115 is settled by amendment 10's allow-line.
- **The final fresh chain** on c0554395 (the code as pushed): typecheck ✓ · zero-warning lint ✓ (the whole repository) · build ✓ · **the full suite: 3,299 tests — 3,271 pass, 0 fail, 0 cancelled, 28 skipped** · `pnpm check:researcher` ✓ («regression suite + company + solo», $0). `pnpm install --frozen-lockfile` ✓ (unchanged lockfile).

## Step 6 — the paid walk-through

`scripts/engine/merge-play-2-walk.mjs` (TWO_HANDS_1's walk adapted: the 2D position, the page flip, the cards, «Try again», the
maps' first frames, `extras`), `docs/runs/merge-play-2/walk/` (steps, stopwatch, shots desktop + phone at every step, extras, maps,
drift). The sandbox app on `next start` was the one process that paid (`scratchpad/bin/serve-paid.sh`: `env -i` — system basics, proxy,
the sandbox's own values and owner, `APP_SANDBOX_TRUSTED_OWNER`, `ANTHROPIC_PROVIDER=openrouter`, `OPENROUTER_API_KEY` / `FAL_KEY` /
`OPENAI_API_KEY` by name; checked in `/proc/<pid>/environ`) with `scripts/engine/merge-play-2-door.mjs` preloaded (OpenRouter pinned to
Anthropic, `allow_fallbacks: false`; fal; the OpenAI image door; the ledger; the $8 guard — never reached). Every other process ran
with `APP_*` and `*_KEY` removed.

**The wizard** (1.5 min, $0.38): a fresh synthetic campaign «The Brackwater March» (invented words: an estuary, the port Kestrel
Quay with the Tide Office and the Old Bridge, a beacon tower, wreckers), hero Bren Ashdown, Opus 5.5 medium; «New campaign» pressed
after 0.5 s — **no «Loading Worlds…» hang**; three looks, the first picked → **the map twin made in 17.7 s** ($0.15). **The content
layer on**: the campaign's hidden-layer prep ran **once** (amendment 10 (c)) and drew the seed table at the door — 19 places: 13 empty
· 2 small · 2 thread · 2 big (counts only).

**The twelve steps** (7 clicks, 5 typed; the stopwatch's own table):

| step | verb | sentence | turn | DM turn s | walk | place after | sheet before the click | sketch s after arrival | painting s after arrival | painting s after send |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | go | I go to Green Door. | committed | 107.3 | — | Chandler's Steps, behind the Tide Office, Kestrel Quay | — | — | — | — |
| 2 | go | We go to The dues clerk's house. | committed | 31.6 | walking → waiting | The dues clerk's house (moved) | yes | 0.0 | 0.0 | 32.1 |
| 3 | use | I use Ground window. | committed | 25.1 | — | The dues clerk's house | — | — | — | — |
| 4 | use | I use Ground window. | committed | 22.6 | — | The dues clerk's house | — | — | — | — |
| 5 | typed (typed) | I leave the clerk's door, go back down Chandler's Steps and round to t | committed | 42.5 | walking | The Tide Office (moved) | no | 18.5 | — | — |
| 6 | use | I use Lit window. | committed | — | — | The Tide Office | — | — | — | — |
| 7 | use | I use Lit window. | committed | 35.8 | — | The Tide Office | — | — | — | — |
| 8 | go | I go to Fish market square. | committed | 40.9 | — | The Tide Office | — | — | — | — |
| 9 | typed (typed) | I slip round to the back door of the Tide Office and work the lock wit | committed | 72.4 | — | The Tide Office | — | — | — | — |
| 10 | typed (typed) | I take the dyke road north to the ruined beacon tower, crossbow loaded | committed | 48.0 | walking | The ruined beacon tower (moved) | no | 47.4 | — | — |
| 11 | typed (typed) | If anyone is camped at the tower and they are the wreckers, I don't wa | committed | 19.4 | — | The ruined beacon tower | — | — | — | — |
| 12 | typed (typed) | Nobody here. I look over the tower's foot for tracks or salt spilled f | committed | 33.2 | walking | Chandler's Steps, behind the Tide Office, Kestrel Quay (moved) | yes | — | — | — |

- Painting times from the lifecycle's own timeline (`walk/lifecycle-times.json`): the Tide Office sketch 21.9 s → painted 77.7 s
  after arrival; the beacon tower 48.2 → 88.0 s; the dues clerk's house and Chandler's Steps were sheeted and painted ahead (0 / 0);
  look-ahead places painted 20.4–51.2 s after their sketches. **Every scene was painted by Sunburst** (8 OpenAI image edits in the ledger, no Nano scene; the 7 ready scene pictures on the board each name `gpt-image-2.5-sunburst`).
- **The roll card**: step 6 brought two checks — the first a natural 20 (Perception, «Critical! 23», the d20 face, «+3 Perception»,
  «20 + 3 = 23», DC 10 in the corner); the second waited for the player's die and «Onward» (the walk pressed only the first; resolved
  by the same buttons by hand, so step 6 has no DM time). **No fight happened** (the tower was empty — an empty seed held under a
  typed attack), so the damage card and the turn toast are shown on the preview (`/preview/live2d/cards`, `merge-play-2/shots/cards-*`).
- **The big reply page**: steps 9–11 opened the page (picture as a corner card); the walk shot it and flipped it back (`shots/*page-open*`).
- **Talk**: no person was on the spot in the places visited (evening; the clerk gone), so no person hotspot was offered — amendment 10
  (b) was not exercised by a click. (d): `upsert_place … things` ran twice; the sheet's thing was already in that state (`unchanged`).
- **Found and fixed on the run (root causes):**
  1. **The region prep was paid and lost** — `region.prep.save` needs the region's map row and only the painter made it, so five
     preps (8 places at last, $0.37) were thrown away and **no map was ever ready to paint**. Fixed: the prep-alone path makes the row
     first (no picture). Re-checked on the same campaign: the prep saved, **the town map painted 15.6 s after its sketch, its 2K
     detail pass, the region map** ($0.63; `walk/maps.json`, `walk/a6-town-first-frame-painted-region.jpg`).
  2. **«Campaign records changed»** on step 2's first send: the hidden-layer prep (2.5 min) landed 4 s after turn 1 and its DM-private
     write bumped the play's revision; the composer kept the words and «Try again» sends them. Not changed here (the composer's
     conflict rule is older and deliberate); `PLAY_PROMPT.md` tells the owner; the walk presses «Try again» once (`walk/refused-step-2.json`).
  3. The rest were the walk script's own (a way out opens look · go; a feature has no «take»; the first die button of a rolled card;
     a restart repeating a «use» — steps 4 and 7 repeat 3 and 6); fixed in the script, recorded.
- **Amendment 5** (`shots/a5-scene-at-rest.jpg`, `a5-scene-hover.jpg`): at rest only the 4-px dots; on hover the ring and «Green Door —
  The dues clerk's green-painted door…». The hover tip wraps narrow near the picture's right edge (to fix).
- **Amendment 6** (`walk/a6-town-first-frame-painted-region.jpg`): the town's first frame is the (b) render; then its painting (Nano,
  the map twin, signposts at the ways out, the bridge where the road meets the river); the region map painted.
- **Amendment 7** (`shots/a7-layout-{2d,hybrid,classic}-{desktop,phone}.jpg`): the three positions on both screens; the walk ran in 2D.

## Style drift (amendments 3–4)

The strip (`docs/runs/merge-play-2/walk/style-strip.jpg`, desktop width): the region map and the town (Nano Banana Pro edit, after the
town's detail pass) beside two scenes of the same quarter (GPT Image 2.5 Sunburst). Every picture of the walk-through campaign against
its own style reference — the mean HSV saturation and value, raw and as the renderer shows it (the grade at the default 0.6, the same
function the shader runs); target ≤ 0.10 each, recorded, not scored:

reference: sat 0.064, val 0.678

| picture | painter | place | abs dsat raw | abs dval raw | abs dsat as shown (0.6) | abs dval as shown (0.6) |
|---|---|---|---|---|---|---|
| scene | gpt-image-2.5-sunburst | Chandler's Steps, behind the Tide Office, Kestrel Quay | 0.026 | 0.288 | 0.01 | 0.127 |
| scene | gpt-image-2.5-sunburst | The dues clerk's house | 0.056 | 0.346 | 0.023 | 0.155 |
| scene | gpt-image-2.5-sunburst | The Tide Office | 0.029 | 0.288 | 0.011 | 0.133 |
| scene | gpt-image-2.5-sunburst | Tide Office back yard | 0.055 | 0.323 | 0.022 | 0.143 |
| scene | gpt-image-2.5-sunburst | The dyke road | 0.044 | 0.442 | 0.017 | 0.187 |
| scene | gpt-image-2.5-sunburst | The ruined beacon tower | 0.07 | 0.404 | 0.028 | 0.171 |
| scene | gpt-image-2.5-sunburst | Cobb's Waystation | 0.02 | 0.383 | 0.008 | 0.165 |
| region | fal-ai/nano-banana-pro | Chandler's Steps, behind the Tide Office, Kestrel Quay | 0.03 | 0.036 | 0.012 | 0.016 |
| region | fal-ai/nano-banana-pro | The dyke road | 0.003 | 0.028 | 0.001 | 0.011 |
| region | fal-ai/nano-banana-pro | Chandler's Steps, behind the Tide Office, Kestrel Quay | 0.081 | 0.036 | 0.033 | 0.015 |

Read: **saturation holds everywhere** (raw ≤ 0.08; as shown ≤ 0.03). **Value holds on the maps** (≤ 0.04 raw, ≤ 0.02 shown) **and not on
the scenes** (0.29–0.44 raw, 0.13–0.19 shown): the scenes are evening and night — lit by their own sources, as the sketch route asks —
against a daylight reference, so the drift is the hour, not the painter. By eye on the strip: one palette, two manners — the maps light
pen-and-wash on paper, the scenes denser, darker eye-level paintings. The town's 2K detail pass raised its saturation (0.094 → 0.145) and
the grade pulls it back. Whether it reads as one game is the owner's eye; `PLAY_PROMPT.md` asks for the same three screenshots in his game.
The fixtures' map twins (Greywater, the Saltreach): `public/preview/live2d/{greywater,coast}/style-map.jpg`.

## `docs/PLAY_PROMPT.md` (in full)

````markdown
# PLAY_PROMPT — the owner's test game on `claude/play-2` (one local session)

For the owner, on his own computer: paste the prompt below into a Claude Code session opened in the project folder (the
checkout the sandbox runs from). It needs Docker running, Node 24 and pnpm (`docs/SANDBOX.md`), and in `.env.local` a key
for the game master, **`FAL_KEY`** (maps, towns, battlefields — Nano Banana Pro) and **`OPENAI_API_KEY`** (the scenes at
eye level — GPT Image 2.5 Sunburst; without it the scenes fall back to Nano). The play costs the DM's turns (about
$0.30–0.90 a turn on Opus 5.5, rising as the campaign grows, plus about $0.75 of preparation) and the pictures (the three
looks and the map twin about $0.10–0.25 once; each place about $0.05 for a scene, $0.15–0.30 for a map or a town).

This prompt replaces two older ones, kept for the record: `docs/PLAY_PAINTED_PROMPT.md` (ENGINE_2D_3A's look step and the
painted previews) and `docs/PLAY_CONTENT_PROMPT.md` (DM_LAYER_2's short campaign to the first arc end). Both are folded in
here: the painted surface and the content layer are now one game on one branch.

---

```
Owner request: put my sandbox on claude/play-2 and help me play one short campaign of my own on the play surface, to its
first arc end, then collect what I saw. Talk to me in RUSSIAN, briefly, one step at a time; tell me what to click.

Hard rules: sandbox only (the Supabase project «personal-rpg-console-sandbox», ports 4432x; the sandbox app on :3100) —
never my real project and never port 3000. Never print, log or commit a key; never write .env.local yourself (only say
whether each key is present or missing). Nothing to main. My campaign's text is mine and the repository is public: never
commit or push my world, my hero, my turns, the DM's words or the DM's hidden layer; never paste them into a log, a test
or a note. The only file of mine that goes into the repository is docs/runs/play-2-owner-notes.md, and it holds MY words
about the game — never the game's words, never a line of dialogue.

1. Update the sandbox. In the sandbox's checkout: git fetch origin claude/play-2, git checkout claude/play-2, git pull,
   pnpm install. Check .env.local: a game-master key, FAL_KEY, OPENAI_API_KEY — say only present / missing for each. If
   FAL_KEY is missing, stop and tell me how to add it (docs/SANDBOX.md, «Play with a real AI game master»). Then run
     node --test tests/merge-play-2-dm.test.mjs tests/merge-play-2-gl.test.mjs tests/merge-play-2-pipeline.test.mjs tests/merge-play-2-surface.test.mjs tests/dm-layer-2.test.mjs tests/two-hands-1.test.mjs
   and tell me they pass (a failure that is only Windows line endings — CRLF — is the known environment difference).
   Start the sandbox with the real game master: node scripts/sandbox-start.mjs (not --fake). The browser opens at
   http://127.0.0.1:3100/campaigns.

2. A new campaign through the wizard — my own words, no template. Ask me for: the world in a few paragraphs; my hero in
   «Кто вы?» with TWO things in the backstory the hero would bite on every time (a person, a debt, an oath, a loss); and in
   «Пожелания к приключению» one line about the length: «короткое первое приключение, часа на два, ходов двадцать» (that
   makes the first arc end soon). DM: «Opus пишет — Opus записывает». At step «DM», under «Облик этого мира» / «The look of
   this world»: I write how my world looks, press «Нарисовать три облика», wait, pick one, press «Взять этот облик» — the
   world's map twin is drawn from it too. Then the first scene and «Играть».
   Make a folder OUTSIDE the repository for my screenshots (e.g. ~/rpg-play-2-shots/). Save 01-looks.png (the three looks)
   and 02-picked.png (after the pick).

3. Before my first turn, check and tell me only COUNTS (never the text): in the sandbox database, the campaign's DM state —
   places on the seed table and how many of each kind (empty / small / thread / big), fronts, whether a villain and an act
   plan are on record. If there is no seed table, stop and tell me: the prep did not write the layer.

4. The play screen is the surface: the picture (the map, the town, the place or the fight) with the ribbon beside it (the
   DM's reply; the text box at its foot). The slider at the top has three positions — 2D (picture 70 / ribbon 30), hybrid
   (50 / 50), classic (the old text screen). Play in 2D; tell me once how to switch, so I can try the other two. A click on
   a thing opens its verbs (look · take · use · talk · go) and writes the sentence; Enter sends. I can always type instead.
   Known: in the first minutes of a new campaign the DM prepares its hidden layer in the background (about 2–3 minutes);
   if it lands just after a turn, the next send says «Campaign records changed» — my words stay in the box: tell me to
   press «Try again» once (nothing is lost, nothing is paid twice).

5. I play. Three sittings of about twelve turns are enough; I end each with «Закончить сессию» and continue with
   «Продолжить». Remind me, at least once each:
   - Break into three doors that have nothing to do with my errand — a house, a shed, a cellar — and search them properly.
     After each I tell you in one line, in my words, what was there.
   - End a session and come back: look for what MOVED while I was away — a sign in the world I did not cause.
   - Ignore one trouble I was shown, and act against another; see which one grows.
   - Come back to a person I was rude or kind to earlier and see how they stand with me.
   - Talk to someone by clicking them («поговорить») at least once.

6. Screenshots, into my folder outside the repository (keep a list: file → what it shows):
   - every place on arrival — once as it first appears (before the painting lands) and once painted: NN-place-<name>-a.png,
     NN-place-<name>-b.png;
   - the region map once (NN-region.png) and a town once (NN-town-<name>.png) — first frame and painted;
   - one fight: its start, and one attack with its roll card and damage card (NN-fight-*.png);
   - one talk window (a person clicked, the verbs, my words, the reply in the ribbon) (NN-talk.png);
   - the three slider positions once each (NN-layout-2d.png, -hybrid.png, -classic.png);
   - for the style check: the region, a town and one scene of the same land, one screenshot each (NN-style-region.png,
     NN-style-town.png, NN-style-scene.png) — do the two painters (maps and scenes) read as one game?

7. After the first arc ends (the errand done or lost and my account given — or about turn twenty), I play a few turns of
   what comes next. Then ask me, one question at a time, and write MY answers word for word into
   docs/runs/play-2-owner-notes.md (create it from the headings below; nothing else goes into that file):
   a. The three doors: what was behind each? Did any feel like the DM put something there because I looked?
   b. What moved between sessions? Did I see it, or was I told it?
   c. Where did it sag — a turn, a scene, a stretch where nothing pulled?
   d. The second arc: did it come out of what I did in the first, or out of nowhere? Name the thing it grew from.
   e. The villain: do I have a guess yet? From what?
   f. The DM's «Содержание» block (docs/runs/dm-layer-2-report.md, read aloud by me): which line would I word otherwise?
   g. The pictures, screenshot by screenshot: what was out of place — a thing not where the story put it, something drawn
      the story does not have, a place drawn as the wrong kind of place, a town that looks wrong, the look drifting between
      the maps and the scenes, text or a signature in a picture, hotspot dots too loud or too quiet. One line per
      screenshot; «nothing» where I say nothing was wrong.
   h. The surface: the ribbon, the cards (roll, damage, gained/lost), the turn toast, the slider — what helped, what got in
      the way.
   At the top of the file: the date, how many turns, the look I picked in my own words (not the world's text), and which
   slider position I played in.

8. For the planner, the measure — numbers only. Export the campaign's journal (journalOf in
   scripts/eval/dm-layer-2/journal.mjs) to a file OUTSIDE the repository and run
     node scripts/eval/content-metrics.mjs <that journal.json>
   If it does not run against the sandbox as it stands, say so and give me the counts you can read from the DM state
   instead: doors read, empty-seed flags, floating secrets per session, fronts' clocks before and after each session,
   disposition changes. Put the table into one message I can forward. Do not add a verdict of your own.

9. Commit ONLY docs/runs/play-2-owner-notes.md on a new branch claude/play-2-owner-notes (from claude/play-2) and push it
   (git push -u origin claude/play-2-owner-notes). Before committing, show me the file and wait for my «да». Tell me the
   branch name. Stop the sandbox only if I ask.

Budget: my play only (the DM's own calls and the pictures, as any session of mine); no extra paid run.
```

The planner reads back: `docs/runs/play-2-owner-notes.md` on `claude/play-2-owner-notes`, the metrics table of step 8
beside the model player's tables in `docs/runs/dm-layer-2-report.md`, and the owner's screenshots by his own hand.
````

## Needs the owner — nothing to decide before he plays; only what to look at

Nothing to decide before he plays. What to look at:
1. **The play surface** (`walk/shots/step-*-c-after.jpg`, `a7-layout-*`): the ribbon on the right, the hour in its head, the slider
   2D / hybrid / classic; the big reply opening as a page (`*page-open*`), «Page F» to flip.
2. **The pictures** (`walk/style-strip.jpg`, `walk/a6-town-first-frame-painted-region.jpg`): Sunburst's eye-level scenes beside Nano's
   painted maps — one game or two? If two, the fallback is one painter for all, his pick on the strip (amendment 3).
3. **The quiet hotspots** (`a5-scene-at-rest.jpg`, `a5-scene-hover.jpg`): the 4-px dots at 60 % are nearly invisible on a busy painting —
   as specified; Settings → World style → «Show all hotspots» if he wants them louder.
4. **The roll card** (`walk/shots/step-06-e-cards.jpg`; the damage card and the turn toast on `merge-play-2/shots/cards-*.jpg`): the DC
   in the corner is shown by default (amendment 9).
5. **Known, one click**: the first send after the campaign's hidden layer lands may say «Campaign records changed» — «Try again»
   (in `PLAY_PROMPT.md`).
6. **Not in play yet**: battle paintings and token pictures have no app path (procedural figures and tiles in play); `effects-1` comes
   in a later small merge.
