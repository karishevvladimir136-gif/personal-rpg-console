// TOWN_SEED_1 Part 2: a seeded settlement's plan from its records. The settlement's `detail.town` gives the theme, the size
// and the districts; its direct child places give the lots, each with the kind, district and «near» the seed wrote (a place
// the DM added later: its kind from its name and its district from its whereabouts, as adoptTownPlaces would give it), in
// their stable order (`n`: the current place −1, the seed's places by index, a later place after them). The plan is not
// stored: the same records always give the same plan (town-plan.ts), so nothing beyond `detail.town` is persisted.
import type { CampaignSnapshot, Location } from "../../persistence/contracts.ts";
import { districtFromWords, isSeededPlace, isSettlement, kindFromName, townOf, type PlaceKind, type SettlementTown } from "../../gameplay/dm-loop/town-detail.ts";
import { planTown, type PlanInput, type PlanPlace, type TownPlan } from "./town-plan.ts";

/** Kinds that stand on a river when the settlement's own words name no water. */
const RIVER_KINDS: readonly PlaceKind[] = ["bridge", "mill", "quay", "dock", "basin"];

/** The plan's input for a seeded settlement (null: the place is not a seeded settlement). `water`: what the settlement's own
 * words (the region prep's where and look) say of water — a river port always has its river; a bridge, a mill, a quay or a
 * dock gives a river; a lighthouse in a town that is not a port gives the sea. */
export function townPlanInput(snapshot: Pick<CampaignSnapshot, "locations" | "campaign">, settlementId: string, water: "river" | "coast" | null = null): PlanInput | null {
  const rows = snapshot.locations.filter((row) => row.campaign_id === snapshot.campaign.id);
  const settlement = rows.find((row) => row.id === settlementId);
  const town = townOf(settlement);
  if (!settlement || !isSettlement(town)) return null;
  const children = rows.filter((row) => row.detail?.parentId === settlementId);
  const places = children.map((row) => ({ row, place: planPlaceOf(row, town) }))
    .sort((a, b) => a.place.n - b.place.n || (a.row.name < b.row.name ? -1 : a.row.name > b.row.name ? 1 : 0) || (a.row.id < b.row.id ? -1 : 1))
    .map(({ place }) => ({ id: place.id, name: place.name, kind: place.kind, district: place.district, near: place.near }));
  const kinds = new Set(places.map((row) => row.kind));
  const own = town.theme === "river_port" ? "river"
    : water ?? (RIVER_KINDS.some((kind) => kinds.has(kind)) ? "river" : kinds.has("lighthouse") ? "coast" : null);
  return { seed: town.seed || settlement.id, theme: town.theme, size: town.size, districts: town.districts, places, water: own };
}

function planPlaceOf(row: Location, town: SettlementTown): PlanPlace & { n: number } {
  const own = townOf(row);
  if (isSeededPlace(own)) return { id: row.id, name: row.name, kind: own.kind, district: own.district, near: own.near ?? null, n: own.n ?? (own.basis === "current" ? -1 : 1000) };
  return { id: row.id, name: row.name, kind: kindFromName(row.name), district: districtFromWords(town, row.detail?.whereabouts), near: null, n: 1000 };
}

// The plan of a settlement is asked for on every map state; the last few are kept (the input is small, the plan is not).
const cache = new Map<string, TownPlan>();
/** The plan of a seeded settlement (null: not a seeded settlement). */
export function townPlanOf(snapshot: Pick<CampaignSnapshot, "locations" | "campaign">, settlementId: string, water: "river" | "coast" | null = null): TownPlan | null {
  const input = townPlanInput(snapshot, settlementId, water);
  if (!input) return null;
  const key = JSON.stringify(input);
  const hit = cache.get(key);
  if (hit) return hit;
  const plan = planTown(input);
  cache.set(key, plan);
  if (cache.size > 8) cache.delete(cache.keys().next().value!);
  return plan;
}
