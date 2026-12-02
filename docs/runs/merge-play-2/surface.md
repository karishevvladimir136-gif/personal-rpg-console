# MERGE_PLAY_2 — surface worker notes

Branch `merge-play-2-surface` from `claude/play-2` @ 1c8a93e6. Commits: `9da1ac25` (the surface), `2663080c` (the cards
preview and its screenshots), and this note. No paid calls; every process ran through `clean.sh` (no `APP_*`/`*_KEY`).

## What changed
- `src/lib/ui/world-style-prefs.ts` (new, contract 4): `useWorldStylePrefs(campaignId)` → `{ gradeStrength (0–1, 0.6),
  showAllHotspots, bigReplyWords (N, 180; 0 = off), setGradeStrength, setShowAllHotspots, setBigReplyWords }`;
  `useSurfaceLayout(campaignId)` → `{ layout: "2d" | "hybrid" | "classic", setLayout }`; pure `parseWorldStylePrefs`,
  `parseLayout`, `LAYOUT_SPLIT`, `layoutColumns`. Per-campaign localStorage (`rpg-world-style-v1:<id>`,
  `rpg-surface-layout-v1:<id>`), read through `useSyncExternalStore`. The old `rpg-surface-text-only-v1` is read only when a
  campaign has no layout of its own (= classic).
- `src/components/play-surface/play-surface.tsx`: the ribbon layout, the slider route (classic mounts `RegistryGame`), the
  big reply / page flip, cards at the picture's edge, speech lines, pulse, the turn toast, the quiet-hotspot props, the
  grade strength into the state builders, the clock.
- `play-surface.module.css`: grid stage (picture | ribbon) driven by `--surface-columns`; the ribbon lays the composer's
  own parts out by `display: contents` + flex `order` (head → current turn → turn changes/notes → earlier turns → sticky
  form); page mode (ribbon full in a book-line column, picture a corner card); phone (picture 16:9, cards row, ribbon;
  typing or an open page folds the picture to a 64 px strip without resizing the canvas).
- `surface-box.tsx`: passes `companionRolls`; comment only otherwise.
- New: `ribbon.tsx` (Ribbon, LayoutSlider), `ribbon-model.ts` (pure: big-reply rule, turn signals, pulse names, speech
  lines, picture placement, toast condition, top/history turns), `turn-cards.ts` (pure: roll/damage/line/change cards from a
  turn's public record), `dice-glyphs.ts` (pure: d4/d6/d8/d10/d12/d20 outlines + facets, dice formula parse),
  `die-face.tsx`, `surface-cards.tsx` + `surface-cards.module.css` (RollCard, DamageCard, ChangeCard, SurfaceCards,
  TurnToast, SpeechLines), `world-style-controls.tsx` (the Settings block), `cards-preview.tsx`.
- `src/components/registry/settings-screen.tsx`: one import + one inserted `<WorldStyleControls campaignId=… />` in the
  World style panel, after «The look of this world».
- `src/app/preview/live2d/cards/page.tsx` (new, behind `LIVE2D_ENGINE_PREVIEW=1`; `?lang=ru|en&sheet=cards|picture`).
- Shots: `docs/runs/merge-play-2/shots/cards-en.jpg`, `cards-ru.jpg`, `cards-at-picture-edge-en.jpg`,
  `cards-at-picture-edge-ru.jpg`, `cards-phone-ru.jpg` (Playwright against `next dev` on :4517, synthetic records).

## The packet, item by item
1. **Amendment 7 — ribbon and slider: done (not seen in a browser with records).** Ribbon beside the picture (desktop
   right, phone below), clock at its head, the current turn at its top (the same compact composer — one draft/stream),
   earlier story turns newest-first under it (24, + «The whole journal»), the form sticky at its foot; it scrolls back to
   the top when a new turn starts. NPC lines → speech line by the figure (scene people with a position; the full line stays
   in the ribbon; fades after ~16 s). Named things → `pulse` keys for `GlScene`. Record changes + rolls → cards at the
   picture's bottom-right edge (× puts them away for that turn). Big reply (watched by this page: scene change =
   `move_party`, fight start = `combat`/`start`, or > N words) → page open, picture as a corner card; returns on the next
   turn; `F` (by key position, never while a text field has focus, no modifiers) or the head's «Page/Picture» button
   flips by hand. Slider 2D 70/30 · hybrid 50/50 · classic; remembered per campaign. Phone layout as specified.
   Not done: a fight opened by a first attack without a `combat start` call does not open the page; a «reveal» has no
   record signal.
