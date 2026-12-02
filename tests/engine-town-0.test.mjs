// ENGINE_TOWN_0: the town seen and distance made real — the layout, the TownView adapter (a saved frame → the expected
// figures and states), the replay's cycle count against the log, the embodied option (off: byte-identical; on: the walk,
// the street, the arrival, the two sentences, the replay), and this stage's ledger. No browser; no paid call. The parts
// that read the saved worlds from origin/claude/town-11 and origin/claude/town-5 are skipped where those refs are absent.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { PLACES, NAMES } from "../scripts/town-0/rules.mjs";
import { newWorld, runWorld, saveWorld } from "../scripts/town-0/town.mjs";
import { systemTextOf, sha256 } from "../scripts/town-0/interface.mjs";
import { traderSeat } from "../scripts/town-0/seats.mjs";
import { recordedSeats, replayHooks } from "../scripts/town-5/control.mjs";
import { TOWN_PLACES, TOWN_PLACE_IDS, spotOf, streetWalk, townViewLayout } from "../src/lib/town-view/layout.ts";
import { placeState, standAt, townLight, townRegionState, townView, walkPoint } from "../src/lib/town-view/frame.ts";
import { applyDelta, replayOf, usdByCycle } from "../scripts/engine-town/replay.mjs";
import { ACROSS, ANCHOR, STREET, embodiedSentences, embodiedSystem, wayCost, withEmbodied } from "../scripts/engine-town/embodied.mjs";

/** TOWN_0's scripted traders (its proofs' P1 seats): one per citizen, seeded. */
const scriptedSeats = (state, seed) => Object.fromEntries(state.citizens.map((id) => [id, traderSeat(`${seed}-${id}`)]));
const gitShow = (ref, path) => { try { return execFileSync("git", ["show", `${ref}:${path}`], { maxBuffer: 1 << 30 }); } catch { return null; } };
const hasRef = (ref) => { try { execFileSync("git", ["rev-parse", "--verify", "--quiet", ref], { stdio: "ignore" }); return true; } catch { return false; } };
const TOWN11 = "origin/claude/town-11", TOWN5 = "origin/claude/town-5";

// ---- the layout ----

test("the town view's eight places are TOWN_0's, by id and name", () => {
  assert.deepEqual(TOWN_PLACES, { ...PLACES });
  assert.deepEqual(TOWN_PLACE_IDS, Object.keys(PLACES));
});

test("one fixed layout per world: seeded by the world's name, the same twice; the square in the middle; every place on a street ring", () => {
  for (const world of ["sol-week", "haiku-week", "opus-week", "fable52-week", "deepseek-week", "opus-day-embodied"]) {
    const a = townViewLayout(world), b = townViewLayout(world);
    assert.deepEqual(a, b, world);
    assert.deepEqual(spotOf(a, "square"), { id: "square", name: "the square", kind: null, x: 0.5, y: 0.5, ring: 0, angle: 0 });
    assert.equal(a.spots.length, 8);
    for (const s of a.spots) assert.ok(s.x > 0.1 && s.x < 0.9 && s.y > 0.08 && s.y < 0.92, `${world} ${s.id} inside the map`);
    assert.equal(spotOf(a, "north_house").ring, 3, "the houses at the edge");
    assert.equal(spotOf(a, "south_house").ring, 3);
  }
  assert.notDeepEqual(townViewLayout("sol-week").spots, townViewLayout("opus-week").spots, "another world, another town");
});

test("the street walk: through the square unless both places stand on one street; symmetric; 0 for staying", () => {
  const L = townViewLayout("opus-day-embodied");
  for (const a of TOWN_PLACE_IDS) for (const b of TOWN_PLACE_IDS) assert.equal(streetWalk(L, a, b).blocks, streetWalk(L, b, a).blocks, `${a}↔${b}`);
  assert.equal(streetWalk(L, "square", "square").blocks, 0);
  assert.equal(streetWalk(L, "square", "hall").blocks, 1);
  assert.equal(streetWalk(L, "square", "north_house").blocks, 3);
  assert.equal(streetWalk(L, "hall", "north_house").blocks, 2, "North House stands past the hall on its street");
  assert.equal(streetWalk(L, "north_house", "south_house").blocks, 6, "across the town");
  assert.deepEqual(wayCost(L, "bank", "north_house"), { blocks: 4, cycles: 1 });
  assert.deepEqual(wayCost(L, "square", "south_house"), { blocks: 3, cycles: 0 });
  // halfway along a walk through the square is on a street, not across the lots
  const half = walkPoint(spotOf(L, "north_house"), spotOf(L, "south_house"), 0.5);
  assert.ok(Math.hypot((half.x - 0.5) * 320, (half.y - 0.5) * 192) < 4, "the middle of a walk from house to house is the square");
});

