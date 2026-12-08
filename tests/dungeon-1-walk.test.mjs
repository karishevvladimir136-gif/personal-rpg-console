// DUNGEON_1 Part 4: the 20-turn headless walk on the synthetic three-level mine (scripted: no model-as-player harness
// exists). The six checks of the stage, on every turn's payload — what the player's screen receives. Pure, $0.
import test from "node:test";
import assert from "node:assert/strict";
import { MINE_WALK, runMineWalk, mineWalkState } from "../src/lib/live2d/dungeon/mine-walk.ts";
import { MINE_IDS, mineLocations } from "../src/lib/live2d/dungeon/mine-fixture.ts";

const walk = runMineWalk("en");
const byTurn = (n) => walk[n - 1];
const levelView = (record, depth) => record.views.levels.find((row) => row.depth === depth)?.view ?? null;
const FOES = ["scavenger", "lurker"];

test("Part 4: the walk is 20 turns over three levels, every DM call accepted", () => {
  assert.equal(MINE_WALK.length, 20);
  assert.deepEqual([...new Set(walk.map((row) => row.on))].sort(), [1, 2, 3]);
  const refused = walk.flatMap((row) => row.calls.filter((call) => !call.ok).map((call) => `turn ${row.turn}: ${call.args.action} — ${call.said}`));
  assert.deepEqual(refused, []);
  for (const record of walk) assert.ok(record.views.here, `turn ${record.turn}: the party stands on a level`);
});

test("Part 4 check 1: fog lifts only in light — every cell seen now is lit, and a dark room is not known before the light reaches it", () => {
  for (const record of walk) {
    const view = record.views.here;
    for (let i = 0; i < view.fog.length; i++) if (view.fog[i] === "2") assert.notEqual(view.light[i], "0", `turn ${record.turn}: a seen cell (${i % view.grid.cols}, ${Math.floor(i / view.grid.cols)}) in the dark`);
    // nothing outside what is known is in the payload
    for (let i = 0; i < view.fog.length; i++) if (view.fog[i] === "0") assert.equal(view.cells[i], " ");
  }
  // the gallery (lit by its brazier) is unknown until the party turns the bend
  const galleryCell = 31 + 10 * 40;
  for (const n of [1, 2, 3, 4, 5, 6]) assert.equal(levelView(byTurn(n), 1).cells[galleryCell], " ", `turn ${n}: the brazier's room is not known yet`);
  assert.notEqual(levelView(byTurn(9), 1).cells[galleryCell], " ");
});

test("Part 4 check 2: a closed door hides its room", () => {
  const store = [];
  for (let y = 9; y <= 11; y++) for (let x = 13; x <= 17; x++) store.push(x + y * 40);
  const shut = levelView(byTurn(3), 1);
  assert.ok(store.every((i) => shut.cells[i] === " "), "turn 3: behind the shut store door nothing is known");
  assert.ok(shut.doors.some((row) => row.key === "store-door" && row.state === "locked"), "turn 3: the party learned the door is locked by trying it");
  const open = levelView(byTurn(4), 1);
  assert.ok(store.some((i) => open.cells[i] !== " "), "turn 4: unlocked (after a check) and opened, the store shows");
  assert.ok(open.things.some((row) => row.name === "two powder kegs"));
});

test("Part 4 check 3: a foe out of the light is not in the payload", () => {
  for (const record of walk) for (const { view } of record.views.levels) {
    for (const foe of view.foes) assert.equal(view.fog[foe.x + foe.y * view.grid.cols], "2", `turn ${record.turn}: a foe drawn in a cell not seen now`);
  }
  // before the fights, nothing of the foes travels at all — not a name, not a cell
  for (const n of [1, 2, 3, 4, 5, 6]) assert.ok(!JSON.stringify(byTurn(n).views).includes(FOES[0]), `turn ${n}: the scavengers waiting beyond the bend leaked`);
  for (const n of [11, 12]) assert.ok(!JSON.stringify(byTurn(n).views).includes(FOES[1]), `turn ${n}: the lurker in the dark stope leaked`);
  assert.ok(byTurn(7).views.here.foes.length >= 1, "turn 7: in the brazier's light they are drawn");
  // the private state still has the scavenger who fled: out of sight, not sent
  const state = mineWalkState();
  assert.ok(state.levels[MINE_IDS.level1].contents.some((row) => row.key === "scav-2"));
  assert.ok(!JSON.stringify(byTurn(20).views).includes("crossbow"));
});

test("Part 4 check 4: the encounter starts on the same grid — no map switch", () => {
  const fights = walk.filter((row) => row.fight);
  assert.deepEqual(fights.map((row) => row.turn), [7, 13]);
  for (const record of fights) {
    assert.deepEqual(record.fight.grid, record.fight.levelGrid, `turn ${record.turn}: the fight's grid is the level's`);
    assert.equal(record.fight.party, 2);
    assert.ok(record.fight.foesSeen >= 1, `turn ${record.turn}: the foes in sight stand on their cells`);
  }
});

test("Part 4 check 5: stairs lead to the next level", () => {
  const state = mineWalkState();
  const one = state.levels[MINE_IDS.level1], two = state.levels[MINE_IDS.level2], three = state.levels[MINE_IDS.level3];
  const ladder = one.exits.find((row) => row.key === "winze-ladder"), shaft = two.exits.find((row) => row.key === "stope-shaft");
  assert.equal(ladder.toLocationId, MINE_IDS.level2);
  assert.equal(mineLocations.parentOf(MINE_IDS.level2), MINE_IDS.level1, "level 2 is a child of level 1");
  assert.equal(shaft.toLocationId, MINE_IDS.level3);
  assert.equal(two.depth, 2);
  assert.equal(three.depth, 3);
  assert.deepEqual([byTurn(11).views.here.party[0].x, byTurn(11).views.here.party[0].y], ladder.arrival, "down the ladder: on its arrival cell");
  assert.equal(byTurn(15).views.here.depth, 3);
});

test("Part 4 check 6: level 1's remembered map survives going down and coming back", () => {
  const before = levelView(byTurn(10), 1);
  const below = levelView(byTurn(12), 1);
  assert.equal(below.cells, before.cells, "seen from level 2, level 1 is the same map");
  assert.ok(!below.fog.includes("2") && below.party.length === 0 && below.foes.length === 0, "remembered: nobody on it, nothing lit now");
  const back = levelView(byTurn(19), 1);
  for (let i = 0; i < before.cells.length; i++) if (before.cells[i] !== " ") assert.equal(back.cells[i], before.cells[i], "back up: every remembered cell as it was");
  assert.equal(byTurn(19).known[1], byTurn(10).known[1]);
});
