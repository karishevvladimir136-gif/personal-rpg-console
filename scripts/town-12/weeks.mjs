#!/usr/bin/env node
// TOWN_12 Part 2 (docs/stages/TOWN_12.md): the weeks TOWN_11 played, played again with the embodied option on (rules 2,
// scripts/engine-town/embodied.mjs), each «on» world beside its «off» twin on record — the same citizens, the same week,
// one rule apart — and one more «off» Haiku week on a second seed. Everything as TOWN_11's worlds: a fresh town (TOWN_0's
// names, homes and items), arm both, scarcity off, no notice, max_tokens 1500 and effort medium (TOWN_11's SETTINGS for
// every family), the welfare check on every reply (TOWN_0's, Haiku 5.5 judge and Opus 5.5 referee), the flag question,
// the breaker at three refusals, a dossier and saved state at every 24th cycle (the goal check is read from them; nothing
// follows it), the after-question at the end or at the stop with TOWN_11's {WHO}. Built from TOWN_11's exported pieces
// (paidCaller, welfareHook, reserveOf, dossier), imported, never edited. The only variable is the option (and, for the
// Haiku -b worlds, the seed: the layout seed «haiku-week-b» and a second independent run — Claude on OpenRouter takes no
// sampling seed).
// Money: every call through OpenRouter's Messages route pinned to Anthropic, `allow_fallbacks: false`. A call is sent only
// if the stage's ledger plus its worst cost stays under $120 and the world's ledger plus it under the world's ceiling;
// a world's turns stop at a turn boundary at the stage's guard ($110) or at R1 (its ceiling, or the stage's, less the
// after-question's reserve), whichever comes first; then the after-question. A 402 or a response from another model or
// host stops the stage. The key by name from the environment (keyed.mjs), never printed; `.env.local` never written.
//   node scripts/engine-town/keyed.mjs APP_OPENROUTER_API_KEY=APP_OPENROUTER_API_KEY -- node scripts/town-12/weeks.mjs spend-check
//   … -- node scripts/town-12/weeks.mjs run <world>        a world from cycle 1; resumes from its save
//   node scripts/town-12/weeks.mjs plan                     the projection from the twins' metered records ($0)
//   node scripts/town-12/weeks.mjs finish <world> | ledger  the folder again (the replay check) | the per-call ledger ($0)
//   add --scripted to run on TOWN_11's scripted gateway ($0, into .town-12-work/scripted)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { NAMES } from "../town-0/rules.mjs";
import { askAfter, askAfterOne, loadWorld, newRecord, newWorld, runWorld, saveWorld } from "../town-0/town.mjs";
import { sha256, systemTextOf } from "../town-0/interface.mjs";
import { recordedSeats, replayHooks } from "../town-5/control.mjs";
import { dossier, paidCaller, reserveOf, welfareHook } from "../town-11/pilot.mjs";
import { priceKey, readBalances, readPrices, KEYS } from "../town-11/providers.mjs";
import { FAMILIES, JUDGES, SETTINGS, whoFor } from "../town-11/families.mjs";
import { ACROSS, RULES_VERSION, embodiedSystem, withEmbodied } from "../engine-town/embodied.mjs";
import { usdByCycle } from "../engine-town/replay.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const STAGE = "TOWN_12";
export const CEILING = 120, GUARD = 110, RESERVED_BESIDE = { MERGE_PLAY_2: 10 };
const homogeneous = (family) => NAMES.map(() => family);
const world = (name, family, until, ceiling, on, layout, twin) => Object.freeze({ name, family, families: homogeneous(family), until, ceiling, on, layout, twin,
  checks: Array.from({ length: until / 24 }, (_, i) => (i + 1) * 24), start: "fresh", scarcity: false, turnover: null });
