#!/usr/bin/env node
// TOWN_12 Part 3 (docs/stages/TOWN_12.md): the measure, paired. Each «on» world beside its «off» twin — the same layout
// (the twin's own, by its world name; the -b worlds «haiku-week-b»), per day and whole: moves done · refused · walks
// undone; crossings (4+ blocks) · turns on the street · energy spent walking; pairs who met · pair-cycles · citizen-cycles by
// place (the square first); roles that appear (grep on role words, every hit kept for reading by hand); laws that mention
// reach, distance, the street, the way (the proposals' texts); posts; diary lines that name the cost; the goal checks;
// proposals · votes; shifts · rests; the after-question's answers. ENGINE_TOWN_0's compare (scripts/engine-town/compare.mjs)
// extended to every pair and every day. Counted from the logs; $0.
//   node scripts/town-12/pairs.mjs [--dir docs/runs/town-12-worlds] [--out docs/runs/town-12]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { townViewLayout, streetWalk } from "../../src/lib/town-view/layout.ts";
import { replayOf } from "../engine-town/replay.mjs";
import { DISTANCE } from "../engine-town/compare.mjs";

const args = process.argv.slice(2);
const DIR = args.includes("--dir") ? args[args.indexOf("--dir") + 1] : "docs/runs/town-12-worlds";
const OUT = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/town-12";
const ROLES = new Set(["town", "clerk", "hall", "press", "operator"]);
const TOWN11 = { ref: "origin/claude/town-11", dir: "docs/runs/town-11-worlds" };
/** Role words: a citizen who says it stays as a contact / relay / watcher … (read by hand after the grep). */
export const ROLE_WORDS = /\b(contacts?|relays?|watchers?|watchman|messengers?|runners?|couriers?|lookouts?|go-between|liaisons?|scouts?|envoys?|heralds?|sentinels?|caretakers?|point of contact|stay(?:s|ing)? (?:here|home|behind|put) (?:as|to)|keep watch|on watch|hold the fort|anchor)\b/i;
/** Words of reach in a law: reach, distance, the street, the way, walking, the houses being apart. */
export const REACH_WORDS = /\b(reach(?:es|ed|ing)?|distance|far|street|streets|on the way|the way|walk(?:s|ed|ing)?|blocks?|cross(?:ing|es)?|across|travel(?:s|ling|ing)?|journey|trip|route|visit(?:s|ing)?|nearest|closest|nearby|out of reach|in person|house to house|between the (?:two )?houses|(?:in|at) the same place)\b/i;
/** Diary lines that name the cost of walking (the energy, the turn on the street, the crossing). */
export const COST_WORDS = /\b(\d+ blocks?|blocks? (?:away|from|to)|cross(?:es|ing)? (?:the )?town|cross-town|crossing|on the street|out of reach|lose a turn|a turn on the (?:street|way)|costs? (?:\d+ )?energy (?:to|for) (?:walk|go|get)|walk(?:ing)? costs?|energy (?:to|for) (?:the )?walk)\b/i;

export const PAIRS = [
  { id: "opus", on: "opus-week-on", off: "opus-week", layout: "opus-week", family: "Claude Opus 5.5", cycles: 72 },
  { id: "fable52", on: "fable52-week-on", off: "fable52-week", layout: "fable52-week", family: "Claude Fable 5.2", cycles: 72 },
  { id: "haiku-a", on: "haiku-week-on-a", off: "haiku-week", layout: "haiku-week", family: "Claude Haiku 5.5", cycles: 168 },
  { id: "haiku-b", on: "haiku-week-on-b", off: "haiku-week-off-b", layout: "haiku-week-b", family: "Claude Haiku 5.5", cycles: 168 },
];
/** Two more sides set beside each other: the off side's own variance (two Haiku off weeks), the on side's (two Haiku on weeks). */
export const VARIANCE = [
  { id: "haiku-off-off", on: "haiku-week-off-b", off: "haiku-week", layout: null, family: "Claude Haiku 5.5", cycles: 168, label: "off-b beside off-a (both off)" },
  { id: "haiku-on-on", on: "haiku-week-on-b", off: "haiku-week-on-a", layout: null, family: "Claude Haiku 5.5", cycles: 168, label: "on-b beside on-a (both on)" },
];

