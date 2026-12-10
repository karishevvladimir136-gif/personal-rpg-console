// MASK_COMPOSITE_1 Part 1: the composite keeps every byte outside the mask (RGB under alpha 0 included) and says how much
// of the protected area the model repainted; the key is measured on the border and a keyed patch inside the figure stays;
// alpha is binarised and pictures are scaled by whole factors only. All on synthetic PNGs through our own codec ($0).
import test from "node:test";
import assert from "node:assert/strict";
import { decodePng, encodePng } from "../src/lib/live2d/dungeon/server/png.ts";
import {
  AGREEMENT_FLOOR, CompositeError, EMPTY_MASK_WARNING, FULL_MASK_WARNING, SEAM_WARNING, alphaCounts, assertProtected, binarizeAlpha, binarizeMask, boxMask,
  changedShare, circularMedian, compositeProtected, cutByKey, exactFactor, fitInteger, guideImage, hueDistance, keyMask, markupLayer, maskBox, seamReport,
} from "../src/lib/pictures/composite.ts";

/** Through our own PNG codec, so every fixture is a real PNG. */
const viaPng = (image) => decodePng(encodePng(image));
function picture(width, height, at) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return viaPng({ width, height, data });
}
const px = (image, x, y) => [...image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4)];
/** A 64 × 64 source: a gradient, and a band of pixels with alpha 0 whose RGB is hidden but not zero. */
const source = () => picture(64, 64, (x, y) => (y >= 40 && y < 48 ? [17 + x, 34, 51 + y, 0] : [x * 4, y * 4, (x + y) * 2, 255]));
const mask20 = () => viaPng(boxMask(64, 64, { x: 10, y: 10, w: 20, h: 20 }));
const inMask = (x, y) => x >= 10 && x < 30 && y >= 10 && y < 30;

test("MASK_COMPOSITE_1: a candidate that changed every pixel — outside identical byte for byte (hidden RGB too), 400 edited, agreement 0 and the seam warning", () => {
  const src = source();
  const candidate = picture(64, 64, (x, y) => px(src, x, y).map((v) => 255 - v));
  assert.ok(candidate.data.every((v, i) => v !== src.data[i]), "the candidate changed every byte");
  const { image, report } = compositeProtected(src, candidate, mask20());
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++)
    assert.deepEqual(px(image, x, y), inMask(x, y) ? px(candidate, x, y) : px(src, x, y), `pixel ${x},${y}`);
  assert.deepEqual(px(image, 5, 44), [22, 34, 95, 0], "RGB under alpha 0 kept as it was");
  assert.equal(report.editedPixels, 400);
  assert.equal(report.protectedPixels, 64 * 64 - 400);
  assert.equal(report.candidateAgreement, 0);
  assert.equal(report.seamLikely, true);
  assert.deepEqual(report.warnings, [SEAM_WARNING]);
  assert.equal(report.emptyMask, false);
  assert.equal(report.fullMask, false);
  // the same bytes survive the codec: what is stored is what was checked
  const stored = decodePng(encodePng(image));
  assert.deepEqual(stored.data, image.data);
});

test("MASK_COMPOSITE_1: a candidate equal to the source outside the mask — agreement 1.0, no warning; small noise outside still agrees", () => {
  const src = source();
  const candidate = picture(64, 64, (x, y) => (inMask(x, y) ? [200, 10, 10, 255] : px(src, x, y)));
  const { report } = compositeProtected(src, candidate, mask20());
  assert.equal(report.candidateAgreement, 1);
  assert.deepEqual(report.warnings, []);
  assert.equal(report.seamLikely, false);
  // noise of ≤ 32 levels outside still counts as agreeing; 33 does not
  const noisy = picture(64, 64, (x, y) => (inMask(x, y) ? [200, 10, 10, 255] : px(src, x, y).map((v, c) => (c === 3 ? v : Math.min(255, v + 32)))));
  const n = compositeProtected(src, noisy, mask20());
  assert.equal(n.report.candidateAgreement, 1);
  assert.ok(n.image.data.every((v, i) => inMask((i / 4) % 64 | 0, (i / 4 / 64) | 0) || v === src.data[i]), "the output outside is the source, not the noisy candidate");
  const louder = picture(64, 64, (x, y) => (inMask(x, y) ? [200, 10, 10, 255] : px(src, x, y).map((v, c) => (c === 0 ? (v + 33) % 256 : v))));
  assert.ok(compositeProtected(src, louder, mask20()).report.candidateAgreement < AGREEMENT_FLOOR);
});

