# LEVELING_1 — the level: milestones decide, XP shows; places have bands; fights on the budget — report

Branch `claude/leveling-1` from `origin/claude/play-4` at 1e0bb61c. Spec: `docs/stages/LEVELING_1.md` on `claude/handoff`.
Progress: `docs/runs/leveling-1-progress.md`. Records: `docs/runs/leveling-1/`. Spent **$1.42 of $3** (17 live requests at
list price). Coding model: Opus 5.5 (`get_session`: configured and served `claude-opus-5-5`; Fable 5.2 was not offered).
Live DM: Opus 5.5 through OpenRouter, pinned to Anthropic (`allow_fallbacks: false`).

## Five lines

1. **The level has a home.** XP, the planned beats, the place bands and the waiting card live in one DM-private record
   (`lv_state`), saved with each turn. The player sees a level bar and, when a level is earned, a **«Level up» card that
   waits like the Roll button** until they press it. The server rolls the hit die, then the sheet and hit points change.
2. **Milestones decide, XP shows.** A beat in the DM's plan (a level's climax, a closed quest, a realm's turn) gives its
   level. Between beats the bar fills from fights (the foes' XP by challenge rating) and small DM awards (capped per turn).
   The bar stops one short of a planned beat. The pace: a level every 30 / 40 / 70 / 80 DM turns for levels 1–4, then 100,
   then 120 — level 12 around turn 940.
3. **Places have bands; the world does not scale.** A place's band is its own (the villain's keep stays level 10). Only
   a range (a cave 2–5) is fixed on the first visit. Every `combat start` is checked against the 2024 DMG budget and
   **reported** as low / moderate / high / deadly. It is **refused only** when deadly beyond the band's High × 1.5,
   unless the DM says `deliberate: true`. A homebrew foe's numbers are checked against «monster stats by CR» and the DM is
   told where they stray. They are never refused.
4. **Proof:** 26 scripted turns on the port and DUNGEON_1's mine did everything the spec asks, and found one real bug,
   now fixed. **Live:** all four behaviours were seen: the foreshadowing, a fight built within budget, a small award by
   tool and the level-up told after the click.
5. **LOOT_1's seam** is `lootOwedLevel(source)` in `src/lib/leveling/progress.ts` (10.5 = halfway from 10 to 11). Three
   choices are yours (cap, pace, deadly factor), plus the 21st tool — see «Needs the owner».

## Part 1 — what the app did before (inventory)

Details with file names are in the progress file. In short:
- **Levels and XP.** The level lived only on the sheet (`character_sheet.level`, `src/lib/inventory/sheet.ts`). The DM
  changed it with `upsert_character … sheet:{level}`; you changed it in the sheet editor (`owner-moves.ts`). **No XP
  anywhere** in the DM loop; nothing rolled hit points at a level-up. «XP» on screen was only in two old mock components.
  `src/lib/progression/` belongs to the older Astra loop.
- **CR and monster stats.** The rules module (`src/lib/live2d/battle/rules.ts`, `rules-5e.ts`) knew no CR, no
  stat-block XP and no «monster stats by CR». A foe's numbers came only from `combat start`'s hp rows.
- **Fight difficulty.** `combat start` (`execute.ts`) did not check difficulty at all.
- **The party's level in the DM's prompt.** Only indirectly, inside each sheet (`dmSheetView` in `context.ts`): no level
  line, no XP, no pace, no place difficulty.
- **LOOT_1's «owed by XP».** Nothing to read: LOOT_1 is not merged. The reader is defined here (line 5 above).
- **What bands can build on.** DUNGEON_1's levels have depth and a `climax` beat; WORLD_1's realms have a peril.

## What was built (new code under `src/lib/leveling/`)

