// MAPS_2 Part 3 (SCENE_THINGS): the things in sight — finish_turn inSight on the turn record (parsed, a bad entry dropped
// with its reason, the turn kept), the public turn's projection (an additive migration), the DM's rule and its Russian
// twin, the last turn's list in the DM's current state, and the place's map from above: each thing on a cell by its
// bearing (past the grid's edge: the edge cell and the distance), a boat on water, the list replaced by the next turn's.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { loopCampaign } from "./dm-loop-fixture.mjs";
import { parseInSight, inSightOf, sightLine, compassOf, SIGHT_KINDS, IN_SIGHT_MAX } from "../src/lib/gameplay/things-in-sight.ts";
import { withThingsInSight, WATER_SNAP_CELLS } from "../src/lib/live2d-gl/sight-things.ts";
import { placeTopDown } from "../src/lib/live2d-gl/place-top-down.ts";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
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
const { sceneGlStates } = await import("../src/components/live2d/engine/scene-states.ts");

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });

test("the parser: a compass point and feet or a cell, six kinds, moving; a bad entry is dropped with its reason, never the list", () => {
  // MERGE_ROUND_2 decision 3 adds «sound» (heard, not seen; pinned in merge-round-2.test.mjs)
  assert.deepEqual([...SIGHT_KINDS], ["boat", "cart", "animal", "person", "object", "light", "sound"]);
  const { things, dropped } = parseInSight([
    { name: "  a flat  unlit lighter ", kind: "boat", bearing: "n 200", moving: false },
    { name: "the figure at the stern", kind: "person", bearing: "N 200 ft" },
    { name: "a lantern on the towpath", kind: "light", bearing: { direction: "north-east", feet: 62.6 }, moving: true },
    { name: "the cart", kind: "cart", bearing: "cell 7,3" },
    { name: "Silas Fenn", kind: "person", bearing: "w 10" },
    { name: "the fog", kind: "weather", bearing: "n 10" },
    { name: "a gull", kind: "animal", bearing: "up the canal" },
    { name: "A flat unlit lighter", kind: "boat", bearing: "n 210" },
    { kind: "object", bearing: "s 5" },
    { name: "far off", kind: "light", bearing: "e 99999" },
  ], new Set(["silas fenn"]));
  assert.deepEqual(things, [
    { name: "a flat unlit lighter", kind: "boat", bearing: { direction: "n", feet: 200 } },
    { name: "the figure at the stern", kind: "person", bearing: { direction: "n", feet: 200 } },
    { name: "a lantern on the towpath", kind: "light", bearing: { direction: "ne", feet: 63 }, moving: true },
    { name: "the cart", kind: "cart", bearing: { cell: [7, 3] } },
  ]);
  assert.deepEqual(dropped.map((row) => row.name), ["Silas Fenn", "the fog", "a gull", "A flat unlit lighter", "", "far off"]);
  assert.match(dropped[0].reason, /already a record: mark a person present/);
  assert.match(dropped[1].reason, /kind must be one of/);
  assert.match(dropped[2].reason, /compass point/);
  assert.match(dropped[3].reason, /listed twice/);
  assert.match(dropped[5].reason, /from 0 to 5280/);
  // Russian words for a direction and the feet
  assert.deepEqual(parseInSight([{ name: "лодка", kind: "boat", bearing: "север 200 футов" }]).things[0].bearing, { direction: "n", feet: 200 });
  assert.equal(compassOf("Северо-запад"), "nw");
  assert.equal(compassOf("up"), null);
  // at most eight; not a list → one reason; nothing given → nothing
  assert.equal(parseInSight(Array.from({ length: 10 }, (_, i) => ({ name: `crate ${i}`, kind: "object", bearing: "s 5" }))).things.length, IN_SIGHT_MAX);
  assert.deepEqual(parseInSight("a boat").dropped, [{ name: "", reason: "inSight must be a list" }]);
  assert.deepEqual(parseInSight(undefined), { things: [], dropped: [] });
  assert.equal(sightLine(things[2]), "a lantern on the towpath (light, ne 63 ft, moving)");
  assert.equal(sightLine(things[3]), "the cart (cart, cell 7,3)");
  assert.deepEqual(inSightOf([{ name: "x", kind: "boat", bearing: { direction: "s", feet: 5 } }, { junk: 1 }]).length, 1, "a stored list read back keeps the well-formed");
});

