// VIEWS_1 Part 2 item 6 (bug 9): where a hotspot's card goes. Under the point, centred, as before — unless the card would
// run past the right edge of the picture: then it flips to the left of the point (its right edge just left of the ring),
// level with it. A card that would run past the left edge starts at the point instead. Pure: CSS pixels in, a style out.
export const TIP_MAX_PX = 320;
/** A card's width, estimated from its text (13 px type, about 7 px a character, the padding), never wider than its cap. */
export const tipWidth = (text: string, area: number) => Math.min(TIP_MAX_PX, Math.round(area * 0.8), Math.round(text.length * 7 + 20));

export type TipPlace = { side: "below" | "left" | "right"; left?: number; right?: number; top: number; transform: string };
export function tipPlace(input: { cx: number; cy: number; r: number; width: number; height: number; text: string }): TipPlace {
  const est = tipWidth(input.text, input.width), margin = 8;
  if (input.cx + est / 2 > input.width - margin) {
    return { side: "left", right: Math.max(margin, input.width - (input.cx - input.r - 6)), top: Math.max(margin, Math.min(input.height - 40, input.cy - 14)), transform: "none" };
  }
  if (input.cx - est / 2 < margin) return { side: "right", left: Math.max(margin, input.cx - 12), top: input.cy + input.r + 6, transform: "none" };
  return { side: "below", left: input.cx, top: input.cy + input.r + 6, transform: "translateX(-50%)" };
}
