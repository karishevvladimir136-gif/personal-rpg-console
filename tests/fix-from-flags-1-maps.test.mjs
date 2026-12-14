// FIX_FROM_FLAGS_1 Part 2 (flags 1, 6, 7, 8): one map renderer for the town, the place and the level — the painting under
// the place's grid, the plates on top (two words, the full line on hover and in the list), the pins at rest as the
// thumbnail's rings, the cut-outs standing with a shadow and a plate, and the town tier as a plan (a picture with no pins
// until there is one), with a place «near» the town hung under the region. $0, no model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { placeMapPlates, placePlates, plateName, plateOverlaps } from "../src/lib/map/plates.ts";
import { withinFromWords, withinOf, withWithin } from "../src/lib/map/within.ts";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("flag 8: a record's sentence becomes a plate of two words at most — the owner's own lines from the pit", () => {
  const cases = [
    ["onsetter's lamp, unlit on its hook", "Onsetter's lamp"],
    ["handcart tracks in the coal dust", "Handcart tracks"],
    ["Huw Bevan down the east passage → 60 ft", "Huw Bevan"],
    ["bell wire end hanging short by the cage gate", "Bell wire"],
    ["tarred rope tied to an iron ring", "Tarred rope"],
    ["Timber headframe", "Timber headframe"],
    ["the cage", "The cage"],
    ["Pennock Pit head, Harrow Combine colliery near Marrowgate", "Pennock Pit"],
  ];
  for (const [line, plate] of cases) assert.equal(plateName(line), plate, line);
  assert.equal(plateName("фонарь стволового, погасший на крюке", "ru"), "Фонарь стволового");
  assert.equal(plateName("верёвка у железного кольца", "ru"), "Верёвка");
  for (const [line] of cases) assert.ok(plateName(line).split(/\s+/).length <= 2);
});

test("the film's placePlates moved as it was: the lit first, none covering another", () => {
  const rows = ["Alder", "Birch", "Cedar", "Dune", "Fern", "Heath"].map((name, i) => ({ name, left: 500 + i * 40, top: 300, lit: i === 4, y: 0.5 }));
  const out = placePlates(rows);
  assert.ok(out.some((p) => p.name === "Fern"), "the lit one is placed");
  const boxes = out.map((p) => ({ x0: p.left - (p.name.length * 11.5 + 24) / 2, x1: p.left + (p.name.length * 11.5 + 24) / 2, y0: p.top, y1: p.top + 30 }));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    assert.ok(!(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0), `${out[i].name} and ${out[j].name} overlap`);
  }
  assert.match(src("src/lib/map/plates.ts"), /TOWN_FILM_1 Part 2's `placePlates`/);
});

test("the map's plates: the pit's six things crowded on a rail-sized map — none overlaps another or a token", () => {
  const things = [
    ["lamp", "onsetter's lamp, unlit on its hook", 120, 140], ["tracks", "handcart tracks in the coal dust", 140, 150], ["huw", "Huw Bevan down the east passage → 60 ft", 300, 160],
    ["wire", "bell wire end hanging short by the cage gate", 130, 60], ["rope", "tarred rope tied to an iron ring", 160, 66], ["cage", "the cage", 200, 90],
  ].map(([key, text, x, y]) => ({ key, text, x, y }));
  const tokens = [{ x0: 110, x1: 140, y0: 120, y1: 150 }, { x0: 190, x1: 220, y0: 150, y1: 180 }];
  const plates = placeMapPlates(things, tokens, { width: 456, height: 342 });
  assert.ok(plates.length >= 5, `${plates.length} of 6 placed`);
  assert.equal(plateOverlaps(plates, tokens), 0);
  for (const plate of plates) assert.ok(plate.name.split(/\s+/).length <= 2 && plate.full.length >= plate.name.length);
});

test("flag 6: the place's painting under the grid — the floor band, cell for cell; the tile board goes", async () => {
  const { paintingBand } = await import("../src/lib/live2d-gl/place-top-down.ts");
  // the grid's row 0 is the composition's row backRows − 1 of 12
  assert.deepEqual(paintingBand({ backRows: 4, state: { grid: { rows: 9 } } }), { y0: 3 / 12, y1: 1 });
  assert.deepEqual(paintingBand({ backRows: 1, state: { grid: { rows: 12 } } }), { y0: 0, y1: 1 });
  const map = src("src/components/live2d/engine/gl-place-map.tsx");
  assert.match(map, /ctx\.drawImage\(image, 0, sy, image\.naturalWidth, sh, 0, 0, canvas\.width, canvas\.height\);/);
  assert.match(map, /const state = useMemo\(\(\) => withBattlePainting\(place\.state, under\), \[place\.state, under\]\);/, "the renderer's own painting layer: it replaces the ground and the drawn features");
  assert.match(map, /data-testid="place-things"/, "every named thing in a list beside the map");
  assert.match(src("src/components/play-surface/play-surface.tsx"), /<GlPlaceMap place=\{topDown\} sceneKey=\{scene\.state\.key\} compact=\{story && !theatre\} painting=\{illustrated \? null : scene\.state\.picture \?\? null\}/);
  const battle = src("src/components/live2d/engine/gl-battle-map.tsx");
  assert.match(battle, /key: row\.key, text: plateName\(row\.label, state\.language === "ru" \? "ru" : "en"\),/);
  assert.match(battle, /data-full=\{fullOf\.get\(row\.key\) \?\? row\.text\} title=\{fullOf\.get\(row\.key\) \?\? row\.text\}/, "the full line on hover");
});

