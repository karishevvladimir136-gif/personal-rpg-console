// WORLD_1 Part 2: what the world's builder reads — the campaign's own public words (canon documents, the summary, the
// places it has), the owner's World Library facts, the party's place and region, and where the owner's map has put
// that region (a placed region keeps its spot: placements feed the sheet's grid). Pure.

import type { CampaignSnapshot } from "../persistence/contracts.ts";
import type { MapPlacement } from "../map/placement-contracts.ts";
import { regionAnchorOf } from "../live2d/hierarchy.ts";
import { NOTHING_FIXED, type WorldFixed } from "./assemble.ts";
import type { PackFacts } from "./pack-facts.ts";
import type { WorldBuildSource } from "./prompt.ts";
import { DRAFT_GRID, type WorldCell } from "./sheet.ts";

const flat = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max);

/** A world-level placement (x, y in 0..1 from the top-left) as a cell of the draft grid. */
export function placementCell(placement: Pick<MapPlacement, "x" | "y">): WorldCell | null {
  if (typeof placement.x !== "number" || typeof placement.y !== "number") return null;
  const unit = (v: number) => Math.min(1, Math.max(0, v));
  return { c: Math.round(unit(placement.x) * (DRAFT_GRID.cols - 1)), r: Math.round(unit(placement.y) * (DRAFT_GRID.rows - 1)) };
}

/** The party's place and the region it belongs to, by the records: the map's region anchor, else the outermost parent. */
export function partyOf(snapshot: CampaignSnapshot, placements: readonly MapPlacement[]): { placeId: string | null; place: string; regionId: string | null; region: string } {
  const here = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id) ?? null;
  let anchorId = regionAnchorOf(snapshot, placements, here?.id ?? null);
  if (!anchorId && here) {
    // no region on the map yet: the outermost place the party's own lies inside
    const seen = new Set<string>();
    let at = here;
    while (at.detail?.parentId && !seen.has(at.id)) { seen.add(at.id); const up = snapshot.locations.find((row) => row.id === at.detail?.parentId); if (!up) break; at = up; }
    anchorId = at.id;
  }
  const anchor = snapshot.locations.find((row) => row.id === anchorId) ?? null;
  const place = here?.name ?? anchor?.name ?? snapshot.campaign.title;
  return { placeId: here?.id ?? null, place, regionId: anchor?.id ?? null, region: anchor?.name ?? place };
}

export function worldBuildSource(snapshot: CampaignSnapshot, input: { placements: readonly MapPlacement[]; facts: PackFacts | null; hidden: string; worldDocumentId: string | null }): WorldBuildSource {
  const party = partyOf(snapshot, input.placements);
  const guide = snapshot.dmGuideDocumentId;
  // the campaign's canon, without the DM's guide and without the world document of an earlier build
  const canon = snapshot.documents.filter((doc) => doc.status === "canon" && doc.id !== guide && doc.id !== input.worldDocumentId).map((doc) => ({ title: doc.title, body: flat(doc.body, 4000) })).slice(0, 6);
  const places = snapshot.locations.map((row) => ({ name: row.name, status: row.status, description: flat(row.description ?? "", 200) }));
  // a placed region keeps its spot: the owner's world-level placement of the region (or of the party's own place)
  const placed = input.placements.find((row) => row.level === "world" && row.location_id === party.regionId) ?? input.placements.find((row) => row.level === "world" && row.location_id === party.placeId) ?? null;
  const fixed: WorldFixed = { ...(input.facts?.fixed ?? NOTHING_FIXED), partyAt: placed ? placementCell(placed) : null };
  return {
    language: snapshot.settings.values.language === "en" ? "en" : "ru", campaignTitle: snapshot.campaign.title, canon,
    summary: flat(snapshot.publicState.summary ?? "", 1200), places, party: { place: party.place, region: party.region },
    packText: input.facts?.text ?? "", fixed, hidden: input.hidden.slice(0, 6000),
  };
}