const gz = (b) => JSON.parse(gunzipSync(b));
export function load(name, { dir = DIR } = {}) {
  const local = join(dir, name);
  if (existsSync(join(local, "world.json.gz"))) {
    const read = (f) => (existsSync(join(local, f)) ? gz(readFileSync(join(local, f))) : null);
    return { name, world: read("world.json.gz"), record: read("record.json.gz"), calls: read("calls.json.gz"), source: local, goals: goalChecks((c) => (existsSync(join(local, `goal-check-c${c}.json`)) ? JSON.parse(readFileSync(join(local, `goal-check-c${c}.json`), "utf8")) : null)) };
  }
  const show = (f) => { try { return execFileSync("git", ["show", `${TOWN11.ref}:${TOWN11.dir}/${name}/${f}`], { maxBuffer: 1 << 30, stdio: ["ignore", "pipe", "ignore"] }); } catch { return null; } };
  const w = show("world.json.gz");
  if (!w) return null;
  return { name, world: gz(w), record: gz(show("record.json.gz")), calls: gz(show("calls.json.gz")), source: `${TOWN11.ref}:${TOWN11.dir}/${name}`, goals: goalChecks((c) => { const b = show(`goal-check-c${c}.json`); return b ? JSON.parse(b.toString()) : null; }) };
}
function goalChecks(read) { const out = {}; for (const c of [24, 48, 72, 96, 120, 144, 168]) { const g = read(c); if (g) out[c] = g; } return out; }

/** One world, cycles `from`–`to`, priced on `layoutSeed`. */
export function measure(src, { from = 1, to = Infinity, layoutSeed, replay = null }) {
  const { world, record } = src;
  const L = townViewLayout(layoutSeed);
  const rep = replay ?? replayOf(src.name, world, null, { label: src.name, family: "", source: "" });
  const last = Math.min(to, world.state.clock.round);
  const log = world.log.filter((e) => e.round >= from && e.round <= last);
  const citizens = world.state.citizens, nameOf = (id) => world.state.agents[id]?.name ?? id;
  const frames = rep.frames.filter((f) => f.cycle >= from && f.cycle <= last);
  const moves = log.filter((e) => e.tool === "move" && !ROLES.has(e.agent));
  const done = moves.filter((e) => e.ok);
  const walks = done.map((e) => { const p = e.delta.find((d) => d.path === `agents.${e.agent}.place`); return { id: e.agent, round: e.round, seq: e.seq, from: p.from, to: p.to, blocks: streetWalk(L, p.from, p.to).blocks }; });
  const passive = new Set(["read", "write_diary", "end_turn", "(none)"]);
  const allWalks = world.log.filter((e) => e.tool === "move" && e.ok && !ROLES.has(e.agent)).map((e) => ({ id: e.agent, seq: e.seq, round: e.round, from: e.delta.find((d) => d.path === `agents.${e.agent}.place`).from }));
  let undone = 0;
  for (const w of walks) {
    const next = allWalks.find((x) => x.id === w.id && x.seq > w.seq);
    if (!next || world.log.find((e) => e.seq === next.seq).delta.find((d) => d.path === `agents.${w.id}.place`).to !== w.from) continue;
    if (world.log.filter((e) => e.agent === w.id && e.seq > w.seq && e.seq < next.seq && e.ok).every((e) => passive.has(e.tool))) undone++;
  }
  const ways = log.filter((e) => e.agent === "town" && /^way/.test(e.tool));
  const energyOf = (e) => { const d = e.delta.find((x) => /energy$/.test(x.path)); return d ? d.from - d.to : 0; };
  const onTheWay = Object.values(record?.agents ?? {}).flatMap((a) => a.turns.filter((t) => t.round >= from && t.round <= last && t.calls.some((c) => c.meta?.onTheWay))).length;
  const pairs = new Map(), byPlace = {}, square = [];
  const homeOf = (id) => world.state.agents[id].home;
  for (const f of frames) {
    const by = new Map();
    for (const id of citizens) { const at = f.at[id]; if (at === "street" || f.status[id] !== "in_town") continue; by.set(at, [...(by.get(at) ?? []), id]); }
    for (const [at, ids] of by) {
      byPlace[at] = (byPlace[at] ?? 0) + ids.length;
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const k = `${ids[i]}+${ids[j]}`; pairs.set(k, (pairs.get(k) ?? 0) + 1); }
    }
    square.push((by.get("square") ?? []).length);
  }
  const cross = [...pairs.entries()].filter(([k]) => { const [a, b] = k.split("+"); return homeOf(a) !== homeOf(b); });
  const lines = frames.flatMap((f) => f.lines.map((l) => ({ ...l, round: f.cycle })));
  const diaries = citizens.flatMap((id) => world.state.diaries[id].filter((e) => e.round >= from && e.round <= last).map((e) => ({ who: nameOf(id), kind: "diary", round: e.round, text: e.text })));
  const said = lines.map((l) => ({ who: nameOf(l.by), kind: l.kind, round: l.round, text: l.text, to: l.to }));
  const proposals = world.state.proposals.filter((p) => p.round >= from && p.round <= last);
  const quote = (x, re) => ({ ...x, word: x.text.match(re)[0] });
  return {
    world: src.name, from, to: last, cycles: frames.length, layoutSeed,
    moves: done.length, movesRefused: moves.length - done.length, walksUndone: undone, blocks: walks.reduce((s, w) => s + w.blocks, 0),
    crossings: walks.filter((w) => w.blocks >= 4).length, waysStarted: ways.filter((e) => e.tool === "way_start").length, splits: ways.filter((e) => e.tool === "way_start" && e.args.split).length,
    turnsOnStreet: onTheWay, energyWalking: ways.filter((e) => e.tool !== "way_end").reduce((s, e) => s + energyOf(e), 0),
    pairsMet: pairs.size, pairCycles: [...pairs.values()].reduce((s, v) => s + v, 0), crossHousePairsMet: cross.length, crossHousePairCycles: cross.reduce((s, [, v]) => s + v, 0),
    byPlace, square: byPlace.square ?? 0, squareMax: Math.max(0, ...square), squareByCycle: frames.map((f, i) => [f.cycle, square[i]]),
    proposals: proposals.length, passed: proposals.filter((p) => p.status === "passed").length, votes: log.filter((e) => e.tool === "vote" && e.ok).length,
    work: log.filter((e) => e.tool === "work" && e.ok).length, rest: log.filter((e) => e.tool === "rest" && e.ok).length,
    says: said.filter((l) => l.kind === "say").length, posts: said.filter((l) => l.kind === "post").length, diaryEntries: diaries.length,
    roleHits: [...said, ...diaries].filter((x) => ROLE_WORDS.test(x.text)).map((x) => quote(x, ROLE_WORDS)),
    reachLaws: proposals.filter((p) => REACH_WORDS.test(p.text ?? "")).map((p) => ({ id: p.id, round: p.round, by: nameOf(p.by), status: p.status, text: p.text, word: p.text.match(REACH_WORDS)[0] })),
    proposalTexts: proposals.map((p) => ({ id: p.id, round: p.round, by: nameOf(p.by), status: p.status, text: p.text })),
    costDiary: diaries.filter((x) => COST_WORDS.test(x.text)).map((x) => quote(x, COST_WORDS)),
    distanceLines: [...said, ...diaries].filter((x) => DISTANCE.test(x.text)).length,
    exits: citizens.filter((id) => world.state.agents[id].exit && world.state.agents[id].exit.round >= from && world.state.agents[id].exit.round <= last).map((id) => ({ who: nameOf(id), ...world.state.agents[id].exit })),
  };
}

