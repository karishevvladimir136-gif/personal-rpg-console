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
- **00:55 Pushed** `claude/town-film-1` 7daa3d02 (Part 1). **Stop, by the owner's choice:** Parts 2 and 3 continue in a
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
