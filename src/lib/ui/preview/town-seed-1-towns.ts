// TOWN_SEED_1 Part 2: four synthetic settlements, one to each of four themes, as the town seed would write them — a
// village, a market town, a river port shaped like the owner's Marrowgate (a basin, quays, a company yard, a lighthouse
// on the estuary rock, the mines road uphill; no names or text of the owner's), and an industrial town. Nothing here
// comes from any existing game or map. Used by the plan's tests, the Town tab preview and the painting check.
import type { PlaceKind, TownDistrict, TownSize, TownTheme } from "../../gameplay/dm-loop/town-detail.ts";

export type FixturePlace = { name: string; line: string; kind: PlaceKind; district: string; near?: string;
  status: "rumored" | "known" | "visited" };
export type FixtureTown = { key: string; name: string; line: string; theme: TownTheme; size: TownSize; districts: TownDistrict[];
  /** The place the hero stands in (visited; its kind and district from the seed's `current`). */
  current: FixturePlace; places: FixturePlace[] };

export const TOWN_SEED_TOWNS: FixtureTown[] = [
  {
    key: "village", name: "Hobb's Green", line: "A ring of cottages round a green, a mill on the brook.", theme: "village", size: "small",
    districts: [{ key: "g", name: "The Green", side: "centre" }, { key: "m", name: "Mill Lane", side: "west" }, { key: "c", name: "Church End", side: "north" }],
    current: { name: "The Plough", line: "The village alehouse by the green.", kind: "inn", district: "g", status: "visited" },
    places: [
      { name: "The Green", line: "Grass, a pump and the maypole.", kind: "square", district: "g", status: "rumored" },
      { name: "St Ebba's Chapel", line: "A squat stone chapel with a lychgate.", kind: "temple", district: "c", status: "rumored" },
      { name: "Hobb's Mill", line: "The undershot mill on the brook.", kind: "mill", district: "m", status: "rumored" },
      { name: "The Smithy", line: "Hammer-ring from dawn.", kind: "smithy", district: "g", near: "The Green", status: "rumored" },
      { name: "Brook Bridge", line: "A plank bridge over the brook.", kind: "bridge", district: "m", status: "rumored" },
      { name: "The Moor Track", line: "Leaves north over the common.", kind: "road", district: "c", status: "rumored" },
    ],
  },
  {
    key: "market", name: "Kettleby", line: "A wool market town on the old north road.", theme: "market_town", size: "medium",
    districts: [{ key: "m", name: "Market Ward", side: "centre" }, { key: "t", name: "Tanners' Row", side: "east" }, { key: "a", name: "Abbey Side", side: "north" },
      { key: "b", name: "Bridge End", side: "south" }],
    current: { name: "The Wheatsheaf", line: "The coaching inn on the market square.", kind: "inn", district: "m", status: "visited" },
    places: [
      { name: "Market Square", line: "Wool fair on Thursdays.", kind: "market", district: "m", status: "rumored" },
      { name: "The Guildhall", line: "Half-timbered, with the clothiers' arms.", kind: "guild", district: "m", near: "Market Square", status: "rumored" },
      { name: "Kettleby Abbey", line: "Half a ruin, half the parish church.", kind: "temple", district: "a", status: "rumored" },
      { name: "The Tannery", line: "You smell it before you see it.", kind: "workshop", district: "t", status: "rumored" },
      { name: "Corn Exchange", line: "A new hall with a clock.", kind: "hall", district: "m", status: "rumored" },
      { name: "Wool Bridge", line: "Three arches over the Kettle.", kind: "bridge", district: "b", status: "rumored" },
      { name: "The North Road", line: "The coaching road north.", kind: "road", district: "a", status: "rumored" },
    ],
  },
  {
    key: "port", name: "Ironmouth Basin", line: "A coal-and-canal port where the Iron river meets the estuary.", theme: "river_port", size: "medium",
    districts: [{ key: "q", name: "The Quays", side: "riverside" }, { key: "y", name: "Yard Row", side: "west" }, { key: "m", name: "Market Ward", side: "centre" },
      { key: "h", name: "Chapel Hill", side: "uphill" }],
    current: { name: "Number Four Yard", line: "Coal dust over the cranes and the crew board.", kind: "yard", district: "y", status: "visited" },
    places: [
      { name: "The Combine Office", line: "Where the coal combine pays its crews.", kind: "office", district: "y", near: "Number Four Yard", status: "rumored" },
      { name: "The Canal Basin", line: "The black water where the barges turn.", kind: "basin", district: "q", status: "rumored" },
      { name: "Gull Rock Lighthouse", line: "Its beam turns over the estuary every night.", kind: "lighthouse", district: "q", status: "rumored" },
      { name: "The Iron Bridge", line: "The only road bridge over the river.", kind: "bridge", district: "m", status: "rumored" },
      { name: "The Lamp and Anchor", line: "The bargemen's inn on the market square.", kind: "inn", district: "m", near: "Coal Market", status: "rumored" },
      { name: "Coal Market", line: "Weighbridges and stalls under a tin roof.", kind: "market", district: "m", status: "rumored" },
      { name: "Bargemen's Guild Hall", line: "Where crews are sworn and fines are paid.", kind: "guild", district: "q", near: "The Canal Basin", status: "rumored" },
      { name: "The Mines Road", line: "Leaves uphill past the chapel for the pits.", kind: "road", district: "h", status: "rumored" },
    ],
  },
  {
    key: "industrial", name: "Cindersby", line: "Furnaces, terraces and a railway that never sleeps.", theme: "industrial_town", size: "large",
    districts: [{ key: "f", name: "Furnace Row", side: "south" }, { key: "t", name: "The Terraces", side: "north" }, { key: "s", name: "Station Quarter", side: "east" },
      { key: "c", name: "Town Centre", side: "centre" }],
    current: { name: "Pit Lane Lodgings", line: "A boarding house for shift men.", kind: "house", district: "t", status: "visited" },
    places: [
      { name: "Cindersby Ironworks", line: "Three blast furnaces, lit day and night.", kind: "works", district: "f", status: "rumored" },
      { name: "Cindersby Station", line: "Two platforms and a coal stage.", kind: "station", district: "s", status: "rumored" },
      { name: "The Company Office", line: "Where the ironmaster's clerks keep the books.", kind: "office", district: "c", near: "Cindersby Ironworks", status: "rumored" },
      { name: "Miners' Institute", line: "Reading room, band room, union room.", kind: "hall", district: "c", status: "rumored" },
      { name: "The Red Lion", line: "Shift-change pub on the square.", kind: "inn", district: "c", status: "rumored" },
      { name: "Bethel Chapel", line: "Plain brick, packed on Sundays.", kind: "temple", district: "t", status: "rumored" },
      { name: "The Coal Staithes", line: "Where the wagons tip into the barges.", kind: "yard", district: "f", status: "rumored" },
      { name: "Pit Road", line: "Out east to the colliery.", kind: "road", district: "s", status: "rumored" },
    ],
  },
];
