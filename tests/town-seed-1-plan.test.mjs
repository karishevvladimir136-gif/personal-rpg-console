// TOWN_SEED_1 Part 2 (docs/stages/TOWN_SEED_1.md): the street plan with themes — the town planned whole before anything is
// drawn (a ring and a green for a village, a grid for an industrial town, quays, a basin, a railway with sidings and a
// viaduct for a river port), a lot for every seeded place on a street that fits it, and the plan as the record the map
// reads: every stop's cell on it, the walker on its streets, the rulers on its grid. Synthetic fixtures; no I/O.
import test from "node:test";
import assert from "node:assert/strict";
import { cellOfPoint, lotOf, planCounts, planJoined, planPath, planTown, pathPoint, tileAt, TILE, PLAN } from "../src/lib/live2d/engine/town-plan.ts";
import { townPlanInput, townPlanOf } from "../src/lib/live2d/engine/town-plan-records.ts";
import { flipRows, rasterTownPlan } from "../src/lib/live2d/engine/town-plan-raster.ts";
import { engineRegionState } from "../src/lib/live2d/engine/region-state.ts";
import { mapKey } from "../src/lib/live2d/engine/lifecycle.ts";
import { partyPoint, regionPicks } from "../src/lib/live2d-gl/region-renderer.ts";
import { regionPlaceIds } from "../src/lib/live2d/region-prep.ts";
import { townSeedSnapshot, townSeedId } from "../src/lib/ui/preview/town-seed-1-snapshot.ts";
import { TOWN_SEED_TOWNS } from "../src/lib/ui/preview/town-seed-1-towns.ts";

const WALK = new Set([TILE.street, TILE.square, TILE.bridge, TILE.quay, TILE.gate]);
const WET = new Set([TILE.water, TILE.basin]);
const KEYS = ["village", "market", "port", "industrial"];
const planOf = (key) => { const { snapshot, settlementId } = townSeedSnapshot(key); return townPlanOf(snapshot, settlementId); };
const WALLED = { seed: "walled-test", theme: "walled_city", size: "large", water: "river",
  districts: [{ key: "c", name: "Castle Hill", side: "north" }, { key: "m", name: "Cheap", side: "centre" }, { key: "g", name: "Gate Ward", side: "south" }],
  places: [{ id: "k", name: "The Keep", kind: "castle", district: "c", near: null }, { id: "s", name: "Cheapside", kind: "market", district: "m", near: null },
    { id: "g", name: "South Gate", kind: "gate", district: "g", near: null }, { id: "i", name: "The Bell", kind: "inn", district: "m", near: "Cheapside" },
    { id: "t", name: "Minster", kind: "temple", district: "c", near: null }, { id: "b", name: "Barracks", kind: "barracks", district: "g", near: null }] };
const tilesOf = (rect) => { const out = []; for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) out.push(`${x},${y}`); return out; };
const gap = (a, b) => Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
const near = (plan, door, set, reach = 1) => { for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (set.has(tileAt(plan, door.x + dx, door.y + dy))) return true; return false; };

test("TOWN_SEED_1 Part 2: five themes plan whole — every place on its own lot, every door on the streets, every street joined", () => {
  const plans = [...KEYS.map((key) => [key, planOf(key)]), ["walled", planTown(WALLED)]];
  for (const [key, plan] of plans) {
    assert.ok(plan, key);
    assert.equal(plan.tiles.length, PLAN.rows, key);
    assert.ok(plan.tiles.every((row) => row.length === PLAN.cols), key);
    assert.deepEqual(planJoined(plan), { ok: true, cut: [] }, `${key}: every lot's door reaches the square`);
    const places = key === "walled" ? WALLED.places.length : TOWN_SEED_TOWNS.find((row) => row.key === key).places.length + 1;
    assert.equal(plan.lots.length, places, `${key}: a lot for every place, the current one among them`);
    const seen = new Map();
    for (const lot of plan.lots) {
      // the stop is inside its lot, its cell is the rulers' square of that point, its door is on (or beside) a street
      assert.ok(lot.at.x * PLAN.cols >= lot.rect.x && lot.at.x * PLAN.cols <= lot.rect.x + lot.rect.w, `${key} ${lot.name} x`);
      assert.ok(lot.at.y * PLAN.rows >= lot.rect.y && lot.at.y * PLAN.rows <= lot.rect.y + lot.rect.h, `${key} ${lot.name} y`);
      assert.deepEqual(cellOfPoint(lot.at), lot.cell, `${key} ${lot.name}: the cell the rulers read`);
      assert.ok(near(plan, lot.door, WALK), `${key} ${lot.name}: its door is on the streets`);
      for (const tile of tilesOf(lot.rect)) {
        assert.ok(!seen.has(tile), `${key}: ${lot.name} and ${seen.get(tile)} share the tile ${tile}`);
        seen.set(tile, lot.name);
      }
    }
  }
});

