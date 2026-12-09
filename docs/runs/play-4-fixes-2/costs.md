# PLAY_4_FIXES_2 — every paid call

OpenRouter pinned to Anthropic (`allow_fallbacks: false`), 5-minute cache. From the payment door's ledger; the provider's
own usage moved by the same amount over the live run ($0.978801 against $0.978800 here).

| # | when (UTC, 12-09) | call | model | input | cache write | cache read | output (of it thinking) | USD |
|---|---|---|---|---:|---:|---:|---:|---:|
| 1 | 09:00:43 | item 9, language turn t1, request 1 of 3 | opus-5.5 | 4 | 43,845 | 0 | 5,796 (1,968) | 0.335161 |
| 2 | 09:01:01 | item 9, language turn t1, request 2 of 3 | opus-5.5 | 4 | 6,953 | 43,845 | 1,369 (132) | 0.070930 |
| 3 | 09:01:04 | item 9, language turn t1, request 3 of 3 | opus-5.5 | 2 | 1,761 | 50,798 | 169 (0) | 0.022353 |
| 4 | 09:02:28 | item 9, language turn t2, request 1 of 3 | opus-5.5 | 4 | 3,951 | 39,533 | 5,834 (2,788) | 0.144358 |
| 5 | 09:02:37 | item 9, language turn t2, request 2 of 3 | opus-5.5 | 4 | 7,039 | 43,484 | 723 (97) | 0.058368 |
| 6 | 09:02:41 | item 9, language turn t2, request 3 of 3 | opus-5.5 | 2 | 844 | 50,523 | 148 (0) | 0.017293 |
| 7 | 09:03:29 | item 9, Haiku scores t1 | haiku-5.5 | 2,135 | 0 | 0 | 2,737 (2,139) | 0.001582 |
| 8 | 09:03:38 | item 9, Haiku scores t2 | haiku-5.5 | 2,056 | 0 | 0 | 2,264 (1,771) | 0.001338 |
| 9 | 09:20:49 | Part 3, T2 (the check), request 1 of 2 | opus-5.5 | 4 | 26,423 | 0 | 1,197 (413) | 0.156071 |
| 10 | 09:21:15 | Part 3, T2 (the check), request 2 of 2 | opus-5.5 | 4 | 36,999 | 0 | 1,942 (425) | 0.223851 |
| 11 | 09:21:50 | Part 3, T3 (the big move), request 1 of 2 | opus-5.5 | 4 | 11,769 | 18,231 | 3,202 (2,361) | 0.126547 |
| 12 | 09:22:28 | Part 3, T3 (the big move), request 2 of 2 | opus-5.5 | 4 | 12,715 | 27,656 | 2,987 (938) | 0.128862 |
| 13 | 09:22:43 | Part 3, T4 (the take-back, out of game) | opus-5.5 | 7,937 | 14,927 | 0 | 1,043 (606) | 0.127243 |
| 14 | 09:22:58 | Part 3, T1 (the spend), request 1 of 2 | opus-5.5 | 4 | 12,653 | 18,735 | 1,059 (424) | 0.088208 |
| 15 | 09:23:39 | Part 3, T1 (the spend), request 2 of 2 | opus-5.5 | 4 | 11,071 | 29,637 | 3,336 (753) | 0.128018 |
| | | **total, 15 calls** | | | | | | **1.630183** |

Item 9 (language): $0.651383 (Opus $0.648463, Haiku $0.002920). Part 3 (live): $0.978800. Stage: $1.630183 of the $2 ceiling.
