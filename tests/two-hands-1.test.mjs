// TWO_HANDS_1: the play surface's pure parts — a click is a sentence (intent-sentence), the place lifecycle with
// look-ahead (lifecycle), the walk's path and arrival rule (walk), the repaint rule. Synthetic records only; no browser,
// no network.
import test from "node:test";
import assert from "node:assert/strict";
import { intentSentence, onlyVerb, thingOfIntent, verbsFor, VERB_WORDS, VERBS } from "../src/lib/live2d/engine/intent-sentence.ts";
import { acceptIntent } from "../src/lib/live2d/engine/bridge.ts";
import { engineSceneState, placeRoleOf } from "../src/lib/live2d/engine/scene-state.ts";
import { engineRegionState } from "../src/lib/live2d/engine/region-state.ts";
import { COAST_IDS, coastPlacements, coastPois, coastPrep, coastRegionMap, coastSheet, coastSnapshot } from "../src/lib/ui/preview/coast-fixture.ts";

// ---- Part 1: click = sentence ----

test("each kind of thing offers only the verbs that fit it, in the row's order", () => {
  assert.deepEqual(verbsFor({ kind: "person", label: "the hostess" }), ["look", "talk", "go"]);
  assert.deepEqual(verbsFor({ kind: "object", label: "the lantern" }), ["look", "take", "use"]);
  assert.deepEqual(verbsFor({ kind: "feature", label: "the hearth", shape: "hearth" }), ["look", "use"]);
  assert.deepEqual(verbsFor({ kind: "feature", label: "the cellar stairs", shape: "stairs" }), ["look", "use", "go"]);
  assert.deepEqual(verbsFor({ kind: "exit", label: "the back gate" }), ["look", "go"]);
  assert.deepEqual(verbsFor({ kind: "mark", label: "the Cairn" }), ["go"]);
  for (const kind of ["person", "object", "feature", "exit", "lead", "mark", "way"]) {
    const verbs = verbsFor({ kind, label: "x" });
    assert.deepEqual(verbs, VERBS.filter((verb) => verbs.includes(verb)), `${kind}: the row keeps look · take · use · talk · go`);
  }
  assert.equal(onlyVerb({ kind: "mark", label: "the Cairn" }), "go");
  assert.equal(onlyVerb({ kind: "object", label: "the lantern" }), null);
  assert.deepEqual(Object.keys(VERB_WORDS.ru), Object.keys(VERB_WORDS.en));
});

test("thing + verb → the sentence in the campaign's language; talk waits for the player's words", () => {
  const hostess = { kind: "person", label: "the hostess", intent: "I approach the hostess." };
  assert.deepEqual(intentSentence(hostess, "talk", "en"), { text: "I talk to the hostess: ", half: true });
  assert.deepEqual(intentSentence(hostess, "go", "en"), { text: "I approach the hostess.", half: false }, "go keeps the hotspot's own legal words");
  assert.deepEqual(intentSentence({ kind: "object", label: "the lantern" }, "take", "en"), { text: "I take the lantern.", half: false });
  assert.deepEqual(intentSentence({ kind: "object", label: "the lantern." }, "use", "en"), { text: "I use the lantern.", half: false }, "no doubled full stop");
  assert.deepEqual(intentSentence({ kind: "mark", label: "the Cairn", intent: "We go to the Cairn." }, "go", "en"), { text: "We go to the Cairn.", half: false });
  assert.equal(intentSentence({ kind: "mark", label: "the Cairn" }, "go", "en").text, "We go to the Cairn.");
  assert.equal(intentSentence({ kind: "object", label: "the chest", intent: "I examine the chest." }, "look", "en").text, "I examine the chest.");
  assert.equal(intentSentence({ kind: "person", label: "the hostess", intent: "I approach the hostess." }, "look", "en").text, "I look at the hostess.");
  // Russian: no declined name (the label stays as written)
  assert.deepEqual(intentSentence({ kind: "person", label: "хозяйка" }, "talk", "ru"), { text: "Хозяйка, — говорю я. — ", half: true });
  assert.equal(intentSentence({ kind: "object", label: "фонарь" }, "take", "ru").text, "Беру: фонарь.");
  assert.equal(intentSentence({ kind: "object", label: "фонарь" }, "use", "ru").text, "Использую: фонарь.");
  assert.equal(intentSentence({ kind: "person", label: "хозяйка" }, "look", "ru").text, "Осматриваю: хозяйка.");
  assert.equal(intentSentence({ kind: "mark", label: "Курган" }, "go", "ru").text, "Идём в Курган.");
  assert.equal(intentSentence({ kind: "feature", label: "лестница" }, "go", "ru").text, "Иду: лестница.");
});

