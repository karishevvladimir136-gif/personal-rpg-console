// MERGE_PLAY_2 — the pipeline worker's pure parts: the painter by task and its fallback (a1), the prompts with the
// palette words and the depth line (a1, a4.3), the k-means palette and the reference stats (a4.1, a4.3), the palette card,
// the maps in the lifecycle — stages, keys, look-ahead order (a6), the side colours (owner decision 3), and the state
// builders of contract 5. Synthetic pixels and the coast fixture only; no browser, no network, no paid call.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { PAINT_VIEW, PLACE_PAINTERS, painterOfModel, paintersFor, paintersForPatch } from "../src/lib/visual-frame/place-painters.ts";
import { colourName, contrastRatio, hsvOf, hueDistance, kmeansPalette, paletteMood, paletteWords, parsePalette, referenceStats, rgbOfHex, sideColorsOf, SIDE_GROUND } from "../src/lib/visual-frame/palette.ts";
import { decodePaletteCard, encodePaletteCard } from "../src/lib/visual-frame/palette-card.ts";
import { lookMapPrompt, styleMapPath, stylePalettePath } from "../src/lib/visual-frame/look.ts";
import { depthLine, FLAT_LINE, HOUSE_WORDS, MAP_DETAIL_PROMPT, mapKey, mapLookAhead, mapNextStep, mapPaintPrompt, mapPictureId, mapRefKey, mapStage, placePaintPrompt, queueOrder, startNow, WAY_OUT_THING } from "../src/lib/live2d/engine/lifecycle.ts";
import { isUuid } from "../src/lib/persistence/validation.ts";
import { COAST_IDS, coastPlacements, coastPois, coastRegionMap, coastSheet, coastSnapshot } from "../src/lib/ui/preview/coast-fixture.ts";

// The surface's builders import with the app's «@/» alias and without extensions: resolve both to src/*.ts here.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const asTs = (file) => [file, `${file}.ts`, path.join(file, "index.ts")].find((row) => existsSync(row) && statSync(row).isFile());
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) { const file = asTs(path.join(SRC, specifier.slice(2))); if (file) return next(pathToFileURL(file).href, context); }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !path.extname(specifier)) {
      const file = asTs(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
      if (file) return next(pathToFileURL(file).href, context);
    }
    return next(specifier, context);
  },
});
const surface = await import("../src/components/play-surface/surface-states.ts");

// ---- a1: the painter by task ----