| File | What it does |
| --- | --- |
| `tables.ts` | The published numbers: 2024 XP budget per character (SRD 5.2 p. 202), XP by CR (p. 253), XP per level (p. 23); the 2014 DMG's monster stats by CR (the 2024 DMG has none); class hit dice |
| `record.ts` | The private record `lv_state` (XP, cap 12, deadly factor 1.5, beats, bands, awards, the card's offer, the open fight, levels taken) |
| `pace.ts` | Turns per level, the schedule to the cap, the per-turn award cap, «early / on time / late» |
| `progress.ts` | **The XP progress reader** (`readLevelProgress`) and **the LOOT_1 seam** (`lootOwedLevel`); a beat reached through its quest is settled here |
| `budget.ts` | The fight check, the refusal and its reason, the homebrew strays |
| `bands.ts` | A place's band (own or its parent's), the lock on the first visit, the line the DM reads (foreshadow / easy) |
| `tool-schema.ts`, `tool.ts` | The DM's `level` tool: `award`, `beat`, `reach`, `offer`, `band`; `take` is the card's (the server's only) |
| `fight.ts` | The check at `combat start`; the fight's XP at `combat end` (none when the party escaped) |
| `level-up.ts` | The card pressed: the level taken on the server as the turn's first receipt (never twice), then the DM narrates |
| `turn.ts`, `context-part.ts` | Turn end: the lock, the bar and card for the player. The DM's block: level, pace, beats, bands |
| `public.ts`, `view.ts` | What the player sees (never a beat or a band), the card's line, the screen's reader |

The screen: `src/components/leveling/level-up-card.tsx` (the bar and the card) in the play surface's ribbon, beside the
Roll card.

**Hooks in existing files (named):**
- `dm-loop/execute.ts`:
  - `case "level"`;
  - the budget check before initiative at `combat start`;
  - the fight's XP at `combat end`;
  - the hero's level through the sheet refused once leveling runs;
  - `note_world` refuses the `lv_` keys.
- `dm-loop/tools.ts`: the `level` tool; combat's hp rows gain `cr`, `homebrew`, `attack`, `dpr`, plus `deliberate`.
- `dm-loop/context.ts`: the leveling block in the tail; `lv_` keys hidden from the DM's notes.
- `dm-loop/loop.ts` and `two-pass/runtime.ts`: the card's answer before the DM speaks; the bar and card at turn end.
- Public turn: `contracts.ts` (×2) and `replay/memory-store.ts`; migration
  `202612120101_leveling_1_public_turn.sql` (additive: the projection wrapped once more).
- `server/dm/model/schema-compiler.ts`: the 20-tool cap now counts *strict* tools, as the plan words it.
- `play-surface.tsx`: the bar and the card.

## The pace, and why

| Level | DM turns at it | Reached around turn |
| --- | --- | --- |
| 1 → 2 | 30 | 30 |
| 2 → 3 | 40 | 70 |
| 3 → 4 | 70 | 140 |
| 4 → 5 | 80 | 220 |
| 5 → 11 | 100 each | 320 … 820 |
| 11 → 12 | 120 | 940 |

Why: tables report the first two levels after about a session each, then a level every 2–4 sessions (the 2014 DMG's
own advice, the D&D Beyond threads). Your sessions run about 25–30 DM turns, so 30 / 40 turns for levels 1–2, then
70 / 80 / 100 for the rest of the first tier and beyond — inside the spec's «60–100 at the first tier, longer later».
Level 12 (the default cap, as BG3) comes around turn 940: about 35 sessions, about 94 hours at 10 turns an hour. The pace
only says when a beat is due. A planned beat that is more than twice its pace overdue stops holding the bar, and the XP
gives the level.
Small awards are capped at half a Low fight for one character (25 XP at level 1, 250 at level 5).

## Part 4 — the proof

**Synthetic ($0; `scripts/leveling/leveling-1-proof.mjs` → `docs/runs/leveling-1/proof.json`).** The real DM loop on a
throwaway database with a scripted DM. The setup:
- The port: the coast fixture's harbour town, Gullhaven, band 1–3.
- The mine: DUNGEON_1's three nested levels, bands 2 / 3 / 5.
- The walk: DUNGEON_1's twenty player lines (without its grid calls), a port scuffle first and an epilogue at the port.
- 26 turns, 13 `level` calls.

| Check | Result |
| --- | --- |
| Bands set | Port 1–3; mine levels 2 / 3 / 5 |
| Port's range locked on the first visit | At 1 (the party's level then) |
| Scripted fights rated | Port scuffle **low** (50 XP); scavengers **moderate** (300); lurker **high** (700) |
| Fight above the band's High | **Refused**: 1,800 XP vs High 800 — ×2.25, past ×1.5. The same fight `deliberate: true` passed; the party escaped, no XP |
| Homebrew foe | Lurker (CR 3, 22 HP, 8 damage a round) reported: «HP 22 is CR 1/8's», «8 damage a round is CR 1/2's». Not refused |
| XP over the walk | 0 → 25 → 45 (award) → 195 (scavengers, 150 each) → 545 after the lurker and the beat (same turn). The bar's hold one short of a planned beat is shown in the tests |
| LOOT_1's owed level | 1 → 1.08 → 1.15 → 1.65 → 2.41 → 2.48 → 3 → 3.007 |
| Beat → card → click → sheet | The stope's beat gave level 2 and the card waited. Pressed on a quiet turn: d10 = 8 + 2 Con, HP 12 → 22, sheet level 2 with its features. The closed quest gave level 3; the card with a choice (Battle Master) gave HP 30 |
| Same place at a higher level | The port at level 3: «easy for this party now — say so in the fiction». Its fight rated low |
| Foreshadowing in the DM's block | On level 2: «the Old Gallery: band 5 … deadly for this party — foreshadow it before they go in» |

