# One turn, two ways to tell it

Architecture follow-up to [Astra review 1](../astra-review-1.md). Paths refer to [c7e7dbff](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c7e7dbff8b91e8f9e78f607058802efa15b3c04b). Below, `loop/` means `src/lib/gameplay/dm-loop/`.

## Three observations worth turning into tests

**1. A discovery went missing between the writer and the bookkeeper.** `loop/loop.ts:691–694,770–774`, `loop/two-pass/runtime.ts:323–340,851–873`, `src/lib/loot/tool.ts:165–166`.

I ran both paths on separate disposable PGlite campaigns. Use the Bone Flute seed and save hook in `tests/loot-1.test.mjs:434–443` and the scripted split setup in `tests/dm-arch-two-pass.test.mjs:16–34`. Say “I wade into the reeds.” Script one successful loot search, then “You pause.” Offer a further line naming the flute if asked. In split, the writer hands over a search ledger and the bookkeeper finishes.

| Saved outcome | Single | Split |
|---|---|---|
| First finish | Refused, asked to name the flute | Accepted |
| Last public sentence | Describes the Bone Flute | “You pause.” |
| Loot record | found, told = 1 | found, told = 1 |

Both turns committed. The tool advances the lore counter when the model receives the fragment. That proves delivery to the model alone. Run a shared check on accepted results versus the final public text. Let the writer repair the omission within budget. Otherwise show a small server-rendered discovery line with exactly the revealed details. Advance the counter only for delivered fragments. Test the live view, stored view and reload. Never show a hidden slot or a later fragment.

**2. Marta remembers the promise in the wrong scene.** `loop/tools.ts:285–286`, `loop/execute.ts:3084,3105–3132`. With `tests/dm-loop-fixture.mjs`, create Marta with one episode, a promise to return her bell. Next turn shut the gate and send both episodes to `note_character` as instructed. Both now cite the gate scene. I saved, played on, loaded and checked again. Both still cited the gate. Sending only a new episode without a fold replaced the earlier list.

Give episodes stable IDs and make appending the default. Keep original sources through compression, revise one belief or relationship at a time, and distinguish seeing, hearing and inferring. Read historical records as they stand. Never fabricate missing origins. A bystander can hear the gate without knowing the promise. This is a useful social encounter to test after 50 turns.

**3. A session boundary advances a flood.** `loop/fronts.ts:54–81`. I called `advanceFronts` on a fresh six-segment threat, no intervention, same next turn (8). Session IDs A, A/A/A and A/B/C yielded 1, 1 and 3 filled segments respectively. This is the rule in isolation. It makes sense for dramatic escalation. Use elapsed world minutes and actions for physical deadlines. Let a session break choose when to reveal the flood.

## Where the code joins unrelated work

- **Reading can close a session.** `src/app/api/campaigns/[campaignId]/play/route.ts:11–13` suppresses prep for Settings. `src/lib/server/gameplay-service.ts:283–297` still permits the entry check. With a configured DM, no pending work and the throttle open, an open session with two narrations and over six hours idle can end. A successful non-pure digest can move threats. In `src/lib/server/session-digest.ts:83–104,117–121` the recap and private changes are separate writes. The latter can fail while status reaches done. Move entry work to an explicit resume command. Commit related changes once per timeline and session.
- **A late world build can write old content against a newer revision.** `src/lib/world/server/job.ts:98–105,127–133,146–167` reads a fresh timeline and document revision after generation. Publish canon, private pages and atlas together against the original timeline, document revision, pack versions and build ID. A conflicting edit or load leaves a draft. Keep approved sources in the Library, campaign consequences in the save and Lab experiments on an explicit snapshot.
- **A button impersonates typing.** `src/components/play-surface/surface-box.tsx:19–23,49–60` saves a sentence, then looks for a matching textarea for up to 40 frames. Send a check ID and operation ID through one campaign controller. Keep the server roll, free text and old input decoder. Switch layouts mid-check and double-click. Expect one roll and an intact draft.

These three paths were inspected statically. I did not induce a live Settings closure, generation race or browser failure.

## What I would change in order

Keep one Next.js application, TypeScript rules, Postgres, the renderer and both DM strategies. In 1,030 TS/TSX files under `src`, the two turn runners share 43 direct local dependencies out of 46 and 47. This counts static imports and re-exports excluding explicit type-only edges. These counts describe shared dependencies. I checked the two finish paths separately.

| Stage | First cut and acceptance test | Rough effort |
|---|---|---|
| Restore | Start with the [checkpoint example](verification.md). Interrupt after XP and a clock change. Resume under changed settings. Match the uninterrupted state and dice. | 1–2 days |
| Commit | One short database transaction for the accepted turn, private changes, dungeon, loot, receipts and rewind basis. Keep model calls outside it. Force a stale loot revision and verify no half-turn survives. | 3–6 days |
| Share | Pull a common finish path from `loop/loop.ts:1127–1154` and `loop/two-pass/runtime.ts:848–873`. Add the flute test. Compare committed facts and public disclosures, allowing different prose. | 2–4 days |
| Separate reads | Extract owner-scoped queries. Break the import cycle from `gameplay-service.ts:45` through `session-digest.ts:21` and `media/pictures-service.ts:3`. Repeated reads must cause zero writes and zero model calls. | 1–3 days |
| Make memory playable | Add the episode adapter and the witness test. Validate what reaches each final prompt after trimming (`loop/context.ts:982–986,1049–1053`). | 3–5 days |

Estimates are for separate slices and overlap the original review. They exclude a full UI conversion and world migration.

Keep a small event record beside the existing snapshot for each consequential change, with cause, actor, audience and source. Rules decide outcomes. The writer describes what the player can perceive. The bookkeeper proposes additional facts. Media consumes committed events, with retryable work keyed by timeline, operation and effect. A loaded save invalidates obsolete jobs.

When touching `loop/execute.ts` (3,369 lines), extract one rule at a time, starting with recovery and defeat around lines 2203 and 2804. Preserve the existing tool contract. For new SQL changes prefer complete RPC definitions in forward migrations. Of 122 migrations, 52 mention `pg_get_functiondef`. Text replacements such as `202612120104_merge_round_3_loot_saves.sql:113–119` depend on the prior function's exact wording. Test fresh installation and upgrade from an earlier save.

These are recommendations. No application changes, paid calls, owner data, full suite or release build in this follow-up.
