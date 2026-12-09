// LEVELING_1: the turn's last leveling step, before the commit (hooked into dm-loop/loop.ts and two-pass/runtime.ts beside
// the other end-of-turn meta): the first visit locks the band of a range at the place the party now stands, and the turn
// carries the player's projection (`dmLoop.meta.leveling`: the bar and the card — never a beat or a band).
import type { ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { lockOnVisit } from "./bands.ts";
import { levelingOn } from "./progress.ts";
import { publicLeveling, type PublicLeveling } from "./public.ts";
import { cardDice, hasRecordIn, progressIn, recordIn, writeRecord } from "./tool.ts";

export function levelingAtTurnEnd(shadow: ShadowState, operationId: string): PublicLeveling | null {
  try {
    if (!levelingOn({ snapshot: shadow.snapshot, runtime: shadow.runtime })) return null;
    const record = recordIn(shadow);
    const progress = progressIn(shadow, operationId, record);
    if (hasRecordIn(shadow) && lockOnVisit(record, shadow.snapshot.locations, shadow.snapshot.publicState.current_location_id, progress.earned)) writeRecord(shadow, record);
    return publicLeveling(progress, record, cardDice(shadow.hero()));
  } catch {
    // The bar never fails a turn.
    return null;
  }
}
