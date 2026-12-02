// MERGE_PLAY_2: the previews' stand-in for a campaign's look — what the pipeline fills from the campaign's stored
// reference stats in play (surface-states.ts). Synthetic fixtures only.
import { DEFAULT_GRADE_STRENGTH, type EngineGrade, type SatVal } from "@/lib/live2d/engine/grade";
import type { SideColors } from "@/lib/live2d/engine/battle-state";

/** The style references' mean HSV saturation and value, measured once on a 64-px copy of each picture
 * (`public/preview/live2d/greywater/style.jpg`, `public/preview/live2d/coast/style.jpg`) — the same mean `meanSatVal` takes. */
export const PREVIEW_REFERENCE: Record<"greywater" | "coast", SatVal> = {
  greywater: { saturation: 0.136, value: 0.443 },
  coast: { saturation: 0.078, value: 0.572 },
};
/** Two side colours taken from the Greywater look (slate and rust-ochre), for `?sides=look`. */
export const PREVIEW_SIDES: SideColors = { party: "#5d7f96", foe: "#a3552e" };

/** `?grade=` — absent or 0: no grade; `1`, `0.6`…: that strength; `on`: the default 0.6. */
export function previewGrade(param: string | undefined, reference: SatVal = PREVIEW_REFERENCE.greywater): EngineGrade | null {
  if (!param) return null;
  const strength = param === "on" ? DEFAULT_GRADE_STRENGTH : Number(param);
  return Number.isFinite(strength) && strength > 0 ? { ...reference, strength: Math.min(1, strength) } : null;
}
/** `?sides=look` — the look's two colours; `?sides=4f7a8c,a8643a` — these; else none (today's verdigris and rust). */
export function previewSides(param: string | undefined): SideColors | null {
  if (!param) return null;
  if (param === "look") return PREVIEW_SIDES;
  const [party, foe] = param.split(",").map((row) => row.trim().replace(/^#?/, "#"));
  return /^#[0-9a-f]{3,6}$/i.test(party ?? "") && /^#[0-9a-f]{3,6}$/i.test(foe ?? "") ? { party, foe } : null;
}
