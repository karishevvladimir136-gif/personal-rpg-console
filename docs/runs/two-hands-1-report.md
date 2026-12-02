# TWO_HANDS_1 — the play surface: click = turn, the place lifecycle with look-ahead, the walk, the repaint rule — report

- **The surface mounts all three screens with the docked box: yes** — scene, region/town map and battle through the existing GL hosts on the game route, the same composer docked under the picture (headless 26/26, desktop and phone; the battle with a synthetic fight injected into the page's own play read, because no fight happened on record).
- **Click → sentence → turn: 12/12** turns committed on the real DM (Claude Opus 5.5 via OpenRouter pinned): 11 made by clicks (way-out, mark, «take», «look»), 1 typed (step 7, to take the party into Saltwick: the records held only the tollgate and Hill Road, so the map had nothing new to click). **No «talk»**: no person was ever on record as present, so no person hotspot was offered (below).
- **Look-ahead had the sheet before the click: 2 of 4 places that opened** (the chapel — sheet *and* painting ready before the click; the tollgate on returning). The other two (Hill Road, Saltwick Market Square) were created by the DM in that very turn — nothing can prepare a place that is not on record yet. In Part 2's trial, all six places of the town the party stood in were sketched and painted, three at a time, within about a minute of opening — before any click (their sheets came from an earlier look-ahead on the stand-in, from the records alone).
- **Time to sketch / to painting after arrival (s): sketch median 3.7, max 16.2; painting median 17.0, max 45.1** (n = 4: chapel 0 / 0, tollgate 0 / 0, Hill Road ≈ 7.4 / ≈ 45.1, Saltwick 16.2 / 33.9). Parts: the sheet 6.6–8.4 s (Sonnet 5.5, the existing sheet writer), the painting 17.4–22.6 s on fal (Nano Banana Pro edit). DM turn: median 31.7 s, max 151.1 s.
- **The walk: yes; reduced motion: yes** — walked on the map in 2 of 4 moves (the chapel: walking → waiting at the mark → arrival → the painted chapel; the trip to Saltwick), walk-back on a refused move and the reduced-motion cut checked on the sandbox (10/10).
- **Repaint rule tests 5/5** (the stage's file 18/18) and exercised once on the real painter (a synthetic «benches → broken»: settle → patch → paste-back, 18 s, $0.15). **Ledger $5.23 of the $12 ceiling** (guard $10 never reached; 55 paid calls, 0 refused, 0 stops) — `docs/runs/two-hands-1-ledger.json`.

Written by **Claude Opus 5.5** (`claude-opus-5-5`; the session did not offer Fable 5.2). Branch **`claude/two-hands-1`** from
`origin/claude/engine-2d-3a` (c2ca5c57, `docs/runs/engine-2d-3a-report.md` present); 2026-12-02; one session. Commits: Part 1
1c94b9b7 · Part 2 3d81e7a4 · Part 3 6dd68d01 · Part 4 9b56ec29 · Part 5 (this report). Progress log:
`docs/runs/two-hands-1-progress.md`. Nothing to `main`. Synthetic campaigns only (ENGINE_2D_3A's coast copied into stand-in
campaigns; «The Ember Fens», made by the wizard from invented words). Nothing from any third-party engine or demo.

## Money — the ledger (`docs/runs/two-hands-1-ledger.json`, one line per paid call)

Every paid call left from **one process**: the sandbox app's server, started with `env -i` and only the system basics, the
proxy, the sandbox's own local Supabase values, `ANTHROPIC_PROVIDER=openrouter`, `OPENROUTER_API_KEY` (from
`APP_OPENROUTER_API_KEY`), `FAL_KEY` (from `APP_FAL_KEY`) and — in production mode only — the app's own sandbox sign-in switch
`APP_SANDBOX_TRUSTED_OWNER=1` (checked in `/proc/<pid>/environ`). Every other process (the sandbox launcher, Docker, builds,
tests, Playwright, scripts) ran with every `APP_*` and `*_KEY` removed. `.env.local` was never written. The calls went
through the app's own doors (`anthropic-endpoint.ts` → OpenRouter; `generateFalImage` → fal); a preload loaded into that
one process (`scripts/engine/two-hands-1-door.mjs`) added `provider: { order: ["anthropic"], allow_fallbacks: false }` to every
OpenRouter messages request (OpenRouter named «Anthropic» as the provider on every reply that names one), wrote the ledger
line, and would have refused every paid call past $10 or after a provider 402 (never needed). After the walk-through it was
changed to ask the app's door helper (`anthropicDoorOf`) which door a URL is, instead of naming the hosts itself (the
provider test allows host names in that helper only); the behaviour is the same, checked without a network call.