test("the tool and the rules: finish_turn inSight (optional light bearer, the strict budget holds), the threshold's «what appears» is the list, both languages", async () => {
  const { dmLoopTools } = await import("../src/lib/gameplay/dm-loop/tools.ts");
  const finishTool = dmLoopTools.find((tool) => tool.name === "finish_turn");
  const field = finishTool.parameters.properties.inSight;
  assert.ok(field.optional, "inSight is optional");
  const { carriedBy, ...base } = field.items.properties;
  assert.deepEqual(Object.keys(base), ["name", "kind", "bearing", "moving"]);
  assert.ok(Object.values(base).every((row) => !row.optional), "existing entry fields stay required");
  assert.ok(carriedBy.optional && carriedBy.type === "string", "only the visible light bearer is optional");
  assert.deepEqual(field.items.properties.kind.enum, [...SIGHT_KINDS]);
  assert.match(field.description, /what appears at a threshold is this list/);
  // Anthropic's strict tools hold at most 24 optional parameters in total (the toolset compiles at import)
  let optional = 0;
  const walk = (schema, strict) => { if (strict && schema.optional) optional++; if (schema.type === "array") walk(schema.items, strict); if (schema.type === "object") for (const value of Object.values(schema.properties)) walk(value, strict); };
  for (const tool of dmLoopTools) walk(tool.parameters, tool.strict?.anthropic !== false);
  assert.ok(optional <= 24, `${optional} optional parameters in Anthropic's strict tools`);
  const { dmLoopToolset } = await import("../src/lib/gameplay/dm-loop/loop.ts");
  assert.ok(dmLoopToolset.anthropic.find((tool) => tool.name === "finish_turn").strict, "finish_turn stays strict on Anthropic");

  const roles = await import("../src/lib/gameplay/dm-loop/roles.ts");
  assert.match(roles.THINGS_IN_SIGHT, /What appears at a threshold is exactly what finish_turn inSight lists/);
  assert.match(roles.THINGS_IN_SIGHT, /a thing that left is not listed/);
  assert.match(roles.THINGS_IN_SIGHT_RU, /То, что появляется у порога, — это ровно список finish_turn inSight/);
  assert.ok(roles.DM_ROLE.includes(`- ${roles.THINGS_IN_SIGHT}`), "the single DM reads it");
  assert.ok(roles.BOOKKEEPER_ROLE.includes(`- ${roles.THINGS_IN_SIGHT} (The ledger lists them under «in sight».)`), "the bookkeeper reads it");
  assert.match(roles.WRITER_ROLE, /in sight — each thing not on record in the hero's sight at the end of the turn/, "the writer's ledger names them");
  const ru = await import("../src/lib/gameplay/dm-loop/roles-ru.ts");
  assert.ok(ru.dmRoleRu("tools", "", "").includes(`- ${roles.THINGS_IN_SIGHT_RU}`), "the Russian DM reads it");
  assert.match(ru.writerRoleRu("<ledger>", "</ledger>", ""), /в поле зрения — каждая вещь не из записей/);
  // MERGE_ROUND_1 item 12, in force (the same words as on claude/play-3): what appears waits for the hero
  assert.match(roles.MERGE_PLAY_2B_RULES, /Pass time only until the first such thing, and say how much passed\. What appears does not act further until the hero answers: the boat stays where it is seen, the stranger keeps the look they gave, and the turn ends on them and the question\./);
  assert.match(roles.MERGE_PLAY_2B_RULES_RU, /То, что появилось, не действует дальше, пока герой не ответил: лодка остаётся там, где её увидели, незнакомец не отводит взгляда, и ход кончается на них и вопросе\./);
});

test("the migration is additive: the public turn wrapped once more for inSight", () => {
  const sql = read("supabase/migrations/202612090211_maps_2_things_in_sight.sql");
  assert.match(sql, /rename to runtime_public_turn_before_in_sight/);
  assert.match(sql, /'inSight',t\.checkpoint#>'\{dmLoop,meta,inSight\}'/);
  assert.match(sql, /jsonb_typeof\(t\.checkpoint#>'\{dmLoop,meta,inSight\}'\)='array'/);
  assert.doesNotMatch(sql, /\bdelete\b|\bdrop\b|\btruncate\b|alter table/i);
  assert.match(read("tests/integration-saves.test.mjs"), /"202612090211_maps_2_things_in_sight\.sql"/);
});

test("the loop (PGlite): «i wait» — the boat and the figure on the turn record with their bearings, the bad entries' reasons in the receipt; the next turn sees the list; a turn without it empties the map", async () => {
  const c = await loopCampaign();
  try {
    const npcName = (await c.state()).entities.find((row) => row.id === c.npc).name;
    const first = await c.turn("i wait", [{ text: "You wait. The hole in the fog holds; two hundred feet up the reach a flat unlit lighter rides low on the water. The figure at its stern is turned toward the quay, toward you. What do you do?", toolCalls: [finish({ inSight: [
      { name: "a flat unlit lighter", kind: "boat", bearing: "n 200", moving: false },
      { name: "the figure at the stern", kind: "person", bearing: "n 200", moving: false },
      { name: npcName, kind: "person", bearing: "w 10", moving: false },
      { name: "a gull", kind: "animal", bearing: "up the canal", moving: true },
    ] })] }], { deps: { rollCheck: noCheck } });
    assert.equal(first.result.status, "committed", JSON.stringify(c.errors));
    // PLAY_4_FIXES_2 item 5: a person on record listed in sight stays on the list, bound to the record (it was dropped
    // «already a record», and the playtest's Nell and Pell were never on the map).
    assert.deepEqual(first.result.inSight, [
      { name: "a flat unlit lighter", kind: "boat", bearing: { direction: "n", feet: 200 } },
      { name: "the figure at the stern", kind: "person", bearing: { direction: "n", feet: 200 } },
      { name: npcName, kind: "person", bearing: { direction: "w", feet: 10 }, entityId: c.npc },
    ], "the public turn carries the list");
    const receipt = (await c.row(first.input.operationId)).checkpoint.dmLoop.receipts.find((row) => row.call.name === "finish_turn");
    assert.equal(receipt.result.ok, true, "the finish is accepted");
    assert.deepEqual(receipt.result.value.inSight, ["a flat unlit lighter (boat, n 200 ft)", "the figure at the stern (person, n 200 ft)", `${npcName} (person, w 10 ft)`]);
    assert.equal(receipt.result.value.inSightDropped.length, 1);
    assert.match(receipt.result.value.inSightDropped[0], /^a gull: bearing must be a compass point/);

    // the next turn's current state shows the last turn's list; this turn lists the lighter again, under way
    const second = await c.turn("I raise a hand to the figure.", [{ text: "The figure does not wave back. A pole knocks on wood and the lighter begins to move up the reach.", toolCalls: [finish({ inSight: [
      { name: "a flat unlit lighter", kind: "boat", bearing: "n 230", moving: true }] })] }], { deps: { rollCheck: noCheck } });
    assert.equal(second.result.status, "committed", JSON.stringify(c.errors));
    const sent = JSON.stringify(second.model.requests[0]);
    assert.ok(sent.includes("inSightAtTheEndOfLastTurn"), "the current state names the last turn's things");
    assert.ok(sent.includes("a flat unlit lighter (boat, n 200 ft)") && sent.includes("the figure at the stern (person, n 200 ft)"));
    assert.deepEqual(second.result.inSight, [{ name: "a flat unlit lighter", kind: "boat", bearing: { direction: "n", feet: 230 }, moving: true }], "the figure left the list");

    // a thing leaves: the narration says the boat is gone and the list is empty
    const third = await c.turn("I watch it go.", [{ text: "The fog closes over the lighter. You hear the pole for a while longer, then nothing.", toolCalls: [finish({ inSight: [] })] }], { deps: { rollCheck: noCheck } });
    assert.equal(third.result.status, "committed", JSON.stringify(c.errors));
    assert.deepEqual(third.result.inSight, [], "nothing in sight");
    // a turn that says nothing of sight carries no list (the map then draws nothing)
    const fourth = await c.turn("I turn back to the yard.", [{ text: "The yard is as you left it.", toolCalls: [finish()] }], { deps: { rollCheck: noCheck } });
    assert.equal(fourth.result.inSight, undefined);
    assert.ok(!JSON.stringify(fourth.model.requests[0]).includes("inSightAtTheEndOfLastTurn"), "an empty list is not shown to the DM");
  } finally { await c.f.db.close(); }
});

test("the place from above: a bearing becomes a cell from the hero — past the grid's edge the edge cell and the distance; two things never on one cell; a boat on its own water", () => {
  const scene = sceneGlStates("en").find((row) => row.id.startsWith("village")).state;
  const present = [{ entityId: "hero-1", name: "Ada", side: "party", hero: true, portrait: null }];
  const place = placeTopDown({ scene, present, language: "en" });
  const { cols, rows } = place.state.grid;
  const hero = place.tokens.find((row) => row.hero);
  const shown = withThingsInSight(place, [
    { name: "a flat unlit lighter", kind: "boat", bearing: { direction: "n", feet: 200 } },
    { name: "the figure at the stern", kind: "person", bearing: { direction: "n", feet: 200 } },
    { name: "a dog", kind: "animal", bearing: { direction: "e", feet: 10 }, moving: true },
    { name: "a lamp", kind: "light", bearing: { cell: [59, 59] } },
  ]);
  const [boat, figure, dog, lamp] = shown.things;
  assert.equal(shown.things.length, 4);
  assert.deepEqual([boat.x, boat.y, boat.beyond], [hero.x, 0, { direction: "n", feet: 200 }], "200 ft north is past the grid: the top edge above the hero, with the distance");
  assert.equal(boat.water, "own", "no water on this place: the boat brings its own");
  assert.ok(figure.y === 0 && Math.abs(figure.x - boat.x) === 1 && figure.water === null, "the figure beside the boat, on the same edge");
  assert.deepEqual([dog.x, dog.y, dog.beyond, dog.moving], [hero.x + 2, hero.y, null, true], "10 ft east is two cells");
  assert.deepEqual([lamp.x, lamp.y], [cols - 1, rows - 1], "a cell past the grid is clamped onto it");
  const cells = new Set([...place.tokens, ...shown.things].map((row) => `${row.x},${row.y}`));
  assert.equal(cells.size, place.tokens.length + 4, "one person or thing a cell");
  assert.notEqual(shown.key, place.key, "the things change what is drawn");
  assert.deepEqual(withThingsInSight(place, null).things, [], "no list: nothing");
  assert.deepEqual(withThingsInSight(place, [{ junk: true }]).things, []);
  assert.equal(withThingsInSight(place, []).key, place.key);
});

test("a boat floats on the place's own water when it lies near the bearing (a ford's stream), else on its own patch", () => {
  const water = Array.from({ length: 20 }, (_, x) => [x, 3]);
  const place = { key: "k", tokens: [{ ref: "h", entityId: "h", name: "Ada", initials: "A", side: "party", hero: true, x: 10, y: 8, point: { x: 0.5, y: 0.5 }, hotspot: null, portrait: null, placedBy: "free" }],
    hotspots: [], labels: [], backRows: 1,
    state: { grid: { cols: 20, rows: 10, feetPerCell: 5 }, theme: { ground: "earth", cover: "stone", difficult: "water", wall: "stone", elevation: "stone" }, features: [{ key: "stream", kind: "difficult", label: "", cells: water }] } };
  const near = withThingsInSight(place, [{ name: "a punt", kind: "boat", bearing: { direction: "n", feet: 30 } }]).things[0];
  assert.deepEqual([near.x, near.y, near.water], [10, 3, "place"], "30 ft north is a cell off the stream: it floats on the stream");
  const far = withThingsInSight(place, [{ name: "a punt", kind: "boat", bearing: { direction: "s", feet: 5 } }]).things[0];
  assert.equal(far.water, "own", `the stream is more than ${WATER_SNAP_CELLS} cells away: its own patch`);
  const dry = withThingsInSight({ ...place, state: { ...place.state, theme: { ...place.state.theme, difficult: "stone" } } }, [{ name: "a punt", kind: "boat", bearing: { direction: "n", feet: 30 } }]).things[0];
  assert.equal(dry.water, "own", "difficult ground that is not water is not water");
});

test("the surface: the latest committed game turn's list on the party's own place, the markers over the grid, the DM's state line", async () => {
  const surface = read("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /turn\.mode === "game" && turn\.status === "committed"\)\.at\(-1\)\?\.inSight/);
  assert.match(surface, /view\.locationId === currentId \? withThingsInSight\(topDown, sightList\)\.things : \[\]/);
  assert.match(surface, /things=\{placeThings\}/);
  assert.match(read("src/components/live2d/engine/gl-place-map.tsx"), /things=\{things\}/);
  const map = read("src/components/live2d/engine/gl-battle-map.tsx");
  assert.match(map, /data-thing=\{row\.key\} data-kind=\{row\.kind\}/);
  assert.match(map, /data-things=\{JSON\.stringify/);
  assert.match(map, /row\.water === "own" && <span className=\{s\.sightWater\}/);
  const { lastInSight } = await import("../src/lib/gameplay/dm-loop/context.ts");
  const turns = [
    { id: "t1", status: "committed", mode: "game", inSight: [{ name: "a lighter", kind: "boat", bearing: { direction: "n", feet: 200 } }] },
    { id: "t2", status: "committed", mode: "companion" },
    { id: "t3", status: "generating", mode: "game" },
  ];
  assert.deepEqual(lastInSight(turns, "t3"), { inSightAtTheEndOfLastTurn: ["a lighter (boat, n 200 ft)"] }, "a talk with a companion does not end the list");
  assert.deepEqual(lastInSight([...turns, { id: "t4", status: "committed", mode: "game" }], "t5"), {}, "the beat ended without it");
});
