// PLAY_4_FIXES_2 item 6 (docs/stages/PLAY_4_FIXES_2.md): the companion's numbers from the wizard. PLAYTEST_MODEL_1: Dunne
// Harrow's HP, AC and attack were in the hero's text and never reached his record (an NPC with 8 HP). The wizard's hero
// step has a companion block (name, role, the numbers or «as the DM sees fit»); it is written as one line of the hero's
// own text in a fixed form, and the first DM turn's server step (dm-loop/wizard-companion-step.ts) writes it to the
// companion's record once, through the DM's own upsert_character. Pure.

export type WizardCompanion = { name: string; role: string; numbers: string | null };
export type CompanionNumbers = { hp: number | null; armorClass: number | null; attacks: string[] };

const LINE_EN = /^Companion: (.+?) — (.*?)\. Numbers: (.*?)\.?$/mu;
const LINE_RU = /^Спутник: (.+?) — (.*?)\. Числа: (.*?)\.?$/mu;
const DM_DECIDES = { en: "as the DM sees fit", ru: "на усмотрение ведущего" } as const;
const flat = (text: string, max: number) => text.replace(/\s+/gu, " ").trim().replace(/[.。]+$/u, "").slice(0, max).trim();

/** The line the wizard adds to the hero's text («Companion: Dunne Harrow — a retired marine. Numbers: HP 22, AC 13.»). */
export function companionLine(companion: WizardCompanion, language: "ru" | "en"): string | null {
  const name = flat(companion.name, 80);
  if (!name) return null;
  const role = flat(companion.role, 160) || (language === "ru" ? "спутник героя" : "the hero's companion");
  const numbers = companion.numbers === null || !flat(companion.numbers, 240) ? DM_DECIDES[language] : flat(companion.numbers, 240);
  return language === "ru" ? `Спутник: ${name} — ${role}. Числа: ${numbers}.` : `Companion: ${name} — ${role}. Numbers: ${numbers}.`;
}

/** The hero's text with the companion line (an earlier one replaced; none: the text as it is). */
export function withCompanionLine(description: string, line: string | null): string {
  const without = description.replace(LINE_EN, "").replace(LINE_RU, "").replace(/\n{3,}/gu, "\n\n").trimEnd();
  return line ? `${without}${without ? "\n\n" : ""}${line}` : without;
}

/** The companion line in a hero's text, read back; null when there is none. `numbers` null: the DM decides. */
export function companionOf(details: string | null | undefined): WizardCompanion | null {
  const text = details ?? "";
  const match = LINE_EN.exec(text) ?? LINE_RU.exec(text);
  if (!match) return null;
  const numbers = match[3].trim();
  return { name: match[1].trim(), role: match[2].trim(), numbers: numbers === DM_DECIDES.en || numbers === DM_DECIDES.ru ? null : numbers };
}

/** The numbers in the player's words: «HP 22, AC 13, cudgel +4 (1d6+2)», «Хиты 22, КД 13, дубинка +4 (1к6+2)». */
export function companionNumbers(numbers: string | null): CompanionNumbers {
  if (!numbers) return { hp: null, armorClass: null, attacks: [] };
  const read = (pattern: RegExp) => { const match = pattern.exec(numbers); return match ? Number(match[1]) : null; };
  const hp = read(/(?<!\p{L})(?:hp|hit points|хиты|хп|оз)\s*[:=]?\s*(\d{1,3})/iu);
  const armorClass = read(/(?<!\p{L})(?:ac|armou?r class|кд|кб|класс доспеха)\s*[:=]?\s*(\d{1,2})/iu);
  const attacks = numbers.split(/[;,](?![^(]*\))/u).map((part) => part.trim())
    .filter((part) => /[+−-]\s?\d/u.test(part) && /\d+\s*[dк]\s*\d+/iu.test(part) && !/(?<!\p{L})(?:hp|ac|хиты|кд)(?!\p{L})/iu.test(part)).slice(0, 6);
  return { hp: hp !== null && hp >= 1 && hp <= 999 ? hp : null, armorClass: armorClass !== null && armorClass >= 1 && armorClass <= 40 ? armorClass : null, attacks };
}
