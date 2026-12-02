// MERGE_PLAY_2 amendment 9 (continued): each die drawn in its own shape — d4 tetrahedron, d6 cube, d8 octahedron, d10
// trapezohedron, d12 dodecahedron, d20 icosahedron — as procedural outlines in a 100 × 100 box (no files). Pure geometry:
// the card component draws it; tests/merge-play-2-surface.test.mjs checks the shapes per die size.

export type Point = readonly [number, number];
export type DieGlyph = {
  sides: number;
  /** The silhouette, a closed polygon. */
  outline: readonly Point[];
  /** The edges drawn inside the silhouette (open polylines). */
  facets: readonly (readonly Point[])[];
  /** Where the number sits (the front face's centre) and its size. */
  label: { x: number; y: number; size: number };
};
export const DIE_SIDES = [4, 6, 8, 10, 12, 20] as const;

const round = (value: number) => Math.round(value * 10) / 10;
/** `count` points on a circle round (50, 50), the first at the top (or turned by `turn` of a step). */
function ring(count: number, radius: number, turn = 0, cy = 50): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + ((index + turn) * 2 * Math.PI) / count;
    return [round(50 + radius * Math.cos(angle)), round(cy + radius * Math.sin(angle))] as const;
  });
}

function d4(): DieGlyph {
  const a: Point = [50, 6], b: Point = [95, 88], c: Point = [5, 88], centre: Point = [50, 62];
  return { sides: 4, outline: [a, b, c], facets: [[a, centre], [b, centre], [c, centre]], label: { x: 50, y: 74, size: 24 } };
}
function d6(): DieGlyph {
  const outline: Point[] = [[12, 12], [88, 12], [88, 88], [12, 88]];
  // A bevel: the inner face's corners joined to the outline's.
  const inner: Point[] = [[20, 20], [80, 20], [80, 80], [20, 80]];
  return { sides: 6, outline, facets: [[...inner, inner[0]], ...inner.map((point, index) => [point, outline[index]] as const)], label: { x: 50, y: 62, size: 40 } };
}
function d8(): DieGlyph {
  const top: Point = [50, 3], right: Point = [95, 50], bottom: Point = [50, 97], left: Point = [5, 50];
  const l: Point = [24, 66], r: Point = [76, 66];
  // The front face is a triangle from the top vertex; the faces beside and below it close on the outline.
  return { sides: 8, outline: [top, right, bottom, left], facets: [[top, l, r, top], [l, left], [r, right], [l, bottom, r]], label: { x: 50, y: 56, size: 28 } };
}
function d10(): DieGlyph {
  const top: Point = [50, 3], right: Point = [96, 44], bottom: Point = [50, 97], left: Point = [4, 44];
  const l: Point = [27, 54], mid: Point = [50, 66], r: Point = [73, 54];
  // The upper kite is the face that shows the number; three edges run from it to the outline.
  return { sides: 10, outline: [top, right, bottom, left], facets: [[top, l, mid, r, top], [l, left], [r, right], [mid, bottom]], label: { x: 50, y: 48, size: 24 } };
}
function d12(): DieGlyph {
  const outline = ring(10, 47);
  const inner = ring(5, 27, 0, 52);
  // The front pentagon, each corner joined to every other outline vertex.
  return { sides: 12, outline, facets: [[...inner, inner[0]], ...inner.map((point, index) => [point, outline[index * 2]] as const)], label: { x: 50, y: 61, size: 28 } };
}
function d20(): DieGlyph {
  const outline = ring(6, 48);
  const tri: Point[] = [[50, 26], [76, 70], [24, 70]];
  // The front triangle and the edges from its corners to the hexagon, as the classic screen's d20 draws it.
  return {
    sides: 20, outline,
    facets: [[...tri, tri[0]], [tri[0], outline[0]], [tri[0], outline[1]], [tri[0], outline[5]], [tri[1], outline[1]], [tri[1], outline[2]], [tri[1], outline[3]], [tri[2], outline[3]], [tri[2], outline[4]], [tri[2], outline[5]]],
    label: { x: 50, y: 62, size: 26 },
  };
}

const GLYPHS: Record<number, () => DieGlyph> = { 4: d4, 6: d6, 8: d8, 10: d10, 12: d12, 20: d20 };
/** The die's own shape; a d100 is drawn as a d10; any other size has none (the card shows the number plain). */
export function dieGlyph(sides: number | null | undefined): DieGlyph | null {
  if (!sides) return null;
  return (GLYPHS[sides === 100 ? 10 : sides] ?? null)?.() ?? null;
}

/** An SVG `points` attribute. */
export const pointsAttr = (points: readonly Point[]) => points.map(([x, y]) => `${x},${y}`).join(" ");

/** «2d6+3» → { count: 2, sides: 6, modifier: 3 } (Latin or Cyrillic d/к); null when it is not a dice formula. */
export function parseDiceFormula(text: string | null | undefined): { count: number; sides: number; modifier: number } | null {
  const match = /^\s*(\d{0,2})\s*[dDкК]\s*(\d{1,3})\s*(?:([+−-])\s*(\d{1,3}))?\s*$/iu.exec(text ?? "");
  if (!match) return null;
  const count = match[1] ? Number(match[1]) : 1, sides = Number(match[2]);
  if (!count || !sides) return null;
  const modifier = match[4] ? Number(match[4]) * (match[3] === "+" ? 1 : -1) : 0;
  return { count, sides, modifier };
}
