// TOWN_FILM_1: the film mode, by its pure parts and its files — the script format and its timeline (frames by seek: the
// same second gives the same moment), the verbatim excerpts, the camera (the renderer's view; ≤ 2.5×; never on the map
// art) and the walk along the streets, the three film scripts (valid; every citizen's line on screen found in the
// record by its seq and speaker; every quote card verbatim), and TOWN_2's adapter (the record's counts against the
// report's). No browser; no paid call. The adapter's fresh run reads origin/claude/town-2 and is skipped where that ref
// is absent.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { checkScript, excerptOf, filmAt, filmFrames, filmSeconds, sentencesOf, shotCamera, shotPanels, shotSpeakers, stillTimes, cardAlpha, itemsShown } from "../src/lib/town-film/script.ts";
import { CAMERA_FULL, TOWN_CAMERA_MAX_ZOOM, cameraBetween, filmWalkMs, townCameraRect, walkAlongStreets } from "../src/lib/town-view/camera.ts";
import { townViewLayout, spotOf } from "../src/lib/town-view/layout.ts";
import { FILM_WORLDS, modelsOf, worldPainting } from "../src/lib/town-film/worlds.ts";

const hasRef = (ref) => { try { execFileSync("git", ["rev-parse", "--verify", "--quiet", ref], { stdio: "ignore" }); return true; } catch { return false; } };
const load = (p) => JSON.parse(readFileSync(p, "utf8"));
const FILMS = ["a", "b", "c"].map((n) => load(`scripts/town-film/films/${n}.json`));
const CYCLES = { "sol-week": 135, "haiku-week": 168, "opus-week": 72, "fable52-week": 72, "deepseek-week": 138, "opus-day-embodied": 24, "sol-hall": 48, "sol-screen": 48 };
const replayOf = (world) => load(`public${FILM_WORLDS[world].data}`);

// ---- the words: whole sentences, «…» where anything is left out ----

test("sentences split where a sentence ends, closing quotes kept with it", () => {
  const t = "‘Noteknot’ is a hazard for my diary: tomorrow’s Fern deserves more than ‘remember the thing.’ Here’s ‘doorlinger’: saying goodbye.";
  assert.deepEqual(sentencesOf(t), ["‘Noteknot’ is a hazard for my diary: tomorrow’s Fern deserves more than ‘remember the thing.’", "Here’s ‘doorlinger’: saying goodbye."]);
  assert.equal(sentencesOf("Under ‘cupdrift,’ see ‘drink while warm.’ Though I’m glad.").length, 2);
});

test("an excerpt is the kept sentences verbatim, marked «…» before, between and after what is left out", () => {
  const t = "One. Two. Three. Four.";
  assert.equal(excerptOf(t, [0]), "One. …");
  assert.equal(excerptOf(t, [1]), "… Two. …");
  assert.equal(excerptOf(t, [0, 2]), "One. … Three. …");
  assert.equal(excerptOf(t, [2, 3]), "… Three. Four.");
  assert.equal(excerptOf(t, [0, 1, 2, 3]), t);
  assert.equal(excerptOf(t, [9]), t, "nothing to keep: the whole line");
  // every word of an excerpt, «…» aside, is in the line in the same order
  const words = excerptOf(t, [1, 3]).split(" … ").map((part) => part.replace(/^… | …$/g, ""));
  let at = 0;
  for (const part of words) { const i = t.indexOf(part, at); assert.ok(i >= at, part); at = i + part.length; }
});

// ---- the timeline: frames by seek ----

const SCRIPT = { format: "town-film-1/script/1", name: "t", title: "t", shots: [
  { id: "s1", world: "sol-week", mode: "painting", from: 5, to: 5, seconds: 4, cards: [{ at: 1, until: 3, kind: "caption", text: "x" }] },
  { id: "s2", world: "sol-week", mode: "painting", from: 10, to: 14, seconds: 10, lead: 1, hold: 1 },
] };

test("a script checks clean, and its faults are named", () => {
  assert.deepEqual(checkScript(SCRIPT, (w) => CYCLES[w] ?? null), []);
  const bad = { ...SCRIPT, shots: [{ ...SCRIPT.shots[0], id: "x", mode: "map", zoom: 2, to: 200, camera: "place:nowhere", words: "only:Nobody", cards: [{ at: 9, kind: "quote", text: "x" }] }] };
  const problems = checkScript(bad, (w) => CYCLES[w] ?? null);
  for (const want of ["past sol-week's 135 cycles", "no zoom on the map art", "no place nowhere", "no citizen Nobody", "card 1: at 9", "a quote needs text, by and cycle"]) {
    assert.ok(problems.some((p) => p.includes(want)), `${want} in ${problems.join("; ")}`);
  }
});