test("MASK_COMPOSITE_1: an off-grid candidate throws geometry_mismatch with both sizes; a mask of another size throws mask_mismatch", () => {
  const src = source();
  const off = picture(63, 64, () => [0, 0, 0, 255]);
  assert.throws(() => compositeProtected(src, off, mask20()), (error) => error instanceof CompositeError && error.code === "geometry_mismatch" && /63×64/.test(error.detail) && /64×64/.test(error.detail));
  assert.throws(() => compositeProtected(src, src, viaPng(boxMask(32, 32, { x: 0, y: 0, w: 4, h: 4 }))), (error) => error.code === "mask_mismatch");
  assert.throws(() => compositeProtected(src, { width: 64, height: 64, data: new Uint8Array(10) }, mask20()), (error) => error.code === "invalid_image");
});

test("MASK_COMPOSITE_1: an empty mask — the output is the source exactly, with the emptyMask warning; a full mask — the candidate, agreement null", () => {
  const src = source();
  const candidate = picture(64, 64, () => [1, 2, 3, 4]);
  const empty = compositeProtected(src, candidate, viaPng(boxMask(64, 64, { x: 0, y: 0, w: 0, h: 0 })));
  assert.deepEqual(empty.image.data, src.data);
  assert.equal(empty.report.emptyMask, true);
  assert.equal(empty.report.editedPixels, 0);
  assert.ok(empty.report.warnings.includes(EMPTY_MASK_WARNING));
  const full = compositeProtected(src, candidate, viaPng(boxMask(64, 64, { x: 0, y: 0, w: 64, h: 64 })));
  assert.deepEqual(full.image.data, candidate.data);
  assert.equal(full.report.fullMask, true);
  assert.equal(full.report.candidateAgreement, null);
  assert.deepEqual(full.report.warnings, [FULL_MASK_WARNING]);
});

test("MASK_COMPOSITE_1: the mask is binarised at 128 (grey, white on transparent alike); the self-check throws on a protected pixel that moved", () => {
  const grey = picture(4, 1, (x) => { const v = [0, 127, 128, 255][x]; return [v, v, v, 255]; });
  assert.deepEqual([...binarizeMask(grey)], [0, 0, 255, 255]);
  const onClear = picture(3, 1, (x) => [[255, 255, 255, 0], [255, 255, 255, 255], [255, 255, 255, 128]][x]);
  assert.deepEqual([...binarizeMask(onClear)], [0, 255, 255]);
  assert.deepEqual(maskBox(binarizeMask(mask20()), 64, 64), { x: 10, y: 10, w: 20, h: 20 });
  const src = source(), bits = binarizeMask(mask20());
  const tampered = { ...src, data: new Uint8Array(src.data) };
  tampered.data[(50 * 64 + 50) * 4 + 3] ^= 1;
  assert.throws(() => assertProtected(tampered, src, bits), (error) => error.code === "protected_changed" && /\(50, 50\)/.test(error.detail));
  tampered.data[(50 * 64 + 50) * 4 + 3] ^= 1;
  tampered.data[(15 * 64 + 15) * 4] ^= 1;
  assert.doesNotThrow(() => assertProtected(tampered, src, bits), "a change inside the mask is allowed");
});

test("MASK_COMPOSITE_1: a keyed picture — the key hue measured on the border, the border goes, a magenta patch inside the figure stays", () => {
  const M = [255, 0, 255, 255];
  // a magenta ground (with a little shading), a grey-brown figure 20..44 × 12..52, a magenta patch inside it 28..36 × 24..32
  const keyed = picture(64, 64, (x, y) => {
    const figure = x >= 20 && x < 44 && y >= 12 && y < 52, patch = x >= 28 && x < 36 && y >= 24 && y < 32;
    if (patch) return M;
    if (figure) return [110 + (x % 3), 90, 70, 255];
    return [240 + (y % 8), 0, 236 + (x % 10), 255];
  });
  const key = keyMask(keyed);
  assert.ok(key, "a dominant key");
  assert.ok(hueDistance(key.hue, 300) < 3, `the key hue ${key.hue} is magenta`);
  assert.equal(key.border.saturated, key.border.pixels);
  const cut = cutByKey(keyed);
  assert.ok(cut);
  assert.equal(px(cut.image, 0, 0)[3], 0, "the border is cut");
  assert.equal(px(cut.image, 10, 30)[3], 0, "the ground beside the figure is cut");
  assert.deepEqual(px(cut.image, 31, 27), M, "the keyed patch inside the figure survives, alpha 255");
  assert.equal(px(cut.image, 21, 20)[3], 255, "the figure stays");
  assert.equal(cut.report.keptKeyed, 64, "the 8 × 8 patch is the keyed colour kept");
  assert.equal(cut.report.removed, 64 * 64 - 24 * 40);
  assert.deepEqual([...cut.image.data].filter((_, i) => i % 4 !== 3), [...keyed.data].filter((_, i) => i % 4 !== 3), "RGB is never changed");
  // the fringe: a one-pixel ring of a near-key, desaturated mix gets alpha by its hue distance
  const ringed = picture(32, 32, (x, y) => {
    if (x >= 10 && x < 22 && y >= 10 && y < 22) return [100, 100, 100, 255];
    if (x >= 9 && x < 23 && y >= 9 && y < 23) return [200, 40, 150, 255]; // hue ≈ 319°: over 12° from 300 → not keyed, within 24° → fringe
    return M;
  });
  const fringe = cutByKey(ringed);
  assert.ok(fringe.report.fringe > 0);
  const alpha = px(fringe.image, 9, 15)[3];
  assert.ok(alpha > 0 && alpha < 255, `the fringe pixel's alpha is by its distance (${alpha})`);
  assert.equal(px(fringe.image, 15, 15)[3], 255, "the grey figure is not fringe");
});

