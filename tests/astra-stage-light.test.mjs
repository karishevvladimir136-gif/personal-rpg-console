import test from "node:test";
import assert from "node:assert/strict";
import { inSightOf, parseInSight, settleInSight, sightLine } from "../src/lib/gameplay/things-in-sight.ts";
import { withThingsInSight } from "../src/lib/live2d-gl/sight-things.ts";
import { stageTargets } from "../src/components/play-surface/illustrated-targets.ts";

const actors = [
  { id: "hero", name: "Ива", present: true },
  { id: "friend", name: "Бор", present: true },
  { id: "away", name: "Кен", present: false },
];
const lamp = { kind: "light", name: "Лампа", bearing: "n 5", moving: false };
const parse = (rows, carriers = actors) => parseInSight(rows, new Set(), { carriers }).things;
const state = { picture: { url: "/demo" }, features: [], hotspots: [] };
const tokens = actors.slice(0, 2).map((person, i) => ({
  name: person.name, ref: person.id, entityId: person.id, hotspot: i ? "steps" : null,
  x: i + 2, y: 4, point: { x: .3 + .25 * i, y: .7 }, hero: !i,
}));
const plan = { key: "one", state: { grid: { rows: 6, cols: 8 }, theme: {} }, tokens };
const stage = (list, people = tokens) => stageTargets({ state, tokens: people, things: withThingsInSight(plan, list).things });
const bearers = (rows) => rows.filter((row) => row.token && row.lit).map((row) => row.key);

test("only an exact present public bearer survives the turn, a bad link never drops the light or makes a person visible", () => {
  const plain = parse([lamp]);
  assert.deepEqual(plain, [{ kind: "light", name: "Лампа", bearing: { direction: "n", feet: 5 } }]);
  for (const carriedBy of [null, undefined, 7, {}, "", "Бо", "Кен", "somebody", "a".repeat(81)]) {
    assert.deepEqual(parse([{ ...lamp, carriedBy }]), plain);
  }
  const held = { ...lamp, carriedBy: "  БОР  " };
  assert.deepEqual(parse([held], [...actors, { ...actors[1], id: "second" }]), plain);
  assert.deepEqual(parseInSight([held]).things, plain);
  const [row] = parse([held]);
  assert.equal(row.carriedBy, "Бор");
  assert.equal(row.entityId, undefined);
  assert.match(sightLine(row), /carried by Бор/);
  assert.deepEqual(inSightOf(JSON.parse(JSON.stringify([row]))), [row]);
  for (const kind of ["sound", "person", "animal", "object", "cart", "boat"]) {
    assert.equal(parse([{ ...held, kind }])[0].carriedBy, undefined);
    assert.equal(inSightOf([{ ...held, kind }])[0].carriedBy, undefined);
  }
});

test("explicitly listing a known person on the same turn works in either order", () => {
  const holder = { name: "Кен", kind: "person", bearing: "s 5" };
  const light = { ...lamp, carriedBy: "Кен" };
  for (const rows of [[light, holder], [holder, light]]) {
    const { things } = parseInSight(rows, new Set(), { people: new Map([["кен", "away"]]), carriers: actors });
    assert.equal(things.find((row) => row.kind === "light").carriedBy, holder.name);
  }
});

test("take, pass, put down and lose sight update one glow on the painted actor without borrowing a plan cell", () => {
  const next = (said, last) => settleInSight({ said: parse(said), last, people: [], narration: "", partyMoved: false }).things;
  const resting = next([lamp], []);
  const first = next([{ ...lamp, carriedBy: "Ива", bearing: "s 0" }], resting);
  const second = next([{ ...lamp, carriedBy: "Бор", bearing: "e 5" }], first);
  const down = next([{ ...lamp, bearing: "w 15" }], second);
  assert.deepEqual([first, second, down].map(([thing]) => thing.bearing.direction), ["s", "e", "w"]);
  assert.deepEqual(bearers(stage(resting)), []);
  assert.deepEqual(bearers(stage(first)), ["hero"]);
  assert.deepEqual(bearers(stage(second)), ["steps"]);
  assert.equal(stage(second).at(-1).bearerKey, "steps");
  assert.equal(stage(second).at(-1).point, null);
  assert.equal(stage(second).at(-1).note, "Бор");
  assert.equal(stage(second)[1].note, "Лампа");
  assert.deepEqual(bearers(stage(down)), []);
  assert.equal(stage(down).at(-1).bearerKey, undefined);
  assert.equal(stage(down).at(-1).point, null);
  assert.equal(stage(next([], second)).length, 2);
  assert.deepEqual(bearers(stage([])), []);
  assert.deepEqual(bearers(stage(first)), ["hero"], "reading later turns left the first frame intact");
});

test("a missing, unidentified, unplaced or ambiguous token cannot light up, even for a valid older record", () => {
  const list = parse([{ ...lamp, carriedBy: "Ива" }]);
  assert.deepEqual(bearers(stage(list, [tokens[1]])), []);
  assert.deepEqual(bearers(stage(list, [{ ...tokens[0], entityId: null }])), []);
  assert.deepEqual(bearers(stage(list, [{ ...tokens[0], point: { x: 2, y: .2 } }])), []);
  assert.deepEqual(bearers(stage(list, [...tokens, { ...tokens[0], entityId: "twin" }])), []);
  const later = stage(list, [{ ...tokens[0], point: { x: .76, y: .81 } }]);
  assert.deepEqual(later[0].point, { x: .76, y: .81 });
  assert.equal(later[0].lit, true);
  const things = withThingsInSight(plan, list).things;
  assert.deepEqual(bearers(stageTargets({ state: { ...state, picture: null }, tokens, things })), []);
});