test("flag 1a: the pins at rest are the thumbnail's rings, hidden until hover on a painting with more than eight", () => {
  const scene = src("src/components/live2d/engine/painted-scene.tsx");
  assert.match(scene, /const crowded = state\.hotspots\.filter\(\(row\) => row\.kind !== "person"\)\.length > 8;/);
  assert.match(scene, /data-crowded=\{crowded \? "1" : "0"\}/);
  const css = src("src/components/live2d/engine/gl-battle-map.module.css");
  assert.match(css, /\.dot \{[^}]*border: 2px solid #f3d98f; border-radius: 50%; background: #c8a25acc;/);
  assert.match(css, /\.overlay\[data-crowded="1"\] \.dot \{ opacity: 0; \}/);
  assert.match(css, /\.wrap:hover \.overlay\[data-crowded="1"\] \.dot/);
});

test("flag 1b: a person with a cut-out stands as a figure (a ninth of the picture), a shadow and a plate; the ring with the face else", () => {
  const scene = src("src/components/live2d/engine/painted-scene.tsx");
  assert.match(scene, /const figurePx = rect \? Math\.round\(rect\.h \* FIGURE_SHARE_OF_PICTURE\) : 80;/);
  assert.match(scene, /\{people\.map\(\(row\) => row\.cutout \? \([\s\S]*?className=\{s\.cutoutShadow\}[\s\S]*?<img src=\{row\.cutout\}[\s\S]*?className=\{s\.cutoutPlate\}[\s\S]*?\) : \([\s\S]*?className=\{s\.disc\}/);
  assert.match(src("src/components/live2d/engine/gl-battle-map.tsx"), /\{discBoxes\.map\(\(row\) => row\.cutout \? \(/);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /const own = anchorFor\(pictures\.board, \{ kind: "entity", id: entity\.id \}, "token"\)\.picture;/, "the person's own token");
  assert.match(surface, /const kind = entity\.kind === "npc" \? foeKindOf\(\{ kind: null, name: entity\.name \}\) : null;/, "a stranger: their kind's token");
  assert.match(src("src/lib/pictures/figure-size.ts"), /export const FIGURE_SHARE_OF_PICTURE = 1 \/ 9;/);
});

test("flag 7: inside the town or near it, from the DM's words; the old places read the same way", () => {
  assert.equal(withinFromWords("near Marrowgate", "Marrowgate"), "region");
  assert.equal(withinFromWords("on the rise, half a day east of Saltwick on the causeway", "Saltwick"), "region");
  assert.equal(withinFromWords("on the road to Mossgate"), "region");
  assert.equal(withinFromWords("outside the walls"), "region");
  assert.equal(withinFromWords("возле Марроугейта", "Марроугейта"), "region");
  assert.equal(withinFromWords("в двух милях к востоку"), "region");
  assert.equal(withinFromWords("near the square", "Saltwick"), null, "a bare «near» is no word for outside");
  assert.equal(withinFromWords("by the square"), null);
  assert.equal(withinFromWords("inside the walls, by the north gate"), "town");
  assert.equal(withinOf({ detail: { within: "region" } }), "region", "the bookkeeper's record wins");
  assert.equal(withinOf({ detail: { whereabouts: "near Marrowgate" } }, "Marrowgate"), "region", "a place written before: its words");
  assert.equal(withinOf({ detail: {} }), "town");
  // the pit head «near Marrowgate» hangs under the region, beside the town; the inn stays in it
  const tree = { locations: [
    { id: "region", name: "The known region", detail: {} },
    { id: "town", name: "Marrowgate", detail: { parentId: "region" } },
    { id: "pit", name: "Pennock Pit head", detail: { parentId: "town", whereabouts: "near Marrowgate" } },
    { id: "inn", name: "The Lamp", detail: { parentId: "town", whereabouts: "on the square" } },
  ] };
  const moved = withWithin(tree);
  assert.equal(moved.locations.find((row) => row.id === "pit").detail.parentId, "region");
  assert.equal(moved.locations.find((row) => row.id === "pit").detail.nearId, "town");
  assert.equal(moved.locations.find((row) => row.id === "inn").detail.parentId, "town");
  assert.equal(withWithin({ locations: [tree.locations[3]] }).locations[0], tree.locations[3], "nothing to move: the same records");
  const exec = src("src/lib/gameplay/dm-loop/execute.ts");
  assert.match(exec, /const within = withinFromWords\(out\.whereabouts, parentName\);\s*if \(within\) out\.within = within;/, "upsert_place records it");
  assert.match(src("src/lib/live2d/region-prep.ts"), /if \(!links\.size\) return withWithin\(snapshot\);/);
});

test("flag 7: the Map page's town tier — the plan from the town's own places, the picture a vista with no pins", () => {
  const screen = src("src/components/live2d/live2d-screen.tsx");
  assert.match(screen, /const planned = level === "town" && !!townPlan && townPlan\.marks\.some\(\(row\) => !row\.way\);/);
  assert.match(screen, /regionStateOf\(\{ tree, placements, board, scale: "town", anchorId: view\.anchorId,/, "the play screen's own town plan");
  assert.match(screen, /<GlRegion state=\{townPlan!\} fill /);
  assert.match(screen, /\{\/\* no pins on a picture: a picture is not a plan \*\/\}\s*\{!art && \(/);
  assert.match(screen, /`No plan of \$\{view\.anchorName\} yet`/);
  assert.doesNotMatch(screen, /c\("Иллюстрация места", "Illustration of the place"\)/, "the picture is no longer offered as the map");
});
