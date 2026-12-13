# FIX_FROM_FLAGS_1 — the round cut from the owner's first evening in the pit: the screen, the maps, the roll card, the world

Owner (2026-12-12 21:43 LA, after one evening on play-6, ten flags in `docs/stages/PLAY_2_FIX_LIST.md` § N): «режим
истории выглядит классно, но его нужно расширить, чтобы нормально на экране смотрелось; добавить анимации; карта — это
просто надо переделать: картинка рисуется прекрасно, а карта — жопа; и где наш огромный модуль World, который был
красиво нарисован — я его нигде не вижу. Давай просто сделаем играбельное.» The freeze ends by his word after one
evening; this is the round. He will make a plain dungeon campaign (the wizard, same world, the same two heroes, a thing
to find, foes) and play it on the merge of this stage.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5**, ultracode off), branch
**`claude/fix-from-flags-1` from `origin/claude/play-6`** (b7b5b24c; stop if `docs/runs/merge-round-4-report.md` is
missing). Report `docs/runs/fix-from-flags-1-report.md`; progress `-progress.md`; ledger `-ledger.json`. English,
briefly. Nothing to `main`. The sandbox (`scripts/sandbox-start.mjs`, the app on :3100, Supabase
«personal-rpg-console-sandbox», ports 4432x) for every check; never :3000, never the real database. **Money:** this is
screen work — $0 by default; paid calls only where a Part says so (the map's vision pass and a few paintings for the
checks, through the app's own doors), **ceiling $6, guard $4.5**, 402 stops, keys by name, never printed; every process
but the one that calls runs with `APP_*` and `*_KEY` removed; `.env.local` never written. **The DM is not touched**
except Part 5's one line in the layer. Commit after every Part; a Part that cannot be finished is written down and the
next one starts.

The owner's screen is **2560 × 1440** (his screenshots); the checks run at 2560, 1920, 1440 and a phone (390) with
Playwright on the sandbox, and the before/after screenshots go into `docs/runs/fix-from-flags-1/` with the flag's number
in the file name. No campaign of the owner's is read: a synthetic campaign made by the wizard from invented words
(ENGINE_2D_3A's coast, or TWO_HANDS_1's «The Ember Fens») with a dungeon level entered.

## Part 1 — the screen takes its width (flags 2, 5; $0)
1. **One rule for every page**: the content grid spans the viewport minus the rail; the text measure is capped per
   block (≈ 70–80 characters for running prose), never the page. A `--content-max` that is the viewport, `--measure`
   for prose blocks only.
2. **Story mode** (flag 2): on ≥ 1800 px the turn is two columns — the picture and the roll card in the wide column
   (the picture at least 2× the prose measure, the card at the prose's width), the prose beside; on narrower screens
   the column takes the whole width minus the rail and the picture goes above the prose. The composer stays at the
   prose's width, docked. The rail keeps its width; its scene thumbnail grows with the screen (≥ 1800: 2× today).
3. **Journal** (flag 5): three columns on ≥ 1800 (Quests + Current goal · Heard of · Leads); «heard of» as a two-column
   grid of name + one line; leads as cards in a row. **Inventory, Character, Party, Codex, Map**: the same rule applied —
   no page ends at 60 % of the screen with a card and a scroll.
4. Checks: screenshots of the game (Story and Classic), Journal, Inventory, Map at the four widths, before and after;
   no horizontal scroll at 390; the existing screen tests pass.

## Part 2 — one map renderer for town, place and level (flags 1, 6, 7, 8; ≤ $2)
5. **Plan under, painting under when there is one, plates on top** — the town page's rule (`src/lib/town-view/`,
   ENGINE_TOWN_0) for the three tiers the player sees on the rail and on the Map page:
   - the **place** (the 2D pane, flag 6): the place's painting under the grid, cells aligned to it by the 3A/3C chain
     (`fitInteger`, the vision pass — paid, ≈ $0.02 a place, once per painting, cached on the picture record); the tile
     board (brick walls, crate glyphs, green-brown cells) goes; the grid lines faint; labels stay;
   - the **level** (the dungeon, flag 8): the level's passages drawn as corridors from the records (they are the grid's
     structure already); features as glyphs at their cells; people as tokens; **nothing written across cells** —
     every record's sentence becomes a ≤ 2-word plate, the sentence on hover and in the list beside the map; the
     room's painting under the grid where it exists;
   - the **town** (the Map page's town tier, flag 7): the town plan — streets, the known places inside, pins by cells —
     from the town's own places (ENGINE_2D's town scale, `townLayout`) as soon as the town has one known place; until
     then the illustration is shown **as a vista with no pins** and a line «no plan of <town> yet»; a place the DM names
     as outside the town («near», «on the road to») hangs under the region (`within: town | region` on the place
     record, set by the bookkeeper from the DM's words; the existing places re-read once by a migration-free pass).
6. **The plates** (flags 1, 8): one label layer for all three tiers — the film's `arrange.ts` rule: a plate per name,
   placed so none covers another, a token, or a place name; leader line to the thing; the full line on hover. Place
   names under the plates. Pins on the full-screen scene (flag 1a) sized and styled as on the thumbnail — rings, not
   dots — and hidden until hover on a painting with more than eight.
7. **Tokens as cut-outs** (flag 1b): a character with a figure picture gets a cut-out token (`cutByKey → binarizeAlpha →
   fitInteger`, TOWN_FILM_1's `cutFigure` moved into `src/lib/pictures/`, the pocket step included) with a soft shadow
   and a name plate, on the scene painting and on the three map tiers; the ring with the face is the fallback where
   there is no figure, initials where there is no portrait. The figure's height ≈ 1/9 of the picture at full camera, as
   in the film. A test on the film's own ten figures (their PNGs are on `origin/claude/town-film-1`,
   `docs/runs/town-film-1/citizens/`): all ten cut as the film cut them.
8. Checks: the synthetic campaign's pit-like place (a yard with a tower, a cage, a shed, a lamp) at the three tiers,
   before/after; the labels' overlap counted by the plates' boxes (0 after); the vision pass's agreement with the
   sketch's cells written down per place.

## Part 3 — the roll card (flags 9, 10; $0)
9. **The settled state is the thing**: the die as a lit object (a rim, shading, the number large and centred in the
   face), the verdict band glowing in its colour for a 20 and a 1 for as long as the card is on screen; «Natural 1» /
   «Natural 20» as the word, **«total 10 vs DC 10» once**, the die once, the bonus chip once; the sum never three times.
10. **The tumble** 1.5–2 s, played on the card's **first view** (an unseen mark on the turn, cleared when the card has
    been on screen), not only on arrival; the die clickable for the replay; «Replay presentation» a small link.
