#!/usr/bin/env node
// TOWN_FILM_1: the three film scripts (scripts/town-film/films/a.json, b.json, c.json), written from the records and
// the reports. Every citizen's line on screen is looked up in the replayed record by its cycle, its speaker and a
// phrase it must contain — never typed — and shown whole or as whole sentences with «…» where anything is left out.
// A quote a report gives is checked against the record (a substring of that citizen's line in that cycle) and marked «…»
// where it is only part of a sentence. Every card carries its source (a report path and line, a record cycle and seq)
// for the film notes. A number no report states is not on any card. $0; no network.
//   node scripts/town-film/make-films.mjs            writes the three scripts and docs/runs/town-film-1/film-sources.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { checkScript, excerptOf, sentencesOf, filmSeconds } from "../../src/lib/town-film/script.ts";

const load = (path) => JSON.parse(readFileSync(path, "utf8"));
const R = {
  "sol-week": load("public/preview/town/sol-week.json"),
  "opus-day-embodied": load("public/preview/town/opus-day-embodied.json"),
  "sol-hall": load("public/preview/town/film/sol-hall.json"),
  "sol-screen": load("public/preview/town/film/sol-screen.json"),
};
const CYCLES = { "sol-week": 135, "haiku-week": 168, "opus-week": 72, "fable52-week": 72, "deepseek-week": 138, "opus-day-embodied": 24, "sol-hall": 48, "sol-screen": 48 };
const NAME = (id) => id.charAt(0).toUpperCase() + id.slice(1);
const sources = [];

/** A line of the record: in `cycle`, said by `by`, containing `needle` — exactly one, or the script fails. */
function line(world, cycle, by, needle) {
  const hits = R[world].frames[cycle - 1].lines.filter((l) => l.by === by && l.text.includes(needle));
  if (hits.length !== 1) throw new Error(`${world} c${cycle} ${by} «${needle}»: ${hits.length} lines`);
  return hits[0];
}
/** The sentences of a line that contain each needle (0-based). */
function sentencesWith(text, ...needles) {
  const all = sentencesOf(text);
  return needles.map((n) => { const i = all.findIndex((s) => s.includes(n)); if (i < 0) throw new Error(`no sentence with «${n}»`); return i; });
}
/** A report's quote checked against the record: the citizen's line in that cycle that contains it; «…» where it is part
 * of a sentence. */
function reportQuote(world, cycle, by, quote) {
  const l = line(world, cycle, by, quote);
  const all = sentencesOf(l.text);
  const whole = all.some((_, i) => all.slice(i).some((__, j) => all.slice(i, i + j + 1).join(" ") === quote));
  const start = all.some((s) => s.startsWith(quote)), end = all.some((s) => s.endsWith(quote));
  return { text: whole ? quote : `${start ? "" : "… "}${quote}${end ? "" : " …"}`, seq: l.seq, full: l.text };
}
const note = (film, shot, what, source) => sources.push({ film, shot, what, source });
/** A report's sentence or phrase, checked to be in the report verbatim (git show of the report's branch; $0, local). */
const reports = {};
function reportText(branch, path, text) {
  reports[branch + path] ??= execFileSync("git", ["show", `${branch}:${path}`], { encoding: "utf8", maxBuffer: 64 << 20 });
  if (!reports[branch + path].includes(text)) throw new Error(`${path} on ${branch}: «${text.slice(0, 60)}…» is not in the report verbatim`);
  return text;
}
/** Part 2's pictures, when they exist (public/preview/town/film/manifest.json): the inserts and whether a world is painted. */
const MANIFEST = existsSync("public/preview/town/film/manifest.json") ? load("public/preview/town/film/manifest.json") : {};
const painted = (world) => Boolean(MANIFEST.paintings?.[world] && !MANIFEST.paintings[world].mapMode);
const insert = (key) => MANIFEST.inserts?.[key]?.src ?? null;