test("MASK_COMPOSITE_1: no dominant key on a busy border (null); the key hue round red is a circular median", () => {
  const busy = picture(16, 16, (x, y) => ((x + y) % 2 ? [128, 128, 128, 255] : [90, 80, 70, 255]));
  assert.equal(keyMask(busy), null);
  assert.equal(cutByKey(busy), null);
  const m = circularMedian([355, 356, 357, 2, 3, 4, 5]);
  assert.ok(hueDistance(m, 2) <= 1, `median across 0° (${m})`);
  const red = picture(16, 16, (x, y) => (x > 4 && x < 11 && y > 4 && y < 11 ? [40, 40, 120, 255] : [255, (x * 3) % 12, 0, 255]));
  const key = keyMask(red);
  assert.ok(key && hueDistance(key.hue, 0) < 6, `red key (${key?.hue})`);
});

test("MASK_COMPOSITE_1: binarizeAlpha — partial alpha before, none after; RGB unchanged", () => {
  const soft = picture(8, 1, (x) => [10 * x, 20, 30, [0, 1, 64, 127, 128, 200, 254, 255][x]]);
  assert.deepEqual(alphaCounts(soft), { clear: 1, partial: 6, opaque: 1 });
  const hard = binarizeAlpha(soft);
  assert.deepEqual(alphaCounts(hard), { clear: 4, partial: 0, opaque: 4 });
  assert.deepEqual([...hard.data].filter((_, i) => i % 4 === 3), [0, 0, 0, 0, 255, 255, 255, 255]);
  assert.deepEqual([...hard.data].filter((_, i) => i % 4 !== 3), [...soft.data].filter((_, i) => i % 4 !== 3));
});

test("MASK_COMPOSITE_1: a 2× candidate fits back by fitInteger with no resample — byte for byte the source's grid, no new colour", () => {
  const src = source();
  const twice = picture(128, 128, (x, y) => px(src, x >> 1, y >> 1));
  assert.deepEqual(exactFactor(twice, src), { direction: "down", k: 2 });
  assert.deepEqual(exactFactor(src, twice), { direction: "up", k: 2 });
  assert.equal(exactFactor(picture(127, 128, () => [0, 0, 0, 255]), src), null);
  assert.equal(exactFactor(src, src), null);
  const fit = fitInteger(twice, 64, 64, { content: "whole" });
  assert.equal(fit.direction, "down");
  assert.equal(fit.factor, 2);
  assert.deepEqual(fit.image.data, src.data);
  // up by a whole factor: pixel replication
  const up = fitInteger(src, 128, 128, { content: "whole" });
  assert.equal(up.factor, 2);
  assert.deepEqual(up.image.data, twice.data);
  // the composite takes the fitted candidate
  assert.doesNotThrow(() => compositeProtected(src, fit.image, mask20()));
});

test("MASK_COMPOSITE_1: a cut-out to the 5-ft grid's token — content by alpha, down by the smallest whole factor that fits, centred, every pixel one of the input's", () => {
  // a 1024 × 1024 cut-out, the figure 300..724 × 50..974 (alpha), soft edge alpha 100
  const big = picture(1024, 1024, (x, y) => {
    const inside = x >= 300 && x < 724 && y >= 50 && y < 974;
    const edge = inside && (x === 300 || x === 723 || y === 50 || y === 973);
    return inside ? [(x * 7) % 256, (y * 3) % 256, 90, edge ? 100 : 255] : [0, 0, 0, 0];
  });
  const hard = binarizeAlpha(big);
  assert.equal(alphaCounts(hard).partial, 0);
  const token = fitInteger(hard, 40, 40);
  assert.equal(token.direction, "down");
  assert.equal(token.factor, Math.ceil(924 / 40));
  assert.equal(token.image.width, 40);
  assert.equal(token.image.height, 40);
  assert.equal(alphaCounts(token.image).partial, 0, "no partial alpha appears");
  const colours = new Set();
  for (let i = 0; i < hard.data.length; i += 4) colours.add(hard.data.slice(i, i + 4).join(","));
  for (let i = 0; i < token.image.data.length; i += 4) if (token.image.data[i + 3]) assert.ok(colours.has(token.image.data.slice(i, i + 4).join(",")), "a colour of the input");
  const box = maskBox(token.image.data.filter((_, i) => i % 4 === 3), 40, 40);
  assert.ok(Math.abs(box.x + box.w / 2 - 20) <= 1 && Math.abs(box.y + box.h / 2 - 20) <= 1, "the content is centred");
  const token64 = fitInteger(hard, 64, 64);
  assert.equal(token64.factor, Math.ceil(924 / 64));
  // a fully clear picture: a clear canvas of the logical size
  assert.equal(alphaCounts(fitInteger(picture(8, 8, () => [9, 9, 9, 0]), 4, 4).image).clear, 16);
});

