# VIEWS_1 — the three views of the game screen: the place from above, the still painting with tokens, the town apart

Owner (2026-12-07 23:04 LA, with the Scene tab — the painting under a dead overlay, no figures — and the Map tab — a
painted ring town — side by side): «сейчас у нас сцена и карта фактически разных штук … у человека абсолютно лютый
confusion»; «давай просто будет статичная сцена без анимации»; «мэп — это вид вот той же вот этой хуйни сверху, а
сцена — это вид лица героя … а потом отдельно третья вкладка, Map of the Region». And at 23:28: one press of the
frame button, and a frame drew every turn after. The record: `docs/stages/PLAY_2_FIX_LIST.md` §0, A, C, E and H on
`origin/claude/handoff` — read it whole first. The painting, the town's detail pass, the records → sketch → painting
path and the portraits all stay as they are: he liked them. What changes is which view sits under which tab, that the
scene stops moving, and what the picture buttons do.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/views-1` from `origin/claude/play-2b`** (527cbc80 or later; read `origin/claude/play-2b-hotfix` if it exists —
its lifecycle fallback and shader numbers bear on Part 2; merge it when it touches only `live2d-gl` and the place
lifecycle). Report `docs/runs/views-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no
force-push; no rewriting pushed commits. **Ceiling $2** — $0 for everything but Part 4's one check of the opening batch
(≤ 20 pictures at the cheap model, ~$0.80; the fal model's licence line quoted before the first call, NOTICE.md beside
the files); every app, build, test and browser process with `APP_*` and `*_KEY` removed; `.env.local` never written;
synthetic fixtures; nothing from any third-party engine or demo (Friends & Fables' public screens were looked at by the
planner for form; nothing taken). The «Needs the owner» list at the end is answered in the planner's room: write it and
stop.

