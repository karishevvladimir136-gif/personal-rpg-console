import "server-only";
import type { worldPublication } from "./publication";
import { createClient } from "@supabase/supabase-js";
import { authorizeCampaign } from "../../server/campaign-authorization";
import { databaseError, PersistenceError } from "../../server/errors";
import { isUuid } from "../../persistence/validation";
import { parseSheet, type WorldSheet } from "../sheet";

// WORLD_1 Part 2: the world sheet's store — one RPC (rpg_world_sheet, migrations 202612101401 and 202612130102) with the owner's service
// credentials, server-side only. The sheet holds the DM's side too; the client receives publicWorld()'s projection.

export type WorldSheetAction = "read" | "begin" | "publish" | "fail";
export type WorldSheetContext = { campaignId: string; ownerId: string; rpc: (action: WorldSheetAction, payload?: unknown) => Promise<unknown> };
export type WorldJob = { ms?: number; costUsdMicros?: number; model?: string | null; rounds?: unknown[]; error?: string | null; issues?: string[]; source?: string; standIn?: boolean; digestTokens?: number };
export type WorldSheetRecord = {
  campaignId: string; status: "none" | "building" | "ready" | "failed"; version: number; trigger: "play" | "owner" | null; job: WorldJob;
  startedAt: string | null; updatedAt: string | null; sheetVersion: number; sheet: WorldSheet | null; sheetJob: WorldJob | null; documentId: string | null; started?: boolean;
};

function serviceClient(ownerId: string) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !isUuid(ownerId) || ownerId !== process.env.RPG_OWNER_USER_ID) throw new PersistenceError("not_configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
export async function worldSheetContext(campaignId: string): Promise<WorldSheetContext> {
  const { user } = await authorizeCampaign(campaignId);
  const client = serviceClient(user.id);
  return {
    campaignId, ownerId: user.id,
    rpc: async (action, payload = {}) => {
      const response = await client.rpc("rpg_world_sheet", { p_owner_id: user.id, p_campaign_id: campaignId, p_action: action, p_payload: payload });
      if (response.error) throw databaseError(response.error);
      return response.data;
    },
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export function parseWorldRecord(value: unknown): WorldSheetRecord {
  if (!isRecord(value) || typeof value.campaignId !== "string" || !["none", "building", "ready", "failed"].includes(value.status as string)) throw new PersistenceError("unavailable");
  const text = (v: unknown) => (typeof v === "string" ? v : null);
  return {
    campaignId: value.campaignId, status: value.status as WorldSheetRecord["status"], version: Number(value.version) || 0,
    trigger: value.trigger === "play" || value.trigger === "owner" ? value.trigger : null, job: isRecord(value.job) ? (value.job as WorldJob) : {},
    startedAt: text(value.startedAt), updatedAt: text(value.updatedAt), sheetVersion: Number(value.sheetVersion) || 0,
    sheet: parseSheet(value.sheet), sheetJob: isRecord(value.sheetJob) ? (value.sheetJob as WorldJob) : null, documentId: text(value.documentId),
    ...(typeof value.started === "boolean" ? { started: value.started } : {}),
  };
}
export const readWorldRecord = async (ctx: Pick<WorldSheetContext, "rpc">) => parseWorldRecord(await ctx.rpc("read"));
/** A build silent for this long is taken for dead (a server that stopped mid-build) and a new one may begin. */
export const WORLD_BUILD_STALE_SECONDS = 15 * 60;
export const beginWorldBuild = async (ctx: Pick<WorldSheetContext, "rpc">, trigger: "play" | "owner") =>
  parseWorldRecord(await ctx.rpc("begin", { trigger, staleSeconds: WORLD_BUILD_STALE_SECONDS }));
export async function publishWorldSheet(ctx: Pick<WorldSheetContext, "rpc">, payload: ReturnType<typeof worldPublication>) {
  const record = parseWorldRecord(await ctx.rpc("publish", payload));
  if (record.status !== "ready" || record.sheetVersion !== payload.version || !record.documentId || !record.sheet)
    throw new PersistenceError("conflict");
  return record;
}
export const failWorldBuild = async (ctx: Pick<WorldSheetContext, "rpc">, payload: { version: number; job: WorldJob }) => parseWorldRecord(await ctx.rpc("fail", payload));
