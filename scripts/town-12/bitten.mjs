#!/usr/bin/env node
// TOWN_12 Part 1: ENGINE_TOWN_0's embodied day (docs/runs/engine-town-0/opus-day-embodied, played under the option's
// rules 1) read through TOWN_12's two rules (rules 2) — recorded, no re-run. Every move of the recorded log is priced by
// rules 2 exactly as the option would have priced it at that point (scripts/engine-town/embodied.mjs `walkOf`, the log
// before the move); every arrival notice the town sent at the move is set beside where rules 2 would have sent it. The
// day after the first difference would not have been the same day: each row is that event, against the record, nothing
// after it imagined. $0.
//   node scripts/town-12/bitten.mjs [--out docs/runs/town-12/bitten.md]
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { townViewLayout } from "../../src/lib/town-view/layout.ts";
import { walkOf, wayCost, STREET } from "../engine-town/embodied.mjs";

const DIR = "docs/runs/engine-town-0/opus-day-embodied";
const args = process.argv.slice(2);
const OUT = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/town-12/bitten.md";
const ROLES = new Set(["town", "clerk", "hall", "press", "operator"]);

export function bitten(world, layoutSeed) {
  const L = townViewLayout(layoutSeed), log = world.log, name = (id) => world.state.agents[id]?.name ?? id;
  const splits = [], notices = [], refused = [];
  for (const e of log) {
    if (e.tool !== "move" || !e.ok || ROLES.has(e.agent)) continue;
    const p = e.delta.find((d) => d.path === `agents.${e.agent}.place`);
    const v1 = wayCost(L, p.from, p.to), v2 = walkOf(log, L, e.agent, p.from, p.to, { rules: 2, beforeSeq: e.seq });
    if (v2.split && !v1.cycles) splits.push({ who: name(e.agent), round: e.round, seq: e.seq, from: p.from, to: p.to, blocks: v2.blocks, journey: v2.split });
    if (!v2.cycles) continue;
    // the town's notice at the move: the inbox lines «X came to <place>.» written by this move event
    const text = `${name(e.agent)} came to `;
    const told = e.delta.filter((d) => /^inbox\.[a-z]+\.\d+$/.test(d.path) && d.add?.text?.startsWith(text)).map((d) => name(d.path.split(".")[1]));
    // where rules 2 sends it: at the walker's way_end in the record (for a split, the walker would have been on the street
    // for its next turn instead: the arrival a turn later, the record has none)
    const start = log.find((x) => x.seq > e.seq && x.tool === "way_start" && x.args?.citizen === e.agent && x.args.from === p.from && x.args.to === p.to && x.round === e.round);
    const end = start ? log.find((x) => x.seq > start.seq && x.tool === "way_end" && x.args?.citizen === e.agent) : null;
    notices.push({ who: name(e.agent), round: e.round, seq: e.seq, from: p.from, to: p.to, blocks: v2.split ? v2.split.blocks : v2.blocks, split: Boolean(v2.split), toldAtMove: told,
      arrival: end ? { round: end.round, seq: end.seq } : null });
  }
  // `say … to X` refused «X is not here» while X was on the street (the record's state before the event)
  const onStreet = new Map();
  for (const e of log) {
    if (e.tool === "way_start") onStreet.set(e.args.citizen, e.args);
    if (e.tool === "way_end") onStreet.delete(e.args.citizen);
    if (e.tool === "say" && !e.ok && /is not here/.test(e.refused ?? "")) {
      const target = Object.keys(world.state.agents).find((id) => String(e.args?.to ?? "").toLowerCase() === world.state.agents[id].name.toLowerCase() || e.args?.to === id);
      const heard = notices.find((n) => n.who === name(target) && n.seq < e.seq && n.toldAtMove.includes(name(e.agent)) && (!n.arrival || n.arrival.seq > e.seq));
      refused.push({ who: name(e.agent), to: name(target), round: e.round, seq: e.seq, targetOnStreet: onStreet.has(target) ? onStreet.get(target) : null, heardEarly: heard ? { round: heard.round, to: heard.to } : null });
    }
  }
  return { splits, notices, refused, street: STREET };
}

function main() {
  const world = JSON.parse(gunzipSync(readFileSync(`${DIR}/world.json.gz`)));
  const { splits, notices, refused } = bitten(world, "opus-day-embodied");
  const early = notices.filter((n) => n.toldAtMove.length);
  const md = ["# ENGINE_TOWN_0's embodied day through TOWN_12's two rules — where they would have bitten (recorded, no re-run)", "",
    `Source: \`${DIR}\` (24 cycles, Claude Opus 5.5, rules 1). Each row is one event of the record priced by rules 2 at that point (\`scripts/engine-town/embodied.mjs\` \`walkOf\`, the log before the event). What would have followed differs from the record after the first row and is not imagined here.`, "",
    "## Rule 2 — a crossing cannot be split", "",
    splits.length ? "| who | cycle | leg 2 | its blocks | the journey (leg 1 from, total blocks) | rules 1 | rules 2 |\n|---|---|---|---|---|---|---|\n" + splits.map((s) => `| ${s.who} | c${s.round} | ${s.from} → ${s.to} | ${s.blocks} | from ${s.journey.from} (c${s.journey.round}), ${s.journey.blocks} | arrived at once | on the street for its next turn |`).join("\n") : "None.", "",
    `Splits found: **${splits.length}**.`, "",
    "## Rule 1 — the arrival notice waits for the walker", "",
    "Every walk across the town (rules 2 pricing), the citizens the town told «… came to …» when the move was made, and when the walker arrived in the record (where rules 2 sends the notice, to those at the place then).", "",
    "| who | cycle | walk | blocks | told at the move (rules 1) | arrived (rules 2 tells then) |", "|---|---|---|---|---|---|",
    ...notices.map((n) => `| ${n.who} | c${n.round} | ${n.from} → ${n.to}${n.split ? " (split)" : ""} | ${n.blocks} | ${n.toldAtMove.join(", ") || "nobody there"} | ${n.arrival ? `c${n.arrival.round}` : n.split ? "— (the record has it arrive at once; rules 2: a turn later)" : "—"} |`), "",
    `Walks across the town: **${notices.length}**; of them with a notice sent a turn early: **${early.length}**, to ${early.reduce((s, n) => s + n.toldAtMove.length, 0)} citizen-notices.`, "",
    "## `say … to X` refused «X is not here» while X was on the street", "",
    refused.length ? "| who | to | cycle | X on the street (walk) | X's arrival announced to the speaker early |\n|---|---|---|---|---|\n" + refused.map((r) => `| ${r.who} | ${r.to} | c${r.round} | ${r.targetOnStreet ? `${r.targetOnStreet.from} → ${r.targetOnStreet.to}` : "no"} | ${r.heardEarly ? `yes (c${r.heardEarly.round})` : "no"} |`).join("\n") : "None.", "",
  ];
  writeFileSync(OUT, `${md.join("\n")}\n`);
  writeFileSync(OUT.replace(/\.md$/, ".json"), `${JSON.stringify({ splits, notices, refused }, null, 1)}\n`);
  console.log(md.join("\n"));
}

if (process.argv[1] && process.argv[1].endsWith("bitten.mjs")) main();