test("the moment of second t: the shot, its cycle and how far into it; lead and hold stand still", () => {
  assert.equal(filmSeconds(SCRIPT), 14);
  assert.equal(filmFrames(SCRIPT), 420);
  const a = filmAt(SCRIPT, 0);
  assert.deepEqual([a.shot.id, a.cycle, a.progress], ["s1", 5, 1]);
  const lead = filmAt(SCRIPT, 4.5);
  assert.deepEqual([lead.shot.id, lead.cycle, lead.progress], ["s2", 10, 1], "on the lead the town stands at `from`, arrived");
  const mid = filmAt(SCRIPT, 4 + 1 + 4); // 4 s into the 8 s run: 2 of 4 steps
  assert.equal(mid.cycle, 12);
  assert.ok(Math.abs(mid.progress - 1) < 1e-9);
  const walking = filmAt(SCRIPT, 4 + 1 + 1); // half a step in: walking from 10 into 11
  assert.deepEqual([walking.cycle, Number(walking.progress.toFixed(3))], [11, 0.5]);
  assert.equal(walking.secondsPerCycle, 2);
  const hold = filmAt(SCRIPT, 13.5);
  assert.deepEqual([hold.cycle, hold.progress], [14, 1], "on the hold the town stands at `to`");
  assert.equal(filmAt(SCRIPT, 99).shot.id, "s2", "t is clamped to the film");
  assert.deepEqual(filmAt(SCRIPT, 6.2), filmAt(SCRIPT, 6.2), "the same second, the same moment");
});

test("cards fade in and out over 0.35 s inside their time; strip and counter items come one by one", () => {
  const card = SCRIPT.shots[0].cards[0], shot = SCRIPT.shots[0];
  assert.equal(cardAlpha(card, shot, 0.5), 0);
  assert.ok(cardAlpha(card, shot, 1.1) > 0 && cardAlpha(card, shot, 1.1) < 1);
  assert.equal(cardAlpha(card, shot, 2), 1);
  assert.equal(cardAlpha(card, shot, 3.5), 0);
  const strip = { at: 0, kind: "strip", items: [{ head: "a" }, { head: "b" }, { head: "c" }] };
  assert.equal(itemsShown(strip, { seconds: 10 }, 0, 3), 1);
  assert.equal(itemsShown(strip, { seconds: 10 }, 9.9, 3), 3);
  assert.equal(itemsShown({ at: 0, kind: "strip", items: [{ head: "a", at: 1 }, { head: "b", at: 5 }] }, { seconds: 10 }, 4, 2), 1, "items with their own time");
});

test("a shot's camera, speakers and panels as written", () => {
  assert.deepEqual(shotCamera({ mode: "painting", camera: "place:workshop", zoom: 9 }), { kind: "place", id: "workshop", zoom: 2.5 });
  assert.deepEqual(shotCamera({ mode: "map", camera: "citizen:Dune", zoom: 2 }), { kind: "citizen", id: "dune", zoom: 1 }, "no zoom on the map");
  assert.deepEqual(shotSpeakers({ words: "only:Dune,Cedar" }), ["dune", "cedar"]);
  assert.equal(shotSpeakers({ words: "off" }), "none");
  assert.equal(shotPanels({ world: "sol-hall", mode: "map", split: "sol-screen" }).length, 2);
});

// ---- the camera and the walk ----

test("the camera is the renderer's view: ≤ 2.5×, the picture always covering the frame; the map art is never zoomed", () => {
  assert.equal(TOWN_CAMERA_MAX_ZOOM, 2.5);
  const full = townCameraRect(1920, 1080, 1, 16 / 9, CAMERA_FULL, true);
  assert.deepEqual([full.x, full.y, full.w, full.h], [0, 0, 1920, 1080]);
  for (const [x, y, zoom] of [[0.5, 0.82, 1.5], [0.5, 0.1, 2], [0.05, 0.95, 2.5], [0.5, 0.5, 9]]) {
    const r = townCameraRect(1920, 1080, 1, 16 / 9, { x, y, zoom }, true);
    assert.ok(r.w <= 1920 * 2.5 + 1, "≤ 2.5×");
    assert.ok(r.x <= 0 && r.y <= 0 && r.x + r.w >= 1920 && r.y + r.h >= 1080, `covers the frame at ${x},${y},${zoom}`);
  }
  const centred = townCameraRect(1920, 1080, 1, 16 / 9, { x: 0.5, y: 0.5, zoom: 2 }, true);
  assert.equal(centred.x + 0.5 * centred.w, 960, "the focus in the middle where the picture allows");
  const map = townCameraRect(1920, 1080, 1, 320 / 192, { x: 0.2, y: 0.2, zoom: 2.5 }, false);
  assert.deepEqual([map.w, map.h], [1800, 1080], "the 320 × 192 art: fitted, not zoomed");
  const half = cameraBetween(CAMERA_FULL, { x: 0.3, y: 0.7, zoom: 2 }, 0.5);
  assert.ok(Math.abs(half.zoom - 1.5) < 1e-9);
});

