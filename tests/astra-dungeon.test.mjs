// Synthetic level fixtures. No network, model calls or database.
import test from "node:test";
import assert from "node:assert/strict";
import { buildMine, mineLevel, MINE_PARTY, resolvedFor } from "../src/lib/live2d/dungeon/mine-fixture.ts";
import { whatTheySee } from "../src/lib/live2d/dungeon/words.ts";
import { applyPlace, applyRoom } from "../src/lib/live2d/dungeon/plan.ts";
import { parseLevel, levelJson } from "../src/lib/live2d/dungeon/level.ts";
import { levelSketch } from "../src/lib/live2d/dungeon/sketch.ts";
import { runMineWalk } from "../src/lib/live2d/dungeon/mine-walk.ts";
import { dungeonView, dungeonLevelsView, viewWalkable } from "../src/lib/live2d/dungeon/view.ts";
import { enterLevel, walkParty, parseExploration, explorationJson } from "../src/lib/live2d/dungeon/explore.ts";
import { replayDungeon, dungeonAfter } from "../src/lib/live2d/dungeon/tool.ts";
import { cameraFrame, followCamera, panCamera, pictureKey, inspectCell } from "../src/components/live2d/dungeon/camera.ts";
import { cellAt } from "../src/components/live2d/dungeon/draw.ts";
import { walkFrames, sampleWalk } from "../src/components/live2d/dungeon/trail.ts";

const base = mineLevel(buildMine(), 1);
const enter = (level) => enterLevel(level, null, MINE_PARTY, [4, 15]).exploration;
const state = enter(base);
const first = dungeonView(base, state, "en");
const add = (kind, cell = [5, 15], placed = true) => ({ ...base, contents: [...base.contents, {
  key: "cobbler", name: "Cobbler", node: "adit", kind, placed, cell, hp: kind === "foe" ? { current: 5, max: 5 } : null,
}] });
test("replaying a wider plan retains the same cells by coordinate and reveals no hidden door", () => {
  const old = { levels: [base], explorations: [state] };
  const receipt = {
    call: { name: "dungeon", arguments: { action: "plan", grid: { cols: 42, rows: 31 } } },
    result: { ok: true, value: { resolved: resolvedFor(base.locationId, 1) } },
  };
  const next = replayDungeon(old, [receipt]);
  const after = dungeonAfter(old, [receipt]);
  const view = dungeonView(next.levels[base.locationId], next.explorations[base.locationId], "en");
  assert.deepEqual(view.grid, { cols: 42, rows: 31, feetPerCell: 5 });
  assert.deepEqual(view.counts, first.counts);
  assert.deepEqual(view.doors, first.doors);
  assert.equal(after.explorations[0].known, next.explorations[base.locationId].known);
  for (let y = 0; y < 31; y++) for (let x = 0; x < 42; x++) {
    const was = x < 40 && y < 30 ? first.fog[y * 40 + x] : "0";
    assert.equal(view.fog[y * 42 + x], was);
  }
});

test("visible bystanders invite conversation, occupy their cells, and disappear in memory", () => {
  const level = add("person");
  const here = enter(level);
  const view = dungeonView(level, here, "en");
  assert.equal(view.foes.length, 0);
  assert.equal(view.people.length, 1);
  assert.match(inspectCell(view, 5, 15).intent, /speak to Cobbler/);
  assert.match(inspectCell(dungeonView(level, here, "ru"), 5, 15).intent, /Обращаюсь/);
  assert.equal(walkParty(level, here, [5, 15]).stop, "blocked");
  assert.equal(viewWalkable(view)(5, 15), false);
  assert.ok(!walkParty(level, here, [6, 15]).walked.some(([x,y]) => x === 5 && y === 15));
  const memory = dungeonLevelsView({ levels: [level], explorations: [here] }, null, "en").levels[0].view;
  assert.ok(!JSON.stringify(memory).includes("Cobbler"));
  assert.ok(!JSON.stringify(dungeonView(add("person", [5, 15], false), here, "en")).includes("Cobbler"));
});

test("occupied destinations are blocked by both the path preview and the walk tool", () => {
  const level = add("foe");
  const here = enter(level);
  assert.equal(viewWalkable(dungeonView(level, here, "en"))(5,15), false);
  assert.equal(walkParty(level, here, [5, 15]).stop, "blocked");
  assert.ok("error" in enterLevel(level, here, MINE_PARTY, [5,15]));
  assert.equal(walkParty(base, here, [5,15]).stop, "arrived");
});

test("a close view, pan and overview retain accurate targeting on desktop and phone", () => {
  for (const size of [{ width: 640, height: 480 }, { width: 310, height: 170 }]) {
    const camera = followCamera(first, size);
    const frame = cameraFrame(first, size, camera);
    const overview = cameraFrame(first, size, "overview");
    assert.ok(frame.cell > overview.cell);
    assert.ok(overview.cell * first.grid.cols <= size.width && overview.cell * first.grid.rows <= size.height);
    for (const person of first.party) {
      const x = frame.x0 + (person.x + .5) * frame.cell;
      const y = frame.y0 + (person.y + .5) * frame.cell;
      assert.ok(x > 0 && y > 0 && x < size.width && y < size.height);
      assert.deepEqual(cellAt(first, frame, x, y), [person.x, person.y]);
      const shifted = cameraFrame(first, size, panCamera(frame, -14, 15));
      assert.deepEqual(cellAt(first, shifted, x - 14, y + 15), [person.x, person.y]);
    }
  }
});

