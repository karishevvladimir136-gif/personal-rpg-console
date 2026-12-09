# CHECK_TURN_1 — the turn ends on the check; the player rolls; the die is an object

The owner's reading of Friends & Fables on 12-08 18:0x (six screenshots in the planner's room): their DM narrates up to
the moment — the guard runs his thumb across the wax seal, his eyes linger on the axe — and **stops the turn on «Give
me a Persuasion check»**; a card with the bonus and a Roll button; the die is drawn as an object (a d20 in a gold
frame, «20 + 3 = 23», the DC in its own block, «CRITICAL SUCCESS» across the card, a glow); the outcome comes in the
next turn. Three models under that layer (Gemini 3.1 Pro, Grok 4.7, GLM-5) all read plainly — the layer and the shape
of the turn carry it, not the model. The owner: «это решает нашу проблему, когда у тебя проверка, потом пиздец и
пиздец и пиздец… ходы меньше, но чётко заканчиваются на проверке… это может нам структурно пофиксить»; «давай
прикольную анимацию — недорого, но прям позитивно влияет на удовольствие… когда выкидывается 20, это охуеть»;
«броски разных кубиков… чтобы кубик был соответствен по форме»; «у них гораздо чаще проверки, и к месту… у нас можно
пройти долго без проверки».