test("the painter by task: Seedream first everywhere (MERGE_ROUND_2 decision 11, in place of Nano from above and Sunburst at eye level); Sunburst the fallback; a missing key drops a painter", () => {
  const both = { fal: true, openai: true };
  assert.deepEqual(paintersFor(PAINT_VIEW.region, both), ["seedream", "sunburst"]);
  assert.deepEqual(paintersFor(PAINT_VIEW.town, both), ["seedream", "sunburst"]);
  assert.deepEqual(paintersFor(PAINT_VIEW.battle, both), ["seedream", "sunburst"]);
  assert.deepEqual(paintersFor(PAINT_VIEW.scene, both), ["seedream", "sunburst"]);
  assert.deepEqual(paintersFor("eye", { fal: true, openai: false }), ["seedream"], "no OpenAI key: Seedream alone");
  assert.deepEqual(paintersFor("above", { fal: false, openai: true }), ["sunburst"], "no fal key: Sunburst paints the maps");
  assert.deepEqual(paintersFor("eye", { fal: false, openai: true }), ["sunburst"], "no fal key: Sunburst paints the scenes");
  assert.deepEqual(paintersFor("above", { fal: false, openai: false }), [], "no key: no painting (the (b) render stays)");
  assert.equal(PLACE_PAINTERS.sunburst.model, "gpt-image-2.5-sunburst");
  assert.equal(PLACE_PAINTERS.seedream.model, "bytedance/seedream/v5.5/text-to-image");
  assert.equal(PLACE_PAINTERS.seedream.endpoint, "bytedance/seedream/v5.5/edit");
  assert.deepEqual([PLACE_PAINTERS.sunburst.width, PLACE_PAINTERS.sunburst.height, PLACE_PAINTERS.sunburst.quality], [1536, 864, "high"], "3C's size and quality");
  // the row's model names the painter that made it; a Nano Banana Pro painting (before decision 11) reads as fal's
  assert.equal(painterOfModel("gpt-image-2.5-sunburst"), "sunburst");
  assert.equal(painterOfModel("bytedance/seedream/v5.5/text-to-image"), "seedream");
  assert.equal(painterOfModel("fal-ai/nano-banana-pro"), "seedream");
  assert.equal(painterOfModel("fal-ai/flux-2-pro"), null);
  // a patch goes to the painting's own painter first
  assert.deepEqual(paintersForPatch("bytedance/seedream/v5.5/text-to-image", "eye", both), ["seedream", "sunburst"]);
  assert.deepEqual(paintersForPatch("fal-ai/nano-banana-pro", "eye", both), ["seedream", "sunburst"]);
  assert.deepEqual(paintersForPatch("gpt-image-2.5-sunburst", "eye", both), ["sunburst", "seedream"]);
  assert.deepEqual(paintersForPatch(null, "eye", both), ["seedream", "sunburst"], "unknown make: by the view");
  assert.deepEqual(paintersForPatch("bytedance/seedream/v5.5/text-to-image", "eye", { fal: false, openai: true }), ["sunburst"]);
});

// ---- a1 + a4.3: the prompts ----

const MUTED = [{ hex: "#5b6670", share: 0.3 }, { hex: "#3c4247", share: 0.2 }, { hex: "#8a8f8c", share: 0.15 }, { hex: "#6e6a5c", share: 0.12 },
  { hex: "#a5a9a6", share: 0.1 }, { hex: "#2a2d2f", share: 0.06 }, { hex: "#7d7462", share: 0.04 }, { hex: "#4f5a52", share: 0.03 }];
const VIVID = [{ hex: "#d4472a", share: 0.3 }, { hex: "#e8a33c", share: 0.25 }, { hex: "#f2d27a", share: 0.2 }, { hex: "#8a3b1e", share: 0.15 }, { hex: "#c06a2f", share: 0.1 }];

test("the scene prompt: Sunburst gets 3C Way B's depth line, Nano the flat line; both carry the palette words beside the look words", () => {
  const sheet = coastSheet("gullhaven", "en");
  const positions = { "sea-gate": { x: 0.18, y: 0.26 }, "fish-stall": { x: 0.46, y: 0.55 } };
  const palette = paletteWords(MUTED);
  const eye = placePaintPrompt({ placeName: "Gullhaven", sheet, positions, styleWords: "grey watercolour", hasStyleImage: true, depth: true, palette });
  const flat = placePaintPrompt({ placeName: "Gullhaven", sheet, positions, styleWords: "grey watercolour", hasStyleImage: true, depth: false, palette });
  assert.ok(eye.includes(depthLine(sheet.light)), "the depth line, with the sheet's light");
  assert.match(eye, /The camera at eye level, a three-quarter view; depth and perspective; the light from the sources in the sketch \(.+\); every thing stays where the sketch puts it\./);
  assert.ok(!eye.includes(FLAT_LINE));
  assert.ok(flat.includes(FLAT_LINE) && !flat.includes("three-quarter view"));
  for (const prompt of [eye, flat]) {
    assert.ok(prompt.includes(palette), "the palette words");
    assert.match(prompt, /in the style of the second image \(grey watercolour\)\.\nOnly this palette: /, "right after the look words");
    assert.match(prompt, /Nothing moves, nothing is added, nothing is removed\./);
  }
  // without a palette the prompt is ENGINE_2D_3A's / TWO_HANDS_1's as it was
  const plain = placePaintPrompt({ placeName: "Gullhaven", sheet, positions, styleWords: "grey watercolour", hasStyleImage: true });
  assert.ok(plain.includes(FLAT_LINE) && !plain.includes("Only this palette"));
});

