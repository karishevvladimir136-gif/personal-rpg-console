import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { databaseError, PersistenceError } from "../../../server/errors";
import { isUuid } from "../../../persistence/validation";
import { baseOf, parseDungeonRecords, savePayload } from "../records.ts";
import type { DungeonBase } from "../tool.ts";

// DUNGEON_1: the dungeon's store — one RPC (rpg_dungeon, migration 202612090231) with the owner's service
// credentials, server-side only. The turn reads the levels and explorations after its claim and saves what its
// accepted dungeon calls changed after the commit, once per operation. The client never sees a level: only the
// projection of what the party has seen (view.ts).

function serviceClient(ownerId: string): SupabaseClient {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !isUuid(ownerId) || ownerId !== process.env.RPG_OWNER_USER_ID) throw new PersistenceError("not_configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
async function rpc(ownerId: string, campaignId: string, action: "read" | "turn.save", payload: unknown = {}): Promise<unknown> {
  const response = await serviceClient(ownerId).rpc("rpg_dungeon", { p_owner_id: ownerId, p_campaign_id: campaignId, p_action: action, p_payload: payload });
  if (response.error) throw databaseError(response.error);
  return response.data;
}

/** The campaign's dungeon levels and explorations, with the row revisions a save names. */
export async function readDungeon(ownerId: string, campaignId: string): Promise<DungeonBase> {
  const records = parseDungeonRecords(await rpc(ownerId, campaignId, "read"));
  if (!records) throw new PersistenceError("unavailable");
  return baseOf(records);
}

/** After the turn's commit: save the levels and explorations the turn changed (no-op on a replayed operation). */
export async function saveDungeonTurn(ownerId: string, campaignId: string, operationId: string, before: DungeonBase | null, after: DungeonBase): Promise<unknown> {
  return rpc(ownerId, campaignId, "turn.save", savePayload(operationId, before, after));
}