**What we do today (play-4):** the DM calls the `roll` tool in the middle of its own turn — the server rolls, the DM
goes on narrating in the same reply — and the server catches «told the outcome before the roll» by refusing
`finish_turn` (6 of 6 roll turns in MERGE_ROUND_2 told the outcome only after that refusal). The card shows the reason,
each bonus with its source, the difficulty in words; a one-second `crit-glow` and a toast. The player never rolls.
This stage changes the mechanism, not the rule: **a check the player's character makes ends the DM's turn; the player
rolls; the outcome is the next turn.** The server's refusal stays as the safety net.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), branch **`claude/check-turn-1`
from `origin/claude/play-4` at e43b4f8e** (MERGE_ROUND_2's report commit). PLAY_4_LANDING_1 works on play-4 itself at the
same time (WORLD_1's merge, the save-load fault, the water score) and touches the DM loop only on WORLD_1's hook lines;
keep your edits to the roll/check path so that the two merge clean. Report
`docs/runs/check-turn-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push.
**Ceiling $4** (Part 4's DM turns through OpenRouter pinned, `allow_fallbacks: false`); keys by name, never printed;
every process with `APP_*` and `*_KEY` removed except the one that calls; `.env.local` never written; synthetic
fixtures only; migrations additive only.

## Part 1 — the turn ends on the check ($0)
1. **`ask_check`** — a new tool beside `roll` (or a mode of it; the session chooses and says why): the DM names the
   check as `roll` does today (reason in the campaign's language, skill, difficulty in words, bonuses from the
   fiction, advantage and why) **and the turn ends there** — `finish_turn` is implied; a reply that calls `ask_check`
   and then goes on narrating is refused with the reason, like today's «told before the roll». The pending check is
   kept in the records (one open check a turn; a save carries it).
2. **The player rolls.** The card shows the reason, the bonuses with their sources, the difficulty in words, and the
   Roll button; the click rolls **on the server** (fair dice, a receipt as `roll` gives), the result goes on the card,
   and the next DM turn starts by itself with the result as its input («Persuasion 23 against hard: success; natural
   20») — the player types nothing. The DM narrates the outcome in that turn and goes on — **turn → roll → turn**, the owner's
   reading of 18:23: one turn cut in half by the die, both halves short, and the second half continues the scene (on
   F&F's crit the guard gives the way and the patrols' hours — the crit gives more than was asked, fail forward in
   reverse) and ends on the next question. **The gap between the halves is the player's window:** the open check waits
   for the click, and the player may still type instead («I say nothing after all») — then the check is withdrawn and
   the DM takes the line as a new turn. Undo of the DM turn returns to the open check, not before it.
3. **What stays with `roll`:** NPC and world rolls (private), damage after a hit, anything the player does not roll.
   **Combat:** the player's own attack and damage rolls go through the same card and button (the attack's d20, then
   the weapon's dice) where COMBAT's loop asks the player; the combat loop is not restructured — the report says
   where the card plugs in and what it could not reach.
4. **The layer's lines** (in the lean layer, EN and RU, a few words each — DM_PROMPT_DIET_1's first line comes with
   them): *when the outcome is uncertain and failure would matter, ask for the check and stop; the player rolls; tell
   the outcome next turn; what is certain, just say.* And the owner's one line of 17:5x: *what is in view, say in
   things — material, size, mark; what needs a roll, say after the roll.*

## Part 2 — the die as an object ($0)
5. **One component, SVG + CSS**, no library: the die drawn by its shape — d4 tetrahedron, d6 cube, d8, d10, d12, d20
   — and d100 as two d10s; the campaign's palette; the number large; «20 + 3 = 23» under it; the difficulty in its own
   block (in words, the number only if the DM gave one); the verdict across the card — success, failure, **a 20 and a
   1 get their own word and a flash**. The roll: the die tumbles (a short 3D-ish turn, 600–900 ms), settles, the
   number lands, the glow on a crit — 60 fps on the owner's GPU and on software GL; `prefers-reduced-motion` gets the
   settled state at once. Several dice of one formula (2d6, 8d6) roll together and sum on the card.
6. The card is one for every roll the player makes — checks, saves, attacks, damage — and the same card, settled,
   stays in the Story as the turn's record (the numbers on the card, never in the prose — the rule holds).
7. A preview page `/preview/dice` with every shape and the crit/fumble states; screenshots in the report.

## Part 3 — checks more often, and apt ($0)
8. The table's rule, written into the layer's line in Part 1 item 4 (the Basic Rules: the DM calls for a check when
   an action other than an attack has a chance of failure and the outcome is uncertain; on a failure the character
   makes no progress or makes progress with a setback — our fail-forward principle, already in the codex): a lie to
   a guard, a climb in the rain, reading a stranger's face, finding the knot's maker — checks; opening an unlocked door
   or walking across a yard — not. The owner's observation: F&F asks about every second or third turn and it lands
   («persuasion — хороший point»); ours can go many turns without one.
9. **Measure it**, not guess it: on MERGE_ROUND_1's four turns and DUNGEON_1's twenty-turn walk, count the turns that
   *should* have ended on a check by the rule (read by the session, written down with the reason) against the turns
   that did — before and after Part 1 — plus «told before the roll» (must be 0 by construction now) and the refusal
   count (should fall to 0 as well).

## Part 4 — the proof (≤ $4)
10. The four language turns (t1, t2, t5, tc) on the new mechanism: t2 (the search) and tc end on checks; the dance
    (t5) may or may not — the report says what the DM chose and why it is right; the outcome turns after the player's
    click, headless. The language scored as MERGE_ROUND_2 Part 3 scored it (Haiku's rubric, the intensifier column
    added) — the row «(e) adopted + check-turn» beside «(e) adopted» 5.5: the form must not fall.
11. Six screenshots: the turn ending on the ask, the card before the roll, the tumble mid-way, the settled 20 with its
    flash, a d8 damage roll, the outcome turn. On the owner's GPU later by the planner; headless here.
12. Gates: typecheck, zero-warning lint, build, the full suite; the dossier's size ceilings updated for the new tool
    (its words counted); the ordered-migrations test if a migration was added.

## Part 5 — the report
13. The five lines; Part 3's before/after counts; Part 4's language row and screenshots; the mass of the tool list
    before and after (the new tool's words); «Needs the owner» — then stop.

## Launch prompt
Read `docs/stages/CHECK_TURN_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `src/lib/gameplay/dm-loop/`
(`tools.ts` `roll`, `execute.ts`, `loop.ts`, `lean-layer.ts`), `src/components/play-surface/surface-cards.*` and
`docs/runs/merge-round-2-report.md` on `origin/claude/play-4` for what exists. Branch `claude/check-turn-1` from
`origin/claude/play-4` at e43b4f8e. Parts 1–5 in order; ceiling $4; keys by name, never printed; every other process
with `APP_*` and `*_KEY` removed; synthetic fixtures only; the server's refusal kept as the safety net; nothing to main,
no force-push. Write `docs/runs/check-turn-1-report.md`; «Needs the owner» at the end — then stop.
