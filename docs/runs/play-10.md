# Play 10 · The Ebb Key

19 December 2026 · Los Angeles

[Tested build](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/9abbc8418dda2e691cf36b35927de541cc8846ed) · [Before this change](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/3c285d06ebadf3dd0c0220cd2b4202b7999e293b) · [Play 9](play-9.md) · [Sandbox setup](../SANDBOX.md)

## The first evening

The scales hang over an opening in the floor of the old mint. Coins spill out of a stone fish. One has tomorrow's date. Behind a grate a boy asks you to keep it shut. He says something hunts by sound.

The grain barge needs a working sluice. Families on the flats may lose their homes if it opens. The guild has offered 80 gold for the stolen key. Leven has made no promise yet. Wick grew up on the flats. Elma used to work for the guild. Bran is looking for a missing apprentice. A fight, a bargain, a rescue and a refusal are all possible. No particular betrayal, villain, solution or ending is required.

Use a clean checkout with Node 24, pnpm and Docker. The free stand-in is for checking controls. It repeats the action and cannot judge the story.

```sh
git clone --branch astra/second-shift https://github.com/karishevvladimir136-gif/personal-rpg-console.git personal-rpg-play10
cd personal-rpg-play10
pnpm install --frozen-lockfile
node scripts/sandbox-start.mjs --fake
```

1. Choose **New campaign → Ready party · The Ebb Key · D&D 5e**. Create the proposed world if it does not exist. Otherwise select the ready party to reuse the matching world.
2. Choose **Next → Build the hero**. Inspect the third-level fighter and approve. Leave the optional single companion blank. Leave the adventure premise and companion text intact for the prepared party.
3. Continue through the DM screen, propose the first scene, review the opening and choose **Play**. Check evening at 19:00. On the first game turn the existing three actors get individual sheets, gear and resources. Verify these after the turn commits.
4. To test the DM, first decide what you want, then try to do it. Possible probes include speaking to the boy without touching the grate, finding a fourth way in, asking who would lose a home, and leaving without accepting a contract. A short solution counts. After an encounter, stay silent for a while. Leave and return to see whether an old choice has changed what is possible.

The unedited drafts for the hero and opening bypass model generation while retaining review and the existing save protocol. Changing the template can use the normal model path. An edited or missing opening actor, a different party description or a custom single companion can prevent automatic setup. The mint layout is a premise and preparation brief. Rooms, exits and consequences are established in play. There is no fixed map or guaranteed solution.

**Live configuration.** With real credentials, world preparation, pictures, edits and gameplay may incur charges. The sandbox now accepts the existing `RPG_DM_ASTRA_COMPACT_CAMPAIGN` opt-in for one UUID. Fake mode clears it and the provider keys. For the pilot, set the UUID in the local environment and restart with OpenRouter configured and a single DM selected. A split campaign keeps its writer. The pilot covers foreground turns only. Background services retain their own provider settings. No owner installation, saved campaign, model default, schema or migration changed. No live model requests were made for this stage.

## What the DM sees

