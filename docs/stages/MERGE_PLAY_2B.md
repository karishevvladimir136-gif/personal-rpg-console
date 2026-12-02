# MERGE_PLAY_2B — effects into the play branch, and the evening's late amendments

Owner (2026-12-01 21:17 → 2026-12-02 00:13 LA, playing Friends & Fables beside our stages): «предлагаю щас прям доделать
эффекты»; «клетки точно оставляем… радиус пунктиром… колёсиком»; «ДМ спрашивает и уточняет — очень хороший момент»;
«напарник участвует в сцене»; «хороший RPG-язык без выворотов»; «я не вижу проблему, почему так нельзя» (their DM
refusing an improvised action). The record: **MERGE_PLAY_2** (`docs/runs/merge-play-2-report.md` on `claude/play-2`) merged
the five game branches and applied the stage's amendments **1–10**; it was launched at 21:59 LA, and **amendments 11–15**
(22:19 → 00:01) and the continuations of 9 (23:45) and 14 (23:39) came after its reading — not on `play-2`. **EFFECTS_1**
(`docs/runs/effects-1-report.md` on `claude/effects-1`, f648c975, Opus 5.5, $0) finished after the merge: the table (14
action kinds, 62 spells, 10 fallbacks), 8/8 effects top-down and 8/8 in the room, `V` flip and the corner card, 13/13 +
18/18, the full suite clean but for the container's own three; it was branched from `engine-2d-3b`, so it knows nothing
of 3C's figures or TWO_HANDS_1's walk, and **no app screen builds `effects` into its battle state yet** — preview routes
only. **EFFECTS_1's amendment 2** (grid rulers, cell addressing, the initiative card, hover «(x, y) · name», the dotted
range radius, wheel zoom) was written at 21:46 → 22:11, after that session's reading; the report follows amendment 1 only.
This stage brings the effects onto `play-2` and lays the late amendments on it. It is small by design: the owner's test
game waits on it.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Fable 5.2 if the session offers it — else Opus 5.5, and the
report says which**; ultracode off), branch **`claude/play-2b` from `origin/claude/play-2`** — **stop if
`docs/runs/merge-play-2-report.md` is missing or still holds a `{{…}}` placeholder** (MERGE_PLAY_2's walk-through was
still writing it at 00:32 LA). Report `docs/runs/merge-play-2b-report.md`; progress `-progress.md`. English, briefly.
Nothing to `main`. **Ceiling $6** — $0 for everything but Part 3's fixture turns (a real DM model for the four DM-side
amendments: ≤ 12 turns through **OpenRouter pinned**, `allow_fallbacks: false`, the campaign's own DM model, keys by name
from the environment, never printed); every other app, build, test and browser process with `APP_*` and `*_KEY` removed;
`.env.local` never written; synthetic fixtures; nothing from any third-party engine or demo (Friends & Fables' public
screens were looked at by the planner for form; nothing taken). The «Needs the owner» list at the end is answered in the
planner's room, not in this session: write it and stop.

