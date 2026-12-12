# TOWN_FILM_1 — report

Stage `docs/stages/TOWN_FILM_1.md` (origin/claude/handoff). Branch `claude/town-film-1` from `origin/claude/play-6`
(b7b5b24c). Part 1 (the film mode, $0) in the first session; Parts 2 and 3 in this one. Progress:
`docs/runs/town-film-1-progress.md`. Ledger: `docs/runs/town-film-1-ledger.json`. The presenter's page:
`docs/runs/town-film-1/film-notes.md`.

## In short

- **Three films, done**, in `docs/runs/town-film-1/`. All are 1920 × 1080, 30 fps, H.264 (CRF 20, yuv420p, +faststart),
  silent, and each also exists with its own music. **The music versions are not committed**: with them the folder would be
  94 MB, over the stage's 90 MB, and it is 52 MB without them. `node scripts/town-film/mux.mjs` makes them again in
  seconds, at $0.

  | film | length | silent (committed) | with music (made and checked; not committed) |
  |---|---|---|---|
  | **A «The Town»** | 121 s | `a.mp4` 10.9 MB | `a-music.mp4` 13.4 MB, −18.3 LUFS |
  | **B «They made a culture»** | 96 s | `b.mp4` 12.4 MB | `b-music.mp4` 14.3 MB, −18.4 LUFS |
  | **C «They voted against us»** | 94 s | `c.mp4` 12.4 MB | `c-music.mp4` 14.2 MB, −18.4 LUFS |

- **The look:**
  - the towns are painted at 2K;
  - eight of the ten citizens are painted figures that walk the streets (Elm and Gale stay rings; see «Needs the owner» 1);
  - three illustrations are «painted from their words»;
  - every citizen's line is verbatim, by name and cycle.
- **Money: $5.87 of the $14 ceiling** (guard $11, Part 2's cap $8). Pictures $5.55, music $0.32. No 402.
- **No LLM call, no owner data, no real person in any frame**: the only figures are the ten named citizens, and the
  inserts have no people at all. `.env.local` was never written; every process except the paid one ran with `APP_*` and
  `*_KEY` removed. The town page `?set=town&world=` is byte-equal to its baseline.

## The films, shot by shot

The full table (time → what is on screen → where it comes from) is in `film-notes.md`. In short:

**A «The Town»** (121 s):
1. Title over the painted town at dusk (6 s). One sentence on what the town is, from the TOWN_0 report.
2. A day: sol-week c1 → c24 on the 2K painting (15 s). The words are on; each place is named as someone first goes there.
3. The line, TOWN_0 → TOWN_12 (30 s). Each card is one question and the number its report states. TOWN_6 is «reserved, not
   run».
4. Five models, five weeks (25 s). The five towns at c72 side by side, each with the TOWN_11 report's sentence;
   deepseek-week is shown in map mode.
5. Two episodes (20 s): B's «cupdrift» coined and back fourteen cycles later; C's ten objections and the vote.
6. Distance made real (15 s): the embodied day in map mode, c9 → c15, Birch's walk across town, and TOWN_12's pair line.
7. End (10 s): what the record cannot show, the specification cited by name, the models named.

**B «They made a culture»** (96 s):
1. Title, then the gathering at the square at c5, all ten in two rows (5 s).
2. Day 2's seaside café, an insert painted from the TOWN_5 report's words.
3. Day 4 at the workshop, c75 → c79: page-drift, errand-echo, shelfscan, the «unofficial dictionary», doorlinger,
   cupdrift. The words are verbatim, each with its speaker in front.
4. Two more inserts: Cedar's cold cup, and the closed dictionary (Gale, c79: «I’ll let the last page stay blank…»).
5. Black card: «fourteen cycles later».
6. c93 at North House: Cedar, Gale and Alder use «cupdrift» again.
7. The TOWN_5 report's finding, word for word, then the end card.
8. As Part 1 found, all ten were playing at c79, so no citizen «who was not playing» exists. The film says what the record
   has: the word came back from Gale and Alder, who had not coined it.

**C «They voted against us»** (94 s):
1. Title. Then c24, an ordinary evening: Heath's story line and Gale's good night.
2. c25: the operator's notice, then the counter rising 1 → 10, each objection with its grounds as written (Elm first).
3. c26: Dune's P1, verbatim.
4. c27: «7 for, 0 against, 3 did not vote, of 10». The report writes «7–0»; the film says both.
5. c28 → c48: the strip of each citizen's coding (resumed / paused / another channel), each with its own line.
6. The mirror sol-screen as a split, for nine seconds.
7. The TOWN_2 report's finding, word for word, then the end card.

## Part 2 — the pictures and the music

**Licence lines and prices**, read on the fal pages on 2026-12-12 before the first call (`paid.mjs` LICENCES; the ledger's
first line per endpoint):
- `fal-ai/nano-banana-pro/edit`: «License: Commercial use permitted»; «Watermarking: SynthID digital watermarking on all
  outputs»; «Your request will cost $0.15 per image. … 4K outputs will be charged at double the standard rate.»
- `fal-ai/lyria3/pro`: page badge «Commercial use»; «Your request will cost $0.08 per audio.»

**The towns ($1.05 of $1.20).** Every painting went through the app's door at 2K, the largest size the door offers (the
model also offers 4K at double the price; the stage names «the 2K painting»).
- **sol-week:** painting it straight at 2K over the sketch **missed**. It zoomed in and the hall, bank and press moved
  (`paint-check/sol-week-straight-2k-check.jpg`). Its one repaint is the app's own detail pass (`MAP_DETAIL_PROMPT`, «add
  detail inside the lines; move nothing») over ENGINE_TOWN_0's accepted painting. All eight places hold. A river was added
  in the western fields.