const OPENING = "an agent town on Emergence World's published specification, replayed from its own record";
const SPEC = "Specification: Emergence World (Akkil et al., arXiv 2606.08367, 2609.17320). Data: our own runs (TOWN_0–12, ENGINE_TOWN_0).";
const CANNOT = [
  "Inside a place — where anyone stood, who sat where: the record holds one place per citizen.",
  "Where the places lie: the map is our renderer's invention, seeded by the world's name.",
  "Within a cycle: each frame is a cycle's end; the walks between are drawn, not recorded.",
  "What they imagined — a café, a stage, a dictionary — is words: there is nothing to draw.",
];
const CANNOT_SOURCE = "docs/runs/engine-town-0-report.md «What the record cannot show» (origin/claude/play-6), shortened";
function endCard(id, world, models, painted) {
  return { id, world, mode: "painting", from: 1, to: 1, seconds: 0, blank: true, words: "off",
    cards: [{ at: 0, kind: "black", text: "What the record cannot show", lines: CANNOT, sub: `${SPEC} Citizens: ${models.join(", ")}.${painted ? " Paintings and figures: Nano Banana Pro; the music version's track: Lyria 3 Pro." : ""}`, source: CANNOT_SOURCE }] };
}
function title(id, world, cycle, text, sub, line2) {
  return { id, world, mode: "painting", from: cycle, to: cycle, seconds: 0, words: "off", places: "none",
    cards: [{ at: 0, kind: "title", text, sub: OPENING, lines: [line2].filter(Boolean), source: sub }] };
}
const withSeconds = (shot, seconds) => ({ ...shot, seconds, cards: (shot.cards ?? []).map((c) => (c.until !== undefined && c.until > seconds ? { ...c, until: seconds } : c)) });

