// FIGHT_FEEL_1 Part 2 item 3: whom the foe goes for — the fight's suggestion, in the DM's line. INT average or better
// (10+): the caster, the wounded, the light-bearer, the one who hurt it; lower: the nearest, or the last to strike it.
// A want for the hero's death finishes a fallen hero when no one stands over them; the hungry and the mindless finish.
// Measured on the server from the battlefield (distance, sight). Pure.
import type { Field, Placement } from "../live2d/battle/contracts.ts";
import { distanceFeet, sight } from "../live2d/battle/geometry.ts";
import type { Contour, Lang } from "./contour.ts";

export type PartyTarget = { id: string; name: string; placement: Placement; hp: number | null; max: number | null; down: boolean; caster: boolean; light: boolean };
export type Suggestion = { id: string; name: string; why: "caster" | "wounded" | "light" | "hurt-it" | "nearest" | "struck-last" | "finish"; feet: number | null };

const WHY: Record<Lang, Record<Suggestion["why"], string>> = {
  en: { caster: "the caster", wounded: "the wounded", light: "the light-bearer", "hurt-it": "the one who hurt it", nearest: "the nearest", "struck-last": "the last to strike it", finish: "finish the fallen" },
  ru: { caster: "заклинатель", wounded: "раненый", light: "несёт свет", "hurt-it": "тот, кто его ранил", nearest: "ближайший", "struck-last": "последний, кто его ударил", finish: "добить упавшего" },
};

export function suggestTarget(input: { foe: { placement: Placement }; contour: Contour; party: readonly PartyTarget[]; field: Field; hitBy: string | null }): Suggestion | null {
  const { foe, contour, field } = input;
  const at = foe.placement;
  const seen = (row: PartyTarget) => at.x === null || at.y === null || row.placement.x === null || row.placement.y === null
    || sight(field, { x: at.x, y: at.y }, { x: row.placement.x, y: row.placement.y }).visible;
  const feet = (row: PartyTarget) => distanceFeet(at, row.placement, field.grid.feetPerCell);
  const standing = input.party.filter((row) => !row.down && seen(row));
  const pick = (rows: PartyTarget[], why: Suggestion["why"]): Suggestion | null => {
    const best = [...rows].sort((a, b) => (feet(a) ?? 999) - (feet(b) ?? 999))[0];
    return best ? { id: best.id, name: best.name, why, feet: feet(best) } : null;
  };
  // The hungry and the mindless finish what lies in reach; a want for their death finishes a fallen one nobody guards.
  const fallen = input.party.filter((row) => row.down && seen(row));
  if (fallen.length && (contour.want === "feed" || contour.never === "mindless")) return pick(fallen, "finish");
  if (fallen.length && contour.want === "kill" && contour.smartTargets) {
    const unguarded = fallen.filter((row) => !standing.some((other) => row.placement.x !== null && other.placement.x !== null && (distanceFeet(row.placement, other.placement, field.grid.feetPerCell) ?? 99) <= 5));
    if (unguarded.length) return pick(unguarded, "finish");
  }
  if (!standing.length) return null;
  if (contour.smartTargets) {
    const casters = standing.filter((row) => row.caster);
    if (casters.length) return pick(casters, "caster");
    const wounded = standing.filter((row) => row.hp !== null && row.max !== null && row.hp <= row.max / 2);
    if (wounded.length) return pick(wounded, "wounded");
    const light = standing.filter((row) => row.light);
    if (light.length) return pick(light, "light");
    const hurt = standing.filter((row) => row.id === input.hitBy);
    if (hurt.length) return pick(hurt, "hurt-it");
    return pick(standing, "nearest");
  }
  const struck = standing.filter((row) => row.id === input.hitBy);
  const nearest = pick(standing, "nearest");
  if (struck.length && nearest && struck[0].id !== nearest.id && (feet(struck[0]) ?? 999) <= (nearest.feet ?? 0) + 10) return pick(struck, "struck-last");
  return nearest;
}

export function targetText(s: Suggestion | null, lang: Lang): string | null {
  if (!s) return null;
  return `${WHY[lang][s.why]} — ${s.name}${s.feet !== null ? ` (${s.feet} ${lang === "ru" ? "фт" : "ft"})` : ""}`;
}
