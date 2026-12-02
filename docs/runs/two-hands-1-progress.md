# TWO_HANDS_1 — progress log

Branch `claude/two-hands-1` from `origin/claude/engine-2d-3a` (c2ca5c57; `docs/runs/engine-2d-3a-report.md` present).
Written by Claude Opus 5.5 (the session did not offer Fable 5.2).

## Setup (2026-12-02)

- Docker daemon started in the container; the sandbox database (`scripts/sandbox-start.mjs --no-app`) started with every
  `APP_*` and `*_KEY` variable removed (`clean.sh`), then the app on the stand-in DM (`--fake`, dev server, no key) for the
  $0 parts. `.env.local` never written.
- A $0 synthetic campaign for the headless checks: `scripts/engine/two-hands-1-seed.mjs` makes a world and a campaign over
  HTTP, then copies ENGINE_2D_3A's synthetic coast («the Saltreach»: places with their parents, atlas spots, the region
  prep with five routes, two scene sheets) into it with new ids — the sandbox's own disposable database only.

## Part 1 — the surface ($0)

- **The game route is the surface** (`src/components/play-surface/play-surface.tsx`, mounted by
  `src/app/campaigns/[campaignId]/[screen]/page.tsx` for `game`): the scene, the region or town map, or the battle — chosen
  by the records (`surface-states.ts` `defaultView`: a fight → battle; a settlement the party stands in → its town map; any
  other place → its scene; a region-level place or none → the region map) — through the existing GL hosts (`gl-scene`,
  `gl-region`, `gl-battle-map`, unchanged). The box is the same `GameplayComposer` as the text screen (same draft, same
  send, same turn), docked under the picture, one line that grows; Enter sends, Shift+Enter breaks the line. Journal and
  sheet are drawers (side on desktop, a sheet from below on the phone). «Text only» shows the classic screen
  (`RegistryGame`) and comes back; remembered on the device.
- **Hover and click**: hover names the thing (the GL hosts' own tips); a click on a scene hotspot opens the verbs that fit
  its kind (`intent-sentence.ts` `verbsFor`); a verb writes the sentence into the box (`intentSentence`, EN/RU; talk is a
  half sentence: «I talk to the hostess: » / «Хозяйка, — говорю я. — »); a map mark writes «We go to …» at once; a battle
  cell writes its legal move. Every click passes `acceptIntent` first (the state's own words only).
- A scene whose hotspots are not on record yet is drawn as the sketch from the sheet: the sheet's first layout
  (`lifecycle.ts` `sheetLayout`: ways out on the edges, features along the back, objects on the floor), snapped by the
  composer — the same points Part 2 posts as the hotspots' records.
- **Headless check** (`scripts/engine/two-hands-1-check.mjs`, sandbox on the stand-in DM, no model): **26/26**, desktop and
  phone — the surface mounts the scene, the region map, a town map (from a mark) and the battle with the docked box; a
  hotspot click → «look · use» → «I examine Pines.»; a mark → «We go to Brine Hollow.»; text only and back; the journal
  drawer; 0 page errors, 0 off-site requests. **The battle**: the stand-in DM cannot start a fight (a mechanic
  `encounter.start` turn failed validation on the stand-in), so the check injects ENGINE_2D_0's synthetic ford fight into
  the page's own read of `/play` (client-side, nothing written) — 106 legal moves drawn. Screenshots `docs/runs/two-hands-1/part1/`.
- A wrong first choice found by the check: the «Map» tab took the region-level place (it has places inside) for a town;
  fixed by reading the hierarchy's own levels (`live2dCrumbs`). The F2 font floor test caught a 12 px badge (now 13 px).
- Tests: `tests/two-hands-1.test.mjs` 3/3 (verbs by kind, sentences EN/RU, the bridge rule); the nine test files that read
  the game route or the old game screen: 109/109 after the font fix. Typecheck ✓, lint (new files) ✓.