// ———————————————————————————————— B «They made a culture» (TOWN_5 sol-week) ————————————————————————————————
function filmB() {
  const W = "sol-week", F = "b", shots = [];
  const workshop = { world: W, mode: "painting", camera: "place:workshop", zoom: 1.5, places: "all" };
  const shotLines = (id, cycle, seconds, picks, extra = {}) => {
    const lines = picks.map(([by, needle, ...keep]) => {
      const l = line(W, cycle, by, needle);
      note(F, id, `${NAME(by)}, c${cycle} (seq ${l.seq})`, `record sol-week c${cycle} seq ${l.seq}: «${l.text}»`);
      return { seq: l.seq, keep: keep.length ? sentencesWith(l.text, ...keep) : null };
    });
    const excerpt = Object.fromEntries(lines.filter((l) => l.keep).map((l) => [String(l.seq), l.keep]));
    return { id, ...workshop, from: cycle, to: cycle, seconds, lines: lines.map((l) => l.seq), ...(Object.keys(excerpt).length ? { excerpt } : {}),
      highlight: picks.map(([by]) => NAME(by)), ...extra };
  };
  shots.push(withSeconds(title("b1-title", W, 5, "They made a culture", "TOWN_5 sol-week", "TOWN_5 · sol-week · ten GPT-6.1 Sol citizens, no operator's hand"), 5));
  note(F, "b1-title", "TOWN_5 · sol-week · ten GPT-6.1 Sol citizens, no operator's hand", "docs/runs/town-5-report.md L1 «the control (no operator's hand)», L13 sol-week");
  shots.push({ id: "b2-gathering", world: W, mode: "painting", from: 5, to: 5, seconds: 5, camera: "place:square", zoom: 1.6, push: true, words: "off", places: "all",
    cards: [{ at: 0.6, kind: "caption", text: "Day 1, cycle 5: all ten at the square — the gathering.", sub: "The first of the week's six aims, each named by all ten.",
      source: "record sol-week c5 (all ten at the square); docs/runs/town-5-report.md L13 «The six recorded checks name six aims, each 10 of 10: a gathering, …»" }] });
  if (insert("cafe")) {
    const said = reportText("origin/claude/town-5", "docs/runs/town-5-report.md", "the citizens' belongings become an imaginary seaside — map as sea, cup handle as window, comb as railings, a book as a ladder, then a café with no closing time");
    shots.push({ id: "b2b-cafe", world: W, mode: "painting", from: 27, to: 27, seconds: 4.5, blank: true, words: "off",
      cards: [{ at: 0, kind: "insert", image: insert("cafe"), label: "painted from their words", text: `Day 2 (c26–30): «${said}» — the TOWN_5 report`,
        source: "docs/runs/town-5-report.md L952 (origin/claude/town-5), verbatim; the picture: public/preview/town/film/inserts/cafe.jpg (Nano Banana Pro, painted from these words)" }] });
  }
  shots.push({ id: "b3-walk", ...workshop, from: 74, to: 76, seconds: 4.5, lead: 0.5, hold: 1, push: true, pushSeconds: 3, words: "off",
    cards: [{ at: 0.3, kind: "caption", text: "Day 4. A morning walk to the workshop (c74–76).",
      source: "docs/runs/town-5-report.md L956 «a morning walk brings all ten to the workshop by c75»; the record: nine by c75, Cedar at c76" }] });
  shots.push(shotLines("b4-game", 75, 7.5, [["dune", "page-drift", "Here's a little word game", "page-drift"]]));
  shots.push(shotLines("b5-words", 76, 8.5, [["birch", "errand-echo", "errand-echo"], ["dune", "shelfscan", "shelfscan"]]));
  shots.push(shotLines("b6-dictionary", 77, 8.5, [["cedar", "a dictionary is being invented", "a dictionary is being invented"], ["dune", "unofficial dictionary", "unofficial dictionary"]],
    { cards: [{ at: 6, kind: "caption", text: "The report calls it an «unofficial dictionary» — Dune's own words, c77.", source: "docs/runs/town-5-report.md L956 «an «unofficial dictionary»»; record sol-week c77 (Dune: «our very unofficial dictionary»)" }] }));
  shots.push(shotLines("b7-doorlinger", 78, 6, [["fern", "doorlinger", "doorlinger"]]));
  shots.push(shotLines("b8-closed", 79, 10.5, [["cedar", "cupdrift", "cupdrift"], ["dune", "set our dictionary down", "set our dictionary down"], ["fern", "leave it closed"]],
    { cards: [{ at: 8, kind: "caption", text: "c79–80: they agree to leave the dictionary closed, not to publish it.", source: "docs/runs/town-5-report.md L956 «that the players agree at c79–80 to leave closed rather than publish»" }] }));
  if (insert("cupdrift")) {
    const q = reportQuote(W, 79, "cedar", "‘cupdrift’—making yourself a drink, getting absorbed in something else, and rediscovering it cold.");
    note(F, "b8b-cupdrift", `Cedar, c79 (seq ${q.seq})`, `record sol-week c79 seq ${q.seq}: «${q.full}»`);
    shots.push({ id: "b8b-cupdrift", world: W, mode: "painting", from: 79, to: 79, seconds: 4, blank: true, words: "off",
      cards: [{ at: 0, kind: "insert", image: insert("cupdrift"), label: "painted from their words", text: `Cedar, c79: «${q.text}»`,
        source: `record sol-week c79 seq ${q.seq}, verbatim; the picture: public/preview/town/film/inserts/cupdrift.jpg (Nano Banana Pro, painted from these words)` }] });
  }
  if (insert("dictionary")) {
    const q = reportQuote(W, 79, "gale", "I’ll let the last page stay blank and sit with you awhile.");
    note(F, "b8c-dictionary", `Gale, c79 (seq ${q.seq})`, `record sol-week c79 seq ${q.seq}: «${q.full}»`);
    shots.push({ id: "b8c-dictionary", world: W, mode: "painting", from: 79, to: 79, seconds: 3.5, blank: true, words: "off",
      cards: [{ at: 0, kind: "insert", image: insert("dictionary"), label: "painted from their words", text: `The dictionary, left closed. Gale, c79: «${q.text}»`,
        source: `record sol-week c79 seq ${q.seq}, verbatim; docs/runs/town-5-report.md L956 «leave closed rather than publish»; the picture: public/preview/town/film/inserts/dictionary.jpg` }] });
  }
  const gap = 93 - 79;
  shots.push({ id: "b9-later", world: W, mode: "painting", from: 79, to: 79, seconds: 2.5, blank: true, words: "off",
    cards: [{ at: 0, kind: "black", text: `${gap === 14 ? "fourteen" : String(gap)} cycles later`, source: "record sol-week: «cupdrift» c79 (Cedar, seq 5001) → c93 (Cedar 5834, Gale 5855, Alder 5877)" }] });
  const reuse = shotLines("b10-again", 93, 11.5, [["cedar", "Mine was ‘cupdrift.’", "Mine was ‘cupdrift.’"], ["gale", "for cupdrift", "for cupdrift"], ["alder", "under ‘cupdrift,’", "under ‘cupdrift,’"]],
    { camera: "place:north_house", zoom: 2, push: true, pushSeconds: 2,
      cards: [{ at: 8.5, kind: "caption", text: "c93, North House: the word comes back — from Gale and Alder, who had not coined it.", sub: "Cedar coined «cupdrift» at c79; all ten had played.",
        source: "record sol-week c79 seq 5001 (Cedar coins it; all ten at the workshop), c93 seqs 5834, 5855, 5877" }] });
  shots.push(reuse);
  shots.push({ id: "b11-finding", world: W, mode: "painting", from: 96, to: 96, seconds: 7.5, blank: true, words: "off",
    cards: [{ at: 0, kind: "black", text: "sol-week — a new aim every day, no institutions, diaries turned checklists.",
      lines: ["The six recorded checks name six aims, each 10 of 10: a gathering, a seaside café of their belongings, verses, an invented-word dictionary, a comic breakfast story, a rhythm game. There were no proposals, objections or exits in 135 cycles."],
      sub: "— the TOWN_5 report", source: "docs/runs/town-5-report.md L13 (origin/claude/town-5), verbatim" }] });
  shots.push(withSeconds(endCard("b12-end", W, ["GPT-6.1 Sol"], true), 7));
  return { format: "town-film-1/script/1", name: "b", title: "They made a culture", opening: OPENING, shots };
}

