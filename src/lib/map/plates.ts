// FIX_FROM_FLAGS_1 Part 2 (flags 1, 8): one label layer for the three map tiers (the town, the place, the level) — the
// film's rule (TOWN_FILM_1 `src/lib/town-film/arrange.ts`, moved here with its tests): a plate per name, placed so that
// none covers another plate, a token or a place's own name; the full line on hover and in the list beside the map. A
// record's sentence («onsetter's lamp, unlit on its hook») is never written across the cells: its plate carries two words
// at most («Onsetter's lamp»). Pure: no React, no DOM.

/** Words a plate stops before: where a thing's sentence turns from its name to where it is or what state it is in. */
const STOP_EN = new Set([
  "in", "on", "at", "by", "to", "into", "onto", "from", "with", "without", "under", "over", "above", "below", "beside", "behind",
  "near", "down", "up", "along", "across", "through", "past", "beyond", "against", "for", "of", "off", "out", "round", "around",
  "towards", "toward", "between", "among", "inside", "outside", "is", "are", "was", "were", "that", "which", "where", "who",
  "and", "or", "but", "hanging", "tied", "lying", "standing", "leaning", "left", "set", "nailed", "propped", "piled", "stacked",
  "unlit", "lit", "burning", "open", "closed", "broken", "half", "still", "now",
]);
const STOP_RU = new Set([
  "в", "во", "на", "у", "под", "над", "за", "к", "ко", "с", "со", "по", "из", "от", "до", "возле", "около", "при", "перед",
  "между", "сквозь", "через", "вдоль", "без", "для", "о", "об", "и", "или", "но", "что", "который", "которая", "которое",
  "висит", "лежит", "стоит", "горит", "погасший", "открытый", "закрытый", "сломанный",
]);
const CUT = /\s*(?:[,;:()[\]{}—–→←↑↓]|\s-\s|\.\s|\.$|\s\+\s|\d+\s*(?:ft|фт|м|m)\b).*$/u;

/** A plate's name: the thing's own words before its sentence goes on (a comma, an arrow, a dash, a preposition or a
 * state word), two words at most, first letter capital. «Huw Bevan down the east passage → 60 ft» → «Huw Bevan». */
export function plateName(text: string, language: "en" | "ru" = "en"): string {
  const head = text.replace(CUT, "").trim() || text.trim();
  const stop = language === "ru" ? STOP_RU : STOP_EN;
  const words = head.split(/\s+/u).filter(Boolean);
  const kept: string[] = [];
  for (const [index, word] of words.entries()) {
    const bare = word.toLocaleLowerCase().replace(/[^\p{L}\p{N}'’-]/gu, "");
    if (index > 0 && stop.has(bare)) break;
    kept.push(word.replace(/[.,;:!?]+$/u, ""));
    if (kept.length === 2) break;
  }
  const name = kept.join(" ") || words[0] || text.trim();
  return name ? name[0].toLocaleUpperCase() + name.slice(1) : name;
}

export type PlateBox = { x0: number; x1: number; y0: number; y1: number };
const hits = (a: PlateBox, b: PlateBox, pad = 4) => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 && a.y1 > b.y0;

/** TOWN_FILM_1 Part 2's `placePlates`, as the film placed its name plates: the lit first, then front (lower on the frame)
 * to back; each tries its own place and one step lower, and is left off when both overlap a plate already placed. The
 * width is estimated from the name (22 px semibold: about 11.5 px a letter and the padding), so the placement is a
 * function of the frame alone. Kept byte-for-byte in its behaviour (the film's test pins it). */
export function placePlates<T extends { name: string; left: number; top: number; lit: boolean; y: number }>(rows: (T | null)[]): T[] {
  const H = 30, placed: PlateBox[] = [], out: T[] = [];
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

/** A thing to name on a map: its point (CSS pixels in the map's box), its full line, whether it matters most (lit). */
export type PlateRequest = { key: string; text: string; x: number; y: number; lit?: boolean };
/** A plate placed: the short name, the full line (hover and the list), its box, and the point its leader line goes to. */
export type Plate = { key: string; name: string; full: string; left: number; top: number; width: number; height: number; x: number; y: number; leader: boolean };

/** The plates of one map: the film's order (the lit, then front to back), each tried below its point, above it, then
 * right and left a step out — the first spot inside the map that covers no other plate and no obstacle (a token, a
 * place's name). A plate set away from its point gets a leader line to it; a name with no spot is left out of the map
 * (it stays in the list beside it). `fontPx` sizes the estimate (about 0.55 em a letter and the padding). */
export function placeMapPlates(requests: readonly PlateRequest[], obstacles: readonly PlateBox[], area: { width: number; height: number },
  options: { fontPx?: number; language?: "en" | "ru"; gap?: number } = {}): Plate[] {
  const fontPx = options.fontPx ?? 13, height = Math.round(fontPx * 1.6), gap = options.gap ?? 8;
  const placed: PlateBox[] = [], out: Plate[] = [];
  const order = [...requests].sort((a, b) => Number(!!b.lit) - Number(!!a.lit) || b.y - a.y || a.x - b.x);
  for (const row of order) {
    const name = plateName(row.text, options.language);
    const width = Math.round(name.length * fontPx * 0.56 + 16);
    const tries: [number, number, boolean][] = [
      [row.x - width / 2, row.y + gap, false], [row.x - width / 2, row.y - gap - height, false],
      [row.x + gap + 6, row.y - height / 2, false], [row.x - gap - 6 - width, row.y - height / 2, false],
      [row.x - width / 2, row.y + gap + height + 6, true], [row.x - width / 2, row.y - gap - 2 * height - 6, true],
      [row.x + gap + 24, row.y - height / 2, true], [row.x - gap - 24 - width, row.y - height / 2, true],
    ];
    for (const [left, top, far] of tries) {
      const box = { x0: left, x1: left + width, y0: top, y1: top + height };
      if (box.x0 < 0 || box.y0 < 0 || box.x1 > area.width || box.y1 > area.height) continue;
      if (placed.some((other) => hits(box, other)) || obstacles.some((other) => hits(box, other, 0))) continue;
      placed.push(box);
      out.push({ key: row.key, name, full: row.text, left: Math.round(left), top: Math.round(top), width, height, x: row.x, y: row.y, leader: far });
      break;
    }
  }
  return out;
}

/** How many plates overlap another plate or an obstacle (the check's count: 0 after). */
export function plateOverlaps(plates: readonly Pick<Plate, "left" | "top" | "width" | "height">[], obstacles: readonly PlateBox[] = []): number {
  const boxes = plates.map((row) => ({ x0: row.left, x1: row.left + row.width, y0: row.top, y1: row.top + row.height }));
  let count = 0;
  for (let i = 0; i < boxes.length; i++) {
    if (boxes.slice(i + 1).some((other) => hits(boxes[i], other, 0))) count++;
    if (obstacles.some((other) => hits(boxes[i], other, 0))) count++;
  }
  return count;
}
