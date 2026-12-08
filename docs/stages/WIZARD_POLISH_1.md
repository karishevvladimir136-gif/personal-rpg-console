# WIZARD_POLISH_1 — the campaign wizard, the sheet, the slots, the journal's first page, the speaker's face

Round 2, from the owner's first real game (2026-12-07; the record is `docs/stages/PLAY_2_FIX_LIST.md` on
`origin/claude/handoff`, sections B, D, F — read them whole, the bug numbers below are theirs). Everything here was
seen on the owner's screen; nothing is a guess. Each item is one change with a test.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off; **set the autocompact threshold to the maximum before the first message**), branch
**`claude/wizard-polish-1` from `origin/claude/play-3`** (MERGE_ROUND_1's branch; take its head). Report
`docs/runs/wizard-polish-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push; no
rewriting pushed commits. **Ceiling $1.5** — $0 except Part 4's Haiku calls and one real-DM proof; OpenRouter pinned,
keys by name, never printed; every app, build, test and browser process with `APP_*` and `*_KEY` removed; `.env.local`
never written; synthetic fixtures only. The «Needs the owner» list is answered in the planner's room: write it and stop.

## Part 1 — the wizard ($0)
1. (1) «Campaign title» is asked once.
2. (2) Every step has «←» back to the previous one, the hero step included; going back keeps what was entered.
3. (3) Enter inside a text field never submits a step (textarea: newline; input: nothing); the step's button submits.
4. (4) The three drawn looks are kept in the draft: going back and forward shows them again, no redraw, no charge.
5. (5) The opening's hour is read from the opening text (a word table — evening, dusk, night, dawn, morning, noon,
   afternoon — in EN and RU; a Haiku pass only when no word matches) and shown as the hour line for confirmation
   before the campaign is made.

## Part 2 — the sheet and the inventory ($0)
6. Prepared spells: the class's maximum is a guard — the 16th tick is refused with the number shown, not warned about.
7. Charge counters from item text: «1/day», «N charges», «max N», «recharges at dawn» become counters on the sheet
   automatically (the Furnace Heart's daily fireball got one by hand; the wand of lightning bolts did not).
8. **Item kinds and slots** (`src/lib/inventory/model.ts`): a new kind **`focus`** (rod, wand, staff, orb, crystal)
   accepted by Main hand and Off hand; **Head accepts accessory and jewelry** (goggles, monocle, circlet, hat) besides
   armor/clothing; the hero-draft categoriser and the DM layer file rods/wands/staves as `focus` and goggles,
   spectacles, monocles as `accessory` with a head hint; the Carried filter gets «Focus» beside Weapons. Existing
   records keep their kind; a one-time pass offers to refile obvious ones (a rod filed as accessory) with a chip.
9. Companion sheet: the stat tiles never break a label inside a word (`white-space: nowrap`, the row wraps); the
   «PERCEPTION» tile is passive perception (10 + the bonus) and says so, or goes — not a duplicate of the skill line;
   the subtitle carries the class («Fighter, 7th level»).
10. The spell card's value column has its width: «1 action», «120 feet», «V, S», «Ranged spell attack +11» on one line
    each.

## Part 3 — the ribbon ($0)
11. **The speaker's face chip**: a small portrait disc before each line of speech in the prose (the record's portrait
    where it exists, the initial disc otherwise), the name still linked to the record. In every layout.

## Part 4 — the journal's first page (≤ $1)
12. **Journal seed at the opening**: on the opening's approval, one Haiku call over the hero's sheet (hooks: a letter, a
    debt, a name), the adventure's premise and the opening text — writes one open quest (the premise), the hooks as
    leads, and the opening's unresolved things (a ledger that does not add up, a knot not a railwayman's) as leads;
    every entry unpinnable; nothing the hero does not know. Proven on the synthetic campaign's opening and on a
    fixture shaped like the owner's (a clerk, a ledger, a knot) — 2 calls, ≈ $0.02.
13. The second check from the game: after two turns that name a new lead in prose («O.H.P.» chalked on a crate), the
    per-turn writer has it in the journal — one real-DM turn on the synthetic campaign, ≈ $0.3; if it misses, the
    layer-1 line for leads is the fix and the report says what it was.

## Part 5 — proof ($0)
14. Tests per item; the wizard played headless end to end with Enter pressed in every field and «←» on every step;
    the sheet and inventory checks on the synthetic hero with a rod, goggles and a wand; the face chip in all four
    layouts; typecheck, zero-warning lint, the full suite, build; screenshots of the wizard's hero step, the doll with
    the rod in hand and the goggles on the head, the companion sheet, the journal's first page.

## Launch prompt
Read `docs/stages/WIZARD_POLISH_1.md`, `docs/stages/PLAY_2_FIX_LIST.md` (B, D, F) and `docs/CLOUD.md` on
`origin/claude/handoff`; `docs/runs/merge-round-1-report.md` on `origin/claude/play-3`. Branch `claude/wizard-polish-1`
from `origin/claude/play-3`. Parts 1–5 in order; ceiling $1.5; every process with `APP_*` and `*_KEY` removed;
synthetic fixtures only. Write `docs/runs/wizard-polish-1-report.md` with the five lines at the top; the «Needs the
owner» list at the end — then stop.
