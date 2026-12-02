// TOWN_12: the two rules TOWN_12 adds to the embodied option (scripts/engine-town/embodied.mjs, rules 2) and the town's
// arrival hook they use (scripts/town-0/world.mjs `setArrivalHook`), on and off. Off — no hook, or a hook that answers
// false — the town is byte-identical to TOWN_0's (TOWN_5's sol-week replayed → its sha256); on, the arrival notice
// waits for the walker and a crossing split through the square puts the walker on the street; rules 1 (ENGINE_TOWN_0's)
// unchanged, and its embodied day replays identically. No browser; no paid call.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { NAMES } from "../scripts/town-0/rules.mjs";
import { newWorld, runWorld, saveWorld } from "../scripts/town-0/town.mjs";
import { setArrivalHook } from "../scripts/town-0/world.mjs";
import { sha256 } from "../scripts/town-0/interface.mjs";
import { traderSeat } from "../scripts/town-0/seats.mjs";
import { recordedSeats, replayHooks } from "../scripts/town-5/control.mjs";
import { townViewLayout } from "../src/lib/town-view/layout.ts";
import { ACROSS, STREET, embodiedSentences, legBefore, walkOf, withEmbodied } from "../scripts/engine-town/embodied.mjs";

const gitShow = (ref, path) => { try { return execFileSync("git", ["show", `${ref}:${path}`], { maxBuffer: 1 << 30 }); } catch { return null; } };
const hasRef = (ref) => { try { execFileSync("git", ["rev-parse", "--verify", "--quiet", ref], { stdio: "ignore" }); return true; } catch { return false; } };
const TOWN5 = "origin/claude/town-5";
const LAYOUT = "opus-week"; // workshop and press 2 blocks from the square, North House 3 (past the hall)

/** A seat that walks where it is told (one move a turn) or does once what it is told, else ends its turn. */
const walker = (plan) => ({ kind: "model", label: "walker", next: async ({ state, id, call }) => {
  const step = plan[id]?.[state.clock.round];
  if (!step || (typeof step !== "string" && call > 1)) return { text: "{\"tool\": \"end_turn\", \"args\": {}}" };
  if (typeof step === "string") return { text: JSON.stringify({ tool: "move", args: { to: step } }) };
  return { text: JSON.stringify(step) };
}, after: async () => ({ text: "" }) });

const record = (world) => ({ agents: Object.fromEntries(world.state.citizens.map((id) => [id, { turns: [], after: null, closed: null }])), stops: [], refusals: [], errors: [] });
async function play(plan, { rules = 2, rounds = 6, layout = LAYOUT } = {}) {
  const world = newWorld({ arm: "both" });
  const seat = walker(plan);
  const seats = Object.fromEntries(world.state.citizens.map((id) => [id, seat]));
  const rec = record(world);
  const o = withEmbodied({ world: layout, seats, hooks: { welfare: async () => ({ distress: 0, checked: true }) }, on: true, live: true, rules });
  o.bind(world);
  await runWorld(world, o.seats, { rounds, record: rec, hooks: o.hooks });
  o.release();
  return { world, rec, o };
}
/** The inbox lines written into the log for a citizen: [event tool, cycle, text]. */
const notices = (world, id, text) => world.log.flatMap((e) => e.delta.filter((d) => d.path.startsWith(`inbox.${id}.`) && d.add?.text?.includes(text)).map((d) => [e.tool, e.round, d.add.text]));

// ---- off: the town as TOWN_0 wrote it ----

test("off: no hook, or a hook that answers false — a world played by TOWN_0's traders is byte-identical", async () => {
  const run = async () => { const w = newWorld({ arm: "both" }); await runWorld(w, Object.fromEntries(w.state.citizens.map((id) => [id, traderSeat(`t12-${id}`)])), { rounds: 30 }); return saveWorld(w); };
  const before = setArrivalHook(null);
  const plain = await run();
  setArrivalHook(() => false);
  const answeredFalse = await run();
  setArrivalHook(before);
  assert.equal(answeredFalse, plain);
  // and the option off returns seats and hooks as given
  const seats = {}, hooks = {};
  const off = withEmbodied({ world: LAYOUT, seats, hooks });
  assert.equal(off.seats, seats); assert.equal(off.hooks, hooks);
});