| model / endpoint | calls | $ | what for |
|---|---|---|---|
| `anthropic/claude-opus-5.5` | 22 | 3.339 | 12 DM turns; 2 hero builds and 1 opening (wizard); **7 hidden-layer preps** (the app's own, on a campaign's first `/play` reads — 2 in Part 2, 5 at once in Part 5's first minute, $0.95) |
| `fal-ai/nano-banana-pro/edit` | 11 | 1.650 | 10 place paintings (6 in Part 2, 4 in the walk-through) + 1 patch |
| `fal-ai/flux-2-pro` | 6 | 0.180 | «The look of this world», three looks, twice (the first wizard try stopped at the pick) |
| `anthropic/claude-sonnet-5.5` | 4 | 0.058 | the sheets written ahead (the existing sheet writer) |
| `anthropic/claude-haiku-5.5` | 12 | 0.001 | the DM loop's small per-turn calls |

By part: **Part 2 $1.25** (the paid trial) · **Part 5 $3.98** (the wizard, twelve turns, the look-ahead, the patch). Prices:
OpenRouter usage at list (docs/MODELS.md; Sonnet/Haiku as the app prices them) — the ledger's Opus prices match the app's own
`costUsd` logs to the cent — and fal at list (Nano Banana Pro $0.15 an image, FLUX.2 [pro] $0.03). The fal balance was not
read (the key lived only in the server process). Licence lines as quoted by ENGINE_2D_3A: Nano Banana Pro edit «License:
Commercial use permitted»; FLUX.2 [pro] «Commercial use».

## What was built (Parts 1–4)

- **Part 1 — the surface** (`src/components/play-surface/*`, mounted for `game` in `src/app/campaigns/[campaignId]/[screen]/page.tsx`):
  the screen is chosen by the records (`surface-states.ts`: a fight → battle; a settlement the party stands in → its town map;
  any other place → its scene; a region-level place or none → the region map); tabs Map / Scene / Battle and the crumbs are
  navigation only. The box is the text screen's own composer (same draft, send and turn), one line that grows; Enter sends.
  Journal and sheet drawers. «Text only» shows the classic screen and comes back. Hover names a thing (the hosts' tips); a
  click opens the verbs that fit it (`intent-sentence.ts`: person look · talk · go, object look · take · use, a passable
  feature look · use · go, exit look · go, mark go) and writes the sentence; every click passes `acceptIntent` first.
- **Part 2 — the lifecycle** (`src/lib/live2d/engine/lifecycle.ts`, `src/lib/server/media/paint-place.ts`, `src/app/api/place/[action]/route.ts`,
  `use-place-lifecycle.ts`): stages read from records; the sheet ahead by the existing sheet writer; the sketch drawn by the
  client (GL sketch mode, labels off, 320 × 192 ×4) and posted with the points of its things, which become the hotspots'
  records; the painting on Nano Banana Pro edit (the sketch + the campaign's style reference, 3A's obedience prompt) through
  the app's fal door, stored as a `scene` picture; a queue of 3, nothing new while the DM's turn is open; the painting fades in
  over the sketch (1 s; reduced motion = cut); a failed painting leaves the sketch and says nothing; «Paint the places»
  (off = quiet, sketches only) in the sheet drawer. Paintings are read through `GET /api/place/picture` (same origin: the app's
  own picture URL redirects to the storage host, which taints a WebGL texture — they drew black).
- **Part 3 — the walk** (`src/lib/live2d/engine/walk.ts`, `use-walk.ts`): route bend (region), via the square (town), A* over
  legal cells (battle); 3 s / 1.5 s / 0.25 s a cell; a «go» sentence sends the figure off at once, the record decides —
  arrived → the walk finishes and the place opens; the turn committed and the party still here (4 s grace) → it walks back;
  a record move without a click walks too.
- **Part 4 — the repaint rule** (`repaintPolicy`, `sheetDiff` in `lifecycle.ts`; `settle` / `patch` / `adopt`): layers and
  figures never repaint; a changed feature is one patch round it; a new place the full chain; a request in words nothing.
  The painting's record keeps the sheet it was made from, so the diff is real; the patch is pasted back by the client into the
  old painting inside its box only.

## The walk-through (Part 5; `scripts/engine/two-hands-1-walk.mjs`, `docs/runs/two-hands-1/walk/`)

The sandbox app (local Supabase in Docker; the paying server in dev mode — see «Found» for production), Playwright, a fresh
campaign by the wizard: «The Ember Fens» (invented words: a fen country, the market town Saltwick, a tollgate, a chapel of
the Drowned Saint), hero Ysolde Marr, Claude Opus 5.5 at medium / high, the look «muted watercolour and ink…» (three FLUX.2
looks, the first picked), the opening proposed and played. Then twelve steps, each a click (or one typed sentence) and Enter,
screenshots desktop before and after (and mid-walk) and the phone after: `walk/shots/` (48 files), `walk/key-moments.jpg`,
`walk/phone-strip.jpg`; the stopwatch per step `walk/stopwatch.md` and `walk/steps.json` (with the lifecycle's own timeline).

| step | click → sentence | DM s | what opened | sheet before | sketch / painting s after arrival |
|---|---|---|---|---|---|
| 1 | exit «Tollhouse Door» → «I go to Tollhouse Door.» | 151.1 | (stayed) | — | the tollgate's painting landed 9 s after the turn |
| 2 | exit «North Causeway» | 33.1 | (stayed) | — | — |
| 3 | object «Barrier Pole» → **take** | 21.8 | (stayed) | — | — |
| 4 | exit «Hill Road» | 31.4 | **Hill Road** (new) | no | ≈ 7.4 / ≈ 45.1 (from the lifecycle timeline) |
| 5 | exit «North tollgate» | 33.0 | the tollgate | yes | 0 / 0 |
| 6 | «Barrier Pole» → look | 23.7 | (stayed) | — | — |
| 7 | *typed*: «We take the Hill Road up into Saltwick and make for the market square.» | 49.4 | **Saltwick Market Square** (new), walked | no | 16.2 / 33.9 |
| 8 | exit «Chapel of the Drowned Saint» | 35.6 | (stayed: the DM narrated the approach) | — | — |
| 9 | **mark** «Chapel of the Drowned Saint» on Saltwick's map → «We go to …» | 27.5 | **the chapel**, walked → waited → arrived | **yes** | **0 / 0** (painted ahead) |
| 10 | exit «Chapel Door» | 21.7 | (stayed) | — | — |
| 11 | «Altar» → look | 32.0 | (stayed) | — | — |
| 12 | «Benches» → look | 24.8 | (stayed) | — | — |

Then the patch, once, on the real painter: the chapel's sheet saved again with the benches `broken` (through the store's own
`scene.save` as a model write would — synthetic, because nothing in a turn writes a sheet today) → the surface: `changed` →
settle → `patch` (benches) → Nano edit 18 s → paste-back → adopted; the rest of the chapel unchanged:
`docs/runs/two-hands-1/patch/patch-before-after.jpg`.

## Found (not this stage's files; for the owner and the merge)

1. **The DM records a place only when the party arrives**, so the look-ahead cannot prepare it: in twelve turns the records
   held 4 places; the world text's named places (the Lantern and Hook, the ropewalk, Mossgate) never became `known`.
2. **«Talk» needs a person on record as present**: the tollgate's sheet put Hobb Fenner (an NPC on record) at the tollhouse
   door, but the play record's present list held only the hero all game, so the existing rule offered no person hotspot.
3. **The hidden-layer prep ran five times at once** in the campaign's first minute (five Opus calls, $0.95), apparently once
   per `/play` read while the first was still running (2 in Part 2's campaign likewise).
4. **The wizard's world step can stay on «Loading Worlds…» for good**: pressing «New campaign» before the library has read its
   own world list (the picker's own read is cancelled when the list arrives, and the late list is not used). Waiting a few
   seconds avoids it. On a production build (`next start`) it happened every time in this container.
5. `next dev` started in a checkout that holds a `next build` output answered some requests with «Unexpected end of JSON
   input» until `.next` was removed (an environment note).
6. The first paid wizard try failed at the look step (my script did not pick a look first): it paid for a hero and three looks
   ($0.19) and left an unfinished campaign in the sandbox.

## Needs the owner

1. **The verbs' wording**: the row — EN «look · take · use · talk · go», RU «осмотреть · взять · использовать · поговорить ·
   идти»; the sentences — «I take the lantern.» / «Беру: фонарь.», «I use …» / «Использую: …», «I look at …» / «Осматриваю: …»;
   talk — «I talk to the hostess: » / «Хозяйка, — говорю я. — » (Russian avoids declining a name it cannot decline). Change any.
2. **The docked box on the phone**: under the picture (the picture 56 % of the screen height), the turn's text above one line
   that grows; drawers as sheets from below (`walk/phone-strip.jpg`, `part1/phone-*.jpg`).
3. **The speeds**: a route 3 s whatever its days, a town 1.5 s, a quarter second a cell; 4 s before a refused move walks back.
4. **A failed painting** now stays a sketch and says nothing (a «painting…» badge only while it is asked). Say if it should
   say so.
5. **What the sheet writer and the DM loop would need changed (listed, not done):**
   - the DM loop records the places a scene names as `known` (not only on arrival), so the look-ahead can prepare them and
     the map can offer them;
   - the DM loop keeps «who is present» current (the play configuration's present list), so a named person is clickable;
   - the bookkeeper's record diff names a changed feature (a broken barrel, a fire) as a new sheet revision from the model —
     today no turn writes a sheet, and an owner's sheet edit keeps the painted status (the store's rule), so `changed` is
     reached only by the old redraw;
   - the sheet writer gives each thing a rough place (left/middle/right, back/front) — the layout is this stage's guess
     (`sheetLayout`) until then; it records a person it names as an entity, or says it has none;
   - the region prep is written when a map first needs it (today only the region painter writes it), so kinds and routes
     exist for the map and the look-ahead (this campaign had none: no routes, unkinded marks);
   - one hidden-layer prep in flight per campaign.
6. **Turn frames**: the surface does not ask for the Stage V frame of each turn (the place's painting is the picture); the
   text-only screen still does when frames are on. Say if the surface should too.

## What we expected (planner) and what happened

- «The look-ahead has the sheet before the click in most places on the region but not inside a town entered for the first
  time»: on the region it never had the chance — the two region places were created by the DM in the turn that reached them;
  inside the town it did (the chapel was sheeted and painted before the click). In the Part 2 trial the six places of a town were
  sketched and painted within about a minute (3 at a time).
- «The painting lands in 20–40 s and the sketch is playable from the first second»: the painting 17.4–22.6 s on fal, 34–45 s after
  arrival for a place created in the turn (sheet + sketch post + painting + a 3 s board read); for a brand-new place the first
  seconds show «The DM is setting this place down…» until its sheet exists (7–16 s), then the sketch, playable at once.
- «The rule a DM session breaks first is the repaint rule»: no DM turn could order a repaint — the rule reads only the diff,
  and in this base no turn writes a sheet at all.

## Verification

- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ (the whole repository) · `pnpm build` ✓ — on the final code, keys removed.
- `tests/two-hands-1.test.mjs` **18/18** (Part 1: 3, Part 2: 6, Part 3: 4, Part 4: 5).
- Headless on the sandbox: the surface **26/26** (`docs/runs/two-hands-1/part1/check.json`), the walk **10/10**
  (`part3/walk-check.json`), 0 page errors, 0 off-site requests.
- Full suite (`node --test --test-concurrency=2 tests/*.test.mjs`, one run, keys removed, after the walk-through): **3,200
  tests — 3,169 passed, 3 failed, 28 skipped**. One failure was this stage's: `anthropic-providers-1` «no hard-coded
  endpoint» (the door preload named the provider hosts) — fixed (it asks the app's door helper), that file now 11/11. The
  other two, `fix-s3-accept-b` Б2 and Б3, fail identically on the base commit c2ca5c57 (checked in a worktree: 2 of 6 there and
  here; ENGINE_2D_3A recorded them too). 3A's other two base failures (`mega-dm-bakeoff-completion`, `mega-dm-living-smoke`)
  passed in this run.
- Not verified: a real phone or GPU (software GL here: the walk drew few frames per second in the headless checks); the
  walk-through on a production server (finding 4: it ran on the dev server); a «talk» click on the real DM (no person on record
  as present); a fight on the surface with the real DM (none happened; the battle was checked with a synthetic fight).

## What was built where

`src/components/play-surface/{play-surface.tsx,surface-box.tsx,surface-states.ts,use-place-lifecycle.ts,use-walk.ts,play-surface.module.css}` ·
`src/lib/live2d/engine/{intent-sentence,lifecycle,walk}.ts` · `src/lib/server/media/paint-place.ts` · `src/app/api/place/[action]/route.ts` ·
the game route (`src/app/campaigns/[campaignId]/[screen]/page.tsx`: `game` → the surface) · `tests/two-hands-1.test.mjs` ·
`scripts/engine/two-hands-1-{seed,check,walkcheck,door,walk,ledger,stopwatch}.mjs`. No existing engine, sheet-writer, dm-loop,
server/dm, scripts/eval, battle, figure, tile, scene-state, region-state or sketch file was changed. `DEV_STATUS.md` was not
touched (four branches run in parallel; the merge stage reads the reports).
