// ENGINE_2D_1 Part 5: where the names go over a canvas. Every label is DOM text at
// the 13 px floor; it is tried above its point, then below, right and left, and
// takes the first spot that covers no token (a figure, a person's ring, the party),
// no other mark and no label already placed, inside the canvas. A label with no such
// spot is left out (the name still shows on hover or tap) — a label never covers a token.

export const LABEL_FLOOR_PX = 13;
export type Box = { left: number; top: number; width: number; height: number };
export type LabelRequest = { key: string; text: string; x: number; y: number; /** the half-size of what is labelled */ r: number; fontPx?: number };
export type PlacedLabel = { key: string; text: string; left: number; top: number; width: number; height: number; fontPx: number; side: "above" | "below" | "right" | "left" };

/** A label's box for its text at a font size: wide letters (Cyrillic, capitals) counted generously. */
export function labelSize(text: string, fontPx = LABEL_FLOOR_PX): { width: number; height: number } {
  return { width: Math.ceil(text.length * fontPx * 0.56 + 8), height: Math.ceil(fontPx * 1.3 + 2) };
}
const overlaps = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

export function placeLabels(requests: readonly LabelRequest[], obstacles: readonly (Box & { key?: string })[], area: { width: number; height: number }): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  for (const row of requests) {
    const fontPx = Math.max(LABEL_FLOOR_PX, row.fontPx ?? LABEL_FLOOR_PX);
    const { width, height } = labelSize(row.text, fontPx);
    const gap = 2;
    const options: { side: PlacedLabel["side"]; left: number; top: number }[] = [
      { side: "above", left: row.x - width / 2, top: row.y - row.r - gap - height },
      { side: "below", left: row.x - width / 2, top: row.y + row.r + gap },
      { side: "right", left: row.x + row.r + gap, top: row.y - height / 2 },
      { side: "left", left: row.x - row.r - gap - width, top: row.y - height / 2 },
    ];
    for (const option of options) {
      const box = { left: Math.round(option.left), top: Math.round(option.top), width, height };
      if (box.left < 0 || box.top < 0 || box.left + width > area.width || box.top + height > area.height) {
        // Slide a label along the edge rather than lose it, when only the edge is in the way.
        if (option.side === "above" || option.side === "below") box.left = Math.round(Math.min(Math.max(0, box.left), area.width - width));
        if (box.left < 0 || box.top < 0 || box.left + width > area.width || box.top + height > area.height) continue;
      }
      if (obstacles.some((other) => other.key !== row.key && overlaps(box, other))) continue;
      if (placed.some((other) => overlaps(box, other))) continue;
      placed.push({ key: row.key, text: row.text, ...box, fontPx, side: option.side });
      break;
    }
  }
  return placed;
}

/** The corner the zoom buttons take (zoom-controls.tsx): no label goes under them. */
export const zoomButtonsBox = (area: { width: number; height: number }): Box & { key: string } => ({ key: "zoom-buttons", left: area.width - 104, top: area.height - 56, width: 104, height: 56 });
