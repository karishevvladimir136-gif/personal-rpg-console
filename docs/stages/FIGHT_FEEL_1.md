# FIGHT_FEEL_1 — «чтобы прям потно было»: foes that fight from their stat block, want the hero dead, and break by events

The owner, 12-08 23:25–23:46: Friends & Fables' fights are «абсолютно никакие»; ours in Beregost (session 2,
`docs/runs/session2-owner-notes.md` items 60–65 — the exemplar: the Grey Misty-Steps out of the window and answers
with Scorching Ray, natural 20 + 23 + 20 against AC 13, the hero down, death saves, one reroll, the companion
finishing the foe and dragging the hero out, the boss withdrawing) was «меня завалили — и это было круто: нехуй было
светить ебалом, надо было думать». **Play to kill**: a foe that wants the hero dead wants it without reservation;
orcs are not pacifists; «сложно, но интересно; хочется думать»; a party may be wiped — the net is the saves (Saves
mode) or nothing (Heroic), never a planned exit; a death is a scene. The reading behind each rule is in
`PLAY_2_FIX_LIST.md` §K-add 12 (Colville, Ammann, the Angry GM, Mercer, MCDM, the GitP thread) — the session re-reads
the primary pages named there before Part 2.

**What the app has (play-4):** the fight on the server — initiative order, rounds, the action economy, conditions,
enemy HP, a 5-ft grid with features (wall, light, cover, difficult, burning, elevation), distances and sight measured
(`src/lib/live2d/battle/`, the `combat` tool in `dm-loop/tools.ts`), the reaction pause («your roll»), NPC wants in
the Character Models, the owner's house rules (a declared opening before initiative, nat 20/1 on checks, potions as
a bonus action), `ask_check` (CHECK_TURN_1), DUNGEON_1's fight on the level's grid, LEVELING_1's bands and budgets.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, Fable 5.2 if offered — else Opus 5.5, and the report says
which; ultracode off; autocompact threshold to the maximum before the first message), branch **`claude/fight-feel-1`
from `origin/claude/play-4` at 1e0bb61c** (launched 12-08 23:5x beside LEVELING_1, LOOT_1 and PLAY_4_FIXES_2: the band's
budget is not merged yet — take the party's level as the band for now behind one function in `src/lib/fight/` and
name the seam LEVELING_1 will fill; the merge after joins them). Report
`docs/runs/fight-feel-1-report.md`; progress `-progress.md`. English, briefly. Nothing to `main`; no force-push.
**Ceiling $5** (Part 4's live fights through OpenRouter pinned, `allow_fallbacks: false`); keys by name, never
printed; every process with `APP_*` and `*_KEY` removed except the one that calls; synthetic fixtures only;
migrations additive only; new code in new files under `src/lib/fight/`, hooks named.

## Part 1 — what the app does today ($0)
1. Write down with file names: how a stat block is held and what it carries (scores, traits, attacks, XP, CR); how
   `combat start` lays a fight and what the DM is told each round; where NPC wants live and whether the fight
   reads them; the reaction pause; how a fight ends and what the summary holds; the death saves and the reroll.

## Part 2 — the foe fights from its stat block ($0)
2. **The contour, computed on the server** from the stat block's scores and traits, handed to the DM as one line at
   `combat start` and kept in the fight's state: *brute* (high STR, +CON: wants melee, charges and stays), *skirmisher*
   (high DEX + CON: the front line, in and out), *sniper / ambusher* (high DEX, low CON: 40 ft, never closer, never past
   80; shoots from hiding, moves, hides; avoids three-quarters cover; night), *planner* (INT average or better: a
   backup plan; higher — adapts when the plan fails), *knows when to go* (WIS); a trait's name sets the tactic
   (Nimble Escape, Pack Tactics, Spellcasting); the simple are simple (a zombie smashes). The DM may overrule the
   line by saying so (`tactic: "…"`) — the design is the DM's — but the default is the contour.
3. **Target choice**: INT average or better → the caster, the wounded, the lantern-bearer, the one who hurt it; low
   → the nearest or the last to strike. On the server as the fight's suggestion, in the DM's line.
4. **Morale by event, never by HP alone**: the leader down, heavy damage in one turn (≥ half of max), the objective
   lost, half the band fallen → a WIS save on the server (DC 10 ordinary, 15 for the disciplined; the mindless and
   the fanatic never roll); a failure breaks the creature for a turn — it flees, surrenders, calls for help, or
   hides to ambush later, by its contour (Ammann's goblins: 1–2 HP flee; 3–4 withdraw and stalk; captured —
   surrender and grovel, escape when watched less). **After a kill with no other target in sight, a scavenger loots
   the body instead of pursuing** — the detail that makes a fight alive. A foe's breaking point is a line in its stat
   block the DM may set; else the contour's default.
5. **The want is real.** A foe whose want (the Character Model) is the hero's death pursues it; one who wants the
   purse takes it and goes; one who wants the hero alive (ransom, questions, the mine's captives) knocks out and
   binds. The fight's state carries each foe's want as one word, and the DM's line names it.
6. **The boss is action-oriented** (Colville / MCDM): a boss stat block carries villain actions beyond the action
   economy and the three-round shape — position, escape, explode — and more HP than its CR's row; the fight's plan
   (Ammann: 3–5 moves scripted ahead) is written by the DM at `combat start` into the fight's private notes and the
   bookkeeper checks it was followed or changed with a reason. A boss is never a bag of hit points.
7. **Roles in one fight**: the seeding of a fight (the DM's `combat start`, LOOT_1's and DUNGEON_1's placements) is
   checked for at least two roles when there are three or more foes (brute + sniper, controller + minions…); the
   server reports a fight of five identical foes as such; the DM may keep it by saying so.
8. **An objective beyond «kill them all»**: `combat start` takes an objective (hold the door N rounds, get out with
   the prisoner, stop the fire, catch him before the bridge, break the ritual) and the fight's end can be the
   objective's, not the last foe's; the summary says which.
9. **The telegraph**: a boss's big move is declared a round ahead in the fiction (the DM's line; the server marks
   `telegraphed` on the foe's next action) so the player has a round to answer — Counterspell, a shove, cover; the
   reaction pause offers the answer when the move lands.
10. **Terrain and the clock**: when the plan asks, the fight carries a clock (the gallery collapses in three rounds;
    the water rises a cell a round; the patrol arrives in two) or a terrain beat (falling debris, grabbing plants,
    the ground as a timer) as battle-map features the server advances each round and the DM is told.
11. **Reinforcements and the alarm**: a foe that calls for help (item 4) starts a timer; the second group arrives as
    `combat place` on a cell the plan named; the fight does not reset.
12. **Resources are not free**: a long rest in a dangerous band may be interrupted (the server rolls the band's
    encounter chance once per rest; the DM narrates); potions are counted; slots honest (already).

## Part 3 — the stakes ($0)
13. **The budget's default**: a set-piece (a boss, a climax node) is built at High, the road at Moderate, a boss
    never at Low (LEVELING_1's band and budget); «deadly beyond the factor» stays refusable unless `deliberate`.
14. **Losing**: defeat by circumstances — who stands, who can carry, what the foe wants (item 5) — capture, a thing
    taken, a companion carried off, a retreat with a broken plan; or death. **The DM never plans an exit**; the band
    foreshadows and the player decides. A hero's or a companion's death ends the turn on it, told as a scene; the
    next turn is the party's. **Modes per campaign**: *Saves* (default) — on a party wipe the DM offers, after,
    a rollback to the encounter's start or N turns back through the saves; *Heroic* — dead is dead.
15. **The killing blow is the player's**: on a foe's death by the hero's hand, the DM ends the turn on «how do you
    want to do this?» and the player's line is narrated (CHECK_TURN_1's shape; a setting to turn it off).
16. **The layer's lines** (lean, EN and RU): play to kill; the foe fights from its line; a death is a scene; the
    telegraph; the objective. Measured once on the four language turns so the form holds.

## Part 4 — the proof (≤ $5)
17. **Scripted fights on the synthetic mine and port** (DUNGEON_1's harness + the battle map): a goblin-contour band
    (the ambush loop, the flee at 1–2 HP, the surrender when caught, the loot-not-pursue); a brute + sniper pair
    (roles); a boss with villain actions and the three-round shape, its telegraph marked; a morale break on the
    leader's fall; an objective fight (hold the door three rounds) ending on the objective; a clock fight (the
    water rises); reinforcements on a call. **Counts**: rounds per fight (3–6 expected), party HP spent, foes that
    fled / surrendered / looted, the telegraph answered or not, the objective met, the morale rolls.
18. **Three live fights** (≈ $3.5, Opus 5.5 pinned, the writer + bookkeeper split): the scavenger ambush in the
    mine (does the DM follow the contour's line and the plan; does the scavenger loot), the boss in the old gallery
    (villain actions, the telegraph, position-escape-explode; the killing blow asked), and a fight the party loses
    (the circumstances decide; Saves mode offers the rollback after; a death told as a scene) — the Beregost exemplar
    beside them as the bar: a foe with a plan and a backup, hitting to kill, withdrawing when the odds turn.
19. Screenshots: the initiative, the telegraph line, the reaction pause on the answer, the morale break, the
    killing-blow ask, the wipe and the rollback offer.

## Part 5 — the report
20. The five lines; Part 1's inventory; the contour table (stat block → line) for the fixtures' foes; Part 4's
    counts and the three fights' readings against the exemplar; the mass of the new words in the tool and the layer;
    «Needs the owner» (the modes' default, the deadly factor, the killing-blow setting) — then stop.

## Launch prompt
Read `docs/stages/FIGHT_FEEL_1.md` and `docs/CLOUD.md` on `origin/claude/handoff`; `docs/stages/PLAY_2_FIX_LIST.md`
§K-add 12 there (the reading); `docs/runs/session2-owner-notes.md` items 60–65 (the exemplar); `docs/runs/dungeon-1-report.md` and `docs/runs/check-turn-1-report.md` on their branches; `src/lib/live2d/battle/`, the
`combat` tool and the Character Models on `origin/claude/play-4` for what exists. Branch `claude/fight-feel-1` from
`origin/claude/play-4` at 1e0bb61c; new code in new files under `src/lib/fight/`, hooks named. Re-read the primary
pages named in §K-add 12 before Part 2. Parts 1–5 in order; ceiling $5; keys by name, never printed; every other
process with `APP_*` and `*_KEY` removed; synthetic fixtures only; the contour and morale are defaults the DM may
overrule by saying so, never a judge of its design; nothing to main, no force-push. Write
`docs/runs/fight-feel-1-report.md`; «Needs the owner» at the end — then stop.