test("the walk advances in recorded order and stops with the first sighting, with no premature foe", () => {
  const byTurn = runMineWalk();
  const frames = walkFrames(byTurn[0].views.here, byTurn[1].views.here);
  assert.ok(frames.length > 2);
  const target = frames.at(-1);
  assert.deepEqual(sampleWalk(frames, 1), target);
  assert.equal(frames.length, target.lastWalk.cells.length);
  for (const [i, frame] of frames.entries()) {
    assert.deepEqual([frame.party[0].x, frame.party[0].y], target.lastWalk.cells[i]);
    for (let j = 0; j < frame.fog.length; j++) {
      if (frame.fog[j] === "0") assert.equal(frame.cells[j], " ");
      if (frame.fog[j] !== "0") assert.notEqual(target.fog[j], "0");
    }
  }
  const prior = byTurn[5].views.here, arrived = byTurn[6].views.here;
  const toBend = walkFrames(prior, arrived);
  assert.ok(arrived.foes.length > 0);
  assert.equal(sampleWalk(toBend, .99).foes.length, 0);
  assert.equal(sampleWalk(toBend, 1).lastWalk.stop, "foes");
  assert.equal(walkFrames(target, target), null);
  assert.equal(walkFrames(first, { ...target, locationId: "other" }), null);
  assert.equal(walkFrames(first, { ...target, lastWalk: { ...target.lastWalk, seen: undefined } }), null);
});

test("visibility records survive a save while an old picture cannot match a different view or floor", () => {
  const after = walkParty(base, state, [7, 15]).exploration;
  assert.ok(after.lastWalk.seen.length > 0);
  assert.deepEqual(parseExploration(explorationJson(after)), after);
  assert.notEqual(pictureKey(first, "url"), pictureKey(dungeonView(base, after, "en"), "url"));
  assert.notEqual(pictureKey(first, "url"), pictureKey({ ...first, locationId: "other" }, "url"));
  assert.notEqual(pictureKey(first, "url"), pictureKey(first, "other"));
  assert.equal(pictureKey(first, null), null);
});

test("sight text, public view, prop sketch and exploration agree about omitted and explicit placement", () => {
  const hidden = [
    { key: "snare", kind: "hazard", name: "Secret snare", placed: false },
    { key: "box", kind: "thing", name: "Hidden box", placed: false },
    { key: "watcher", kind: "foe", name: "Secret watcher" },
    { key: "witness", kind: "person", name: "Secret witness" },
    { key: "lever", kind: "puzzle", name: "Secret lever" },
  ].map((row) => ({ ...row, cell: [5, 15] }));
  const level = applyRoom(base, { node: "adit", contents: hidden });
  const here = enter(level);
  const view = dungeonView(level, here, "en");
  for (const value of [whatTheySee(level, here), JSON.stringify(view), JSON.stringify(here)]) {
    assert.match(value, /winch[- ]rope/);
    assert.doesNotMatch(value, /snare|box|watcher|witness|lever/);
  }
  assert.deepEqual(levelSketch(level, 6), levelSketch(base, 6));
  const visible = applyPlace(level, { content: "snare", placed: true });
  assert.match(whatTheySee(visible, here), /Secret snare/);
  assert.ok(dungeonView(visible, here, "en").things.some((row) => row.key === "snare"));
  const away = dungeonLevelsView({ levels: [visible], explorations: [here] }, null, "en");
  assert.doesNotMatch(JSON.stringify(away), /snare/);
  assert.match(JSON.stringify(away), /winch-rope/);
  assert.deepEqual(parseLevel(levelJson(level)), level);
});

test("old ambiguous false stays private through room updates, and known props cannot be tracked in darkness", () => {
  const legacy = levelJson(base);
  delete legacy.placementVersion;
  const rope = legacy.contents.find((row) => row.key === "winch-rope");
  rope.placed = false;
  const old = parseLevel(legacy);
  const updated = applyRoom(old, { node: "adit", contents: [{ key: rope.key, name: rope.name, kind: rope.kind, cell: rope.cell }] });
  assert.doesNotMatch(JSON.stringify(dungeonView(updated, state, "en")), /winch-rope/);
  assert.doesNotMatch(whatTheySee(updated, state), /winch rope/);
  assert.ok(!enter(updated).thingsSeen.includes(rope.key));
  const restored = applyPlace(updated, { content: rope.key, placed: true });
  const after = enter(restored);
  assert.ok(after.thingsSeen.includes(rope.key));
  const moved = applyPlace(restored, { content: rope.key, cell: [5, 15] });
  assert.doesNotMatch(JSON.stringify(dungeonView(moved, { ...after, party: [] }, "en")), /winch-rope/);
});