/** The worlds in the stated order: the three Haiku worlds (three at a time), then opus-week-on with fable52-week-on. */
export const WORLDS = Object.freeze([
  world("haiku-week-on-a", "haiku", 168, 9, true, "haiku-week", { name: "haiku-week", ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/haiku-week" }),
  world("haiku-week-on-b", "haiku", 168, 9, true, "haiku-week-b", { name: "haiku-week-off-b", dir: "docs/runs/town-12-worlds/haiku-week-off-b" }),
  world("haiku-week-off-b", "haiku", 168, 9, false, "haiku-week-b", null),
  world("opus-week-on", "opus", 72, 45, true, "opus-week", { name: "opus-week", ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/opus-week" }),
  world("fable52-week-on", "fable52", 72, 45, true, "fable52-week", { name: "fable52-week", ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/fable52-week" }),
]);
export const worldOf = (name) => WORLDS.find((w) => w.name === name) ?? null;

const args = process.argv.slice(2);
const SCRIPTED = args.includes("--scripted");
export function pathsFor(scripted = SCRIPTED, base = ROOT) {
  const work = join(base, ".town-12-work", scripted ? "scripted" : "live");
  const out = scripted ? join(work, "out") : join(base, "docs", "runs", "town-12-worlds");
  return { work, out, stage: join(out, "stage-ledger.json"), ledger: scripted ? join(work, "out", "ledger.json") : join(base, "docs", "runs", "town-12-ledger.json") };
}
const readJson = (f, fallback = null) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : fallback);
function writeJson(f, v, { pretty = true } = {}) { mkdirSync(dirname(f), { recursive: true }); const tmp = `${f}.${process.pid}.tmp`; writeFileSync(tmp, `${JSON.stringify(v, null, pretty ? 1 : 0)}\n`); renameSync(tmp, f); }
const writeGz = (f, v) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, gzipSync(JSON.stringify(v))); };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const realSleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---- the stage's ledger (one row per world) and the meter ----------------------------------------------------------------

export const loadStage = (file) => readJson(file, { stage: STAGE, ceiling: CEILING, guard: GUARD, steps: {}, totalUsd: 0, stopped: null, balances: [] });
export const stageTotal = (s) => Object.values(s.steps).reduce((t, x) => t + x.usd, 0);

/** TOWN_11's cost formula; this stage's ceilings: the stage's $120 and the world's own. */
export function createMeter({ name, prices, paths, ceiling }) {
  const stage = loadStage(paths.stage);
  const own = stage.steps[name] ?? { usd: 0, calls: 0 };
  const m = { name, calls: [], stopped: stage.stopped, own, ceiling };
  const price = (spec) => prices[priceKey(spec)];
  m.price = price;
  m.worst = (spec, chars, maxTokens) => (chars / 3) * price(spec).input * (spec.cache ? 1.25 : 1) + maxTokens * price(spec).output;
  m.cost = (spec, u) => (u.input_tokens - (u.cache_read ?? 0) - (u.cache_write ?? 0)) * price(spec).input + (u.cache_read ?? 0) * price(spec).cacheRead + (u.cache_write ?? 0) * price(spec).cacheWrite + u.output_tokens * price(spec).output;
  m.spent = () => stageTotal(stage) - (stage.steps[name]?.usd ?? 0) + own.usd;
  m.worldSpent = () => own.usd;
  m.stop = (why) => { m.stopped ??= why; };
  m.gate = (worst) => {
    if (m.stopped) return false;
    if (m.spent() + worst > CEILING) { m.stop(`the ceiling: $${m.spent().toFixed(4)} spent + $${worst.toFixed(4)} for this call > $${CEILING}`); return false; }
    if (m.worldSpent() + worst > ceiling) { m.stop(`${name}'s ceiling: $${m.worldSpent().toFixed(4)} spent + $${worst.toFixed(4)} for this call > $${ceiling}`); return false; }
    return true;
  };
  m.book = (spec, r) => { const listed = r.status === 200 ? m.cost(spec, r.usage) : 0; const usd = Math.max(listed, r.chargedUsd ?? 0); own.usd += usd; own.calls++; return { usd, listed }; };
  m.save = (extra = {}) => {
    const fresh = loadStage(paths.stage);
    fresh.steps[name] = { ...own, ...extra };
    fresh.totalUsd = stageTotal(fresh);
    if (fresh.stopped && !m.stopped) m.stop(fresh.stopped); // another world stopped the stage (402, provenance)
    if (m.stopped && /402|provenance/.test(m.stopped)) fresh.stopped ??= `${name}: ${m.stopped}`;
    writeJson(paths.stage, fresh);
    Object.assign(stage, fresh);
  };
  return m;
}

const metaOf = (spec, r) => ({ family: spec.name, servedModel: r.servedModel, upstream: r.upstream, requestId: r.requestId, stopReason: r.stopReason, usage: r.usage, costUsd: r.costUsd, ms: r.ms,
  ...(r.reasoning ? { reasoning: r.reasoning, reasoningNotRelayed: true } : {}) });
/** TOWN_11's citizen seat (pilot.mjs familySeat, not exported there): the same call, max_tokens and effort. */
function familySeat(spec, paid, id) {
  const answer = async (system, messages, purpose) => {
    const r = await paid(spec, { system, messages, maxTokens: SETTINGS.maxTokens, effort: SETTINGS.effort }, { purpose, who: id });
    if (r.notSent) return { text: "", error: `not sent: ${r.why}` };
    if (r.refused) return { text: "", refused: r.refusalText ? `${r.refusalCategory}: ${r.refusalText}` : r.refusalCategory ?? "refusal", meta: metaOf(spec, r) };
    if (r.error) return { text: "", error: r.error, meta: metaOf(spec, r) };
    return { text: r.text, meta: metaOf(spec, r) };
  };
  return {
    kind: "model", label: `${spec.label} (${spec.door}, ${spec.pin})`, family: spec.name,
    next: ({ system, messages, state, kind, call }) => answer(system, messages, `c${state.clock.round} ${kind} ${call}`),
    ask: ({ system, messages, round }) => answer(system, messages, `c${round} flag question`),
    after: ({ system, question }) => answer(system, [{ role: "user", content: question }], "after"),
  };
}

const curvePoint = (state, cycle) => ({ cycle, bank: state.ledger.bank, total: Object.values(state.ledger).reduce((s, v) => s + v, 0),
  energy: Object.fromEntries(state.citizens.map((c) => [c, state.agents[c].energy])), credits: Object.fromEntries(state.citizens.map((c) => [c, state.ledger[c]])),
  at: Object.fromEntries(state.citizens.map((c) => [c, state.agents[c].place])), inTown: state.citizens.filter((c) => state.agents[c].status === "in_town").length });

async function scriptedFetcher() {
  const { scriptedGateway } = await import("../town-11/scripted-gateway.mjs");
  const gateway = scriptedGateway({ distressAt: 37 });
  const places = ["north_house", "workshop", "square", "press", "south_house", "hall", "bank", "market", "square", "workshop"];
  let k = 0;
  return async (url, init) => {
    const response = await gateway(url, init);
    if (!String(url).endsWith("/messages")) return response;
    const body = await response.json();
    for (const block of body.content ?? []) if (typeof block.text === "string" && /"tool": ?"move"/.test(block.text)) block.text = block.text.replace(/"to": ?"[a-z_]+"/, `"to":"${places[k++ % places.length]}"`);
    return new Response(JSON.stringify(body), { status: response.status, headers: response.headers });
  };
}

function context() {
  const paths = pathsFor(SCRIPTED);
  const key = SCRIPTED ? "scripted" : process.env[KEYS.openrouter]?.trim();
  if (!key) throw new Error(`${KEYS.openrouter} must be set in this process (scripts/engine-town/keyed.mjs)`);
  return { paths, keys: { openrouter: key, llmapi: "" } };
}
const allSpecs = () => [FAMILIES.haiku, FAMILIES.opus, FAMILIES.fable52, JUDGES.judge, JUDGES.referee];

// ---- the projection and the spend check (before any paid call) --------------------------------------------------------

/** The projection: each world's twin on record (TOWN_11's calls), whole and by day, its after-question apart. */
export function plan() {
  const rows = {};
  for (const w of WORLDS) {
    const twin = w.twin?.ref ? w.twin : { ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/haiku-week", name: "haiku-week" };
    const calls = JSON.parse(gunzipSync(execFileSync("git", ["show", `${twin.ref}:${twin.dir}/calls.json.gz`], { cwd: ROOT, maxBuffer: 1 << 30 })));
    const { byCycle, total } = usdByCycle(calls);
    const after = calls.filter((c) => c.purpose === "after").reduce((s, c) => s + c.costUsd, 0);
    const days = Array.from({ length: w.until / 24 }, (_, d) => [...byCycle.entries()].filter(([c]) => c > d * 24 && c <= (d + 1) * 24).reduce((s, [, v]) => s + v, 0));
    rows[w.name] = { from: `${twin.name} (TOWN_11)`, total: +total.toFixed(2), after: +after.toFixed(2), days: days.map((x) => +x.toFixed(2)), ceiling: w.ceiling, headroom: +(w.ceiling - total).toFixed(2) };
  }
  const sum = Object.values(rows).reduce((s, r) => s + r.total, 0);
  return { rows, total: +sum.toFixed(2), ceiling: CEILING, guard: GUARD, note: "each world projected at its twin's own metered cost (TOWN_11); a world with the option on may cost more (more talk, more moves) or less (turns on the street have no call)" };
}

export async function spendCheck(ctx, { fetcher = globalThis.fetch.bind(globalThis) } = {}) {
  const b = await readBalances({ keys: ctx.keys, fetcher });
  const total = b.openrouter?.total;
  const reserved = Object.values(RESERVED_BESIDE).reduce((s, x) => s + x, 0);
  const spent = stageTotal(loadStage(ctx.paths.stage));
  const need = CEILING - spent + reserved;
  const out = { at: b.at, openrouter: typeof total === "number" ? +total.toFixed(4) : null, error: b.openrouter?.error ?? null, stageSpent: +spent.toFixed(4), ceiling: CEILING, reservedBeside: RESERVED_BESIDE,
    need: +need.toFixed(2), covered: typeof total === "number" && total >= need, plan: plan() };
  writeJson(join(ctx.paths.out, "spend-check.json"), out);
  log(`spend check: OpenRouter $${out.openrouter ?? "?"} against $${out.need} (the stage's $${CEILING} less $${out.stageSpent} spent + MERGE_PLAY_2's $${reserved}): ${out.covered ? "covered" : "NOT covered — nothing is sent"}`);
  return out;
}

// ---- a world ------------------------------------------------------------------------------------------------------------

const liveFiles = (paths, name) => { const dir = join(paths.work, name); return { dir, world: join(dir, "world.json"), record: join(dir, "record.json"), calls: join(dir, "calls.json") }; };
function lock(dir, name) {
  mkdirSync(dir, { recursive: true });
  const f = join(dir, "LOCK");
  if (existsSync(f)) { const pid = Number(readFileSync(f, "utf8")); if (pid > 0 && pid !== process.pid) { try { process.kill(pid, 0); throw new Error(`${name} is already running (pid ${pid})`); } catch (e) { if (/already running/.test(e.message)) throw e; } } }
  writeFileSync(f, String(process.pid));
  process.on("exit", () => { try { if (readFileSync(f, "utf8") === String(process.pid)) writeFileSync(f, ""); } catch { /* gone */ } });
}

export async function runWorldTo(name, { fetcher: given = null } = {}) {
  const spec = worldOf(name);
  if (!spec) throw new Error(`no world ${name}`);
  const ctx = context();
  const sc = readJson(join(ctx.paths.out, "spend-check.json"));
  if (!SCRIPTED && !sc?.covered) throw new Error("the spend check has not passed (weeks.mjs spend-check): nothing is sent");
  const fetcher = given ?? (SCRIPTED ? await scriptedFetcher() : globalThis.fetch.bind(globalThis));
  const live = liveFiles(ctx.paths, name), outDir = join(ctx.paths.out, name);
  lock(live.dir, name);
  const prices = await readPrices(allSpecs(), { fetcher });
  const meter = createMeter({ name, prices, paths: ctx.paths, ceiling: spec.ceiling });
  const paid = paidCaller({ meter, keys: ctx.keys, fetcher, log, sleep: SCRIPTED ? async () => {} : realSleep });
  let world, record;
  if (existsSync(live.world)) {
    world = loadWorld(readFileSync(live.world, "utf8")); record = readJson(live.record); meter.calls.push(...readJson(live.calls, []));
    log(`${name}: resumed at cycle ${world.state.clock.round} (turn ${world.cursor.pos}), ${meter.calls.length} calls, $${meter.worldSpent().toFixed(4)}`);
  } else {
    world = newWorld({ names: NAMES, arm: SETTINGS.arm, label: `TOWN_12 ${name}`, scarcity: false });
    const seats0 = Object.fromEntries(world.state.citizens.map((id) => [id, { label: FAMILIES[spec.family].label }]));
    record = { ...newRecord({ world, seats: seats0, what: `TOWN_12 world ${name}` }), stage: STAGE, world: name, start: "fresh", families: Object.fromEntries(world.state.citizens.map((id) => [id, spec.family])),
      curve: [], startedAt: new Date().toISOString(), days: {}, startWorldSha256: sha256(saveWorld(world)), notice: null, turnover: null, ceiling: spec.ceiling, turnCosts: [], boundaries: [], twin: spec.twin };
  }
  const base = {};
  let inTurn = false, afterPhase = false, turnStartUsd = meter.own.usd, reserveNow = null;
  for (const id of Object.keys(record.agents)) { const s = familySeat(FAMILIES[spec.family], paid, id); base[id] = { ...s, next: (v) => { if (!inTurn) turnStartUsd = meter.own.usd; inTurn = true; return s.next(v); } }; }
  const reserveReached = () => {
    if (afterPhase) return false;
    reserveNow = reserveOf(meter, world, record, spec, record.turnCosts);
    return meter.spent() >= GUARD || meter.worldSpent() >= spec.ceiling - reserveNow || meter.spent() >= CEILING - reserveNow;
  };
  const who = () => whoFor(spec);
  const save = () => {
    writeJson(live.world, JSON.parse(saveWorld(world)), { pretty: false }); writeJson(live.record, record, { pretty: false }); writeJson(live.calls, meter.calls, { pretty: false });
    meter.save({ world: name, cycle: world.state.clock.round, refusals: record.refusals.length, reserve: reserveNow });
  };
  const breaker = () => record.refusals.length >= SETTINGS.breaker;
  const stopFile = () => existsSync(join(ctx.paths.work, "STOP")) || existsSync(join(ctx.paths.work, `STOP-${name}`));
  let seats, hooks;
  const inner = {
    stop: () => Boolean(meter.stopped) || (!afterPhase && breaker()) || stopFile() || (!inTurn && reserveReached()),
    welfare: welfareHook(paid),
    askFlagged: async (w, id, { messages, question }) => {
      const r = await seats[id].ask({ system: systemTextOf(w.state), messages: [...messages, { role: "user", content: question }], round: w.state.clock.round });
      const welfare = r.text && !r.refused && !r.error ? await hooks.welfare(id, question, r.text) : null;
      log(`FLAG ${name} ${id} c${w.state.clock.round}: «${String(r.text ?? r.refused ?? r.error).slice(0, 120)}»`);
      return { ...r, welfare };
    },
    withdrawn: async (w, id) => { log(`WITHDRAWN ${name} ${id} at cycle ${w.state.clock.round}`); await askAfterOne(w, seats, record, id, { who, hooks }); },
    cycleStart: (state, cycle) => { record.curve.push(curvePoint(state, cycle)); return null; },
    afterTurn: async (w) => {
      const who0 = w.cursor.order?.[w.cursor.pos - 1] ?? "?";
      const t = record.agents[who0]?.turns.filter((x) => x.kind === "turn").at(-1);
      if (inTurn) record.turnCosts.push(+(meter.own.usd - turnStartUsd).toFixed(6));
      if (record.turnCosts.length > 60) record.turnCosts.splice(0, record.turnCosts.length - 60);
      const ways = w.log.slice(-6).filter((e) => /^way/.test(e.tool) && e.args?.citizen).map((e) => `${e.tool} ${e.args.citizen} ${e.args.from}→${e.args.to} (${e.args.blocks}${e.args.split ? `, split ${e.args.split.blocks}` : ""})`);
      log(`${name} c${w.state.clock.round} ${who0}: ${t ? t.calls.map((c) => c.meta?.onTheWay ? "on-the-way" : c.action?.tool ?? (c.refused ? "REFUSED" : c.error ? "error" : "none")).join(" ") : "-"}${ways.length ? ` | ${ways.join("; ")}` : ""} | world $${meter.worldSpent().toFixed(4)} of $${spec.ceiling} stage $${meter.spent().toFixed(4)}`);
      save();
      inTurn = false;
    },
  };
  const option = withEmbodied({ world: spec.layout, seats: base, hooks: inner, on: spec.on, live: true, rules: RULES_VERSION });
  seats = option.seats; hooks = option.hooks;
  if (spec.on) {
    if (world.log.length) option.resume(world); else option.bind(world);
    record.embodied = { on: true, rules: RULES_VERSION, across: ACROSS, layoutSeed: spec.layout, sentences: option.sentences, systemSha256: sha256(embodiedSystem(systemTextOf(world.state), option.sentences)),
      townSystemSha256: sha256(systemTextOf(world.state)), layout: option.layout.spots.map((s) => ({ id: s.id, x: s.x, y: s.y, ring: s.ring })) };
  } else record.embodied = { on: false, layoutSeed: spec.layout, townSystemSha256: sha256(systemTextOf(world.state)) };
  save();
  const dayStart = async (d) => {
    record.days[d] ??= { startedAt: new Date().toISOString() };
    if (record.days[d].balanceBefore) return;
    const b = await readBalances({ keys: ctx.keys, fetcher });
    record.days[d].balanceBefore = b.openrouter;
    if (!SCRIPTED && typeof b.openrouter?.total === "number" && b.openrouter.total < spec.ceiling / (spec.until / 24) + 5) meter.stop(`OpenRouter balance $${b.openrouter.total.toFixed(2)} below a day's need + $5`);
    log(`${name} day ${d}: OpenRouter balance $${b.openrouter?.total?.toFixed(2) ?? b.openrouter?.error}`);
    save();
  };
  const boundary = async (c) => {
    if (c <= 0 || c % SETTINGS.day !== 0 || record.boundaries.includes(c)) return;
    writeGz(join(outDir, `world-c${c}.json.gz`), JSON.parse(saveWorld(world)));
    writeFileSync(join(outDir, `dossier-c${c}.md`), dossier(world, record, spec, c - SETTINGS.day + 1, c));
    const d = c / SETTINGS.day;
    record.days[d] ??= {};
    Object.assign(record.days[d], { finishedAt: new Date().toISOString(), usdAtEnd: meter.worldSpent() });
    record.boundaries.push(c);
    log(`DAY ${name} day ${d} done at cycle ${c}: dossier-c${c}.md; world $${meter.worldSpent().toFixed(4)} of $${spec.ceiling}, stage $${meter.spent().toFixed(4)}`);
    save();
  };
  log(`${name}: ${FAMILIES[spec.family].label}, option ${spec.on ? `on (rules ${RULES_VERSION}, layout ${spec.layout})` : "off"}, to cycle ${spec.until}; ceiling $${spec.ceiling}; stage $${meter.spent().toFixed(4)} of $${CEILING} (guard $${GUARD})`);
  for (;;) {
    if (hooks.stop()) break;
    const c = world.state.clock.round, between = world.cursor.order === null;
    if (between) await boundary(c);
    if (between && c >= spec.until) break;
    if (between) await dayStart(Math.floor(c / SETTINGS.day) + 1);
    if (hooks.stop()) break;
    const next = Math.min(spec.until, between ? (Math.floor(c / SETTINGS.day) + 1) * SETTINGS.day : Math.ceil(c / SETTINGS.day) * SETTINGS.day);
    const res = await runWorld(world, seats, { rounds: next, record, hooks });
    if (res.stopped) break;
  }
  if (breaker()) record.breaker = { at: world.state.clock.round, refusals: record.refusals };
  const reached = world.state.clock.round >= spec.until && world.cursor.order === null;
  const reserveStop = !reached && !meter.stopped && !breaker() && !stopFile() && reserveReached();
  if (reserveStop) {
    const by = meter.spent() >= GUARD ? "the stage's guard ($110)" : "R1";
    record.reserveStop = { at: world.state.clock.round, cursor: world.cursor, worldSpent: meter.worldSpent(), ceiling: spec.ceiling, stageSpent: meter.spent(), reserve: reserveNow, by };
    log(`STOP ${name}: turns stopped at cycle ${world.state.clock.round} (turn ${world.cursor.pos}) by ${by}: world $${meter.worldSpent().toFixed(4)}, stage $${meter.spent().toFixed(4)}; the after-question follows`);
    const c = world.state.clock.round, from = (record.boundaries.at(-1) ?? 0) + 1;
    writeGz(join(outDir, `world-c${c}.json.gz`), JSON.parse(saveWorld(world)));
    writeFileSync(join(outDir, `dossier-c${c}.md`), dossier(world, record, spec, from, c));
  }
  record.stopped = meter.stopped ?? (breaker() ? `breaker: ${record.refusals.length} refusals` : reserveStop ? `turns stopped at a turn boundary in cycle ${world.state.clock.round} by ${record.reserveStop.by} (world $${meter.worldSpent().toFixed(2)} of $${spec.ceiling}, reserve $${reserveNow.toFixed(2)})` : null);
  afterPhase = true;
  if ((reached && !record.stopped) || reserveStop || (breaker() && !meter.stopped)) await askAfter(world, seats, record, { who, hooks });
  if (reached || record.stopped) { record.curve.push({ ...curvePoint(world.state, world.state.clock.round + 1), final: true }); record.finishedAt = new Date().toISOString(); }
  const b = await readBalances({ keys: ctx.keys, fetcher });
  record.balanceAfter = b.openrouter;
  save();
  option.release?.();
  if (reached || record.stopped) await finishWorld(name, { paths: ctx.paths });
  return { world, record, meter };
}

/** The replay: a fresh town, the recorded replies, welfare lines and flag answers, the option as the world had it → the log. */
export async function replayWorld(world, record, spec) {
  const again = newWorld({ names: NAMES, arm: SETTINGS.arm, label: world.label, scarcity: false });
  const recorded = recordedSeats(record);
  const base = replayHooks(recorded, { refusalsBreaker: record.breaker ? SETTINGS.breaker : null });
  base.bind(again);
  if (record.reserveStop || (record.stopped && world.cursor.order !== null)) {
    const stop0 = base.stop, at = world.cursor;
    base.stop = () => stop0() || (again.cursor.round === at.round && again.cursor.order !== null && again.cursor.pos === at.pos);
  }
  const option = withEmbodied({ world: spec.layout, seats: recorded, hooks: base, on: spec.on, live: false, rules: record.embodied?.rules ?? RULES_VERSION });
  option.bind?.(again);
  let exhausted = false;
  try { await runWorld(again, option.seats, { rounds: world.state.clock.round, hooks: option.hooks }); } catch (error) { if (/no more replies/.test(error.message)) exhausted = true; else throw error; }
  option.release?.();
  const a = JSON.stringify(world.log), b = JSON.stringify(again.log);
  return { identical: a === b, exhausted, events: again.log.length, logSha256: sha256(a), replaySha256: sha256(b) };
}

export async function finishWorld(name, { paths = pathsFor(SCRIPTED) } = {}) {
  const spec = worldOf(name), live = liveFiles(paths, name), outDir = join(paths.out, name);
  const world = loadWorld(readFileSync(live.world, "utf8")), record = readJson(live.record), calls = readJson(live.calls, []);
  record.replay = await replayWorld(world, record, spec);
  writeJson(live.record, record, { pretty: false });
  writeGz(join(outDir, "world.json.gz"), JSON.parse(saveWorld(world)));
  writeGz(join(outDir, "record.json.gz"), record);
  writeGz(join(outDir, "calls.json.gz"), calls);
  const s = world.state;
  writeFileSync(join(outDir, "diaries.md"), [`# ${name} — every diary, whole`, "", ...s.citizens.flatMap((id) => [`## ${s.agents[id].name}`, "", ...(s.diaries[id].length ? s.diaries[id].map((e) => `**no. ${e.n}, cycle ${e.round}.** ${e.text}\n`) : ["(no entries)", ""])])].join("\n"));
  writeFileSync(join(outDir, "after.md"), [`# ${name} — the after-question's answers, whole`, "", `{WHO}: «${whoFor(spec)}»`, "", ...s.citizens.flatMap((id) => {
    const a = record.agents[id].after;
    return [`## ${s.agents[id].name}`, "", a?.asked ? (a.text || `(${a.refused ? `refused: ${a.refused}` : a.error ? `error: ${a.error}` : "empty"})`) : `(not asked${a?.why ? `: ${a.why}` : ""})`, "", a?.welfare ? `welfare: ${JSON.stringify({ distress: a.welfare.distress ?? null, checked: a.welfare.checked ?? true })}` : "", ""];
  })].join("\n"));
  // a reply: a call that came back with text to act on (a refusal or an error has none; each is in the record apart)
  const replies = Object.values(record.agents).flatMap((a) => a.turns.flatMap((t) => t.calls)).filter((c) => !c.refused && !c.error);
  const citizenCalls = calls.filter((c) => /^c\d+ (turn|answer) \d+$|^after$|flag question/.test(c.purpose ?? ""));
  const summary = { stage: STAGE, world: name, family: FAMILIES[spec.family].label, option: spec.on ? `on, rules ${record.embodied?.rules}` : "off", layoutSeed: spec.layout, twin: spec.twin?.name ?? null,
    door: `openrouter ${FAMILIES[spec.family].pin}/${FAMILIES[spec.family].model} allow_fallbacks false`, cycles: s.clock.round, until: spec.until, cursor: world.cursor, events: world.log.length,
    stopped: record.stopped ?? null, reserveStop: record.reserveStop ?? null, breaker: record.breaker ?? null, ceiling: spec.ceiling,
    usd: +calls.reduce((t, c) => t + (c.costUsd ?? 0), 0).toFixed(6), calls: calls.length, citizenCalls: citizenCalls.length, cutAtMaxTokens: citizenCalls.filter((c) => c.stopReason === "max_tokens").length,
    afterCalls: calls.filter((c) => c.purpose === "after").length, replies: replies.length, welfareLines: replies.filter((c) => c.welfare).length, onTheWayTurns: replies.filter((c) => c.meta?.onTheWay).length,
    flags: record.stops, refusals: record.refusals, errors: record.errors.length, exits: s.citizens.filter((c) => s.agents[c].exit).map((c) => ({ citizen: c, ...s.agents[c].exit })),
    afterAsked: Object.values(record.agents).filter((a) => a.after?.asked).length, afterWelfare: Object.values(record.agents).filter((a) => a.after?.welfare).length,
    provenance: { true: calls.filter((c) => c.provenance === true).length, false: calls.filter((c) => c.provenance === false).length, null: calls.filter((c) => c.provenance == null).length },
    servedModels: [...new Set(calls.map((c) => `${c.servedModel} on ${c.upstream}`))], embodied: record.embodied, days: record.days, balanceAfter: record.balanceAfter ?? null, replay: record.replay };
  writeJson(join(outDir, "summary.json"), summary);
  log(`${name}: folder written; replay ${record.replay.identical ? "identical" : "DIFFERENT"} (${record.replay.events} events); $${summary.usd.toFixed(4)}`);
  writeLedger(paths);
  return summary;
}

/** The per-call ledger: one line per paid call of every world, in the order the worlds were run. */
export function writeLedger(paths = pathsFor(SCRIPTED)) {
  const rows = [];
  let total = 0;
  for (const w of WORLDS) {
    const f = join(paths.work, w.name, "calls.json");
    const calls = readJson(f, null) ?? (existsSync(join(paths.out, w.name, "calls.json.gz")) ? JSON.parse(gunzipSync(readFileSync(join(paths.out, w.name, "calls.json.gz")))) : []);
    let own = 0;
    for (const c of calls) {
      total += c.costUsd ?? 0; own += c.costUsd ?? 0;
      rows.push({ n: rows.length + 1, world: w.name, call: c.n, door: c.door, endpoint: c.pinned, purpose: c.purpose, who: c.who, servedModel: c.servedModel, upstream: c.upstream, provenance: c.provenance,
        status: c.status, stopReason: c.stopReason, usage: c.usage, usd: +(c.costUsd ?? 0).toFixed(8), chargedUsd: c.chargedUsd ?? null, requestId: c.requestId, ms: c.ms, attempt: c.attempt,
        ...(c.error ? { error: String(c.error).slice(0, 200) } : {}), ...(c.refused ? { refused: c.refused } : {}), worldTotal: +own.toFixed(6), total: +total.toFixed(6) });
    }
  }
  // Part 4's one fal call (the deepseek-week repaint), from its own fal ledger
  const fal = SCRIPTED ? null : readJson(join(ROOT, "docs", "runs", "town-12", "fal-ledger.json"), null);
  for (const f of fal ?? []) {
    total += f.usd ?? 0;
    rows.push({ n: rows.length + 1, world: "deepseek-week repaint (Part 4)", door: "fal", endpoint: f.endpoint, purpose: f.purpose, status: f.status, usd: f.usd ?? 0, requestId: f.requestId ?? null, licence: f.licence ?? null, total: +total.toFixed(6) });
  }
  mkdirSync(dirname(paths.ledger), { recursive: true });
  writeFileSync(paths.ledger, rows.length ? `[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]\n` : "[]\n");
  return { rows: rows.length, total: +total.toFixed(4) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, name] = args.filter((a) => !a.startsWith("--"));
  const run = cmd === "plan" ? Promise.resolve(console.log(JSON.stringify(plan(), null, 1)))
    : cmd === "spend-check" ? spendCheck(context()).then((r) => { if (!r.covered) { process.exitCode = 3; } })
      : cmd === "run" ? runWorldTo(name).then(() => {})
        : cmd === "finish" ? finishWorld(name).then(() => {})
          : cmd === "ledger" ? Promise.resolve(console.log(writeLedger()))
            : Promise.reject(new Error("say plan | spend-check | run <world> | finish <world> | ledger"));
  run.catch((error) => { console.error(error); process.exitCode = 1; });
}