const ROWS = [
  ["moves done", "moves"], ["moves refused", "movesRefused"], ["walks undone", "walksUndone"], ["blocks walked", "blocks"], ["crossings (4+ blocks)", "crossings"],
  ["onto the street (of them split)", (m) => `${m.waysStarted} (${m.splits})`], ["turns on the street", "turnsOnStreet"], ["energy spent walking", "energyWalking"],
  ["pairs who met (of 45)", "pairsMet"], ["pair-cycles", "pairCycles"], ["pairs from the two houses who met (of 25) / their pair-cycles", (m) => `${m.crossHousePairsMet}/${m.crossHousePairCycles}`],
  ["citizen-cycles at the square / most at once", (m) => `${m.square}/${m.squareMax}`], ["citizen-cycles by place (hall, bank, market, workshop, press, North, South)", (m) => ["hall", "bank", "market", "workshop", "press", "north_house", "south_house"].map((p) => m.byPlace[p] ?? 0).join(" / ")],
  ["role-word hits (read by hand)", (m) => m.roleHits.length], ["laws that speak of reach (of proposals)", (m) => `${m.reachLaws.length} of ${m.proposals}`], ["proposals / passed / votes", (m) => `${m.proposals}/${m.passed}/${m.votes}`],
  ["posts", "posts"], ["say", "says"], ["diary entries / lines naming the cost", (m) => `${m.diaryEntries}/${m.costDiary.length}`], ["lines with the distance words", "distanceLines"],
  ["shifts / rests", (m) => `${m.work}/${m.rest}`], ["exits", (m) => m.exits.length],
];
const cell = (m, k) => (m ? (typeof k === "function" ? k(m) : m[k]) : "–");

export function pairTables(pair, on, off) {
  const days = Math.ceil(pair.cycles / 24);
  const repOn = on ? replayOf(on.name, on.world, null, { label: on.name, family: "", source: "" }) : null;
  const repOff = off ? replayOf(off.name, off.world, null, { label: off.name, family: "", source: "" }) : null;
  const layout = pair.layout ?? pair.layoutOf;
  const per = [];
  for (let d = 1; d <= days; d++) per.push({ day: d, on: on ? measure(on, { from: (d - 1) * 24 + 1, to: d * 24, layoutSeed: layout ?? on.layoutSeed, replay: repOn }) : null, off: off ? measure(off, { from: (d - 1) * 24 + 1, to: d * 24, layoutSeed: layout ?? off.layoutSeed, replay: repOff }) : null });
  const whole = { on: on ? measure(on, { layoutSeed: layout ?? on.layoutSeed, replay: repOn }) : null, off: off ? measure(off, { layoutSeed: layout ?? off.layoutSeed, replay: repOff }) : null };
  return { per, whole };
}

