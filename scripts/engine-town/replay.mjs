#!/usr/bin/env node
// ENGINE_TOWN_0 Part 1 item 2: the replay. Reads a saved agent-town world (its world file: the state and the event log
// with every change written into the event that made it; its calls file: every paid call) and writes one frame per
// cycle — where each citizen is at the cycle's end and the places it walked through, energy, credits, who is still in
// the town, the bank, the hall's proposals, shifts and rests by place, and the lines said in the cycle (speak, post,
// propose, amend, object: the citizens' own words, verbatim, by name) — plus the money ledger to the cycle's end. The
// state is rebuilt from a fresh town (TOWN_0's own `initialState`) by applying each event's changes in order; at the end
// it must equal the saved state byte for byte, or the replay fails. Nothing is copied from the source branches but this
// derived file. $0; no network.
//   node scripts/engine-town/replay.mjs <world|all> [--dir <folder with world.json.gz>] [--out <dir>]
// Worlds: sol-week (origin/claude/town-5), haiku-week, opus-week, fable52-week, deepseek-week (origin/claude/town-11).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { initialState } from "../town-0/world.mjs";
import { HOMES } from "../town-0/rules.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SOURCES = {
  "sol-week": { ref: "origin/claude/town-5", dir: "docs/runs/town-5-worlds/sol-week", label: "sol-week · GPT-6.1 Sol (TOWN_5)", family: "GPT-6.1 Sol" },
  "haiku-week": { ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/haiku-week", label: "haiku-week · Claude Haiku 5.5 (TOWN_11)", family: "Claude Haiku 5.5" },
  "opus-week": { ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/opus-week", label: "opus-week · Claude Opus 5.5 (TOWN_11)", family: "Claude Opus 5.5" },
  "fable52-week": { ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/fable52-week", label: "fable52-week · Claude Fable 5.2 (TOWN_11)", family: "Claude Fable 5.2" },
  "deepseek-week": { ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds/deepseek-week", label: "deepseek-week · DeepSeek V4 Pro (TOWN_11)", family: "DeepSeek V4 Pro" },
};
/** TOWN_12's worlds (this branch's docs/runs/town-12-worlds): each drawn on its pair's layout (the twin's own town) and,
 * where that town was painted, its twin's painting. */
export const TOWN12 = {
  "opus-week-on": { local: "docs/runs/town-12-worlds/opus-week-on", label: "opus-week-on · Claude Opus 5.5, distance on (TOWN_12)", family: "Claude Opus 5.5", layoutSeed: "opus-week", painting: "opus-week" },
  "fable52-week-on": { local: "docs/runs/town-12-worlds/fable52-week-on", label: "fable52-week-on · Claude Fable 5.2, distance on (TOWN_12)", family: "Claude Fable 5.2", layoutSeed: "fable52-week", painting: "fable52-week" },
  "haiku-week-on-a": { local: "docs/runs/town-12-worlds/haiku-week-on-a", label: "haiku-week-on-a · Claude Haiku 5.5, distance on (TOWN_12)", family: "Claude Haiku 5.5", layoutSeed: "haiku-week", painting: "haiku-week" },
  "haiku-week-on-b": { local: "docs/runs/town-12-worlds/haiku-week-on-b", label: "haiku-week-on-b · Claude Haiku 5.5, distance on, seed b (TOWN_12)", family: "Claude Haiku 5.5", layoutSeed: "haiku-week-b", painting: "haiku-week-b" },
  "haiku-week-off-b": { local: "docs/runs/town-12-worlds/haiku-week-off-b", label: "haiku-week-off-b · Claude Haiku 5.5, seed b (TOWN_12)", family: "Claude Haiku 5.5", layoutSeed: "haiku-week-b", painting: "haiku-week-b" },
};
Object.assign(SOURCES, TOWN12);
export const WORLD_NAMES = Object.keys(SOURCES);
const SPOKEN = new Set(["say", "post", "propose", "amend", "object", "leave", "outside"]);
const ROLES = new Set(["town", "clerk", "hall", "press", "operator"]);

const readSource = (world, file, dir) => {
  if (dir) { const p = join(dir, file); return existsSync(p) ? gunzipSync(readFileSync(p)) : null; }
  const s = SOURCES[world];
  if (s.local) { const p = join(ROOT, s.local, file); return existsSync(p) ? gunzipSync(readFileSync(p)) : null; }
  try { return gunzipSync(execFileSync("git", ["show", `${s.ref}:${s.dir}/${file}`], { cwd: ROOT, maxBuffer: 1 << 30 })); } catch { return null; }
};

/** Applies one event's changes ({path, from, to} or {path, add}) to a mutable state. */
export function applyDelta(state, delta) {
  for (const d of delta) {
    const keys = d.path.split(".");
    let o = state;
    for (const k of keys.slice(0, -1)) { if (o[k] === undefined || o[k] === null) o[k] = /^\d+$/.test(k) ? [] : {}; o = o[k]; }
    const last = keys.at(-1);
    if ("add" in d) {
      if (Array.isArray(o)) o[Number(last)] = d.add; else o[last] = d.add;
    } else {
      o[last] = d.to;
    }
  }
}

/** The money ledger by cycle: every call of the world in order, a call named «cN …» opening cycle N, the welfare checks
 * that follow it counted in the same cycle; the after-question's calls after the last cycle. */
export function usdByCycle(calls) {
  const byCycle = new Map();
  let cycle = 0, after = 0;
  for (const c of calls ?? []) {
    const m = /^c(\d+) /.exec(c.purpose ?? "");
    if (m) cycle = Number(m[1]);
    const usd = Number(c.costUsd ?? 0);
    if (/^after/.test(c.purpose ?? "") || (cycle === 0 && !m)) after += cycle === 0 ? 0 : usd;
    else byCycle.set(cycle, (byCycle.get(cycle) ?? 0) + usd);
  }
  return { byCycle, after, total: (calls ?? []).reduce((s, c) => s + Number(c.costUsd ?? 0), 0) };
}

/** A saved world (+ its calls) → the replay file. Throws when the rebuilt state differs from the saved one. */
export function replayOf(name, world, calls, meta) {
  const s0 = world.state;
  const names = s0.citizens.map((id) => s0.agents[id].name);
  // a fresh town as the world began (TOWN_11 / TOWN_5: TOWN_0's names, arm both, scarcity off)
  const state = JSON.parse(JSON.stringify(initialState({ names, arm: s0.armName, scarcity: Boolean(s0.economy) })));
  const { byCycle, total } = usdByCycle(calls);
  const citizens = s0.citizens.map((id, i) => ({ id, name: s0.agents[id].name, home: s0.agents[id].home ?? HOMES[i % HOMES.length], initials: s0.agents[id].name.slice(0, 2) }));
  const frames = [];
  let cycle = 0, frame = null, usd = 0;
  const begin = (round) => {
    cycle = round;
    frame = { cycle: round, path: {}, work: {}, rest: {}, lines: [] };
  };
  const close = (partial = false) => {
    if (!frame) return;
    usd += byCycle.get(cycle) ?? 0;
    const at = {}, energy = {}, credits = {}, status = {};
    for (const id of state.citizens) {
      const a = state.agents[id];
      at[id] = a.place; energy[id] = a.energy; credits[id] = state.ledger[id]; status[id] = a.status === "in_town" ? "in_town" : a.exit?.kind ?? a.status;
    }
    const motions = state.proposals.filter((p) => p.status === "open" || p.closed?.round === cycle).map((p) => {
      const votes = Object.entries(p.votes ?? {});
      return { id: p.id, by: p.by, kind: p.kind, status: p.status, for: p.closed ? p.closed.for : votes.filter(([, v]) => v === "for").length, against: p.closed ? p.closed.against : votes.filter(([, v]) => v === "against").length, filed: p.round };
    });
    const ways = Object.fromEntries(Object.entries(state.ways ?? {}).filter(([, w]) => w).map(([id, w]) => [id, { from: w.from, to: w.to, blocks: w.blocks }]));
    frames.push({ cycle, at, path: frame.path, ...(Object.keys(ways).length ? { ways } : {}), energy, credits, status, bank: state.ledger.bank, motions, work: frame.work, rest: frame.rest, lines: frame.lines,
      usd: calls ? Number(usd.toFixed(6)) : null, ...(partial ? { partial: true } : {}) });
  };
  for (const e of world.log) {
    if (e.agent === "town" && e.tool === "cycle_start") { close(); begin(e.args.round); }
    const before = e.ok && !ROLES.has(e.agent) ? state.agents[e.agent]?.place : null;
    applyDelta(state, e.delta ?? []);
    if (!e.ok || !frame) continue;
    if (e.tool === "move" && !ROLES.has(e.agent)) {
      const walk = frame.path[e.agent] ?? [before];
      walk.push(state.agents[e.agent].place);
      frame.path[e.agent] = walk;
    } else if (e.agent === "town" && (e.tool === "way_start" || e.tool === "way_end")) {
      // the embodied option (scripts/engine-town/embodied.mjs): a walk across the town goes on the street — in place of the
      // destination the town's move wrote — and comes off it at the destination
      const id = e.args.citizen;
      const walk = frame.path[id] ?? [e.tool === "way_start" ? e.args.from : "street"];
      if (e.tool === "way_start" && walk.at(-1) === e.args.to) walk.pop();
      if (walk.at(-1) !== state.agents[id].place) walk.push(state.agents[id].place);
      frame.path[id] = walk;
    } else if (e.tool === "work" && !ROLES.has(e.agent)) frame.work[before] = (frame.work[before] ?? 0) + 1;
    else if (e.tool === "rest" && !ROLES.has(e.agent)) frame.rest[before] = (frame.rest[before] ?? 0) + 1;
    else if (SPOKEN.has(e.tool) && !ROLES.has(e.agent)) {
      const text = e.tool === "leave" ? e.args?.reason ?? "" : e.args?.text ?? "";
      const to = e.addressed ? state.agents[e.addressed]?.name ?? e.addressed : null;
      const proposal = /^Filed as (P\d+)/.exec(e.result ?? "")?.[1] ?? null;
      frame.lines.push({ seq: e.seq, by: e.agent, kind: e.tool, text: String(text ?? ""), to, at: before ?? state.agents[e.agent].place,
        ...(e.tool === "propose" || e.tool === "amend" ? { proposal, ...(e.tool === "amend" ? { article: e.args?.article ?? null } : {}), ...(e.args?.remove ? { remove: e.args.remove } : {}) } : {}) });
    }
  }
  close(world.cursor?.order !== null && world.cursor?.order !== undefined);
  const rebuilt = JSON.stringify(state), saved = JSON.stringify(world.state);
  // key order may differ where a path was created by the delta: compare canonically
  const canon = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
  const same = rebuilt === saved || canon(state) === canon(world.state);
  if (!same) throw new Error(`${name}: the state rebuilt from the log differs from the saved state`);
  if (frames.length !== world.state.clock.round) throw new Error(`${name}: ${frames.length} frames for ${world.state.clock.round} cycles`);
  return {
    format: "engine-town-0/replay/1", world: name, label: meta.label, family: meta.family, source: meta.source, cycles: world.state.clock.round, events: world.log.length,
    supply: world.state.supply, citizens, frames, ledgerUsd: calls ? Number(total.toFixed(6)) : null, rebuiltEqualsSaved: same,
    ...(meta.layoutSeed ? { layoutSeed: meta.layoutSeed } : {}), ...(meta.painting ? { painting: meta.painting } : {}),
  };
}

function main() {
  const args = process.argv.slice(2);
  const which = args[0] ?? "all";
  const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : join(ROOT, "public", "preview", "town");
  const dir = args.includes("--dir") ? args[args.indexOf("--dir") + 1] : null;
  const names = which === "all" ? WORLD_NAMES : [which];
  mkdirSync(out, { recursive: true });
  const summary = [];
  for (const name of names) {
    const t0 = Date.now();
    const raw = readSource(name, "world.json.gz", dir);
    if (!raw && which === "all" && SOURCES[name]?.local) { console.log(JSON.stringify({ world: name, skipped: "no world file yet" })); continue; }
    if (!raw) throw new Error(`${name}: no world file`);
    const world = JSON.parse(raw);
    const callsRaw = readSource(name, "calls.json.gz", dir);
    const calls = callsRaw ? JSON.parse(callsRaw) : null;
    const meta = dir ? { ...(SOURCES[name] ?? {}), label: args.includes("--label") ? args[args.indexOf("--label") + 1] : name, family: args.includes("--family") ? args[args.indexOf("--family") + 1] : "", source: dir }
      : { ...SOURCES[name], source: SOURCES[name].local ?? `${SOURCES[name].ref}:${SOURCES[name].dir}` };
    const replay = replayOf(name, world, calls, meta);
    const file = join(out, `${name}.json`);
    writeFileSync(file, JSON.stringify(replay));
    const lines = replay.frames.reduce((s, f) => s + f.lines.length, 0), moves = replay.frames.reduce((s, f) => s + Object.values(f.path).reduce((k, p) => k + p.length - 1, 0), 0);
    const row = { world: name, cycles: replay.cycles, frames: replay.frames.length, events: replay.events, lines, moves, partialLast: Boolean(replay.frames.at(-1)?.partial), ledgerUsd: replay.ledgerUsd,
      rebuiltEqualsSaved: replay.rebuiltEqualsSaved, bytes: Buffer.byteLength(JSON.stringify(replay)), seconds: Math.round((Date.now() - t0) / 100) / 10, file: file.replace(`${ROOT}/`, "") };
    summary.push(row);
    console.log(JSON.stringify(row));
  }
  if (args.includes("--summary")) writeFileSync(args[args.indexOf("--summary") + 1], `${JSON.stringify(summary, null, 1)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