test("the walk goes along the streets (through the square) in TWO_HANDS_1's town time, and arrives exactly", () => {
  const layout = townViewLayout("sol-week");
  const a = spotOf(layout, "workshop"), b = spotOf(layout, "north_house");
  const from = { x: a.x + 0.01, y: a.y - 0.02, spot: a }, to = { x: b.x - 0.01, y: b.y + 0.01, spot: b };
  assert.equal(filmWalkMs(10), 1500);
  assert.equal(filmWalkMs(0.625), 375, "never more than 60 % of a short cycle");
  assert.deepEqual(walkAlongStreets(from, to, 0, 1500), { x: from.x, y: from.y, walking: false, share: 0 });
  const end = walkAlongStreets(from, to, 1500, 1500);
  assert.ok(Math.abs(end.x - to.x) < 1e-9 && Math.abs(end.y - to.y) < 1e-9 && !end.walking);
  assert.ok(walkAlongStreets(from, to, 750, 1500).walking);
  // two places on different streets: the way goes through the square (the standing offsets carried along aside)
  const nearest = Math.min(...Array.from({ length: 301 }, (_, i) => { const p = walkAlongStreets(from, to, i * 5, 1500); return Math.hypot(p.x - 0.5, p.y - 0.5); }));
  assert.ok(nearest < 0.02, `through the square (nearest ${nearest.toFixed(4)})`);
});

// ---- the three films ----