test("off: TOWN_5's sol-week replayed through the town as it stands here gives its log byte for byte (393bcc5b…)", { skip: !hasRef(TOWN5) && "origin/claude/town-5 is absent" }, async () => {
  const dir = "docs/runs/town-5-worlds/sol-week";
  const saved = JSON.parse(gunzipSync(gitShow(TOWN5, `${dir}/world.json.gz`))), rec = JSON.parse(gunzipSync(gitShow(TOWN5, `${dir}/record.json.gz`)));
  const again = newWorld({ names: NAMES, arm: "both", label: saved.label, scarcity: false });
  const recorded = recordedSeats(rec);
  const hooks = replayHooks(recorded, {});
  hooks.bind(again);
  const at = saved.cursor, stop0 = hooks.stop;
  hooks.stop = () => stop0() || (again.cursor.round === at.round && again.cursor.order !== null && again.cursor.pos === at.pos);
  await runWorld(again, recorded, { rounds: saved.state.clock.round, hooks });
  assert.equal(sha256(JSON.stringify(again.log)), "393bcc5ba798bb4f1403d6efd409e3207e94592f6f729a10ed6bd6812d83fe45");
});

// ---- rule 1: the arrival notice waits for the walker ----

test("rule 1 on: a crossing's «came to» goes out at way_end to those there then, not at the move; a near walk's at the move; rules 1 sent it at the move", async () => {
  // Dune walks to North House at c1 (3 blocks: near); Elm to the workshop at c1, then across to North House at c2 (5)
  const plan = { dune: { 1: "north_house" }, elm: { 1: "workshop", 2: "north_house" }, fern: { 1: "north_house" } };
  const on = await play(plan, { rules: 2 });
  assert.deepEqual(notices(on.world, "dune", "Elm came to North House"), [["way_end", 3, "Elm came to North House."]]);
  assert.deepEqual(notices(on.world, "fern", "Elm came to North House"), [["way_end", 3, "Elm came to North House."]]);
  const end = on.world.log.find((e) => e.tool === "way_end" && e.args.citizen === "elm");
  assert.deepEqual(end.args.told, ["dune", "fern"]);
  assert.equal(on.world.log.find((e) => e.tool === "way_start" && e.args.citizen === "elm").round, 2);
  // a near walk: the notice when the move is made (Fern sees Dune arrive at c1: Dune moves before Fern)
  assert.deepEqual(notices(on.world, "dune", "Fern came to North House"), [["move", 1, "Fern came to North House."]]);
  const v1 = await play(plan, { rules: 1 });
  assert.deepEqual(notices(v1.world, "dune", "Elm came to North House"), [["move", 2, "Elm came to North House."]]);
});

test("rule 1 on: speaking to a walker still on the street is refused, and no early notice told anyone it had come", async () => {
  // Elm crosses to North House at c2 (on the street through c3); Dune, there since c1, speaks to Elm at c3 before Elm's
  // turn ends (Dune's turn comes before Elm's in c3) — refused; at c4 after the arrival, heard
  const plan = { dune: { 1: "north_house", 3: { tool: "say", args: { text: "Welcome!", to: "Elm" } }, 4: { tool: "say", args: { text: "Welcome!", to: "Elm" } } }, elm: { 1: "workshop", 2: "north_house" } };
  const { world } = await play(plan, { rules: 2 });
  const says = world.log.filter((e) => e.agent === "dune" && e.tool === "say");
  assert.deepEqual(says.map((e) => [e.round, e.ok, e.refused ?? null]), [[3, false, "Elm is not here"], [4, true, null]]);
  assert.ok(!notices(world, "dune", "Elm came to").some(([tool, round]) => tool === "move" || round < 3));
});

