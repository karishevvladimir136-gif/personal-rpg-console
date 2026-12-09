# FIGHT_FEEL_1 — report

Branch `claude/fight-feel-1` from `origin/claude/play-4` at 1e0bb61c. Spec: `docs/stages/FIGHT_FEEL_1.md` (on
`claude/handoff`). Progress notes: [`fight-feel-1-progress.md`](fight-feel-1-progress.md).
**Owner acceptance pending.**

- **Who ran:** Claude Code in a cloud session (configured as Opus 5.5) wrote and checked the code. **No DM model ran.**
  Every fight in this report was played by a scripted DM on disposable PGlite.
- **Money:** $0.00 of the $5 ceiling. No paid call was made. Two free OpenRouter calls read the key's limit and the
  account's credit; they printed numbers only.

## The five lines

1. **Each foe fights from its stat block.** The server reads the scores, traits and CR from the `combat start` hp row,
   the sheet or the DM's private stat-block text. It gives the DM one line per foe in a private fight block:
   - the tactic;
   - whom it goes for now;
   - what it wants;
   - when it breaks.

   The DM may overrule any line by saying so (`tactic`, `want`, `breaks`, or `combat plan`). The line is a default,
   never a judge of the DM's design.
2. **Morale is rolled by the server, on events:** the leader down, a heavy blow, the aim lost, half the band fallen.
   A broken foe flees, withdraws, surrenders, calls for help or hides, according to its contour. A scavenger with no
   one else in sight loots the body instead of chasing.
3. **A boss has a shape:**
   - villain actions on Sly Flourish's three rounds (position, escape, explode);
   - a private 3–5 step plan, followed or changed with a reason;
   - a telegraph a round ahead, then a reaction pause for the hero's answer.

   Any fight may carry an objective, a clock (with terrain it lays) and reinforcements.
4. **The stakes:**
   - a budget from the party's level band (one function, `fightBand`, the seam LEVELING_1 fills);
   - «deadly beyond the factor» refused unless the DM says `deliberate`;
   - a death ends the turn as a scene;
   - Saves mode (the default) offers the rollback after a wipe; Heroic mode means dead is dead;
   - the killing blow on a significant foe is the player's (a setting).
5. **Tested free on eight scripted fights. The three live fights were not played, and the four language turns not
   measured.** The session's safety check refused the paid run. Nothing was spent. The harness for both is ready
   (see «Needs the owner» 1).

## Part 1 — what the app did before (play-4 at 1e0bb61c)

The full list, with file names, is in the progress notes. The short version:

- **A stat block had no single home.** It was spread over HP / `stats` / `character_sheet` and the DM's private
  `statblock` text. No scores, traits, CR or XP reached `combat start`.
- **Each round the DM was told the battlefield:** distances, sight, cover, light, conditions, HP, spent actions and
  a pending reaction. Nothing said how a foe fights, whom it wants, or when it breaks.
- **NPC wants** live in the Character Models (`note_character`). The fight never read them.
- **The reaction pause** existed (`combat reaction`, `pendingReaction`), but nothing tied it to a telegraphed move.
- **A fight ended** on `combat end` with an outcome and the fight's card. Nothing said whether an objective was met,
  or why the fight ended.
- **Death saves** kept their pips. No party wipe was detected, and no save was offered after one. Rests had no
  interruption roll.
- **Missing entirely:** morale, contour, target choice, telegraph, objective, clocks, reinforcements and villain
  actions.

## Parts 2–3 — what was built

All new logic is in `src/lib/fight/` (new files):

