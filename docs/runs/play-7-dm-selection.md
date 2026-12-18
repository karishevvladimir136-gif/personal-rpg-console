# Play 7 · Russian game master selection

## Recommendation for the tested harbour replay

Use Claude Opus 5.5 for a single DM. The two single-model variants differ by just one point in the reading exercise. The deciding factors are latency, cost and the incomplete passages on the Fable route. For a split trial, put Opus 5.5 on narration and Sonnet 5.5 on records. This remains an experiment. The split missed nine of 56 facts. Re-check offers, debts and possession changes before switching campaigns.

[Original measurements](dmarch-REPORT.md) · [Public samples](../samples/dm-arch/) · [App snapshot](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/b43a6901732aba9b63e3cc36c4aec9084141b492)

The December 18 exercise grades the **October 17** eight-scene matched replay. Each scene starts from the same state for all four variants. The independent variable is the whole variant. Changing a record keeper cannot retroactively improve prose. There is one sample of each variant per scene. This design cannot identify a causal effect of the split, prove a long campaign will work or rank models outside the test.

| ID | Writer | Record keeper | Points / 72 | Firsts / 24 | Lasts / 24 | Median first word | Median records ready | Historical mean USD per decision | Missed / narrated | Wrong |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| D | Opus 5.5 | Sonnet 5.5 | 50 | 9 | 0 | 15.7 s | 50.6 s | 0.275 | 9 / 56 | 0 |
| A | Opus 5.5 | Same model | 37 | 7 | 6 | 24.7 s | 46.4 s | 0.296 | 8 / 42 | 2 |
| B | Fable 5.1 | Same model | 36 | 5 | 5 | 33.4 s | 113.3 s | 0.764 | 1 / 39 | 1 |
| C | Fable 5.1 | Opus 5.5 | 21 | 3 | 13 | 26.7 s | 84.0 s | 0.668 | 4 / 58 | 0 |

## Blind assessment

Three separate AI readers of the same model family ranked the four anonymous Russian alternatives within each scene. They saw just player input and public narration. The first two readers used the same order from randomized filenames. The third used a second permutation. Readers considered player choice, concrete consequences, dialogue, fair risk, momentum and the desire to continue. They had different emphases and shared training. This is a qualitative editorial comparison. It cannot stand in for independent human votes or for a check of the private game state.

Each reader awarded 3, 2, 1 and 0 points in descending order. Prices, speed and the prior audit are outside the score. Seven of eight scenes had unanimous first choices. Three scenes went unanimously to D. Ranks below have been decoded using the original sample metadata.

| Harbour | Reader 1 | Reader 2 | Reader 3 | A | B | C | D |
|---|---|---|---|---:|---:|---:|---:|
| s01 | B > D > C > A | B > C > D > A | B > D > A > C | 1 | 9 | 3 | 5 |
| s05 | C > B > D > A | C > B > D > A | C > B > D > A | 0 | 6 | 9 | 3 |
| s08 | A > D > C > B | A > D > B > C | A > D > B > C | 9 | 2 | 1 | 6 |
| s11 | D > B > A > C | D > B > A > C | D > B > C > A | 2 | 6 | 1 | 9 |
| s13 | D > C > A > B | D > C > A > B | D > C > A > B | 3 | 0 | 6 | 9 |
| s16 | A > B > D > C | B > A > D > C | B > A > D > C | 7 | 8 | 0 | 3 |
| s18 | D > A > B > C | D > A > C > B | D > A > B > C | 6 | 2 | 1 | 9 |
| s28 | A > D > B > C | A > D > B > C | A > D > B > C | 9 | 3 | 0 | 6 |

### What the player can do

- **s05, bargaining.** C wins. The clerk cannot raise the rate, yet the argument draws out a sailor with information about the current. D invents a detailed claim on the player's behalf.
- **s08, the dive.** A makes the missing helmet matter and lets the player read the current from the deck. C sends the player into an unassisted dive without first settling the risk, with a shoulder injury and a report to the authorities.
- **s11, evening.** D stops at the decision that protects another diver. C treats a request to advance time as a deliberate decision to say nothing about a hazard.
- **s18, pursuit.** D respects the condition in “Если догоняют — отбиваюсь”. The open palm in “Мокей за спиной сплёвывает в воду и протягивает руку ладонью вверх, но ничего не говорит” lets the player decide whether to give up the weapon. A new attack would have foreclosed that choice.
- **s28, repayment.** A ties Marta's deduction to a specific entry she could read in her own ledger.

## Reproduction

Use `docs/samples/dm-arch/*.json` at the linked app snapshot. Read each sample's `scene`, `turns[0].input` and `turns[0].narration` only. Hide filenames, provider, duration, token counts, state records, diagnostics and model identity. Give each reader all four alternatives per scene, then join the rankings to `variant.id`. Keep clinical checks of inventory, funds, rolls and witness knowledge separate. The anonymous reader was tested in Chromium at widths 390 and 1280, including all 32 passages, vote, reveal, reset and the score table.

## December 18 live controls

OpenRouter requests used exact free routes, zero prompt, completion and per-request ceilings, and no paid fallback. These were new synthetic mine scenes on the pinned snapshot. The model IDs in the actual responses were checked separately from the app's tool-schema setting. No paid model was run for this assessment.

| Control | What could be verified |
|---|---|
| GLM 5.3 free | Three complete short readings. The signal response differentiated the prior pattern from a simple echo. The negotiation kept the secret name private. In the cage rescue the prose became unclear about who could still act. |
| Nemotron 3.5 Super VL free | Two short readings and one length cutoff with no visible prose. The first passage extinguished a lamp before any rescue, despite an explicit rule. |
| Gemma 4 31B IT free | Three rate-limit responses. No quality result. |
| Nemotron 3 Ultra 550B A55B free | Three responses lacked sufficient usage evidence. Excluded. |

For an independent check, the single-runtime test used `gateCampaign` and `fightParty` on separate disposable PGlite tables. The mine starts with the hero on a rope, a single brass key and a frightened miner. Give him the key permanently and ask him to open the gate. In the gallery the fighter is first, Garrick is 35 ft away and Tam is behind the hero. Approach and strike with the longsword. Use the same d20 sequence beginning 14, 4, 11 and midpoint damage rolls. Both offline rehearsals committed. GLM's free route hit HTTP 429 in both scenes and on a later repeat, including a 55-second backoff. An approach and attack reached a checkpoint on the repeat. Neither scene produced a committed live turn. A successful transport job is not a successful turn.

The free controls and game trials made 23 requests in all. Ten provided verified usage totaling 156,932 input tokens, 5,312 output tokens and USD 0. Ten returned HTTP 429 and three lacked usable metering. The short readings and engine trials are excluded from the historical rankings.

### Next comparison

Compare Opus 5.5, Fable 5.2, GPT-6.3 Astra and Gemini 4 Carbon in Russian with the same fixture, a fixed dice sequence and a pre-agreed spending limit. Separate writer quality from legal state changes, persistence, distance and initiative. Include a declined handoff and a hidden name. Preserve real owner choices and require a complete fight. The older Fable 5.1 result cannot be carried over to Fable 5.2.

No application code, installation, default model, data or migrations changed. The previous browser, disposable Supabase and failed gallery commit checks remain open. No scheduled run.