test("a click on the surface finds its thing only through the state's own legal intents (the bridge's rule)", () => {
  const snapshot = coastSnapshot("en");
  const board = { regionMaps: [coastRegionMap("en")] };
  const scene = engineSceneState({ snapshot, locationId: COAST_IDS.gullhaven, sheet: coastSheet("gullhaven", "en"), pois: coastPois("gullhaven", "en"),
    role: placeRoleOf(board, COAST_IDS.gullhaven), language: "en" });
  const stall = scene.hotspots.find((row) => row.key === "fish-stall");
  assert.equal(acceptIntent(scene, { key: scene.key, text: stall.intent }), stall.intent);
  const thing = thingOfIntent(scene, stall.intent);
  assert.deepEqual(thing, { kind: "object", label: "Fish stall", shape: "counter", intent: "I examine Fish stall." });
  assert.equal(intentSentence(thing, "take", "en").text, "I take Fish stall.");
  const gate = scene.hotspots.find((row) => row.key === "sea-gate");
  assert.equal(thingOfIntent(scene, gate.intent).kind, "exit");
  assert.equal(thingOfIntent(scene, "I examine something invented."), null);
  const region = engineRegionState({ snapshot, placements: coastPlacements(), prep: coastPrep("en"), scale: "region", anchorId: COAST_IDS.anchor, language: "en" });
  const mark = region.marks.find((row) => row.locationId === COAST_IDS.hollow);
  const markThing = thingOfIntent(region, mark.intent);
  assert.equal(markThing.kind, "mark");
  assert.equal(intentSentence(markThing, onlyVerb(markThing), "en").text, "We go to Brine Hollow.");
});

// ---- Part 2: the place lifecycle with look-ahead ----
import { lifecycleKey, lookAheadTargets, nextStep, placePaintPrompt, placeStage, sheetLayout, startNow, whereWords } from "../src/lib/live2d/engine/lifecycle.ts";
import { edgeOf } from "../src/lib/live2d-gl/scene-compose.ts";

test("a place's stage is read from its records: unvisited → prepared → sketched → painted → visited → changed", () => {
  const sheetPoi = [{ source: "sheet", x: 0.4, y: 0.6 }];
  assert.equal(placeStage({ status: "known", scene: null, pois: [] }).stage, "unvisited");
  assert.deepEqual(placeStage({ status: "known", scene: { revision: 1, status: "draft", pictureId: null }, pois: [] }), { stage: "prepared", revision: 1, painting: "none" });
  assert.deepEqual(placeStage({ status: "known", scene: { revision: 1, status: "draft", pictureId: null }, pois: sheetPoi }), { stage: "sketched", revision: 1, painting: "none" }, "quiet: sketched, no painting asked");
  assert.deepEqual(placeStage({ status: "known", scene: { revision: 1, status: "drawing", pictureId: null }, pois: sheetPoi }), { stage: "sketched", revision: 1, painting: "asked" });
  assert.deepEqual(placeStage({ status: "known", scene: { revision: 1, status: "failed", pictureId: null }, pois: sheetPoi }), { stage: "sketched", revision: 1, painting: "failed" }, "a failed painting leaves a sketch");
  assert.deepEqual(placeStage({ status: "known", scene: { revision: 1, status: "checked", pictureId: "p" }, pois: sheetPoi }), { stage: "painted", revision: 1, painting: "ready" });
  assert.equal(placeStage({ status: "visited", scene: { revision: 1, status: "checked", pictureId: "p" }, pois: sheetPoi }).stage, "visited");
  assert.deepEqual(placeStage({ status: "visited", scene: { revision: 2, status: "draft", pictureId: "p" }, pois: sheetPoi }), { stage: "changed", revision: 2, painting: "ready" }, "the sheet moved on after its painting");
  assert.equal(placeStage({ status: "known", scene: { revision: 1, status: "draft", pictureId: null }, pois: [{ source: "locator", x: 0.1, y: 0.1 }] }).stage, "prepared", "only the sketch's own hotspots mark it sketched");
});

