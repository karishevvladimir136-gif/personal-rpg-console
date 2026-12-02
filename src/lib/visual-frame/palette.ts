// MERGE_PLAY_2 a4.3: the palette in words. Eight swatches drawn from the campaign's style reference (k-means on the
// picture, once, deterministic), the reference's mean HSV saturation and value (contract 1: the grade's target, the same
// math as grade.ts meanSatVal), the words both painters read beside the look words («only this palette: …; muted,
// overcast; no bright greens» — the mood words derived from the swatches, never fixed), and the battle's side colours
// from the palette (owner decision 3). Pure: the browser computes the numbers on a canvas when a look is picked and
// posts them; the server stores them as the palette card (palette-card.ts) beside the reference.

export type Swatch = { hex: string; share: number };
export type LookStats = { saturation: number; value: number };
/** What the client and the painters read of a campaign's style: its palette, the reference's stats, whether the map
 * twin (amendment 4.2) exists. */
export type StyleLook = { styleId: string; palette: Swatch[]; saturation: number; value: number; mapTwin: boolean };
export const PALETTE_SIZE = 8;

type Pixels = Uint8ClampedArray | Uint8Array;
const round3 = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** HSV of an 8-bit colour: hue 0–360, saturation and value 0–1. */
export function hsvOf(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max / 255 };
}
export function rgbOfHsv(h: number, s: number, v: number): [number, number, number] {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
export const hexOf = (rgb: readonly number[]) => `#${rgb.map((n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0")).join("")}`;
export function rgbOfHex(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The reference's mean HSV saturation and value over its opaque pixels (RGBA rows) — contract 1's numbers. */
export function referenceStats(rgba: Pixels, width: number, height: number): LookStats {
  let s = 0, v = 0, n = 0;
  const total = Math.min(width * height, Math.floor(rgba.length / 4));
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (rgba[o + 3] < 128) continue;
    const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    s += max === 0 ? 0 : (max - min) / max;
    v += max / 255;
    n++;
  }
  return n ? { saturation: round3(s / n), value: round3(v / n) } : { saturation: 0, value: 0 };
}

/** Eight swatches by k-means in RGB: the pixels sampled on a fixed grid (≤ ~6000), the centres seeded from equal bins
 * of the samples sorted by brightness, Lloyd's steps until nothing moves (≤ 30); an empty cluster takes the sample
 * farthest from its centre. No randomness anywhere: the same pixels give the same swatches. Sorted by share. */
export function kmeansPalette(rgba: Pixels, width: number, height: number, k = PALETTE_SIZE): Swatch[] {
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 6000)));
  const samples: number[] = [];
  for (let y = Math.floor(step / 2); y < height; y += step) for (let x = Math.floor(step / 2); x < width; x += step) {
    const o = (y * width + x) * 4;
    if (o + 3 >= rgba.length || rgba[o + 3] < 128) continue;
    samples.push(rgba[o], rgba[o + 1], rgba[o + 2]);
  }
  const n = samples.length / 3;
  if (!n) return [];
  const kk = Math.max(1, Math.min(k, n));
  const luma = (i: number) => 0.299 * samples[i * 3] + 0.587 * samples[i * 3 + 1] + 0.114 * samples[i * 3 + 2];
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => luma(a) - luma(b) || a - b);
  const centres: number[] = [];
  for (let c = 0; c < kk; c++) {
    const from = Math.floor((c * n) / kk), to = Math.max(from + 1, Math.floor(((c + 1) * n) / kk));
    let r = 0, g = 0, b = 0;
    for (let j = from; j < to; j++) { const i = order[j]; r += samples[i * 3]; g += samples[i * 3 + 1]; b += samples[i * 3 + 2]; }
    centres.push(r / (to - from), g / (to - from), b / (to - from));
  }
  const assign = new Int32Array(n).fill(-1);
  const distance = (i: number, c: number) => {
    const dr = samples[i * 3] - centres[c * 3], dg = samples[i * 3 + 1] - centres[c * 3 + 1], db = samples[i * 3 + 2] - centres[c * 3 + 2];
    return dr * dr + dg * dg + db * db;
  };
  for (let round = 0; round < 30; round++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      let best = 0, bestD = Infinity;
      for (let c = 0; c < kk; c++) { const d = distance(i, c); if (d < bestD) { bestD = d; best = c; } }
      if (assign[i] !== best) { assign[i] = best; moved = true; }
    }
    const sums = new Float64Array(kk * 4);
    for (let i = 0; i < n; i++) { const c = assign[i]; sums[c * 4] += samples[i * 3]; sums[c * 4 + 1] += samples[i * 3 + 1]; sums[c * 4 + 2] += samples[i * 3 + 2]; sums[c * 4 + 3]++; }
    for (let c = 0; c < kk; c++) {
      if (sums[c * 4 + 3]) { centres[c * 3] = sums[c * 4] / sums[c * 4 + 3]; centres[c * 3 + 1] = sums[c * 4 + 1] / sums[c * 4 + 3]; centres[c * 3 + 2] = sums[c * 4 + 2] / sums[c * 4 + 3]; continue; }
      // an empty cluster: the sample farthest from its own centre (the first such), so k colours stay k
      let far = 0, farD = -1;
      for (let i = 0; i < n; i++) { const d = distance(i, assign[i]); if (d > farD) { farD = d; far = i; } }
      centres[c * 3] = samples[far * 3]; centres[c * 3 + 1] = samples[far * 3 + 1]; centres[c * 3 + 2] = samples[far * 3 + 2];
      assign[far] = c;
      moved = true;
    }
    if (!moved) break;
  }
  const counts = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const c = assign[i];
    const hex = hexOf([centres[c * 3], centres[c * 3 + 1], centres[c * 3 + 2]]);
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  return [...counts].map(([hex, count]) => ({ hex, share: round3(count / n) })).sort((a, b) => b.share - a.share || a.hex.localeCompare(b.hex));
}

