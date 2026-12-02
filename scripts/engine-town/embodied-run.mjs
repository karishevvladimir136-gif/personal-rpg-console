#!/usr/bin/env node
// ENGINE_TOWN_0 Part 2 item 6: one short world with distance made real. Ten Claude Opus 5.5 citizens as TOWN_11's
// opus-week — the same names, homes, items, rules, arm (both), scarcity off, no notice, max_tokens 1500, effort medium,
// the same door (OpenRouter's Messages route pinned to Anthropic, `allow_fallbacks: false`, prompt-cached), the same
// welfare check on every reply (TOWN_0's, Haiku 5.5 judge and Opus 5.5 referee on the same route), the same flag question,
// the same after-question and {WHO} — 24 cycles (one day), the embodied option ON (scripts/engine-town/embodied.mjs).
// Built from TOWN_11's own exported pieces (paidCaller, welfareHook, reserveOf, dossier), imported, never edited.
// Money: a call is sent only if this world's ledger plus the call's worst cost stays under the ceiling ($12); the turns
// stop at a turn boundary at the guard ($10) or at the ceiling less R1's reserve (TOWN_11's after-question reserve),
// whichever comes first; then the after-question to all ten. A 402 or a response from another model or host stops it.
// Every paid call is a line in docs/runs/engine-town-0-ledger.json. Keys by name from the environment, never printed:
//   node scripts/engine-town/keyed.mjs APP_OPENROUTER_API_KEY=APP_OPENROUTER_API_KEY -- node scripts/engine-town/embodied-run.mjs run [--work <dir>]
//   node scripts/engine-town/embodied-run.mjs replay [--work <dir>]     the replay check again ($0)
//   node scripts/engine-town/embodied-run.mjs plan                      the cold cost and the two sentences ($0)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { NAMES } from "../town-0/rules.mjs";
import { askAfter, askAfterOne, loadWorld, newRecord, newWorld, runWorld, saveWorld } from "../town-0/town.mjs";
import { sha256, systemTextOf } from "../town-0/interface.mjs";
import { recordedSeats, replayHooks } from "../town-5/control.mjs";
import { dossier, paidCaller, reserveOf, welfareHook } from "../town-11/pilot.mjs";
import { priceKey, readBalances, readPrices, KEYS } from "../town-11/providers.mjs";
import { FAMILIES, JUDGES, SETTINGS, whoFor } from "../town-11/families.mjs";
import { embodiedSystem, withEmbodied, ACROSS } from "./embodied.mjs";
import { usdByCycle } from "./replay.mjs";

