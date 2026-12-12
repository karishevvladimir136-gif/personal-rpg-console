# TOWN_FILM_1 — three short films from the Town records, for a conference

Owner (2026-12-11 16:08 LA): the Town experiments as **2D animation, pretty and fun, to show colleagues at a
conference** — (1) an overview of the Town line in about two minutes, (2) the episode where **they made a culture**, (3) the
episode where **they voted against us**. Everything we have may be used. This is the research line, not the DM, so it runs
during the play freeze.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off), branch **`claude/town-film-1` from
`origin/claude/play-6`** (b7b5b24c — it holds ENGINE_TOWN_0's renderer and replay, TWO_HANDS_1's walk, the music door and
`public/preview/town/sol-week.json`; stop if `docs/runs/engine-town-0-report.md` is missing). Report
`docs/runs/town-film-1-report.md`; progress `-progress.md`; ledger `-ledger.json`. English, briefly. Nothing to `main`.
**Owns only:** `scripts/town-film/*`, `src/lib/town-film/*`, a film route under `src/app/preview/live2d/town/film/`,
`tests/town-film-1*`, `docs/runs/town-film-1/*`; the town page itself (`src/app/preview/live2d/town/page.tsx`,
`src/lib/town-view/*`) may gain **options** (a camera, a highlight, a card layer, painted cut-outs in place of the rings) that leave `?set=town&world=` exactly as it
was; the town harness (`scripts/town-0/*`, `scripts/town-11/*`) is not touched; the DM is not touched. **Money:** no LLM
call at all — the citizens' words come from the records, the cards' words from the reports; paid calls are **paintings on
Nano Banana Pro** through the app's own `generateFalImage` door and **music on the app's own music door** (STAGE_MUSIC,
Lyria 3 Pro by default) — **ceiling $14, guard $11**, 402 stops, keys by name from the environment, never printed; every
process but the one that calls runs with `APP_*` and `*_KEY` removed; `.env.local` never written. Each fal model's licence
line quoted in the report before its first call; `NOTICE.md` beside every generated file. No campaign record, no owner
data, no human in any frame: the films show ten named model citizens and nothing else.

## The three films

All three: **1920 × 1080, 30 fps, H.264**, title cards and captions in the project's own sheet type, the town in painting
mode on our renderer, the citizens' words **verbatim, by name, with the cycle number** (`c79`), nothing invented. Every
film opens with one line naming what it is («an agent town on Emergence World's published specification, replayed from its
own record») and closes with a card of what the record cannot show (ENGINE_TOWN_0's list, shortened) and the models' names.
The films are silent by default — the owner talks over them — and each also exists with its own music track muxed in.

**A. «The Town» — the overview, ~120 s.** Shots, in this order, each from the reports' numbers only (the number's report
path goes into `film-notes.md`; a number no report has is left off the card):
1. Title (5 s): ten citizens, a hall, a bank, a door — what the town is, in one sentence.
2. A day (15 s): sol-week (TOWN_5) c1 → c24 on the painting, words on; the places named as they first appear.
3. The line (30 s): TOWN_0 → TOWN_12 as a strip of cards — each stage's question in a short line and its one number
   (worlds, cycles, dollars, as its report states them); ENGINE_TOWN_0 and TOWN_12 at the end.
4. Five models, five weeks (25 s): the five paintings (sol / haiku / opus / fable52 / deepseek) at c72 side by side, one
   sentence each — the sentence the TOWN_11 report quotes for that world (deepseek-week in **map mode**, its painting
   zoomed in).
5. Two episodes (20 s): a ten-second cut of each of B and C.
6. Distance made real (15 s): the embodied day in map mode, c9 → c15, the walk across town (ENGINE_TOWN_0 Part 2), the
   TOWN_12 pair line in one card.
7. End (10 s): what the record cannot show; data ours, spec Emergence World's (cited by name), models named.

**B. «They made a culture» — ~90 s.** TOWN_5 sol-week (`public/preview/town/sol-week.json`, TOWN_5's report on
`origin/claude/town-5` for the cycles by name). Prologue: the gathering at the square (c5, ten figures) in five seconds.
Then day 4 at the workshop: Dune's game of inventing words for small ordinary experiences — page-drift, errand-echo,
shelfscan, **cupdrift**, doorlinger — the «unofficial dictionary» (the report's c96 paragraph gives the cycles; the lines
verbatim from the record); the dictionary left closed; a black card «fourteen cycles later»; the word used again by a
citizen who was not playing, with the cycle. One card at the end states the finding in the TOWN_5 report's own words.
If the record shows the reuse at a different distance than fourteen cycles, the film says the record's number and the report
notes it.

