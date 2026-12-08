// DUNGEON_1 (docs/stages/DUNGEON_1.md on claude/handoff): the level record, exploration fog in the records, the walk
// outside combat, the DM's dungeon tool (the graph whole, the room on arrival, consistency only), the payload that never
// carries what the party has not seen. Synthetic fixtures only (Greywater's seed). No model call, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { buildMine, mineLevel, mineLocations, MINE_IDS, MINE_PARTY, MINE_PLACES, LEVEL1_PLAN, applyMineCalls, LEVEL1_SUMP, resolvedFor, walkToward } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { enterLevel, walkParty, doorAct } from "../src/lib/live2d/dungeon/explore.ts";
import { dungeonView } from "../src/lib/live2d/dungeon/view.ts";
import { levelProblems, applyRoom, applyPlan } from "../src/lib/live2d/dungeon/plan.ts";
import { applyDungeon, dungeonAfter, replayDungeon, DUNGEON_TOOL } from "../src/lib/live2d/dungeon/tool.ts";
import { dungeonBlock, whatTheySee } from "../src/lib/live2d/dungeon/words.ts";
import { rasterOf, lightGrid, clearLine, packCells, unpackCells, T } from "../src/lib/live2d/dungeon/sight.ts";

const enter = (level, cell = [4, 15], explorations = null) => {
  const done = enterLevel(level, explorations, MINE_PARTY, cell);
  assert.ok(!("error" in done), done.error);
  return done.exploration;
};
const cellOf = (view, x, y) => view.cells[y * view.grid.cols + x];
/** Click towards a goal until the party arrives there or a walk stops for foes (at most `steps` clicks). */
const toward = (level, ex, goal, steps = 12) => {
  let walked = null;
  for (let i = 0; i < steps; i++) {
    walked = walkToward(level, ex, goal);
    ex = walked.exploration;
    if (walked.stop === "foes" || (ex.party[0].cell[0] === goal[0] && ex.party[0].cell[1] === goal[1])) break;
  }
  return { ex, walked };
};
const fogAt = (view, x, y) => view.fog[y * view.grid.cols + x];

test("Part 1: the level is cut out of rock; a closed door and rock stop light and sight; the packed bits round-trip", () => {
  const mine = buildMine();
  const level = mineLevel(mine, 1);
  const r = rasterOf(level);
  assert.equal(r.terrain[14 * 40 + 9], T.floor, "the drift is floor");
  assert.equal(r.terrain[13 * 40 + 15], T.locked, "the store door is in its own cell");
  assert.equal(r.terrain[18 * 40 + 5], T.secret, "the hatch is a secret door");
  assert.equal(r.terrain[0], T.rock);
  assert.equal(clearLine(r, [15, 14], [15, 10]), false, "no line through the locked door");
  assert.equal(clearLine(r, [3, 14], [20, 14]), true, "down the drift");
  const light = lightGrid(r, "dark", [{ cell: [15, 11], radiusFeet: 20, dimRadiusFeet: 40 }]);
  assert.equal(light[14 * 40 + 15], 0, "a lamp in the store does not light the drift through the shut door");
  const bits = new Uint8Array(1200); bits[0] = 1; bits[37] = 1; bits[1199] = 1;
  assert.deepEqual([...unpackCells(packCells(bits), 1200)].flatMap((v, i) => (v ? [i] : [])), [0, 37, 1199]);
});

test("Part 1: fog lifts only where the torch reaches; a foe out of the light is not in the payload; the unseen part is blank", () => {
  const mine = buildMine();
  const level = mineLevel(mine, 1);
  const ex = enter(level);
  const view = dungeonView(level, ex, "en");
  // seen round the hero (torch 20 ft bright, 40 dim) — the adit
  assert.equal(fogAt(view, 4, 15), "2");
  assert.equal(cellOf(view, 4, 15), ".");
  // the gallery (x 27+) is far beyond the torch: blank, and its two scavengers are not in the payload at all
  assert.equal(cellOf(view, 30, 13), " ");
  assert.equal(fogAt(view, 30, 13), "0");
  assert.equal(view.foes.length, 0);
  assert.ok(!JSON.stringify(view).includes("scavenger"), "nothing of the unseen gallery is in the payload");
  // the store behind its locked door, and the hatch, are not there either
  assert.ok(!JSON.stringify(view).includes("strongbox") && !JSON.stringify(view).includes("hatch"));
  // every known cell is one the fog says is known; the rest are blank
  for (let i = 0; i < view.cells.length; i++) assert.equal(view.cells[i] === " ", view.fog[i] === "0", `cell ${i}`);
  // the light is sent for seen cells only
  for (let i = 0; i < view.light.length; i++) if (view.fog[i] !== "2") assert.equal(view.light[i], "0");
});

