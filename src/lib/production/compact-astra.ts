// The opt-in applies to one foreground table and never changes stored settings.
import type { DmSettings } from "../gameplay/dm-loop/settings.ts";
import { OPENROUTER_ASTRA_MODEL } from "../model-runtime/dm-models.ts";
import type { ExecutionProfile, ModelSelection } from "./contracts.ts";
import { dmLoopPinFromProfile } from "./dm-loop-pin.ts";

export function compactTable(campaignId: string, target?: string) {
  return !!target?.trim() && target.trim().toLowerCase() === campaignId.toLowerCase();
}

export function turnSelection(current: DmSettings, pilot: boolean): ModelSelection | null {
  if (current.split) return current.split.writer;
  if (pilot) return { providerId: "openai", modelId: OPENROUTER_ASTRA_MODEL, reasoning: "low" };
  return current.dmTurn;
}

// Use the durable profile for retries, even after settings change.
export function turnProfile(profile: ExecutionProfile, current: DmSettings, compact: boolean) {
  const pinned = dmLoopPinFromProfile(profile);
  if (pinned.modelId === OPENROUTER_ASTRA_MODEL)
    return { ...pinned, limits: current.limits, depth: null, boostNext: false, compactSingle: true as const };
  return { ...pinned, ...(!current.split && compact ? { compactSingle: true as const } : {}),
    limits: current.limits, depth: current.depth, boostNext: current.boostNext, continuation: current.options.continuation };
}
