# VIEWS_1 — progress

Branch `claude/views-1` from `origin/claude/play-2b` (527cbc80); the hotfix f528635e came in first, as a fast-forward.
Every app, build, test and browser process ran with `APP_*` and `*_KEY` removed. Only synthetic fixtures were used.
No shader file was edited.

1. **Part 1 (e1421aaa).** The Map tab shows the place from above, built from the place's composition. Every person
   present is a disc on their cell. It is drawn by the battle renderer, with rulers, hover, hotspots and the walk.
2. **Part 2 (8b16a8d6, 4f8f6b0a).**
   - The Scene tab is a still image, with tokens and rings as page elements.
   - The tooltip flips to the left at the right edge.
   - The ribbon runs in time order.
   - The repaint rule: an hour band or the weather, never a turn.
   - `npm run gl:check` added. Container run: SwiftShader; every program linked in under 70 ms; no fallback.
3. **Part 3 (feda1b94).** A Town / Region tab: the settlement map fills its pane and the hero's disc is on the stop.
   The tabs are now Map · Scene · Town.
4. **Part 4 (fc82dfec, a0b6073d, 55eed4ca).**
   - «Draw a frame» draws once; the frames setting is a labelled control beside it.
   - The opening batch: profiles first, then one picture at a time, within the cap.
   - The doll's caption «full figure not drawn yet».
   - Migration `202612080911` (the validator accepts `openingBatch`).
   - Paid check: 13 of 13 pictures, $0.221.
5. **Tests (a740690f).** `tests/views-1.test.mjs`.
6. **Proof, first form (773f6a03, 74171178).** Headless check 25/25. It found the Map tab's empty pane, fixed in
   633de805.
7. **Stage file amendments of 23:59 and 00:22 (d00222c3).**
   - Spells are round emblems.
   - The turn frame's «item» reference role.
8. **New Part 5, amendments of 00:11 and 00:18 (cd336654, 16adebea).**
   - The «Story» layout.
   - The Town map's 20 × 12 rulers and the square under the hover.
   - The rulers start below the view bar.
9. **Old tests brought in line (1ce16849).**
   - The migration list.
   - The frame button's new name.
   - The ribbon-lead line restored.
10. **Part 6, the proof (b85dd1b8).** Headless 46/46, with Story and the rulers.
11. **The spell emblems redrawn (ecf339a2).** The first set drew the prompt's sample effects; the sample list was
    removed and the set redrawn. $0.102 for both sets. **Stage total: 19 pictures, $0.323.**
12. **Ribbon head made opaque (80a1f488).** Found on the screenshots. The check was re-run: 46/46.
13. **Comment corrected (31110449).** The Town map's comment now says what «fit» really does: it returns to the
    filled view.
14. **Story labels raised to 13 px (ba226921).** Found by the full suite's F2 item 5 rule. The check script also lost
    a no-op wait that timed out under load. The check was re-run: 46/46.
15. **Final checks.**
    - Typecheck, zero-warning lint and build pass.
    - Full suite on ba226921: 3,348 passed, 0 failed, 28 skipped.
    - Report written: `docs/runs/views-1-report.md`.
