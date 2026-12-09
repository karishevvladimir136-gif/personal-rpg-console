// WORLD_1: the player's side of the world sheet. The sheet is the DM's design; what the map page, the settings panel
// and any client may read is this projection — the geography, the realms as everyone knows them, the places with
// what is commonly known or only rumoured, the disputes the owner must see. A realm's fears and a rumoured place's
// line stay with the DM (digest.ts pages, read by tool). Built server-side; the full sheet never leaves the server.
import { placeId, type WorldCoverage, type WorldDispute, type WorldPlaceKind, type WorldSheet } from "./sheet.ts";

/** A Location record of the campaign that carries a sheet place's name: the place is that record from then on. */
export type WorldLink = { name: string; locationId: string; status: "known" | "visited" | "rumored" };
export type PublicPlace = { id: string; name: string; kind: WorldPlaceKind; realmId: string | null; cell: { c: number; r: number };
  /** One line, only for a place everyone knows of. */
  line: string; knowledge: "known" | "visited" | "rumoured"; locationId: string | null; origin: "pack" | "invented" };
export type PublicWorld = {
  version: 1; name: string; summary: string; language: "en" | "ru"; seed: string;
  grid: WorldSheet["grid"];
  realms: { id: string; name: string; capital: string; people: string; faith: string; living: string; knownFor: string; peril: WorldSheet["realms"][number]["peril"]; origin: "pack" | "invented" }[];
  places: PublicPlace[];
  rivers: { name: string; path: { c: number; r: number }[] }[];
  roads: { from: string; to: string; name: string; sea: boolean; path: { c: number; r: number }[] }[];
  powers: { name: string; domain: string }[];
  legends: { title: string }[];
  party: WorldSheet["party"];
  disputes: WorldDispute[];
  coverage: WorldCoverage;
  source: WorldSheet["source"]["kind"];
};

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export function publicWorld(sheet: WorldSheet, links: readonly WorldLink[]): PublicWorld {
  const places: PublicPlace[] = sheet.places.map((place) => {
    const link = links.find((row) => same(row.name, place.name)) ?? null;
    const knowledge: PublicPlace["knowledge"] = link ? (link.status === "rumored" ? (place.known ? "known" : "rumoured") : link.status) : place.known ? "known" : "rumoured";
    return { id: place.id, name: place.name, kind: place.kind, realmId: place.realmId, cell: place.cell, line: knowledge === "rumoured" ? "" : place.line, knowledge, locationId: link?.locationId ?? null, origin: place.origin };
  });
  const shown = new Set(places.filter((place) => place.knowledge !== "rumoured").map((place) => place.id));
  return {
    version: 1, name: sheet.name, summary: sheet.summary, language: sheet.language, seed: sheet.seed, grid: sheet.grid,
    realms: sheet.realms.map(({ id, name, capital, people, faith, living, knownFor, peril, origin }) => ({ id, name, capital, people, faith, living, knownFor, peril, origin })),
    places,
    rivers: sheet.rivers.map(({ name, path }) => ({ name, path })),
    // a road everyone knows runs between places everyone knows
    roads: sheet.roads.filter((road) => shown.has(road.from) && shown.has(road.to)).map(({ from, to, name, sea, path }) => ({ from, to, name, sea, path })),
    powers: sheet.powers.map(({ name, domain }) => ({ name, domain })),
    legends: sheet.legends.map(({ title }) => ({ title })),
    party: sheet.party, disputes: sheet.disputes, coverage: sheet.coverage, source: sheet.source.kind,
  };
}

/** The sheet places a campaign's Location records already carry, by name. */
export function worldLinks(locations: readonly { id: string; name: string; status: string }[], sheet: Pick<WorldSheet, "places">): WorldLink[] {
  return sheet.places.flatMap((place) => {
    const row = locations.find((location) => same(location.name, place.name) && ["known", "visited", "rumored"].includes(location.status));
    return row ? [{ name: place.name, locationId: row.id, status: row.status as WorldLink["status"] }] : [];
  });
}
export { placeId };

/** What the client reads of the world: where the build stands and the public projection of the sheet. */
export type WorldView = {
  campaignId: string; status: "none" | "building" | "ready" | "failed"; version: number; sheetVersion: number; startedAt: string | null; updatedAt: string | null;
  /** The last build's outcome in numbers and, when it failed, the points that did not hold (they are about the map, not the story). */
  job: { ms: number | null; costUsdMicros: number | null; model: string | null; error: string | null; issues: string[]; standIn: boolean };
  world: PublicWorld | null;
};
