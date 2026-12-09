// WORLD_1 Part 3: the world's picture drawn in passes, on SHADER_DIET_2's plan. On Windows the browser's WebGL runs over
// Direct3D 11, whose shader compiler takes seconds per thousand tokens of a program; a view drawn in passes is several
// small programs, each under the bar, linked side by side beside the page (link-guard.ts).
//
// `PassSpec`, `PassStep` and `chainPlan` are SHADER_DIET_2's (passes.ts), imported since the branches met on play-4
// (PLAY_4_LANDING_1); this file keeps only the world's own list. The world's passes hand each other one RGBA8 colour
// texture (their state is a colour and one number), not the region's four RGBA32UI.
import { chainPlan, type PassSpec, type PassStep } from "./passes.ts";

export { chainPlan };
export type { PassSpec, PassStep };

/** The world chain: the land (sea, shelf, coast, the signs of mountains, hills, forest, desert and marsh) — kept as the
 * base; the realms over it (tint, borders, rivers, roads, sea lanes); then the marks, the party's region, the fog over
 * the unknown and the frame, snapped to the map's palette — the picture. */
export const WORLD_PASSES: readonly PassSpec[] = [
  { id: "world-land", kind: "state", keep: true },
  { id: "world-realms", kind: "state" },
  { id: "world-marks", kind: "out" },
];
/** The units the passes' state is read on (SHADER_DIET_2's: 8 and up, above every unit a view's own textures use). */
export const WORLD_STATE_UNIT = { input: 8, base: 12 } as const;