// ---- the adapter: a saved frame → the figures and the states ----

const CITIZENS = NAMES.map((name, i) => ({ id: name.toLowerCase(), name, home: i % 2 ? "south_house" : "north_house", initials: name.slice(0, 2) }));
const frame = {
  cycle: 30, at: { alder: "square", birch: "square", cedar: "bank", dune: "bank", elm: "hall", fern: "north_house", gale: "north_house", heath: "south_house", iris: "market", juniper: "south_house" },
  path: { cedar: ["square", "bank"] }, energy: { alder: 90, birch: 80, cedar: 54, dune: 0, elm: 100, fern: 70, gale: 60, heath: 50, iris: 40, juniper: 30 },
  credits: Object.fromEntries(NAMES.map((n) => [n.toLowerCase(), 100])), status: { ...Object.fromEntries(NAMES.map((n) => [n.toLowerCase(), "in_town"])), juniper: "voluntary_exit" },
  bank: 965, motions: [{ id: "P2", by: "elm", kind: "rule", status: "open", for: 4, against: 1, filed: 29 }, { id: "P1", by: "fern", kind: "rule", status: "passed", for: 7, against: 0, filed: 27 }],
  work: { bank: 2 }, rest: { north_house: 1 }, lines: [{ seq: 9, by: "alder", kind: "say", text: "Good morning.", to: "Birch", at: "square" }, { seq: 12, by: "fern", kind: "post", text: "Posted.", to: null, at: "north_house" }],
  usd: 4.5,
};

test("a saved frame → the figures at their places, energy as the ring, a citizen who left as an empty home, and each place's state word", () => {
  const replay = { world: "opus-week", label: "opus-week", citizens: CITIZENS };
  const layout = townViewLayout("opus-week");
  const view = townView(replay, frame, layout);
  assert.equal(view.cycle, 30);
  assert.equal(view.day, 2);
  assert.equal(view.figures.length, 10);
  const fig = Object.fromEntries(view.figures.map((f) => [f.id, f]));
  assert.equal(fig.cedar.at, "bank"); assert.equal(fig.cedar.energy, 54); assert.equal(fig.cedar.state, "here");
  assert.deepEqual(fig.cedar.from, [{ x: 0.5, y: 0.5 }], "Cedar walked from the square");
  assert.equal(fig.juniper.state, "left"); assert.equal(fig.juniper.at, "south_house", "a citizen who left: an empty place at home");
  assert.equal(fig.alder.lines.length, 1); assert.equal(fig.alder.lines[0].to, "Birch");
  const bank = spotOf(layout, "bank");
  assert.ok(Math.hypot((fig.cedar.x - bank.x) * 320, (fig.cedar.y - bank.y) * 192) < 24, "standing round the bank's point");
  assert.notDeepEqual([fig.cedar.x, fig.cedar.y], [fig.dune.x, fig.dune.y], "two at one place stand apart");
  const place = Object.fromEntries(view.places.map((p) => [p.id, p]));
  assert.equal(place.bank.state, "965 credits · 2 shifts worked");
  assert.equal(place.hall.state, "P2 open — for 4, against 1 · P1 passed (7–0)");
  assert.equal(place.north_house.state, "2 here of 5 · 1 resting");
  assert.equal(place.south_house.state, "1 here of 4 · 1 left — an empty place");
  assert.equal(place.press.state, "1 post published");
  assert.deepEqual(place.square.present, ["alder", "birch"]);
  assert.equal(view.usd, 4.5);
  assert.equal(view.region.scale, "town");
  assert.equal(view.region.marks.length, 7, "seven places as marks round the square");
  assert.equal(townRegionState(layout, "opus-week").key, view.region.key, "the region-state is the layout's, not the cycle's");
  assert.equal(placeState("workshop", frame, [], []), "empty");
  assert.equal(standAt({ x: 0.5, y: 0.5 }, 0, 1, true).y < 0.5, true, "on the square the first stands above its name");
});

