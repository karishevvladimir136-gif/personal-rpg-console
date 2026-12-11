# Third-party ideas and code

What this project learned from other people's work, and on what terms. Nothing listed here was copied into the
repository unless the entry says so.

## Pixel Studio

- **Project:** Pixel Studio — https://github.com/alanfrigo/pixel-studio (commit cd5a9ca, as the fix list cites it)
- **Licence:** MIT, © 2026 Alan Frigo
- **Where it shows here:** `src/lib/pictures/composite.ts` (MASK_COMPOSITE_1), with an attribution line at the head of the
  file.
- **What was learned (no code copied):** three ideas, re-done in our own TypeScript on our own PNG codec
  (`src/lib/live2d/dungeon/server/png.ts`), from the description in `docs/stages/MASK_COMPOSITE_1.md` and
  `docs/stages/PLAY_2_FIX_LIST.md` §K-add 17. The MASK_COMPOSITE_1 session did not fetch or read Pixel Studio's code.
  1. *A protected composite after a model's edit* (their `composite_protected`): the model's picture is kept only inside the
     mask and the source everywhere else, then checked byte for byte; how far the model strayed outside is reported.
  2. *A chroma key measured on the picture's own border* (their `_key_mask`): the key colour is read from the border, not
     assumed, and the cut is a flood from the border, so a patch of the key colour inside the figure survives.
  3. *Whole-factor scaling to a logical size* (their `fit_logical`): never a fractional resample; content centred. Our token
     path adds a block-mean variant for painted art (MASK_COMPOSITE_1 Part 3): our own addition.
