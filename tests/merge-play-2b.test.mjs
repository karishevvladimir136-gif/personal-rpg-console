// MERGE_PLAY_2B: effects-1 merged onto play-2 and brought into the live game (Part 1), EFFECTS_1's amendment 2 on the
// grid (Part 2), MERGE_PLAY_2's amendments 11–15 and the continuations (Part 3). Synthetic records only (ENGINE_2D_0's
// ford fight, the Greywater fixture); no browser, no network, no model.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { battlePreview } from "../src/lib/ui/preview/live2d-battle-fixture.ts";
import { ShadowState } from "../src/lib/gameplay/dm-loop/shadow.ts";
import { recordTurnEffects } from "../src/lib/gameplay/dm-loop/fight-effects.ts";
import { parseEffectQueue, turnEffectQueue, withWalkPaths, turnActions, moveAt, walkSeconds, EFFECT_QUEUE_MAX } from "../src/lib/live2d/engine/effects.ts";
import { parseField } from "../src/lib/live2d/battle/contracts.ts";
import { innSequence, INN_PROJECTION } from "../src/components/live2d/engine/gl-battle-inn.ts";
import { roomPeopleOf, sceneDrawable, defaultProjection } from "../src/lib/live2d-gl/room-people.ts";
import { roomFrame, ROOM_FRAGMENT } from "../src/lib/live2d-gl/effects-room.ts";
import { FRAGMENT } from "../src/lib/live2d-gl/battle-shader.ts";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
// The surface's builders import with the app's «@/» alias and without extensions: resolve both to src/*.ts here.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const asTs = (file) => [file, `${file}.ts`, `${file}.tsx`, path.join(file, "index.ts")].find((row) => existsSync(row) && statSync(row).isFile());
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) { const file = asTs(path.join(SRC, specifier.slice(2))); if (file) return next(pathToFileURL(file).href, context); }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
      const file = asTs(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
      if (file) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});
const { battleStateOf } = await import("../src/components/play-surface/surface-states.ts");
const { effectWalks } = await import("../src/components/play-surface/use-walk.ts");

// ---- Part 1: the merge ----

/** A turn's «before» as the runtime source the loop starts from, and its «after» as the shadow the tools left. */
function fordTurn(fromRound, toRound) {
  const a = battlePreview("ford", fromRound), b = battlePreview("ford", toRound);
  const source = { snapshot: a.snapshot, runtime: { ...structuredClone(a.play), worldMinutes: 0 }, privateState: {}, dmOptions: null };
  const shadow = new ShadowState(source, "op-ford");
  for (const row of b.play.participants) shadow.apply({ family: "encounter_participants", id: row.id, expectedRevision: null, values: { public_position: row.public_position, public_resources: row.public_resources } });
  // the combat tool rewrites the field as parseField has it (no queue): the recorder must carry the queue over
  shadow.apply({ family: "encounters", id: b.play.encounters[0].id, expectedRevision: null, values: { public_field: structuredClone(parseField(b.play.encounters[0].public_field)) } });
  for (const entity of b.snapshot.entities) {
    const row = shadow.snapshot.entities.find((item) => item.id === entity.id);
    if (row) Object.assign(row, { hp: entity.hp, max_hp: entity.max_hp });
  }
  return { a, b, source, shadow };
}