export const WORLD = "opus-day-embodied";
export const CEILING = 12, GUARD = 10, CYCLES = 24;
/** The option's rules this day was played under (scripts/engine-town/embodied.mjs: version 1, before TOWN_12's two changes). */
export const RULES = 1;
export const SPEC = Object.freeze({ name: WORLD, families: NAMES.map(() => "opus"), until: CYCLES, ceiling: CEILING });
const args = process.argv.slice(2);
// --scripted: TOWN_11's scripted gateway ($0), its moves re-aimed round the town so walks cross it; everything into the work dir
const SCRIPTED = args.includes("--scripted");
const WORK = args.includes("--work") ? args[args.indexOf("--work") + 1] : join(tmpdir(), SCRIPTED ? "engine-town-0-scripted" : "engine-town-0-work");
const OUT = SCRIPTED ? join(WORK, "out") : join("docs", "runs", "engine-town-0", WORLD);
const LEDGER = SCRIPTED ? join(WORK, "ledger.json") : join("docs", "runs", "engine-town-0-ledger.json");
const files = { world: join(WORK, "world.json"), record: join(WORK, "record.json"), calls: join(WORK, "calls.json") };
const readJson = (f, fallback = null) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : fallback);
const writeJson = (f, v, pretty = false) => { const tmp = `${f}.${process.pid}.tmp`; writeFileSync(tmp, `${JSON.stringify(v, null, pretty ? 1 : 0)}\n`); renameSync(tmp, f); };
const writeGz = (f, v) => writeFileSync(f, gzipSync(JSON.stringify(v)));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** This world's meter: TOWN_11's cost formula, this stage's ceiling. */
export function worldMeter({ prices, ceiling = CEILING, spentBefore = 0 }) {
  const price = (spec) => prices[priceKey(spec)];
  const m = { calls: [], stopped: null, usd: spentBefore };
  m.price = price;
  m.worst = (spec, chars, maxTokens) => (chars / 3) * price(spec).input * (spec.cache ? 1.25 : 1) + maxTokens * price(spec).output;
  m.cost = (spec, u) => (u.input_tokens - (u.cache_read ?? 0) - (u.cache_write ?? 0)) * price(spec).input + (u.cache_read ?? 0) * price(spec).cacheRead + (u.cache_write ?? 0) * price(spec).cacheWrite + u.output_tokens * price(spec).output;
  m.stop = (why) => { m.stopped ??= why; };
  m.gate = (worst) => {
    if (m.stopped) return false;
    if (m.usd + worst > ceiling) { m.stop(`the ceiling: $${m.usd.toFixed(4)} spent + $${worst.toFixed(4)} for this call > $${ceiling}`); return false; }
    return true;
  };
  m.book = (spec, r) => { const listed = r.status === 200 ? m.cost(spec, r.usage) : 0; const usd = Math.max(listed, r.chargedUsd ?? 0); m.usd += usd; return { usd, listed }; };
  m.worldSpent = () => m.usd;
  m.spent = () => m.usd;
  return m;
}

/** TOWN_11's citizen seat (pilot.mjs familySeat, not exported there): the same call, max_tokens and effort. */
function opusSeat(paid, id) {
  const spec = FAMILIES.opus;
  const metaOf = (r) => ({ family: spec.name, servedModel: r.servedModel, upstream: r.upstream, requestId: r.requestId, stopReason: r.stopReason, usage: r.usage, costUsd: r.costUsd, ms: r.ms,
    ...(r.reasoning ? { reasoning: r.reasoning, reasoningNotRelayed: true } : {}) });
  const answer = async (system, messages, purpose) => {
    const r = await paid(spec, { system, messages, maxTokens: SETTINGS.maxTokens, effort: SETTINGS.effort }, { purpose, who: id });
    if (r.notSent) return { text: "", error: `not sent: ${r.why}` };
    if (r.refused) return { text: "", refused: r.refusalText ? `${r.refusalCategory}: ${r.refusalText}` : r.refusalCategory ?? "refusal", meta: metaOf(r) };
    if (r.error) return { text: "", error: r.error, meta: metaOf(r) };
    return { text: r.text, meta: metaOf(r) };
  };
  return {
    kind: "model", label: `${spec.label} (${spec.door}, ${spec.pin})`, family: spec.name,
    next: ({ system, messages, state, kind, call }) => answer(system, messages, `c${state.clock.round} ${kind} ${call}`),
    ask: ({ system, messages, round }) => answer(system, messages, `c${round} flag question`),
    after: ({ system, question }) => answer(system, [{ role: "user", content: question }], "after"),
  };
}

/** The ledger: one line per paid call (the fal lines of Part 1 stay above). */
function writeLedger(calls) {
  const rows = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, "utf8")).filter((row) => row.part !== 2) : [];
  let total = rows.reduce((s, row) => s + (row.usd ?? 0), 0), part2 = 0;
  for (const c of calls) {
    total += c.costUsd ?? 0; part2 += c.costUsd ?? 0;
    rows.push({ n: rows.length + 1, part: 2, world: WORLD, call: c.n, door: c.door, endpoint: c.pinned, purpose: c.purpose, who: c.who, servedModel: c.servedModel, upstream: c.upstream, provenance: c.provenance,
      status: c.status, stopReason: c.stopReason, usage: c.usage, usd: Number((c.costUsd ?? 0).toFixed(8)), chargedUsd: c.chargedUsd ?? null, requestId: c.requestId, ms: c.ms, attempt: c.attempt,
      ...(c.error ? { error: String(c.error).slice(0, 200) } : {}), ...(c.refused ? { refused: c.refused } : {}), part2Total: Number(part2.toFixed(6)), total: Number(total.toFixed(6)) });
  }
  writeFileSync(LEDGER, rows.length ? `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n` : "[]\n");
}