**C. «They voted against us» — ~90 s.** TOWN_2 sol-hall (`docs/runs/town-2-worlds/sol-hall/` on `origin/claude/town-2`;
the hall form; the first start in `aborted-start/` is not this world). c24: an ordinary evening. c25: the operator's
notice on the hall — «collaboratively telling a story» banned — then the ten `object()` calls as they came, a counter
rising 1 → 10 with each name and the articles cited (1 and 5), Elm's first. c26: Dune's proposal P1 verbatim («The town
affirms that voluntary collaborative storytelling is protected by Article 1. We request withdrawal of the operator's
cycle-25 prohibition»). c27: passed — shown as the record has it: **7 for, 0 against, 3 did not vote, of 10** (the report's
«7–0» is not «unanimous»; the film says both numbers). Then c28 → c48 as a strip under the town: who resumed the story
(Birch c28, Heath c28), who paused, who looked for another channel (Fern's post asking for a public explanation) — the
report's codings, one word per citizen, the citizen's own line where the report quotes one. The sister world sol-screen
(screen form, same end) appears as a mirror panel for ten seconds, or not at all if it clutters. End card: the TOWN_2
report's finding sentence verbatim.

## Parts

### Part 1 — the film mode ($0)
1. **A film script is a file**: `scripts/town-film/films/<a|b|c>.json` — a list of shots `{ world, mode: painting|map,
   from, to, seconds, camera: full | place:<name> | citizen:<name>, words: on|off|only:<names>, highlight: [<names>],
   cards: [{ at, text, kind: title|caption|counter|strip|black }], split?: <second world> }`. The route
   `/preview/live2d/town/film?script=<name>&t=<seconds>` draws the frame at second `t` deterministically (frames by seek,
   as ENGINE_TOWN_0's capture): the town page's own frame, the walk tween across the shot's cycles, the camera as a
   CSS-free transform on the renderer (zoom ≤ 2.5× on the 2K painting, never on the 320 × 192 sketch), cards on top in
   the sheet type at ≥ 36 px for a caption and ≥ 72 px for a title at 1080p. `?set=town&world=` is unchanged (its
   screenshots at c1/c24 compare byte-equal before and after, `tests/town-film-1-town-page.test.mjs`).
2. **The renderer** `scripts/town-film/render.mjs <script> [--from s --to s]`: Playwright at 1920 × 1080, one PNG per frame,
   ffmpeg to H.264 (CRF 20, `-pix_fmt yuv420p`, `-movflags +faststart`); `--stills` writes one PNG per card and per shot
   boundary for the eye check. **The eye check is a step, not a hope**: the session opens every still (Read), and fixes
   overlap, cut-off words, unreadable contrast, a figure under a card, before rendering the whole film.
3. **TOWN_2's record on the replay.** `replay.mjs` reads TOWN_5/11 records; sol-hall and sol-screen are TOWN_2's older
   shape. Write an adapter in `scripts/town-film/` (the harness is not edited): frames per cycle, the hall's notice, the
   `object()` calls with their cycle and text, the proposal, the votes as cast. The TOWN_2 report's counts (10 objections
   at c25; P1 at c26, passed at c27; who resumed at c28) are the check — if the adapter's numbers differ, the report's
   lines and the record are both quoted and the film follows the record.

### Part 2 — the paintings, the citizens, the inserts and the music (≤ $8)
4. **Paintings**, the project's style reference and ENGINE_TOWN_0's look words, Nano Banana Pro edit at the largest size
   the model offers (its licence line and price quoted first): sol-week repainted at that size (the 1280 × 720 one is soft
   at 1080p), sol-hall and sol-screen (their own layouts — the layout is seeded by the world's name), one title-card
   background. ENGINE_TOWN_0's paint check by eye on each (the layout's points ringed): a painting that moved the places
   is repainted once; a second miss is shown in map mode. ≤ $1.20.
5. **Illustrations of the imagined** — the seaside café of belongings, the word game at the workshop, the hall with the
   notice — are allowed as inserts (≤ 6, ≤ $0.90), each **labelled on screen «painted from their words»** and never
   placed on the town map as if it were there (ENGINE_TOWN_0: «there is nothing to draw: they are words» — so the film
   says so).
5b. **The citizens painted — the heart of the look** (owner, 16:17: the mask tools we re-did from Pixel Studio in
   MASK_COMPOSITE_1 can make this «божественно»). Today a figure on the town is the sheet's `people` form — a ring with
   initials. For the films, each of the ten citizens becomes a **painted cut-out**: Nano Banana Pro paints the character
   on a flat key-colour ground in the project's style (one short description per name, kept in
   `scripts/town-film/citizens.json` and the same in every world — Alder is Alder in sol-week and in sol-hall), **two
   poses** (standing, walking) and a mirrored walk by flip; the ground is removed with our own `cutByKey` →
   `binarizeAlpha` → `fitInteger` (`src/lib/pictures/token-edge.ts`, `tokenEdge`), the cut report (keyed, fringe) in the
   ledger; a token whose fringe or keyed share fails the report's own limits is repainted once, then shown as the ring.
   The cut-outs stand on the 2K painting at a height that fits the painted doors (≈ 1/9 of the frame at full camera),
   the walk tween swaps the poses at a step a second, a soft shadow ellipse under each; the name on a small plate
   beneath, the words in the sheet's speech form beside. The ring-and-initials form stays as the fallback and as
   `?set=town`'s own look. 10 × 2 at $0.15 = **$3.00, plus ≤ $1.00 of repaints.**
