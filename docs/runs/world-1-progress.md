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
