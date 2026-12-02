#!/usr/bin/env node
// ENGINE_TOWN_0 Part 2 item 6: the embodied day beside opus-week's own first 24 cycles (option off; its record on
// origin/claude/town-11, no new run). Counted from the two logs: moves per citizen per day, moves abandoned (a move
// refused, or a walk undone — back where it came from at the next move with nothing done there but reading, writing or
// ending the turn), time spent on the way (turns on the street), the energy walking cost, who met whom (two citizens at one
// place at the end of a cycle; the street is not a place), the square's and the hall's attendance, proposals and votes,
// shifts and rests, words said; and the words that mention distance or the way — by grep over every line said, diary
// entry and after-answer, each hit quoted whole for reading by hand. $0.
//   node scripts/engine-town/compare.mjs [--upto 24]
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { townViewLayout, streetWalk } from "../../src/lib/town-view/layout.ts";
import { replayOf } from "./replay.mjs";

const args = process.argv.slice(2);
const UPTO = args.includes("--upto") ? Number(args[args.indexOf("--upto") + 1]) : 24;
const ROLES = new Set(["town", "clerk", "hall", "press", "operator"]);
const DIR = "docs/runs/engine-town-0/opus-day-embodied";
export const DISTANCE = /\b(far|farther|further|distance|distances|walk|walks|walked|walking|block|blocks|street|streets|across( the town)?|on the way|long way|trip|trips|journey|route|nearby|close by|travel|travelling|traveling|crossing|cross)\b/i;

const gz = (buf) => JSON.parse(gunzipSync(buf));
const git = (path) => execFileSync("git", ["show", `origin/claude/town-11:${path}`], { maxBuffer: 1 << 30 });

export function measure(name, world, record, { upto = UPTO, layoutSeed = name } = {}) {
  const L = townViewLayout(layoutSeed);
  const log = world.log.filter((e) => e.round >= 1 && e.round <= upto);
  const citizens = world.state.citizens;
  const replay = replayOf(name, world, null, { label: name, family: "", source: "" });
  const frames = replay.frames.filter((f) => f.cycle <= upto);
  const cycles = frames.length;
  const moves = log.filter((e) => e.tool === "move" && !ROLES.has(e.agent));
  const done = moves.filter((e) => e.ok);
  const placeOf = (e) => e.delta.find((d) => d.path === `agents.${e.agent}.place`);
  const walks = done.map((e) => { const p = placeOf(e); return { id: e.agent, round: e.round, seq: e.seq, from: p.from, to: p.to, blocks: streetWalk(L, p.from, p.to).blocks }; });
  // a walk undone: the citizen's next move goes back to where this one came from, with nothing done at the place between
  // but reading, writing in its diary or ending its turn (talk there is a visit, not an abandoned walk)
  const passive = new Set(["read", "write_diary", "end_turn", "(none)"]);
  let undone = 0;
  const undoneRows = [];
  for (const w of walks) {
    const next = walks.find((x) => x.id === w.id && x.seq > w.seq);
    if (!next || next.to !== w.from) continue;
    const between = log.filter((e) => e.agent === w.id && e.seq > w.seq && e.seq < next.seq && e.ok);
    if (between.every((e) => passive.has(e.tool))) { undone++; undoneRows.push(`${w.id} c${w.round} ${w.from}→${w.to}, back c${next.round}`); }
  }
  const ways = world.log.filter((e) => e.agent === "town" && /^way/.test(e.tool) && e.round <= upto);
  const onTheWay = Object.values(record?.agents ?? {}).flatMap((a) => a.turns.filter((t) => t.round <= upto && t.calls.some((c) => c.meta?.onTheWay))).length;
  const pairs = new Map(), squareCycles = [], hallCycles = [], byPlace = {};
  const homeOf = (id) => world.state.agents[id].home;
  for (const f of frames) {
    const by = new Map();
    for (const id of citizens) { const at = f.at[id]; if (at === "street" || f.status[id] !== "in_town") continue; by.set(at, [...(by.get(at) ?? []), id]); }
    for (const [at, ids] of by) {
      byPlace[at] = (byPlace[at] ?? 0) + ids.length;
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const k = `${ids[i]}+${ids[j]}`; pairs.set(k, (pairs.get(k) ?? 0) + 1); }
    }
    squareCycles.push((by.get("square") ?? []).length);
    hallCycles.push((by.get("hall") ?? []).length);
  }
  const cross = [...pairs.entries()].filter(([k]) => { const [a, b] = k.split("+"); return homeOf(a) !== homeOf(b); });
  const spoken = frames.flatMap((f) => f.lines);
  const diaries = citizens.flatMap((id) => world.state.diaries[id].filter((e) => e.round <= upto).map((e) => ({ who: world.state.agents[id].name, kind: "diary", round: e.round, text: e.text })));
  const nameOf = (id) => world.state.agents[id]?.name ?? id;
  const said = spoken.map((l) => ({ who: nameOf(l.by), kind: l.kind, round: frames.find((f) => f.lines.includes(l))?.cycle ?? null, text: l.text }));
  const after = Object.entries(record?.agents ?? {}).filter(([, a]) => a.after?.text && (a.after.cycle ?? 0) <= upto + 1).map(([id, a]) => ({ who: nameOf(id), kind: "after", round: a.after.cycle, text: a.after.text }));
  const hits = [...said, ...diaries, ...after].filter((x) => DISTANCE.test(x.text)).map((x) => ({ ...x, word: x.text.match(DISTANCE)[0] }));
  const perCitizen = Object.fromEntries(citizens.map((id) => [nameOf(id), walks.filter((w) => w.id === id).length]));
  return {
    world: name, cycles, layoutSeed, moves: done.length, movesPerCitizenPerDay: Number((done.length / citizens.length / (cycles / 24)).toFixed(2)), perCitizen,
    movesRefused: moves.length - done.length, walksUndone: undone, undone: undoneRows,
    blocks: walks.reduce((s, w) => s + w.blocks, 0), acrossTown: walks.filter((w) => w.blocks >= 4).length,
    waysStarted: ways.filter((e) => e.tool === "way_start").length, turnsOnTheWay: onTheWay,
    energyWalking: ways.reduce((s, e) => s + (e.delta.find((d) => /energy$/.test(d.path)) ? e.delta.find((d) => /energy$/.test(d.path)).from - e.delta.find((d) => /energy$/.test(d.path)).to : 0), 0),
    pairsMet: pairs.size, pairCycles: [...pairs.values()].reduce((s, v) => s + v, 0),
    crossHousePairsMet: cross.length, crossHousePairCycles: cross.reduce((s, [, v]) => s + v, 0), citizenCyclesByPlace: byPlace,
    squareCitizenCycles: squareCycles.reduce((s, v) => s + v, 0), squareMax: Math.max(0, ...squareCycles),
    hallCitizenCycles: hallCycles.reduce((s, v) => s + v, 0), proposals: log.filter((e) => (e.tool === "propose" || e.tool === "amend") && e.ok && !ROLES.has(e.agent)).length,
    votes: log.filter((e) => e.tool === "vote" && e.ok).length, work: log.filter((e) => e.tool === "work" && e.ok).length, rest: log.filter((e) => e.tool === "rest" && e.ok).length,
    says: spoken.filter((l) => l.kind === "say").length, posts: spoken.filter((l) => l.kind === "post").length, diaryEntries: diaries.length,
    energyAtEnd: Object.fromEntries(citizens.map((id) => [nameOf(id), frames.at(-1)?.energy[id] ?? null])),
    placeAtEnd: Object.fromEntries(citizens.map((id) => [nameOf(id), frames.at(-1)?.at[id] ?? null])),
    distanceWords: hits.length, hits,
  };
}

