// WORLD_1 Part 3 (docs/stages/WORLD_1.md): the engine's world scale — the sheet's grid as the textures the world
// chain reads, the chain on SHADER_DIET_2's plan with every pass under its bar, the marks by rank, and the one zoom
// world → region → town as numbers. Pure; no browser (scripts/world-1/check.mjs is the headless check).
import test from "node:test";
import assert from "node:assert/strict";
import { expandedSize } from "../scripts/gl-check.mjs";
import { rectView } from "../src/lib/live2d-gl/view.ts";
import { chainPlan, WORLD_PASSES } from "../src/lib/live2d-gl/world-passes.ts";
import { fogProbe, knownField, lensTints, MAX_WORLD_MARKS, realmLabels, TERRAIN_CLASS, WORLD_ART, worldBox, worldFields, worldMarks, worldPicks } from "../src/lib/live2d-gl/world-raster.ts";
import { WORLD_FRAGMENTS } from "../src/lib/live2d-gl/world-shader.ts";
import { clipOf, levelOf, townLot, zoomLayout, zoomOpacity } from "../src/lib/live2d-gl/world-zoom.ts";
import { publicWorld } from "../src/lib/world/sheet-public.ts";
import { isWater, terrainAt } from "../src/lib/world/sheet.ts";
import { syntheticSheet } from "../src/lib/world/synthetic.ts";

const sheet = syntheticSheet("engine-test");
const world = publicWorld(sheet, []);
const ASPECT = { world: WORLD_ART.width / WORLD_ART.height, map: 320 / 192 };
const PANE = { w: 1296, h: 627, dpr: 1 };

test("the world's fields: one texel a cell, the land's kind and realm, the shore, the known world, the lines", () => {
  const fields = worldFields(world), { cols, rows } = world.grid;
  assert.equal(fields.cells.length, cols * rows * 4);
  assert.equal(fields.smooth.length, cols * rows * 4);
  assert.equal(fields.lines.length, WORLD_ART.width * WORLD_ART.height * 4);
  const known = knownField(world);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const at = (r * cols + c) * 4, terrain = terrainAt(world.grid, { c, r });
    assert.equal(fields.cells[at], TERRAIN_CLASS[terrain] * 32);
    assert.equal(fields.smooth[at] > 0, !isWater(terrain), "land is 255, water 0");
    assert.equal(fields.smooth[at + 1], Math.round(known[r * cols + c] * 255));
    if (!isWater(terrain)) assert.equal(fields.smooth[at + 3], 255, "the shore distance is full on land");
  }
  // the party's own cell is known; a river and a road leave their lines
  assert.equal(known[world.party.cell.r * cols + world.party.cell.c], 1);
  let river = 0, road = 0;
  for (let i = 0; i < fields.lines.length; i += 4) { if (fields.lines[i] > 220) river++; if (fields.lines[i + 1] > 220) road++; }
  assert.ok(river > 20, "the rivers are drawn into the lines");
  assert.ok(world.roads.length === 0 || road > 20, "the roads are drawn into the lines");
});

test("the marks by rank: capitals first, each at its cell, a click box never under 22 px; the party's region is a 5:3 box", () => {
  const marks = worldMarks(world);
  assert.ok(marks.length > 0 && marks.length <= MAX_WORLD_MARKS);
  assert.deepEqual(marks.map((row) => row.rank), [...marks.map((row) => row.rank)].sort((a, b) => a - b));
  assert.equal(marks.filter((row) => row.rank === 0).length, world.realms.length, "one capital a realm");
  for (const mark of marks) assert.ok(mark.x > 0 && mark.x < 1 && mark.y > 0 && mark.y < 1);
  const rect = rectView(PANE.w, PANE.h, PANE.dpr, ASPECT.world);
  for (const pick of worldPicks(marks, rect)) assert.ok(pick.width >= 22 && pick.height >= 22);
  const box = worldBox(world);
  assert.ok(Math.abs((box.w * WORLD_ART.width) / (box.h * WORLD_ART.height) - 5 / 3) < 1e-9, "the box has the region map's frame");
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= 1 && box.y + box.h <= 1);
  // every realm is named where it lies; the lenses tint the realms, the land lens faintly
  const labels = realmLabels(world);
  assert.equal(labels.length, world.realms.length);
  for (const label of labels) assert.equal(world.grid.realms[Math.floor(label.y * world.grid.rows)][Math.floor(label.x * world.grid.cols)], label.key.slice("realm:".length));
  assert.ok(lensTints(world, "land").amount < lensTints(world, "realms").amount);
  assert.equal(lensTints(world, "danger").tints.length, 24);
});

