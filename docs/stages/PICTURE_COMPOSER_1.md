# PICTURE_COMPOSER_1 — compose a picture by hand from the scene's records

Round 2. The owner, 2026-12-08 00:19, on a competitor's panel (PLAY_2_FIX_LIST E): «эта часть ещё хороша, это тоже
можно взять». The machinery exists — `requestFrame`, the anchors, the identity locks of Stage V / ENGINE_2D_3C, the
«item» reference role of VIEWS_1 — and draws the turn frame by itself; what is missing is a hand on it: choose who and
what is in the shot, say the mood, pick the aspect, see the price, press.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/picture-composer-1` from `origin/claude/play-3`**. Report `docs/runs/picture-composer-1-report.md`; progress
`-progress.md`. English, briefly. Nothing to `main`; no force-push; no rewriting pushed commits. **Ceiling $1** — the
proof's pictures at the cheap model (the fal licence line quoted before the first call, NOTICE.md beside the files);
keys by name, never printed; every process with `APP_*` and `*_KEY` removed; `.env.local` never written; synthetic
fixtures only; the competitor's panel was looked at for form only, nothing of it is copied. The «Needs the owner» list
is answered in the planner's room: write it and stop.

## Part 1 — the panel ($0)
1. A **«Compose a picture»** panel on the game screen (Classic's turn tools, Story's input toolbar, the picture panel):
   the scene's records listed with a toggle each — the place, every person present, the items the last turn named —
   each row showing its anchor (the portrait, the full figure, the place's painting, the item's picture) and one line
   of its record; a toggled row is a reference in the brief, in the roles the compiler knows (face / figure / person /
   place / item / style).
2. **Style** = the campaign's style card, always; no upload. **Model** = the frames' model with its price shown before
   the button; a cheaper model offered beside it. **Aspect**: the ones the model takes (square, 4:3, 3:4, 16:9, 9:16).
   **One free line** for mood or composition («tense standoff at the desk», «from the quay, looking up at the office»),
   which the brief's director takes as the shot. **«Draw · $0.04»** with the price live.
3. The result lands as a turn frame of the current turn (versioned like any picture; «Redraw» keeps the panel's
   choices), and in the Story layout it opens over the story as the scene does.

## Part 2 — the brief ($0)
4. The composer's brief is `requestFrame`'s with the hand's choices on top: the references the player toggled, the
   mood line as the director's note, the aspect; the identity locks unchanged; the narration of the last turn still
   the scene's text unless the mood line replaces it.

## Part 3 — proof (≤ $1)
5. On the synthetic campaign: two compositions at the cheap model (the hero and the clerk at the desk, 4:3, «tense»;
   the companion alone at the water, 3:4, «watching») — the chosen references visible in the frames (the faces, the
   ledger); one with an item toggled; the price shown equals the ledger's charge. Tests on the panel, the brief and the
   charge; the headless check of the game screen gains the panel; typecheck, zero-warning lint, the full suite, build;
   screenshots.

## Launch prompt
Read `docs/stages/PICTURE_COMPOSER_1.md`, `docs/stages/PLAY_2_FIX_LIST.md` (E) and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/runs/views-1-report.md` and `docs/runs/merge-round-1-report.md` on their branches.
Branch `claude/picture-composer-1` from `origin/claude/play-3`. Parts 1–3 in order; ceiling $1; every process with
`APP_*` and `*_KEY` removed; synthetic fixtures only. Write `docs/runs/picture-composer-1-report.md` with the five lines
at the top; the «Needs the owner» list at the end — then stop.
