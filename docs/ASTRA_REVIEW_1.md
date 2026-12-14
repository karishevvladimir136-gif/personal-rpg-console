# ASTRA_REVIEW_1 — a brief for Astra (GPT-6.3 Ultra): look at the whole project, bring ideas, rewrite where you see a better way

The owner (2026-12-13 19:17 LA): «она очень хороша для геймдева. Хочу, чтобы она глянула весь проект и, может, подкинула
идеи, может, чего переписала». This file is the planner's brief: what the project is, where everything lives, what we
would like from you, and the few rules the repository lives by. Written by the planner (Claude Fable 5.1), not by the
owner; where it says «we», it means the owner and the two reviewers.

## What this is

**Personal RPG Console** — a private, non-commercial, single-player AI-DM app (the owner: «Я НЕ ПЛАНИРУЮ ПРОДАВАТЬ ЭТУ
ИГРУ»). Next.js + TypeScript, Supabase/Postgres, model calls through the app's own doors (Anthropic direct or via
OpenRouter pinned to Anthropic, OpenAI, fal for pictures/video/music). The aim, in the owner's words: **the best AI DM
there is** — not a chat that narrates, but a table: dice on the server, a bookkeeper that keeps the records, a writer
that writes from them, fights with a contour and morale, loot that is slots and bodies, leveling, a world with a
region, towns, places and levels, pictures of everything, a 2D engine of our own.

## Where things are

- **The application is not on `main`.** `main` stopped on 2026-10-14. The app lives on the branch of the latest table
  stage. Today: **`claude/fix-from-flags-1`** (c7e7dbff, 2026-12-13) — the newest code; **`claude/play-6`** (b7b5b24c) is
  the branch the owner plays on; the next merge makes `play-7`. Read code on `fix-from-flags-1`.
