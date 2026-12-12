// TOWN_FILM_1 Part 2: where the painted cut-outs stand and where their name plates go — pure functions of the frame
// (no React, no I/O), used by the film's town frame (town-frame.tsx) and checked by tests/town-film-1.test.mjs.

/** TOWN_FILM_1 Part 2: where a painted cut-out stands. A cut-out rises from its feet, so ten of them round a place's point
 * (the rings' standAt, frame.ts) cover the place and, at a place by the town's edge, run off the frame's top: at a place
 * they stand side by side in front of its point — one row, or two when more than four are there (the back row just
 * below the point, the front row lower and half a step over). In art pixels of the 320 × 192 town. */
export function cutoutStand(point: { x: number; y: number }, index: number, count: number, square: boolean): { x: number; y: number } {
  const rows = count > 4 ? 2 : 1, back = rows === 2 ? Math.ceil(count / 2) : count;
  const row = index < back ? 0 : 1, n = row ? count - back : back, i = row ? index - back : index, step = 8.5;
  const dy = rows === 1 ? (square ? 3 : 6) : row === 0 ? (square ? -1 : 3) : (square ? 6 : 10);
  return { x: Number((point.x + ((i - (n - 1) / 2) * step + (row ? step / 2 : 0)) / 320).toFixed(4)), y: Number((point.y + dy / 192).toFixed(4)) };
}

/** The name plates that fit: the lit first, then front (lower on the frame) to back; each tries its own place and one
 * step lower, and is left off when both overlap a plate already placed. The width is estimated from the name (22 px
 * semibold: about 11.5 px a letter and the padding), so the placement is a function of the frame alone. */
export function placePlates<T extends { name: string; left: number; top: number; lit: boolean; y: number }>(rows: (T | null)[]): T[] {
  const H = 30, placed: { x0: number; x1: number; y0: number; y1: number }[] = [], out: T[] = [];
  const order = rows.filter((r): r is T => r !== null).sort((a, b) => Number(b.lit) - Number(a.lit) || b.y - a.y);
  for (const row of order) {
    const half = (row.name.length * 11.5 + 24) / 2;
    for (const dy of [0, H]) {
      const box = { x0: row.left - half, x1: row.left + half, y0: row.top + dy, y1: row.top + dy + H };
      if (placed.some((p) => box.x0 < p.x1 + 4 && box.x1 > p.x0 - 4 && box.y0 < p.y1 && box.y1 > p.y0)) continue;
      placed.push(box); out.push({ ...row, top: row.top + dy }); break;
    }
  }
  return out;
}