test("TOWN_SEED_1 Part 2: the networks by theme — a ring and a green, a square and its streets, quays and a basin with rail and a viaduct, a grid of works", () => {
  const village = planCounts(planOf("village")), market = planCounts(planOf("market")), port = planCounts(planOf("port")), works = planCounts(planOf("industrial")), walled = planCounts(planTown(WALLED));
  assert.ok(village.green >= 80, `the village green: ${village.green}`);
  const v = planOf("village");
  // the ring: the green is closed by streets (every green tile's outward neighbour is green, square or street)
  let open = 0;
  v.tiles.forEach((row, y) => [...row].forEach((c, x) => { if (c !== TILE.green) return; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = tileAt(v, x + dx, y + dy); if (n !== TILE.green && n !== TILE.street && n !== TILE.square && n !== TILE.lot) open++; } }));
  assert.equal(open, 0, "the green is ringed by its street");
  assert.ok(market.square >= 30 && market.street >= 200, `the market square ${market.square}, streets ${market.street}`);
  assert.ok(port.basin >= 60, `the basin: ${port.basin}`);
  assert.ok(port.quay >= 20, `the quays: ${port.quay}`);
  assert.ok(port.rail >= 60, `the railway and its sidings: ${port.rail}`);
  assert.ok(port.viaduct >= 4, `the viaduct: ${port.viaduct}`);
  assert.ok(port.bridge >= 3, `the road bridge: ${port.bridge}`);
  assert.ok(port.water >= 300, `the river and the estuary: ${port.water}`);
  // the grid: many rows and columns that are mostly street
  const ind = planOf("industrial");
  const rows = ind.tiles.filter((row) => [...row].filter((c) => c === TILE.street).length >= 40).length;
  const cols = Array.from({ length: PLAN.cols }, (_, x) => ind.tiles.filter((row) => row[x] === TILE.street).length).filter((n) => n >= 20).length;
  assert.ok(rows >= 4 && cols >= 8, `the industrial grid: ${rows} long streets across, ${cols} down`);
  assert.ok(works.works >= 40 && works.rail >= 60, `works ${works.works}, rail ${works.rail}`);
  assert.ok(walled.wall >= 80 && walled.gate >= 2, `the wall ${walled.wall}, gates ${walled.gate}`);
});

test("TOWN_SEED_1 Part 2: the river port's places stand where they fit — the office by the yard by the basin, the inn on the square, the mines road uphill, the lighthouse on the estuary", () => {
  const { snapshot } = townSeedSnapshot("port");
  const plan = planOf("port");
  const lot = (name) => plan.lots.find((row) => row.name === name);
  const yard = lot("Number Four Yard"), office = lot("The Combine Office"), basin = lot("The Canal Basin"), inn = lot("The Lamp and Anchor"), market = lot("Coal Market");
  const road = lot("The Mines Road"), light = lot("Gull Rock Lighthouse"), bridge = lot("The Iron Bridge");
  assert.ok(gap(office.rect, yard.rect) <= 3, `the office by the yard (${gap(office.rect, yard.rect)} tiles)`);
  assert.ok(gap(yard.rect, basin.rect) <= 6, `the yard by the basin (${gap(yard.rect, basin.rect)} tiles)`);
  assert.ok(tilesOf(basin.rect).filter((t) => { const [x, y] = t.split(",").map(Number); return tileAt(plan, x, y) === TILE.basin; }).length >= 20, "the basin's lot is the basin");
  assert.ok(gap(inn.rect, market.rect) <= 2, `the inn on the market square (${gap(inn.rect, market.rect)} tiles)`);
  assert.ok(road.rect.y <= 2, `the mines road leaves the town at its top (uphill): y ${road.rect.y}`);
  assert.ok(near(plan, { x: Math.floor(light.at.x * PLAN.cols), y: Math.floor(light.at.y * PLAN.rows) }, WET, 2), "the lighthouse stands in the water");
  assert.ok(tilesOf(bridge.rect).some((t) => { const [x, y] = t.split(",").map(Number); return tileAt(plan, x, y) === TILE.bridge; }), "the bridge's lot is the bridge");
  // every place of the seed is on the plan, by its record
  for (const row of snapshot.locations.filter((place) => place.detail?.parentId)) assert.ok(lotOf(plan, row.id), row.name);
});