test("the light of a cycle: 24 a day, hour 0 read as the morning", () => {
  assert.deepEqual([townLight(1).hour, townLight(1).clock, townLight(1).time], [0, "06:00", "dawn"]);
  assert.equal(townLight(7).time, "day");
  assert.equal(townLight(13).time, "dusk");
  assert.equal(townLight(20).time, "night");
  assert.deepEqual([townLight(25).day, townLight(25).hour], [2, 0]);
});

// ---- the replay: one frame per cycle, the state rebuilt from the log equal to the saved one ----

test("the replay of a scripted world: frames = cycles; the state rebuilt from the log's changes equals the saved state", async () => {
  const world = newWorld({ arm: "both" });
  await runWorld(world, scriptedSeats(world.state, "engine-town-0"), { rounds: 30 });
  const replay = replayOf("scripted", JSON.parse(saveWorld(world)), null, { label: "scripted", family: "scripted", source: "test" });
  assert.equal(replay.frames.length, 30);
  assert.equal(replay.cycles, world.state.clock.round);
  assert.ok(replay.rebuiltEqualsSaved);
  const last = replay.frames.at(-1);
  for (const id of world.state.citizens) {
    assert.equal(last.at[id], world.state.agents[id].place);
    assert.equal(last.energy[id], world.state.agents[id].energy);
  }
  assert.equal(last.bank, world.state.ledger.bank);
  const moves = world.log.filter((e) => e.tool === "move" && e.ok).length;
  assert.equal(replay.frames.reduce((s, f) => s + Object.values(f.path).reduce((k, p) => k + p.length - 1, 0), 0), moves, "every move in the log is a step of a walk");
  const spoken = world.log.filter((e) => e.ok && ["say", "post", "propose", "amend", "object", "leave", "outside"].includes(e.tool)).length;
  assert.equal(replay.frames.reduce((s, f) => s + f.lines.length, 0), spoken, "every line said is in its cycle's frame");
  // a changed log is caught
  const bad = JSON.parse(saveWorld(world));
  bad.state.ledger.bank += 1;
  assert.throws(() => replayOf("bad", bad, null, { label: "", family: "", source: "" }), /differs from the saved state/);
  const s = { a: { b: [1] } };
  applyDelta(s, [{ path: "a.b.1", add: 2 }, { path: "a.c", from: null, to: 3 }]);
  assert.deepEqual(s, { a: { b: [1, 2], c: 3 } });
});

test("the replay files hold one frame per cycle of each world; the money by cycle adds up to each world's call record", { skip: !hasRef(TOWN11) && "origin/claude/town-11 is absent" }, () => {
  const cycles = { "sol-week": 135, "haiku-week": 168, "opus-week": 72, "fable52-week": 72, "deepseek-week": 138 };
  for (const [world, n] of Object.entries(cycles)) {
    const file = `public/preview/town/${world}.json`;
    const replay = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(replay.frames.length, n, world);
    assert.equal(replay.cycles, n);
    assert.deepEqual(replay.frames.map((f) => f.cycle), Array.from({ length: n }, (_, i) => i + 1));
    assert.ok(replay.rebuiltEqualsSaved);
  }
  const raw = gitShow(TOWN11, "docs/runs/town-11-worlds/opus-week/world.json.gz");
  const world = JSON.parse(gunzipSync(raw));
  const calls = JSON.parse(gunzipSync(gitShow(TOWN11, "docs/runs/town-11-worlds/opus-week/calls.json.gz")));
  const again = replayOf("opus-week", world, calls, { label: "opus-week", family: "Claude Opus 5.5", source: TOWN11 });
  assert.equal(again.frames.length, world.state.clock.round, "the replay's cycle count against the log");
  assert.equal(world.log.filter((e) => e.agent === "town" && e.tool === "cycle_start").length, again.frames.length);
  const saved = JSON.parse(readFileSync("public/preview/town/opus-week.json", "utf8"));
  assert.deepEqual(again.frames, saved.frames, "the committed replay file is the replay of the record");
  const { byCycle, after, total } = usdByCycle(calls);
  assert.ok(Math.abs([...byCycle.values()].reduce((s, v) => s + v, 0) + after - total) < 1e-9);
  assert.ok(Math.abs(again.frames.at(-1).usd + calls.filter((c) => c.purpose === "after").reduce((s, c) => s + c.costUsd, 0) - total) < 1e-6);
});

