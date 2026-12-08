// TOWN_SEED_1 Part 2: the four synthetic settlements (town-seed-1-towns.ts) as the records the town seed writes — the
// settlement with its theme, size and districts, the place the hero stands in (visited, `basis: current`), and the seeded
// places «heard of» (rumored) in the seed's order — on the synthetic Greywater campaign's other records (its world, the
// hero). For the plan's tests, the Town tab preview and the painting check; nothing here is read by the live app.
import type { CampaignSnapshot, Location } from "../../persistence/contracts.ts";
import type { PlaceTown, SettlementTown } from "../../gameplay/dm-loop/town-detail.ts";
import { GREYWATER_CAMPAIGN_ID, greywaterSnapshot } from "./greywater-fixture.ts";
import { TOWN_SEED_TOWNS, type FixtureTown } from "./town-seed-1-towns.ts";

export const TOWN_SEED_1_CAMPAIGN_ID = GREYWATER_CAMPAIGN_ID;
const TOWN_INDEX: Record<string, number> = { village: 1, market: 2, port: 3, industrial: 4 };
/** A fixture place's id: the town's number, then the place's (0 the settlement, 1 the current place, 2… the seed's). */
export const townSeedId = (town: string, n: number) => `7e5e0000-0000-4000-8000-${String((TOWN_INDEX[town] ?? 9) * 100 + n).padStart(12, "0")}`;
const at = new Date(Date.UTC(2026, 11, 1, 9, 0)).toISOString();

/** The town's records: the settlement, the current place, the seeded places. */
export function townSeedLocations(town: FixtureTown, campaignId = TOWN_SEED_1_CAMPAIGN_ID): Location[] {
  const row = (n: number) => ({ id: townSeedId(town.key, n), campaign_id: campaignId, revision: 1, updated_at: at });
  const settlementId = townSeedId(town.key, 0);
  const districtName = (key: string) => town.districts.find((d) => d.key === key)?.name ?? "";
  const settlement: Location = { ...row(0), name: town.name, description: town.line, status: "visited",
    detail: { town: { v: 1, theme: town.theme, size: town.size, districts: town.districts, seed: `fixture:${town.key}` } satisfies SettlementTown } as Location["detail"] };
  const place = (n: number, p: FixtureTown["places"][number], basis: PlaceTown["basis"], order: number): Location => ({
    ...row(n), name: p.name, description: p.line, status: p.status,
    detail: { parentId: settlementId, whereabouts: districtName(p.district),
      town: { v: 1, district: p.district, kind: p.kind, ...(p.near ? { near: p.near } : {}), basis, n: order } satisfies PlaceTown } as Location["detail"],
  });
  return [settlement, place(1, town.current, "current", -1), ...town.places.map((p, i) => place(i + 2, p, "landmark", i))];
}

/** The Greywater campaign with the party in a fixture town's current place, the town's records its only places. */
export function townSeedSnapshot(key: string, language: "en" | "ru" = "en"): { snapshot: CampaignSnapshot; town: FixtureTown; settlementId: string; currentId: string } {
  const town = TOWN_SEED_TOWNS.find((row) => row.key === key) ?? TOWN_SEED_TOWNS[2];
  const base = greywaterSnapshot(language);
  const locations = townSeedLocations(town);
  const snapshot = structuredClone({ ...base, locations, publicState: { ...base.publicState, current_location_id: townSeedId(town.key, 1),
    summary: `The party is at ${town.current.name} in ${town.name}.` } } satisfies CampaignSnapshot);
  return { snapshot, town, settlementId: townSeedId(town.key, 0), currentId: townSeedId(town.key, 1) };
}