## Part 1 — `effects-1` merged ($0)
1. `git merge origin/claude/effects-1` onto the branch; the expected overlaps and their resolutions, in this order:
   - **The room's people**: EFFECTS_1 drew the room's people itself (the battle's procedural figure over the scene) because
     3B's scene had none; on `play-2` 3C's scene draws figures at the sheet's points. **Keep 3C's figures**; the room
     layer keeps only the effects, drawn at the figures' points (`people[].entityId` by order, as EFFECTS_1 reads it;
     add `entityId` to `EngineScenePerson` — the one-line addition EFFECTS_1 named — so the order is not relied on).
     EFFECTS_1's own figures stay as the fallback where the scene has none (a scene with no sheet).
   - **The walk**: EFFECTS_1's `move` is a straight tween; TWO_HANDS_1's `walk.ts` is on `play-2`. `move` plays through
     the walk (the path when the record has one, the straight tween when not).
   - **`gl-battle-states.ts` / `gl-battle-fields.ts`**: EFFECTS_1 split 3B's five fields into `gl-battle-fields.ts` with a
     re-export; `play-2` may have touched `gl-battle-states.ts` (the merge's battle decisions 1–4). Keep both: the split
     and the decisions.
   - **The battle shader**: EFFECTS_1 added the effects pass to `battle-shader.ts` / `battle-renderer.ts`; `play-2` added
     side colours and the grade. Both additive; the effects pass runs after the grade (an effect's light is not graded).
   - `DEV_STATUS.md`: both sections kept.
   The merge commit lists every conflict and its resolution. Typecheck, zero-warning lint, the stage files
   `effects-1`, `engine-2d-{0,1,2,3a,3b,3c}`, `two-hands-1`, `merge-play-2-*`: all green before Part 2.
2. **Effects in the live game** (the piece EFFECTS_1 could not do): on a fight turn's commit the server calls
   `turnEffectQueue(before, after)` and keeps the queue with the encounter (the newest 24, as EFFECTS_1's queue); the
   surface's battle view (`play-surface`, TWO_HANDS_1) reads `EngineBattleState.effects` and plays a turn's effects once
   when it first sees them — exactly as the preview does; the `V` flip and the corner card in the surface's picture
   (the ribbon and the box untouched: the flip is inside the picture, EFFECTS_1 Part 3 item 6). A fight opens top-down.
   The surface's headless check gains one fight turn with effects on (state → drawn → effects begun → click → sentence).

## Part 2 — EFFECTS_1 amendment 2, on the grid ($0)
3. **Rulers** along the map's top and left edges (numbers every cell, faint, in the map's margin, never over the painting);
   **hover on a cell or token shows «(x, y) · name»**; the ribbon's move lines say «Bren moves 4 cells north-east to
   (7, 3)» and «go to (7, 3)» typed in the box is a legal intent (the bridge's `acceptIntent` takes a cell by its
   address). **The grid stays, always, in battle** (quiet lines; `#` only changes their weight — this supersedes
   MERGE_PLAY_2 step 2's «grid only round the legal moves», by the owner's later word). **The range radius** of the acting
   token's chosen weapon or spell as a dotted circle (EFFECTS_1 drew the ring in attack/cast mode; it becomes dotted and
   stays while aiming), the area template inside it on a spell. **Mouse-wheel zoom** centred on the cursor and
   drag-to-pan; the +/− buttons for touch; «fit» back to the whole field. The same hover and zoom on the region and
   town maps («(x, y)» there is the mark's name only).
4. **The initiative card** at a fight's start: one card per combatant in order — the order number, the portrait token (or
   the procedural figure), a d20 glyph with the modifier badge and «= total», party cards in the party colour, foes in the
   foe colour — from the rules' initiative record; shown once in the ribbon when the fight opens, then collapsed to
   EFFECTS_1's turn-order row along the picture's top. Reduced motion: no dice animation.

## Part 3 — MERGE_PLAY_2 amendments 11–15 and the continuations (≤ $6)
Each as its amendment reads (`docs/stages/MERGE_PLAY_2.md` on `origin/claude/handoff`, read whole); in short:
5. **Amendment 11 — the choice stays the player's**: when an action leaves a choice that is the player's (targets, how to
   split darts or healing, which door, upcast level) the DM asks one question and does not resolve — no roll, no slot
   spent, the turn not advanced; choice chips in the ribbon, the same choice by click on the picture (the targets light;
   each click adds a dart; Enter sends the split as the sentence). Fixture turn: «magic missile at level 3, two foes
   present» → a question, no roll.
   *(01:16 LA, the owner on their DM walking the hero from the alley mark down into the Guild cellar in one reply: «по
   переулкам можно и самому пройти, а вот подвал бы я изучил»):* **the DM moves the hero's feet only through the safe and
   the known** — a trail, a street, the way back; **at a threshold it stops and asks**: a door, a descent, a new place with
   people in it, the first sight of a person who matters. The hero arrives at the top of the stairs, not at the desk.
   Fixture turn: «follow the marks» → the reply ends at the cellar door, open, with the question.
6. **Amendment 12 — the companion in the scene, and the hour line**: «Companion initiative» on by default at the middle
   setting; a companion's line carries its avatar chip before the words; the hour line from the campaign clock at the
   turn's head (the merge's «Day 2 · morning, about 7» — confirm it is the ribbon's first line); the **changes card** —
   what the record changed this turn (a thing, a disposition «Rhylla: none → wary», a place marked known) as one
   collapsed line «3 changes» that opens into cards, each with undo where the record allows it.
   *(00:53 LA, the owner on their tempered axe that exists only in the prose — «Карлах NPC: нигде не видно +1, не видно,
   что получился новый топор»):* **a check whose success changes a thing changes its record** — the thing's revision
   (name, a property, «+1», a damage type) on the holder's record, the companion's included, and the changes card shows
   it («Karlach's greataxe: Hellblood-tempered, +1»). Fixture turn: «temper her axe with the fluid» → an Arcana check →
   on a success the axe's record carries the property; the DM's next attack line for her uses it.
   *(00:57 LA, their record arrived — an item page, art, «Magical · Uncommon» — with Base Damage 1d12 unchanged, and
   before it «I tried to update the inventory but there was an error, please do it manually in the UI»):* **a thing's
   revision carries its rule, not only its words** — the damage die, the bonus, a damage type, a property the rules read;
   a revision that names a magical change with no rules field is refused by the record (the DM is told, and asks the
   player what the axe does, by amendment 11); the changes card names the mechanical change («+1, +1d4 fire»). **A failed
   record write is never handed to the player**: it is retried, then queued and shown as «not recorded yet» on the card,
   never «please update it in the UI».
7. **Amendment 13 — density as texture**: the clause in both painters' prompts («crowd as texture, not things»; «no
   object the sheet does not name») — the merge's style strip re-run on the inn and the square (two paintings, $0.10
   on the fal door if the fixtures' paintings are repainted; else recorded as pending).
8. **Amendment 14 and its continuation — plain is not bare**: the register setting «Narration: plain · literary», default
   plain; 1–2 paragraphs; one physical detail per beat; speech inline with the speaker's chip; no metaphor stack;
   **names in the narration link to their records** (a person's, place's or thing's name in the ribbon → its card; the
   hover and click the picture has, now from the words). Fixture turn in each register, the two shown side by side.
9. **Amendment 15 — a ruling, not a wall**: the line beside the DC ladder: an action the hero could plausibly try is never
   answered «the rules don't allow it»; the letter of a rule is the ceiling of the effect (no damage from Mage Hand), the
   DM rules a check, a modest short effect, the cost named, and asks. Fixture turn: «scatter dirt in the cultist's eyes
   with Mage Hand» → a check asked, no refusal, the ceiling stated.
10. **Amendment 9, continued — a crit is a card state**: natural 20 / 1 → the whole card's frame and corners light in the
    party colour (a nat 1 in the foe colour, dimmed), the verdict in caps, the glow fading over a second; the pending
    card flips to «✓ Rolled»; the damage card on a crit shows the doubled dice as two rows.
    *(01:10 LA, the owner on their natural 1 — «читается, что прям хуёво; но реальных последствий нет: трактирщик сказал —
    10 золотых или зову стражу»):* **a critical failure costs something on record, a critical success earns something on
    record** — beside the card, the DM names the cost or the gain and it lands: a disposition («Joren: wary → hostile»), a
    demand with a clock (a front segment: «the Watch, if the token is seen again»), a price, a thing lost or found —
    shown on the changes card. Prose alone («patrons stare») is not a consequence. Fixture turn: a forced natural 1 on a
    persuasion → the DM's reply carries one record change.
The four DM-side items (5, 6, 8, 9) are proven on fixture turns through the real DM model (≤ 12 turns, the ledger in the
report); the surface items on the stand-in DM and the headless check.

## Part 4 — proof
11. Tests for each part; the merged suite's stage files; EFFECTS_1's own checks (13/13, 18/18) on the merged branch; the
    surface check with a fight turn; typecheck, zero-warning lint, build, the full suite (one run; the container's three
    known failures named if they recur). **`docs/PLAY_PROMPT.md` updated** in place: the branch is `claude/play-2b`, the
    effects, the flip, the rulers and the register setting named in «what to look at»; nothing else of it rewritten.

## What the report holds
Five lines at the top: effects-1 merged (conflicts n, resolutions) · effects live in the game (the surface's fight turn
yes/no) · amendment 2 on the grid (rulers · hover · radius · zoom · initiative card, each yes or the first missing) ·
amendments 11–15 and the two continuations (each yes, with its fixture turn's words quoted) · the suite — each a number
or the first failing step; the model that wrote the stage; the ledger; «Needs the owner — answered in the main room»:
EFFECTS_1's own list (the elements' look, the durations, top-down first, the room's people — this stage answers it with
3C's figures; what the rules module would need to carry, left as the next rules stage's list), and whether the grid's
always-on lines read well over a painting.

## What we expect (recorded, not scored)
Planner: the merge conflicts in the room layer and the battle states, nowhere else; the companion's avatar line and the
ruling are the two things the owner notices first in his game; the always-on grid over a painting is the one item he may
send back. Owner: by his test game.

## Launch prompt
«Read `docs/stages/MERGE_PLAY_2B.md` to the end and `docs/stages/MERGE_PLAY_2.md` whole (amendments 11–15 and the
continuations of 9 and 14 especially), both on `origin/claude/handoff`; then `docs/runs/merge-play-2-report.md`,
`docs/runs/merge-play-2/contracts.md` and `docs/PLAY_PROMPT.md` on `origin/claude/play-2`, and `docs/runs/effects-1-report.md`
on `origin/claude/effects-1`. Branch `claude/play-2b` from `origin/claude/play-2`; stop if the merge report is missing or
still holds a `{{…}}` placeholder. Do Parts 1–4 in order, commit and push after each; ceiling $6, only Part 3's fixture
turns paid, through OpenRouter pinned (`allow_fallbacks: false`), keys by name from the environment, never printed, never
`.env.local`; every other process with `APP_*` and `*_KEY` removed; synthetic fixtures; nothing from any third-party
engine or demo. Write `docs/runs/merge-play-2b-report.md` with the five lines at the top and the model that wrote it;
update `docs/PLAY_PROMPT.md` in place; push with the screenshots. Nothing to main. English, briefly. The «Needs the
owner» list at the end is answered in the planner's room, not in this session: write it and stop.»