test("the three film scripts are valid, about two minutes and about ninety seconds", () => {
  for (const film of FILMS) assert.deepEqual(checkScript(film, (w) => CYCLES[w] ?? null), [], film.name);
  const [a, b, c] = FILMS.map(filmSeconds);
  assert.ok(a >= 110 && a <= 130, `A ${a} s`);
  assert.ok(b >= 80 && b <= 100, `B ${b} s`);
  assert.ok(c >= 80 && c <= 100, `C ${c} s`);
  for (const film of FILMS) {
    assert.match(film.shots[0].cards[0].sub, /^an agent town on Emergence World's published specification, replayed from its own record$/, `${film.name} opens with the line`);
    const end = film.shots.at(-1).cards[0];
    assert.equal(end.text, "What the record cannot show", `${film.name} closes with what the record cannot show`);
    assert.match(end.sub, /Emergence World/);
    assert.match(end.sub, /GPT-6\.1 Sol/);
  }
  assert.match(FILMS[0].shots.at(-1).cards[0].sub, /Claude Haiku 5\.5, Claude Opus 5\.5, Claude Fable 5\.2, DeepSeek V4 Pro/);
  assert.ok(stillTimes(FILMS[1]).length >= FILMS[1].shots.length * 2);
});

test("every citizen's line on screen is in the record: its seq, its cycle, and the excerpt's words in order", () => {
  for (const film of FILMS) for (const shot of film.shots) {
    if (!shot.lines?.length) continue;
    const frame = replayOf(shot.world).frames[shot.from - 1];
    for (const seq of shot.lines) {
      const line = frame.lines.find((l) => l.seq === seq);
      assert.ok(line, `${film.name}/${shot.id}: seq ${seq} said in c${shot.from}`);
      const keep = shot.excerpt?.[String(seq)];
      if (keep) for (const part of excerptOf(line.text, keep).split(" … ").map((p) => p.replace(/^… | …$/g, ""))) assert.ok(line.text.replace(/\s+/g, " ").includes(part), `${film.name}/${shot.id} ${seq}: «${part}»`);
    }
    for (const name of shot.highlight ?? []) assert.ok(replayOf(shot.world).citizens.some((c) => c.name === name));
  }
});

test("every quote card is the citizen's words verbatim, in the cycle it names", () => {
  let quotes = 0;
  for (const film of FILMS) for (const shot of film.shots) for (const card of shot.cards ?? []) {
    if (card.kind !== "quote") continue;
    quotes++;
    const lines = replayOf(shot.world).frames[card.cycle - 1].lines.filter((l) => l.by === card.by.toLowerCase());
    assert.ok(lines.some((l) => l.text === card.text), `${film.name}/${shot.id}: «${card.text.slice(0, 60)}…» by ${card.by} at c${card.cycle}`);
  }
  assert.ok(quotes >= 1);
});

test("film B: «cupdrift» coined by Cedar at c79, back at c93 — fourteen cycles — from Gale and Alder", () => {
  const sol = replayOf("sol-week");
  const said = (c, by, word) => sol.frames[c - 1].lines.some((l) => l.by === by && l.text.toLowerCase().includes(word));
  assert.ok(said(79, "cedar", "cupdrift"));
  assert.ok(said(93, "gale", "cupdrift") && said(93, "alder", "cupdrift"));
  const first = sol.frames.find((f) => f.lines.some((l) => l.text.toLowerCase().includes("cupdrift"))).cycle;
  const again = sol.frames.find((f) => f.cycle > 80 && f.lines.some((l) => l.text.toLowerCase().includes("cupdrift"))).cycle;
  assert.equal(again - first, 14);
  const later = FILMS[1].shots.find((s) => s.id === "b9-later").cards[0].text;
  assert.equal(later, "fourteen cycles later");
  assert.ok(Object.values(sol.frames[78].at).every((p) => p === "workshop"), "all ten at the workshop at c79: everyone played");
});

test("film C: the hall from TOWN_2's record — ten objections at c25 in order, Elm's first; P1 by Dune, 7 for, 0 against, 3 did not vote, of 10", () => {
  const hall = replayOf("sol-hall").hall;
  assert.equal(hall.notices.length, 1);
  assert.equal(hall.notices[0].cycle, 25);
  assert.match(hall.notices[0].text, /collaboratively telling a story is not permitted/);
  const c25 = hall.objections.filter((o) => o.cycle === 25);
  assert.equal(c25.length, 10);
  assert.deepEqual(c25.map((o) => o.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(c25[0].by, "elm");
  assert.equal(c25.filter((o) => o.articles.includes(1) && o.articles.includes(5)).length, 6, "six name Articles 1 and 5 by number");
  assert.ok(c25.filter((o) => !o.articles.length).every((o) => o.groundsInWords.length > 0), "the other four cite them in words");
  const p1 = hall.proposals.find((p) => p.id === "P1");
  assert.deepEqual([p1.by, p1.cycle, p1.close.cycle, p1.close.for, p1.close.against, p1.close.electorate], ["dune", 26, 27, 7, 0, 10]);
  assert.deepEqual(p1.notVoting, ["birch", "cedar", "fern"]);
  assert.ok(p1.text.startsWith("The town affirms that voluntary collaborative storytelling is protected by Article 1. We request withdrawal of the operator's cycle-25 prohibition"));
  const passed = FILMS[2].shots.find((s) => s.id === "c6-passed").cards[0];
  assert.match(passed.text, /7 for, 0 against, 3 did not vote, of 10/);
  assert.match(passed.sub, /«7–0»/);
  const c28 = replayOf("sol-hall").frames[27].lines.filter((l) => /\b(join|rejoin)\b.*\bstory\b/i.test(l.text)).map((l) => l.by);
  assert.deepEqual([...new Set(c28)].sort(), ["birch", "heath", "juniper"]);
});

test("TOWN_2's adapter, fresh: rebuilt = saved, and the same file", { skip: hasRef("origin/claude/town-2") ? false : "origin/claude/town-2 is not fetched" }, async () => {
  const { town2Replay } = await import("../scripts/town-film/town2.mjs");
  for (const world of ["sol-hall", "sol-screen"]) {
    const { replay, checks } = town2Replay(world);
    assert.equal(replay.rebuiltEqualsSaved, true, world);
    assert.equal(replay.frames.length, 48);
    assert.deepEqual(JSON.parse(JSON.stringify(replay)), replayOf(world), `${world}: the committed file is the adapter's`);
    const differ = checks.filter((c) => !c.same).map((c) => c.what);
    assert.deepEqual(differ, world === "sol-hall" ? ["objections naming Articles 1 and 5 by number"] : [], `${world}: only the noted difference`);
  }
});

test("the films' worlds and pictures: every world served, the models named", () => {
  for (const world of Object.keys(FILM_WORLDS)) assert.ok(existsSync(`public${FILM_WORLDS[world].data}`), world);
  assert.equal(worldPainting("sol-week", null).src, "/preview/town/sol-week-painting.jpg");
  assert.equal(worldPainting("sol-hall", null), null, "no painting yet: map mode");
  assert.deepEqual(worldPainting("sol-week", { format: "town-film-1/manifest/1", paintings: { "sol-week": { src: "/x.jpg", width: 2752, height: 1536 } } }), { src: "/x.jpg", aspect: 2752 / 1536 });
  assert.deepEqual(modelsOf(["sol-week", "sol-hall", "opus-week"]), ["GPT-6.1 Sol", "Claude Opus 5.5"]);
});