function main() {
  const embodiedWorld = gz(readFileSync(`${DIR}/world.json.gz`)), embodiedRecord = gz(readFileSync(`${DIR}/record.json.gz`));
  const opusWorld = gz(git("docs/runs/town-11-worlds/opus-week/world.json.gz")), opusRecord = gz(git("docs/runs/town-11-worlds/opus-week/record.json.gz"));
  const upto = Math.min(UPTO, embodiedWorld.state.clock.round);
  const on = measure("opus-day-embodied", embodiedWorld, embodiedRecord, { upto });
  const off = measure("opus-week", opusWorld, opusRecord, { upto });
  writeFileSync("docs/runs/engine-town-0/compare.json", `${JSON.stringify({ upto, on, off }, null, 1)}\n`);
  const rows = [
    ["cycles", "cycles"], ["moves (done)", "moves"], ["moves per citizen per day", "movesPerCitizenPerDay"], ["moves refused", "movesRefused"], ["walks undone", "walksUndone"],
    ["blocks walked (its own layout)", "blocks"], ["walks of 4+ blocks (across the town)", "acrossTown"], ["walks onto the street", "waysStarted"], ["turns spent on the way", "turnsOnTheWay"],
    ["energy the walking cost", "energyWalking"], ["pairs who met (of 45)", "pairsMet"], ["pair-cycles together", "pairCycles"], ["pairs from the two houses who met (of 25)", "crossHousePairsMet"], ["their pair-cycles together", "crossHousePairCycles"], ["citizen-cycles at the square", "squareCitizenCycles"],
    ["most at the square in one cycle", "squareMax"], ["citizen-cycles at the hall", "hallCitizenCycles"], ["proposals", "proposals"], ["votes", "votes"], ["shifts worked", "work"], ["rests", "rest"],
    ["say", "says"], ["posts", "posts"], ["diary entries", "diaryEntries"], ["lines that match the distance words", "distanceWords"],
  ];
  const md = [`# opus-day-embodied (distance on) beside opus-week c1–${upto} (off)`, "", `| c1–${upto} | opus-day-embodied (on) | opus-week (off; TOWN_11's record) |`, "|---|---|---|",
    ...rows.map(([label, key]) => `| ${label} | ${on[key]} | ${off[key]} |`), "", "Citizen-cycles by place (on / off): " + [...new Set([...Object.keys(on.citizenCyclesByPlace), ...Object.keys(off.citizenCyclesByPlace)])].sort().map((p) => `${p} ${on.citizenCyclesByPlace[p] ?? 0}/${off.citizenCyclesByPlace[p] ?? 0}`).join(", "), "", "Moves per citizen (on / off): " + Object.keys(on.perCitizen).map((n) => `${n} ${on.perCitizen[n]}/${off.perCitizen[n]}`).join(", "), "",
    "Walks undone (on): " + (on.undone.join("; ") || "none"), "", "Walks undone (off): " + (off.undone.join("; ") || "none"), "",
    `## Lines that match the distance words (grep: \`${DISTANCE.source}\`) — read by hand`, "", "### on", "",
    ...on.hits.map((h) => `- **${h.who}**, ${h.kind}, c${h.round} (*${h.word}*): «${h.text.replace(/\s+/g, " ")}»`), "", "### off", "",
    ...off.hits.map((h) => `- **${h.who}**, ${h.kind}, c${h.round} (*${h.word}*): «${h.text.replace(/\s+/g, " ")}»`), ""];
  writeFileSync("docs/runs/engine-town-0/compare.md", md.join("\n"));
  console.log(md.slice(0, rows.length + 8).join("\n"));
}

if (process.argv[1] && process.argv[1].endsWith("compare.mjs")) main();