- **The planner's documents** are on **`claude/handoff`**: `docs/stages/*.md` (every stage as a brief, ≈ 190 of them),
  `docs/stages/PLAY_2_FIX_LIST.md` (the living list of what the owner saw and what we decided; § N is his last evening),
  `docs/RESEARCH_LOG.md` (the research line's log), `docs/CLOUD.md` (how cloud sessions run; the branch table),
  `docs/MODELS.md`, `docs/THIRD_PARTY.md`.
- **Reports of every stage**: `docs/runs/<stage>-report.md` on the stage's branch (66 of them on the current line), with
  their screenshots and ledgers beside them.
- **The code** (`src/lib/`, ≈ 1 030 TS files): `gameplay/` (the DM loop: `dm-loop/` — the writer's page, the
  bookkeeper, the diet flags, the tools; the turn loop in `docs/TURN_LOOP.md`), `server/` (doors, media, the DM
  providers, the fake DM for tests), `fight/` (contour, morale, the clock, foe cards), `loot/`, `leveling/`,
  `adventures/`, `world/` + `world-lab/` + `world-library/` + `world-packs/` (the world sheet, the Lab, the library),
  `map/`, `live2d/` + `live2d-gl/` (our 2D engine: region, town, place, dungeon renderers on WebGL2/canvas), `town-view/`
  (the research town's renderer), `visual-frame/` + `pictures/` (the picture autopilot, the composer, the mask
  composite, cut-out figures), `audio/`, `memory/`, `saves/`, `persistence/`, `rulesets/`, `commerce/`, `progression/`.
  Components in `src/components/` (`registry/` is the app's screens; `live2d/` the engine's views; `dice/` the roll card).
  Scripts in `scripts/` (the sandbox, the evals `pnpm eval:dm`, the town replay, the film).
- **The research line** (not the DM): the agent town (`scripts/town-*/`, `docs/runs/town-*`, ENGINE_TOWN_0,
  TOWN_FILM_1 — three films in `docs/runs/town-film-1/` on `claude/town-film-1`).
- **Tests**: `node --test` over `tests/` (≈ 3 840; run with every `APP_*` and `*_KEY` removed — they never call a
  provider); `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- **The sandbox** (`docs/SANDBOX.md`): `scripts/sandbox-start.mjs` — the app on :3100 over a local Supabase; `--fake`
  runs the stand-in DM at $0. The owner's real app on :3000 and his database are never touched by a session.

## What we would like from you

Anything you see — but these are the open questions we would most value your eye on:

1. **The feel of the table (gamedev).** The owner's last evening: `docs/stages/PLAY_2_FIX_LIST.md` § N on
   `claude/handoff` — ten flags with screenshots in `docs/runs/fix-from-flags-1/` on the code branch. The turn, the roll
   card, the maps, the Story screen, the pictures. Where would a game designer go next? What is the one thing that
   would make a turn *feel* like play rather than reading?
2. **The DM itself.** `src/lib/gameplay/dm-loop/` — the writer's page (two pages: writer by presence, bookkeeper
   whole; a facts table; the scene packet as the cache unit), the layer L0, the tools. `docs/stages/DM_PROMPT_DIET_1.md`
   and `CHAOS_RUN_1.md` on `claude/handoff` say what we measured (form, fragments, dialect, sermons, refusals). Is the
   split right? What would you change in how the DM is asked, paced, and checked?
3. **Fights, loot, leveling, death.** `src/lib/fight/`, `loot/`, `leveling/`; `docs/stages/FIGHT_FEEL_1.md`,
   `MERGE_ROUND_4.md`. The open questions there: massive damage vs death saves; withdraw-when-odds-turn never seen
   live; the wipe never reached.
4. **The maps and the 2D engine.** `src/lib/live2d*`, `map/`, `town-view/`; the one renderer rule of FIX_FROM_FLAGS_1
   Part 2 (plan under, painting under when there is one, plates on top). The vision pass is unpaid so far.
5. **Architecture.** Where is the code fighting itself? What would you fold, split, delete? (A reachability pass in
   December found almost nothing dead — but «not dead» is not «right».)
6. **Ideas we have not had.** Anything from your side of game design and from other tables, as long as it comes as an
   idea in your words, not as someone's content.

## How to give it back

- **Writing**: a review as `docs/runs/astra-review-1.md` on a branch **`astra/review-1`** from `claude/fix-from-flags-1`
  — findings first, each with the file and line it points at; ideas after, each with what it would cost and what it
  would change for the player. Short is better; the owner reads it, and so do I.
- **Code**: rewrite what you want on the same branch (or `astra/<topic>` branches from `fix-from-flags-1`), with tests,
  typecheck/lint/build at 0, and a line in the review per change: what, why, how checked. We merge by our own merge
  rounds (the planner's MERGE_ROUND_n stages), never by a PR to `main`.
- **Questions for the owner**: a short list at the end of the review; he answers in one place.

## The few rules the repository lives by (they are the owner's, not mine)

- **Nothing to `main`; no force-push to any branch; no rewriting pushed commits.** Branches named `astra/*` are yours.
- **Keys**: never in the repository, never printed or logged, never in a test. Tests run with the keys removed. Paid
  calls (models, fal) only if the owner gives you a key and a ceiling, and then each call's cost in a ledger.
- **The owner's real app (:3000) and his database are never touched.** The sandbox (:3100) is for every check.
- **No third-party code vendored.** MIT code may be read; ideas are re-done in our TS with a line in
  `docs/THIRD_PARTY.md`. A repository with no LICENSE: take nothing. No copyrighted passages as fixtures or examples.
- **No setting content of anyone's in the repository** (the app plays known settings as fan settings with a disclaimer;
  the repository holds invented words only — «Greywater», «The Ember Fens», «Oloray»).
- **No campaign data of the owner's**: his games, journal, voice bank, screenshots stay out of git (they are not in
  it today; keep it so).
- Documents in English, briefly; dates and times from the clock, not from memory; what was not checked is said to be
  not checked.

## Where we are right now (so the review does not fight the day)

- FIX_FROM_FLAGS_1 just closed (`docs/runs/fix-from-flags-1-report.md`): the screen takes its width, one map renderer,
  the lit die, the pictures' start, the world on the Map page. Its paid checks (the vision pass, the eval, a world
  sheet) are still to run; the merge into `play-7` is next.
- The owner is about to play a plain dungeon campaign (the same world, two heroes, a thing to find, foes) and flag what
  he sees; the next round is cut from his flags — and from your review.