test("the map prompt: bird's-eye, the legend, the house words in towns, a signpost for a way out, the map twin as the style, the palette words", () => {
  const palette = paletteWords(MUTED);
  const town = mapPaintPrompt({ scale: "town", water: "coast", styleImage: "map", styleWords: "old travel book plates", palette, marks: [
    { thing: "an inn: one large house under a big roof with a fenced yard beside it", look: "low tarred timber", x: 0.5, y: 0.5 },
    { thing: WAY_OUT_THING, look: null, x: 0.97, y: 0.5 }] });
  assert.match(town, /^Paint over the first image\. It is a flat sketch of a town's map .* seen from straight above like a map/);
  assert.ok(town.includes(HOUSE_WORDS));
  assert.match(town, /the blue water along the bottom is the sea with a pale strip of shore/, "a coast town's legend");
  assert.match(town, /an inn: .* \(low tarred timber\) — middle centre; a wooden signpost where the road leaves the map — middle right\./);
  assert.match(town, /in the style of the second image, a painted map of this same world \(old travel book plates\)/);
  assert.ok(town.includes(palette));
  assert.match(town, /do not zoom in, crop or widen the town/);
  const region = mapPaintPrompt({ scale: "region", water: null, styleImage: "landscape", styleWords: "ink", marks: [] });
  assert.ok(!region.includes(HOUSE_WORDS) && !region.includes("river;"), "a region without a river names none");
  assert.match(region, /in the style of the second image \(ink\)/);
  assert.ok(!region.includes("Only this palette"), "no palette: no palette line");
  assert.match(MAP_DETAIL_PROMPT, /Add detail inside the lines/);
  assert.match(MAP_DETAIL_PROMPT, /Move nothing/);
  // a4.2: the twin's words carry the look words and the palette; it lives beside the style picture
  const twin = lookMapPrompt("a cold northern coast", palette);
  assert.match(twin, /a cold northern coast/);
  assert.match(twin, /seen from straight above, as a painted map/);
  assert.ok(twin.includes(palette));
  assert.equal(styleMapPath("abc"), "styles/abc/map.jpg");
  assert.equal(stylePalettePath("abc"), "styles/abc/palette.png");
});

// ---- a4.1 / a4.3: the palette and the stats ----

/** A synthetic picture: four blocks of colour with a deterministic grain (an LCG), RGBA. */
function blocks(width, height, colours, grain = 12) {
  const out = new Uint8ClampedArray(width * height * 4);
  let seed = 1234567;
  const rand = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) / 65536; };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = colours[(x < width / 2 ? 0 : 1) + (y < height / 2 ? 0 : 2)];
    const o = (y * width + x) * 4;
    for (let k = 0; k < 3; k++) out[o + k] = c[k] + Math.round((rand() - 0.5) * grain);
    out[o + 3] = 255;
  }
  return out;
}

test("the k-means palette is deterministic: the same pixels give the same eight swatches, sorted by share, summing to one", () => {
  const colours = [[60, 70, 80], [150, 140, 110], [30, 34, 36], [200, 205, 200]];
  const pixels = blocks(320, 180, colours);
  const first = kmeansPalette(pixels, 320, 180), second = kmeansPalette(pixels, 320, 180), copy = kmeansPalette(new Uint8Array(pixels), 320, 180);
  assert.deepEqual(first, second);
  assert.deepEqual(first, copy, "the same numbers from a copy of the pixels");
  assert.ok(first.length >= 4 && first.length <= 8);
  assert.ok(Math.abs(first.reduce((sum, row) => sum + row.share, 0) - 1) < 0.01);
  for (let i = 1; i < first.length; i++) assert.ok(first[i - 1].share >= first[i].share, "sorted by share");
  assert.deepEqual(parsePalette(first), first, "a palette the server accepts as posted");
  // every block colour is near a swatch
  for (const colour of colours) {
    const nearest = Math.min(...first.map((row) => { const rgb = rgbOfHex(row.hex); return Math.hypot(rgb[0] - colour[0], rgb[1] - colour[1], rgb[2] - colour[2]); }));
    assert.ok(nearest < 20, `block ${colour} found (${nearest.toFixed(1)})`);
  }
  // a flat picture: one swatch
  assert.equal(kmeansPalette(blocks(64, 64, [[90, 90, 90], [90, 90, 90], [90, 90, 90], [90, 90, 90]], 0), 64, 64).length, 1);
  assert.deepEqual(kmeansPalette(new Uint8ClampedArray(0), 0, 0), []);
});

