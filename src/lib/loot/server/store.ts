import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { databaseError, PersistenceError } from "../../server/errors";
import { isUuid } from "../../persistence/validation";
import { lootSavePayload, parseLootRead, type LootBase } from "../records.ts";
import type { TimelineFence } from "../../saves/contracts.ts";
import type { Ledger } from "../ledger.ts";

// LOOT_1: the ledger's store — one RPC (rpg_loot, migration 202612120102) with the owner's service credentials,
// server-side only. Turns save atomically in rpg_runtime. Deferred seeds use the originating timeline.

function serviceClient(ownerId: string): SupabaseClient {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !isUuid(ownerId) || ownerId !== process.env.RPG_OWNER_USER_ID) throw new PersistenceError("not_configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
async function rpc(ownerId: string, campaignId: string, action: "read" | "save", payload: unknown = {}): Promise<unknown> {
  const response = await serviceClient(ownerId).rpc("rpg_loot", { p_owner_id: ownerId, p_campaign_id: campaignId, p_action: action, p_payload: payload });
  if (response.error) throw databaseError(response.error);
  return response.data;
}

/** The campaign's ledger and its row revision. */
export async function readLoot(ownerId: string, campaignId: string): Promise<LootBase> {
  const base = parseLootRead(await rpc(ownerId, campaignId, "read"));
  if (!base) throw new PersistenceError("unavailable");
  return base;
}

/** Save a ledger the turn or a seeding changed (no-op on a replayed operation; a stale revision is a conflict). */
export async function saveLoot(ownerId: string, campaignId: string, operationId: string, before: LootBase, after: Ledger): Promise<unknown> {
  return rpc(ownerId, campaignId, "save", lootSavePayload(operationId, before, after));
}

/** A slow seed response cannot be retried on a different restored timeline. */
export async function saveLootSeed(ownerId: string, campaignId: string, operationId: string, before: LootBase, after: Ledger, timeline: TimelineFence) {
  const response = await serviceClient(ownerId).rpc("rpg_loot_seed", { p_owner_id: ownerId, p_campaign_id: campaignId,
    p_payload: lootSavePayload(operationId, before, after), p_timeline: timeline });
  if (response.error) throw databaseError(response.error);
  return response.data;
}