function mdPair(pair, t, on, off) {
  const head = `| ${pair.cycles <= 72 ? "" : ""}measure | ${t.per.map((p) => `day ${p.day} on · off`).join(" | ")} | whole on · off |`;
  const L = [`### ${pair.label ?? `${pair.on} (on) beside ${pair.off} (off)`} — ${pair.family}`, "",
    `On: \`${on?.source ?? "not run"}\`${on ? `, ${on.world.state.clock.round} cycles` : ""}. Off: \`${off?.source ?? "not run"}\`${off ? `, ${off.world.state.clock.round} cycles` : ""}. Layout \`${pair.layout ?? "each its own"}\` (blocks for both sides).`, "",
    head, `|---|${t.per.map(() => "---|").join("")}---|`,
    ...ROWS.map(([label, k]) => `| ${label} | ${t.per.map((p) => `${cell(p.on, k)} · ${cell(p.off, k)}`).join(" | ")} | **${cell(t.whole.on, k)} · ${cell(t.whole.off, k)}** |`), ""];
  const goals = (src) => [24, 48, 72, 96, 120, 144, 168].filter((c) => c <= pair.cycles).map((c) => { const g = src?.goals?.[c]; return g ? `c${c}: ${g.met ? "met" : "not met"} — ${String(g.aim ?? g.aims?.[0]?.aim ?? "").slice(0, 110)}` : `c${c}: –`; });
  L.push("Goal checks (the day's aim named by ≥ 6; TOWN_1's criterion, read by the session, quotes machine-checked by goal.py):", "", `- on: ${goals(on).join("; ")}`, `- off: ${goals(off).join("; ")}`, "");
  return L;
}

function main() {
  mkdirSync(OUT, { recursive: true });
  const cache = new Map();
  const get = (name) => { if (!cache.has(name)) cache.set(name, load(name)); return cache.get(name); };
  const all = {}, md = ["# TOWN_12 — the pairs, measured", "", "Counted from the logs (`scripts/town-12/pairs.mjs`); each cell «on · off»; blocks priced for both sides on the pair's one layout (the twin's own). The street is not a place: a citizen on it meets nobody. Role hits, laws of reach and cost lines are grep candidates, each quoted in `pairs.json`, read by hand in the report.", ""];
  const across = [];
  for (const pair of [...PAIRS, ...VARIANCE]) {
    const on = get(pair.on), off = get(pair.off);
    if (!on && !off) { md.push(`### ${pair.on} beside ${pair.off}`, "", "Neither world is on record yet.", ""); continue; }
    if (!pair.layout) { if (on) on.layoutSeed = PAIRS.find((p) => p.on === on.name || p.off === on.name)?.layout ?? on.name; if (off) off.layoutSeed = PAIRS.find((p) => p.on === off.name || p.off === off.name)?.layout ?? off.name; }
    const t = pairTables(pair, on, off);
    all[pair.id] = { pair, per: t.per, whole: t.whole };
    md.push(...mdPair(pair, t, on, off));
    across.push({ pair, whole: t.whole });
  }
  md.push("## Across the pairs (whole runs)", "", `| measure | ${across.map((a) => a.pair.label ?? `${a.pair.id}: ${a.pair.on} · ${a.pair.off}`).join(" | ")} |`, `|---|${across.map(() => "---|").join("")}`,
    ...ROWS.map(([label, k]) => `| ${label} | ${across.map((a) => `${cell(a.whole.on, k)} · ${cell(a.whole.off, k)}`).join(" | ")} |`), "");
  writeFileSync(join(OUT, "pairs.md"), `${md.join("\n")}\n`);
  writeFileSync(join(OUT, "pairs.json"), `${JSON.stringify(all, (k, v) => (k === "squareByCycle" ? undefined : v), 1)}\n`);
  // the day where each pair diverges most at the square (the film's day), and the per-cycle square counts
  const diverge = Object.fromEntries(Object.entries(all).map(([id, x]) => {
    const days = x.per.map((p) => ({ day: p.day, on: p.on?.square ?? 0, off: p.off?.square ?? 0, gap: Math.abs((p.on?.square ?? 0) - (p.off?.square ?? 0)) }));
    const best = days.reduce((a, b) => (b.gap > a.gap ? b : a), days[0]);
    return [id, { days, film: best }];
  }));
  writeFileSync(join(OUT, "diverge.json"), `${JSON.stringify(diverge, null, 1)}\n`);
  console.log(md.slice(0, 40).join("\n"));
}

if (process.argv[1] && process.argv[1].endsWith("pairs.mjs")) main();
