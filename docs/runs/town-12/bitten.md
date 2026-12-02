# ENGINE_TOWN_0's embodied day through TOWN_12's two rules — where they would have bitten (recorded, no re-run)

Source: `docs/runs/engine-town-0/opus-day-embodied` (24 cycles, Claude Opus 5.5, rules 1). Each row is one event of the record priced by rules 2 at that point (`scripts/engine-town/embodied.mjs` `walkOf`, the log before the event). What would have followed differs from the record after the first row and is not imagined here.

## Rule 2 — a crossing cannot be split

| who | cycle | leg 2 | its blocks | the journey (leg 1 from, total blocks) | rules 1 | rules 2 |
|---|---|---|---|---|---|---|
| Alder | c8 | square → press | 2 | from workshop (c7), 4 | arrived at once | on the street for its next turn |

Splits found: **1**.

## Rule 1 — the arrival notice waits for the walker

Every walk across the town (rules 2 pricing), the citizens the town told «… came to …» when the move was made, and when the walker arrived in the record (where rules 2 sends the notice, to those at the place then).

| who | cycle | walk | blocks | told at the move (rules 1) | arrived (rules 2 tells then) |
|---|---|---|---|---|---|
| Juniper | c6 | workshop → south_house | 5 | Fern | c7 |
| Cedar | c6 | bank → north_house | 4 | Gale, Iris | c7 |
| Elm | c6 | press → north_house | 5 | Gale, Iris | c7 |
| Alder | c8 | square → press (split) | 4 | nobody there | — (the record has it arrive at once; rules 2: a turn later) |
| Alder | c9 | press → north_house | 5 | Cedar, Elm, Gale, Iris | c10 |
| Birch | c9 | south_house → north_house | 6 | Cedar, Elm, Gale, Iris | c10 |
| Heath | c12 | south_house → north_house | 6 | Alder, Birch, Cedar, Elm, Gale, Iris | c13 |
| Dune | c13 | south_house → north_house | 6 | Alder, Birch, Cedar, Elm, Gale, Iris | c14 |
| Heath | c15 | north_house → south_house | 6 | Fern, Juniper | c16 |
| Dune | c15 | north_house → south_house | 6 | Fern, Juniper | c16 |
| Birch | c21 | north_house → south_house | 6 | Dune, Fern, Heath, Juniper | c22 |

Walks across the town: **11**; of them with a notice sent a turn early: **10**, to 33 citizen-notices.

## `say … to X` refused «X is not here» while X was on the street

| who | to | cycle | X on the street (walk) | X's arrival announced to the speaker early |
|---|---|---|---|---|
| Fern | Birch | c21 | north_house → south_house | yes (c21) |
| Heath | Birch | c21 | north_house → south_house | yes (c21) |

