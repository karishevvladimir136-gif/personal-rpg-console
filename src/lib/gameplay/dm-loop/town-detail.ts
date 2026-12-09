// TOWN_SEED_1 (docs/stages/TOWN_SEED_1.md): what the town seed writes in a place's `detail.town`, and the pure readers the
// map, the journal and the Codex share. No imports: safe for client code.
import type { CampaignSnapshot, Location } from "../../persistence/contracts.ts";

export const TOWN_THEMES = ["village", "market_town", "river_port", "industrial_town", "walled_city"] as const;
export type TownTheme = typeof TOWN_THEMES[number];
export const TOWN_SIZES = ["hamlet", "small", "medium", "large"] as const;
export type TownSize = typeof TOWN_SIZES[number];
/** Where a district lies; the street plan (town-plan.ts) puts it there. */
export const TOWN_SIDES = ["centre", "north", "south", "east", "west", "riverside", "uphill", "outskirts"] as const;
export type TownSide = typeof TOWN_SIDES[number];
/** What a seeded place is, for its lot on the plan (the inn on the square, the office by the yard by the basin). */
export const PLACE_KINDS = [
  "square", "market", "inn", "temple", "hall", "guild", "office", "bank", "yard", "basin", "quay", "dock", "warehouse",
  "bridge", "viaduct", "lighthouse", "gate", "road", "mill", "mine", "station", "manor", "castle", "barracks", "workshop", "works",
  "smithy", "park", "tower", "school", "hospital", "prison", "shop", "house", "building",
] as const;
export type PlaceKind = typeof PLACE_KINDS[number];

export type TownDistrict = { key: string; name: string; side: TownSide };
/** `detail.town` of a settlement. */
export type SettlementTown = { v: 1; theme: TownTheme; size: TownSize; districts: TownDistrict[]; seed: string };
/** `detail.town` of a place in a seeded settlement; `basis` says why the hero may know it. */
export type PlaceTown = { v: 1; district: string; kind: PlaceKind; near?: string; basis: "landmark" | "story" | "current";
  /** The place's turn in the plan's lots (the seed's order; a later place comes after): a lot taken is never moved. */
  n?: number };
/** `detail.town` of a place the seed read and found outside any settlement (never asked again). */
export type NoTown = { v: 1; none: true; seed: string };
export type TownDetail = SettlementTown | PlaceTown | NoTown;

export type SeedPlace = { name: string; line: string; district: string; kind: PlaceKind; near: string; basis: "landmark" | "story" };
export type TownSeed = {
  settlement: { name: string; is: "current" | "parent" | "new"; line: string; theme: TownTheme; size: TownSize; districts: TownDistrict[] } | null;
  current: { district: string; kind: PlaceKind } | null;
  places: SeedPlace[];
};

export const SEED_MIN_PLACES = 6;
export const SEED_MAX_PLACES = 10;

export const townOf = (location: Pick<Location, "detail"> | undefined | null): TownDetail | null => {
  const town = (location?.detail as { town?: unknown } | undefined)?.town;
  return town && typeof town === "object" && (town as { v?: unknown }).v === 1 ? town as TownDetail : null;
};
export const isSettlement = (town: TownDetail | null): town is SettlementTown => !!town && "theme" in town;
export const isSeededPlace = (town: TownDetail | null): town is PlaceTown => !!town && "district" in town;
export const parentOf = (location: Location | undefined) => (location?.detail as { parentId?: unknown } | undefined)?.parentId;

/** The place the hero stands in and its parents (nearest first), from the records. */
export function placeChain(snapshot: Pick<CampaignSnapshot, "locations" | "publicState">): Location[] {
  const byId = new Map(snapshot.locations.map((row) => [row.id, row]));
  const chain: Location[] = [];
  let at = byId.get(snapshot.publicState.current_location_id ?? "");
  while (at && chain.length < 5 && !chain.includes(at)) {
    chain.push(at);
    const parent = parentOf(at);
    at = typeof parent === "string" ? byId.get(parent) : undefined;
  }
  return chain;
}