test("each stage has one next step; a failed or quiet place is never asked again; nothing is painted twice for a revision", () => {
  const step = (records, quiet = false) => nextStep(placeStage(records), quiet);
  assert.equal(step({ status: "known", scene: null, pois: [] }), "sheet");
  assert.equal(step({ status: "known", scene: { revision: 1, status: "draft", pictureId: null }, pois: [] }), "sketch");
  assert.equal(step({ status: "known", scene: { revision: 1, status: "draft", pictureId: null }, pois: [{ source: "sheet", x: 0.5, y: 0.5 }] }), "sketch", "sketched without a painting: ask for it");
  assert.equal(step({ status: "known", scene: { revision: 1, status: "draft", pictureId: null }, pois: [{ source: "sheet", x: 0.5, y: 0.5 }] }, true), "none", "quiet: sketch only");
  assert.equal(step({ status: "known", scene: { revision: 1, status: "drawing", pictureId: null }, pois: [] }), "wait");
  assert.equal(step({ status: "known", scene: { revision: 1, status: "failed", pictureId: null }, pois: [{ source: "sheet", x: 0.5, y: 0.5 }] }), "none");
  assert.equal(step({ status: "known", scene: { revision: 1, status: "checked", pictureId: "p" }, pois: [] }), "none");
  assert.equal(step({ status: "visited", scene: { revision: 3, status: "draft", pictureId: "p" }, pois: [] }), "settle");
  assert.equal(lifecycleKey("c", "l", 3), "c:l:r3");
  assert.notEqual(lifecycleKey("c", "l", 3), lifecycleKey("c", "l", 4));
});

test("look-ahead: the destination, the places inside it and its route neighbours first; a town entered — its known places; never a rumour", () => {
  const places = [
    { id: "region", status: "visited", parentId: null },
    { id: "haven", status: "visited", parentId: "region" }, { id: "road", status: "known", parentId: "region" }, { id: "hollow", status: "known", parentId: "region" },
    { id: "cave", status: "rumored", parentId: "region" }, { id: "watch", status: "known", parentId: "region" },
    { id: "quay", status: "known", parentId: "haven" }, { id: "inn", status: "visited", parentId: "haven" },
    { id: "loft", status: "known", parentId: "hollow" },
  ];
  const routes = [{ from: "haven", to: "road" }, { from: "road", to: "hollow" }, { from: "hollow", to: "cave" }, { from: "haven", to: "watch" }];
  assert.deepEqual(lookAheadTargets({ places, routes, at: "haven", toward: "hollow" }), ["hollow", "loft", "road"], "heading to the hollow: it, its places, its neighbours (the cave is a rumour)");
  assert.deepEqual(lookAheadTargets({ places, routes, at: "haven", toward: null }), ["haven", "quay", "inn", "road", "watch", "hollow"]);
  assert.deepEqual(lookAheadTargets({ places, routes, at: "inn", toward: null }), ["inn", "haven", "quay"], "inside a town: the place and its neighbours under the same roof");
  assert.equal(lookAheadTargets({ places, routes, at: "haven", toward: null, cap: 2 }).length, 2);
  assert.deepEqual(lookAheadTargets({ places, routes, at: null, toward: null }), []);
});

test("the queue: at most three in flight, nearest first, and nothing new while the DM's turn is open", () => {
  assert.deepEqual(startNow(["a", "b", "c", "d"], [], false), ["a", "b", "c"]);
  assert.deepEqual(startNow(["a", "b", "c", "d"], ["x", "y"], false), ["a"]);
  assert.deepEqual(startNow(["a", "b"], ["a"], false), ["b"], "a place in flight is not asked twice");
  assert.deepEqual(startNow(["a", "b"], [], true), [], "the turn first");
  assert.deepEqual(startNow(["a"], ["x", "y", "z"], false), []);
});

