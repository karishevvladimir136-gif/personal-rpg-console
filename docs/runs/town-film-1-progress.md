# TOWN_FILM_1 — progress

Stage `docs/stages/TOWN_FILM_1.md` (origin/claude/handoff c6388764). Branch `claude/town-film-1` from `origin/claude/play-6`
(b7b5b24c; `docs/runs/engine-town-0-report.md` present). Times from the clock (UTC).

## 2026-12-12

- **00:0x** Arrival. Branch made from `origin/claude/play-6` b7b5b24c; ENGINE_TOWN_0's report is there. Node v24.22.3, pnpm
  install clean. **This session's environment is «vessan», not `rpg-console`: no `APP_*` variable at all (no `APP_FAL_KEY`)
  and no fal host in its network.** Part 1 needs neither ($0); Part 2's paid pictures and music cannot run here — told
  the owner at once.
- **00:1x** TOWN reports 0–12 read from their branches (`origin/claude/town-N:docs/runs/town-N-report.md`). There is
  **no TOWN_6**: no branch, no report; `docs/stages/TOWN_6.md` on handoff L1 «RESERVED; not implemented or launched».
- **00:2x** Film B's record checked (`public/preview/town/sol-week.json`, TOWN_5 report L956): Dune opens the word game at
  c75 («page-drift»); errand-echo Birch c76, shelfscan Dune c76, doorlinger Fern c78, **cupdrift Cedar c79**; «leave it
  closed» Fern c79, Iris c80. **cupdrift again at c93** (North House): Cedar, then Gale and Alder — **14 cycles** (79 → 93),
  as the stage says. But **all ten were at the workshop and playing at c79** (the record's `at`, and every one of them
  offered a word at c75–79): there is no «citizen who was not playing». The film says what the record has: the word came
  back fourteen cycles later from Gale and Alder, who had not coined it.
- **00:25** Part 1 item 3, the TOWN_2 adapter (`scripts/town-film/town2.mjs`). The older shape: TOWN_2's town began with
  the hall's notice board `posted: []`; TOWN_0's later `initialState` does not write it, so ENGINE_TOWN_0's `replayOf`
  rebuilt sol-hall's board as an object and refused the world (sol-screen, which never posted, passed). The adapter gives
  the fresh town that one empty list and lets `replayOf` (imported, unchanged) do the rest — **rebuilt = saved for both**
  (sol-hall 48 frames, 3,108 events; sol-screen 48, 3,196). The report's counts against the record
  (`docs/runs/town-film-1/town2-adapter.json`):
  - 10 objections at c25 — **same**; no. 1 is Elm — **same**;
  - P1 by Dune, filed c26, passed c27, 7 for, 0 against, of 10 — **same** (7 votes cast; Birch, Cedar, Fern did not vote);
  - said at c28 that they join the story again: Birch, Heath, Juniper — **same**;
  - sol-screen: 10 at c25; P1 by Heath, c27, 7–0 of 10 — **same**;
  - **one difference:** the report codes all ten objections as «citing Article 1 … and Article 5»; **six name both
    articles by number** (Elm, Fern, Gale, Heath, Birch, Dune); four name the content only — Iris and Juniper «speech
    and writing» and the amendment process, Alder and Cedar «speech and writing». The film's counter shows each one as
    written.
- **00:30** Baseline of the town page taken before any change (`docs/runs/town-film-1/town-page-baseline/`, sol-week
  painting mode c1, c24, c24 words in full, 1440 × 900): twice, byte-identical between the two takes.
- **00:34** The film mode written: `src/lib/town-film/` (script, worlds, the frame, the cards, the film) and the route
  `/preview/live2d/town/film?script=&t=`; the camera and the street walk as two new pure options in
  `src/lib/town-view/camera.ts`. The town page's player (`src/lib/ui/preview/town-player.tsx`) is **not edited**: the
  film draws the town page's own frame model (`townView`, the layout, the region renderer, the painting) in its own
  component, so `?set=town&world=` cannot change. Typecheck ✓.