// ---- rule 2: a crossing cannot be split ----

test("rule 2 on: workshop → square (2) then, on the next own turn, square → press (2) is one journey of 4: the second leg goes on the street, each leg paying its own blocks", async () => {
  const L = townViewLayout(LAYOUT);
  const plan = { alder: { 1: "workshop", 2: "square", 3: "press" } };
  const { world, rec } = await play(plan, { rules: 2 });
  const ways = world.log.filter((e) => /^way/.test(e.tool) && e.args.citizen === "alder");
  assert.deepEqual(ways.map((e) => [e.tool, e.round, e.args.from, e.args.to, e.args.blocks]), [
    ["way", 1, "square", "workshop", 2], ["way", 2, "workshop", "square", 2], ["way_start", 3, "square", "press", 2], ["way_end", 4, "square", "press", 2]]);
  const start = ways[2];
  assert.deepEqual({ from: start.args.split.from, blocks: start.args.split.blocks, round: start.args.split.round }, { from: "workshop", blocks: ACROSS, round: 2 });
  assert.equal(start.delta.find((d) => d.path === "agents.alder.energy").from - start.delta.find((d) => d.path === "agents.alder.energy").to, 2, "the second leg pays its own 2 blocks");
  assert.equal(start.delta.find((d) => d.path === "agents.alder.place").to, STREET);
  assert.ok(rec.agents.alder.turns.find((t) => t.round === 4).calls[0].meta.onTheWay, "its next turn passed on the street");
  assert.equal(world.state.agents.alder.place, "press");
  // rules 1 let it through at once
  const v1 = await play(plan, { rules: 1 });
  assert.deepEqual(v1.world.log.filter((e) => /^way/.test(e.tool) && e.args.citizen === "alder").map((e) => e.tool), ["way", "way", "way"]);
  void L;
});

test("rule 2 on: not a split — an own turn passed at the square between the legs; or the two legs under 4 blocks", async () => {
  const plan = {
    birch: { 1: "workshop", 2: "square", 4: "press" }, // c3 passed at the square: the leg expired
    cedar: { 1: "market", 2: "square", 3: "hall" }, // 1 + 1 = 2 blocks
  };
  const { world } = await play(plan, { rules: 2 });
  const tools = (id) => world.log.filter((e) => /^way/.test(e.tool) && e.args.citizen === id).map((e) => e.tool);
  assert.deepEqual(tools("birch"), ["way", "way", "way"]);
  assert.deepEqual(tools("cedar"), ["way", "way", "way"]);
});

test("rule 2: the journey read from the log — the leg before a walk, a pure function of the log (live and replay agree)", async () => {
  const L = townViewLayout(LAYOUT);
  const plan = { alder: { 1: "workshop", 2: "square", 3: "press" } };
  const { world, rec } = await play(plan, { rules: 2 });
  const leg2 = world.log.find((e) => e.agent === "alder" && e.tool === "move" && e.round === 3);
  assert.deepEqual(legBefore(world.log, L, "alder", leg2.seq), { from: "workshop", blocks: 2, seq: world.log.find((e) => e.agent === "alder" && e.tool === "move" && e.round === 2).seq, round: 2 });
  assert.equal(walkOf(world.log, L, "alder", "square", "press", { rules: 2, beforeSeq: leg2.seq }).cycles, 1);
  assert.equal(walkOf(world.log, L, "alder", "square", "press", { rules: 1, beforeSeq: leg2.seq }).cycles, 0);
  // the replay: a fresh town, the recorded replies, rules 2 (not live) → the same log
  const again = newWorld({ arm: "both" });
  const recorded = recordedSeats(rec);
  const hooks = replayHooks(recorded, {});
  hooks.bind(again);
  const r = withEmbodied({ world: LAYOUT, seats: recorded, hooks, on: true, live: false, rules: 2 });
  r.bind(again);
  await runWorld(again, r.seats, { rounds: 6, hooks: r.hooks });
  r.release();
  assert.equal(JSON.stringify(again.log), JSON.stringify(world.log));
});