| File | What it holds |
|---|---|
| `stat-block.ts` | the six scores from a row, a sheet or a stat-block text (EN and RU); traits; CR and XP; ranged or melee from the block's own attacks |
| `contour.ts` | brute / skirmisher / sniper-ambusher / caster / mindless / plain (Ammann's pattern); plan and sense from INT and WIS; want (from the DM, then the Character Model, then the kind); the one line, EN and RU |
| `targets.ts` | the suggested target (the smart pick the caster, the wounded, the light-bearer, the one who hurt it; the simple the nearest) |
| `morale.ts` | the WIS save (DC 10, 15 for the disciplined; the mindless and fanatic never roll), the response by contour |
| `band.ts` | `fightBand(...)` — **the seam LEVELING_1 fills** (today: the party's own levels, and a rest's danger only on a dungeon level); the 2024 DMG XP budget; the deadly factor (1.5) |
| `state.ts` | the fight's private note `npc.fight_<encounter>` (compact JSON, always under 6,000 characters) |
| `hooks.ts` | `withFight` around `combat` / `roll` / `resource` / `rest` — reads the fight after each call, rolls morale, sets the pauses, refuses the few things it must refuse (once each) |
| `tool-schema.ts` | the combat tool's new fields (telegraph, plan; start's objective, plan, clocks, reinforcements, fightKind, deliberate; the hp row's scores, traits, CR, villain actions, tactic, want, breaks) |
| `context-part.ts` | the DM-only fight block in the context tail, and the follow-up line on the turn after a killing-blow ask, a death or a wipe |
| `layer.ts` | the lean layer's fight lines, EN and RU |
| `options.ts` | the two campaign settings, `fightMode` (saves / heroic) and `killingBlow` (on / off), and their screen words |
| `preview.ts`, `preview-records.ts` | the battle preview's recorded states for the screenshots (synthetic, generated) |

Named hooks in existing files (54 lines in all):

- `dm-loop/execute.ts` wraps four tools in `withFight`;
- `dm-loop/tools.ts` spreads the new fields;
- `dm-loop/context.ts` adds `fightPart`;
- `dm-loop/lean-layer.ts` adds `fightLines`;
- `dm-loop/options.ts` adds the two settings;
- `live2d/battle/words.ts` gains «дрогнул» for «broken»;
- the settings screen gains «Fight mode» and «Killing blow»;
- the battle preview page and component take a recorded sample.

No migration: the settings ride in the existing DM options row (migration 73).

**Three fixes after Parts 1–3** (commit 5282f182):
- **The split's writer sees the killing-blow ask before it narrates.** In the writer + bookkeeper split the writer
  narrates first, and only the bookkeeper's later `combat` call would set the pause. The fight block now says «if
  the hero's blow drops X, end the turn on «How do you want to do this?»» for each significant foe standing.
- **Three failed death saves now mark the companion dead.** The combat tool left «dying» on a companion who failed
  three death saves, and the battle screen showed them dying. The hook now writes «dead» through the combat tool.
- **A DEX foe with no known attack no longer gets a bow it does not have.** The contour gave one to a ghoul. Its
  line now reads «from 40 ft if it has a bow».

**Four fixes from the full test suite** (Part 5). Four older tests failed on the first full run, all from this
stage's changes:
- **A safe long rest is rolled for danger only on a dungeon level.** The first version rolled a d6 on any long rest
  outside a town (a 1 interrupted it), overriding the DM's «safe» on every road. That broke an older test (a safe long
  rest refills the spell slots), and it went past the stage's words, «a long rest *in a dangerous band*». Now a
  dungeon level rolls (1–2 on a d6 interrupts). Anywhere else the DM's «safe» stands until LEVELING_1's band names the
  place's encounter chance, through the same `fightBand`.
