// DUNGEON_1 Part 3 ($0): our own sketch of a level, the PNG round trip, the painting fitted onto the grid, and the fog-cut
// that leaves the server — a cell never seen carries nothing (no colour, no alpha). No painter is called here.
import test from "node:test";
import assert from "node:assert/strict";
import { levelSketch, fitPainting, fogCut, paintPrompt } from "../src/lib/live2d/dungeon/sketch.ts";
import { encodePng, decodePng } from "../src/lib/live2d/dungeon/server/png.ts";
import { sketchFor, cutPainting, PAINTED_PX, paintingPriceUsdMicros } from "../src/lib/live2d/dungeon/server/paint.ts";
import { dungeonView } from "../src/lib/live2d/dungeon/view.ts";
import { mineWalkState } from "../src/lib/live2d/dungeon/mine-walk.ts";
import { MINE_IDS } from "../src/lib/live2d/dungeon/mine-fixture.ts";

const state = mineWalkState();
const level1 = state.levels[MINE_IDS.level1];
const pixel = (image, x, y) => Array.from(image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4));

test("Part 3: the sketch is the level as built — padded to the painter's aspect, rock round it, no occupant and no secret door in it", () => {
  const { image, frame } = levelSketch(level1, 16);
  assert.equal(image.width, frame.width);
  assert.ok(Math.abs(frame.width / frame.height - { "1:1": 1, "4:3": 4 / 3, "3:4": 3 / 4, "16:9": 16 / 9, "9:16": 9 / 16 }[frame.aspect]) < 0.01);
  assert.deepEqual(pixel(image, 0, 0), [29, 26, 23, 255], "rock in the corner");
  const sketchPx = (cell) => pixel(image, frame.padX + cell[0] * 16 + 8, frame.padY + cell[1] * 16 + 8);
  for (const foe of level1.contents.filter((row) => row.kind === "foe" && row.cell)) {
    const p = sketchPx(foe.cell);
    assert.notDeepEqual(p.slice(0, 3), [110, 75, 42], `${foe.name}: a foe is not sketched as a thing`);
  }
  for (const door of level1.doors.filter((row) => row.state === "secret")) assert.deepEqual(sketchPx(door.cell), [29, 26, 23, 255], `${door.key}: a secret door is rock in the sketch`);
  assert.match(paintPrompt(level1, ""), /No people, no creatures/);
  assert.match(paintPrompt(level1, ""), /no torch glow/);
});

test("Part 3: PNG round trip, the painting fitted to the grid, and the fog-cut takes colour and alpha from every cell never seen", () => {
  const sketch = sketchFor(level1);
  const decoded = decodePng(sketch.png);
  assert.ok(decoded && decoded.width === sketch.frame.width, "our PNG reads back");
  // a stand-in painting: the sketch itself at another size (what a painter sends back: same aspect, other pixels)
  const painting = fitPainting(decoded, { ...sketch.frame, cols: sketch.frame.width / 16, rows: sketch.frame.height / 16, padX: 0, padY: 0 }, 12);
  const fitted = fitPainting(painting, { ...sketch.frame, px: 16 }, PAINTED_PX);
  assert.equal(fitted.width, level1.grid.cols * PAINTED_PX);
  const exploration = state.explorations[MINE_IDS.level1];
  const view = dungeonView(level1, exploration, "en");
  const cut = fogCut(fitted, level1.grid, view.fog);
  let unseen = 0, leaked = 0;
  for (let y = 0; y < level1.grid.rows; y++) for (let x = 0; x < level1.grid.cols; x++) {
    if (view.fog[y * level1.grid.cols + x] !== "0") continue;
    unseen++;
    const p = pixel(cut, x * PAINTED_PX + 5, y * PAINTED_PX + 5);
    if (p.some((v) => v !== 0)) leaked++;
  }
  assert.ok(unseen > 0, "some of level 1 is never seen");
  assert.equal(leaked, 0, "no cell never seen carries a pixel");
  const png = cutPainting(encodePng(fitted), level1, exploration);
  assert.ok(png && decodePng(png).width === fitted.width, "the server's cut is a PNG of the grid");
  assert.equal(cutPainting(encodePng(painting), level1, exploration), null, "a painting of the wrong size is not handed out");
  assert.equal(paintingPriceUsdMicros(sketch.frame), 42_000, "MERGE_ROUND_2 decision 11: Seedream 5.5, $0.03 + $0.012 the sketch (was Nano Banana Pro's $0.15)");
});
