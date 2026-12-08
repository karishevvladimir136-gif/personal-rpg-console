import "server-only";
import { authorizeCampaign } from "../../../server/campaign-authorization";
import { readDungeon } from "./store";
import { dungeonLevelsView, type DungeonLevelsView } from "../view.ts";
import type { EngineLanguage } from "../../engine/battle-state.ts";

// DUNGEON_1 Part 1: the player's view of a campaign's dungeon — the level the party stands on as far as the torch
// reached, and the other levels as remembered. Built from the private records on the server; only the view leaves it.
export async function readDungeonView(campaignId: string, locationId: string | null, language: EngineLanguage): Promise<DungeonLevelsView> {
  const { user } = await authorizeCampaign(campaignId);
  return dungeonLevelsView(await readDungeon(user.id, campaignId), locationId, language);
}