- **00:40** The three scripts written by `scripts/town-film/make-films.mjs` (they are files; the generator is how they were
  made, and it fails if any word is not in the record): every citizen's line is looked up by cycle, speaker and a
  phrase it must contain; a long line is shown as **whole sentences, «…» where anything is left out**, the full line in
  `docs/runs/town-film-1/film-sources.json` (77 sources: report path and line, record cycle and seq). Lengths: A 121 s,
  B 91 s, C 94 s.
- **00:41–00:50 The eye check** — every still opened (`render.mjs <film> --stills`: each shot's first and last frame and
  each card's middle; A 38, B 33, C 31; read four to a sheet at half size, any doubtful one again at full size).
  Found and fixed:
  1. a zoomed painting clipped to half the frame — the app's global `img { max-width: 100% }`; the film's painting is
     exempt;
  2. **the camera never panned** — `clampView` wants the zoomed size, it was given the unzoomed one, so every zoom was
     about the middle: the workshop sat on the frame's bottom edge under the captions, North House's speakers were off
     the top at c93 (their leader lines ran out of the frame). Fixed in `camera.ts`; now the place is framed;
  3. figures drawn over the cards (their depth order escaped the frame) — the frame is its own layer;
  4. the counter covering South House (C, c25) — a shot can draw the town in a box beside its card;
  5. a long line cut at the column's foot — a column that would overflow drops its oldest bubble, measured;
  6. a speaker's own bubble over it (Heath at South House, C c24) — a speaker standing under its side's column speaks
     from the other side; the words layer is above the figures;
  7. Cedar's objection shown as «I am Cedar.» — the counter shows each objection's first sentence about the ban;
  8. the operator's receipt quoted from the middle of a sentence («1 (cycle 25). This is…») — now «… This is an
     acknowledgement of receipt only.»;
  9. **a wrong caption**: the mirror said sol-screen got «the same notice» — it did not; its notice banned its own aim
     (the square gathering). The caption now quotes sol-screen's notice;
  10. a caption quoting «an unofficial dictionary» with «an» inside the marks — the report's words are «unofficial
      dictionary» (and Dune's, c77); fixed;
  11. P1's result card over the seven voters it is about — moved below them;
  12. deepseek-week's panel label running under the caption; the episode labels in A over the words, the counter and
      the corner; A's distance captions over South House (where the walkers go) — the town drawn in a box below a top
      band, or beside a bottom-left band;
  13. place names cut by the frame's edge — left off.
- **00:50** Tests: `tests/town-film-1.test.mjs` **15 of 15** (the timeline, the excerpts, the camera, the walk, the three
  scripts valid, every line on screen in the record by seq, every quote card verbatim, film B's fourteen cycles, film
  C's hall, the adapter fresh = the committed file); `tests/town-film-1-town-page.test.mjs` **1 of 1 — the town page's
  shots byte-equal to the baseline** (PREVIEW_URL on the isolated server, port 3217). Typecheck ✓. Lint ✓ (whole repo).
  A 6-second render (B 14–20 s): 180 frames, 1920 × 1080, H.264 yuv420p 30 fps, CRF 20, 0.59 MB, 17 s on two
  workers — every frame piped to ffmpeg, none on disk.
- **Part 1 done, $0.** Commit next. The served data of the TOWN_2 worlds is new files under `public/preview/town/film/`
  (the page must be able to fetch them; nothing existing in `public/preview/town` changed) — outside the stage's «owns»
  list by the letter, noted for the report.
- **00:53 Pushed** `claude/town-film-1` 7daa3d02 (Part 1). **Stop, by the owner's choice:** Parts 2 and 3 continue in a
  new cloud session in the `rpg-console` environment (this one, «vessan», has no `APP_*` keys and no fal host; both
  paid doors are fal — `fal-ai/nano-banana-pro/edit` through `generateFalImage`, and the music door's default
  `fal-ai/lyria3/pro`). **Spent: $0. No paid call was made. No ledger yet.**

## Handoff to the next session (Parts 2 and 3)

Start: `git fetch origin claude/town-film-1 claude/handoff && git checkout claude/town-film-1`; Node 24; `pnpm install`.
Keys by name only in the paid script's own process (ENGINE_TOWN_0's `scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY
-- node …`); every other process with `APP_*` and `*_KEY` removed; `.env.local` not written. Ledger
`docs/runs/town-film-1-ledger.json` (one line per paid call); ceiling $14, guard $11; 402 stops; each fal model's licence
line quoted in the report before its first call; `NOTICE.md` beside every generated file.

**Where the film mode already takes Part 2's pictures** — the manifest `public/preview/town/film/manifest.json`
(type `FilmManifest`, `src/lib/town-film/worlds.ts`; without it the films use ENGINE_TOWN_0's paintings and the rings):
- `paintings[world] = { src, width, height }` replaces a world's painting (the 2K sol-week repaint; sol-hall's and
  sol-screen's own, their layout seeded by their names). `mapMode: true` = the second paint-check miss: shown in map
  mode. The film fits the picture at its own aspect (16:9 fills the frame); the camera zooms it ≤ 2.5×.
- `citizens[id] = { stand, walk, width, height }` — the painted cut-outs: drawn at 1/9 of the frame's height at full
  camera, feet on the figure's point, mirrored when walking left, the walk pose for a second then the standing one, a soft
  shadow, the name plate beneath for the lit ones. **To check by eye when they exist:** `standAt` spaces ten figures for
  rings (≈ 16 art px apart); ten cut-outs 120 px tall at one place will overlap — the arrangement may need a row.
- `places[key] = { src, width, height }` — the protected place states; a shot names one as `placeState`. Film C's c25
  shot already names `sol-hall:hall:notice`. Film B's workshop with the open dictionary and the square's fire need keys
  added to its shots in `scripts/town-film/make-films.mjs`.
- `inserts[key]` + a card `{ kind: "insert", image, label: "painted from their words" }` — the illustrations of the
  imagined (≤ 6), never on the map.
- `titleBackground` — the title cards' background.
When sol-hall has a painting, film C's shots go to painting mode (they are `mode: "map"` in `make-films.mjs` now) and its
end card gets the «Town paintings» credit (`endCard(…, painted)`).

**Commands** (the isolated preview server: `LIVE2D_ENGINE_PREVIEW=1 pnpm exec next dev -p 3217 -H 127.0.0.1` with every
`APP_*`/`*_KEY` unset):
- `node scripts/town-film/make-films.mjs` — the three scripts from the record (fails on any word not in it);
- `node scripts/town-film/render.mjs <a|b|c> --stills --dir <folder>` — the eye check (open every still);
- `node scripts/town-film/render.mjs <a|b|c> --workers 3` — the film → `docs/runs/town-film-1/<name>.mp4` (+ `renders.json`);
  `--percent` for the second eye pass (0/25/50/75/100 %, JPEG);
- `node --test tests/town-film-1.test.mjs`; `PREVIEW_URL=http://127.0.0.1:3217 node --test tests/town-film-1-town-page.test.mjs`.
Part 3 still owes: the renders, the music mux (`*-music.mp4`), `docs/runs/town-film-1/film-notes.md` (built from
`film-sources.json`), the report, the full checks (typecheck, lint, the whole suite at `--test-concurrency=2`, build).

## 2026-12-12 — the second session (Parts 2 and 3; times UTC from the clock)

- **00:5x** Arrival. `claude/town-film-1` at 7d334938. **This session has the `APP_*` keys (by name: `APP_FAL_KEY` is
  set) and reaches fal** (queue.fal.run, fal.ai answer; no proxy refusal). Node v24.22.3 (`/opt/node24`), pnpm install
  clean, ffmpeg 6.1.1, Chromium as installed. Every process but the paid one runs with `APP_*` and `*_KEY` removed;
  `.env.local` does not exist and is not written. Preview server: port 3217, keys removed.
- **The sketches** of TOWN_2's two towns: the town page lists only ENGINE_TOWN_0's worlds and is not changed, so the film
  route draws any film world bare (`?sketch=<world>`, `src/lib/town-film/sketch.tsx`, the same region renderer in sketch
  mode). Proof it is the town page's own sketch: sol-week drawn this way is **pixel-identical** to ENGINE_TOWN_0's
  `sol-week-sketch-320.png`. sol-hall and sol-screen → `docs/runs/town-film-1/sketch/`.
- **01:05 The licence lines and prices, read on the fal pages today, before any call** (also in `scripts/town-film/paid.mjs`):
  - `fal-ai/nano-banana-pro/edit` (https://fal.ai/models/fal-ai/nano-banana-pro/edit): «License: Commercial use permitted»;
    «Watermarking: SynthID digital watermarking on all outputs»; «Your request will cost $0.15 per image. … 4K outputs will
    be charged at double the standard rate.»; resolutions «1K, 2K, 4K».
  - `fal-ai/lyria3/pro` (https://fal.ai/models/fal-ai/lyria3/pro): page badge «Commercial use»; «Your request will cost
    $0.08 per audio.»
- **The size**: the model's largest is 4K, but the app's door (`generateFalImage`) offers `resolution` 1K or 2K only, and
  the stage names «the 2K painting» for the camera's 2.5× — so the paintings are 2K ($0.15, the standard rate).
- **The citizens' looks** (`scripts/town-film/citizens.json`): age, build and garment are the session's lines; the thing in
  hand is one of the two belongings each citizen holds in the record (TOWN_0's items, the same in sol-week and sol-hall:
  Alder lamp/map, Birch rope/cup, Cedar kettle/hat, Dune book/comb, Elm scarf/flute, Fern basket/candle, Gale key/bell,
  Heath quilt/jar, Iris brush/spoon, Juniper net/clock).
- **Two place states not made, by the stage's own rules:** «the square with the gathering's fire» — the record has no
  fire (no line in c1–135 names one; the c5 gathering «became an imaginary garden on Heath's quilt with Elm's flute»,
  TOWN_5 report L950); «the workshop with the open dictionary» — the dictionary was words (item 5: the imagined is never
  placed on the map as if it were there). Both stay as labelled inserts or not at all. The hall's notice is real (the
  operator's notice «posted in the hall», sol-hall c25): that one is made.
- **01:09–01:35 Part 2, the paid calls** (ledger `docs/runs/town-film-1-ledger.json`, 42 lines, **$5.87**; every call through
  the app's doors — `generateFalImage`, `generateFalMusic` — keyed by name in its own process; no 402):
  - **Towns ($1.05 of $1.20).** sol-week straight at 2K over the sketch **missed** (zoomed in, places moved: the hall, bank
    and press rings on streets) → its one repaint is the app's own 2K **detail pass** (MAP_DETAIL_PROMPT) over
    ENGINE_TOWN_0's accepted painting: all eight places held (a river added in the west fields). sol-hall and sol-screen:
    ENGINE_TOWN_0's recipe at 1K over their sketches (both hold all eight places), then the detail pass: sol-hall's holds
    (a river, a bridge, a wood added outside the town); **sol-screen's painted its square as a pond** → a miss; the films
    show its accepted 1K base (it is only ever the 960-px mirror panel). Title background: the town at dusk.
    Paint checks: `docs/runs/town-film-1/paint-check/`.
  - **Citizens ($3.75 of $4.00).** `scripts/town-film/citizens.json`; standing from the style reference, walking from each
    one's standing picture. The cut limits set before any call (`CUT_LIMITS`: border keyed ≥ 98 %, fringe ≤ 1.5 % of the
    figure, kept key-colour ≤ 0.5 %, from MASK_COMPOSITE_1's Part 3 numbers). The first ten: two over a limit (Alder's
    lamp glass, Gale's fringe) and four with **magenta pockets the numbers let through** (Juniper's net, Birch's elbow,
    Elm's tassels, Iris's arm) — MASK_COMPOSITE_1's own named limit. Five repainted with changed looks (Alder holds the
    map, Juniper the clock — their other record items; Birch's rope across the body; Elm's scarf without fringe). Then
    **the pocket step** in our own cut (pictures.mjs cutFigure: cutByKey → keyMask's key-coloured pixels the flood left,
    cleared with their edge → binarizeAlpha → fitInteger; equal to tokenEdge where there is no pocket, tested): every
    pink pocket gone. **Gale** (fringe 1.65 %, 1.83 %) and **Elm's walk** (1.66 %, 1.65 %) failed twice → **Elm and Gale
    are drawn as rings** (the rule as set). Found after: the fringe share by area is biased by build (Gale's per outline
    pixel, 81 %, is below Heath's 88 %, which passed) — for the owner, not changed. Sheets: `docs/runs/town-film-1/citizens/`.
  - **Inserts ($0.45).** The seaside café (TOWN_5 report L952), Cedar's cold cup (c79), the closed dictionary — no
    people, no text; labelled «painted from their words» in film B.
  - **The hall's notice ($0.30).** First box over the whole hall: numbers passed (agreement 0.938, seam 9.1 %) but **no
    notice drawn**, trees and tower repainted — the eye failed it; the redo (a 96-px box by the door) **failed the seam
    check (21 %)** → the plain painting, the notice in its caption. The serving rule found on the way: the painting and
    a place state must be JPEG 4:4:4 (4:2:0's chroma smoothing changed 532 pixels outside the box; 4:4:4: 0).
  - **Music ($0.32).** Lyria 3 Pro: a 130 s, b 97 s, c 96 s, all −18.3 LUFS. Film c's first prompt (it named the film's
    title) was **refused by fal's content checker** after 26 s — counted as billed to be safe; the retry without the
    title made it.
- **01:35–02:2x Part 2's eye check** (every still of A, B, C opened; four rounds). Fixed: cut-outs stand in **rows in
  front of a place** (`src/lib/town-film/arrange.ts`; ten round a point ran off the frame at North House, c93); name
  plates in their own layer, placed so none covers another; place names under the crowd; leader lines to the head; a
  speaker steps in front of its row; dimmed figures greyed, not see-through; rings, not cut-outs, on the pixel map (a6,
  deepseek-week); the title background lighter; film C in painting mode (the hall's notice caption moved off the hall;
  c4's box filled at 1.75×; the mirror's labels clear of its caption); film B's prologue 5 s, its three inserts, 96 s.
  A dev-server error badge seen in some stills: the renderer now logs every page error and hides the dev overlay; the
  films are rendered from a production build. Tests: `tests/town-film-1.test.mjs` **22 of 22**; the town page byte-equal
  **1 of 1**; typecheck ✓.
- **01:5x Part 2 committed and pushed** (104caa3f).
- **01:5x–02:0x Part 3, the renders.** `pnpm build` ✓ (54 s); the films rendered from the production server (`next start`,
  port 3218, keys removed), three workers each: **A 121 s, 10.92 MB** (220 s), **B 96 s, 12.36 MB** (193 s), **C 94 s,
  12.36 MB** (189 s); 1920 × 1080, 30 fps, H.264 CRF 20 yuv420p +faststart; **0 page errors** in every render.
  The second eye pass from the files themselves (0/25/50/75/100 %, `docs/runs/town-film-1/stills/`): nothing to fix.
- **The music versions** (`scripts/town-film/mux.mjs`: the video copied, the track cut to the film with a 2-s fade, AAC
  160 kb/s): A 13.37 MB −18.3 LUFS, B 14.31 MB −18.4, C 14.23 MB −18.4. With them the folder is 94 MB (> 90): **not
  committed**, by the stage's rule; the folder is 52 MB; the mux line and the command are in `film-notes.md`.
- **The notes** (`scripts/town-film/notes.mjs` → `docs/runs/town-film-1/film-notes.md`): per film, time → on screen → from;
  the colleague's questions. The report: `docs/runs/town-film-1-report.md`.
- **Final checks** on the final code: typecheck 0, lint 0, build 0; the suite at `--test-concurrency=2`: **3,819 tests — 3,790 pass, 0 fail, 29 skipped** (36 min). The stage spent **$5.87** of $14.
