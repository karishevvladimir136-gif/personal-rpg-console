// EFFECTS_1 Part 2: the five condition marks as procedural glyphs — a few SVG paths on a 16 × 16 grid written here, no
// icon file: prone (a figure lying), burning (a flame), blinded (an eye struck through), poisoned (a drop and bubbles),
// grappled (two links of a chain). Drawn beside a figure in both views for as long as the condition is on record.
import type { MarkGlyph } from "../live2d/engine/effects.ts";

export type GlyphPart = { d: string; fill?: string; stroke?: string; width?: number };
/** A circle as a path: two half arcs. */
const disc = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
export const GLYPHS: Record<MarkGlyph, { title: [string, string]; parts: GlyphPart[] }> = {
  prone: { title: ["лежит", "prone"], parts: [
    { d: "M2 12.5h12", stroke: "#8c7a5b", width: 1.2 },
    { d: disc(3.6, 8.8, 1.9), fill: "#efe3c6" },
    { d: "M6.2 7.6h7.2a1.2 1.2 0 0 1 0 2.4H6.2Z", fill: "#efe3c6" },
  ] },
  burning: { title: ["горит", "burning"], parts: [
    { d: "M8 1.2C10.8 4.6 13 6.8 12.4 10.4 11.9 13.6 9.8 15 8 15S4.1 13.6 3.6 10.4C3.2 7.9 5 6.6 5.6 4.2 6.6 6 7.6 6.2 8 1.2Z", fill: "#e8641c" },
    { d: "M8 6.4C9.6 8.4 10.6 9.6 10.2 11.4 9.9 12.9 9 13.6 8 13.6S6.1 12.9 5.8 11.4C5.6 10 6.6 9.4 7 8.2 7.4 9 7.8 9 8 6.4Z", fill: "#ffd35a" },
  ] },
  blinded: { title: ["ослеплён", "blinded"], parts: [
    { d: "M1 8Q8 1.6 15 8Q8 14.4 1 8Z", fill: "#d9d2c2" },
    { d: disc(8, 8, 2.3), fill: "#3b3226" },
    { d: "M2.5 13.5L13.5 2.5", stroke: "#c8321e", width: 1.8 },
  ] },
  poisoned: { title: ["отравлен", "poisoned"], parts: [
    { d: "M7 1.5C7 1.5 11.6 7.4 11.6 10.2A4.6 4.6 0 0 1 2.4 10.2C2.4 7.4 7 1.5 7 1.5Z", fill: "#7cbf2a" },
    { d: disc(5.4, 10.4, 1.1), fill: "#d9f39b" },
    { d: disc(13.2, 3.6, 1.3), fill: "#a6d94a" },
    { d: disc(13.8, 7.6, 0.9), fill: "#a6d94a" },
  ] },
  grappled: { title: ["схвачен", "grappled"], parts: [
    { d: "M2.6 4.2h5.2a2.6 2.6 0 0 1 0 5.2H2.6a2.6 2.6 0 0 1 0-5.2Z", stroke: "#c9c2b4", width: 1.6 },
    { d: "M8.2 6.6h5.2a2.6 2.6 0 0 1 0 5.2H8.2a2.6 2.6 0 0 1 0-5.2Z", stroke: "#e6dfcf", width: 1.6 },
  ] },
};