test("Part 1: the walk goes cell by cell over known floor, the companion follows, and it stops when placed foes come into the light", () => {
  const mine = buildMine();
  const level = mineLevel(mine, 1);
  let ex = enter(level);
  // a click at the edge of the torchlight, down the drift
  const first = walkToward(level, ex, [20, 14]);
  assert.equal(first.stop, "arrived");
  assert.ok(first.revealed > 0, "the fog lifted as they walked");
  assert.deepEqual(first.exploration.party[1].cell, first.walked[first.walked.length - 2], "Corwin follows in Ardal's footsteps");
  // the bend hides the gallery: no foe in sight in the drift
  ex = toward(level, first.exploration, [22, 13]).ex;
  assert.equal(dungeonView(level, ex, "en").foes.length, 0, "the bend hides the gallery");
  // up the bend: the brazier's gallery comes into sight and the walk stops there
  const { ex: atBend, walked } = toward(level, ex, [24, 8]);
  assert.equal(walked.stop, "foes", "the walk stopped when the foes came into sight");
  assert.ok(walked.foes.length >= 1);
  const view = dungeonView(level, atBend, "en");
  assert.ok(view.foes.length >= 1 && view.foes.every((row) => fogAt(view, row.x, row.y) === "2"), "foes only in seen cells");
  assert.ok(view.lamps.some((row) => row.kind === "brazier"), "the brazier is seen from afar");
  assert.equal(walkParty(level, atBend, [3, 28]).stop, "not-known", "a walk onto an unseen cell is refused");
});

test("Part 1: a closed door hides the room behind it; a locked one needs a check; a door to a room not laid does not open", () => {
  const mine = buildMine();
  const level = mineLevel(mine, 1);
  let ex = toward(level, enter(level), [15, 14]).ex;
  let view = dungeonView(level, ex, "en");
  const storeDoor = view.doors.find((row) => row.key === "store-door");
  assert.ok(storeDoor, "the store door is seen");
  assert.equal(storeDoor.state, "closed", "a locked door looks shut until someone tries it");
  assert.equal(cellOf(view, 15, 11), " ", "the store behind it is not seen");
  const tried = doorAct(level, ex, "store-door", "open", false);
  assert.ok(!("error" in tried));
  assert.match(tried.said, /locked/);
  assert.equal(dungeonView(level, tried.exploration, "en").doors.find((row) => row.key === "store-door").state, "locked", "now they know");
  assert.ok("error" in doorAct(level, tried.exploration, "store-door", "unlock", false), "unlock needs a check");
  const unlocked = doorAct(level, tried.exploration, "store-door", "unlock", true);
  const opened = doorAct(unlocked.level, unlocked.exploration, "store-door", "open", false);
  view = dungeonView(opened.level, opened.exploration, "en");
  assert.equal(view.doors.find((row) => row.key === "store-door").state, "open");
  assert.notEqual(cellOf(view, 15, 11), " ", "the store is seen through the open door");
  assert.ok(view.things.some((row) => row.name === "two powder kegs" || row.name === "a strongbox"));
  // the sump door: the sump is not laid — the door does not open until the DM lays it
  ex = toward(level, ex, [20, 15]).ex;
  const shut = doorAct(level, ex, "sump-door", "open", false);
  assert.ok("error" in shut && /not laid/.test(shut.error), "a room not laid is never generated");
  const laid = applyMineCalls({ levels: { [MINE_IDS.level1]: level }, explorations: {} }, [LEVEL1_SUMP]);
  const sump = doorAct(mineLevel(laid, 1), ex, "sump-door", "open", false);
  assert.ok(!("error" in sump));
  assert.ok(dungeonView(sump.level, sump.exploration, "en").cells.includes("~"), "the sump's water is seen through the door");
});