test("the server keeps a fight turn's effects with the encounter (EFFECTS_1's bridge over the committed records)", () => {
  const { source, shadow, b } = fordTurn(2, 3);
  const added = recordTurnEffects(source, shadow, 50_000);
  const field = shadow.runtime.encounters.find((row) => row.status === "active").public_field;
  const queue = parseEffectQueue(field.effects);
  assert.ok(added > 0 && queue.length === added, `${added} effects added`);
  assert.deepEqual(queue.map((row) => row.kind), ["move", "move", "move", "move", "lunge", "burst", "projectile", "fall"], "the ford's round 3: four walks, the axe crit, the arrow that misses, the fall");
  assert.ok(queue.every((row) => row.at === 50_000));
  assert.equal(shadow.changesInOrder().filter((row) => row.family === "encounters").length, 1, "one encounter change, carrying the field");
  assert.ok(field.grid && field.log.length === parseField(b.play.encounters[0].public_field).log.length, "the field itself is the turn's");
  // the next turn: the queue grows, the newest 24 kept
  const again = fordTurn(3, 4);
  again.source.runtime.encounters[0].public_field = { ...again.source.runtime.encounters[0].public_field, effects: queue };
  recordTurnEffects(again.source, again.shadow, 60_000);
  const grown = parseEffectQueue(again.shadow.runtime.encounters[0].public_field.effects);
  assert.ok(grown.length > queue.length && grown.length <= EFFECT_QUEUE_MAX, `${grown.length}`);
  assert.deepEqual([...new Set(grown.map((row) => row.at))], [50_000, 60_000], "the older turn first, then the newer");
  // no fight on: nothing written; a fight opened this very turn: nothing added
  const quiet = fordTurn(2, 3);
  quiet.shadow.runtime.encounters[0].status = "ended";
  assert.equal(recordTurnEffects(quiet.source, quiet.shadow, 1), 0);
  const fresh = fordTurn(2, 3);
  fresh.source.runtime.encounters = [];
  assert.equal(recordTurnEffects(fresh.source, fresh.shadow, 1), 0);
  // both commit paths call it, and a failure never fails a turn
  for (const path of ["src/lib/gameplay/dm-loop/loop.ts", "src/lib/gameplay/dm-loop/two-pass/runtime.ts"]) {
    assert.match(read(path), /return await commitDmTurn\(\{ claim, deps, informed, shadow, loop,/, path);
  }
  const text = read("src/lib/gameplay/dm-loop/turn-records.ts");
  assert.match(text, /try \{ recordTurnEffects\(source, shadow, Date\.now\(\)\); \} catch/);
  assert.ok(text.indexOf("recordTurnEffects(source") < text.indexOf("await store.commit(lease"), "shared effects before the commit");
});

test("the queue as the database keeps it: malformed rows dropped, the newest 24 kept", () => {
  const good = { id: "a", at: 1, kind: "burst", from: null, to: { entity: "x" }, area: null, element: "fire", strength: 2, duration: 2, result: "hit", delay: 0 };
  assert.equal(parseEffectQueue(null).length, 0);
  assert.equal(parseEffectQueue([good, { ...good, id: 3 }, { ...good, kind: "explode" }, { ...good, to: { cell: [1, "2"] } }, "x"]).length, 1);
  assert.equal(parseEffectQueue(Array.from({ length: 40 }, (_, i) => ({ ...good, id: `e${i}` }))).length, 24);
  assert.deepEqual(parseEffectQueue([{ ...good, kind: "move", path: [[0, 0], [1, 1], [2, 1]] }])[0].path, [[0, 0], [1, 1], [2, 1]]);
});

test("the surface's battle state reads the encounter's queue; the effects carry the hero's walk (one walk, not two)", () => {
  const { source, shadow, b } = fordTurn(2, 3);
  recordTurnEffects(source, shadow, 50_000);
  const play = { ...b.play, encounters: shadow.runtime.encounters, participants: shadow.runtime.participants };
  const state = battleStateOf({ play, snapshot: b.snapshot, board: b.board, language: "ru" });
  assert.equal(state.effects?.length, 8);
  assert.ok(state.order?.length === state.tokens.length, "the turn order along the top");
  const walk = state.effects.find((row) => row.kind === "move");
  assert.ok(effectWalks(state, { x: walk.from.cell[0], y: walk.from.cell[1] }, { x: walk.to.cell[0], y: walk.to.cell[1] }), "TWO_HANDS_1's own battle walk stands down");
  assert.ok(!effectWalks(state, { x: 0, y: 0 }, { x: 1, y: 1 }));
  // a fight with no queue yet draws exactly as before
  assert.equal(battleStateOf({ play: b.play, snapshot: b.snapshot, board: b.board, language: "ru" }).effects, undefined);
});

test("the live preview's fight is the live path: two committed turns, the second's queue grown, the effects' state offers the hero's cells", async () => {
  const { liveFightStates } = await import("../src/components/live2d/engine/gl-battle-live.ts");
  const rows = liveFightStates("en", 100_000);
  assert.deepEqual(rows.map((row) => row.id), ["live-1", "live-2", "live-3"]);
  const [one, two, three] = rows.map((row) => row.state);
  assert.equal(one.effects, undefined, "no queue before the first committed turn");
  assert.ok(two.effects.length > 0 && two.heroToAct && two.reach.length > 0, "turn 2 carries effects and the hero's legal cells (the check's click → sentence)");
  assert.ok(three.effects.length > two.effects.length, "the next turn's queue keeps the last one's and grows");
  assert.deepEqual(three.effects.slice(0, two.effects.length).map((row) => row.id), two.effects.map((row) => row.id));
  assert.ok(three.effects.some((row) => row.kind === "fall"), "the axe's crit: the hero falls");
  assert.ok(rows.every((row) => row.room && row.room.people.length === row.state.tokens.length), "the room by record: every fighter stands in it");
});

test("a move plays through TWO_HANDS_1's walk: along the path the walk lays, a quarter second a cell; straight when none", () => {
  const { a, b } = fordTurn(2, 3);
  const records = (side) => ({ field: parseField(side.play.encounters[0].public_field), fighters: side.play.participants.map((row) => ({ participantId: row.id, entityId: row.entity_id, name: row.public_name, turnOrder: row.turn_order,
    combatant: { ...row.public_resources, conditions: row.public_resources.conditions ?? [] }, placement: row.public_position })) });
  const actions = withWalkPaths(turnActions(records(a), records(b)), records(a));
  const moves = actions.filter((row) => row.type === "move");
  assert.ok(moves.length > 0);
  for (const move of moves) if (move.path) {
    assert.deepEqual(move.path[0], move.from); assert.deepEqual(move.path.at(-1), move.to);
    for (let i = 1; i < move.path.length; i++) assert.ok(Math.max(Math.abs(move.path[i][0] - move.path[i - 1][0]), Math.abs(move.path[i][1] - move.path[i - 1][1])) === 1, "cell by cell");
  }
  const bent = { from: { cell: [0, 0] }, to: { cell: [2, 2] }, path: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] };
  assert.deepEqual(moveAt(bent, 0), [0, 0]);
  assert.deepEqual(moveAt(bent, 1), [2, 2]);
  assert.deepEqual(moveAt(bent, 0.5), [0, 2], "the walk's middle is the path's middle cell, not the diagonal's");
  assert.deepEqual(moveAt({ from: { cell: [0, 0] }, to: { cell: [4, 0] } }, 0.5), [2, 0], "no path: the straight tween");
  assert.equal(walkSeconds(bent.path), 1, "four steps, a quarter second each");
  const queued = turnEffectQueue([], records(a), records(b), 1);
  for (const row of queued.filter((item) => item.kind === "move" && item.path)) assert.equal(row.duration, walkSeconds(row.path));
});

test("the room's people by record (EngineScenePerson.entityId), and 3C's figures where the scene draws them", () => {
  const steps = innSequence("en");
  const scene = steps[0].scene;
  assert.ok(scene.people.every((row) => "entityId" in row), "the scene's people carry their record");
  assert.ok(scene.people.filter((row) => row.entityId).length >= 13);
  // the inn's people: the same thirteen, the sheet's own two at their hotspots, a walk ends at the record's cell
  for (const step of steps) assert.equal(step.people.length, 13, step.id);
  const ilsa = steps[0].people.find((row) => /Ilsa/.test(row.name)), sheetIlsa = scene.people.find((row) => /Ilsa/.test(row.name));
  assert.deepEqual([ilsa.x, ilsa.y], [sheetIlsa.x, sheetIlsa.y]);
  // a fighter the sheet does not name stands at their cell's floor point
  const extra = { ...steps[1].battle, tokens: [...steps[1].battle.tokens, { ...steps[1].battle.tokens[0], id: "foe-x", entityId: undefined, name: "Raider", x: 4, y: 4 }] };
  const people = roomPeopleOf(extra, scene, INN_PROJECTION, {});
  assert.equal(people.length, scene.people.length + 1);
  assert.equal(people.at(-1).ref, "foe-x");
  // who the scene may draw: standing, not walking, not falling, not lunging in the queue
  const keep = sceneDrawable(steps[3].effects, steps[3].people);
  const walker = steps[3].people.find((row) => /Ardal/.test(row.name));
  assert.ok(!keep.has(walker.ref), "Ardal walks and lunges: the room layer draws him");
  assert.ok(!keep.has(steps[3].people.find((row) => /Tam/.test(row.name)).ref), "Tam lies on the floor: the room's pose");
  assert.ok(keep.has(steps[3].people.find((row) => /Wenna/.test(row.name)).ref));
  // a body the scene draws is not drawn twice: the room layer skips it (flag 8) and keeps its rings and the effects
  const frame = roomFrame(steps[0].people.map((row) => ({ ...row, sceneFigure: true })), [], INN_PROJECTION, 1344 / 768);
  assert.ok(frame.figures.every((row) => row.sceneFigure));
  assert.match(ROOM_FRAGMENT, /if \(\(flags & 8\) == 8\) continue;/);
  assert.match(read("src/components/live2d/engine/gl-battle-room.tsx"), /if \(scene\.picture\) return \{ place: bare, people, composed: null \}/, "a painted scene: the room layer's figures (3C draws marks there)");
  const projection = defaultProjection({ cols: 20, rows: 12, feetPerCell: 5 });
  assert.ok(projection.back < projection.front && projection.frontWidth > projection.backWidth);
});

test("the merge's resolutions: the effects pass after the grade, side colours kept on picture rims, the five fields split", () => {
  assert.ok(FRAGMENT.indexOf("gradePainting(") < FRAGMENT.indexOf("fxLightAt(painted"), "the grade is on the painting's sample; the effects' light comes after it, ungraded");
  assert.match(FRAGMENT, /else if \(pictured && side != 2 && r >= 0\.82 && r < 1\.12\) c = \(side == 0 \? uSideParty : uSideFoe\) \* 1\.1;/, "the side colour rim beside the effects' dimmed hero ring");
  assert.match(FRAGMENT, /fxRing\(int\(e\.z \+ 0\.5\)/);
  const states = read("src/components/live2d/engine/gl-battle-states.ts");
  assert.match(states, /from "\.\/gl-battle-fields"/);
  assert.match(states, /withSideColors\(row\.state, options\.sideColors\)/);
  assert.match(states, /withGrade\(row\.state, options\.grade\)/);
  const map = read("src/components/live2d/engine/gl-battle-map.tsx");
  assert.match(map, /visibility: walkingIds\.has\(row\.id\) \? "hidden" : undefined,/);
  assert.match(map, /DEFAULT_SIDE_COLORS\)\[row\.side\]/);
  const surface = read("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /<GlBattleViews battle=\{battle\} room=\{room\}/, "the surface's fight is the two views");
  assert.match(surface, /roomPeopleOf\(battle, fightScene\.state, projection\)/);
});
