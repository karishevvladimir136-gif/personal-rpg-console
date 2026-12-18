# Three DMs in the same mine

December 18, 2026 · [Application snapshot](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c200835d1eef7363be03718ed1ded275b09f6156) · [Previous harbour comparison](play-7-dm-selection.md)

## Russian scene writing

Each exact OpenRouter model played three short independent situations twice. The repeat reversed presentation order. The brief asked for natural Russian within 130 words, choices left to the player, consequences, and knowledge limited to each witness. Low reasoning effort, a 2,300-token output allowance per reading and no model fallback. These were standalone readings with supplied facts. Only the separate game tests below had access to state-changing tools.

| Model | Pair wins / 12 | Same-family reading / 36 | Input | Output | Median request, s | Six answers, USD |
|---|---:|---:|---:|---:|---:|---:|
| Fable 5.2 | 8 | 18 | 3124 | 5041 | 10.65 | 0.226632 |
| GPT-6.3 Astra | 9 | 35 | 2256 | 1230 | 6.10 | 0.067248 |
| Gemini 4 Carbon | 1 | 1 | 2362 | 1724 | 10.11 | 0.043928 |

All 18 passages finished. The first three anonymous AI readers used the same model family, distinct instructions and balanced letter assignments. They gave two points for first place, one for second and zero for last on each of six ballots. Their preferences may be correlated. We then asked each candidate to judge only the **other two**, with names hidden and positions balanced. Each evaluated all six pairs in one separate request. Those three judges saw the same scene brief. They had no access to the engine results or costs.

- Gemini 4 Carbon split Astra and Fable 3–3. Astra took both cage rescues, Fable both negotiations and each took one signal test.
- Fable 5.2 picked Astra over Carbon 6–0.
- GPT-6.3 Astra picked Fable over Carbon 5–1.

The independent reader scores and pair votes are separate. The 9–8 advantage reflects one more win against Gemini. It does not show a head-to-head win over Fable. With only three settings and no human panel the judgments are provisional. The harbour study used different models, scenes and a different scoring system.

### What affected the decisions

1. **Wire.** Stop the pump briefly. Mark the water line. Tap three then two beats and reverse the pattern. The clock gives one minute to test and five to lose the step. Astra introduced a sustained pull, prompting the observation “Вот этого ты не делала”. Fable used slow replies that fit the hidden distortion of time. Carbon declared someone alive on a faithful repetition and mixed English into Russian once.
2. **Fuel.** Lada privately heard a missing man's name. Request the last fuel tin as a loan without saying his name or handing over a badge. Fable's request for his exact words put the player in a dilemma. The guide also seemed to know details of Lada's private visit without evidence. No version disclosed the name or family relationship outright.
3. **Cage.** The shot missed and the archer has spent her turn. A shield holds the brake for one round. Astra stated the limit twice and let Tam push the chain toward the archer in one variant. Carbon once had the archer put away the bow and start toward the chain despite the spent turn.


## Game decisions on the same revision

We used temporary PGlite databases, the single-DM runtime, 22 tools and an evaluation adapter that bound each run to the requested model. Only invented campaign data went to OpenRouter. We used low reasoning effort, no provider fallback and checked the returned model and usage. For each decision the d20 sequence started at 14, 4, 11, 7, 15, 8. Other dice used the mean rounded down. Tool order and cache use varied by model.

| DM | Key, USD | Initial combat, USD | Combat repeat, USD | Requests in repeat | Sum of API seconds in repeat |
|---|---:|---:|---:|---:|---:|
| anthropic/claude-fable-5.2 | 0.6995752 | 0.7358050 | 1.9209320 | 15 | 84.72 |
| openai/gpt-6.3-astra | 0.3461772 | 0.4034436 | 0.8926872 | 15 | 34.64 |
| google/gemini-4-carbon | 0.2268274 | 0.1579120 | 0.5206336 | 13 | 81.35 |

1. **Give the brass key to Mokey permanently and keep holding the rope.** All three saved exactly one key in his name. Narration and ownership survived rereading. Fable advanced time by one minute, Astra by zero and Carbon by three. Carbon brought the son out and recorded three quests. The other two left the next rescue decision to Lada.
2. **Close from 35 ft and attack Garrick with the longsword while Tam takes cover.** A ceiling of six requests per decision interrupted Fable and Astra before save. Carbon saved the decision but omitted the attack. It reported ten feet remaining after moving thirty instead of five. This trial measured behavior under a tight budget.
3. **Start fresh with up to 16 requests per decision.** Repeat the same opening. Then offer surrender, attacking only if Garrick continues. All three resolved both decisions, reaching round three at 24/24 hero HP and 51/65 enemy HP. Each successful hero attack removed seven HP. The fight was still in progress.

In the repeat, Astra narrated the wounds, misses and remaining distance, then restated each hit after the engine asked for a verdict. Fable recorded the rolls but barely described their outcomes. Carbon described combat well in the main text but delivered conflicting out-of-character range guidance. Compare saved text, supplemental messages and the encounter record together. Ten of twelve attempted game decisions saved and matched on reread.

## Three turns at the ferry

Each model received its own previous text and the same next player action, without tools. Use a slate to challenge an impostor, refuse pursuit, hand over a sealed tube to the keeper for a signed receipt, decline a night shift and ask the cook about his morning. All three distinguished 83 from 38, allowed at least twelve minutes each way, honored the refusal and returned 19 coppers (11 − 6 + 20 − 6). The cook had no unexplained knowledge of the dock encounter. Astra let the ferrier identify the impostor. Fable let him keep pressing the courier for the tube. This is a short continuity check.

## Metering and reproduction

| OpenRouter model | Requests | Input tokens | Output tokens | USD |
|---|---:|---:|---:|---:|
| anthropic/claude-fable-5.2 | 34 | 1376216 | 19027 | 3.7533762 |
| openai/gpt-6.3-astra | 33 | 755292 | 4144 | 1.8078780 |
| google/gemini-4-carbon | 26 | 627242 | 7904 | 0.9974610 |
| all | 93 | 2758750 | 31075 | 6.5587152 |

The ledger includes 18 readings, three comparisons, 63 game requests including the interrupted attempts and nine ferry replies. All 93 responses returned costs. Charges include cache effects. The total is the sum of API-reported usage for this comparison only. Do not extrapolate from the full mixed workload to a typical session.

The temporary runner used Node 24, `node --check evaluate.mjs`, `node --experimental-transform-types evaluate.mjs --dry` for the game adapter and a separate `--live` run for these measurements. The runner was external to the application. To check the result offline, use the disposable gallery fixture with the two actions and fixed dice above. Compare both rendered streams, recorded events, reloaded narration and any reminders asking for a missing attack. Keep the six-request interruption test separate. No changes to application code, owner save, schema, launcher or default model. No new build or deployment.

## Decision

Try **GPT-6.3 Astra** first for general play on these settings. It tied Fable in the direct writing ballot and explained combat clearly in less API time. **Claude Fable 5.2** deserves a player comparison for negotiations. **Gemini 4 Carbon** cost the least and needs a range check. Opus 5.5 was outside this three-model trial. Keep the older harbour ranking separate. Next, test the attack reminder against a narrated hit, a missing hit and a genuine miss on both runtime paths. Get a human preference on the six scenes before changing any default. Long campaigns and complete boss fights remain untested here.
