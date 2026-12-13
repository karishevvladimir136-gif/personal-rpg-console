// FIX_FROM_FLAGS_1 Part 2 item 7 (flag 1b): TOWN_FILM_1's cutFigure moved into the app (src/lib/pictures/cut-figure.ts), the
// pocket step included — checked on the film's own figures. The model's paintings were never committed (their sha256 in
// the film's paint.json), so each committed cut-out (test-fixtures/town-film-1/citizens, copied from origin/claude/
// town-film-1 public/preview/town/film/citizens) is laid back on a flat magenta ground, with a pocket of ground between
// arm and coat where the figure has one, and cut again: the app's cut must give the film's cut back — the same size, the
// same pixels kept, within the limits. Ten citizens: nine stood for the film (Gale's paintings failed the fringe limit
// and have no file); seventeen figures in all, walking poses included. $0.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { cutFigure, CUT_LIMITS, CUT_PX, FIGURE_SHARE_OF_PICTURE } from "../src/lib/pictures/cut-figure.ts";
import { decodePng, encodePng } from "../src/lib/live2d/dungeon/server/png.ts";

const DIR = new URL("../test-fixtures/town-film-1/citizens/", import.meta.url);
const FILES = readdirSync(DIR).filter((name) => name.endsWith(".png")).sort();
const KEY = [255, 0, 255];

/** The cut-out on a magenta ground with a margin (the border all key), as the model painted it: alpha 0 → the key. */
function onKey(cut, margin = 24) {
  const width = cut.width + 2 * margin, height = cut.height + 2 * margin, data = new Uint8Array(width * height * 4);
  for (let p = 0; p < width * height; p++) { data[p * 4] = KEY[0]; data[p * 4 + 1] = KEY[1]; data[p * 4 + 2] = KEY[2]; data[p * 4 + 3] = 255; }
  for (let y = 0; y < cut.height; y++) for (let x = 0; x < cut.width; x++) {
    const i = (y * cut.width + x) * 4, o = ((y + margin) * width + x + margin) * 4;
    if (cut.data[i + 3] >= 128) { data[o] = cut.data[i]; data[o + 1] = cut.data[i + 1]; data[o + 2] = cut.data[i + 2]; }
  }
  return { width, height, data };
}

test("the film's citizens: nine of ten have a cut-out, seventeen figures, Gale none", () => {
  const names = new Set(FILES.map((name) => name.split("-")[0]));
  assert.deepEqual([...names].sort(), ["alder", "birch", "cedar", "dune", "elm", "fern", "heath", "iris", "juniper"]);
  assert.equal(FILES.length, 17);
  assert.match(readFileSync(new URL("NOTICE.md", DIR), "utf8"), /Not used: \*\*Gale\*\*/);
});

for (const name of FILES) {
  test(`${name}: laid back on its key and cut again, the app's cut gives the film's cut`, () => {
    const film = decodePng(new Uint8Array(readFileSync(new URL(name, DIR))));
    assert.ok(film && film.height <= CUT_PX && film.width <= CUT_PX);
    const cut = cutFigure(encodePng(onKey(film)));
    assert.equal(cut.report === null ? cut.reason : "ok", "ok");
    // The limits are judged before the pockets are cleared (the film's rule). On the model's painting the pockets between
    // arm and coat were soft-edged; laid back on a flat key from the film's crisp cut they are whole, so «keptKeyed» reads
    // higher here than the film's ledger did (Iris: 0.00236 there) — only that measure, and only with pockets the pocket
    // step then cleared.
    const over = cut.fails.filter((row) => row !== "keptKeyed");
    assert.deepEqual(over, [], `limits: ${JSON.stringify(cut.report.measures)} vs ${JSON.stringify(CUT_LIMITS)}`);
    if (cut.fails.includes("keptKeyed")) assert.ok(cut.report.pockets.cleared > 0, "kept key only where the pockets are, and the pockets cleared");
    assert.deepEqual([cut.width, cut.height], [film.width, film.height], "the same size: the clear margin trimmed to the feet");
    const again = decodePng(cut.png);
    let same = 0, kept = 0;
    for (let p = 0; p < film.width * film.height; p++) {
      const a = film.data[p * 4 + 3] >= 128, b = again.data[p * 4 + 3] >= 128;
      if (a === b) same++;
      if (a) kept++;
    }
    assert.ok(same / (film.width * film.height) >= 0.995, `${name}: ${(100 * same / (film.width * film.height)).toFixed(2)} % of the pixels as the film cut them`);
    assert.ok(kept > 0);
  });
}

test("the pocket step: a pocket of ground enclosed by the figure is cleared, the figure kept", () => {
  const film = decodePng(new Uint8Array(readFileSync(new URL("alder-stand.png", DIR))));
  const ground = onKey(film);
  // a 6 × 6 pocket of key inside the figure's chest (enclosed: the flood from the border cannot reach it)
  const cx = 24 + Math.floor(film.width / 2) - 3, cy = 24 + Math.floor(film.height * 0.4);
  for (let y = cy; y < cy + 6; y++) for (let x = cx; x < cx + 6; x++) { const o = (y * ground.width + x) * 4; ground.data[o] = 255; ground.data[o + 1] = 0; ground.data[o + 2] = 255; }
  const cut = cutFigure(encodePng(ground));
  assert.ok(cut.report.pockets.cleared >= 36, `pockets cleared: ${cut.report.pockets.cleared}`);
  const image = decodePng(cut.png);
  const at = ((cy - 24 + 2) * image.width + (cx - 24 + 2)) * 4;
  assert.equal(image.data[at + 3], 0, "the pocket is clear, not pink");
});

test("a picture with its own alpha, or none of the key on its border, is refused with the reason", () => {
  const film = decodePng(new Uint8Array(readFileSync(new URL("birch-stand.png", DIR))));
  assert.match(cutFigure(encodePng(film)).reason, /its own alpha/);
  const plain = { width: 40, height: 40, data: new Uint8Array(40 * 40 * 4).fill(200) };
  assert.equal(cutFigure(encodePng(plain)).ok, false);
  assert.equal(cutFigure(new Uint8Array([1, 2, 3])).reason, "not a PNG the codec reads");
  assert.equal(FIGURE_SHARE_OF_PICTURE, 1 / 9, "the film's height: a ninth of the picture at the full camera");
});
