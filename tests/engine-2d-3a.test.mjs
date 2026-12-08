// ENGINE_2D_3A: the ruler (a coordinate check), map things with their read-back ticks, the town layout, the kind map,
// «The look of this world»'s pure parts, the fresh coast campaign, and this stage's ledger. Synthetic records only; no
// browser, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { cropToPicture, parseRulerReply, rulerCrop, rulerRequest, rulerRows, rulerSummary, thingWords } from "../src/lib/live2d-gl/sketch-ruler.ts";
import { MAP_THINGS, mapThingOf, mapThingWords, thingBoxesGlsl, tickToCentre } from "../src/lib/live2d-gl/region-things.ts";
import { REGION_FRAGMENT } from "../src/lib/live2d-gl/region-shader.ts";
import { SCENE_THEMES } from "../src/lib/live2d-gl/themes.ts";
import { THEMES as BATTLE_THEMES } from "../src/lib/live2d/engine/battle-state.ts";
import { BUILDING_NOUNS, PLACE_KINDS, PLACE_KIND_WORDS, engineSceneState, placeKindOf, placeRoleOf } from "../src/lib/live2d/engine/scene-state.ts";
import { edgePoint, engineRegionState, townLayout, townRiverY } from "../src/lib/live2d/engine/region-state.ts";
import { LOOK_FIXTURE_WORDS, LOOK_SEEDS, lookPrompt, lookPromptPlain, lookWords } from "../src/lib/visual-frame/look.ts";
import { COAST, COAST_IDS, COAST_PLACES, coastPlacements, coastPois, coastPrep, coastRegionMap, coastSheet, coastSnapshot } from "../src/lib/ui/preview/coast-fixture.ts";
import { GREYWATER_IDS, greywaterPlacements, greywaterPrep, greywaterSnapshot } from "../src/lib/ui/preview/greywater-fixture.ts";

// ---- Part 1: the ruler ----

test("the ruler's crop is a square of 48 art pixels centred on the point, reaching past the picture at an edge", () => {
  const crop = rulerCrop({ x: 0.5, y: 0.5 }, 1280, 720);
  assert.deepEqual(crop, { left: 544, top: 264, side: 192 });
  const edge = rulerCrop({ x: 0.02, y: 0.98 }, 1280, 720);
  assert.ok(edge.left < 0 && edge.top + edge.side > 720, "padded, not shifted: the point stays the centre");
  const centre = cropToPicture(edge, 1280, 720, 0.5, 0.5);
  assert.ok(Math.abs(centre.x - 0.02) < 0.001 && Math.abs(centre.y - 0.98) < 0.001);
});

