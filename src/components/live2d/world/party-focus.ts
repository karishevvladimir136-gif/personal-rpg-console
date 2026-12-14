// Find the same actor that the renderer draws. Never turn a rumour or a guessed
// village centre into an invitation to enter a scene.
import type { EngineRegionState } from "../../../lib/live2d/engine/region-state";
import { partyPoint } from "../../../lib/live2d-gl/region-renderer.ts";

export type PartyFocus = {
  level: "region" | "town";
  point: { x: number; y: number };
  mark: string | null;
  canEnter: boolean;
};

export function partyFocus(region: EngineRegionState | null, town: EngineRegionState | null): PartyFocus | null {
  if (!region) return null;
  for (const state of [town, region]) {
    if (!state) continue;
    const point = partyPoint(state);
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    const at = state.party.at;
    const mark = state.marks.find((m) => m.locationId === at);
    if (mark?.knowledge === "rumoured") continue;
    const here = mark?.party === true || (state.scale === "town" && at !== null && at === state.anchorId);
    if (!state.party.route && !here) continue;
    return { level: state.scale, point, mark: mark?.locationId ?? null, canEnter: here && !state.party.route };
  }
  return null;
}

/** Frame-rate independent easing, with a one-frame reduced-motion mode. */
export function approachScale(now: number, target: number, elapsedMs: number, reduced: boolean): number {
  if (reduced || Math.abs(target - now) < 0.002) return target;
  return now + (target - now) * (1 - Math.exp(-Math.max(0, Math.min(50, elapsedMs)) / 94));
}