## Part 1 — Map = the place from above ($0)
1. The game screen's **Map** tab opens **the top-down of the place the party stands in**, drawn from the same
   composition the sketch and the fight are drawn from (`composed.cells`, props, figures — ENGINE_2D_3C; the fight's
   top-down of EFFECTS_1 is the renderer to reuse, without initiative, with the grid rulers and hover of MERGE_PLAY_2B
   Part 2). The office where the office is, the stack where the stack is, water where the water is. Tokens on their
   cells: the hero, the companions, the NPCs present (the figure tokens as they are today; portrait tokens come with
   TOKENS_1 and drop in by the same cell). The walk of TWO_HANDS_1 plays on it; a hotspot click on it is the same
   intent as on the scene. **Tokens are discs** (the owner's word, 23:48: «кружочки, фишки каждого персонажа»): a
   portrait disc where a portrait exists (the hero's and the companions' portraits already do; TOKENS_1 adds the
   rest), otherwise a disc with the initial in the side's colour; **every person present is on the map** — the
   companion was absent all game. The angled procedural figures stay in the fight's room view only.
2. Today's Map behaviour — the settlement's town map (`surface-states.ts:64-68`) — moves to Part 3's tab. A place's own
   hotspots never appear on the town tier (the yard's «Yard Office» and «Quay Stack» stood as town stops).
3. A place with no composition yet (the sketch not drawn) shows the sketch's wait state, as the scene does.

## Part 2 — Scene = the painting, still, with tokens ($0)
4. The Scene is **the state of the place, not the event** (§0's addendum): it is repainted only when the place
   record changes in a lasting way — the hour band, the weather, a thing gone or burnt — on the existing
   records → sketch → painting path, never per turn; events show on the Map (Part 1) and in the turn frames. This
   stage adds the rule and the trigger (a «place changed» flag from the records diff → one repaint request within
   the cap); the DM layer's «things in sight» output is round 2.
   The **Scene** tab shows the place's painting **without the GL overlay pass**: no fog, no light flicker, no weather,
   no grade animation. The painting is an `<img>` (or the canvas's final still frame); over it, in the DOM, the
   hotspot rings and cards as today, and **tokens for the people present**, placed by their composition cells mapped
   to the painting's frame (`scene-renderer.ts:63`'s point per figure). Before the painting lands, the sketch shows as
   now (GL, static — the sketch pass has no animation to lose).
5. Consequence for the shader: the composed scene program is no longer linked on a painted place. The GL that remains
   — the sketch and the fight (top-down and room) — is checked on a **real GPU**: the session states which backend it
   could run (SwiftShader in the container is not enough) and writes the check the owner's machine runs
   (`npm run gl:check` or the like: link time per program, a pixel readback of the overlay pass on each), with the
   10 s link timeout and fallback frame from the hotfix branch (f528635e) kept so a page never hangs. The split of
   the remaining shaders is **not** this stage: the hotfix measured the battle program at 26–41 s, the region at
   37–47 s and the battle room at 39 s on D3D11 (all < 2 s on Vulkan), so **SHADER_DIET_1** runs in parallel on the
   shader files only (`src/lib/live2d-gl/*-shader.ts`, `glsl.ts`, `shapes-glsl.ts`, `effects-glsl.ts`); this stage does not edit those files, and merges
   nothing from it.
6. The Scene's hotspot tooltip flips to the left of the point when it would overflow the right edge (bug 9); the
   ribbon shows the opening as its first entry (bug 8) — both small, both on this screen, both in. And the ribbon in
   the 2D / Hybrid layouts lists turns **newest first** (23:45: «yes» above the message that preceded it) with the
   input at the bottom — it reads against time. Chronological, scrolled to the latest turn, the input under it, as
   Classic has it.

## Part 3 — the Town / Region tab ($0)
7. A third tab, **Town** (or **Region** when the party is in no settlement): today's settlement map with its detail
   pass, the current place marked on it as a stop with the hero's token, the known places as stops, the region one
   tier up by the breadcrumb. The two-tier form only — the town seed (places «heard of») is round 2.
8. The map fills its pane (today it sits letterboxed between black bands).

## Part 4 — the picture buttons do what they say ($0 + ≤ $0.80)
9. The **«draw a frame»** button at the ribbon's foot draws one frame and changes no setting; the frames setting is a
   labelled control beside it («Frames: every turn / on request»), and the panel says which is on.
10. The **opening batch**: after the opening is approved (or on the first open of the game screen of a campaign with no
    turn), the whole starting anchor set is queued in one batch within the daily cap, run one after another (the
    `queueFatePortraits` pattern): every person's **visual profile drafted first**, then hero portrait + figure,
    companions' portraits + figures, the starting place, every starting item type, then the spells — a spell's
    picture composed as **a round emblem**: one motif, the campaign's palette, the same framing across the list
    (the owner's form note, 23:58); a panel line
    «drawing the starting set: N of M»; `autopilot.openingBatch` on by default; per-turn pacing afterwards: limit 2.
    One check with the cheap model on a synthetic campaign (≤ 20 pictures).
11. The doll's frame says «full figure not drawn yet» under the portrait until the figure lands.
11a. **An `item` reference role** for the turn frame (`prompt-compiler.ts:34` has face / figure / person / place /
    style and no item): the anchors of the items the turn's narration names — at most two, ordered after the place
    and before the style — go in as references with the rule «this object, exactly». The owner saw the effect in a
    competitor's frame (00:21): a guild token's mark repeated on a banner and on the passes because the token's
    picture was a reference. Ours draws the people exactly for the same reason; the objects should follow.

## Part 5 — a fourth layout, «Story» ($0)
12a. Beside 2D / Hybrid / Classic, a layout the owner asked to try (00:10: «очень чёткий фокус на тексте… у нас лента
    зажата»): the left navigation collapsed to icons; **the story column centred and unobstructed**, ~70 characters a
    line, the input under it; **a right rail with its own scroll**, independent of the story's — the Map (Part 1's
    top-down of the place, with the grid rulers and coordinates of MERGE_PLAY_2B Part 2 along its edges), a thumbnail
    of the Scene that opens it, the party's cards (HP, the companion's state). Nothing else on the screen. The rulers
    and coordinates also go on the Town tab's map. The input is a card inside the story column, the same width as the
    prose, with its small toolbar under it (the DM model chip, the register chip, «Continue») — not a separate zone of
    the screen; the roll cards sit inline in the column as they do now. An experiment: the other three layouts stay;
    the setting remembers the choice. (The owner, 00:18: «глаз не отъезжает туда-сюда… концентрация на самом важном в
    текстовой РПГ — на истории».)

## Part 6 — proof ($0)
12. The headless check of the game screen gains: Map tab = the place's top-down with the party's tokens on their
    cells (a cell asserted per token); Scene tab = a still image with tokens and rings, no GL program linked for the
    composed scene; Town tab = the settlement map with the current stop marked; the frame button draws once and the
    setting stays. Typecheck, zero-warning lint, the full suite. A screenshot of each tab at 1440×900 in the report's
    folder, from a synthetic campaign.

## What the report holds
The five lines at the top: the branch and commit; pass/fail per part; the GL check's numbers and backend; the batch's
count and cost; the model that wrote the stage. Then «Needs the owner — answered in the main room»: the token form on the
top-down (a portrait disc or the angled figure) if the session could not tell which reads better on the grid; anything the
hotfix branch changed that this stage overrode.

## Launch prompt
Read `docs/stages/VIEWS_1.md`, `docs/stages/PLAY_2_FIX_LIST.md` (§0, A, C, E, H) and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/runs/merge-play-2b-report.md` and `docs/runs/effects-1-report.md` on their branches;
`origin/claude/play-2b-hotfix` if it exists. Branch `claude/views-1` from `origin/claude/play-2b`. Parts 1–6 in order;
ceiling $2; every process with `APP_*` and `*_KEY` removed; synthetic fixtures only. Write `docs/runs/views-1-report.md`
with the five lines at the top and the three screenshots; the «Needs the owner» list at the end — then stop.