test("the ruler asks «is there a <outline word> <name>» per point, a way out in the sketch's own words, image numbers in order", () => {
  const things = [
    { key: "headframe", x: 0.3, y: 0.25, shape: "tower", label: "Headframe", description: "A timber headframe.", kind: "feature" },
    { key: "mine-mouth", x: 0.35, y: 0.25, shape: "arch", label: "Mine mouth", description: "Boarded.", kind: "entrance" },
    { key: "track", x: 0.6, y: 0.96, shape: null, label: "Track", description: "Down the beck.", kind: "exit" },
  ];
  assert.equal(thingWords(things[0]), "a tower — Headframe: A timber headframe.");
  assert.equal(thingWords(things[1]), "a arch — Mine mouth: Boarded.", "an outline word wins over the way-out words");
  assert.match(thingWords(things[2]), /^a way in or out \(a marker stone on a patch of path/);
  const request = rulerRequest({ place: "Greywater Mine", map: false, things });
  assert.deepEqual(request.keys, ["headframe", "mine-mouth", "track"]);
  assert.match(request.text, /^2 — headframe — a tower/m);
  assert.match(request.text, /^4 — track — a way in or out/m);
  assert.match(request.system, /the point is the crop's centre/);
  assert.match(request.system, /"other": only when a player pointing at the point would name a different kind of thing/);
});

test("the ruler's reply: yes / no / other per key; a missing key or an unknown answer is a loss; displacement from the crop", () => {
  const keys = ["a", "b", "c", "d"];
  const reply = `thinking… {"items":[{"key":"a","answer":"yes","saw":"a tower","cx":0.5,"cy":0.5},{"key":"b","answer":"other","saw":"a cart"},{"key":"c","answer":"maybe"}]}`;
  const items = parseRulerReply(reply, keys);
  assert.deepEqual(items.map((row) => row.answer), ["yes", "other", "no", "no"]);
  assert.equal(parseRulerReply("no json here", keys), null);
  const things = keys.map((key) => ({ key, x: 0.5, y: 0.5, shape: null, label: key, description: "" }));
  const shifted = parseRulerReply(`{"items":[{"key":"a","answer":"yes","cx":1,"cy":0.5}]}`, ["a"]);
  const rows = rulerRows(shifted, things.slice(0, 1), 1280, 720);
  assert.equal(rows[0].displacement, 7.5, "half a crop to the right = 96 px of 1280 = 7.5 %");
  const summary = rulerSummary(rulerRows(items, things, 1280, 720));
  assert.deepEqual({ found: summary.found, lost: summary.lost, other: summary.other, max: summary.max }, { found: 1, lost: 2, other: 1, max: 100 });
});

test("the ruler cleared 95 % on the bare sketches, twice, and every run is on record", () => {
  const results = JSON.parse(readFileSync("docs/runs/engine-2d-3a/ruler/results.json", "utf8"));
  const ids = ["mine", "village", "road", "inn", "hall", "region", "town-reach", "town-greywater", "region-plus"];
  for (const pass of ["r5", "r6"]) {
    const rows = ids.map((id) => results[`sketch-${id}-${pass}`]);
    const found = rows.reduce((sum, row) => sum + row.found, 0), n = rows.reduce((sum, row) => sum + row.n, 0);
    assert.ok(found / n >= 0.95, `${pass}: ${found}/${n}`);
  }
});

// ---- Part 2: map things, ticks, the town layout ----

test("every place kind has a map thing: unique codes, a shader branch, a box the tick reads back", () => {
  assert.deepEqual(Object.keys(MAP_THINGS).sort(), [...PLACE_KINDS].sort());
  const codes = Object.values(MAP_THINGS).map((row) => row.code).sort((a, b) => a - b);
  assert.deepEqual(codes, codes.map((_, i) => i), "codes 0 … n-1");
  for (const { code } of Object.values(MAP_THINGS)) if (code !== 5) assert.ok(REGION_FRAGMENT.includes(`if (t == ${code})`), `thing ${code} drawn`);
  assert.ok(REGION_FRAGMENT.includes(thingBoxesGlsl()), "the shader's boxes are the table's");
  assert.match(REGION_FRAGMENT, /uniform int uTicks;/);
  assert.match(REGION_FRAGMENT, /c = vec3\(1\.0, 0\.0, 1\.0\);/, "the tick is magenta");
  assert.ok(!/vec4 glyph\(/.test(REGION_FRAGMENT), "no glyph left");
  const [hx, hy] = mapThingOf("inn").box;
  assert.deepEqual(tickToCentre({ x: 100 - hx - 2, y: 50 - hy - 2 }, "inn"), { x: 100, y: 50 });
  assert.equal(mapThingWords("nonsense"), MAP_THINGS.other.words);
  assert.equal(mapThingOf(null), MAP_THINGS.other);
});

test("the sketch read-back found every thing from its tick alone, at 0 px, on all six maps drawn", () => {
  for (const file of ["docs/runs/engine-2d-3a/sketch/readback.json", "docs/runs/engine-2d-3a/coast/sketch/readback.json"]) {
    const rows = JSON.parse(readFileSync(file, "utf8"));
    for (const [id, row] of Object.entries(rows)) { assert.equal(row.found, row.of, `${id}: ${row.found}/${row.of}`); assert.equal(row.maxErrorPx, 0, id); }
  }
});

const px = (point) => ({ x: point.x * 320, y: point.y * 192 });
const fromSquare = (point) => Math.hypot(px(point).x - 160, px(point).y - 96);
test("the town layout: known places inside the built-up area at street nodes, 26 px apart, only gate/bridge/quay/mill at the rim", () => {
  const reach = engineRegionState({ snapshot: greywaterSnapshot("en"), placements: greywaterPlacements(), prep: greywaterPrep("en"), scale: "town", anchorId: GREYWATER_IDS.reach, language: "en" });
  const inside = reach.marks.filter((row) => !row.way);
  const rim = new Set(["The Drowned Lantern", "the Old Bridge"]); // «river-quay inn», «stone bridge»
  for (const mark of inside) assert.ok(fromSquare(mark) <= (rim.has(mark.name) ? 84 : 72), `${mark.name} at ${fromSquare(mark).toFixed(1)} px from the square`);
  const counting = inside.find((row) => row.name === "the Counting House");
  assert.ok(fromSquare(counting) <= 23, "«by the market square» sits at the square");
  const bridge = inside.find((row) => row.name === "the Old Bridge");
  assert.ok(Math.abs(bridge.y - townRiverY(GREYWATER_IDS.reach)) < 0.01, "the bridge on the river");
  const all = reach.marks;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = px(all[i]), b = px(all[j]);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 26 - 0.5, `${all[i].name} / ${all[j].name}`);
  }
  for (const way of all.filter((row) => row.way)) assert.ok(Math.abs(way.x - 0.5) > 0.40 || Math.abs(way.y - 0.5) > 0.40, "ways out at the edge");
  assert.deepEqual(edgePoint(1, 0), { x: 0.91, y: 0.5 });
  // a place the atlas placed keeps its spot
  const placed = [...greywaterPlacements(), { campaign_id: "x", location_id: GREYWATER_IDS.temple, level: "local", parent_location_id: GREYWATER_IDS.reach, x: 0.25, y: 0.75, revision: 2, updated_at: "" }];
  const kept = engineRegionState({ snapshot: greywaterSnapshot("en"), placements: placed, prep: greywaterPrep("en"), scale: "town", anchorId: GREYWATER_IDS.reach, language: "en" });
  const temple = kept.marks.find((row) => row.name === "the Tide Temple");
  assert.notDeepEqual([temple.x, temple.y], [inside.find((row) => row.name === "the Tide Temple").x, inside.find((row) => row.name === "the Tide Temple").y]);
  // pure: the same records give the same layout
  const words = (text) => new Set(text.split(" "));
  const one = townLayout([{ locationId: "a", words: words("by the market square") }, { locationId: "b", words: words("on the edge") }], [], "seed", false);
  assert.deepEqual(one, townLayout([{ locationId: "a", words: words("by the market square") }, { locationId: "b", words: words("on the edge") }], [], "seed", false));
});

// ---- Part 3: the kind map, the look, the fresh campaign ----

test("the kind map: 21 kinds, each with words, a scene theme and a map thing; the head noun first; unknown words → other", () => {
  assert.equal(PLACE_KINDS.length, 21);
  assert.deepEqual(Object.keys(PLACE_KIND_WORDS).sort(), PLACE_KINDS.filter((kind) => kind !== "other").sort());
  for (const kind of PLACE_KINDS) assert.ok(SCENE_THEMES[kind]?.ramps.length === 6, kind);
  const all = Object.values(PLACE_KIND_WORDS).flat();
  assert.equal(new Set(all).size, all.length, "no word in two kinds");
  for (const [role, kind] of [["harbour town", "town"], ["fishing village", "village"], ["forest road", "road"], ["sea cave", "cave"], ["smugglers' camp", "camp"],
    ["fish quay", "harbour"], ["fish market", "market"], ["lighthouse", "tower"], ["sea gate", "gate"], ["sea shrine", "temple"], ["old ford", "ford"],
    ["temple ruins", "ruin"], ["family farm", "farm"], ["old graveyard", "cemetery"], ["crypt", "dungeon"], ["pine wood", "forest"], ["стоянка охотников", "camp"]])
    assert.equal(placeKindOf(role), kind, role);
  assert.equal(placeKindOf("mine office"), "other", "a trade building is not the site its modifier names");
  assert.equal(placeKindOf("manor house"), "hall", "…but a building kind among the modifiers counts");
  assert.equal(placeKindOf("counting house"), "other");
  assert.equal(placeKindOf("boat slipway"), "other");
  assert.ok(BUILDING_NOUNS.includes("house") && BUILDING_NOUNS.includes("office"));
  assert.equal(placeKindOf(""), null);
  for (const field of ["ground", "cover", "difficult", "wall", "elevation"]) assert.equal(SCENE_THEMES.ford[field], BATTLE_THEMES.ford[field], `the ford's ${field} agrees with the battle map`);
  assert.ok(existsSync("docs/runs/engine-2d-3a/kind-map.md"));
});

test("the look of the world: the owner's words checked, the tested prompt (never «the words describe»), three seeds", () => {
  assert.equal(lookWords("  a grey   coast "), "a grey coast");
  assert.equal(lookWords("ab"), null);
  assert.equal(lookWords("x".repeat(601)), null);
  assert.equal(lookWords("a\u0007bell"), null);
  assert.equal(lookWords(42), null);
  const prompt = lookPrompt(LOOK_FIXTURE_WORDS);
  assert.ok(prompt.startsWith(`A hand-painted landscape of a fantasy role-playing world: ${LOOK_FIXTURE_WORDS}.`));
  assert.ok(!/words describe|owner describes|manner the words/.test(prompt), "the phrases FLUX.2 [pro]'s checker refused");
  assert.match(prompt, /No text, no letters, no labels, no signature/);
  assert.equal(lookPromptPlain("a coast"), "A hand-painted landscape: a coast.");
  assert.equal(LOOK_SEEDS.length, 3);
  for (const key of ["a", "b", "c"]) assert.ok(existsSync(`public/preview/live2d/coast/look-${key}.jpg`), key);
  const wizard = readFileSync("src/components/bootstrap/wizard.tsx", "utf8"), settings = readFileSync("src/components/registry/settings-screen.tsx", "utf8");
  // WIZARD_POLISH_1 item 4: the wizard keeps the look's draft (draft/onDraft)
  assert.match(wizard, /<LookOfWorld language=\{language\} campaignId=\{campaignId\} preview=\{!!preview\} draft=\{look\} onDraft=\{keepLook\} \/>/);
  assert.match(settings, /<LookOfWorld /);
  const route = readFileSync("src/app/api/visual-frame/route.ts", "utf8");
  assert.match(route, /case "pictures\.look\.candidates": return lookCandidates\(campaignId, input\);/);
  const server = readFileSync("src/lib/server/media/look.ts", "utf8");
  assert.match(server, /^import "server-only";/);
  assert.match(server, /process\.env\.FAL_KEY/);
  assert.ok(!readFileSync("src/components/bootstrap/look-step.tsx", "utf8").includes("FAL_KEY\")"), "no key read on the client");
});

test("the fresh coast campaign builds through the app's own builders: six scenes, a region of six, two towns laid out inside", () => {
  const snapshot = coastSnapshot("en"), board = { regionMaps: [coastRegionMap("en")] };
  for (const place of COAST_PLACES) {
    const state = engineSceneState({ snapshot, locationId: COAST_IDS[place], sheet: coastSheet(place, "en"), pois: coastPois(place, "en"), role: placeRoleOf(board, COAST_IDS[place]), picture: null, language: "en" });
    assert.ok(state && state.features.length >= 6, place);
    assert.equal(state.weather, COAST[place].weather);
    assert.ok(state.features.every((row) => row.x !== null), `${place}: every feature on screen`);
  }
  const region = engineRegionState({ snapshot, placements: coastPlacements(), prep: coastPrep("en"), scale: "region", anchorId: COAST_IDS.anchor, language: "en" });
  assert.deepEqual(region.marks.map((row) => row.placeKind).sort(), ["camp", "cave", "road", "tower", "town", "village"]);
  for (const anchor of [COAST_IDS.gullhaven, COAST_IDS.hollow]) {
    const town = engineRegionState({ snapshot, placements: coastPlacements(), prep: coastPrep("en"), scale: "town", anchorId: anchor, language: "en" });
    const inside = town.marks.filter((row) => !row.way);
    assert.ok(inside.length >= 4);
    for (const mark of inside) assert.ok(fromSquare(mark) <= 84, `${mark.name}: ${fromSquare(mark).toFixed(1)} px`);
  }
  const others = coastPrep("en").places.filter((row) => placeKindOf(row.role) === "other").map((row) => row.role);
  assert.deepEqual(others, ["harbourmaster's house", "net loft", "smokehouse", "boat slipway"], "the words the map has still to learn");
});

test("this stage's ledger: fal only, under the $13 guard, each model's licence line at its first call, NOTICE beside the pictures", () => {
  const rows = JSON.parse(readFileSync("docs/runs/engine-2d-3a-ledger.json", "utf8"));
  const total = Math.round(rows.reduce((sum, row) => sum + (row.usd ?? 0), 0) * 1e6) / 1e6;
  assert.ok(total <= 13, `${total}`);
  assert.equal(rows.at(-1).total, total);
  const seen = new Set();
  for (const row of rows) {
    assert.ok(/^(fal-ai|openrouter)\//.test(row.endpoint), row.endpoint);
    if (row.status === "correction") continue;
    if (!seen.has(row.endpoint)) { assert.ok(row.licence && row.licencePage, `${row.endpoint}: licence quoted at its first call`); seen.add(row.endpoint); }
  }
  assert.ok(!rows.some((row) => row.status === 402));
  for (const notice of ["docs/runs/engine-2d-3a/paint/NOTICE.md", "docs/runs/engine-2d-3a/coast/paint/NOTICE.md", "public/preview/live2d/coast/NOTICE.md"]) assert.ok(existsSync(notice), notice);
});