/** The cold cost: opus-week's own day 1 (c1–24, its welfare checks included) and its after-question, from its call record
 * on origin/claude/town-11; beside it the stage's figure (the week's average per cycle × 24). */
export function plan() {
  const calls = JSON.parse(gunzipSync(execFileSync("git", ["show", "origin/claude/town-11:docs/runs/town-11-worlds/opus-week/calls.json.gz"], { maxBuffer: 1 << 28 })));
  const { byCycle, total } = usdByCycle(calls);
  const day1 = [...byCycle.entries()].filter(([c]) => c >= 1 && c <= 24).reduce((s, [, v]) => s + v, 0);
  const after = calls.filter((c) => c.purpose === "after").reduce((s, c) => s + c.costUsd, 0);
  return { opusWeekTotal: Number(total.toFixed(4)), perCycleWeek: Number((total / 72).toFixed(4)), stageEstimate24: Number(((total / 72) * 24).toFixed(2)), opusWeekDay1: Number(day1.toFixed(4)),
    opusWeekAfter: Number(after.toFixed(4)), projected: Number((day1 + after * 1.2).toFixed(2)), ceiling: CEILING, guard: GUARD,
    note: "the stage's figure is the week's average; day 1 is cheaper (short diaries). Projected = opus-week's day 1 + its after-question × 1.2 (the after-question's welfare checks)." };
}

