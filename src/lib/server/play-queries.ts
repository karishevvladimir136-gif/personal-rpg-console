import "server-only";
import { authorizeCampaign } from "./campaign-authorization";
import { createTurnStore } from "./dm/store";
import { createSaveStore } from "./saves/store";
import { PersistenceError } from "./errors";
import { isUuid } from "../persistence/validation";
import type { TurnStore } from "../gameplay/server-contracts";

// Shared by the play screen, media, and turn polling. Keep entry work and model calls out of this module.
// Bind once after checking the browser owner. A concurrent activation conflicts on this fence.
export async function ownerPlayQueries(campaignId: string) {
  const owner = await authorizeCampaign(campaignId);
  const timeline = await createSaveStore(owner.user.id).fence(campaignId);
  const store: Pick<TurnStore, "readPlay" | "takeoverStatus" | "getPublic"> = createTurnStore(owner.user.id, undefined, timeline);
  return { store, owner, timeline };
}

export async function readPlaySnapshot(campaignId: string) {
  const { store } = await ownerPlayQueries(campaignId);
  return store.readPlay(campaignId);
}

/** Polish 2: the world clock without side effects (no digest, no settings read) — for the picture
 * path, which only needs the time of day of the snapshot it draws from. */
export async function readWorldClock(campaignId: string): Promise<{ worldMinutes: number | null }> {
  const play = await readPlaySnapshot(campaignId);
  return { worldMinutes: Number.isFinite(play.worldMinutes) ? play.worldMinutes : null };
}
/** MAPS_2 Part 2: who is present and the fight on record, without side effects (no digest, no prep) — for the picture
 * path's on-demand portraits and foe-kind tokens. */
export async function readPresence(campaignId: string): Promise<{ presentIds: string[]; participants: { entityId: string | null; name: string; encounterId: string; resources: unknown }[]; activeEncounterId: string | null }> {
  const play = await readPlaySnapshot(campaignId);
  const active = play.encounters.find((row) => row.status === "active") ?? null;
  return {
    presentIds: [...(play.configuration?.presentEntityIds ?? [])],
    participants: play.participants.map((row) => ({ entityId: row.entity_id, name: row.public_name, encounterId: row.encounter_id, resources: row.public_resources })),
    activeEncounterId: active?.id ?? null,
  };
}
export async function readTurn(campaignId: string, operationId: string) {
  const { store } = await ownerPlayQueries(campaignId);
  if (!isUuid(operationId)) throw new PersistenceError("not_found");
  return store.getPublic(campaignId, operationId);
}