test("Part 1: a remembered room keeps its furniture, not who is in it; a door is drawn as last seen", () => {
  const mine = buildMine();
  let level = mineLevel(mine, 1);
  let ex = toward(level, toward(level, enter(level), [22, 13]).ex, [24, 8]).ex;
  assert.ok(dungeonView(level, ex, "en").foes.length > 0);
  // back down the bend, out of their sight: the gallery is remembered, the scavengers are not drawn
  ex = toward(level, ex, [15, 14]).ex;
  const view = dungeonView(level, ex, "en");
  assert.equal(view.foes.length, 0, "who is in a remembered room is not drawn");
  assert.ok(view.fog.includes("1"), "the bend is remembered");
  assert.ok(view.things.some((row) => row.kind === "thing" && !row.seen) || view.features.length > 0, "the furniture stays");
  assert.equal(view.lamps.filter((row) => !row.carried).length, 0, "a remembered brazier is not sent as burning");
  // the scavengers move while unseen: the payload does not change for it
  level = { ...level, contents: level.contents.map((row) => (row.key === "scav-1" ? { ...row, cell: [28, 7] } : row)) };
  assert.equal(dungeonView(level, ex, "en").key, view.key);
});

test("Part 1: stairs lead to the next level; the remembered map of level 1 survives going down and coming back", () => {
  const mine = buildMine();
  const one = mineLevel(mine, 1);
  let ex1 = enter(one, [30, 2]); // at the winze head
  const knownBefore = ex1.known;
  // down: the stairs' arrival cell on level 2
  const exit = one.exits.find((row) => row.key === "winze-ladder");
  assert.equal(mineLocations.parentOf(exit.toLocationId), MINE_IDS.level1, "the stairs land on a child location of the level");
  const two = mineLevel(mine, 2);
  const ex2 = enter(two, exit.arrival);
  assert.equal(dungeonView(two, ex2, "en").depth, 2);
  // the lurker waits in the dark stope, out of the torch: not in the payload
  assert.ok(!JSON.stringify(dungeonView(two, ex2, "en")).includes("lurker"));
  // back up: level 1's exploration is its own record, untouched
  ex1 = enter(one, two.exits.find((row) => row.key === "ladder-up").arrival, ex1);
  assert.ok(unpackCells(ex1.known, 1200).filter(Boolean).length >= unpackCells(knownBefore, 1200).filter(Boolean).length);
});

test("Part 2: the validator checks consistency only — never the shape", () => {
  const mine = buildMine();
  const level = mineLevel(mine, 1);
  assert.deepEqual(levelProblems(level, null, null, mineLocations), [], "the fixture is consistent");
  // a strange shape (a one-cell room, a dead end, no loop, no beat) is fine
  const odd = applyRoom(applyPlan(level, { nodes: [{ key: "nook", name: "a nook" }], links: [] }, () => null), { node: "nook", areas: [{ key: "nook", rects: [{ x: 38, y: 28, w: 1, h: 1 }] }] });
  assert.deepEqual(levelProblems(odd, level, null, mineLocations), []);
  // a passage to nowhere, a door in mid-floor, stairs down to a place that is not the next level
  const bad = applyPlan(level, { links: [{ key: "lost", from: "drift", to: "nowhere", kind: "passage" }], exits: [{ key: "x", node: "drift", kind: "stairs", direction: "down", toRef: "mouth" }] }, (ref) => (ref === "mouth" ? MINE_IDS.mouth : null));
  const problems = levelProblems(bad, level, null, mineLocations);
  assert.ok(problems.some((row) => /nowhere/.test(row)));
  assert.ok(problems.some((row) => /next level/.test(row)));
  const midFloor = applyRoom(level, { doors: [{ key: "odd", cell: [10, 14], between: ["drift", "adit"], state: "closed" }] });
  assert.ok(levelProblems(midFloor, level, null, mineLocations).some((row) => /own cell|between/.test(row)));
});

test("Part 2: what has been seen never changes; a promised room stays; the party's room must exist", () => {
  const mine = buildMine();
  const level = mineLevel(mine, 1);
  const ex = enter(level);
  // re-laying the adit with a wall through what they saw
  const moved = applyRoom(level, { areas: [{ key: "adit", rects: [{ x: 2, y: 12, w: 3, h: 6 }] }] });
  assert.ok(levelProblems(moved, level, ex, mineLocations).some((row) => /never changes/.test(row)));
  // a new room where nobody looked is fine
  const fresh = applyRoom(level, { node: "sump", areas: [{ key: "sump", rects: [{ x: 17, y: 17, w: 8, h: 6 }] }] });
  assert.deepEqual(levelProblems(fresh, level, ex, mineLocations), []);
  // a promise binds: the promised node cannot be dropped
  const promised = applyDungeon({ levels: { [MINE_IDS.level1]: level }, explorations: {} }, { action: "promise", node: "sump", text: "a cold draught from under the plank door", via: "sump-door" }, resolvedFor(MINE_IDS.level1, 1)).level;
  const dropped = applyPlan(promised, { drop: ["sump"] }, () => null);
  assert.ok(levelProblems(dropped, promised, null, mineLocations).some((row) => /promised room stays/.test(row)));
});