test("TOWN_SEED_1 Part 2: the plan is stable — the same records give the same plan, and a place added later never moves an earlier one", () => {
  const { snapshot, settlementId } = townSeedSnapshot("port");
  const before = townPlanOf(snapshot, settlementId);
  const shuffled = { ...snapshot, locations: [...snapshot.locations].reverse() };
  assert.deepEqual(planTown(townPlanInput(shuffled, settlementId)), before, "the records' order does not matter");
  // the DM adds a place later, without the seed's detail: it takes a lot after the seed's, the others stay
  const added = { ...snapshot, locations: [...snapshot.locations, { id: townSeedId("port", 40), campaign_id: snapshot.campaign.id, revision: 1, updated_at: snapshot.locations[0].updated_at,
    name: "The Pilot House", description: "", status: "known", detail: { parentId: settlementId, whereabouts: "on The Quays" } }] };
  const input = townPlanInput(added, settlementId);
  assert.equal(input.places.at(-1).name, "The Pilot House", "a later place comes after the seed's");
  assert.equal(input.places.at(-1).district, "q", "its district from its whereabouts");
  assert.equal(input.places.at(-1).kind, "house", "its kind from its name");
  const after = planTown(input);
  for (const lot of before.lots) assert.deepEqual(lotOf(after, lot.placeId), lot, `${lot.name} keeps its lot`);
  assert.deepEqual(after.tiles.filter((_, y) => y < 0), []);
  assert.ok(lotOf(after, townSeedId("port", 40)), "the new place has a lot too");
  // not a seeded settlement: no plan
  assert.equal(townPlanOf(snapshot, townSeedId("port", 1)), null);
});

test("TOWN_SEED_1 Part 2: the Town tab's map is the plan — stops on their lots, «heard of» and «named», the hero on the yard, the walker on the streets", () => {
  const { snapshot, settlementId, currentId } = townSeedSnapshot("port");
  const state = engineRegionState({ snapshot, placements: [], prep: null, scale: "town", anchorId: settlementId, language: "en" });
  assert.ok(state.plan, "the state carries the plan");
  for (const mark of state.marks.filter((row) => !row.way)) {
    const lot = lotOf(state.plan, mark.locationId);
    assert.deepEqual({ x: mark.x, y: mark.y }, lot.at, `${mark.name} stands on its lot`);
    assert.equal(mark.approximate, false);
  }
  assert.equal(state.marks.filter((row) => row.seeded === "heard_of").length, 8, "the eight places of the seed are heard of");
  assert.equal(state.marks.find((row) => row.locationId === currentId).seeded, undefined, "the yard is visited");
  assert.equal(state.party.at, currentId);
  assert.deepEqual(partyPoint(state), lotOf(state.plan, currentId).at, "the hero stands on the yard's stop");
  // the stops' picks are centred on the lots (the hover's square is the lot's)
  const rect = { width: 1600, height: 960, dpr: 1, x: 0, y: 0, w: 1600, h: 960 };
  for (const pick of regionPicks(state, rect)) {
    const lot = lotOf(state.plan, pick.key);
    if (!lot) continue;
    assert.deepEqual(cellOfPoint({ x: (pick.left + pick.width / 2) / rect.w, y: (pick.top + pick.height / 2) / rect.h }), lot.cell, `${lot.name}'s pick is on its cell`);
  }
  // a name lights a place as «named»
  const lighthouse = snapshot.locations.find((row) => row.name === "Gull Rock Lighthouse");
  const named = { ...snapshot, locations: snapshot.locations.map((row) => (row.id === lighthouse.id ? { ...row, status: "known" } : row)) };
  const after = engineRegionState({ snapshot: named, placements: [], prep: null, scale: "town", anchorId: settlementId, language: "en" });
  assert.equal(after.marks.find((row) => row.locationId === lighthouse.id).seeded, "named");
  assert.deepEqual(after.plan, state.plan, "a name moves nothing on the plan");
  // the walk to the lighthouse: from the square along the streets
  const path = planPath(state.plan, null, lighthouse.id);
  assert.ok(path && path.length > 10);
  for (let i = 1; i < path.length; i++) assert.equal(Math.abs(path[i].x - path[i - 1].x) + Math.abs(path[i].y - path[i - 1].y), 1, "a step at a time");
  for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const walking = engineRegionState({ snapshot, placements: [], prep: null, scale: "town", anchorId: settlementId, language: "en", travel: { fromId: settlementId, toId: lighthouse.id, progress: share } });
    const at = partyPoint(walking);
    assert.ok(WALK.has(tileAt(walking.plan, Math.floor(at.x * PLAN.cols), Math.floor(at.y * PLAN.rows))), `the walker on a street at ${share}`);
  }
  assert.deepEqual(pathPoint(state.plan, path, 0), { x: (state.plan.square.x + 0.5) / PLAN.cols, y: (state.plan.square.y + 0.5) / PLAN.rows });
  // in the settlement itself the hero stands on its square
  const inTown = { ...snapshot, publicState: { ...snapshot.publicState, current_location_id: settlementId } };
  const square = engineRegionState({ snapshot: inTown, placements: [], prep: null, scale: "town", anchorId: settlementId, language: "en" });
  assert.equal(tileAt(square.plan, Math.floor(partyPoint(square).x * PLAN.cols), Math.floor(partyPoint(square).y * PLAN.rows)), TILE.square);
});

