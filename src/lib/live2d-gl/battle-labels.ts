// ENGINE_2D_3B Part 1: where a battlefield feature's name goes — beside the feature, never on its own cells (as the
// scene's names sit beside their things). A feature is one or more blocks of cells; the name is tried above, below,
// right and left of each block (the largest first) and takes the first spot inside the canvas that covers no cell of
// the feature, no token, no other name — and, if it can, no cell of another feature. A name with no such spot is
// left out rather than laid over a token.
import { LABEL_FLOOR_PX, labelSize, type Box, type PlacedLabel } from "./labels.ts";

export type FeatureLabelRequest = { key: string; text: string; /** the feature's blocks of cells, each as one box (CSS pixels) */ blocks: Box[]; fontPx?: number };
const overlaps = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

export function placeFeatureLabels(requests: readonly FeatureLabelRequest[], obstacles: readonly Box[], area: { width: number; height: number }): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const gap = 3;
  for (const row of requests) {
    const fontPx = Math.max(LABEL_FLOOR_PX, row.fontPx ?? LABEL_FLOOR_PX);
    const { width, height } = labelSize(row.text, fontPx);
    const blocks = [...row.blocks].sort((a, b) => b.width * b.height - a.width * a.height);
    const others = requests.filter((other) => other.key !== row.key).flatMap((other) => other.blocks);
    const options = blocks.flatMap((block) => {
      const cx = block.left + block.width / 2, cy = block.top + block.height / 2;
      return [
        { side: "above" as const, left: cx - width / 2, top: block.top - gap - height },
        { side: "below" as const, left: cx - width / 2, top: block.top + block.height + gap },
        { side: "right" as const, left: block.left + block.width + gap, top: cy - height / 2 },
        { side: "left" as const, left: block.left - gap - width, top: cy - height / 2 },
      ];
    });
    const fits = (avoidOthers: boolean) => {
      for (const option of options) {
        const box = { left: Math.round(option.left), top: Math.round(option.top), width, height };
        // slide along the canvas edge rather than lose the name, when only the edge is in the way
        if (option.side === "above" || option.side === "below") box.left = Math.round(Math.min(Math.max(0, box.left), area.width - width));
        else box.top = Math.round(Math.min(Math.max(0, box.top), area.height - height));
        if (box.left < 0 || box.top < 0 || box.left + width > area.width || box.top + height > area.height) continue;
        if (row.blocks.some((own) => overlaps(box, own)) || obstacles.some((other) => overlaps(box, other)) || placed.some((other) => overlaps(box, other))) continue;
        if (avoidOthers && others.some((other) => overlaps(box, other))) continue;
        return { key: row.key, text: row.text, ...box, fontPx, side: option.side };
      }
      return null;
    };
    const spot = fits(true) ?? fits(false);
    if (spot) placed.push(spot);
  }
  return placed;
}