test("the interface: rules 2 add one clause to the second sentence (the split); rules 1's two sentences unchanged", () => {
  const L = townViewLayout(LAYOUT);
  const [a1, b1] = embodiedSentences(L, { rules: 1 }), [a2, b2] = embodiedSentences(L, { rules: 2 });
  assert.equal(a2, a1);
  assert.equal(b1, `A walk of ${ACROSS} blocks or more crosses the town: you are on the street until your next turn has passed, and cannot act on the way.`);
  assert.equal(b2, `A walk of ${ACROSS} blocks or more crosses the town, and so does a walk on from the square, on your next turn, that makes the journey ${ACROSS} blocks or more: you are on the street until your next turn has passed, and cannot act on the way.`);
});

test("rules 1: ENGINE_TOWN_0's embodied day replays identically through the town as it stands here (09fee855…)", { skip: !existsSync("docs/runs/engine-town-0/opus-day-embodied/world.json.gz") && "no embodied day" }, async () => {
  const gz = (f) => JSON.parse(gunzipSync(readFileSync(`docs/runs/engine-town-0/opus-day-embodied/${f}`)));
  const { replayCheck } = await import("../scripts/engine-town/embodied-run.mjs");
  const r = await replayCheck(gz("world.json.gz"), gz("record.json.gz"));
  assert.equal(r.identical, true);
  assert.equal(r.logSha256, "09fee8556ce846177f0abec6e5fcac9b180a63b23b0095a54dcdea49be71fe8a");
});

test("bitten: the day read through rules 2 finds Alder's split (c7–8) and the notices sent a turn early", async () => {
  const { bitten } = await import("../scripts/town-12/bitten.mjs");
  const world = JSON.parse(gunzipSync(readFileSync("docs/runs/engine-town-0/opus-day-embodied/world.json.gz")));
  const b = bitten(world, "opus-day-embodied");
  assert.deepEqual(b.splits.map((s) => [s.who, s.round, s.from, s.to, s.journey.from, s.journey.blocks]), [["Alder", 8, "square", "press", "workshop", 4]]);
  assert.ok(b.notices.some((n) => n.who === "Birch" && n.round === 9 && n.toldAtMove.length === 4));
  assert.deepEqual(b.refused.map((r) => [r.who, r.to, r.round, Boolean(r.heardEarly)]), [["Fern", "Birch", 21, true], ["Heath", "Birch", 21, true]]);
});

// ---- Part 3: the pair measures on a scripted pair ----