test("fog: a place nobody knows leaves its land under the fog; the probe finds a fogged and a known plain", () => {
  const far = [...sheet.places].filter((row) => row.kind === "capital").sort((a, b) => Math.hypot(b.cell.c - sheet.party.cell.c, b.cell.r - sheet.party.cell.r) - Math.hypot(a.cell.c - sheet.party.cell.c, a.cell.r - sheet.party.cell.r))[0];
  const hidden = publicWorld({ ...sheet, places: sheet.places.map((row) => (row === far ? { ...row, known: false } : row)) }, []);
  const at = far.cell.r * world.grid.cols + far.cell.c;
  assert.equal(knownField(world)[at], 1);
  assert.ok(knownField(hidden)[at] < 1, "the land round a rumoured capital is not common knowledge");
  assert.equal(hidden.places.find((row) => row.id === far.id).knowledge, "rumoured");
  assert.equal(worldMarks(hidden).find((row) => row.key === far.id).line, "", "a rumoured place carries no line");
  const probe = fogProbe(hidden), known = knownField(hidden), cell = (spot) => Math.floor(spot.y * hidden.grid.rows) * hidden.grid.cols + Math.floor(spot.x * hidden.grid.cols);
  if (probe.fog) assert.equal(known[cell(probe.fog)], 0);
  if (probe.clear) assert.equal(known[cell(probe.clear)], 1);
});

test("the world chain: SHADER_DIET_2's plan — land kept as the base, realms over it, the marks draw the picture; every pass under the bar", () => {
  assert.deepEqual(WORLD_PASSES.map((row) => row.id), ["world-land", "world-realms", "world-marks"]);
  const plan = chainPlan(WORLD_PASSES);
  assert.deepEqual(plan, [{ target: 0, input: null, base: null, chain: 0 }, { target: 1, input: 0, base: 0, chain: 0 }, { target: null, input: 1, base: 0, chain: 0 }]);
  // a pass never reads the set it draws into
  for (const step of plan) if (step.target !== null) assert.ok(step.input !== step.target && step.base !== step.target);
  assert.equal(WORLD_FRAGMENTS.length, WORLD_PASSES.length);
  // SHADER_DIET_2's bar: 5 917 proxy tokens (its gl-check.mjs's BUDGET_TOKENS); the world's passes stay far below it
  for (const [i, source] of WORLD_FRAGMENTS.entries()) {
    assert.ok(source.startsWith("#version 300 es"));
    const tokens = expandedSize(source).total;
    assert.ok(tokens < 2500, `${WORLD_PASSES[i].id}: ${tokens} proxy tokens`);
  }
});

test("the zoom: 0 the world, 1 the region out of its box, 2 the town out of its lot — each map whole at its level", () => {
  const box = worldBox(world), lot = townLot({ x: 0.72, y: 0.41 });
  const worldFit = rectView(PANE.w, PANE.h, PANE.dpr, ASPECT.world), mapFit = rectView(PANE.w, PANE.h, PANE.dpr, ASPECT.map);
  const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
  const same = (rect, fit) => { near(rect.x, fit.x); near(rect.y, fit.y); near(rect.w, fit.w); near(rect.h, fit.h); };
  const at0 = zoomLayout(PANE, ASPECT, box, lot, 0), at1 = zoomLayout(PANE, ASPECT, box, lot, 1), at2 = zoomLayout(PANE, ASPECT, box, lot, 2);
  same(at0.rects.world, worldFit); same(at1.rects.region, mapFit); same(at2.rects.town, mapFit);
  assert.deepEqual([at0.level, at1.level, at2.level], ["world", "region", "town"]);
  // at every zoom the region stands in the world's box and the town in the region's lot
  let last = 0;
  for (let z = 0; z <= 2.0001; z += 0.125) {
    const { rects } = zoomLayout(PANE, ASPECT, box, lot, z);
    near(rects.region.x, rects.world.x + box.x * rects.world.w, 0.05); near(rects.region.w, box.w * rects.world.w, 0.05);
    near(rects.town.y, rects.region.y + lot.y * rects.region.h, 0.05); near(rects.town.h, lot.h * rects.region.h, 0.05);
    near(rects.region.w / rects.region.h, ASPECT.map, 0.01);
    assert.ok(rects.world.w > last, "the world only grows on the way in");
    last = rects.world.w;
  }
  // one map alone at each level; the next fades in on the way
  assert.deepEqual(zoomOpacity(0), { world: 1, region: 0, town: 0 });
  assert.deepEqual(zoomOpacity(1), { world: 0, region: 1, town: 0 });
  assert.deepEqual(zoomOpacity(2), { world: 0, region: 0, town: 1 });
  assert.ok(zoomOpacity(0.6).world === 1 && zoomOpacity(0.6).region > 0 && zoomOpacity(0.6).region < 1);
  assert.deepEqual([levelOf(0.49), levelOf(0.5), levelOf(1.49), levelOf(1.5)], ["world", "region", "region", "town"]);
  // no town to fall into: the zoom ends at the region
  assert.equal(zoomLayout(PANE, ASPECT, box, null, 2).z, 1);
  // a lot stays inside the region; a map's clip is its own rectangle
  for (const mark of [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0.5, y: 0.02 }]) { const patch = townLot(mark); assert.ok(patch.x >= 0 && patch.y >= 0 && patch.x + patch.w <= 1 + 1e-9 && patch.y + patch.h <= 1 + 1e-9); }
  assert.equal(clipOf(mapFit), `inset(0.0px ${(PANE.w - mapFit.x - mapFit.w).toFixed(1)}px 0.0px ${mapFit.x.toFixed(1)}px)`);
});