- **An older test met the new morale roll** (`tests/fix-s3-pre-1.test.mjs`, the split's attack card). The hero's
  arrow takes 7 of Пузо's 9 HP, which is a heavy blow, so the server rolls Пузо's morale. The card line now ends
  «· Пузо не выдерживает и бежит», and the log gains that line after the blow. This is the stage's behaviour; the test
  now pins the morale die (a 1) and expects the break.
- **The ford ambush** (`tests/live2d-fights.test.mjs`) met two changes:
  - The morale roll after the hero's heavy blow. The test pins Yan's die to hold (a 20), so he swings back as the
    scenario has it.
  - **A wipe refused the DM's next combat call.** The lone hero dropped to 0, so «the party has fallen», and the hook
    refused the next call once, as it does after a death. The spec ends the turn only on a death; on a wipe it asks
    for the rollback offer *after* the scene. A lone hero at 0 HP rolling death saves is ordinary play, so a wipe now
    stops nothing. The DM gets the line (no one stands; tell it as a scene; the death saves go on; in Saves mode, offer
    the rollback after), and the player gets the chip. The killing blow and a death still end the turn.
- **The hp row's new fields moved before `kind`** in `tools.ts`, so an older test reading that source line holds
  (`tests/maps-2-tokens.test.mjs`). The schema is the same; only the order of the fields changed.

## The contour table (stat block → line)

From [`fight-feel-1/scripted.md`](fight-feel-1/scripted.md). That file has every foe in EN, and the RU line is in
`scripted.json`. Scores are STR DEX CON INT WIS CHA. One row per distinct block:

| Foe (fight) | Stat block | The line's head and tactic | Want | Breaks |
|---|---|---|---|---|
| Scavenger ×3 (goblin band) | 8 14 10 10 8 8, CR 1/4, Nimble Escape | sniper / ambusher · a plan and a backup · goes when badly hurt: hit and run from hiding, from 40 ft if it has a bow; Nimble Escape | the purse — takes it and goes; loots the body instead of pursuing | WIS DC 10; at 1–2 HP flees, at 3–4 withdraws and stalks, caught surrenders |
| Roof Crossbowman (brute + sniper) | 10 16 10 11 13 9, CR 1/2, ranged | sniper · a plan and a backup · picks with care: keeps 40 ft, never closer, never past 80; no shot into three-quarters cover | kill | DC 10; the sniper's flee / withdraw / surrender |
| Dock Bruiser (brute + sniper) | 17 10 15 7 9 8, CR 1, Aggressive | brute · instinct, no plan: charges the front and stays in it; dashes in | kill | DC 10; flees, surrenders or calls for help |
| The Foreman (boss) | 16 12 16 13 14 12, CR 2, HP 100, Multiattack, Leader, 3 villain actions | brute · a plan and a backup · picks with care · leads the band | kill | DC 10 |
| Pit Hand (boss) | 13 10 12 8 9 8, CR 1/8 | brute · a plan, no backup | kill | DC 10 |
| Toll Sergeant (leader falls) | 14 12 12 10 11 12, CR 1/2, Leader | brute · a plan and a backup · leads the band | kill | **DC 15** (a sergeant: disciplined) |
| Toll-man ×2, Mine Rat ×2 | 11 12 12 10 10 10 / 12 13 12 6 9 5 | skirmisher: the front line, in and out | kill | DC 10; the skirmisher's flee / withdraw / surrender |
| Wrecker ×2 (the water rises) | 13 12 12 10 10 9 | brute · a plan and a backup | kill | DC 10 |
| Dock Watchman 1–2 (reinforcements) | 13 12 12 10 11 10, the DM's `want: guard` | brute | **holds its ground — no chase past it** (the DM's overrule) | DC 10 |
| Dock Watchman 3–4 (arrive on a call) | no scores | plain: fights head-on, with no edge of its own | kill | DC 10 |
| Ghoul ×2 (the party falls) | 13 15 10 7 10 6, CR 1 | sniper / ambusher · instinct, no plan: hit and run from hiding | kill — finishes the fallen | DC 10 |

The same function gives these lines for blocks shaped like the Beregost fight's foes (session 2, items 60–65):

- **A war mage like the Grey** (9 14 11 17 12 11, Spellcasting) → «caster · adapts when the plan fails · picks with
  care, goes when the fight turns: keeps behind its line at range; the best spell first; keeps a way out; opens with
  its best spell, keeps one to get away».
  - That is the bar's «a plan and a backup, withdrawing when the odds turn». The Grey's Misty Step up the slope was
  its way out.
- **A veteran like the sergeant Som** (16 13 14 10 11 10) → «brute · a plan and a backup», and DC 15 to break.

## Part 4 — the scripted fights (item 17, $0)

`node scripts/fight/fight-feel-1-scripted.mjs` → [`scripted.md`](fight-feel-1/scripted.md),
[`scripted.json`](fight-feel-1/scripted.json).