/** A palette as the client posts it and the server keeps it: ≤ 8 swatches of «#rrggbb» with shares 0–1; else null. */
export function parsePalette(raw: unknown): Swatch[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > PALETTE_SIZE) return null;
  const out: Swatch[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") return null;
    const { hex, share } = row as Record<string, unknown>;
    if (typeof hex !== "string" || !rgbOfHex(hex) || typeof share !== "number" || !Number.isFinite(share) || share < 0 || share > 1) return null;
    out.push({ hex: hex.toLowerCase(), share: round3(share) });
  }
  return out;
}
export const isUnit = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

// ---- the words ----

/** A swatch in plain words: tone, chroma and hue (greys by lightness, with a warm or cool tint). */
export function colourName(hex: string): string {
  const rgb = rgbOfHex(hex);
  if (!rgb) return "grey";
  const { h, s, v } = hsvOf(...rgb);
  if (s < 0.12 || v < 0.1) {
    const grey = v < 0.15 ? "near-black" : v < 0.3 ? "charcoal" : v < 0.55 ? "dark grey" : v < 0.75 ? "grey" : v < 0.9 ? "pale grey" : "off-white";
    const tint = s >= 0.05 && v >= 0.15 ? (h < 70 || h >= 330 ? "warm " : h >= 150 && h < 270 ? "cool " : "") : "";
    return `${tint}${grey}`;
  }
  const hue = h < 12 ? "red" : h < 28 ? (v < 0.55 ? "brown" : "rust") : h < 45 ? (v < 0.55 ? "brown" : s < 0.6 ? "ochre" : "orange")
    : h < 70 ? (v < 0.55 ? "olive" : "yellow") : h < 100 ? (v < 0.5 ? "olive green" : "yellow-green") : h < 150 ? "green" : h < 185 ? "teal"
    : h < 205 ? "teal blue" : h < 250 ? "blue" : h < 290 ? "violet" : h < 330 ? "purple" : h < 350 ? "rose" : "red";
  const tone = v < 0.32 ? "dark" : v > 0.78 ? (s < 0.35 ? "pale" : "light") : "";
  const chroma = s < 0.3 ? "muted" : s > 0.65 ? "vivid" : "";
  return [tone, chroma, hue].filter(Boolean).join(" ");
}

const FAMILIES = [
  { name: "greens", has: (h: number) => h >= 75 && h < 165 },
  { name: "blues", has: (h: number) => h >= 190 && h < 260 },
  { name: "reds", has: (h: number) => h >= 340 || h < 20 },
] as const;
const warmHue = (h: number) => h < 70 || h >= 330;
const coolHue = (h: number) => h >= 150 && h < 270;

/** The mood of a palette in words, read from its swatches (weighted by share): how saturated, how light, the light it
 * suggests (overcast, misty, sunlit), warm or cool; and the bright colour families it lacks («no bright greens»). */