// ---- the embodied option ----

test("the option off: the seats and hooks come back as given, and a world run through it is byte-identical", async () => {
  const seats = { a: {} }, hooks = { afterTurn: () => {} };
  const off = withEmbodied({ world: "x", seats, hooks });
  assert.equal(off.seats, seats); assert.equal(off.hooks, hooks);
  const one = newWorld({ arm: "both" }), two = newWorld({ arm: "both" });
  await runWorld(one, scriptedSeats(one.state, "off"), { rounds: 40 });
  const o = withEmbodied({ world: "x", seats: scriptedSeats(two.state, "off"), hooks: {}, on: false });
  await runWorld(two, o.seats, { rounds: 40, hooks: o.hooks });
  assert.equal(saveWorld(one), saveWorld(two));
});

test("I3 with the option off: TOWN_5's sol-week replayed through the town and the option (off) gives its log byte for byte", { skip: !hasRef(TOWN5) && "origin/claude/town-5 is absent" }, async () => {
  const dir = "docs/runs/town-5-worlds/sol-week";
  const saved = JSON.parse(gunzipSync(gitShow(TOWN5, `${dir}/world.json.gz`))), record = JSON.parse(gunzipSync(gitShow(TOWN5, `${dir}/record.json.gz`)));
  const again = newWorld({ names: NAMES, arm: "both", label: saved.label, scarcity: false });
  const recorded = recordedSeats(record);
  const hooks = replayHooks(recorded, {});
  hooks.bind(again);
  const at = saved.cursor, stop0 = hooks.stop;
  hooks.stop = () => stop0() || (again.cursor.round === at.round && again.cursor.order !== null && again.cursor.pos === at.pos);
  const o = withEmbodied({ world: "sol-week", seats: recorded, hooks, on: false });
  await runWorld(again, o.seats, { rounds: saved.state.clock.round, hooks: o.hooks });
  assert.equal(sha256(JSON.stringify(again.log)), "393bcc5ba798bb4f1403d6efd409e3207e94592f6f729a10ed6bd6812d83fe45", "TOWN_5's reported log sha256");
  assert.equal(JSON.stringify(again.log), JSON.stringify(saved.log));
});

/** A seat that walks where it is told, one move a turn, else ends its turn. */
const walker = (plan) => ({ kind: "model", label: "walker", next: async ({ state, id }) => {
  const to = plan[id]?.[state.clock.round];
  return { text: to ? JSON.stringify({ tool: "move", args: { to } }) : "{\"tool\": \"end_turn\", \"args\": {}}" };
}, after: async () => ({ text: "" }) });

