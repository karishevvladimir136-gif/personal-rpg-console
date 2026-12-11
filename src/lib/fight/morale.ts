// FIGHT_FEEL_1 Part 2 item 4: morale by event, never by HP alone. The leader down, heavy damage in one turn (≥ half of
// max), down to half its hit points (MERGE_ROUND_4 item 3, once a fight), the aim lost, half the band fallen → a WIS save on the server (DC 10, 15 for the disciplined; the mindless and
// the fanatic never roll). A failure breaks the creature for a turn; how it breaks follows its contour and its hit
// points (Ammann's goblins: 1–2 HP flee, 3–4 withdraw and stalk, caught — surrender; the Angry GM's keywords: flee,
// retreat, surrender, call for help). The DM may set a foe's breaking point in its stat block (`breaks`), or overrule a
// break by saying so; the server rolls and reports, it never moves a token. Pure.
import { abilityModifier, type Contour } from "./contour.ts";
import type { MoraleEvent, MoraleResponse, MoraleRoll } from "./state.ts";
import type { FoeBlock } from "./stat-block.ts";

export const moraleDc = (contour: Pick<Contour, "disciplined">) => (contour.disciplined ? 15 : 10);

/** The save, or null when this creature never rolls (the mindless, the fanatic). `d20` is the server's die. */
export function rollMorale(input: { block: FoeBlock; contour: Contour; event: MoraleEvent; round: number; d20: () => number;
  situation: { hp: number; max: number; caught: boolean; callAvailable: boolean } }): MoraleRoll | null {
  if (input.contour.never) return null;
  const roll = input.d20();
  const bonus = input.block.scores ? abilityModifier(input.block.scores.wis) : 0;
  const dc = moraleDc(input.contour);
  const total = roll + bonus;
  const broke = roll !== 20 && (roll === 1 || total < dc);
  return { round: input.round, event: input.event, roll, total, dc, broke, response: broke ? moraleResponse(input.contour, input.situation) : null };
}

/** How a broken creature goes, by its contour, its want and its hit points. */
export function moraleResponse(contour: Contour, s: { hp: number; max: number; caught: boolean; callAvailable: boolean }): MoraleResponse {
  if (s.caught) return "surrender";
  const light = contour.kind === "sniper" || contour.kind === "skirmisher";
  if (light && s.hp <= 2) return "flee";
  if (light && s.hp <= 4) return "withdraw";
  if (s.callAvailable && (contour.want === "guard" || contour.want === "capture" || contour.leader || contour.plan === "backup" || contour.plan === "adapts")) return "call";
  if (contour.kind === "sniper" && contour.plan !== "instinct") return "hide";
  if (s.hp <= Math.ceil(s.max * 0.4)) return "flee";
  return contour.plan === "instinct" ? "flee" : "withdraw";
}

export const EVENT_WORD: Record<"en" | "ru", Record<MoraleEvent, string>> = {
  en: { leader: "the leader is down", heavy: "a heavy blow, half its HP in one turn", aim: "its aim is lost", half: "half the band has fallen", dm: "the DM's event", bloodied: "down to half its hit points" },
  ru: { leader: "вожак пал", heavy: "тяжёлый удар, половина хитов за ход", aim: "его цель потеряна", half: "пала половина отряда", dm: "событие ведущего", bloodied: "осталась половина хитов" },
};
export const RESPONSE_WORD: Record<"en" | "ru", Record<MoraleResponse, string>> = {
  en: { flee: "flees", withdraw: "withdraws, to stalk the one who hurt it", surrender: "surrenders and grovels", call: "calls for help (the alarm: the second group is on its way)", hide: "hides, to ambush later" },
  ru: { flee: "бежит", withdraw: "отходит, чтобы выследить того, кто его ранил", surrender: "сдаётся и молит о пощаде", call: "зовёт на помощь (тревога: вторая группа идёт)", hide: "прячется, чтобы ударить из засады позже" },
};
/** The player's line (the break is seen in the fiction; the numbers stay with the DM). */
export const RESPONSE_PLAYER: Record<"en" | "ru", Record<MoraleResponse, (name: string) => string>> = {
  en: { flee: (n) => `${n} breaks and runs`, withdraw: (n) => `${n} falls back`, surrender: (n) => `${n} throws down its weapon`, call: (n) => `${n} shouts for help`, hide: (n) => `${n} slips out of sight` },
  ru: { flee: (n) => `${n} не выдерживает и бежит`, withdraw: (n) => `${n} отходит`, surrender: (n) => `${n} бросает оружие`, call: (n) => `${n} зовёт на помощь`, hide: (n) => `${n} исчезает из виду` },
};