**Bug found and fixed.** A beat reached by closing its quest (not by the DM's `level reach`) showed the new level on
the bar, but the stored XP stayed behind. The next fights' XP would have vanished until it caught up. Now it is settled
(marked, XP lifted, logged) at the next level call, fight end or turn end. A test covers it.

**Live (OpenRouter pinned; `scripts/leveling/leveling-1-live.mjs`; `docs/runs/leveling-1/live` and `live-2`).**
Two runs, 8 DM turns, 17 requests:

| What | Turns | Requests | List price |
| --- | --- | --- | --- |
| Run 1 | 4 | 4 | $0.69 |
| Run 2 | 4 | 13 | $0.73 |
| **Total** | 8 | 17 | **$1.42** |

Tokens: 889,525 in (778,129 from the cache), 28,999 out. OpenRouter's own key counter moved $0.92. That counter is
shared with the parallel stages and lags, so the list-price ledger is the record.

1. **Foreshadowing before the deep level** (run 1). The DM wrote no tool for it; Corwin's warning carries it: grooves too
   wide for a pick, «four men… no prints walking away», «I don't like it, Rowan».
2. **A fight the DM built within budget** (run 2, turn 2). The DM gave three scavengers CR 1/8 on its own: 75 XP for
   band 2 → low. It then ran round 1 (10 requests, $0.41).
3. **A small XP award by tool** (run 2, turns 3–4). The winch puzzle: the DM asked an Athletics check; after the Roll it
   called `level award` +25 XP, «Got the winch working again» (the cap at level 2 is 50).
4. **The level-up narrated after the click** (run 2, turn 1). The server took level 2 first (d10 = 1 + 2 Con → +3 HP,
   15). The DM told it without numbers: «He feels he could push past his tiredness once more… he sees the stope more
   clearly» — Action Surge and Tactical Mind in the story's words.

What went wrong in run 1, and the fixes for run 2:
- **Turn 2:** the DM asked a stealth check before the fight. Right for «we sneak up», but no fight started.
- **Turn 3:** my script's next line said the scavengers were gone; the DM correctly said they were not.
- **Turn 4:** my own guard stopped the level-up turn ($0, nothing committed). Each request reserved its full worst case
  at the app's 64,000-token output ceiling (~$1.87).
- **Run 2:** the level-up went first, the scavengers saw the party coming, and the harness capped `max_tokens` at 12,000
  so the true worst case fit under what was left of the $3. Observed outputs were 1.8k–4.8k a request.

## The mass of the new tool words

- **Tool schema (every request, cached).** `level` is 161 words of description: about 658 tokens (OpenAI form) / 590
  (Anthropic). Combat's new fields add 143 / 121.
- **Whole schema:** 17,604 → 18,405 (OpenAI), 16,176 → 16,886 (Anthropic): +4.5%. The pinned ceilings moved to
  18,900 / 17,390.
- **The DM's leveling block (tail, per turn):** 169–263 tokens, median 225. Only in 5e campaigns whose hero's sheet has
  a level.

## Gates (final code)

On `e2e2bd2d` (the final code): typecheck 0 errors; lint 0 problems (zero warnings); build OK; full suite 3,625 tests:
3,597 passed, 0 failed, 28 skipped.

The first full run (on `59e08bcf`) had 4 failures, all of them earlier stages' pinned text that my changes moved:
the live script named OpenRouter's host itself (it now takes the host from the endpoint helper); the combat tool's new
fields broke a pinned line (they now sit before `kind`); and two pins of the ribbon's card row did not know the new
Level up card (they now accept it). Fixed in `e2e2bd2d`.

## Known limits

- **Only the hero is levelled** by the card. Companions keep the DM's sheet edits (the guard only covers the hero).
  Leveling runs only in D&D 5e campaigns whose hero's sheet has a level. Other systems are unchanged.
- **Plans need the DM's initiative.** In the live runs the beats and bands were set by scripted turns. The DM's block
  nudges a live DM («No beats planned: plan them…», «No band at X: give a place its own band…»), but it was not shown
  live that the DM plans them unprompted at a campaign's start.
- **Fight XP** counts only foes given a CR (the check names the others). An escape gives none; any other ending gives all.
- **Hit points are rolled** on the card, as the spec says. A 1 gives little (+3 here).
- **Not seen in a browser.** The bar and the card are built, typechecked and their logic tested, but I did not screenshot
  them in a running app.
- **Merge seams.**
  - `tools.ts` / `execute.ts` (combat) / `loop.ts` (turn-end meta) and the public-turn migration chain will meet
    LOOT_1's and FIGHT_FEEL_1's changes.
  - Each stage wraps `runtime_public_turn` under its own name, which is safe in any order.
  - The pinned tool count and schema ceilings (`stage4-dossier`, `check-turn-1`) will need re-measuring at the merge.

## Needs the owner

1. **The cap.** The default is 12 (like BG3; level 12 comes around turn 940). Keep 12, raise to 20, or another number?
   There is no settings switch yet; the record holds it.
2. **The pace.** 30 / 40 / 70 / 80, then 100 per level, 120 past 10: level 5 around turn 220 (about 8 sessions), level 12
   around turn 940 (about 35). Faster, slower, or as is?
3. **The deadly factor.** ×1.5: a fight is refused only past 1.5 times the band's High, unless the DM marks it deliberate.
   Keep, loosen (×2) or tighten?
4. **The 21st tool.** The plan caps the DM at 20 *strict* tools. `level` is strict on neither provider, and the schema
   check now counts strict tools only. Accept it as the 21st tool, or have its actions folded into an existing tool?
5. **Hit points at a level-up:** rolled on the card (now), the fixed average (6 on a d10), or reroll 1s?