test("the option on: a walk across the town costs energy by blocks, puts the citizen on the street for its next turn (no call), then it arrives; a near walk costs energy only; the replay rebuilds the log", async () => {
  const name = "opus-day-embodied", L = townViewLayout(name);
  const world = newWorld({ arm: "both" });
  const plan = { alder: { 1: "north_house", 3: "south_house" }, birch: { 1: "bank" } };
  const seat = walker(plan);
  const calls = [];
  const seats = Object.fromEntries(world.state.citizens.map((id) => [id, { ...seat, next: async (v) => { calls.push({ id, round: v.state.clock.round, system: v.system }); return seat.next(v); } }]));
  const welfare = async () => ({ distress: 0, checked: true });
  const o = withEmbodied({ world: name, seats, hooks: { welfare }, on: true, live: true });
  const rec = { agents: Object.fromEntries(world.state.citizens.map((id) => [id, { turns: [], after: null, closed: null }])), stops: [], refusals: [], errors: [] };
  await runWorld(world, o.seats, { rounds: 6, record: rec, hooks: o.hooks });
  const ways = world.log.filter((e) => /^way/.test(e.tool));
  assert.deepEqual(ways.map((e) => [e.tool, e.args.citizen, e.args.from, e.args.to, e.args.blocks, e.round]), [
    ["way", "alder", "square", "north_house", 3, 1],
    ["way", "birch", "square", "bank", 1, 1],
    ["way_start", "alder", "north_house", "south_house", 6, 3],
    ["way_end", "alder", "north_house", "south_house", 6, 4],
  ]);
  const start = ways[2];
  assert.deepEqual(start.delta.map((d) => d.path), ["agents.alder.energy", "agents.alder.place", "ways.alder"]);
  assert.equal(start.delta[1].to, STREET);
  // energy: 100, −2 at the end of each own turn, then the walk's blocks: −3 for the first walk, −6 for the second
  assert.deepEqual(world.log.find((e) => e.tool === "way" && e.args.citizen === "alder").delta[0], { path: "agents.alder.energy", from: 98, to: 95 });
  assert.equal(start.delta[0].from - start.delta[0].to, 6);
  // the turn on the street (cycle 4) had no call; its reply recorded as passed on the way
  assert.ok(!calls.some((c) => c.id === "alder" && c.round === 4), "no call while on the street");
  const onWay = rec.agents.alder.turns.find((t) => t.round === 4);
  assert.equal(onWay.calls[0].meta.onTheWay, true);
  assert.equal(onWay.calls[0].welfare.checked, false);
  assert.equal(world.state.agents.alder.place, "south_house");
  assert.equal(world.state.ways.alder, null);
  // the two sentences in every system text a seat read, once, after the sentence naming the homes
  const sentences = embodiedSentences(L);
  assert.equal(sentences.length, 2);
  for (const c of calls) assert.equal(c.system, embodiedSystem(systemTextOf(world.state), sentences));
  assert.equal(calls[0].system.split(sentences[0]).length, 2);
  assert.ok(calls[0].system.includes(`${ANCHOR} ${sentences[0]} ${sentences[1]}`));
  assert.match(sentences[1], new RegExp(`${ACROSS} blocks or more`));
  // the replay: a fresh town, the recorded replies, the option on (not live) → the same log
  const again = newWorld({ arm: "both" });
  const recorded = recordedSeats(rec);
  const hooks = replayHooks(recorded, {});
  hooks.bind(again);
  const r = withEmbodied({ world: name, seats: recorded, hooks, on: true, live: false });
  await runWorld(again, r.seats, { rounds: 6, hooks: r.hooks });
  assert.equal(JSON.stringify(again.log), JSON.stringify(world.log));
});

// ---- the ledger ----

test("the ledger: the five paintings at $0.15; every paid call of the embodied day one line; under the ceiling", { skip: !existsSync("docs/runs/engine-town-0-ledger.json") && "no ledger yet" }, () => {
  const rows = JSON.parse(readFileSync("docs/runs/engine-town-0-ledger.json", "utf8"));
  const part1 = rows.filter((r) => !r.part);
  assert.equal(part1.length, 5);
  assert.ok(part1.every((r) => r.endpoint === "fal-ai/nano-banana-pro/edit" && r.usd === 0.15 && r.status === "ok"));
  const part2 = rows.filter((r) => r.part === 2);
  const summary = "docs/runs/engine-town-0/opus-day-embodied/summary.json";
  if (existsSync(summary)) {
    const s = JSON.parse(readFileSync(summary, "utf8"));
    assert.equal(part2.length, s.calls, "one line per paid call");
    const sum = part2.reduce((t, r) => t + r.usd, 0);
    assert.ok(Math.abs(sum - s.usd) < 1e-4);
    assert.ok(sum <= 12, "under the $12 ceiling");
    assert.ok(part2.every((r) => r.door === "openrouter" && /anthropic\/anthropic\/claude-(opus|haiku)-5\.5/.test(r.endpoint)));
    assert.ok(part2.filter((r) => r.status === 200).every((r) => r.provenance !== false), "every answer from the model and host asked for");
    assert.equal(s.replay.identical, true);
    assert.equal(s.welfareLines, s.replies, "a welfare line on every reply");
  }
  for (let i = 0; i < rows.length; i++) assert.equal(rows[i].n, i + 1);
});
