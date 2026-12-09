// PLAY_4_LANDING_1 Part 3: the town painting's water check reads water by hue — a tile's blue lean (its blue above the
// mean of its red and green, at a cyan-to-blue hue) against the plan's water mask — not by darkness. Synthetic paintings
// made from the plan's own tiles: a muted, Seedream-like palette (grey-blue water beside slate roofs and grey cobbles, the
// case the nearer-mean score failed) passes; water painted as mud or as fields fails; the whole picture darker or lighter
// scores the same; the app's painter gate reads the same check. $0, no model.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TOWN_SEED_TOWNS } from "../src/lib/ui/preview/town-seed-1-towns.ts";
import { townSeedSnapshot } from "../src/lib/ui/preview/town-seed-1-snapshot.ts";
import { townPlanOf } from "../src/lib/live2d/engine/town-plan-records.ts";
import { TILE } from "../src/lib/live2d/engine/town-plan.ts";
import { blueLean, driftReason, planDrift, waterTiles, WATER_HUE } from "../src/lib/live2d/engine/town-plan-drift.ts";

const planOf = (key) => { const { snapshot, settlementId } = townSeedSnapshot(key); return townPlanOf(snapshot, settlementId); };
const ROOF = new Set([TILE.block, TILE.lot, TILE.works]), FIELD = new Set([TILE.field, TILE.hill, TILE.green]);
/** A 1280 × 768 painting of the plan, one flat colour a tile by its kind (the plan's lots keep their edges for the stops). */
function painted(plan, colours, scale = 1) {
  const W = plan.cols * 16, H = plan.rows * 16, data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = plan.tiles[Math.floor(y / 16)][Math.floor(x / 16)], o = (y * W + x) * 4;
    const c = t === TILE.water || t === TILE.basin ? colours.water : ROOF.has(t) ? colours.roof : FIELD.has(t) ? colours.field : colours.other;
    // a roof's edge a shade darker, so a lot's shape is there to find
    const edge = ROOF.has(t) && (x % 16 === 0 || y % 16 === 0) ? 0.8 : 1;
    data[o] = c[0] * edge * scale; data[o + 1] = c[1] * edge * scale; data[o + 2] = c[2] * edge * scale; data[o + 3] = 255;
  }
  return { width: W, height: H, data };
}
// the Seedream port's tile colours, as measured (water lean 11–16 at hue 210–219; slate roofs and cobbles ≤ 4)
const MUTED = { water: [96, 104, 116], roof: [78, 80, 82], other: [104, 104, 103], field: [95, 92, 80] };

test("PLAY_4_LANDING_1 Part 3: a muted painting — grey-blue water beside slate roofs and grey cobbles — keeps its water (the nearer-mean score read the cobbles as water)", () => {
  for (const key of ["port", "village", "market"]) {
    const plan = planOf(key), water = planDrift(plan, painted(plan, MUTED)).water;
    assert.ok(water.iou >= 0.99 && water.kept === 1 && water.extra === 0, `${key}: ${JSON.stringify(water)}`);
    assert.equal(water.lean, blueLean(MUTED.water));
  }
  // the old score, worked by hand on the port: the cobbles are nearer the water's mean colour than the land's
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), land = [93.5, 91.6, 85];
  assert.ok(d(MUTED.other, MUTED.water) < d(MUTED.other, land), "by colour distance the cobbles read as water");
});

test("PLAY_4_LANDING_1 Part 3: water painted as mud or as fields is lost, whatever its darkness; the whole picture darker or lighter scores the same", () => {
  const plan = planOf("port");
  for (const [what, water] of [["dark mud", [60, 50, 40]], ["fields", MUTED.field], ["grey", [104, 104, 104]], ["purple", [120, 70, 130]]]) {
    const drift = planDrift(plan, painted(plan, { ...MUTED, water }));
    assert.ok(drift.water.iou < 0.1 && !drift.pass, `${what}: ${JSON.stringify(drift.water)}`);
    assert.match(driftReason(drift), /water IoU 0(\.\d+)? < 0\.6/);
  }
  // teal water is water; a darker or lighter picture has the same water
  assert.ok(planDrift(plan, painted(plan, { ...MUTED, water: [70, 150, 150] })).water.iou >= 0.99);
  for (const scale of [0.6, 1.5]) assert.ok(planDrift(plan, painted(plan, MUTED, scale)).water.iou >= 0.99, `×${scale}`);
});

test("PLAY_4_LANDING_1 Part 3: the rule — at least half the plan's own water's lean, never under the floor, at a cyan-to-blue hue", () => {
  assert.deepEqual(WATER_HUE, { from: 160, to: 260, floor: 6 });
  const wet = [true, true, true, false, false, false];
  // water leans 20: a tile leaning 10 is water, one leaning 9 is not; a bluish-purple (hue past 260°) is not
  const read = waterTiles([[90, 100, 115], [90, 100, 115], [90, 100, 115], [90, 100, 105], [92, 100, 105], [118, 90, 125]], wet);
  assert.equal(read.lean, 20);
  assert.deepEqual(read.painted, [true, true, true, true, false, false]);
  // no water where the plan has it: the floor (6) stands, so faint blue-grey land is not water
  assert.deepEqual(waterTiles([[100, 100, 100], [100, 100, 100], [100, 100, 100], [100, 100, 105], [100, 100, 106], [100, 100, 110]], wet).painted,
    [false, false, false, false, true, true]);
  // a town with no water in its plan has no water score
  const dry = TOWN_SEED_TOWNS.find((town) => town.key === "industrial");
  assert.equal(planDrift(planOf(dry.key), painted(planOf(dry.key), MUTED)).water, null);
});

test("PLAY_4_LANDING_1 Part 3: the app's painter gate reads this check (the floor unchanged at 0.6)", () => {
  const painter = readFileSync(new URL("../src/lib/server/media/plan-painter.ts", import.meta.url), "utf8");
  const place = readFileSync(new URL("../src/lib/server/media/paint-place.ts", import.meta.url), "utf8");
  const drift = readFileSync(new URL("../src/lib/live2d/engine/town-plan-drift.ts", import.meta.url), "utf8");
  assert.match(painter, /import \{ planDrift, type PlanDrift \} from "\.\.\/\.\.\/live2d\/engine\/town-plan-drift\.ts";/);
  assert.match(place, /if \(!result\.drift\?\.pass\) throw new Error/);
  assert.match(drift, /pass: moved === 0 && \(!water \|\| water\.iou >= 0\.6\)/);
  assert.doesNotMatch(drift, /d\(cell\.m, mw\) < d\(cell\.m, md\)/, "the nearer-mean score is gone");
});
