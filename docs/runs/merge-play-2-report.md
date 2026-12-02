# MERGE_PLAY_2 — one branch for the owner's test game — report

- **Merged with 2 conflicts**, both `DEV_STATUS.md` (3A↔3B; 3C/3A/3B↔DM_LAYER_2 — every section kept) — `engine-2d-3a` + `engine-2d-3b`, `engine-2d-3c`, `two-hands-1`, `engine-town-0` (its report was in: amendment 2), `dm-layer-2`, in the stage's order; **`effects-1` left out** (no report on its branch: amendment 8).
- **The owner's decisions applied: 6/6** — tokens the default figure way (procedural the fallback), the grid only round the legal moves with `#`, side colours from the campaign's palette, the three adding paintings out, the painter by task (amendment 1: **Sunburst for the scenes by 3C's Way B — the best found/lost on 3C's table, 32/35, 3 lost, 0 other — Nano Banana Pro edit for the maps**, each the other's fallback), the rim list and the detail pass for every town.
- **The player's-notes fixes: 6 of 6** — the hour in the status line («Day 2 · morning, about 7»; «by the light, about …» in the DM's words), the change list without noise, journal lines that say what changed, out-of-game notes only when the prose did not carry it, the DC ladder, the length reminder; plus amendment 10 (a)–(f) and the wizard's «Loading Worlds…» race.
- **Suite: {{SUITE}}**.
- **The paid walk-through: {{WALK}}**.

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
cancelled for it never holds the wait) — the walk-through pressed «New campaign» after half a second ({{WIZARD}}).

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

{{CHAIN}}

## Step 6 — the paid walk-through

{{WALKTHROUGH}}

## Style drift (amendments 3–4)

{{DRIFT}}

## `docs/PLAY_PROMPT.md` (in full)

{{PLAYPROMPT}}

## Needs the owner — nothing to decide before he plays; only what to look at

{{NEEDS}}