test("the reference stats are the mean HSV saturation and value (contract 1's numbers)", () => {
  const pixels = blocks(10, 10, [[255, 0, 0], [255, 255, 255], [0, 0, 0], [128, 128, 64]], 0);
  const stats = referenceStats(pixels, 10, 10);
  // red: s 1 v 1; white: s 0 v 1; black: s 0 v 0; olive: s 0.5 v 0.502 → mean s 0.375, v ≈ 0.6255
  assert.equal(stats.saturation, 0.375);
  assert.equal(stats.value, 0.625);
  assert.deepEqual(hsvOf(0, 255, 0), { h: 120, s: 1, v: 1 });
});

test("the palette words: colours named with their hex, the mood read from the swatches, the bright families it lacks", () => {
  const muted = paletteWords(MUTED);
  assert.match(muted, /^Only this palette: /);
  for (const row of MUTED) assert.ok(muted.includes(`(${row.hex})`));
  const mood = paletteMood(MUTED);
  assert.ok(mood.mood.includes("muted") && mood.mood.includes("overcast"), JSON.stringify(mood));
  assert.deepEqual(mood.never, ["no bright greens", "no bright blues", "no bright reds"]);
  const vivid = paletteMood(VIVID);
  assert.ok(vivid.mood.includes("rich") && vivid.mood.includes("warm") && vivid.mood.includes("sunlit"), JSON.stringify(vivid));
  assert.ok(!vivid.mood.includes("overcast") && !vivid.never.includes("no bright reds"), "a palette with a bright red does not forbid reds");
  assert.ok(vivid.never.includes("no bright greens"));
  const green = paletteMood([{ hex: "#2f9e44", share: 0.5 }, { hex: "#556070", share: 0.5 }]);
  assert.ok(!green.never.includes("no bright greens"));
  assert.equal(paletteWords(null), "");
  assert.equal(colourName("#2b2b2b"), "charcoal");
  assert.equal(colourName("#2a2d2f"), "cool charcoal");
  assert.equal(colourName("#d4472a"), "light vivid red");
  assert.equal(colourName("#b5562f"), "vivid rust");
  assert.match(colourName("#5b6670"), /grey|blue/);
});