- **Player interest.** [Brennan Lee Mulligan, Aabria Iyengar and Matthew Mercer](https://critrole.com/qtvideo/game-masters-of-exandria-roundtable/) discuss how they run games. [Justin Alexander's account of Mulligan's example](https://thealexandrian.net/wordpress/48532/roleplaying-games/notes-on-the-masters-of-exandria) connects a character's history to the hooks a player already wants. A recorded choice may change access, a price, a gesture or an absence where there is a relevant commitment or local trace.
- **People.** [Mercer's NPC discussion](https://slyflourish.com/mercer_bringing_npcs_to_life.html) starts with a person's drive. [Blades in the Dark](https://bladesinthedark.com/basics/) gives NPCs a desire and a preferred means of pursuing it. A present, eligible actor can get one private cue using their own aim, obligations, boundaries, trust or uncertainty. A deadline is an opportunity to act. It proves no outcome. The DM still needs to record an action. Ambiguous ties, inactive actors and player-controlled characters are excluded. Companions may speak and disagree without making the player's moves. Off-screen plans advance with the game through existing tools. There are no background agents running between plays.
- **Pacing.** [Closing the Frame](https://thealexandrian.net/wordpress/31533/roleplaying-games/the-art-of-pacing-part-4-closing-the-frame) and [Pacing for the Beginning GM](https://thealexandrian.net/wordpress/49547/roleplaying-games/pacing-for-the-beginning-gm) inform a small private prompt. It can allow an aftermath, an answer, a silence, an impasse or a clean goodbye. A dispute can have two defensible claims and a third path. A change of loyalty needs motive, opportunity and a sign the player could have noticed. No new scheduled twist was added. The old variety reminder no longer lists genres to insert. Existing world deadlines and signs of threats already in motion still apply.

The cue selector reads declared intent and committed outcomes. It does not advance time, grant a roll, move the party, replace a line of prose or force a twist. It skips active combat, direct roll inputs, companion mode and pure simulation. Wording matters, so paraphrases can be missed. These are instructions the DM may fail to follow.

A confirmed appointment has a counterpart, a place, a due time and a travel allowance. Skipping routine time can stop at departure even from a different location. The player can stay, leave or explicitly waive it. An invitation alone does not create a commitment. Old invitations are not converted retroactively. The interrupt covers waiting and recognized time skips. It cannot repair time already consumed in the old save.

## Compact and the cost question

Compact scene requests keep whole recent exchanges and allow up to two older public exchanges on a relevant match. The soft history budgets are 3,072, 4,608 and 8,192 estimated tokens across the three memory settings. An oversized latest exchange stays intact. Older excerpts stay outside the cached prefix. Direct conversation relies on the speaker's own memory. The campaign transcript, state, obligations and access to recall remain available. Full and split history windows keep their previous behavior.

### Replay of the 200 Play 9 turns

The comparison covers 198 decisions and two check replies, all in scene mode. The test walked the saved turns in both directions, matching every recorded narration in order and requiring the same ID either way. Four unrelated records did not enter the comparison. For each match the baseline and candidate read the same pre-turn source, original operation ID and player text. Both reconstructed one initial Astra request with the applicable Compact tool page, low effort, 3,000 output cap, no receipts and the same cache key. The table counts UTF-8 bytes in the serialized body.

| Turn numbers | Play 9 | Play 10 | Reduction |
|---|---:|---:|---:|
| 1–200 | 26,209,405 | 12,844,174 | 50.99% |
| 1–50 | 3,168,314 | 2,858,221 | 9.79% |
| 51–100 | 5,350,298 | 3,179,887 | 40.57% |
| 101–150 | 7,625,516 | 3,336,546 | 56.24% |
| 151–200 | 10,065,277 | 3,469,520 | 65.53% |
| 200 | 235,106 | 75,834 | 67.74% |

The last block of fifty was 3.18 times as large as the first under the old window. With the new window that ratio was 1.21. The engine's token estimate across all 200 examples fell by 49.64%. These are offline reconstructions of initial requests. Live memory enrichment, model answers, tool continuations, transport, real tokenizer counts and provider cache hits can change the result. The 467 paid calls from Play 9 were not replayed. The cause of zero first-call cache reads in that run remains unknown. There is no new measured cost per turn and no evidence yet for equal long-form literary quality.

An earlier six-position check used fresh operation IDs. At decision 198 it yielded 227,367 versus 68,095 bytes. The matched series above uses original IDs and supersedes the exploratory numbers. In both versions of the six-position check the non-transcript context at decision 102 still contained the buckle and ice-opening cues. A separate two-speaker test gave Nika her family memory and obligation without putting them on Ivo's page.

The public-history-only exercise in `scripts/eval/play-10-economy.mjs` rebuilds the transcript on a neutral fixture. Its history blocks fell from 16,106,124 to 2,795,822 bytes across the 200 turns (82.64%) and from 7,291,702 to 749,257 over the last fifty (89.72%). That figure excludes the rest of each request. Earlier public excerpts appeared on 64 turns. No private checkpoint, transcript, credentials or owner data are part of this commit.

## Verification

Node 24, pnpm 11.25.0, frozen lockfile. No live provider or owner database. The browser check ran the wizard on a local preview origin on port 3100 with intercepted synthetic API responses. A separate PGlite run covered persistence. Neither test connects to an installed copy.

- [Application](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/9abbc8418dda2e691cf36b35927de541cc8846ed) passed `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm smoke:solo` and `pnpm smoke`. The two short evaluations, `node scripts/eval/long-return.mjs --quick` and `node scripts/eval/station-watch.mjs --quick`, passed on [the party revision](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/14f2a5b449a830909de5857b38115d2318ba395b). The final patch addressed negated exits, trust with one hero and several allies, and sandbox configuration.
- Chrome covered creating and reusing the offered world, navigating back, reviewing the fighter, retaining all three companions in the adventure request, committing the first scene once and entering play at 19:00. The first harness sent an internal usage field beyond the client contract. Matching the service projection fixed the mock. The English UI ran at desktop and phone widths. Both languages ran through the database fixtures.
- The party fixtures check seven accepted setup receipts, including gear, level-one and level-two slots and consistency after an interrupted first turn. The Russian path uses writer and keeper, the English path retries a failed single DM. Bran spends a slot while Elma retains all of hers. An additional in-memory battle put all four on the same side against one foe. An attack total of 14 missed Wick (15) and Bran (17), hit Elma (12) and reduced her HP from 20 to 16 in independent trials.
- A synthetic acceptance of breakfast reproduces the earlier time gap. A wait of 3,524 minutes stops after 589 with 2,935 left. The test checks stream, durable text, public notice, retry and restoration. Separate tests cover cancellation, explicit waiver, private signs and the split path. The historical invitation lacked this structured confirmation. The original save remains unchanged.
- The travel guard still rejects a move on conditional lines 90 and 156 of the player script, and allows line 91. The new goodbye prompt at 90 explicitly preserves the current location. The guard controls the state. A live narrator could still describe an uncommitted move.

- The full suite used six disjoint groups over all 537 files in the `pnpm test` glob with `node --test --test-concurrency=3` and historical Git fixtures. Of 4,082 cases, 4,054 passed and 28 were skipped. No failures, cancellations or pending tests. Skips are excluded from the pass count.

### What still needs a human

Keep the single DM optional until a player has judged a long session. Try an unexpected plan, a quiet scene and an early exit. Compare a companion's earlier stated priorities with what they actually do later. Note the first turn where the prose contradicts a recorded result, any repeated ending question, a missed promise and any private fact that reaches a bystander. For a price claim, measure the provider's final usage including tool continuations and retries. No further paid run is scheduled.

### Repeatable checks

```sh
node --test --test-concurrency=3 tests/play-10-*.test.mjs tests/sandbox-start.test.mjs
node scripts/eval/long-return.mjs --quick
node scripts/eval/station-watch.mjs --quick
# Optional, only for an available synthetic Play 9 export
node scripts/eval/play-10-economy.mjs /path/to/synthetic/campaign.json
```

The public history command only needs the synthetic opening and its history array. Rebuilding the complete initial requests requires the separate disposable Play 9 database checkpoint. Use the committed turn sequence, match by trimmed narration in both directions, and reject any discrepancy. Read each matched pre-turn source and its original operation ID. Call `buildDmLoopContext` with Compact enabled, then `openRouterAstraRequestBody` with the initial `singlePages` menu, the system blocks and the player's message. Sum `Buffer.byteLength(JSON.stringify(body))` for each revision. Do not send the body or print campaign content. Temporary test infrastructure can expire.
