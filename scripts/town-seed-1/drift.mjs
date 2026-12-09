// TOWN_SEED_1 Part 3: how far a painting strayed from its plan ($0, pure). For every lot of the plan, the plan's own render
// around the lot (the lot and two tiles round it, as edges) is looked for in the painting within ±10 tiles; the offset of
// the best match (a little in favour of no offset, so a regular grid does not match the next block) is how far the stop's
// place moved — more than two ruler squares (8 tiles) is a fail. The water: each plan tile's painted colour is sorted
// into «water» or «land» by the nearer of the two means the plan's own water and land tiles give; the share of the plan's
// water that stayed water and of the painted water that the plan has (and their overlap, IoU) say whether the river and
// the basin are where the plan put them.
// MERGE_ROUND_2 decision 11: the check itself now lives in the app (src/lib/live2d/engine/town-plan-drift.ts), where it
// gates the app's painter over the plan; this script keeps the contact sheet's drawing and re-exports the check.
export { ART, planDrift, toArt } from "../../src/lib/live2d/engine/town-plan-drift.ts";

/** The contact sheet's half: a picture at 640 × 384 with every lot outlined where the plan has it (yellow) and a dot where
 * the match found it (green kept, red moved, grey unclear). RGBA rows. */
export function markedHalf(picture, plan, drift) {
  const W = 640, H = 384, out = new Uint8ClampedArray(W * H * 4), sx = picture.width / W, sy = picture.height / H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (Math.floor(y * sy) * picture.width + Math.floor(x * sx)) * 4, o = (y * W + x) * 4;
    out[o] = picture.data[i]; out[o + 1] = picture.data[i + 1]; out[o + 2] = picture.data[i + 2]; out[o + 3] = 255;
  }
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; };
  const k = W / plan.cols;
  plan.lots.forEach((lot, i) => {
    const x0 = Math.round(lot.rect.x * k), y0 = Math.round(lot.rect.y * k), x1 = Math.round((lot.rect.x + lot.rect.w) * k), y1 = Math.round((lot.rect.y + lot.rect.h) * k);
    for (let x = x0; x <= x1; x++) { put(x, y0, [255, 214, 64]); put(x, y1, [255, 214, 64]); }
    for (let y = y0; y <= y1; y++) { put(x0, y, [255, 214, 64]); put(x1, y, [255, 214, 64]); }
    const row = drift?.lots[i];
    if (!row) return;
    const cx = Math.round((lot.at.x * plan.cols + row.moved.tiles.x) * k), cy = Math.round((lot.at.y * plan.rows + row.moved.tiles.y) * k);
    const c = row.verdict === "kept" ? [40, 220, 90] : row.verdict === "moved" ? [240, 50, 40] : [160, 160, 160];
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dy * dy <= 16) put(cx + dx, cy + dy, dx * dx + dy * dy >= 9 ? [20, 20, 20] : c);
  });
  return { width: W, height: H, data: out };
}
/** Pictures of the same width stacked, or of the same height side by side. */
export function joinPictures(list, across) {
  const width = across ? list.reduce((s, p) => s + p.width, 0) : list[0].width, height = across ? list[0].height : list.reduce((s, p) => s + p.height, 0);
  const out = new Uint8ClampedArray(width * height * 4);
  let at = 0;
  for (const p of list) {
    for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4, o = across ? (y * width + at + x) * 4 : ((at + y) * width + x) * 4;
      out[o] = p.data[i]; out[o + 1] = p.data[i + 1]; out[o + 2] = p.data[i + 2]; out[o + 3] = 255;
    }
    at += across ? p.width : p.height;
  }
  return { width, height, data: out };
}
