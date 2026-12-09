// PLAY_4_FIXES_2 item 8 (one rule for darkness): the playtest's DM gave a flat +2 for the dark on one Stealth check and
// advantage for the same dark on the next (turns 14–16). Darkness is a condition the rules module knows, so in a 5e
// campaign it decides, never the DM's bonus from the fiction: the one who hides in darkness has advantage, the one who
// seeks (sees, reads, searches) in it has disadvantage, and a flat bonus or penalty for the dark is dropped (a sheet's
// own bonus, such as a feature, is the sheet's and stays). Another cause the DM gives for advantage or disadvantage
// stays, and the two cancel as 5e has it. A check that neither hides nor seeks only loses the flat bonus. Pure.
import { isFifthEdition } from "./rules-5e.ts";

type Advantage = "advantage" | "disadvantage" | "normal";
export type FictionBonus = { source: string; value: number };
export type DarknessRuling = {
  bonuses: FictionBonus[]; dropped: FictionBonus[];
  advantage: Advantage; advantageReason: string | null;
  /** For the DM's tool result: what the module decided and why. */
  note: string;
};

/** Darkness named in a source or a reason (the dark, shadow, night, dim light — not «the window light»). */
export const DARK = /(?<![\p{L}])(?:dark(?:ness|ened|er)?|unlit|pitch[- ]black|dim(?:ly)?[- ]lit|dim light|half[- ]light|failing light|poor light|low light|no light|shadows?|shadowed|gloom\p{L}*|night|moonless|темн\p{L}*|тьм\p{L}*|мрак\p{L}*|сумра\p{L}*|полумрак\p{L}*|полутьм\p{L}*|тен(?:ь|и|ей|ям|ях)|ноч\p{L}*|без света|неосвещ\p{L}*)(?![\p{L}])/iu;
const HIDE = /(?<![\p{L}])(?:stealth\p{L}*|hid(?:e|es|ing|den)|conceal\p{L}*|sneak\p{L}*|creep\p{L}*|unseen|unnoticed|unheard|slip(?:s|ping)? (?:past|by|along)|скрыт\p{L}*|пряч\p{L}*|спрят\p{L}*|прятат\p{L}*|незамет\p{L}*|красть\p{L}*|крад\p{L}*|подкра\p{L}*)(?![\p{L}])/iu;
const SEEK = /(?<![\p{L}])(?:perception|investigation|search\p{L}*|spot(?:s|ting)?|notic\p{L}*|see|sees|seeing|read|reads|reading|look\p{L}*|find\p{L}*|make out|recogni\p{L}*|watch for|scan\p{L}*|внимател\p{L}*|восприят\p{L}*|анализ|расслед\p{L}*|замет(?:ить|ит|ят)|разгляд\p{L}*|прочес\p{L}*|прочит\p{L}*|найти|ищ\p{L}*|искать|высмотр\p{L}*|рассмотр\p{L}*)(?![\p{L}])/iu;

/** What the check does in the dark: hides, seeks, or neither — by the sheet skill, else the reason's head, else the whole reason. */
export function lightRole(skill: string, reason: string): "hide" | "seek" | null {
  const head = reason.split(/[:—–]/u)[0] ?? "";
  for (const text of [skill, head, reason]) {
    if (!text.trim()) continue;
    if (HIDE.test(text)) return "hide";
    if (SEEK.test(text)) return "seek";
  }
  return null;
}

/** The module's ruling on a non-attack d20 roll that names darkness (a bonus's source or the advantage's reason); null
 * when the campaign is not 5e, nothing names darkness, or the ruling changes nothing. */
export function darknessRuling(input: {
  system: { id?: string | null; label?: string | null } | string | null | undefined;
  skill: string; reason: string; bonuses: FictionBonus[]; advantage: Advantage; advantageReason: string | null; language: "ru" | "en";
}): DarknessRuling | null {
  if (!isFifthEdition(input.system)) return null;
  const dropped = input.bonuses.filter((bonus) => bonus.value !== 0 && DARK.test(bonus.source));
  const darkAdvantage = input.advantage !== "normal" && DARK.test(input.advantageReason ?? "");
  if (!dropped.length && !darkAdvantage) return null;
  const role = lightRole(input.skill, input.reason);
  const ru = input.language === "ru";
  const want: Advantage = role === "hide" ? "advantage" : role === "seek" ? "disadvantage" : "normal";
  const ruleWords = role === "hide" ? (ru ? "темнота: у прячущегося преимущество (5e)" : "darkness: the one who hides has advantage (5e)")
    : role === "seek" ? (ru ? "темнота: у ищущего помеха (5e)" : "darkness: the one who seeks has disadvantage (5e)") : null;
  // another cause the DM gave stays; one that names darkness is the module's now
  const other: Advantage = darkAdvantage ? "normal" : input.advantage;
  const otherReason = darkAdvantage ? null : input.advantageReason;
  let advantage: Advantage, advantageReason: string | null;
  if (role === null) {
    // neither hides nor seeks: the module has no light rule for it; the DM's own advantage stays as given
    advantage = input.advantage; advantageReason = input.advantageReason;
  } else if (other === "normal" || other === want) {
    advantage = want; advantageReason = [ruleWords, other === want ? otherReason : null].filter(Boolean).join("; ");
  } else {
    advantage = "normal"; advantageReason = null; // advantage and disadvantage cancel
  }
  const bonuses = input.bonuses.filter((bonus) => !dropped.includes(bonus));
  if (!dropped.length && advantage === input.advantage) return null;
  const parts = [
    dropped.length ? `the fiction's ${dropped.map((bonus) => `«${bonus.source}» ${bonus.value > 0 ? "+" : ""}${bonus.value}`).join(", ")} for the dark was dropped (never a flat bonus for darkness)` : "",
    role === "hide" ? "the one who hides in darkness has advantage" : role === "seek" ? "the one who seeks in darkness has disadvantage" : "",
    role !== null && advantage === "normal" ? `it cancels the ${other} you gave for another reason` : "",
  ].filter(Boolean);
  return { bonuses, dropped, advantage, advantageReason: advantageReason || null,
    note: `Darkness is the rules' in 5e: ${parts.join("; ")}. Give darkness as advantage or disadvantage by this rule (or leave it to the server), never as a bonus.` };
}
