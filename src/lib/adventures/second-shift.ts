// Wizard copy only. Private prep stays on the server. No model runs when the suggestion is picked.
export const secondShift = {
  ru: {
    title: "Вторая смена",
    premise: "У ворот шахты мокнет доска с шестью медными лампами. Под землёй остались шесть человек. Вода прибывает. Седой десятник обещает заплатить за каждого, кого мы выведем. У нас есть несколько минут, пока он заводит насос. Начни у ворот и дай мне решить, как действовать.",
    wishes: "Сыграем «Вторую смену». Хочу спасательную экспедицию и тайну, которую можно разгадать раньше времени. Пусть у быстрого решения будет настоящая награда.",
  },
  en: {
    title: "Second shift",
    premise: "Rain beads on the six brass lamps by the mine gate. Six miners are still down there. The water is rising. The grey-haired foreman offers to pay for each one we bring out. We have a few minutes while he starts the pump. Start at the gate and leave the approach to me.",
    wishes: "Let's play Second shift. Give me a rescue and a mystery I can solve early. Let a quick solution earn a real advantage.",
  },
} as const;

export function shiftRequested(premise: unknown, wishes: string) {
  return typeof premise === "string" && Object.values(secondShift).some((s) =>
    premise.trimStart().startsWith(s.premise) && wishes.split(/\r?\n/, 1)[0].trim() === s.wishes);
}