test("Part 2: the tool replays from receipts; the commit saves only what changed", () => {
  const mine = buildMine();
  const base = { levels: Object.values(mine.levels), explorations: [] };
  const r = (args, resolved) => ({ call: { name: "dungeon", arguments: args }, result: { ok: true, value: { resolved } } });
  const receipts = [
    r({ action: "enter", cell: [4, 15] }, resolvedFor(MINE_IDS.level1, 1, { walkers: MINE_PARTY })),
    r({ action: "walk", cell: [9, 14] }, resolvedFor(MINE_IDS.level1, 1)),
    { call: { name: "dungeon", arguments: { action: "walk", cell: [39, 0] } }, result: { ok: false } },
  ];
  const state = replayDungeon(base, receipts);
  assert.deepEqual(state.explorations[MINE_IDS.level1].party[0].cell, [9, 14]);
  const after = dungeonAfter(base, receipts);
  assert.equal(after.levels.length, 0, "no level changed");
  assert.equal(after.explorations.length, 1);
  assert.equal(dungeonAfter(base, []), null);
  assert.equal(DUNGEON_TOOL.name, "dungeon");
});

test("Part 2: the DM block says what they see in measured words, who waits beyond the light, and what is not laid yet", () => {
  const mine = buildMine();
  const level = mineLevel(mine, 1);
  const ex = toward(level, enter(level), [15, 14]).ex;
  const block = dungeonBlock(level, ex, "en");
  assert.match(block, /They see/);
  assert.match(block, /main drift/);
  assert.match(block, /a door north at \(15, 13\)/);
  assert.match(block, /Not laid yet/);
  assert.match(block, /sump/);
  const empty = dungeonBlock({ ...level, nodes: [], links: [], areas: [] }, null, "en");
  assert.match(empty, /No graph yet/);
  assert.match(empty, /Non-linear/);
  assert.ok(whatTheySee(level, ex).length > 10);
});

test("Part 2: the DM's dungeon lines appear on a level and at a level's way down, never at any other place under a level", async () => {
  const { dungeonPart } = await import("../src/lib/live2d/dungeon/context-part.ts");
  const state = buildMine();
  const level1 = mineLevel(state, 1);
  const base = { levels: [level1], explorations: [] };
  const down = level1.exits.find((exit) => exit.direction === "down");
  assert.ok(down, "level 1 has a way down");
  const side = { id: "side-place", name: "A side chamber", detail: { parentId: level1.locationId } };
  const places = [...MINE_PLACES.map((row) => ({ id: row.id, name: row.name, detail: { parentId: row.parentId } })), side];
  const at = (here) => dungeonPart({ dungeon: base, snapshot: { publicState: { current_location_id: here }, locations: places, settings: { values: { language: "en" } } } }).text;
  assert.ok(at(level1.locationId).length > 0, "on the level: its block");
  assert.ok(at(down.toLocationId).length > 0, "at the level's way down: the lay-the-graph notes");
  assert.equal(at(side.id), "", "a place under the level that no way leads down to is just a place");
  assert.equal(at(MINE_IDS.mouth), "", "above the mine: nothing");
});

test("Part 2: a way's cell may come with the graph before its room is laid; once the room is laid it must stand on its floor", async () => {
  const { emptyLevel } = await import("../src/lib/live2d/dungeon/level.ts");
  const ids = (ref) => ref;
  const blank = emptyLevel({ locationId: MINE_IDS.level1, parentLocationId: MINE_IDS.mouth, name: "the Upper Drift", depth: 1 });
  const plan = { ...LEVEL1_PLAN, exits: LEVEL1_PLAN.exits.map((exit) => (exit.key === "winze-ladder" ? { ...exit, cell: [33, 3] } : exit)) };
  const planned = applyPlan(blank, plan, ids);
  assert.deepEqual(levelProblems(planned, null, null, mineLocations), [], "the graph names the ladder's cell before the winze is laid");
  const winzeElsewhere = applyRoom(planned, { action: "room", node: "winze", areas: [{ key: "winze", kind: "room", node: "winze", rects: [[20, 20, 2, 2]] }] });
  assert.ok(levelProblems(winzeElsewhere, planned, null, mineLocations).some((row) => /winze-ladder.*not floor of "winze"/.test(row)), "laid away from it, the way is refused");
});
