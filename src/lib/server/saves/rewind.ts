import "server-only";
// PLAY_4_FIXES_2 item 2: an out-of-game «take it back» goes through the saves. The last committed game turn is taken back
// by `public.rpg_rewind`: the rewind point of the game turn before it is loaded through rpg_saves' own load (a safety save
// of the present first), and the DM finds one line of what was undone in the restored timeline's private facts.
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DmError } from "../../gameplay/dm-errors.ts";
import type { PublicTurn } from "../../gameplay/contracts.ts";
import type { SavesSnapshot } from "../../saves/contracts.ts";
import { createSaveStore } from "./store.ts";

/** The game turn a take-back undoes: the last committed game or companion turn (the out-of-game question is not one). */
export function turnToTakeBack(turns: readonly PublicTurn[]): PublicTurn | null {
  return turns.filter((turn) => turn.status === "committed" && (turn.mode === "game" || turn.mode === "companion")).at(-1) ?? null;
}

export async function rewindLastGameTurn(ownerId: string, campaignId: string, turns: readonly PublicTurn[], note: string, supplied?: SupabaseClient,
  answerOperationId?: string, targetTurnId?: string) {
  if (ownerId !== process.env.RPG_OWNER_USER_ID) throw new DmError("unavailable");
  const undone = turnToTakeBack(turns);
  if (targetTurnId && undone?.id !== targetTurnId) throw new DmError("conflict");
  if (!undone) throw new DmError("validation");
  const saves = await createSaveStore(ownerId, supplied).read(campaignId) as SavesSnapshot;
  let client = supplied;
  if (!client) {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new DmError("configuration");
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  }
  const { data, error } = await client.rpc("rpg_rewind", { p_owner_id: ownerId, p_campaign_id: campaignId, p_payload: {
    requestId: randomUUID(), campaignId, timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision,
    operationId: undone.id, label: "Taken back", note: note.slice(0, 600), ...(answerOperationId ? { answerOperationId } : {}) } });
  if (error) throw new DmError(error.message?.includes("rpg_conflict") ? "conflict" : /rpg_(?:validation|not_found)/.test(error.message ?? "") ? "validation" : "unavailable");
  return data;
}