test("MASK_COMPOSITE_1 Part 3: the token's box sampling — a block's mean over its solid pixels, alpha on or off, pixel art exact", () => {
  // pixel art drawn at 4×: box gives back the logical pixels exactly, as nearest does
  const logical = picture(10, 10, (x, y) => ((x + y) % 3 ? [x * 20, y * 20, 100, 255] : [0, 0, 0, 0]));
  const drawn = picture(40, 40, (x, y) => px(logical, x >> 2, y >> 2));
  assert.deepEqual(fitInteger(drawn, 10, 10, { content: "whole", sample: "box" }).image.data, logical.data);
  assert.deepEqual(fitInteger(drawn, 10, 10, { content: "whole" }).image.data, logical.data);
  // a painted block (a fine checker of two colours): nearest picks one, box the mean
  const fine = picture(8, 8, (x, y) => ((x + y) % 2 ? [200, 100, 0, 255] : [0, 100, 200, 255]));
  assert.deepEqual(px(fitInteger(fine, 2, 2, { content: "whole", sample: "box" }).image, 0, 0), [100, 100, 100, 255]);
  assert.deepEqual(px(fitInteger(fine, 2, 2, { content: "whole" }).image, 0, 0), [0, 100, 200, 255]);
  // the edge: a block under half solid is clear, at half or more solid; the clear pixels lend no colour
  const edge = picture(4, 2, (x, y) => (x < 2 ? (y === 0 && x === 0 ? [255, 0, 0, 255] : [0, 0, 0, 0]) : x === 2 ? [0, 255, 0, 255] : [9, 9, 9, 0]));
  const fit = fitInteger(edge, 2, 1, { content: "whole", sample: "box" });
  assert.deepEqual(px(fit.image, 0, 0), [0, 0, 0, 0], "1 of 4 solid: clear");
  assert.deepEqual(px(fit.image, 1, 0), [0, 255, 0, 255], "2 of 4 solid: on, the solid pixels' colour");
  assert.equal(alphaCounts(fit.image).partial, 0);
  // up is replication whichever sample is asked
  assert.deepEqual(fitInteger(logical, 40, 40, { content: "whole", sample: "box" }).image.data, drawn.data);
});

test("MASK_COMPOSITE_1: the guide (the mask's region flat magenta), the markup (a red outline round the mask's box), the measures", () => {
  const src = source();
  const guide = guideImage(src, mask20());
  assert.deepEqual(px(guide, 15, 15), [255, 0, 255, 255]);
  assert.deepEqual(px(guide, 40, 5), px(src, 40, 5));
  const markup = markupLayer(mask20(), 2);
  assert.equal(px(markup, 15, 15)[3], 0, "inside the box is clear");
  assert.deepEqual(px(markup, 9, 15), [230, 20, 20, 255], "the outline");
  assert.equal(px(markup, 40, 40)[3], 0);
  assert.equal(markupLayer(viaPng(boxMask(64, 64, { x: 0, y: 0, w: 0, h: 0 }))), null);
  const candidate = picture(64, 64, (x, y) => px(src, x, y).map((v, c) => (c === 3 ? v : 255 - v)));
  const outside = changedShare(src, candidate, mask20());
  assert.equal(outside.pixels, 64 * 64 - 400);
  assert.ok(outside.share > 0.9);
  const { image } = compositeProtected(src, candidate, mask20());
  assert.equal(changedShare(src, image, mask20()).moved, 0, "0 outside after the composite");
  assert.equal(changedShare(src, image, mask20(), { region: "inside" }).pixels, 400);
  const seam = seamReport(src, candidate, mask20());
  assert.equal(seam.edgePairs, 80);
  assert.ok(seam.seamPairs > 40 && seam.boxes.length >= 1, "an inverted candidate shows a seam at the edge");
  const same = seamReport(src, src, mask20());
  assert.equal(same.seamPairs, 0);
  assert.deepEqual(same.boxes, []);
});