/** What the hero knows of a place, in the seed's words: «heard of» (a seeded place nobody has named in play yet),
 * «named» (a seeded place the story named), visited, or known / a rumour for any other place. */
export type PlaceKnowledge = "heard_of" | "named" | "visited" | "known" | "rumour";
export function placeKnowledge(location: Pick<Location, "status" | "detail">): PlaceKnowledge {
  if (location.status === "visited") return "visited";
  const seeded = isSeededPlace(townOf(location));
  if (location.status === "rumored") return seeded ? "heard_of" : "rumour";
  return seeded ? "named" : "known";
}

/** The seeded settlement the hero stands in (the nearest in the place's chain), or null. */
export function currentSettlement(snapshot: Pick<CampaignSnapshot, "locations" | "publicState">): (Location & { town: SettlementTown }) | null {
  for (const row of placeChain(snapshot)) {
    const town = townOf(row);
    if (isSettlement(town)) return { ...row, town };
  }
  return null;
}

const KIND_WORDS: [PlaceKind, RegExp][] = [
  ["lighthouse", /lighthouse|light ?house|маяк/u], ["inn", /\b(inn|tavern|alehouse|pub|hostel|lodging)|трактир|таверн|корчм|постоял/u],
  ["temple", /chapel|church|temple|shrine|abbey|cathedral|bethel|часовн|церк|храм|собор|монастыр/u], ["viaduct", /viaduct|виадук/u], ["bridge", /bridge|мост/u],
  ["market", /market|exchange|bazaar|рынок|базар|ярмар/u], ["square", /square|plaza|green|площад/u], ["basin", /basin|harbour|harbor|бассейн|гавань/u],
  ["quay", /quay|wharf|pier|jetty|пристан|причал|набережн/u], ["dock", /dock|slip|верф|док/u], ["warehouse", /warehouse|store ?house|склад|амбар/u],
  ["office", /office|counting|контор|бюро|управлени/u], ["station", /station|halt|вокзал|станци/u], ["gate", /gate|ворот/u],
  ["road", /\b(road|track|lane out|way to)|дорог|тракт/u], ["mill", /mill|мельниц/u], ["mine", /\b(mine|pit|colliery)|шахт|рудник/u],
  ["guild", /guild|union|гильди|цех/u], ["hall", /\bhall\b|institute|ратуш|зал/u], ["bank", /bank|банк/u], ["school", /school|academy|школ|училищ/u],
  ["hospital", /hospital|infirmary|больниц|госпитал/u], ["prison", /prison|gaol|jail|тюрьм|острог/u], ["barracks", /barracks|garrison|казарм/u],
  ["works", /works|foundry|factory|furnace|завод|фабрик|литейн/u], ["smithy", /smithy|forge|кузн/u], ["workshop", /workshop|tannery|мастерск|кожевн/u],
  ["castle", /castle|keep|citadel|замок|крепост|кремл/u], ["manor", /manor|hall house|усадьб|поместь/u], ["tower", /tower|башн/u],
  ["park", /park|garden|сад|парк/u], ["yard", /\byard|staithe|двор/u], ["shop", /shop|store|лавк|магазин/u], ["house", /house|lodgings|cottage|дом|изба/u],
];
/** Whether one word of a name is a kind word («Lighthouse», «Inn», «Bridge», «рынок»…). */
export const isKindWord = (word: string): boolean => KIND_WORDS.some(([, words]) => words.test(word.toLocaleLowerCase()));
/** A place's kind from its name (a place the DM added without the seed): the first word that names a kind; else a building. */
export function kindFromName(name: string): PlaceKind {
  const lower = name.toLocaleLowerCase();
  return KIND_WORDS.find(([, words]) => words.test(lower))?.[0] ?? "building";
}
/** A place's district from its whereabouts in words: the district whose name it says; else the settlement's first. */
export function districtFromWords(town: SettlementTown, words: string | null | undefined): string {
  const lower = (words ?? "").toLocaleLowerCase();
  return town.districts.find((d) => lower && lower.includes(d.name.toLocaleLowerCase()))?.key
    ?? town.districts.find((d) => d.side === "centre")?.key ?? town.districts[0]?.key ?? "a";
}