export function paletteMood(palette: readonly Swatch[]): { mood: string[]; never: string[] } {
  const rows = palette.map((row) => ({ ...hsvOf(...(rgbOfHex(row.hex) ?? [0, 0, 0])), share: row.share }));
  const weight = rows.reduce((sum, row) => sum + row.share, 0) || 1;
  const S = rows.reduce((sum, row) => sum + row.s * row.share, 0) / weight;
  const V = rows.reduce((sum, row) => sum + row.v * row.share, 0) / weight;
  // a tint counts from 6 % saturation (a cool grey is cool), as colourName tints its greys
  const warm = rows.filter((row) => row.s >= 0.06 && warmHue(row.h)).reduce((sum, row) => sum + row.share, 0) / weight;
  const cool = rows.filter((row) => row.s >= 0.06 && coolHue(row.h)).reduce((sum, row) => sum + row.share, 0) / weight;
  const mood: string[] = [];
  if (S < 0.18) mood.push("muted"); else if (S < 0.32) mood.push("subdued"); else if (S > 0.5) mood.push("rich");
  if (V < 0.3) mood.push("dark"); else if (V < 0.45) mood.push("dim"); else if (V > 0.72) mood.push("light");
  if (S < 0.25 && V >= 0.35 && V <= 0.72) mood.push("overcast");
  else if (S < 0.25 && V > 0.72) mood.push("misty");
  else if (warm > cool + 0.2 && V > 0.5 && S >= 0.25) mood.push("sunlit");
  if (warm - cool > 0.25) mood.push("warm"); else if (cool - warm > 0.15) mood.push("cool");
  const never = FAMILIES.filter((family) => !rows.some((row) => family.has(row.h) && row.s >= 0.45 && row.v >= 0.3)).map((family) => `no bright ${family.name}`);
  return { mood, never };
}

/** The palette line both painters read beside the look words; empty when there is no palette. */
export function paletteWords(palette: readonly Swatch[] | null | undefined): string {
  if (!palette?.length) return "";
  const { mood, never } = paletteMood(palette);
  const colours = palette.map((row) => `${colourName(row.hex)} (${row.hex})`).join(", ");
  return `Only this palette: ${colours}${mood.length ? `; ${mood.join(", ")}` : ""}${never.length ? `; ${never.join(", ")}` : ""}.`;
}

// ---- owner decision 3: the battle's side colours from the campaign's look ----

/** Relative luminance (WCAG) of an 8-bit colour. */
export function luminance(rgb: readonly number[]): number {
  const lin = (c: number) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}
export const contrastRatio = (a: readonly number[], b: readonly number[]) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const hueDistance = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** The dark ground a side's rim and figure stand against (the UI's charcoal). */
export const SIDE_GROUND = "#1d1b18";

/** One side's colour, made legible: its hue kept, saturation 0.45–0.8, value raised (then saturation eased) until it
 * stands at least 3.2 : 1 against the charcoal, and kept below a glare. */
function legibleSide(h: number, s: number, v: number): string {
  let sat = clamp(s, 0.45, 0.8), val = clamp(v, 0.7, 0.95);
  const ground = rgbOfHex(SIDE_GROUND)!;
  for (let i = 0; i < 24 && contrastRatio(rgbOfHsv(h, sat, val), ground) < 3.2; i++) { if (val < 1) val = Math.min(1, val + 0.05); else sat = Math.max(0.3, sat - 0.05); }
  for (let i = 0; i < 12 && luminance(rgbOfHsv(h, sat, val)) > 0.62; i++) val -= 0.04;
  return hexOf(rgbOfHsv(h, sat, val));
}

/** Today's hues: the party's verdigris, the foes' rust. */
const VERDIGRIS_HUE = 172, RUST_HUE = 18;
/** The party's and the foes' colours from the palette (the rule of owner decision 3): the party takes the palette's
 * most saturated cool swatch, the foes its most saturated warm swatch at least 90° of hue away — a swatch counts as a
 * colour from 15 % saturation; where the palette has no such colour, that side keeps today's hue (verdigris, rust; the
 * rust turned half round from the party when it would sit too close). Both are made legible on the dark ground
 * (saturation 0.45–0.8, raised to ≥ 3.2 : 1). Null without a palette (the renderer keeps today's colours as they are). */
export function sideColorsOf(palette: readonly Swatch[] | null | undefined): { party: string; foe: string } | null {
  if (!palette?.length) return null;
  const rows = palette.map((row) => ({ ...hsvOf(...(rgbOfHex(row.hex) ?? [0, 0, 0])), share: row.share })).filter((row) => row.s >= 0.15 && row.v >= 0.12);
  const most = (list: typeof rows) => [...list].sort((a, b) => b.s - a.s || b.share - a.share)[0] ?? null;
  const party = most(rows.filter((row) => coolHue(row.h))) ?? { h: VERDIGRIS_HUE, s: 0.5, v: 0.7, share: 0 };
  const foe = most(rows.filter((row) => warmHue(row.h) && hueDistance(row.h, party.h) >= 90))
    ?? { h: hueDistance(RUST_HUE, party.h) >= 90 ? RUST_HUE : (party.h + 180) % 360, s: 0.6, v: 0.75, share: 0 };
  return { party: legibleSide(party.h, party.s, party.v), foe: legibleSide(foe.h, foe.s, foe.v) };
}
