# Shared contracts between the four MERGE_PLAY_2 workers (code to these names; the lead wires what is missing)

1. **Grade (amendment 4.1).** `src/lib/live2d/engine/grade.ts` (owner: GL worker) exports
   `export type EngineGrade = { saturation: number; value: number; strength: number }` — the campaign style reference's
   mean HSV saturation and value (0–1) and the pull strength (0–1, default 0.6) — plus pure helpers
   `rgbToHsv`, `meanSatVal(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): { saturation: number; value: number }`
   and `gradeRgb(rgb, pictureMean, grade)` (the same math the shader uses). States carry an optional
   `grade?: EngineGrade | null` on `EngineSceneState`, the region/town state (its painting layer) and `EngineBattleState`
   (its battle painting). Renderers apply it to the painting only (sketch, (b) layers, hotspots, figures untouched),
   measuring the painting's own mean once when its texture loads. `null`/absent = no grade.
2. **Side colours (owner decision 3).** `EngineBattleState.sideColors?: { party: string; foe: string } | null` (CSS hex).
   Renderer/figures/token rims use them; absent = today's verdigris/rust.
3. **Hotspot quietness (amendment 5).** `GlScene` gains props `showAllHotspots?: boolean` (default false) and
   `pulse?: readonly string[]` (hotspot keys to pulse once when the list changes) and `quietFocus?: boolean` (true while
   the text box has focus → no dots at all). `accent?: string` (CSS hex; the campaign accent for the dot; default the
   bronze `#c8a25a`).
4. **Prefs (Settings → World style).** `src/lib/ui/world-style-prefs.ts` (owner: surface worker) exports
   `useWorldStylePrefs(campaignId)` → `{ gradeStrength: number /*0–1, default 0.6*/, showAllHotspots: boolean, setGradeStrength, setShowAllHotspots }`
   (per-campaign localStorage). The surface worker adds both controls to Settings → World style
   (`src/components/registry/settings-screen.tsx`, the world-style section — one small inserted block).
5. **State builders** (`src/components/play-surface/surface-states.ts`, owner: pipeline worker): `sceneStateOf`,
   `regionStateOf`, `battleStateOf` accept an optional `gradeStrength?: number` in their argument object and fill
   `grade` from the campaign's stored reference stats; `battleStateOf` fills `sideColors` and token portraits.
6. **Clock line (player's note 1).** `worldClock(...)` in `src/lib/ui/campaign-view.ts` (owner: DM worker) is the one
   status-line helper; the DM worker makes it show the hour (or «by the light, about …» words). The surface shows it via
   that helper.
