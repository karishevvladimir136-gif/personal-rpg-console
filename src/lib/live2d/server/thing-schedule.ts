import "server-only";
import { after } from "next/server";
import type { PlaceThingChange } from "../../gameplay/dm-loop/place-things";
import { applyThingStates } from "./scenes";

// MERGE_PLAY_2 a10: after a committed turn whose records changed things of a place (upsert_place `things`), the place's
// scene sheet gets a new revision with their states — off the turn's path, never failing it; no paid call here (the
// repaint, if any, is the surface's `changed` → settle → patch, TWO_HANDS_1 Part 4).

const log = (event: string, data: Record<string, unknown>) => console.info(JSON.stringify({ event, ...data }));

export function scheduleThingStates(campaignId: string, changes: readonly PlaceThingChange[]): void {
  if (!changes.length) return;
  const run = async () => {
    for (const change of changes) {
      try {
        const status = await applyThingStates(campaignId, change);
        log("live2d_sheet_things", { campaignId, locationId: change.locationId, things: change.things.length, lasting: change.lasting?.length ?? 0, status });
      } catch (error) {
        log("live2d_sheet_things", { campaignId, locationId: change.locationId, status: "failed", message: String((error as Error)?.message ?? error).slice(0, 200) });
      }
    }
  };
  try { after(run); } catch { void run(); }
}