- **The setting:** the synthetic mine (DUNGEON_1's) and the quay of Vell's Reach (the Greywater polygon's port).
- **The party:** a level-3 hero (24 HP) and Tam, a level-3 companion (20 HP).
- **The DM:** scripted, so these counts test the server's side — the lines, the rolls, the pauses, the refusals —
  not a model's choices.

| Fight | Rounds | Ended by | Party HP spent | Fled / withdrew / hid | Surrendered | Looted | Telegraph | Objective | Morale rolls | Killing blow asked | Deaths / wipe |
|---|---|---|---|---|---|---|---|---|---|---|---|
| goblin band (the scavengers' gallery) | 3 | the last foe | 20 | Scavenger 3 | Scavenger 1 | Scavenger 2 → Tam | — | — | 3 (2 broke) | Scavenger 2 | — |
| brute + sniper (the quay) | 3 | foes broke | 32 | Roof Crossbowman (hid) | — | — | — | — | 2 (1 broke) | — | — |
| boss (the old gallery) | 4 | the objective | 19 | Pit Hand (withdrew) | — | — | landed, answered | stop the fuse: met | 1 (1 broke) | The Foreman | — |
| leader falls (the moor road's toll) | 3 | foes broke | 16 | Toll-man 1 | Toll-man 2 | — | — | — | 3 (2 broke) | — | — |
| hold the door (the winch-house) | 4 | the objective | 15 | Mine Rat 1 | — | — | — | hold 3 rounds: met | 2 (1 broke) | — | — |
| the water rises (the low quay) | 4 | foes broke | 4 | Wrecker 2 | — | — | — | — | 2 (1 broke) | — | — |
| reinforcements (the bonded warehouse) | 4 | other | 11 | Dock Watchman 2 | — | — | — | — | 2 (2 broke; one called) | — | — |
| the party falls (the ossuary) | 2 | — | 44 | — | — | — | — | — | 0 | — | Tam; wipe (Saves) |

- **Rounds:** 3–4 in every fight that ran its course; the stage expects 3–6. The wipe took 2.
- **Boss:**
  - villain actions announced and used in rounds 1, 2 and 3;
  - plan: followed / changed («the hero kicked the keg back: he cannot drive them under the timbers now») /
    followed;
  - the telegraph landed after the reaction pause, and was answered.
- **Clock:** the river rose over 12 cells of difficult terrain.
- **Reinforcements:** a watchman's failed morale became a call, and the help arrived in round 3.
- **Refusals (once each, as designed):**
  - the telegraphed keg thrown in the same round («lands next round»);
  - the keg landing on a hero with an unspent reaction («offer the answer first»).
- **The tests** (`tests/fight-feel-1-loop.test.mjs`, 12) assert these turn by turn. They also cover:
  - Heroic mode;
  - the killing-blow setting turned off;
  - the once-only pauses;
  - the deadly refusal and `deliberate`;
  - the rest's danger roll (on a dungeon level; elsewhere the DM's «safe» stands);
  - the dead condition after three failed saves.

## Part 4 — the three live fights (item 18): not played

**What happened:**
- The script, its door and $0 dry runs of all three fights were ready.
- Before the paid start, a free check showed that the OpenRouter key has no limit of its own, but the account's credit
  was at **$20.06** (of $2,500 bought; $207.88 used this month, $38.34 today).
- The paid start was then **refused by this session's safety check** («destructive or unwanted action»). I did not
  retry it or work around it.
- **Nothing was spent.** The ledger file was never created.

**What is ready** (all committed; a dry run of each fight passes at $0):
- [`scripts/fight/fight-feel-1-live.mjs`](../../scripts/fight/fight-feel-1-live.mjs) plays the three fights on fresh
  synthetic campaigns:
  - **the scavenger ambush in the mine:** three goblin scavengers with SRD stat blocks, lying in wait;
  - **the Foreman in the old gallery:** a CR 2 boss with a Character Model («no one who has seen the seam leaves
    the gallery»; «blow the gallery and escape down the winze»), two pit hands and the powder kegs;
  - **the ossuary:** three ghouls and a ghast against a party already hurt (Rowan 9/24, Tam 6/20). Saves mode is on.
- **The DM:** Opus 5.5 writer + Opus 5.5 bookkeeper, saved in the campaign's DM settings as the settings screen saves
  them.
- **The player:** scripted. It answers only what the DM asked: the Roll button on a check, «Reaction: <first option>»
  on a reaction pause, the killing blow after «How do you want to do this?».
- **The records:** each turn's narration, receipts, fight block, follow-up line, party HP and cost. The counts come
  from the same counters as the scripted fights.
- [`scripts/fight/fight-feel-1-door.mjs`](../../scripts/fight/fight-feel-1-door.mjs), the paying process's preload:
  - every call goes through OpenRouter, pinned `provider: { order: ["anthropic"], allow_fallbacks: false }`;
  - a **hard $5 ceiling**: before each call its worst case (the body's tokens at the hour-long cache-write price,
    plus the output allowance) is reserved. When the full allowance does not fit, the call's `max_tokens` is lowered
    and the ledger says so; below 8,000 tokens the call is refused;
  - a cap per fight;
  - a stop on a 402, or on a 429 that names `enforced_spend_limit_reached`;
  - a ledger line per call.

**The readings against the Beregost exemplar** — a foe with a plan and a backup, hitting to kill, withdrawing when the
odds turn — **need the live fights.** Only a model shows whether the DM takes the line. The scripted fights show
that the server now gives the DM what the bar needs:
- **a plan and a backup:** in the contour's plan word, and the boss's plan with a changed step and its reason;
- **hitting to kill:** «wants them dead — pursues it without reservation, finishes the fallen», and the ghouls'
  advantage on the downed Tam;
- **withdrawing when the odds turn:** the Pit Hand on the Foreman's fall, Toll-man 1 on the sergeant's, the
  Crossbowman hiding when half its side fell.

## Part 3 item 16 — the layer's lines on the four language turns: not measured

**Not measured, for the same reason** (a paid run). The runner is MERGE_ROUND_1's
(`scripts/eval/fix-play-1-language.mjs`, variant `ea`, the four turns t1 / t2 / t5 / tc, scored by
`scripts/eval/fix-play-1-score.mjs`). CHECK_TURN_1 paid about $1 a run for it. The lines are short (below), and they
come after the register lines, not in place of them. But whether the form holds is not known until the turns are
played.

## Screenshots (item 19)

[`fight-feel-1/screens/`](fight-feel-1/screens/), 11/11 checks ([`checks.json`](fight-feel-1/screens/checks.json)).

- **How they were made:** `scripts/fight/fight-feel-1-shots.mjs` on an isolated `next dev` (127.0.0.1:3417, no
  `.env.local`, every key removed).
- **The source:** the battle preview's new `?fight=ff1-…` states, which are the scripted fights' own public rows
  recorded turn by turn (`scripts/fight/fight-feel-1-records.mjs`).

1. [`1-initiative-1440.png`](fight-feel-1/screens/1-initiative-1440.png): the ribbon at the boss fight's start —
   Rowan 14, the Foreman 12, the Pit Hand 10, Tam 7.
2. [`2-telegraph-1440.png`](fight-feel-1/screens/2-telegraph-1440.png): the Foreman's card — «Intent · noticed by
   Rowan: the Foreman thumbs the fuse of a powder keg», a round before it lands.
3. [`3-reaction-pause-1440.png`](fight-feel-1/screens/3-reaction-pause-1440.png): the keg lands and the screen asks
   Rowan's answer first: «kick the keg back» / «dive behind the timbers».
4. [`4-morale-break-1440.png`](fight-feel-1/screens/4-morale-break-1440.png): the sergeant at 0. Toll-man 1 carries
   «broken», and the log says «morale → Toll-man 1 falls back».
5. [`5-killing-blow-1440.png`](fight-feel-1/screens/5-killing-blow-1440.png): the Foreman down by the hero's hand. That
   turn ended on «How do you want to do this?».
6. [`6-wipe-1440.png`](fight-feel-1/screens/6-wipe-1440.png): the wipe. Tam is dead after three failed saves
   (the token's «de»), and Rowan is down and dying.

**Shots 5 and 6 show the battle screen, not the story.**
- The ask and the rollback offer are the DM's words. In the scripted fights they are lines the server gives the DM,
  shown in the tests: «… end the turn on «How do you want to do this?»», and on the turn after the wipe «Saves mode:
  now, outside the fiction, offer the rollback».
- The player's chip on the wipe turn reads «The party has fallen. You may load the save from before this fight, or a
  few turns back.»
- How the narration itself looks needs the live fights.

## The mass of the new words

- **The combat tool:** 18,555 / 16,989 estimated tokens (OpenAI / Anthropic toolsets), **+951 / +813**. The test
  ceilings moved to 19,050 / 17,490, keeping the margin of about 500 (`tests/stage4-dossier.test.mjs`).
- **The layer's fight lines** go into every turn, in a fight or not:
  - EN: 73 words, ≈ 94 tokens;
  - RU: 65 words, ≈ 138 tokens.
- **The fight block** goes only into turns while a fight is on: 286 tokens on average across the eight fights, 558 at
  most (the goblin band's first turn, three foes).
- **The fight's private note:** under 6,000 characters (a test holds it there).

## Gates (final code, every process with keys removed)

On 925a34c7:

- `pnpm typecheck`: pass (0 errors).
- `pnpm lint`: pass (0 problems).
- `node --test --test-concurrency=2 tests/*.test.mjs` (= `pnpm test`): **3,633 tests: 3,605 passed, 0 failed,
  28 skipped** (31 minutes). The first full run, before the four fixes above, had 4 failures, and they are the four
  fixed.
- `pnpm build`: OK (24 pages).

## Needs the owner

1. **The live fights and the language turns (about $3.5 + $1, inside the $5 ceiling) — your go-ahead and the credit.**
   This session's safety check refused the paid start, and the OpenRouter account had **$20.06** left. LEVELING_1,
   LOOT_1 and PLAY_4_FIXES_2 may be drawing on the same credit. CLOUD.md's «within $50 of the cap» rule is written for
   the Anthropic Console, but it fits here too. Top up the credit, or say «run them as they are». The commands are in
   [`scripts/fight/fight-feel-1-live.mjs`](../../scripts/fight/fight-feel-1-live.mjs), one fight per process, with
   only `OPENROUTER_API_KEY` and `ANTHROPIC_PROVIDER=openrouter` in it:

   ```bash
   FIGHT_FEEL_1_LEDGER=docs/runs/fight-feel-1/ledger.jsonl FIGHT_FEEL_1_CEILING_USD=5 FIGHT_FEEL_1_PART_CAP_USD=1.6 FIGHT_FEEL_1_PART=live-scavengers node --import ./scripts/fight/fight-feel-1-door.mjs scripts/fight/fight-feel-1-live.mjs --fight scavengers --out docs/runs/fight-feel-1/live --cap 1.2
   ```

   Then `--fight boss --cap 1.4` and `--fight loss --cap 1.1`, each with its own `FIGHT_FEEL_1_PART`.
2. **The modes' default:** Saves (the rollback offered after a wipe) for every campaign, Heroic by choice. Keep it?
   A wipe is everyone in the party at 0 HP, the dying included. For a lone hero that is the first drop: the player
   sees the rollback chip while the death saves still run. Say if the chip should wait until the hero is dead.
3. **The deadly factor: 1.5 × the High budget.** Beyond it, `combat start` is refused once unless the DM says
   `deliberate` (the ossuary fight says it). Is 1.5 right, or should a set-piece allow more?
4. **The killing blow:** on by default. It is asked only for a significant foe: the boss, a person with a Character
   Model, or the last foe standing. A goblin in a band of three is not asked; the last one is. Keep the rule, or ask
   on every foe the hero drops?
5. **The goblin contour as «scavengers»:** by default a goblin, kobold, bandit or thief wants the purse — it takes it
   and goes, and loots a body instead of pursuing. A DM's `want: kill` overrules it. Do you want goblins hunting to
   kill instead?
6. **A DEX-led melee creature** (a ghoul: DEX 15 over STR 13) reads as an ambusher. It strikes from hiding, without a
   bow unless its block names one. That is Ammann's pattern. Say if you would rather ghouls charged.
7. **The dead condition:** a companion's third failed death save now writes «dead» through the combat tool. The
   combat tool itself still leaves «dying» outside a fight hook. Should the combat tool do it everywhere, in the fix
   stage?
8. **A rest's danger outside a dungeon:** none until LEVELING_1's band gives each place its chance. Should an open-road
   camp roll 1 in 6 before then?
9. **No migration** in this stage. The two settings live in the DM options row (migration 73).
10. **Merging with LEVELING_1:**
    - `fightBand` in `src/lib/fight/band.ts` is the one function to fill. Today it takes the party's own levels, and
      returns the XP thresholds, the deadly factor and the rest's danger (a dungeon level only).
    - The combat tool's description and the lean layer have new lines. If LEVELING_1 or PLAY_4_FIXES_2 touched
      `tools.ts`, `lean-layer.ts` or `context.ts`, the merge needs a look there, and the tool-mass test's ceilings may
      need to move together.