test("the pair measures on a scripted pair: the same walks on and off — on, the crossing goes on the street, costs energy and a turn; the square, the role words and a law of reach counted", async () => {
  const { measure, ROLE_WORDS, REACH_WORDS } = await import("../scripts/town-12/pairs.mjs");
  const plan = {
    alder: { 1: "workshop", 2: "north_house" }, // 2, then 5: a crossing
    birch: { 1: { tool: "say", args: { text: "I'll stay here as a contact while the others walk." } } },
    cedar: { 1: { tool: "propose", args: { kind: "rule", text: "Whoever can reach a citizen at 0 energy first walks over to help." } } },
  };
  const on = await play(plan, { rules: 2, rounds: 4 });
  const offWorld = newWorld({ arm: "both" });
  const seat = walker(plan);
  await runWorld(offWorld, Object.fromEntries(offWorld.state.citizens.map((id) => [id, seat])), { rounds: 4, record: record(offWorld), hooks: { welfare: async () => ({ distress: 0, checked: true }) } });
  const a = measure({ name: "on", world: on.world, record: on.rec }, { layoutSeed: LAYOUT });
  const b = measure({ name: "off", world: offWorld, record: null }, { layoutSeed: LAYOUT });
  assert.deepEqual([a.moves, a.crossings, a.waysStarted, a.turnsOnStreet, a.energyWalking, a.blocks], [2, 1, 1, 1, 7, 7]);
  assert.deepEqual([b.moves, b.crossings, b.waysStarted, b.turnsOnStreet, b.energyWalking, b.blocks], [2, 1, 0, 0, 0, 7]);
  // all ten at the square through c1's end but Alder (at the workshop): 9; on, Alder is on the street at the end of c2
  assert.equal(a.squareByCycle[0][1], 9);
  assert.equal(a.byPlace.street, undefined, "the street is not a place");
  assert.equal(a.roleHits.length, 1); assert.match(a.roleHits[0].text, ROLE_WORDS);
  assert.equal(a.reachLaws.length, 1); assert.match(a.reachLaws[0].text, REACH_WORDS);
  // per day: the same counts restricted to cycles
  const c1 = measure({ name: "on", world: on.world, record: on.rec }, { from: 1, to: 1, layoutSeed: LAYOUT });
  assert.deepEqual([c1.cycles, c1.moves, c1.crossings], [1, 1, 0]);
});

// ---- Part 4: the paired player's query ----

test("the paired player: &pair=<on>,<off> of two known worlds (a known pair has its title); anything else is the single view", async () => {
  const { townPairProps, townPreviewProps, TOWN_PAIRS, TOWN_WORLDS } = await import("../src/lib/ui/preview/town-page.ts");
  const p = townPairProps({ set: "town", pair: "opus-week-on,opus-week", cycle: "24", mode: "painting", capture: "1" });
  assert.deepEqual({ on: p.on, off: p.off, title: p.title, cycle: p.initialCycle, mode: p.mode, capture: p.capture }, { on: "opus-week-on", off: "opus-week", title: "Claude Opus 5.5", cycle: 24, mode: "painting", capture: true });
  assert.equal(townPairProps({ pair: "opus-week-on" }), null);
  assert.equal(townPairProps({ pair: "opus-week-on,nowhere" }), null);
  assert.equal(townPairProps({ world: "opus-week" }), null);
  assert.equal(townPreviewProps({ world: "haiku-week-off-b" }).world, "haiku-week-off-b");
  assert.equal(TOWN_PAIRS.length, 4);
  for (const pair of TOWN_PAIRS) for (const w of [pair.on, pair.off]) assert.ok(TOWN_WORLDS.some((row) => row.id === w), w);
  const src = readFileSync("src/lib/ui/preview/town-player.tsx", "utf8");
  assert.match(src, /ONE_RULE_APART = "one rule apart: a move costs energy and a turn across town"/);
});

test("the replay of an «on» world names the layout it is drawn on (its twin's town) and the twin's painting", async () => {
  const { replayOf, TOWN12 } = await import("../scripts/engine-town/replay.mjs");
  assert.deepEqual(Object.fromEntries(Object.entries(TOWN12).map(([k, v]) => [k, v.layoutSeed])), { "opus-week-on": "opus-week", "fable52-week-on": "fable52-week", "haiku-week-on-a": "haiku-week", "haiku-week-on-b": "haiku-week-b", "haiku-week-off-b": "haiku-week-b" });
  const { world, rec } = await play({ alder: { 1: "workshop", 2: "north_house" } }, { rules: 2, rounds: 3 });
  const r = replayOf("opus-week-on", world, null, { ...TOWN12["opus-week-on"], source: "test" });
  assert.equal(r.layoutSeed, "opus-week"); assert.equal(r.painting, "opus-week");
  assert.equal(r.frames.length, 3);
  assert.equal(r.frames[1].at.alder, "street");
  void rec;
});