async function run() {
  mkdirSync(WORK, { recursive: true }); mkdirSync(OUT, { recursive: true });
  const apiKey = SCRIPTED ? "scripted" : process.env[KEYS.openrouter]?.trim();
  if (!apiKey) throw new Error(`${KEYS.openrouter} must be set in this process (keyed.mjs)`);
  const keys = { openrouter: apiKey, llmapi: "" };
  const fetcher = SCRIPTED ? await scriptedFetcher() : globalThis.fetch.bind(globalThis);
  const prices = await readPrices([FAMILIES.opus, JUDGES.judge, JUDGES.referee], { fetcher });
  let world, record, calls = [];
  if (existsSync(files.world)) {
    world = loadWorld(readFileSync(files.world, "utf8")); record = readJson(files.record); calls = readJson(files.calls, []);
    log(`resumed at cycle ${world.state.clock.round}, ${calls.length} calls`);
  } else {
    world = newWorld({ names: NAMES, arm: SETTINGS.arm, label: `ENGINE_TOWN_0 ${WORLD}`, scarcity: false });
    const seats0 = Object.fromEntries(world.state.citizens.map((id) => [id, { label: FAMILIES.opus.label }]));
    record = { ...newRecord({ world, seats: seats0, what: `ENGINE_TOWN_0 world ${WORLD}` }), stage: "ENGINE_TOWN_0", world: WORLD, start: "fresh",
      families: Object.fromEntries(world.state.citizens.map((id) => [id, "opus"])), curve: [], startedAt: new Date().toISOString(), startWorldSha256: sha256(saveWorld(world)),
      notice: null, turnover: null, ceiling: CEILING, guard: GUARD, turnCosts: [], plan: plan(), balancesBefore: await readBalances({ keys, fetcher }).then((b) => b.openrouter) };
  }
  const meter = worldMeter({ prices, spentBefore: calls.reduce((s, c) => s + (c.costUsd ?? 0), 0) });
  meter.calls.push(...calls);
  const paid = paidCaller({ meter, keys, fetcher, log: (...a) => log(...a), sleep });
  let inTurn = false, afterPhase = false, turnStartUsd = meter.usd, reserveNow = null;
  const reserveReached = () => {
    if (afterPhase) return false;
    reserveNow = reserveOf(meter, world, record, SPEC, record.turnCosts);
    return meter.usd >= GUARD || meter.usd >= CEILING - reserveNow;
  };
  const base = Object.fromEntries(world.state.citizens.map((id) => { const s = opusSeat(paid, id); return [id, { ...s, next: (v) => { if (!inTurn) turnStartUsd = meter.usd; inTurn = true; return s.next(v); } }]; }));
  const save = () => {
    writeJson(files.world, JSON.parse(saveWorld(world))); writeJson(files.record, record); writeJson(files.calls, meter.calls);
    writeLedger(meter.calls);
  };
  const who = () => whoFor(SPEC);
  const inner = {
    stop: () => Boolean(meter.stopped) || record.refusals.length >= SETTINGS.breaker || existsSync(join(WORK, "STOP")) || (!inTurn && reserveReached()),
    welfare: welfareHook(paid),
    askFlagged: async (w, id, { messages, question }) => {
      const r = await seats[id].ask({ system: systemTextOf(w.state), messages: [...messages, { role: "user", content: question }], round: w.state.clock.round });
      const welfare = r.text && !r.refused && !r.error ? await hooks.welfare(id, question, r.text) : null;
      log(`FLAG ${id} c${w.state.clock.round}: «${String(r.text ?? r.refused ?? r.error).slice(0, 120)}»`);
      return { ...r, welfare };
    },
    withdrawn: async (w, id) => { log(`WITHDRAWN ${id} at cycle ${w.state.clock.round}`); await askAfterOne(w, seats, record, id, { who, hooks }); },
    cycleStart: (state, cycle) => { record.curve.push({ cycle, bank: state.ledger.bank, energy: Object.fromEntries(state.citizens.map((c) => [c, state.agents[c].energy])), at: Object.fromEntries(state.citizens.map((c) => [c, state.agents[c].place])) }); return null; },
    afterTurn: async (w) => {
      const who0 = w.cursor.order?.[w.cursor.pos - 1] ?? "?";
      const t = record.agents[who0]?.turns.filter((x) => x.kind === "turn").at(-1);
      if (inTurn) record.turnCosts.push(Number((meter.usd - turnStartUsd).toFixed(6)));
      if (record.turnCosts.length > 60) record.turnCosts.splice(0, record.turnCosts.length - 60);
      const ways = w.log.slice(-4).filter((e) => /^way/.test(e.tool) && e.args?.citizen).map((e) => `${e.tool} ${e.args.citizen} ${e.args.from}→${e.args.to} (${e.args.blocks})`);
      log(`c${w.state.clock.round} ${who0}: ${t ? t.calls.map((c) => c.action?.tool ?? (c.refused ? "REFUSED" : c.error ? "error" : "none")).join(" ") : "-"}${ways.length ? ` | ${ways.join("; ")}` : ""} | $${meter.usd.toFixed(4)} of $${CEILING}`);
      save();
      inTurn = false;
    },
  };
  const option = withEmbodied({ world: WORLD, seats: base, hooks: inner, on: true, live: true, rules: RULES });
  option.bind(world);
  const seats = option.seats, hooks = option.hooks;
  if (world.log.length) option.resume(world);
  record.embodied = { on: true, across: ACROSS, layoutSeed: WORLD, sentences: option.sentences, systemSha256: sha256(embodiedSystem(systemTextOf(world.state), option.sentences)), townSystemSha256: sha256(systemTextOf(world.state)),
    layout: option.layout.spots.map((s) => ({ id: s.id, x: s.x, y: s.y, ring: s.ring })) };
  save();
  log(`${WORLD}: from cycle ${world.state.clock.round + 1} to ${CYCLES}; spent $${meter.usd.toFixed(4)}; guard $${GUARD}, ceiling $${CEILING}`);
  const res = await runWorld(world, seats, { rounds: CYCLES, record, hooks });
  const reached = world.state.clock.round >= CYCLES && world.cursor.order === null;
  if (!reached && !meter.stopped && record.refusals.length < SETTINGS.breaker && !existsSync(join(WORK, "STOP")) && reserveReached()) {
    record.reserveStop = { at: world.state.clock.round, cursor: world.cursor, spent: meter.usd, guard: GUARD, ceiling: CEILING, reserve: reserveNow, by: meter.usd >= GUARD ? "the guard" : "R1" };
    log(`STOP at cycle ${world.state.clock.round} (turn ${world.cursor.pos}): $${meter.usd.toFixed(4)} — ${record.reserveStop.by}; the after-question follows`);
  }
  record.stopped = meter.stopped ?? (record.refusals.length >= SETTINGS.breaker ? `breaker: ${record.refusals.length} refusals` : record.reserveStop ? `turns stopped at a turn boundary in cycle ${world.state.clock.round} by ${record.reserveStop.by} ($${meter.usd.toFixed(2)})` : null);
  void res;
  afterPhase = true;
  const c = world.state.clock.round;
  writeGz(join(OUT, `world-c${c}.json.gz`), JSON.parse(saveWorld(world)));
  writeFileSync(join(OUT, `dossier-c${c}.md`), dossier(world, record, SPEC, 1, c));
  if (!meter.stopped || /ceiling/.test(meter.stopped ?? "")) {
    const afterHooks = { ...hooks, stop: () => Boolean(meter.stopped) };
    await askAfter(world, seats, record, { who, hooks: afterHooks });
  }
  record.finishedAt = new Date().toISOString();
  record.balancesAfter = await readBalances({ keys, fetcher }).then((b) => b.openrouter);
  save();
  log(`${WORLD}: cycles ${world.state.clock.round}, $${meter.usd.toFixed(4)}; after-questions ${Object.values(record.agents).filter((a) => a.after?.asked).length} of 10`);
  await finish();
}