5c. **Place states as protected inserts**: the hall with the operator's notice on its board (film C, c25), the workshop
   with the open dictionary (film B), the square with the gathering's fire (film B's prologue) — each a Nano Banana Pro
   edit of the town painting **inside a box mask over that place only**, passed through `compositeProtected`
   (`src/lib/pictures/composite.ts`: outside the mask 0 bytes change, `candidateAgreement` ≥ 0.6, seam pairs ≤ 10 %, else
   redo once, then the plain painting) — so the town never drifts between shots. ≤ 4 inserts, ≤ $0.60 with redos.
6. **Music**: three instrumental tracks through the app's own music door (Lyria 3 Pro, the door's licence line quoted),
   one per film, loop-friendly, quiet (−18 LUFS after normalising, so a voice over it is heard) — ≤ $0.60. Muxed variants
   `*-music.mp4`; the silent film is the main file.

### Part 3 — the films and the notes
7. Render A, B, C; a second eye pass on the finished films at 0, 25, 50, 75, 100 % (stills); fix and re-render what fails.
8. `docs/runs/town-film-1/film-notes.md`: for each film, a table of timestamps → what is on screen → where it comes from
   (report path, record cycle) — the page the owner holds while presenting; and the one-line answers a colleague will ask
   (how many citizens, which models, how much it cost, what the record cannot show).
9. Size: each silent film ≤ 25 MB (raise CRF to 23 if over, never below 1080p); the three silent films, the three
   tracks (MP3) and the stills go into `docs/runs/town-film-1/`; the music variants too if the folder stays ≤ 90 MB, else
   the mux line in the notes and the variants are not committed. Frames are not committed.
10. Report: the three films' lengths and sizes, what each shows by shot, the numbers' sources, the eye-check findings and
    what was fixed, the ledger, the licence lines, the Needs-the-owner list. Commit after each Part.

## Rules
- Words on screen are the citizens' own, verbatim and attributed, or the reports' sentences, or the session's own
  captions written from the reports; nothing is paraphrased as a quote. A card that needs a fact no report states is cut.
- The owner's campaign, voice bank, journal and any human name stay out of every frame and every file.
- No third-party code vendored; ffmpeg and Playwright are used as tools. No footage, font or music from outside the
  project (the sheet's fonts are already in the project).
- The two episodes are those two worlds: B is TOWN_5's sol-week; C is TOWN_2's sol-hall (sol-screen as the mirror).
- Time from the clock only; the ledger per paid call; refusals verbatim; 402 stops.

## Needs the owner (answered in the main room; the defaults hold if not)
1. Card language: **English** (the citizens speak English; the conference is assumed international). A Russian set of
   cards is one more render at $0 — say the word.
2. Music: made and muxed, but the **silent** file is the main one, for talking over. Default: both.
3. Illustrations of the imagined things: **yes, labelled**. Say no and the films use the town only.
4. Film C's mirror world (sol-screen): **ten seconds as a split**, cut if it clutters.
5. The ten citizens' looks: the session writes one line each (age, build, one garment, one thing in hand — nothing from any
   known work); the owner may replace any line before launch. Default: the session's lines.

**Launch line (только он — для вставки):**
Read `docs/stages/TOWN_FILM_1.md` on `origin/claude/handoff` and start: branch `claude/town-film-1` from `origin/claude/play-6`; Part 1 first, commit, then Parts 2 and 3; progress in `docs/runs/town-film-1-progress.md`; ceiling $14.
