// LEVELING_1: the turn's last leveling step, before the commit (hooked into dm-loop/loop.ts and two-pass/runtime.ts beside
// the other end-of-turn meta): a beat reached through its closed quest is marked (its XP lifted), the first visit locks
// the band of a range at the place the party now stands, and the turn carries the player's projection
// (`dmLoop.meta.leveling`: the bar and the card — never a beat or a band).
import type { ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { lockOnVisit } from "./bands.ts";
import { gameTurnOf, levelingOn, settleQuestBeats } from "./progress.ts";
import { publicLeveling, type PublicLeveling } from "./public.ts";
import { cardDice, hasRecordIn, progressIn, recordIn, writeRecord } from "./tool.ts";

export function levelingAtTurnEnd(shadow: ShadowState, operationId: string): PublicLeveling | null {
  try {
    if (!levelingOn({ snapshot: shadow.snapshot, runtime: shadow.runtime })) return null;
    const record = recordIn(shadow);
    // A quest closed this turn may have reached a beat: marked and its XP lifted before the bar is read.
    const settled = hasRecordIn(shadow) && settleQuestBeats(record, shadow.snapshot.quests, gameTurnOf({ runtime: shadow.runtime }, operationId));
    const progress = progressIn(shadow, operationId, record);
    const locked = hasRecordIn(shadow) && lockOnVisit(record, shadow.snapshot.locations, shadow.snapshot.publicState.current_location_id, progress.earned);
    if (settled || locked) writeRecord(shadow, record);
    return publicLeveling(progress, record, cardDice(shadow.hero()));
  } catch {
    // The bar never fails a turn.
    return null;
  }
}
