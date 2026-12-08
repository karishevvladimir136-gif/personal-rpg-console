// WORLD_1 Part 3: the world's picture drawn in passes, on SHADER_DIET_2's plan. On Windows the browser's WebGL runs over
// Direct3D 11, whose shader compiler takes seconds per thousand tokens of a program; a view drawn in passes is several
// small programs, each under the bar, linked side by side beside the page (link-guard.ts).
//
// `PassSpec`, `PassStep` and `chainPlan` are SHADER_DIET_2's (src/lib/live2d-gl/passes.ts on claude/shader-diet-2), word
// for word: that file is not on this branch's base (claude/play-3) and the region renderer it rebuilds is being edited
// by two other stages, so the world chain stands beside it. When the branches meet (MERGE_ROUND_2) these three come from
// passes.ts and this file keeps only the world's own list. The world's passes hand each other one RGBA8 colour texture
// (their state is a colour and one number), not the region's four RGBA32UI.

/** A pass as a chain is drawn: "state" (a state texture) or "out" (the picture); `group`: passes that add to one running
 * state; `keep`: its state is the base later passes read (uBase). */
export type PassSpec = { id: string; kind: "state" | "out"; group?: string; keep?: boolean };
/** How one pass of a chain is drawn: the state set it writes (null: the picture), the set it reads as uIn (null: none),
 * the kept set it reads as uBase (null: none), and uChain (1 when its uIn was written by a pass of its own group). */
export type PassStep = { target: number | null; input: number | null; base: number | null; chain: 0 | 1 };
/** The chain's plan: the `keep` pass writes set 0 (the base); every other state pass reads the last pass's set as uIn and
 * writes set 1 or 2, whichever it does not read; once the base is drawn every later pass reads it as uBase; the "out"
 * pass draws the picture. Three sets, whatever the chain's length. */
export function chainPlan(passes: readonly PassSpec[]): PassStep[] {
  let last: number | null = null, lastGroup: string | undefined, kept = false;
  return passes.map((pass) => {
    const target = pass.kind === "out" ? null : pass.keep ? 0 : last === 1 ? 2 : 1;
    const step: PassStep = { target, input: last, base: kept ? 0 : null, chain: pass.group && pass.group === lastGroup ? 1 : 0 };
    if (target !== null) last = target;
    if (pass.keep) kept = true;
    lastGroup = pass.group;
    return step;
  });
}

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
