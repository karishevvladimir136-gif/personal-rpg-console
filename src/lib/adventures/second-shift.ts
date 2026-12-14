// Wizard copy only. Private prep stays on the server. No model runs when the suggestion is picked.
const memorial = {
  ru: "Под лампами латунная табличка с именами шахтёров, пропавших при давнем обвале. ",
  en: "A brass memorial below them names the miners lost in the old cave-in. ",
} as const;

export const secondShift = {
  ru: {
    title: "Вторая смена",
    premise: "У ворот шахты мокнет доска с шестью медными лампами. " + memorial.ru + "Под землёй остались шесть человек. Вода прибывает. Седой десятник обещает заплатить за каждого, кого мы выведем. У нас есть несколько минут, пока он заводит насос. Начни у ворот и дай мне решить, как действовать.",
    wishes: "Сыграем «Вторую смену». Хочу спасательную экспедицию и тайну, которую можно разгадать раньше времени. Пусть у быстрого решения будет настоящая награда.",
  },
  en: {
    title: "Second shift",
    premise: "Rain beads on the six brass lamps by the mine gate. " + memorial.en + "Six miners are still down there. The water is rising. The grey-haired foreman offers to pay for each one we bring out. We have a few minutes while he starts the pump. Start at the gate and leave the approach to me.",
    wishes: "Let's play Second shift. Give me a rescue and a mystery I can solve early. Let a quick solution earn a real advantage.",
  },
} as const;

export function shiftRequested(premise: unknown, wishes: string) {
  if (typeof premise !== "string") return false;
  const text = premise.trimStart();
  const request = wishes.split(/\r?\n/, 1)[0].trim();
  return (["ru", "en"] as const).some((lang) => {
    const preset = secondShift[lang];
    // Preserve both earlier wizard openings without broadening recognition to edited settings.
    if (request !== preset.wishes) return false;
    const originals = [preset.premise, preset.premise.replace(memorial[lang], "")];
    if (lang === "ru") originals.push(preset.premise.replace("пропавших при давнем", "погибших при давнем"));
    return originals.some((opening) => text.startsWith(opening));
  });
}