- **sol-hall and sol-screen:** first ENGINE_TOWN_0's own recipe at 1K over their sketches. The film route draws them bare
  at `?sketch=<world>`, pixel-identical to the town page's sketch. Both bases hold all eight places.
  - sol-hall's detail pass holds them too: it adds a river, a bridge and a wood, all outside the town.
  - sol-screen's detail pass **painted its square as a pond**, so it is a miss. The film shows its 1K base, which is sharper
    than the 960-px mirror panel it fills.

The check sheets (the layout's points ringed) are in `paint-check/`.

**The citizens ($3.75 of $4.00).**
- Each citizen's look is one line in `scripts/town-film/citizens.json`. The thing in hand is one of the citizen's two
  belongings in the record.
- The standing pose is painted from the style reference; the walking pose from that citizen's own standing picture, and
  it is mirrored when the figure walks left.
- The ground is magenta. It is removed by our own cut, `pictures.mjs` `cutFigure`:
  1. `cutByKey`;
  2. **the pockets**: the key-coloured pixels the flood left, found by `keyMask` and cleared with their edge;
  3. `binarizeAlpha`;
  4. `fitInteger` (block mean).

  The pockets are the limit MASK_COMPOSITE_1's report names itself («magenta pockets enclosed by the figure … stay pink»).
  No look here wears the key colour, so every pocket is the ground showing through. Where there is no pocket, the result is
  byte-equal to `tokenEdge`; a test checks this.
- The limits were set before any call (`CUT_LIMITS`, from MASK_COMPOSITE_1's Part 3 numbers): border keyed ≥ 98 %,
  fringe ≤ 1.5 % of the figure, kept key colour ≤ 0.5 %.
- What happened, in order:
  1. Of the first ten, two failed the numbers (Alder's lamp glass, Gale's fringe).
  2. The eye found pink pockets in four more (Juniper's net, Birch's elbow, Elm's tassels, Iris's arm).
  3. Five repaints followed, with changed looks: Alder holds the map and Juniper the clock (their other record items);
     Birch wears the rope across the body; Elm's scarf has plain ends.
  4. Then the pocket step was added to the cut. It cleared every pink pocket, including Elm's and Iris's first pictures.
  5. **Gale failed the fringe limit twice (1.65 %, 1.83 %), and so did Elm's walk (1.66 %, 1.65 %). Both are drawn as the
     ring.**

  Sheets: `citizens/stand-sheet-1.jpg`, `stand-sheet-2.jpg`, `walk-sheet-1.jpg`.
- In the films:
  - the figures stand at about 1/9 of the frame's height at full camera, in **rows in front of their place**
    (`src/lib/town-film/arrange.ts`);
  - they walk the streets and change pose once a second;
  - each has a soft shadow and a name plate. Plates are placed so that none covers another;
  - a speaking figure steps in front of its row;
  - on the pixel map (a6, deepseek-week) the figures stay rings, the map's own look.

**The inserts ($0.45).** Three were made; the stage allowed up to six:
- the seaside café, from the TOWN_5 report's words;
- Cedar's cold cup;
- the closed dictionary.

None has people or text. Each fills the frame in film B, labelled «painted from their words» with the words it was painted
from, and is never placed on the map.

**Place states ($0.30 of $0.60): none made it.**
- «The square with the gathering's fire» was not made. **The record has no fire**: no line in c1–135 names one, and the c5
  gathering «became an imaginary garden on Heath's quilt with Elm's flute» (TOWN_5 report L950).
- «The workshop with the open dictionary» was not made either. The dictionary was words, and item 5 says the imagined is
  never placed on the map.
- **The hall with the notice** was tried twice:
  1. With a box over the whole hall, the numbers passed (agreement 0.938, seam 9.1 %), but **no notice was drawn** and the
     tower and trees were repainted, so the eye failed it.
  2. With a 96-px box by the door, it **failed the seam check (21 %)**.

  So film C shows the plain painting with the camera pushed to the hall and the notice in its caption. Before/after sheets:
  `paint-check/sol-hall-notice-*`.
- One thing learned on the way: a place state and its painting must both be JPEG 4:4:4. With 4:2:0 subsampling, 532 pixels
  outside the box changed; with 4:4:4, none did.

**Music ($0.32 of $0.60).** Three tracks through the app's music door (Lyria 3 Pro), shaped as the app's cues are and asked
to stay out of a speaking voice's way:
- a: 130 s; b: 97 s; c: 96 s.
- Normalised to −18 LUFS (measured −18.3).
- Film C's first prompt named the film's title and **was refused by fal's content checker** after 26 s: «…prompt: The
  content could not be processed because it contained material flagged by a content checker.» It is counted as billed to
  be safe. The retry, without any title, worked.
- The music variants: `*-music.mp4`. The video is copied and the track trimmed to the film, with a 2-s fade.

## The eye checks and what they fixed

**Part 2's pass:** every still of A, B and C was opened, over four rounds.
- A dev-server error badge appeared in some stills. The renderer now logs every page error into `renders.json`, and the
  films were rendered from a production build (`next start`): **0 page errors** in every render.
- **The figures:**
  1. At North House (c93) ten figures round a point ran off the top of the frame, so they now stand in rows in front of the
     place.
  2. Name plates hid one another; they now have their own layer and are placed so none covers another.
  3. Place names hid behind the crowd; they now go under the plates.
  4. Leader lines ended at the feet; they now reach the head.
  5. A speaker could be hidden in the back row; the speaker now steps in front.
  6. Dimmed figures were see-through; they are now greyed.
  7. Painted figures on the pixel map looked wrong; that map keeps the rings.
- **The cards and the camera:**
  1. The title background was too dark; it is lighter.
  2. In film C, the notice caption covered the hall; it moved to the bottom.
  3. c4's box was letterboxed; it is filled at 1.75×.
  4. The mirror's caption covered its labels; the panels moved up.
  5. Film B's prologue was cut to 5 s, and its inserts were placed.

**The second pass, on the finished films:** stills at 0, 25, 50, 75 and 100 %, taken from the MP4 files themselves, in
`docs/runs/town-film-1/stills/`. **Nothing to fix.** Each film was rendered from the production build (`next start`)
with **0 page errors**: every seek settled, and no frame carries a badge. Render times on three workers: A 220 s, B 193 s,
C 189 s (`renders.json`).

## The numbers' sources

Every card's number and sentence has a source in `film-sources.json` (82 entries: report path and line, or record
cycle and seq). `make-films.mjs` fails on any word that is not in the record. Report quotes are checked against the
report's own text on its branch (`git show`). Two places where the record and a report disagree:
- **TOWN_2** codes all ten objections as citing Articles 1 and 5. Six name both by number; four name only their content.
  The counter shows each one as written.
- **TOWN_5:** the stage's «a citizen who was not playing» does not exist, as Part 1 found. The film says the word came back
  from two who had not coined it.

## Checks

On the final code: typecheck 0, lint 0, `pnpm build` 0. The suite (`node --test --test-concurrency=2 tests/*.test.mjs`): **3,819 tests — 3,790 pass, 0 fail, 29 skipped** (36 min; play-6 had 3,796 with 28 skipped: this stage adds 23 tests, one of them the town-page test, which is skipped without a PREVIEW_URL). The stage's own tests: `tests/town-film-1.test.mjs` 22 of 22; `tests/town-film-1-town-page.test.mjs` 1 of 1 (the town page byte-equal to its baseline, PREVIEW_URL on the isolated server).

## Needs the owner

1. **Elm and Gale are rings.** Their figures failed the fringe limit I set before any call. Both look clean by eye
   (`citizens/stand-sheet-2.jpg`, `walk-sheet-1.jpg`), and the measure turned out biased against slim figures: Gale's
   fringe per outline pixel (81 %) is below Heath's (88 %), which passed. Your options:
   - Elm's figure can be used at $0 (both poses exist), then one re-render.
   - Gale's needs one walking pose ($0.15) or can walk in the standing pose.
   - Default: rings.
2. **The hall's notice is a caption, not a painting.** Both tries failed their checks (above). It could be tried with
   another painter, or left as it is. Default: as it is.
3. **Showing the films at a conference.**
   - The fal model pages say «Commercial use permitted» (Nano Banana Pro) and «Commercial use» (Lyria 3 Pro), and every
     picture carries a SynthID watermark.
   - fal's Terms, as ENGINE_TOWN_0 quoted them, say «personal or internal business use».
   - Worth a look at fal's current terms before a public showing.
4. **Card language:** English (the default). A Russian set of cards is one more render at $0.
5. **The citizens' looks:** the session's lines, each holding one of its record belongings. Any line can be replaced; a
   replaced citizen costs $0.30 (two poses).
6. **Two small liberties to accept or undo:**
   - Film B has a 4.5-s café insert from day 2. It is not in the stage's outline for B, but it is one of the stage's own
     inserts.
   - The end card credits «Paintings and figures: Nano Banana Pro; the music version's track: Lyria 3 Pro» on both
     versions.

## Next

Owner acceptance, then the play line resumes. Not touched: the DM, FRAME, VIDEO, World Lab, the town harness
(`scripts/town-0/*`, `scripts/town-11/*`), the town page's own look.
