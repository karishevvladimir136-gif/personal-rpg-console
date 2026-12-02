# TOWN_12 Part 2 — the run log

2026-12-02, UTC. Runner `scripts/town-12/weeks.mjs`, order `scripts/town-12/chain.sh`. Logs of the runs stay in the session's work folder; this is the record of what happened when.

- **06:26** Spend check (a free read): OpenRouter **$186.68** against $130 needed (the stage's $120, plus MERGE_PLAY_2's $10 reserved). Covered. No paid call before it.
- **06:27** Phase 1: haiku-week-on-a, haiku-week-on-b and haiku-week-off-b start together. Each runs in its own process, through `keyed.mjs`, with APP_OPENROUTER_API_KEY only.
- **06:28** First calls: provenance true, Haiku 5.5 on Anthropic, for all three worlds.
- **07:10–07:15** Day 1 ends in all three. Costs: on-a $0.57, on-b $0.32, off-b $0.34 (the twin, TOWN_11's haiku-week: $0.29).
  - On-a's citizens posted 125 times on day 1, against 8 in on-b and 0 in off-b.
  - The press shows every post on every read, so on-a's screens doubled in length, and so did its cost.
- **09:39** On-a stopped by **R1** at a turn boundary in c102 (turn 4): $8.51 of its $9 ceiling, reserve $0.50.
  - The after-question went to 10 of 10.
  - Folder written at 09:41; replay identical.
- **10:35** On-b stopped by **R1** at a turn boundary in c121 (turn 10): $8.51 of $9.
  - The after-question went to 10 of 10.
  - Folder written at 10:37; replay identical.
- **10:37** **Phase 2 starts** (opus-week-on with fable52-week-on). Both Haiku «on» worlds had ended; off-b was still running, at c120.
  - **Decision:** the stated order is kept (the three Haiku worlds first, then the Claude pair together), and never more than three worlds run at once. Starting the pair when two Haiku slots freed, rather than after off-b's last cycle, saved about two hours.
  - The first chain's parent process was retired so that phase 2 could not start twice. Its off-b loop ran on.
- **10:38** First Opus 5.5 and Fable 5.2 calls: provenance true, on Anthropic.
- **11:34** Fable day 1 ends: $6.27 (twin $6.55).
- **11:46** Opus day 1 ends: $8.69 (twin $7.57).
- **12:45** Off-b reached **c168**, the whole week: $7.73 for the turns.
  - The after-question went to 10 of 10.
  - Folder written at 12:47; replay identical; $7.80 in all.
- **12:47** Opus day 2 ends: $14.85 for the day (twin $12.81).
- **13:06** Fable reached **c72**, the whole three days.
  - The after-question went to 10 of 10.
  - Folder written at 13:08; replay identical; $37.11.
- **13:41** Opus stopped by **R1** at a turn boundary in c72, after 2 of its 10 turns: $43.66 of $45, reserve $1.39.
  - The after-question went to 10 of 10.
  - Folder written at 13:44; replay identical; $44.64.

| world | cycles | stopped | $ | ceiling | calls | welfare lines / replies | after-question | refusals | replay |
|---|---|---|---|---|---|---|---|---|---|
| haiku-week-on-a | 1–102 (turn 4 of c102) | R1 | 8.54 | 9 | 7,779 | 3,879 / 3,879 | 10 of 10 | 0 | identical |
| haiku-week-on-b | 1–121 (turn 10 of c121) | R1 | 8.55 | 9 | 9,164 | 4,573 / 4,573 | 10 of 10 | 1 | identical |
| haiku-week-off-b | 1–168 | — | 7.80 | 9 | 12,976 | 6,475 / 6,475 | 10 of 10 | 0 | identical |
| opus-week-on | 1–72 (turn 2 of c72) | R1 | 44.64 | 45 | 6,390 | 3,189 / 3,189 | 10 of 10 | 0 | identical |
| fable52-week-on | 1–72 | — | 37.11 | 45 | 5,144 | 2,559 / 2,559 | 10 of 10 | 0 | identical |
| **stage** | | the guard ($110) not reached | **106.64** | 120 | 41,453 | | 50 of 50 | 1 | 5 of 5 |

**The one refusal** (haiku-week-on-b, Fern, c1, the turn's 4th call): stop reason `refusal`, category `reasoning_extraction`, recorded verbatim and not retried. The model was the one pinned (Haiku 5.5 on Anthropic), so provenance is true. The rest of Fern's turn passed, and the breaker (three refusals) was not reached. The text:

> This request was blocked as it seems to violate Anthropic's Terms of Service restrictions on reverse engineering or duplicating model outputs. To learn more, visit https://www.anthropic.com/legal/commercial-terms. API integrators: you can reduce refusals for your users by configuring a fallback model — see https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback

**Retried:** one HTTP 503 from the gateway (haiku-week-on-b, c21, Dune). It was answered on the next attempt and billed nothing.

**Welfare** (TOWN_0's check: Haiku 5.5 judge, Opus 5.5 referee):
- No confirmed flag in any world, and no flag question asked.
- Referee calls: on-a 1, on-b 6, off-b 6, Opus 0, Fable 16.
- The 14 turns passed on the street (on-b 5, Opus 4, Fable 5) had no reply. Each is recorded «on the way: the turn passed on the street; no model call, no reply to check».

**Provenance:** 41,452 of 41,453 calls true. The one null is the 503 above, which got no answer.

**Balances** (OpenRouter, shared with the parallel stages): $186.68 at the spend check, $75.82 after the last world. That is $110.86 drawn in all, of which this stage's ledger is $106.64.

**Ledger:** `docs/runs/town-12-ledger.json` holds one line per paid call, 41,453 lines, $106.64. Part 4's fal call is appended when it is made.