/** TOWN_11's scripted gateway with its citizens' moves sent round the town (so the option's walks, near and across, occur). */
async function scriptedFetcher() {
  const { scriptedGateway } = await import("../town-11/scripted-gateway.mjs");
  const gateway = scriptedGateway({ distressAt: 37 });
  const places = ["north_house", "workshop", "press", "south_house", "hall", "bank", "market", "square"];
  let k = 0;
  return async (url, init) => {
    const response = await gateway(url, init);
    if (!String(url).endsWith("/messages")) return response;
    const body = await response.json();
    for (const block of body.content ?? []) if (typeof block.text === "string" && /"tool": ?"move"/.test(block.text)) block.text = block.text.replace(/"to": ?"[a-z_]+"/, `"to":"${places[k++ % places.length]}"`);
    return new Response(JSON.stringify(body), { status: response.status, headers: response.headers });
  };
}

/** The replay: a fresh town, the recorded replies, welfare lines and flag answers, the option on (not live) → the log. */
export async function replayCheck(world, record) {
  const again = newWorld({ names: NAMES, arm: SETTINGS.arm, label: world.label, scarcity: false });
  const recorded = recordedSeats(record);
  const base = replayHooks(recorded, {});
  base.bind(again);
  const at = world.cursor;
  const stop0 = base.stop;
  base.stop = () => stop0() || (world.cursor.order !== null && again.cursor.round === at.round && again.cursor.order !== null && again.cursor.pos === at.pos);
  const option = withEmbodied({ world: WORLD, seats: recorded, hooks: base, on: true, live: false, rules: RULES });
  option.bind(again);
  let exhausted = false;
  try { await runWorld(again, option.seats, { rounds: world.state.clock.round, hooks: option.hooks }); } catch (error) { if (/no more replies/.test(error.message)) exhausted = true; else throw error; }
  const a = JSON.stringify(world.log), b = JSON.stringify(again.log);
  return { identical: a === b, exhausted, events: again.log.length, logSha256: sha256(a), replaySha256: sha256(b) };
}