2. **Amendment 9 — roll card, damage card, toast: done.** Portrait (subject image, else initials), the check's name, the
   bonuses spelled out (the record's addends, `checkAddends`), AC/DC in the corner (absent when the campaign hides the
   number), one large d20 face (+ the dropped die faint for advantage), «2 + 8 = 10», verdict word in its colour (hit/
   success verdigris, miss/failure crimson, critical gold, natural 1 violet), accent frame. Damage card after a hit, the
   DM's first sentence after the roll's `at` between them. Cards only for resolved checks — a die still waiting for the
   player is never revealed at the edge; withdrawn/voided cards are gone. **Partly: the dice faces of a damage roll.** The
   public check carries no damage formula or dice today, so the card shows «N damage» on a plain plate (no invented
   faces); when a check carries `damage: { formula, dice, modifier, total, critical, type }` the faces are drawn in their
   own shape (preview shows 2d6 and 1d4). Turn toast «Your turn, Bren» when the active fighter is a controlled entity, once
   per (fight, round, fighter), 4.5 s.
3. **Amendment 5 (surface part): done.** `showAllHotspots`, `quietFocus` (true while the box's textarea has focus), `accent`
   and `pulse` passed to `GlScene` (and the fading sketch); «Show all hotspots» and the grade-strength slider (0–1, 0.6) +
   N in Settings → World style; `gradeStrength` spread into `sceneStateOf` / `regionStateOf` / `battleStateOf`.
4. **The clock: done** — `worldClock(play.worldMinutes, lang, play.restRecords)` in the ribbon head (`ribbon-clock`).
5. **Test ids: kept** — `play-surface`, `surface-toggle`, `action-row`, `data-verb`, `data-exit`, `data-view-tab`,
   `drawer-*`, `data-drawer-button`, `surface-box`, `data-walk*`, `data-state-key`/`data-drawn-key`, … unchanged. Added:
   `data-layout` (surface root; `classic` on the slider wrapper of the classic screen), `data-page`, `data-typing`,
   `ribbon`, `ribbon-clock`, `ribbon-history`, `layout-slider` (`data-layout-option`), `page-flip`, `corner-card`,
   `surface-picture`, `turn-cards`, `roll-card`, `damage-card`, `card-line`, `change-card`, `turn-toast`, `speech-line`,
   `world-style-prefs`, `grade-strength`, `big-reply-words`.

## Tests
`tests/merge-play-2-surface.test.mjs` — 12 tests, 12 pass: layout positions; prefs parse; the big-reply rule; the roll card
from a check; hit → line → damage (roll line and fight line); damage faces when recorded; change cards + waiting/withdrawn
dice hidden; die shapes per size; the toast condition; pulse names + speech lines + picture placement; ribbon top/history;
the surface's test ids. Focused runs: that file + `two-hands-1`, `fix-s2-f2` (13 px floor), `wave1-qa-boundaries`,
`engine-2d-3a`, `fix-s3-item3-rules-system`, `fix-s3-pre-3`, `fix-s3-pre-4`, `polish-group5`, `polish-group9`,
`polish3-split`, `voice-en-1` (the tests that read the settings screen) — 114/114. `pnpm typecheck` clean; `eslint
--max-warnings 0` on every changed file clean. No build, no full suite (the lead's chain).

## For the lead
- **Contract 3**: `GlScene` is imported through a widened type (`QuietHotspots` cast in `play-surface.tsx`); drop the cast
  once `gl-scene.tsx` declares `showAllHotspots`, `pulse`, `quietFocus`, `accent` (harmless if kept). `pulse` is a stable
  array per (turn, names).
- **Contract 5**: `{ ...grade }` (`gradeStrength`) is spread into the three builders — it typechecks before the pipeline
  worker's `gradeStrength?: number` lands and is typed after.
- **Contract 6**: one call `worldClock(play?.worldMinutes, lang, play?.restRecords)`; adjust if the DM worker changes the
  signature.
- **Accent**: `DEFAULT_ACCENT` `#c8a25a` (TODO in `play-surface.tsx`) — no campaign accent exists on record yet; wire the
  style reference's palette/side colour if a worker records one.
- **Damage faces**: to draw them, the public check projection (migration-level, DM side) needs `damage` from the receipt
  (`result.value.damage`: formula, dice, total, critical); `turn-cards.ts` already reads it.
- **Walk-through / scripts**: a scene change or a long reply this page watched opens the page (picture as a corner card,
  its bar hidden). `two-hands-1-walk.mjs` should click `[data-testid="page-flip"]` when the root has `data-page="open"`
  before picture clicks — or switch it off for the run with `localStorage["rpg-world-style-v1:<campaignId>"] =
  '{"bigReplyWords":0}'`. `two-hands-1-check.mjs` sends no turn: `surface-toggle` `.first()` is the classic stop, and on the
  classic screen the single `surface-toggle` is the 2D stop — its assertions hold. A campaign last left in classic opens
  classic (`rpg-surface-layout-v1:<id>`); the check's removal of the old key does not clear it.
- **Screenshots** of the three positions, desktop and phone, the ribbon, the page mode and the phone fold need the
  sandbox with records (not taken here). Speech lines sit at the fitted picture at rest (no pan/zoom; a composed (b) scene
  is placed as 16:9).
- The ribbon's order relies on the composer's DOM (`.gameplay-channel` > compact `.session-saved-turn`, `form`); a change
  of that structure needs a look at the selectors in `play-surface.module.css`.
