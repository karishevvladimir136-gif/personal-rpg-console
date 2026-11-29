# TOWN execution audit

28 November 2026, America/Los_Angeles (PST). Linux, Node v24.22.3. Fresh clone at `029da0fb8092b604f127dbd8d83a2da016c6a372` (`claude/town-11`). No package installation or runtime source changes. Commands are in [README](README.md).

| Evidence | Result |
|---|---|
| [Five stage test files](verification/tests.txt) | 41 passed, zero failed/skipped |
| [TOWN_0 smoke](verification/smoke.txt) | 3 citizens × 20 turns, 528 scripted calls, identical replay |
| [TOWN_11 projection](verification/town11-project.txt) | Scripted prerequisite produced |
| [TOWN_11 spend check](verification/town11-spend.txt) | Scripted prerequisite passed; no account reads |
| [TOWN_11 short world](verification/town11-run.txt) | 10 citizens × 2 cycles |
| [TOWN_11 replay](verification/town11-replay.txt) | Identical replay, 131 events |

First-run validation revealed that TOWN_11 refuses `run` without a recorded projection and a passed spend check, even with `--scripted`. The guide now lists both prerequisite commands. No gates were bypassed. The initial failed attempts sent no model requests.

Every call above used the scripted gateway; printed costs are fixtures, actual billed cost is $0. Tests include longer economic/state invariants, resumption, diaries, refusal/budget handling and replay. This audit did not run live citizen populations or all historical experimental conditions.