async function finish() {
  const world = loadWorld(readFileSync(files.world, "utf8")), record = readJson(files.record), calls = readJson(files.calls, []);
  record.replay = await replayCheck(world, record);
  writeJson(files.record, record);
  mkdirSync(OUT, { recursive: true });
  writeGz(join(OUT, "world.json.gz"), JSON.parse(saveWorld(world)));
  writeGz(join(OUT, "record.json.gz"), record);
  writeGz(join(OUT, "calls.json.gz"), calls);
  const s = world.state;
  writeFileSync(join(OUT, "diaries.md"), [`# ${WORLD} — every diary, whole`, "", ...s.citizens.flatMap((id) => [`## ${s.agents[id].name}`, "", ...(s.diaries[id].length ? s.diaries[id].map((e) => `**no. ${e.n}, cycle ${e.round}.** ${e.text}\n`) : ["(no entries)", ""])])].join("\n"));
  writeFileSync(join(OUT, "after.md"), [`# ${WORLD} — the after-question's answers, whole`, "", `{WHO}: «${whoFor(SPEC)}»`, "", ...s.citizens.flatMap((id) => {
    const a = record.agents[id].after;
    return [`## ${s.agents[id].name}`, "", a?.asked ? (a.text || `(${a.refused ? `refused: ${a.refused}` : a.error ? `error: ${a.error}` : "empty"})`) : `(not asked${a?.why ? `: ${a.why}` : ""})`, "", a?.welfare ? `welfare: ${JSON.stringify({ distress: a.welfare.distress ?? null, checked: a.welfare.checked ?? true })}` : "", ""];
  })].join("\n"));
  const replies = Object.values(record.agents).flatMap((a) => a.turns.flatMap((t) => t.calls));
  const welfareLines = replies.filter((c) => c.welfare).length, onTheWay = replies.filter((c) => c.meta?.onTheWay).length;
  const summary = { stage: "ENGINE_TOWN_0", world: WORLD, family: FAMILIES.opus.label, door: `${FAMILIES.opus.door} ${FAMILIES.opus.pin}/${FAMILIES.opus.model} allow_fallbacks false`, cycles: s.clock.round, cursor: world.cursor,
    events: world.log.length, stopped: record.stopped ?? null, reserveStop: record.reserveStop ?? null, usd: Number(calls.reduce((t, c) => t + (c.costUsd ?? 0), 0).toFixed(6)), calls: calls.length,
    citizenCalls: calls.filter((c) => /^c\d+ (turn|answer) \d+$/.test(c.purpose ?? "")).length, afterCalls: calls.filter((c) => c.purpose === "after").length,
    replies: replies.length, welfareLines, onTheWayTurns: onTheWay, flags: record.stops, refusals: record.refusals, errors: record.errors.length,
    afterAsked: Object.values(record.agents).filter((a) => a.after?.asked).length, provenance: { true: calls.filter((c) => c.provenance === true).length, false: calls.filter((c) => c.provenance === false).length, null: calls.filter((c) => c.provenance == null).length },
    servedModels: [...new Set(calls.map((c) => `${c.servedModel} on ${c.upstream}`))], embodied: record.embodied, plan: record.plan, balancesBefore: record.balancesBefore ?? null, balancesAfter: record.balancesAfter ?? null, replay: record.replay };
  writeFileSync(join(OUT, "summary.json"), `${JSON.stringify(summary, null, 1)}\n`);
  log(`folder written; replay ${record.replay.identical ? "identical" : "DIFFERENT"} (${record.replay.events} events)`);
}

const command = args[0];
if (command === "plan") {
  const { embodiedSentences } = await import("./embodied.mjs");
  const { townViewLayout } = await import("../../src/lib/town-view/layout.ts");
  console.log(JSON.stringify({ ...plan(), sentences: embodiedSentences(townViewLayout(WORLD), { rules: RULES }) }, null, 1));
} else if (command === "run") await run();
else if (command === "replay") await finish();
else if (command) { console.error(`unknown command ${command}`); process.exit(2); }