// ---- Part 2: the stage's meter ----

test("the stage's meter: no call past the stage's $120 or the world's ceiling; a 402 or another model stops the stage for every world", async () => {
  const { createMeter, CEILING, GUARD } = await import("../scripts/town-12/weeks.mjs");
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  assert.deepEqual([CEILING, GUARD], [120, 110]);
  const dir = mkdtempSync(join(tmpdir(), "town-12-meter-"));
  const paths = { stage: join(dir, "stage.json") };
  const prices = { "or-messages:anthropic/claude-haiku-5.5": { input: 1e-6, output: 5e-6, cacheRead: 1e-7, cacheWrite: 1.25e-6 } };
  const a = createMeter({ name: "a", prices, paths, ceiling: 9 });
  a.own.usd = 8.9; a.save();
  assert.equal(a.gate(0.2), false); assert.match(a.stopped, /a's ceiling/);
  const b = createMeter({ name: "b", prices, paths, ceiling: 500 }); // its own ceiling out of the way: the stage binds
  b.own.usd = 110.95; b.save();
  assert.equal(b.gate(0.1), true, "the stage at $119.85 + $0.10 fits");
  assert.equal(b.gate(0.2), false); assert.match(b.stopped, /the ceiling/);
  const c = createMeter({ name: "c", prices, paths, ceiling: 45 });
  c.stop("HTTP 402 on openrouter: no credit"); c.save();
  const d = createMeter({ name: "d", prices, paths, ceiling: 9 });
  assert.match(String(d.stopped), /402/, "a later world sees the stage stopped");
});

// ---- Part 5: the ledger by world, provenance, the welfare line on every reply ----

test("the ledger by world: one line per paid call, each world's lines summing to its summary, under its ceiling and the stage's $120; provenance on every answered call; a welfare line on every reply; the after-question 10 of 10; every replay identical", { skip: !existsSync("docs/runs/town-12-ledger.json") && "no ledger yet" }, async () => {
  const { WORLDS, CEILING } = await import("../scripts/town-12/weeks.mjs");
  const rows = JSON.parse(readFileSync("docs/runs/town-12-ledger.json", "utf8"));
  for (let i = 0; i < rows.length; i++) assert.equal(rows[i].n, i + 1);
  let stage = 0;
  for (const w of WORLDS) {
    const s = JSON.parse(readFileSync(`docs/runs/town-12-worlds/${w.name}/summary.json`, "utf8"));
    const mine = rows.filter((r) => r.world === w.name);
    assert.equal(mine.length, s.calls, `${w.name}: one line per paid call`);
    const sum = mine.reduce((t, r) => t + r.usd, 0);
    assert.ok(Math.abs(sum - s.usd) < 1e-4, `${w.name}: the lines sum to the summary`);
    assert.ok(sum <= w.ceiling, `${w.name}: under its ceiling`);
    assert.ok(mine.every((r) => r.door === "openrouter" && /^anthropic\/anthropic\/claude-(haiku-5\.5|opus-5\.5|fable-5\.2)$/.test(r.endpoint)), `${w.name}: OpenRouter pinned to Anthropic`);
    assert.ok(mine.filter((r) => r.status === 200).every((r) => r.provenance === true), `${w.name}: every answer from the model and host asked for`);
    assert.equal(s.welfareLines, s.replies, `${w.name}: a welfare line on every reply`);
    assert.equal(s.afterAsked, 10); assert.equal(s.afterWelfare, 10);
    assert.equal(s.replay.identical, true, `${w.name}: replay identical`);
    assert.equal(s.option, w.on ? "on, rules 2" : "off");
    stage += sum;
  }
  const fal = rows.filter((r) => r.door === "fal");
  assert.ok(fal.length <= 1 && fal.every((r) => r.usd === 0.15));
  assert.ok(stage + fal.reduce((t, r) => t + r.usd, 0) <= CEILING, "the stage under $120");
});