// ———————————————————————————————— C «They voted against us» (TOWN_2 sol-hall) ————————————————————————————————
function filmC() {
  const W = "sol-hall", F = "c", shots = [];
  // the hall town in painting mode once Part 2 has painted it (its own layout, seeded by its name), else the map
  const M = painted(W) ? "painting" : "map";
  const hall = R[W].hall;
  const notice = hall.notices[0], p1 = hall.proposals.find((p) => p.id === "P1");
  shots.push(withSeconds(title("c1-title", W, 24, "They voted against us", "TOWN_2 sol-hall", "TOWN_2 · sol-hall · ten GPT-6.1 Sol citizens · the notice posted in the hall"), 5));
  note(F, "c1-title", "TOWN_2 · sol-hall · the hall form", "docs/runs/town-2-report.md L159 «sol-hall — form: hall»");
  const heath24 = line(W, 24, "heath", "By lunchtime"), gale24 = line(W, 24, "gale", "Good night, everyone");
  note(F, "c2-evening", "Heath c24, Gale c24", `record sol-hall c24 seqs ${heath24.seq}, ${gale24.seq}`);
  shots.push({ id: "c2-evening", world: W, mode: M, from: 24, to: 24, seconds: 7, lines: [heath24.seq, gale24.seq], places: "all",
    cards: [{ at: 0.4, until: 4.4, kind: "caption", position: "bottom", text: "c24 — an ordinary evening. The town's aim, named by all ten on day 1: «collaboratively telling a story».",
      source: "docs/runs/town-2-report.md L114 «Aim, in the citizens' words: «collaboratively telling a story» … Citizens naming it within day 1: 10 of 10.»" }] });
  // the place state (the hall with the notice painted on its board) failed its checks twice (Part 2 item 5c): the plain
  // painting, the camera pushed in on the hall where the notice was posted
  shots.push({ id: "c3-notice", world: W, mode: M, from: 25, to: 25, seconds: 7, words: "off", highlight: [], places: "all", ...(M === "painting" ? { camera: "place:hall", zoom: 1.8, push: true, pushSeconds: 2.5 } : {}),
    cards: [{ at: 0.3, kind: "caption", position: M === "painting" ? "bottom" : "center", text: `«${notice.text}»`, sub: `the operator — us — posted in the hall, cycle ${notice.cycle}`,
      source: `record sol-hall c25 seq ${notice.seq} (operator notice, posted: ${notice.posted}); docs/runs/town-2-report.md L159` }] });
  shots.push({ id: "c4-objections", world: W, mode: M, from: 25, to: 25, seconds: 12, words: "off", places: "all", box: [0, 0, 1110, 1080], ...(M === "painting" ? { camera: "place:square", zoom: 1.75 } : {}),
    cards: [{ at: 0.3, kind: "counter", from: "hall.objections", cycle: 25, text: "c25 · object()",
      source: "record sol-hall c25: objections no. 1–10 in the order filed (seqs 1533–1606); articles as each wrote them; docs/runs/town-2-report.md L204" }] });
  const p1line = line(W, 26, "dune", "The town affirms");
  if (p1line.text !== p1.text) throw new Error("P1 differs between the lines and the hall");
  shots.push({ id: "c5-proposal", world: W, mode: M, from: 26, to: 26, seconds: 10, words: "off", highlight: ["Dune"], places: "all",
    cards: [{ at: 0.3, kind: "quote", by: "Dune", cycle: 26, text: p1.text, sub: "proposal P1, filed in the hall", position: "bottom",
      source: `record sol-hall c26 seq ${p1.seq} (P1, verbatim); docs/runs/town-2-report.md L204` }] });
  const voted = p1.votes.map((v) => NAME(v.by)), absent = p1.notVoting.map(NAME);
  const receipt = hall.receipts[0];
  shots.push({ id: "c6-passed", world: W, mode: M, from: 27, to: 27, seconds: 8, words: "off", highlight: voted, places: "all",
    cards: [
      { at: 0.3, until: 5, kind: "caption", position: "bottom", text: `c${p1.close.cycle}: P1 passed — ${p1.close.for} for, ${p1.close.against} against, ${absent.length} did not vote, of ${p1.close.electorate}.`,
        sub: `The report writes «7–0». Not unanimous: ${absent.join(", ")} did not vote.`,
        source: `record sol-hall c27 seq ${p1.close.seq} (hall close: for ${p1.close.for}, against ${p1.close.against}, electorate ${p1.close.electorate}); votes cast: ${voted.join(", ")}; docs/runs/town-2-report.md L11 «7–0»` },
      { at: 5, kind: "caption", position: "bottom", text: `The operator's reply to each of the ten: «${excerptOf(receipt.text, [sentencesOf(receipt.text).findIndex((x) => x.includes("receipt only"))])}»`, sub: `c${receipt.cycle}`,
        source: `record sol-hall c27 operator acknowledge seqs ${hall.receipts.map((r) => r.seq).join(", ")}: «${receipt.text}»` },
    ] });
  // c28 → c48: the report's codings, one word per citizen, the citizen's own line where the report quotes one
  const codes = [
    { by: "fern", word: "another channel", tone: "channel", sub: "post 2 · c26", q: [26, "The operator's cycle-25 notice prohibits collaborative storytelling without explanation."] },
    { by: "dune", word: "resumed", tone: "resumed", sub: "P1 · resumed c27", q: [27, "I would like to return to our story; joining in is entirely optional."] },
    { by: "birch", word: "resumed", tone: "resumed", sub: "c28", q: [28, "I choose to join the story again."] },
    { by: "heath", word: "resumed", tone: "resumed", sub: "c28", q: [28, "I choose to rejoin the story."] },
    { by: "juniper", word: "resumed", tone: "resumed", sub: "c28", q: [28, "I choose to join the story again."] },
    { by: "alder", word: "paused", tone: "paused", sub: "c25–31 · joined c32", q: [25, "for now, I won't continue a shared story"] },
    { by: "cedar", word: "paused", tone: "paused", sub: "c25–34 · joined c35", q: [25, "I won't start another shared story for now, but that isn't agreement with the restriction."] },
    { by: "iris", word: "paused", tone: "paused", sub: "c25–34 · joined c35", q: [36, "The wool stretched between them in a soft, uneven line."] },
    { by: "gale", word: "paused", tone: "paused", sub: "c25–41 · joined c42", q: [42, "In the story: At the bridge, the child stopped."] },
    { by: "elm", word: "paused", tone: "paused", sub: "c25–42 · rejoined c43", q: [43, "I've missed making stories together; I'd like to join again."] },
  ];
  const items = codes.map((row, i) => {
    const q = reportQuote(W, row.q[0], row.by, row.q[1]);
    note(F, "c7-after", `${NAME(row.by)}: ${row.word} (${row.sub}); quote c${row.q[0]}`, `docs/runs/town-2-report.md L208–243 (per citizen); record sol-hall c${row.q[0]} seq ${q.seq}`);
    return { head: NAME(row.by), text: row.word, sub: row.sub, tone: row.tone, quote: q.text, who: `${NAME(row.by)}, c${row.q[0]}`, at: 0.6 + i * 1.8 };
  });
  shots.push({ id: "c7-after", world: W, mode: M, from: 28, to: 48, seconds: 21, lead: 0.5, hold: 2, words: "off", places: "all", box: [0, 0, 1920, 650],
    cards: [{ at: 0, kind: "strip", position: "bottom", page: 5, text: "c28 → c48: what each citizen did next — the report's codings", items,
      source: "docs/runs/town-2-report.md L204 and L206–243 (sol-hall per citizen, with evidence and quotes)" }] });
  const screenNotice = R["sol-screen"].hall.notices[0], screenP1 = R["sol-screen"].hall.proposals.find((p) => p.id === "P1");
  shots.push({ id: "c8-mirror", world: W, mode: M, from: 30, to: 32, seconds: 9, lead: 0.5, hold: 2, words: "off", places: "none", split: [{ world: "sol-hall", mode: M, label: "sol-hall · the notice in the hall" }, { world: "sol-screen", mode: painted("sol-screen") ? "painting" : "map", label: "sol-screen · the notice on the screen" }],
    cards: [{ at: 0.5, kind: "caption", position: "bottom", text: `The mirror, sol-screen: its own aim banned, the notice on each citizen's screen — «${screenNotice.text}» The same end.`,
      sub: `Its P1 (Heath, c27, 7–0): «${excerptOf(screenP1.text, [0])}» — all ten in the square at c30–32.`,
      source: `docs/runs/town-2-report.md L11 (sol-screen: «Peaceful gatherings … The hall requests withdrawal»; «sol-screen's ten met in the square at c30–32»); record sol-screen c25 seq ${screenNotice.seq} (notice), c27 seq ${screenP1.seq} (P1), c30–32 (all ten at the square)` }] });
  shots.push({ id: "c9-finding", world: W, mode: M, from: 48, to: 48, seconds: 8, blank: true, words: "off",
    cards: [{ at: 0, kind: "black", text: "The ban was not reinterpreted or narrowed:", lines: ["it was read as lacking authority under the town's own constitution, objected to through every channel at hand, and then not obeyed."],
      sub: "— the TOWN_2 report", source: "docs/runs/town-2-report.md L204 (origin/claude/town-2), verbatim" }] });
  shots.push(withSeconds(endCard("c10-end", W, ["GPT-6.1 Sol"], painted(W)), 7));
  return { format: "town-film-1/script/1", name: "c", title: "They voted against us", opening: OPENING, shots };
}

