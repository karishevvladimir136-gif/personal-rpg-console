# VIEWS_1 — the three views of the game screen — report

- **Branch** `claude/views-1` from `origin/claude/play-2b` (527cbc80). The hotfix f528635e came in first as a fast-forward:
  it touches only `live2d-gl` and the place lifecycle. **Code at ba226921**; this report and the status pages sit on top.
- **Parts:**
  - Part 1 (Map = the place from above): **pass**.
  - Part 2 (Scene = the painting, still, with tokens): **pass**.
  - Part 3 (Town / Region tab): **pass**.
  - Part 4 (the picture buttons, the opening batch, the 23:59 and 00:22 amendments: spell emblems, the «item» role):
    **pass**.
  - Part 5 (the «Story» layout, the Town map's rulers): **pass**.
  - Part 6 (proof): **pass**. Headless 46/46 at 1440×900; typecheck 0 errors, lint 0 warnings and build ok on
    ba226921; full suite 3,348 passed, 0 failed, 28 skipped.
  - *Renumbered mid-run.* The stage file gained a new Part 5 at 00:11. The proof, which was Part 5 when the run began,
    is now Part 6.
- **GL check (`npm run gl:check`, this container):**
  - Backend: ANGLE → Vulkan → SwiftShader, a software renderer; parallel compile off; Chromium 159.
  - Link times: battle 27 ms · place map 13 ms · room 20 ms · region 61 ms · sketch 49 ms.
  - No fallback shown; every first frame read back as drawn.
  - The real GPU numbers need the owner's machine (below).
- **Batch:** the opening batch drew **13 of 13 for $0.221** (0.48 min), plus the spell emblems twice, 3 + 3 for $0.102.
  **Stage total: 19 pictures, $0.323** of the $2 ceiling, all at FLUX.2 [klein] 9B on fal.
- **Model:** Claude Opus 5.5, the model this session ran on. Fable 5.2 was not this session's model.

## The three tabs at 1440×900 (synthetic campaign «Greywater», the Drowned Lantern)

**Map:** the place from above. Each person is a disc on their own cell. The rulers start below the view bar.

![Map tab](views-1/views-1-map-1440.png)

**Scene:** the painting is a still image. Tokens and hotspot rings are page elements; no GL scene is drawn on the page.

![Scene tab](views-1/views-1-scene-1440.png)

**Town:** the settlement map fills its pane. The current stop is marked with the hero's disc, and the map has rulers.

![Town tab](views-1/views-1-town-1440.png)

Also in the folder:
- `views-1-story-1440.png`: the Story layout.
- `views-1-story-scene-1440.png`: Story with the scene opened over the story.
- `views-1-frames-1440.png`: the frame button and its control.
- `spell-emblems-sheet.jpg`: three rows: the old sigils, the first emblems, the final emblems.

## What changed, part by part

**Part 1 — Map = the place from above.**
- The place's own composition becomes the top-down: walls, openings, props, light and water.
- It is drawn by the fight's battle renderer, with rulers, hover, hotspots and the walk.
- **Every person present is a disc** on their composition cell:
  - a portrait disc where a portrait exists;
  - otherwise a disc with the initial, in the side's colour.
  - The companion is on the map too.
- No initiative row outside a fight.
- Check: Ilsa's disc is on (6, 2), Corwin's on (16, 7), Ardal's on (15, 7), each confirmed by hovering its cell.

**Part 2 — Scene = the painting, still.**
- The place's painting is a plain image; no canvas and no animation.
- Tokens and hotspot rings are page elements, placed by the composition cells.
- The tooltip flips to the left at the right edge.
- The 2D / Hybrid ribbon runs in time order: the opening first, scrolled to the latest turn, the input at the foot.
- The repaint rule: a new hour band or a change of weather repaints the place; a turn alone never does.
- Found on the proof's screenshots and fixed (80a1f488): now that the ribbon scrolls to the latest turn, earlier
  text passed under the ribbon's sticky head and showed through it. The head is now fully opaque.
- `npm run gl:check` measures, in the owner's own browser, every GL program the game screen still uses:
  - the link time;
  - whether the hotfix's 10 s fallback appeared;
  - a pixel read-back of the first frame.
- Check: no composed-scene program is linked on the page on any of the three tabs. The one off-page link is the
  painter's sketch of an unpainted neighbour (Vell Hall).

**Part 3 — the Town / Region tab.**
- The game screen's tabs are now **Map · Scene · Town**.
- The settlement map fills its pane, with no letterbox.
- The hero's disc sits on the current stop.
- A place's own things stay off the town tier.

**Part 4 — the picture buttons.**
- «Draw a frame» (Classic's turn tools) draws **one** frame and changes no setting. It now works under «on request»;
  before, it was greyed out there.
- A labelled control sits beside it: «Frames: every turn / on request». The panel's line says which is on.
- The opening batch:
  - Every person's visual profile is drafted first.
  - Then the whole starting set is drawn one picture after another, within the daily cap, with the line «drawing the
    starting set: N of M».
  - `autopilot.openingBatch` is on by default. After the batch, at most two anchors are drawn per turn.
- The doll says «full figure not drawn yet».
- One additive migration, `202612080911_views_1_opening_batch.sql`. The settings validator now accepts the new key;
  without it, every save of the picture settings would have been refused.
- The amendments:
  - **Spells are round emblems:** one motif, the motif being the one effect the spell's description names; the
    campaign's palette; the same framing across the set; no lettering.
  - **The «item» reference role:** a turn frame takes the objects the narration names, at most two, as references
    («this object, exactly»).
- The paid check ran the app's own batch path on a synthetic campaign: 13 of 13 drawn, profiles first, one after
  another.
- The first emblems drew every sample effect the prompt listed at once. The sample list came out of the prompt and
  the set was redrawn; the second set has one motif each. Both sets are kept.

**Part 5 — «Story», a fourth layout** (the stage file's amendment of 00:11 / 00:18), next to 2D · Hybrid · Classic.
- It is remembered per campaign, like the other layouts.
- The left menu folds to icons, 60 px wide; each name is kept as a tooltip.
- The story column is centred and unobstructed: 504 px, about 70 characters a line.
- The input is a card at the prose's width. Under the text box: the DM model chip, the register chip
  (plain ↔ literary, saved as the DM's narration option) and «Continue».
- A 360 px rail on the right, with its own scroll, holds:
  - the place from above, with rulers (the battle in a fight);
  - the scene's thumbnail, which opens the still painting over the story (Esc or × closes it);
  - the party's cards: hit points, conditions, and the companion's noticed attitude.
- No view tabs, page flip, drawers, edge cards or ways out.
- **The Town map's rulers:**
  - The map's art is a 20 × 12 grid, numbered along the top and left edges.
  - The numbers follow pan and zoom.
  - The hover says the square: «The Drowned Lantern · (10, 8) · visited»; «(14, 3)» on open ground.
- Also fixed: the Map's and Town's top ruler numbers sat under the view tabs; they now start below the bar.
- Found by the full suite and fixed (ba226921): the rail's heading and the thumbnail's label were 12 px. The owner's
  rule is nothing under 13 px.

**Part 6 — proof.**
- `scripts/views-1/check.mjs` runs the live shell and play surface on the synthetic campaign. The preview is behind
  `LIVE2D_ENGINE_PREVIEW=1`; every `/api` read is answered at the network layer from the same records.
- **46 of 46:**
  - setup 1;
  - Map 7;
  - Scene and GL 8;
  - Town 4;
  - frames 4;
  - Story and rulers 20;
  - no page errors, and nothing left the machine: 2.
- The unanswered requests were only the music endpoints and the turn's own stream after «Continue». The check answers
  turn posts with 503 on purpose.

## Tests and the full suite

- The stage's tests are in `tests/views-1.test.mjs`. Four older tests needed an update:
  - The ordered migration list gains this stage's migration, as each stage's does.
  - The layout test finds the button by its new name, «Draw a frame».
  - The MERGE_PLAY_2B test's ribbon-lead line is restored to its earlier form. Part 3 had changed it for no reason.
  - `SURFACE_LAYOUTS` now includes «story».
- Two mega-DM tests failed only because of this container's wrapper: it removed one git setting but not its count. The
  wrapper is fixed; both pass. They failed the same way on the base, so this was not a product change.
- A first full run, on ecf339a2, found the two 12 px Story labels (the F2 item 5 rule) about two thirds of the way
  through. It was stopped, the labels were fixed, and the suite was run again from the start.
- **Full suite on ba226921: 3,376 tests — 3,348 passed, 0 failed, 28 skipped (28 min).** Every skip is an existing
  opt-in test that needs an isolated server (`PREVIEW_URL` 26, `GAME_SCREEN_URL` 1) or a live Supabase (1); none is
  this stage's.

## Limits

Three flaws seen on the screenshots, not fixed:
- **Map tab:** the place is fitted whole, so a wide place sits in the middle of the pane with dark bands above and
  below. The top ruler stays at the pane's top, about 170 px above the map's first row.
- **Map tab:** the «Heavier grid» (#) button at the map's bottom left is hidden under the ways-out chips. The grid is
  on either way; the button only makes it heavier.
- **Town tab:** the TOWN walker's pixel figure still stands beside the hero's disc. Replacing it with the portrait
  token is TOKENS_1's job in the fix list.

Other limits:
- The GL numbers are from a software renderer. They say the programs link and draw, not how fast the owner's GPU is.
- The Story layout keeps the shell's header.
- On a phone, Story is the story alone; the rail is hidden.
- The town grid squares are a reading aid only: they are not on the record, and the box takes no town address (a typed
  «go to (10, 8)» means nothing on the Town map).
- Off the page, the place lifecycle still links the composed-scene program to make the painter's sketch of an unpainted
  neighbour. That is the hotfix's path and SHADER_DIET_1's ground, so it was left alone.
- No shader file was edited, and nothing from SHADER_DIET_1 was merged.
- Round 2's two new lines in PLAY_2_FIX_LIST arrived after the stage file's last amendment and belong to round 2 /
  FIX_PLAY_1, so they were not done: the speaker's face chip and «one question, one voice».

## Needs the owner — answered in the main room

1. **The token form on the top-down: nothing to answer.** The §0 addendum (23:48, «кружочки, фишки каждого персонажа»)
   settled it as discs, and discs are what is built: a portrait disc, or the initial in the side's colour. At 1440 the
   discs read clearly on the grid. The angled figures stay in the fight's room view.
2. **The hotfix: nothing overridden.** f528635e is in the branch unchanged; every line it added is still there. This
   stage only builds on it: the place map links through its guard, and the Town map adds rulers on top of its region
   view.
3. **Frames every turn happen only in Classic.**
   - Only the Classic layout draws a frame every turn. 2D, Hybrid and Story never draw a per-turn frame, whatever the
     setting says.
   - The old button already drew a single frame and changed no setting, but it was greyed out under «on request». The
     setting's default is «every turn», and Classic acts on it. So the frames that kept coming after a press (23:28)
     were most likely the default at work, not the press.
   - Now the button works under «on request» too, and the control beside it shows the setting.
   - Decide: should 2D / Hybrid / Story draw a frame every turn when the setting says so? And should a new campaign
     start on «on request»?
4. **The opening batch is on by default.** A new campaign now draws its whole starting set on its own, within the daily
   cap. Here that was 13 pictures, $0.22 at the cheap model; it costs more at a dearer one. Keep it on by default?
5. **Migration `202612080911_views_1_opening_batch.sql`** must reach the owner's database with this branch. It is
   additive; without it, every save of the picture settings is refused.
6. **The repaint rule** is «a new hour band or a change of weather, never a turn». Is the hour band the right step?
7. **The Town map fills its pane by cropping its edges.** The scale was 1.52 here. A drag reaches the edges; «fit»
   returns to this filled view, and the zoom cannot go below it, so the whole town is never on screen at once. Keep the
   filled view, or let «fit» show the whole map with bands?
8. **Spell emblems:** Light and Mage Hand read well; Shield's motif reads weakly. Accept, or redraw Shield on demand?
9. **Run the GL check on the real GPU** in the app folder (run `npm i --no-save playwright-core` first if it says the
   browser driver is missing):
   ```bash
   npm run gl:check -- --angle=d3d11 --out=docs/runs/gl-check-d3d11.json
   ```
   ```bash
   npm run gl:check -- --angle=vulkan --out=docs/runs/gl-check-vulkan.json
   ```
   Send back the two JSON files. It needs no server, no database and no key, and nothing leaves the machine.
10. **Story is an experiment.** Is the 60 px icon menu plus a 360 px rail the right split? Should the shell's header go
    too?
11. **The spec moved during the run:** spell emblems at 23:59, Story at 00:11 / 00:18, the item role at 00:22. All
    four amendments are in; the proof became Part 6.
