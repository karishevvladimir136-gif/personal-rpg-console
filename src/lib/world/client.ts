// WORLD_1: the client's transport of the world — the public projection and the owner's «Build the world».
import { readJson } from "../persistence/client.ts";
import type { WorldView } from "./sheet-public.ts";

const url = (campaignId: string) => `/api/campaigns/${encodeURIComponent(campaignId)}/world`;
export const readWorld = (campaignId: string) => readJson<WorldView>(url(campaignId));
export const buildWorld = (campaignId: string) =>
  readJson<{ status: "queued" | "building" | "existing"; version: number }>(url(campaignId), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "build" }) });
