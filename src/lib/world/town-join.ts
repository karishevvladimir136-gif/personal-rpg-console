// PLAY_4_LANDING_1 Part 1 item 3 — the join of WORLD_1 with TOWN_SEED_1. A capital or a town on the world sheet that the
// party heads for (the world map's click writes «We go to …»; the DM records the place under the same name, as the
// digest asks, and moves the party there) is a settlement: on first entry it gets TOWN_SEED_1's seed as any settlement
// does. The seed's request for that place says what the world's map says of it — in public words only (its kind, its
// realm, the line everyone knows; never a rumoured place's line, never a realm's fears) — so the cheap model seeds the
// place itself as the settlement. A sheet settlement read as «not a settlement» is not marked as such: the reading is
// taken for a miss and asked again on the next turn. Pure, but for the provider it wraps.
import type { PublicWorld } from "./sheet-public.ts";
import type { TownSeedProvider, TownSeedRequest } from "../gameplay/dm-loop/town-seed.ts";

const key = (name: string) => name.trim().toLocaleLowerCase().replace(/\s+/g, " ").replace(/^(the|a|an)\s+/u, "");

/** The sheet's settlement (a capital or a town) a recorded place's name names, or null. */
export function worldSettlementNamed(world: Pick<PublicWorld, "places"> | null, name: string): PublicWorld["places"][number] | null {
  if (!world || !name.trim()) return null;
  return world.places.find((place) => (place.kind === "capital" || place.kind === "town") && key(place.name) === key(name)) ?? null;
}

/** One sentence on what the world's map says of a settlement, in the campaign's language. */
export function worldSettlementLine(world: Pick<PublicWorld, "places" | "realms">, place: PublicWorld["places"][number], language: "ru" | "en"): string {
  const realm = world.realms.find((row) => row.id === place.realmId) ?? null;
  const known = place.knowledge !== "rumoured" && place.line ? ` ${place.line}` : "";
  if (language === "ru") {
    const what = place.kind === "capital" ? `столица${realm ? ` державы ${realm.name}` : ""}, город` : `город${realm ? ` державы ${realm.name}` : ""}`;
    return `На карте мира это ${place.name} — ${what}; поселение — это само это место.${known}`;
  }
  const what = place.kind === "capital" ? `the capital${realm ? ` of ${realm.name}` : ""}, a city` : `a town${realm ? ` of ${realm.name}` : ""}`;
  return `On the world's map this is ${place.name}, ${what}; the settlement is this place itself.${known}`;
}

const add = (description: string, line: string) => (description.trim() ? `${description.trim()} ${line}` : line).slice(0, 900);

/** The seed's request with what the world's map says of the place the party is in and of its parents (unchanged when the
 * campaign has no sheet, or the places are not its settlements). `hinted`: the place itself is a sheet settlement. */
export function withWorldSettlement(request: TownSeedRequest, world: Pick<PublicWorld, "places" | "realms"> | null): { request: TownSeedRequest; hinted: boolean } {
  if (!world) return { request, hinted: false };
  const own = worldSettlementNamed(world, request.current.name);
  const parents = request.parents.map((row) => {
    const place = worldSettlementNamed(world, row.name);
    return place ? { ...row, description: add(row.description, worldSettlementLine(world, place, request.language)) } : row;
  });
  const current = own ? { ...request.current, description: add(request.current.description, worldSettlementLine(world, own, request.language)) } : request.current;
  return { request: { ...request, current, parents }, hinted: !!own };
}

/** The town seed's provider with the world's settlements joined: the request carries the map's words; an answer for a
 * sheet settlement that names it as «new» under its own name is the place itself («current»); an answer that it is no
 * settlement is a miss (no seed, an error), so the place is not marked and is read again on the next turn. The world is
 * read only when a seed is asked for; a failed read seeds as before. */
export function withWorldPlaces(provider: TownSeedProvider, readWorld: () => Promise<Pick<PublicWorld, "places" | "realms"> | null>): TownSeedProvider {
  return async (request) => {
    const world = await readWorld().catch(() => null);
    const joined = withWorldSettlement(request, world);
    const answer = await provider(joined.request);
    if (!joined.hinted || !answer.seed) return answer;
    const settlement = answer.seed.settlement;
    if (!settlement) return { ...answer, seed: null, error: "world_settlement_not_read" };
    if (settlement.is !== "current" && key(settlement.name) === key(request.current.name))
      return { ...answer, seed: { ...answer.seed, settlement: { ...settlement, is: "current" }, current: null } };
    return answer;
  };
}