test("the sheet's first layout: ways out on the edges, features along the back, objects on the floor; deterministic", () => {
  const sheet = { features: [
    { key: "door", kind: "entrance" }, { key: "gate", kind: "exit" }, { key: "lane", kind: "exit" }, { key: "steps", kind: "exit" },
    { key: "hearth", kind: "feature" }, { key: "bar", kind: "feature" },
    { key: "lamp", kind: "object" }, { key: "chest", kind: "object" }, { key: "barrel", kind: "object" },
  ], people: [] };
  const at = sheetLayout(sheet, [{ key: "person-hostess", at: "bar" }, { key: "person-guard", at: null }]);
  assert.deepEqual(["door", "gate", "lane", "steps"].map((key) => edgeOf(at[key].x, at[key].y)), ["back", "left", "right", "front"]);
  assert.ok(at.hearth.y === 0.42 && at.bar.y === 0.42 && at.hearth.x < at.bar.x);
  assert.ok(["lamp", "chest", "barrel"].every((key) => at[key].y >= 0.6));
  assert.equal(at["person-hostess"], undefined, "a person at a feature stands where the composer puts them");
  assert.ok(at["person-guard"].y === 0.72);
  assert.deepEqual(sheetLayout(sheet, [{ key: "person-guard", at: null }]), sheetLayout(sheet, [{ key: "person-guard", at: null }]));
  assert.ok(Object.values(at).every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1));
});

test("the painter's prompt is ENGINE_2D_3A's obedience prompt from the sheet: things with their places in words, nothing moves, no figures", () => {
  const sheet = coastSheet("gullhaven", "en");
  const positions = { "sea-gate": { x: 0.18, y: 0.26 }, "fish-stall": { x: 0.46, y: 0.55 } };
  const prompt = placePaintPrompt({ placeName: "Gullhaven", sheet, positions, styleWords: "grey watercolour", hasStyleImage: true });
  assert.match(prompt, /^Paint over the first image\./);
  assert.match(prompt, /in the style of the second image \(grey watercolour\)/);
  assert.match(prompt, /Sea Gate \(The arch to the Fish Quay\) — left, back/);
  assert.match(prompt, /Fish stall \(Cod and herring on ice\) — middle, middle/);
  assert.doesNotMatch(prompt, /Salt barrels/, "only the things the sketch placed");
  assert.match(prompt, /Nothing moves, nothing is added, nothing is removed\./);
  assert.match(prompt, /Must not show: a ship against the wall; cannons\./);
  assert.match(prompt, /No people, no figures, no text/);
  assert.match(prompt, /weather: overcast/);
  assert.equal(whereWords({ x: 0.9, y: 0.9 }), "right, front");
  assert.doesNotMatch(placePaintPrompt({ placeName: "x", sheet, positions, styleWords: "ink", hasStyleImage: false }), /second image/);
});

// ---- Part 3: the walk ----
import { battleCellAt, battleWalkCells, gridPath, refuseWalk, regionTravel, startWalk, townTravel, walkAt, walkDuration, walkShare, WALK_MS } from "../src/lib/live2d/engine/walk.ts";

test("the walk's speed is by scale: a route in 3 s whatever its days, a town in 1.5 s, a quarter second a cell; reduced motion: a cut", () => {
  assert.equal(walkDuration("region"), 3000);
  assert.equal(walkDuration("town"), 1500);
  assert.equal(walkDuration("battle", 5), 1000, "five cells: four steps");
  assert.equal(walkDuration("region", 0, true), 0);
  assert.deepEqual(WALK_MS, { region: 3000, town: 1500, cell: 250 });
  const cut = startWalk({ scale: "region", from: "a", to: "b", now: 0, reducedMotion: true });
  assert.deepEqual(walkAt(cut, 0, "arrived"), { share: 1, phase: "arrived", idle: 0 }, "reduced motion: the figure is where the record puts it");
  assert.equal(walkShare({ startedAt: 0, durationMs: 1000 }, 500), 0.5);
  assert.ok(walkShare({ startedAt: 0, durationMs: 1000 }, 250) < 0.25, "eased: a slow start");
});

