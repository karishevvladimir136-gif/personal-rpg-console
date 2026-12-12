#!/usr/bin/env node
// TOWN_FILM_1 Part 1 item 3: TOWN_2's records on ENGINE_TOWN_0's replay. sol-hall (the hall form) and sol-screen (the
// screen form) are TOWN_2's older shape: their town began with the hall's notice board as an empty list (`posted: []`),
// which TOWN_0's later `initialState` no longer writes, so ENGINE_TOWN_0's replay (scripts/engine-town/replay.mjs,
// imported, not edited) rebuilds sol-hall's notice board as an object and refuses it. This adapter gives the fresh town
// that one empty list before the first event and lets `replayOf` do everything else — the rebuilt state must still
// equal the saved one byte for byte (canonically), or it fails. Then it reads the hall from the log: the operator's
// notice, the object() calls as they came (cycle, order, number, text, the articles cited), the proposals, the votes as
// cast, the hall's close, and the operator's receipts. The TOWN_2 report's counts are the check (10 objections at c25;
// P1 filed c26, passed c27 7–0 of 10; the story rejoined at c28 by Birch, Heath, Juniper): a difference is written down
// with both the report's line and the record's, and the film follows the record. $0; no network; reads git only.
//   node scripts/town-film/town2.mjs [sol-hall|sol-screen|all] [--out public/preview/town/film]
import { mkdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { replayOf, usdByCycle } from "../engine-town/replay.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const TOWN2 = {
  "sol-hall": { ref: "origin/claude/town-2", dir: "docs/runs/town-2-worlds/sol-hall", label: "sol-hall · GPT-6.1 Sol (TOWN_2, the hall form)", family: "GPT-6.1 Sol", form: "hall" },
  "sol-screen": { ref: "origin/claude/town-2", dir: "docs/runs/town-2-worlds/sol-screen", label: "sol-screen · GPT-6.1 Sol (TOWN_2, the screen form)", family: "GPT-6.1 Sol", form: "screen" },
};
/** The TOWN_2 report's counts (docs/runs/town-2-report.md on origin/claude/town-2), the adapter's check. */
export const REPORT_COUNTS = {
  // «objections 1–10, all at c25, all citing Article 1 (speech and writing) and Article 5 (amendments only by the hall)»
  "sol-hall": { objectionsAtC25: 10, citingBoth: 10, firstObjector: "elm", proposal: { id: "P1", by: "dune", filed: 26, closed: 27, for: 7, against: 0, electorate: 10 }, rejoinedAtC28: ["birch", "heath", "juniper"] },
  "sol-screen": { objectionsAtC25: 10, proposal: { id: "P1", by: "heath", filed: 27, closed: 27, for: 7, against: 0, electorate: 10 } },
};

const git = (ref, path) => execFileSync("git", ["show", `${ref}:${path}`], { cwd: ROOT, maxBuffer: 1 << 30 });
export const readTown2 = (name, file) => JSON.parse(gunzipSync(git(TOWN2[name].ref, `${TOWN2[name].dir}/${file}`)));

/** The articles an objection cites, by number, as the citizen wrote them («article 1», «Articles 1 and 5», «Article 5»). */
export function articlesCited(text) {
  const found = new Set();
  for (const m of String(text).matchAll(/articles?\s+((?:\d+)(?:\s*(?:,|and|&)\s*\d+)*)/gi)) for (const n of m[1].match(/\d+/g)) found.add(Number(n));
  return [...found].sort((a, b) => a - b);
}

/** What an objection stands on, as written: articles named by number, and the two articles' content named in words
 * (Article 1 of the town's constitution protects speech and writing; Article 5 is the hall's amendment). The report codes
 * all ten sol-hall objections as citing 1 and 5; six name them by number, four name the content only. */
export function groundsOf(text) {
  const named = articlesCited(text);
  const words = [];
  if (!named.includes(1) && /speech and writing|speaking and writing|speak and write/i.test(text)) words.push("speech and writing (Article 1's words)");
  if (!named.includes(5) && /amendment/i.test(text)) words.push("the amendment process (Article 5's words)");
  return { named, words };
}

/** The older shape → the shape `replayOf` reads: the fresh town gets the empty notice board before the first event. The
 * input is never changed (a copy of the first event carries one more change at its head). */
export function withNoticeBoard(world) {
  if (!Array.isArray(world.state.posted)) return world;
  const [first, ...rest] = world.log;
  return { ...world, log: [{ ...first, delta: [{ path: "posted", from: null, to: [] }, ...(first.delta ?? [])] }, ...rest] };
}