11. **The ruling's lines** (Check / Cost / Ceiling) fold under a small «how it was ruled», closed by default, written
    to the player («you have no spell for this; training only»), not about him; the outcome sentence stays in the
    turn's prose and leaves the card's face (ROLL_CHECK_1's refusal still reads it from the record). «Void this roll»
    a small link at the foot, owner mode only.
12. Reduced motion honoured; `/preview/dice` updated; the card's screenshot before/after.

## Part 4 — the pictures' start (flag 4; ≤ $1)
13. The opening batch fires on the first open of the game screen **whenever the starting set is undrawn** (count the
    undrawn anchors, not the committed turns); a button «Draw the starting set · N pictures · $x» on Inventory and
    Character when the batch is not running and anchors are undrawn; a campaign made outside the wizard (the API, a
    copy) inherits the source campaign's picture settings or the wizard's defaults — **autopilot on**. Checked on the
    synthetic campaign made by the API with one committed turn: the batch runs on first open; the button appears when
    the autopilot is off.

## Part 5 — the DM's bracket (flag 3; $0 + one eval turn)
14. One line in the DM layer (L0 and L1): a player who says where he goes is taken there; the cost is said **in the
    story** (what is left behind, who notices), never as an out-of-game question or bracket — the only out-of-game
    line the DM may write is the rules' («that needs a check»). The eval's language lines gain «out-of-game bracket:
    0». One `pnpm eval:dm --cap 1.6` run after the change (≈ $1.1), the plateau's first turn compared.

## Part 6 — the world on the Map page (the owner's «где наш модуль World»; ≤ $1.5)
15. WORLD_1's Part 3 — the world, the region and the town as one continuous zoom on our renderers
    (`src/app/preview/live2d/world/`, `src/components/live2d/world/`, `src/lib/world/`) — lives behind
    `LIVE2D_ENGINE_PREVIEW=1` on synthetic records and **is not on the Map page**. This Part puts it there: the Map
    page's top tiers (world › the known region › town) draw on WORLD_1's renderer from the **campaign's own world
    sheet** (the sheet WORLD_1 builds behind «Play», `src/lib/world/sheet-*`; built once for the synthetic campaign,
    ≈ $0.34 by its report) and the region's records; the zoom from world to region to town is the same control; the
    place tier below is Part 2's. The World Lab stays where it is (the secondary nav) as the sheet's workshop; the Map
    page gains a line «World: <name> · sheet built <date>» and a «Build the world sheet · ≈ $0.34» button when there is
    none. If the sheet cannot be built for a campaign (no premise), the top tier is the region alone, as today.
16. Checks: the synthetic campaign's Map page at the four tiers, screenshots; the zoom timed; the sheet's cost in the
    ledger.

## Part 7 — the report and the merge-readiness
17. Typecheck 0, lint 0, build 0, the full suite; `DEV_STATUS.md` for the branch; the report with before/after pairs per
    flag, the ledger, what could not be done (each with the reason), and the «Needs the owner» list — kept short: the
    owner wants to play, not to decide. The merge into a `play-7` is the next stage (MERGE_ROUND_5), not this one.

## Rules
- Owner's campaigns, journal, voice bank: never read, never in a screenshot. Synthetic campaigns only.
- No third-party code vendored; the film's own TS (`cutFigure`, `arrange`) moves into the app with its tests.
- The town page `?set=town` and the film route stay byte-equal (their baseline tests).
- Each fal/vision call's licence line already quoted in earlier stages is referenced, not re-quoted; new models none.
- Time from the clock; refusals verbatim; 402 stops.

## Needs the owner (defaults hold)
1. Story mode on a wide screen: two columns (picture + card | prose) — or one wide column with the picture full-width
   above the prose? Default: **two columns ≥ 1800, one below.**
2. The 2D pane's grid lines: faint over the painting, or hidden until hover? Default: **faint.**
3. The ruling's fold («how it was ruled»): shown to the player at all, or owner mode only? Default: **player too,
   closed.**

**Launch line (только он — для вставки):**
Read `docs/stages/FIX_FROM_FLAGS_1.md` on `origin/claude/handoff` and `docs/stages/PLAY_2_FIX_LIST.md` § N (the ten flags) and start: branch `claude/fix-from-flags-1` from `origin/claude/play-6`; Parts 1 → 7 in order, a commit after each; progress in `docs/runs/fix-from-flags-1-progress.md`; ceiling $6.