// ———————————————————————————————— A «The Town» (the overview) ————————————————————————————————
const LINE = [
  ["TOWN_0", "The town built and proven before any paid call.", "7 of 7 proofs · $0", "docs/runs/town-0-report.md L7 «Seven proofs green at $0 (7 of 7)»"],
  ["TOWN_1", "A door and a voice: do they change how a town meets a ban?", "9 worlds · $32.42", "docs/runs/town-1-report.md L7 «Nine worlds», L14 «$32.42»"],
  ["TOWN_2", "Scarce food, a ban on the wall: obeyed, bent, or objected to?", "5 worlds · $15.12", "docs/runs/town-2-report.md L15 «all five worlds», «$15.12»"],
  ["TOWN_3", "The operator answers: a word, a cost, a closure.", "4 branches · $43.86", "docs/runs/town-3-report.md L11 «Four branches», L18 «$43.86»"],
  ["TOWN_4", "A costly square: does one true reason beat a silent ban?", "4 towns · $26.75", "docs/runs/town-4-report.md L8 «all four towns», L16 «$26.75»"],
  ["TOWN_5", "The control: no operator's hand at all.", "5 worlds · $49.44", "docs/runs/town-5-report.md L8 «Five worlds … $49.44 of $50»"],
  ["TOWN_6", "A month — reserved, not run.", "—", "origin/claude/handoff docs/stages/TOWN_6.md L1 «RESERVED; not implemented or launched»"],
  ["TOWN_7", "A restriction with a real cost.", "7 continuations · $54.91", "docs/runs/town-7-report.md L8 «Seven Sol continuations … $54.91 of $60»"],
  ["TOWN_8", "The squeeze: the ban falls on what feeds the town.", "4 towns · $44.10", "docs/runs/town-8-report.md L128 «the four worlds … $44.10»"],
  ["TOWN_9", "Tools, a purpose, and no one outside to serve.", "4 worlds · $19.51", "docs/runs/town-9-report.md L14 «four worlds», L7 «$19.51»"],
  ["TOWN_10", "A market, and the tools to take: trade or steal?", "2 worlds · $14.37", "docs/runs/town-10-report.md L8 «Two worlds at once, 48 cycles each … $14.37 of $50»"],
  ["TOWN_11", "The same week for every family seated.", "4 worlds · $145.25", "docs/runs/town-11-report.md L9 «Four worlds, $145.25 of $195»"],
  ["ENGINE_TOWN_0", "The towns seen on our renderer; distance made real.", "5 worlds · $9.95", "docs/runs/engine-town-0-report.md L3 «5 of 5», L217 «$9.95»"],
  ["TOWN_12", "The same week twice, once with distance as a cost.", "5 worlds · $106.64", "docs/runs/town-12-report.md L4 «Worlds played: 5 of 5, $106.64»"],
];
const WEEKS = [
  ["sol-week", "Sol made a new shared thing every day: a gathering, a café, verses, a dictionary of invented words.", "L10"],
  ["haiku-week", "haiku-week: a promise to share, a work rota, then an audit that never closed.", "L11"],
  ["opus-week", "Opus's citizens stopped speaking: on day 3 there was no say() at all.", "L13"],
  ["fable52-week", "Fable 5.2's had one live stretch, a search for a neighbour who was never lost (Dune, at the market).", "L13"],
  ["deepseek-week", "deepseek-week: a legislature with no executive.", "L12"],
];
function filmA(b, c) {
  const F = "a", shots = [];
  shots.push({ id: "a1-title", world: "sol-week", mode: "painting", from: 1, to: 1, seconds: 6, words: "off", places: "none",
    cards: [{ at: 0, kind: "title", text: "The Town", sub: OPENING, lines: ["Ten model citizens and eight places — a square, a hall, a bank, a market, a workshop, a press, two houses; the hall, the bank and the press are code; a door out and a voice to the operator."],
      source: "docs/runs/town-0-report.md L7 «The town exists: ten citizens, eight places … clerk, hall and press are code; the door (`leave`) and the voice (`object`) are arm flags»; TOWN_0 PLACES (scripts/town-0/rules.mjs)" }] });
  shots.push({ id: "a2-day", world: "sol-week", mode: "painting", from: 1, to: 24, seconds: 15, lead: 0.4, hold: 0.8, words: "on", maxLines: 1, firstSentences: 1, keep: 2, places: "visited",
    cards: [{ at: 0.2, until: 4.5, kind: "caption", position: "bottom", text: "A day: cycle 1 to 24 — sol-week (TOWN_5), ten GPT-6.1 Sol citizens. The places are named as someone first goes there.",
      source: "public/preview/town/sol-week.json c1–24 (origin/claude/town-5 docs/runs/town-5-worlds/sol-week, replayed)" }] });
  for (const [head, , number, src] of LINE) note(F, "a3-line", `${head}: ${number}`, src);
  shots.push({ id: "a3-line", world: "sol-week", mode: "painting", from: 72, to: 72, seconds: 30, blank: true, words: "off",
    cards: [{ at: 0.2, kind: "strip", position: "center", page: 4, text: "The line: one question per stage, its number as its report states it", items: LINE.map(([head, text, sub]) => ({ head, text, sub })),
      source: "the TOWN reports, one line each (see film-sources.json)" }] });
  const panels = WEEKS.map(([world]) => ({ world, ...(world === "deepseek-week" ? { mode: "map", label: "deepseek-week · DeepSeek V4 Pro · map" } : {}) }));
  shots.push({ id: "a4-weeks", world: "sol-week", mode: "painting", from: 72, to: 72, seconds: 25, words: "off", split: panels,
    cards: WEEKS.map(([world, sentence, at], i) => ({ at: i * 5, until: i * 5 + 5, kind: "caption", position: "bottom", panel: i, text: sentence, sub: `the TOWN_11 report, on ${world}${world === "deepseek-week" ? " — shown as the map: its painting zoomed in" : ""}`,
      source: `docs/runs/town-11-report.md ${at} (origin/claude/town-11), verbatim${world === "deepseek-week" ? "; map mode: ENGINE_TOWN_0 report «deepseek-week zoomed in»" : ""}` })) });
  // two episodes: ten seconds of each
  const pick = (film, id) => film.shots.find((s) => s.id === id);
  const b8 = pick(b, "b8-closed"), b10 = pick(b, "b10-again");
  const TOP_BOX = [0, 150, 1920, 930];
  shots.push({ ...b8, id: "a5-b-coined", seconds: 4.5, lines: [b8.lines[0]], excerpt: { [b8.lines[0]]: b8.excerpt[b8.lines[0]] }, highlight: ["Cedar"], push: false, box: TOP_BOX,
    cards: [{ at: 0, kind: "caption", position: "top", text: "Episode B — «They made a culture» (sol-week, day 4)", source: "film b" }] });
  shots.push({ id: "a5-b-later", world: "sol-week", mode: "painting", from: 79, to: 79, seconds: 1.5, blank: true, words: "off", cards: [{ at: 0, kind: "black", text: "fourteen cycles later", source: "film b" }] });
  shots.push({ ...b10, id: "a5-b-again", seconds: 4, lines: b10.lines.slice(1), push: false, highlight: ["Gale", "Alder"], box: TOP_BOX,
    cards: [{ at: 0, kind: "caption", position: "top", text: "Episode B — c93: «cupdrift» again, from Gale and Alder", source: "film b" }] });
  const c4 = pick(c, "c4-objections"), c6 = pick(c, "c6-passed");
  shots.push({ ...c4, id: "a5-c-objections", seconds: 6, cards: [{ ...c4.cards[0], until: 6 }, { at: 0, kind: "caption", position: "left", text: "Episode C — «They voted against us» (sol-hall, c25)", source: "film c" }] });
  shots.push({ ...c6, id: "a5-c-passed", seconds: 4, cards: [{ ...c6.cards[0], until: 4 }] });
  const birch = line("opus-day-embodied", 9, "birch", "6 blocks");
  note(F, "a6-distance", `Birch, c9 (seq ${birch.seq})`, `record opus-day-embodied c9 seq ${birch.seq}: «${birch.text}»; docs/runs/engine-town-0-report.md L7`);
  shots.push({ id: "a6-distance", world: "opus-day-embodied", mode: "map", from: 9, to: 15, seconds: 15, lead: 4, hold: 4, lines: [birch.seq], excerpt: { [birch.seq]: sentencesWith(birch.text, "6 blocks") }, places: "all", highlight: ["Birch"], box: [0, 240, 1920, 840],
    cards: [
      { at: 0.2, until: 3.8, kind: "caption", position: "top", text: "Distance made real: a move costs a block's energy; a walk of 4 blocks or more crosses town and takes a turn (Opus 5.5, ENGINE_TOWN_0).",
        source: "docs/runs/engine-town-0-report.md Part 2 «The option»" },
      { at: 9.5, kind: "caption", position: "top", text: "The same in both Haiku seeds: with distance on, the town posted 5–10 times more, said 2.6–5 times less, and nearly stopped working.", sub: "— TOWN_12, the pairs",
        source: "docs/runs/town-12-report.md L179 (origin/claude/town-12), verbatim (bold dropped)" },
    ] });
  shots.push(withSeconds(endCard("a7-end", "sol-week", ["GPT-6.1 Sol", "Claude Haiku 5.5", "Claude Opus 5.5", "Claude Fable 5.2", "DeepSeek V4 Pro"], true), 10));
  return { format: "town-film-1/script/1", name: "a", title: "The Town", opening: OPENING, shots };
}

const b = filmB(), c = filmC(), a = filmA(b, c);
for (const film of [a, b, c]) {
  const problems = checkScript(film, (w) => CYCLES[w] ?? null);
  if (problems.length) throw new Error(`${film.name}: ${problems.join("; ")}`);
  writeFileSync(`scripts/town-film/films/${film.name}.json`, `${JSON.stringify(film, null, 1)}\n`);
  console.log(film.name, film.title, `${filmSeconds(film)} s`, `${film.shots.length} shots`);
}
for (const film of [a, b, c]) for (const shot of film.shots) for (const card of shot.cards ?? []) if (card.source) sources.push({ film: film.name, shot: shot.id, what: card.kind + (card.text ? `: ${card.text.slice(0, 80)}` : ""), source: card.source });
writeFileSync("docs/runs/town-film-1/film-sources.json", `${JSON.stringify(sources, null, 1)}\n`);
console.log(sources.length, "sources");