test("the palette card keeps the swatches and the stats losslessly in a small PNG, and refuses anything else", () => {
  const card = encodePaletteCard(MUTED, { saturation: 0.183, value: 0.412 });
  assert.deepEqual([...card.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "a PNG");
  assert.deepEqual(decodePaletteCard(card), { palette: MUTED, saturation: 0.183, value: 0.412 });
  const broken = card.slice(); broken[40] ^= 0xff;
  assert.equal(decodePaletteCard(broken), null, "a bad checksum");
  assert.equal(decodePaletteCard(new Uint8Array([1, 2, 3])), null);
  const two = encodePaletteCard(VIVID.slice(0, 2), { saturation: 1, value: 0 });
  assert.deepEqual(decodePaletteCard(two), { palette: VIVID.slice(0, 2), saturation: 1, value: 0 });
});

// ---- owner decision 3: the side colours ----

test("the side colours come from the palette: the party a cool swatch, the foes a warm one far round the wheel, both legible on the dark ground", () => {
  const ground = rgbOfHex(SIDE_GROUND);
  const palettes = { MUTED, VIVID, greys: [{ hex: "#777777", share: 1 }], browns: [{ hex: "#5a4632", share: 0.6 }, { hex: "#8b6b4a", share: 0.4 }],
    coast: [{ hex: "#41505c", share: 0.4 }, { hex: "#7a8c8a", share: 0.3 }, { hex: "#b3784a", share: 0.2 }, { hex: "#1f2a33", share: 0.1 }], navy: [{ hex: "#14213d", share: 1 }] };
  for (const [name, palette] of Object.entries(palettes)) {
    const sides = sideColorsOf(palette);
    assert.deepEqual(sides, sideColorsOf(palette), `${name}: deterministic`);
    for (const hex of [sides.party, sides.foe]) {
      assert.match(hex, /^#[0-9a-f]{6}$/);
      assert.ok(contrastRatio(rgbOfHex(hex), ground) >= 3, `${name}: ${hex} stands out on the charcoal (${contrastRatio(rgbOfHex(hex), ground).toFixed(2)})`);
      assert.ok(hsvOf(...rgbOfHex(hex)).s >= 0.29, `${name}: ${hex} is a colour, not a grey`);
    }
    const party = hsvOf(...rgbOfHex(sides.party)), foe = hsvOf(...rgbOfHex(sides.foe));
    assert.ok(hueDistance(party.h, foe.h) >= 89, `${name}: the sides are told apart by hue (${party.h.toFixed(0)}° / ${foe.h.toFixed(0)}°)`);
  }
  const coast = sideColorsOf(palettes.coast);
  const ph = hsvOf(...rgbOfHex(coast.party)).h, fh = hsvOf(...rgbOfHex(coast.foe)).h;
  assert.ok(ph >= 150 && ph < 270, "the party takes the coast's cool slate");
  assert.ok(fh < 70 || fh >= 330, "the foes the coast's warm ochre");
  const greys = sideColorsOf(palettes.greys);
  assert.ok(Math.abs(hsvOf(...rgbOfHex(greys.party)).h - 172) < 3 && Math.abs(hsvOf(...rgbOfHex(greys.foe)).h - 18) < 3, "a palette with no colour keeps today's hues, made legible");
  const browns = sideColorsOf(palettes.browns);
  assert.ok(Math.abs(hsvOf(...rgbOfHex(browns.party)).h - 172) < 3, "no cool colour: the party keeps verdigris");
  assert.ok(Math.abs(hsvOf(...rgbOfHex(browns.foe)).h - hsvOf(0x5a, 0x46, 0x32).h) < 4, "the foes take the palette's brown");
  assert.equal(sideColorsOf(null), null, "no palette: today's verdigris and rust");
  assert.equal(sideColorsOf([]), null);
});

// ---- a6: the maps in the lifecycle ----

test("a map's key is what its sketch draws: not the party, the walk, the language or what the party knows; a new place is a new key", () => {
  const snapshot = coastSnapshot("en"), placements = coastPlacements();
  const board = { campaignId: snapshot.campaign.id, settings: { markers: "standard", revision: 0 }, scenes: [], pois: [], regionMaps: [coastRegionMap("en")], battleMaps: [] };
  const base = surface.regionBaseOf({ tree: snapshot, placements, board, scale: "region", anchorId: COAST_IDS.anchor, language: "en" });
  // the same records drawn for a Russian page (a place's spot comes from the records, so the campaign's own words stay)
  const ru = surface.regionBaseOf({ tree: snapshot, placements, board, scale: "region", anchorId: COAST_IDS.anchor, language: "ru" });
  const walking = surface.regionBaseOf({ tree: snapshot, placements, board, scale: "region", anchorId: COAST_IDS.anchor, language: "en", travel: { fromId: COAST_IDS.gullhaven, toId: COAST_IDS.hollow, progress: 0.4 } });
  assert.ok(base.marks.length > 2);
  assert.equal(mapKey(base), mapKey(ru), "the language");
  assert.equal(mapKey(base), mapKey(walking), "the walk");
  assert.notEqual(base.key, walking.key, "(the state's own key does move with the walk)");
  assert.equal(mapKey(base), mapKey({ ...base, marks: base.marks.map((row) => ({ ...row, knowledge: "visited", party: true })) }), "what the party knows");
  assert.notEqual(mapKey(base), mapKey({ ...base, marks: [...base.marks, { ...base.marks[0], locationId: COAST_IDS.quay, x: 0.9, y: 0.9 }] }), "a new place");
  const sketch = surface.mapSketchOf(walking);
  assert.equal(sketch.key, mapKey(base));
  assert.deepEqual(sketch.sketch.party, { at: null, route: null }, "the painter's sketch has no party");
  assert.ok(sketch.marks.every((row) => typeof row.way === "boolean" && row.x >= 0 && row.x <= 1));
  assert.ok(surface.mapReady({ tree: snapshot, placements, board, state: base }), "places and the prep: ready");
  assert.ok(!surface.mapReady({ tree: snapshot, placements, board: { ...board, regionMaps: [] }, state: base }), "no prep yet: not painted");
});

test("a map's painting ids come from (campaign, map, key, part): deterministic UUIDs, one per part", () => {
  const ref = { scale: "town", anchorId: COAST_IDS.gullhaven };
  const a = mapPictureId(COAST_IDS.world, ref, "abc123", "base");
  assert.equal(a, mapPictureId(COAST_IDS.world, ref, "abc123", "base"));
  assert.ok(isUuid(a), a);
  const others = [mapPictureId(COAST_IDS.world, ref, "abc123", "detail"), mapPictureId(COAST_IDS.world, ref, "abc124", "base"), mapPictureId(COAST_IDS.anchor, ref, "abc123", "base"),
    mapPictureId(COAST_IDS.world, { scale: "region", anchorId: COAST_IDS.gullhaven }, "abc123", "base")];
  for (const id of others) { assert.ok(isUuid(id)); assert.notEqual(id, a); }
  assert.equal(new Set(others).size, others.length);
  assert.equal(mapRefKey({ scale: "region", anchorId: null }), "map:region:known");
});

test("the map lifecycle: unknown → asked → unpainted → sketch posted → painting → painted → (towns) detailed; failed stays quiet", () => {
  const key = "k1";
  const record = (over) => ({ key, status: "none", detail: "none", pictureId: null, width: null, height: null, painter: null, ...over });
  const step = (stage, over = {}) => mapNextStep(stage, { quiet: false, ready: true, scale: "town", ...over });
  assert.equal(mapStage(null, key, "town"), "unknown");
  assert.equal(step("unknown"), "status");
  assert.equal(step("unknown", { ready: false }), "none", "no prep yet: not even asked");
  assert.equal(mapStage(record({}), key, "town"), "unpainted");
  assert.equal(step("unpainted"), "sketch");
  assert.equal(step("unpainted", { quiet: true }), "none", "quiet: sketches only, no painting asked");
  assert.equal(mapStage(record({ status: "cap" }), key, "town"), "unpainted");
  assert.equal(mapStage(record({ status: "painting" }), key, "town"), "painting");
  assert.equal(step("painting"), "status", "read again while it paints");
  assert.equal(mapStage(record({ status: "ready", detail: "painting" }), key, "town"), "painted");
  assert.equal(step("painted", { detail: "painting" }), "status", "a town's detail pass is waited for");
  assert.equal(step("painted", { detail: "failed" }), "none", "a failed pass keeps the base painting");
  assert.equal(mapNextStep("painted", { quiet: false, ready: true, scale: "region", detail: "none" }), "none", "a region has no detail pass");
  assert.equal(mapStage(record({ status: "ready", detail: "ready" }), key, "town"), "detailed");
  assert.equal(mapStage(record({ status: "ready", detail: "ready" }), key, "region"), "painted");
  assert.equal(mapStage(record({ status: "failed" }), key, "town"), "failed");
  assert.equal(step("failed"), "none", "a failed painting leaves the (b) render and says nothing");
  assert.equal(mapStage(record({ status: "ready" }), "k2", "town"), "unknown", "a record of another key (the map moved on)");
});

test("look-ahead for maps: the map on screen, the region from the start, the town ahead, the town here — one queue with the places, 3 at a time, the DM first", () => {
  const region = { scale: "region", anchorId: COAST_IDS.anchor }, town = { scale: "town", anchorId: COAST_IDS.gullhaven }, other = { scale: "town", anchorId: COAST_IDS.hollow };
  assert.deepEqual(mapLookAhead({ onScreen: null, region, towardTown: town, atTown: null }).map(mapRefKey), [mapRefKey(region), mapRefKey(town)]);
  assert.deepEqual(mapLookAhead({ onScreen: town, region, towardTown: other, atTown: town }).map(mapRefKey), [mapRefKey(town), mapRefKey(region), mapRefKey(other)], "on screen first, no twice");
  assert.deepEqual(mapLookAhead({ onScreen: null, region: null, towardTown: null, atTown: null }), []);
  const order = queueOrder({ screen: "place-a", maps: [mapRefKey(region), mapRefKey(town)], places: ["place-a", "place-b"] });
  assert.deepEqual(order, ["place-a", mapRefKey(region), mapRefKey(town), "place-b"]);
  assert.deepEqual(queueOrder({ screen: mapRefKey(town), maps: [mapRefKey(town), mapRefKey(region)], places: ["place-a"] }), [mapRefKey(town), mapRefKey(region), "place-a"]);
  assert.deepEqual(startNow(order, [], false, 3), order.slice(0, 3));
  assert.deepEqual(startNow(order, ["x", "y"], false, 3), ["place-a"]);
  assert.deepEqual(startNow(order, [], true, 3), [], "nothing new while the DM's turn is open");
  // the town a place lies in (the town ahead when the party heads for the tavern of Gullhaven)
  const tree = coastSnapshot("en"), placements = coastPlacements();
  assert.equal(surface.townOf({ tree, placements }, COAST_IDS.tavern), COAST_IDS.gullhaven);
  assert.equal(surface.townOf({ tree, placements }, null), null);
});

// ---- contract 5: the builders ----

const LOOK = { palette: MUTED, saturation: 0.21, value: 0.47 };
const coastBoard = (over = {}) => {
  const snapshot = coastSnapshot("en");
  return { campaignId: snapshot.campaign.id, settings: { markers: "standard", revision: 0 }, regionMaps: [coastRegionMap("en")], battleMaps: [],
    scenes: [{ locationId: COAST_IDS.gullhaven, revision: 2, sheet: coastSheet("gullhaven", "en"), status: "checked", pictureId: COAST_IDS.world, check: null, sideList: [], redraws: 0, error: null, updatedAt: "2026-12-01T00:00:00Z" }],
    pois: coastPois("gullhaven", "en"), ...over };
};

test("contract 5: the painted scene carries the grade (stats + strength, default 0.6); the sketch never; no look — no grade", () => {
  const snapshot = coastSnapshot("en"), board = coastBoard();
  const picture = () => ({ url: "/api/place/picture?x", width: 1536, height: 864 });
  const base = { snapshot, board, locationId: COAST_IDS.gullhaven, presentIds: null, language: "en", picture };
  const graded = surface.sceneStateOf({ ...base, look: LOOK });
  assert.deepEqual(graded.state.grade, { saturation: 0.21, value: 0.47, strength: 0.6 });
  assert.equal(graded.sketch.grade, undefined, "the sketch is never graded");
  assert.deepEqual(surface.sceneStateOf({ ...base, look: LOOK, gradeStrength: 0.25 }).state.grade.strength, 0.25);
  assert.deepEqual(surface.sceneStateOf({ ...base, look: LOOK, gradeStrength: 7 }).state.grade.strength, 1);
  const plain = surface.sceneStateOf(base);
  assert.equal(plain.state.grade, undefined, "no stats: no grade");
  assert.notEqual(plain.state.key, graded.state.key, "the renderer redraws when the grade arrives");
  const unpainted = surface.sceneStateOf({ ...base, picture: () => null, look: LOOK });
  assert.equal(unpainted.state.grade, undefined, "no painting: nothing to grade");
});

test("contract 5 + a6: the region state takes its painting for the key it draws now, and the grade with it", () => {
  const snapshot = coastSnapshot("en"), placements = coastPlacements(), board = coastBoard();
  const asked = [];
  const paintingOf = (scale, anchorId, key) => { asked.push([scale, anchorId, key]); return { url: `/api/place/picture?key=${key}`, width: 1376, height: 768 }; };
  const state = surface.regionStateOf({ tree: snapshot, placements, board, scale: "region", anchorId: COAST_IDS.anchor, language: "en", paintingOf, look: LOOK, gradeStrength: 0.5 });
  const base = surface.regionBaseOf({ tree: snapshot, placements, board, scale: "region", anchorId: COAST_IDS.anchor, language: "en" });
  assert.deepEqual(asked, [["region", COAST_IDS.anchor, mapKey(base)]]);
  assert.deepEqual(state.painting, { url: `/api/place/picture?key=${mapKey(base)}`, width: 1376, height: 768 });
  assert.deepEqual(state.grade, { saturation: 0.21, value: 0.47, strength: 0.5 });
  assert.notEqual(state.key, base.key);
  const none = surface.regionStateOf({ tree: snapshot, placements, board, scale: "region", anchorId: COAST_IDS.anchor, language: "en", paintingOf: () => null, look: LOOK });
  assert.equal(none.painting, undefined, "no painting yet: the (b) render");
  assert.equal(none.key, base.key, "and the state as it was");
});

test("contract 5: the battle state carries the side colours from the palette, the grade, and token portraits by entity where the campaign has them", () => {
  const snapshot = coastSnapshot("en");
  const encounter = { id: "e1", status: "active", round: 1, public_summary: "On the quay", public_field: { grid: { cols: 10, rows: 8, feetPerCell: 5 }, activeParticipantId: "p1" } };
  const participants = [
    { id: "p1", encounter_id: "e1", entity_id: COAST_IDS.hero, public_name: "Tamsin", turn_order: 1, public_resources: {}, public_position: { x: 2, y: 3 } },
    { id: "p2", encounter_id: "e1", entity_id: null, public_name: "Wrecker", turn_order: 2, public_resources: {}, public_position: { x: 6, y: 3 } },
  ];
  const play = { encounters: [encounter], participants, configuration: null, turns: [] };
  const input = { play, snapshot, board: { regionMaps: [coastRegionMap("en")] }, language: "en" };
  const plain = surface.battleStateOf(input);
  assert.equal(plain.tokens.length, 2);
  assert.equal(plain.sideColors, undefined, "no palette: today's colours");
  const styled = surface.battleStateOf({ ...input, look: LOOK, tokens: { [COAST_IDS.hero]: { url: "/api/place/picture?token", key: "c:hero:r1" } } });
  assert.deepEqual(styled.sideColors, sideColorsOf(MUTED));
  assert.deepEqual(styled.grade, { saturation: 0.21, value: 0.47, strength: 0.6 });
  assert.deepEqual(styled.tokens.find((row) => row.id === "p1").portrait, { url: "/api/place/picture?token", key: "c:hero:r1" });
  assert.equal(styled.tokens.find((row) => row.id === "p2").portrait, undefined, "no picture: the procedural figure");
  assert.equal(surface.battleStateOf({ ...input, play: { ...play, encounters: [] } }), null);
});
