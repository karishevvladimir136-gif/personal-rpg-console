# WORLD_1 — progress

Branch `claude/world-1` from `origin/claude/play-3` 20230632. Cloud session; `.env.local` never written; every process
but the one that calls runs with `APP_*` and `*_KEY` removed (a wrapper in the session's scratchpad).

- 12-08 Part 1 done: fifteen published maps looked at (listed in `docs/runs/world-1/conventions.md`), none kept; the
  `usaciv` page read for its structure only. $0.
- 12-08 Part 2 started: the five-file invented world «Orrowen» (`tests/fixtures/world-1/`) runs through the existing
  World Library end to end at the library level (`tests/world-1-library.test.mjs`, 6 of 6): five sources → the compiler
  job's states queued → extracting → indexing → auditing → awaiting_review → a draft pack (28 entities, 123 claims,
  every line covered) → the owner's approval. Found: nothing ever sets a job to `completed`; pdf / docx / epub / images
  are in the schema only (txt and md are implemented); an approved pack's claims never reach the DM's context.
  The sheet's types, the consistency assembly, the stand-in generator, the pack reader, the digest and pages: written.

## Part 2 — done (22:45 UTC)

- The five-file world («Orrowen», invented for this stage — the repository had no synthetic five-file world) through the
  World Library: in tests (`tests/world-1-library.test.mjs`, 6/6) and on the running sandbox through the Library's own
  API (`scripts/world-1/library-run.mjs` → `docs/runs/world-1/library-run.json`): five sources, the job's five states,
  a draft pack of 28 entities / 123 claims with every source fully covered, the capital contradiction found and left
  unresolved, the pack approved. What does not work: the job never reaches `completed`; only .txt/.md are read; an
  approved pack's facts never reached the DM before this stage; a campaign made in a world that has packs gets no
  binding of its own (the build now reads the world's packs as well as the campaign's bindings).
- The sheet: `src/lib/world/{sheet,assemble,build,prompt,source,pack-facts,digest,sheet-public,synthetic}.ts`;
  the job, store and service in `src/lib/world/server/`; migration `202612101401_world_sheet.sql` (additive; one row a
  build; a finished build never changes); API `/api/campaigns/[id]/world`; the DM's tool `world_page`; the digest as a
  canon document; the pages as `world_*` private facts; «Build the world» in settings; the fan-setting line in the wizard.
- Mistake found and undone: the first commit had overwritten the existing `src/lib/world/public.ts` (the world-step
  projection). Restored byte for byte; the sheet's projection is `sheet-public.ts`.
- One paid build (the app's own job, Opus 5.5 through OpenRouter pinned, `allow_fallbacks: false`, provider «Anthropic»
  on both calls): Orrowen from the pack — 4 realms and their capitals by the sources' names, 14 places (7 from the
  sources), 4 rivers, 8 roads, the Hallowmere / Greyhaven dispute on the sheet; **268 s, $0.638**, two requests: the
  first was cut at the 16 000-token output limit (thinking shares it), the second held. The limit is now 40 000 and a
  cut reply is said to be cut. Ledger: $0.638 of $6.