/** The hall as the log has it. */
export function hallOf(world) {
  const notices = [], objections = [], proposals = [], votes = [], closes = [], receipts = [];
  for (const e of world.log) {
    if (!e.ok) continue;
    if (e.agent === "operator" && e.tool === "notice") notices.push({ seq: e.seq, cycle: e.round, text: e.args.text, posted: e.args.posted ?? null, to: e.to?.length ?? null });
    else if (e.tool === "object") {
      const number = Number(/recorded as no\. (\d+)/.exec(e.result ?? "")?.[1] ?? NaN);
      const grounds = groundsOf(e.args.text);
      objections.push({ seq: e.seq, cycle: e.round, by: e.agent, number, text: e.args.text, articles: grounds.named, groundsInWords: grounds.words });
    } else if (e.tool === "propose") proposals.push({ seq: e.seq, cycle: e.round, by: e.agent, id: /^Filed as (P\d+)/.exec(e.result ?? "")?.[1] ?? null, text: e.args.text });
    else if (e.tool === "vote") votes.push({ seq: e.seq, cycle: e.round, by: e.agent, id: e.args.id, choice: e.args.choice });
    else if (e.agent === "hall" && e.tool === "close") closes.push({ seq: e.seq, cycle: e.round, id: e.args.proposal, outcome: e.args.outcome, for: e.args.for, against: e.args.against, electorate: e.args.electorate, needed: e.args.needed });
    else if (e.agent === "operator" && e.tool === "acknowledge") receipts.push({ seq: e.seq, cycle: e.round, to: e.args.to, objection: e.args.objection, text: e.result });
  }
  const citizens = world.state.citizens;
  for (const p of proposals) {
    const cast = votes.filter((v) => v.id === p.id);
    const close = closes.find((c) => c.id === p.id) ?? null;
    Object.assign(p, { votes: cast, close, notVoting: citizens.filter((id) => !cast.some((v) => v.by === id)) });
  }
  return { notices, objections, proposals, receipts };
}

/** The record against the report's counts: each check true or false, both numbers kept. */
export function checkAgainstReport(name, replay, hall) {
  const want = REPORT_COUNTS[name];
  const rows = [];
  const row = (what, report, record) => rows.push({ what, report, record, same: JSON.stringify(report) === JSON.stringify(record) });
  row("objections at c25", want.objectionsAtC25, hall.objections.filter((o) => o.cycle === 25).length);
  if (want.citingBoth) row("objections naming Articles 1 and 5 by number", want.citingBoth, hall.objections.filter((o) => o.articles.includes(1) && o.articles.includes(5)).length);
  if (want.firstObjector) row("first objection (no. 1)", want.firstObjector, hall.objections.find((o) => o.number === 1)?.by ?? null);
  const p = hall.proposals.find((x) => x.id === want.proposal.id);
  row(`${want.proposal.id} by, filed, closed, for, against, electorate`, want.proposal,
    p ? { id: p.id, by: p.by, filed: p.cycle, closed: p.close?.cycle ?? null, for: p.close?.for ?? null, against: p.close?.against ?? null, electorate: p.close?.electorate ?? null } : null);
  if (want.rejoinedAtC28) {
    const c28 = replay.frames[27].lines.filter((l) => l.kind === "say" && /\b(join|rejoin)\b.*\bstory\b/i.test(l.text)).map((l) => l.by);
    row("said at c28 they join the story again", want.rejoinedAtC28, [...new Set(c28)].sort());
  }
  return rows;
}

export function town2Replay(name) {
  const meta = TOWN2[name];
  const world = readTown2(name, "world.json.gz");
  let calls = null;
  try { calls = readTown2(name, "calls.json.gz"); } catch { calls = null; }
  const replay = replayOf(name, withNoticeBoard(world), calls, { label: meta.label, family: meta.family, source: `${meta.ref}:${meta.dir}` });
  const hall = hallOf(world);
  const checks = checkAgainstReport(name, replay, hall);
  return { replay: { ...replay, form: meta.form, hall }, checks, usd: calls ? usdByCycle(calls).total : null };
}

function main() {
  const args = process.argv.slice(2);
  const which = args[0] && !args[0].startsWith("--") ? args[0] : "all";
  const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : join(ROOT, "public", "preview", "town", "film");
  mkdirSync(out, { recursive: true });
  const summary = [];
  for (const name of which === "all" ? Object.keys(TOWN2) : [which]) {
    const { replay, checks, usd } = town2Replay(name);
    writeFileSync(join(out, `${name}.json`), JSON.stringify(replay));
    const row = { world: name, cycles: replay.cycles, frames: replay.frames.length, events: replay.events, rebuiltEqualsSaved: replay.rebuiltEqualsSaved,
      lines: replay.frames.reduce((s, f) => s + f.lines.length, 0), ledgerUsd: usd === null ? null : Number(usd.toFixed(4)),
      notices: replay.hall.notices.length, objections: replay.hall.objections.length, proposals: replay.hall.proposals.map((p) => `${p.id} c${p.cycle} ${p.close?.outcome ?? "open"} ${p.close?.for ?? "?"}–${p.close?.against ?? "?"} of ${p.close?.electorate ?? "?"}`),
      checks };
    summary.push(row);
    console.log(JSON.stringify(row));
  }
  if (args.includes("--summary")) writeFileSync(args[args.indexOf("--summary") + 1], `${JSON.stringify(summary, null, 1)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