test("TOWN_SEED_1 Part 2: a planned town is painted by its plan — the heard-of places stay out of the paid region prep, and the painting's key is the plan's", () => {
  const { snapshot, settlementId, currentId } = townSeedSnapshot("port");
  const ids = regionPlaceIds(snapshot, [settlementId]);
  assert.deepEqual(new Set(ids), new Set([settlementId, currentId]), "the region prep is asked for the settlement and the yard only");
  const lighthouse = snapshot.locations.find((row) => row.name === "Gull Rock Lighthouse");
  const named = { ...snapshot, locations: snapshot.locations.map((row) => (row.id === lighthouse.id ? { ...row, status: "known" } : row)) };
  assert.ok(regionPlaceIds(named, [settlementId]).includes(lighthouse.id), "once named it joins");
  const state = engineRegionState({ snapshot, placements: [], prep: null, scale: "town", anchorId: settlementId, language: "en" });
  const key = mapKey(state);
  assert.equal(mapKey({ ...state, marks: state.marks.map((row) => ({ ...row, placeKind: "inn" })) }), key, "a stop's kind never repaints the plan");
  const added = { ...snapshot, locations: [...snapshot.locations, { id: townSeedId("port", 41), campaign_id: snapshot.campaign.id, revision: 1, updated_at: snapshot.locations[0].updated_at,
    name: "The Ropewalk", description: "", status: "known", detail: { parentId: settlementId } }] };
  assert.notEqual(mapKey(engineRegionState({ snapshot: added, placements: [], prep: null, scale: "town", anchorId: settlementId, language: "en" })), key, "a new lot is a new plan");
});

test("TOWN_SEED_1 Part 2: the plan's picture — the map art's size, rows flipped for GL, the painter's sketch without a stop", () => {
  const plan = planOf("village");
  const map = rasterTownPlan(plan, { px: 4, marks: [{ x: 0.5, y: 0.5, ring: 1 }], party: { x: 0.4, y: 0.4 } });
  assert.deepEqual([map.width, map.height, map.data.length], [320, 192, 320 * 192 * 4]);
  const flipped = flipRows(map);
  assert.deepEqual([...flipped.subarray(0, 4)], [...map.data.subarray((191 * 320) * 4, (191 * 320) * 4 + 4)]);
  const big = rasterTownPlan(plan, { px: 16, style: "sketch" });
  assert.deepEqual([big.width, big.height], [1280, 768]);
  const over = rasterTownPlan(plan, { px: 4, marks: [{ x: 0.5, y: 0.5 }], overlayOnly: true });
  assert.equal(over.data[3], 0, "the layer over a painting is clear but for the stops");
  assert.ok(over.data.some((value, i) => i % 4 === 3 && value > 0), "and the stops are on it");
});
