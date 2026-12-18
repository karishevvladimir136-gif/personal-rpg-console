# Play 7 · Grounding the next turn

**Candidate only.** Starting revision `76e393c2e467480bdfdc5193b9f85dba193df47a` on `astra/second-shift`. No release, migration, owner database or installed game changed. The standard writer remains the default.

## What the actual OpenRouter logs establish

The previous trial used the isolated SATI workflow, not the owner's database. The [combat run](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50016469455) served Nemotron 3.5 Super VL (free), with 95 verified responses, 16 committed turns, and 47 rejected tool calls among 118 receipts. Neither fight closed by the request ceiling. Thirteen calls passed an unsupported `combat.weapon`, two passed unsupported `combat.ammunitionRef`, and three tried to start an already-active encounter. Those categories overlap. Both battles advanced rounds (four and five respectively), and morale caused foes to flee or withdraw. The short duration of these fights does not establish a world-clock fault: a round is six seconds. The [mine follow-up](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50017571873) served Nemotron Ultra (free), committed nine turns, saved and restored turn two exactly, and stopped at the request ceiling. Lada was narrated as entering the ventilation but her committed location stayed the gate. The quest remained open. This is a model/state reconciliation failure, not proof the travel tool is broken. Both trials reported zero dollars. The earlier [three-table run](https://github.com/karishevvladimir136-gif/SATI/actions/runs/50009964226) committed ten turns; its scavenger turn four left the sword attack at Rikka unfinished in public prose despite a recorded miss.

## Repair

1. An attack card now requires a sentence that actually tells a blow, rather than passing merely because the target's name occurs in narration. The existing one-retry and visible untold-result paths can now see this case. The name matcher uses the target's actual ID rather than making the target compete with its own name.
2. Correct the contradictory combat tool instructions. A standard named weapon/ammunition attack uses roll kind attack; combat.attack is the lower-level numeric route. Do not use both or pass unsupported fields; do not restart an active encounter.
3. Make move_party, advance_time and finish_turn descriptions explicitly distinguish actual arrival, time elapsed, confirmed effects, outstanding choices, quest closure and fight progress. Reconcile missing records in the single-loop closing nudge (English/Russian) and split bookkeeper. Never infer a state change from prose alone, retry successful calls, or force an unresolved player decision.

These are targeted runtime and instruction fixes, not a proof of live DM quality. The blow detector remains a heuristic; ambiguity and multiple attacks may still need review. The movement/quest guidance is not a new deterministic semantic validator.

## Reproduction and verification

On Node 24.24.0, the new focused test `tests/play-7-outcome-closure.test.mjs` fails all five cases against the three original source files and passes all five against the revised files (fetched from GitHub into a small isolated workspace; the source files are unmodified for each comparison except the documented fix). It covers the incomplete Rikka attack, named and anonymous hit/miss, Russian wording, the existing skill/finishing-blow behavior and the conflicting tool guidance.

The full repository checkout failed TLS validation in the current host. No full build, integration suite, or fresh live-provider result is claimed. Next, run the focused integration files `tests/play-7-quay.test.mjs`, `tests/play-7-return.test.mjs`, `tests/fix-play-1.test.mjs`, `tests/fight-feel-1-loop.test.mjs` and the new regression file in an isolated connected checkout; run the normal typecheck, lint, full suite, build, and solo/company smoke checks before promotion. Then repeat the real-provider mine and combat trials with full tool rejection reasons, committed location/time, quest and combat state; measure actual attack closures and separately report incomplete scenes. A paid trial requires a budget. No migrations.