test("arrival is when the record says so: the turn first → the walk finishes, then the place opens; the walk first → it waits at the mark", () => {
  const walk = startWalk({ scale: "region", from: "haven", to: "hollow", now: 1000 });
  assert.equal(walkAt(walk, 2000, "arrived").phase, "walking", "the record arrived early: the figure still finishes its walk");
  assert.equal(walkAt(walk, 4000, "arrived").phase, "arrived", "then the place opens");
  const waiting = walkAt(walk, 4500, "pending");
  assert.equal(waiting.phase, "waiting", "the walk ended first: it waits at the mark");
  assert.equal(waiting.share, 1);
  assert.ok(waiting.idle >= 0 && waiting.idle <= 1, "with a small idle");
  assert.equal(walkAt(walk, 9000, "arrived").phase, "arrived");
});

test("a refused move walks the figure back from where it was, as long as it had walked", () => {
  const walk = startWalk({ scale: "region", from: "haven", to: "hollow", now: 0 });
  const back = refuseWalk(walk, 1500);
  assert.equal(back.back.from, 0.5);
  assert.equal(refuseWalk(back, 2500), back, "refused once");
  const mid = walkAt(back, 2250, "refused");
  assert.equal(mid.phase, "returning");
  assert.ok(mid.share > 0 && mid.share < 0.5);
  assert.deepEqual(walkAt(back, 3000, "refused"), { share: 0, phase: "back", idle: 0 });
});

test("the figure's path: the route's own bend (region), via the square (town), the shortest legal cells (battle)", () => {
  const region = startWalk({ scale: "region", from: "haven", to: "hollow", now: 0 });
  assert.deepEqual(regionTravel(region, 0.4), { fromId: "haven", toId: "hollow", progress: 0.4 });
  const town = startWalk({ scale: "town", from: "inn", to: "quay", now: 0 });
  assert.deepEqual(townTravel(town, 0.25, "haven"), { fromId: "haven", toId: "inn", progress: 0.5 }, "first leg: from the inn back to the square");
  assert.deepEqual(townTravel(town, 0.75, "haven"), { fromId: "haven", toId: "quay", progress: 0.5 }, "second leg: from the square out to the quay");
  assert.deepEqual(townTravel(startWalk({ scale: "town", from: "haven", to: "quay", now: 0 }), 0.3, "haven"), { fromId: "haven", toId: "quay", progress: 0.3 });
  assert.deepEqual(townTravel(startWalk({ scale: "town", from: "quay", to: "haven", now: 0 }), 0.3, "haven"), { fromId: "haven", toId: "quay", progress: 0.7 });
  // a wall across the middle with a gap at the bottom
  const wall = new Set(["3,0", "3,1", "3,2", "3,3"]);
  const path = gridPath({ cols: 7, rows: 5 }, (x, y) => wall.has(`${x},${y}`), { x: 1, y: 1 }, { x: 5, y: 1 });
  assert.ok(path && path.every((cell) => !wall.has(`${cell.x},${cell.y}`)), "never through a wall");
  assert.ok(path.some((cell) => cell.x === 3 && cell.y === 4), "round it, through the gap");
  assert.deepEqual(path[0], { x: 1, y: 1 });
  assert.deepEqual(path.at(-1), { x: 5, y: 1 });
  assert.ok(path.slice(1).every((cell, i) => Math.max(Math.abs(cell.x - path[i].x), Math.abs(cell.y - path[i].y)) === 1), "one cell a step");
  assert.equal(gridPath({ cols: 3, rows: 3 }, (x) => x === 1, { x: 0, y: 1 }, { x: 2, y: 1 }), null, "no way through");
  const state = { grid: { cols: 6, rows: 3, feetPerCell: 5 }, features: [{ key: "w", kind: "wall", label: "wall", cells: [[2, 0], [2, 1]], cover: null, heightFeet: null }],
    tokens: [{ id: "hero", x: 0, y: 0 }, { id: "foe", x: 3, y: 2 }] };
  const cells = battleWalkCells(state, "hero", { x: 0, y: 0 }, { x: 4, y: 0 });
  assert.ok(cells.every((cell) => !(cell.x === 2 && cell.y < 2) && !(cell.x === 3 && cell.y === 2)), "round the wall and the other token");
  assert.deepEqual(battleCellAt(cells, 0), cells[0]);
  assert.deepEqual(battleCellAt(cells, 1), cells.at(-1));
});
