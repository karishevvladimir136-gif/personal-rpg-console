import type { EbbLanguage } from "./ebb-key.ts";
import { ebbKey } from "./ebb-key.ts";
import { wizardAdventurePremise } from "./wizard-text.ts";

// Only an intact party invitation on the approved adventure enables the typed companions.
export function ebbInvitation(premise: unknown) {
  return (["ru", "en"] as const).find(lang => {
    const p = ebbKey[lang];
    return premise === wizardAdventurePremise(p.premise, p.companions, lang);
  });
}

export function ebbParty(lang: EbbLanguage) {
  const ru = lang === "ru";
  const spell = (name: string, level: number, text: string) => ({ name, level, text, known: true, prepared: true });
  return [
    {
      name: ru ? "Фитиль" : "Wick", hp: 24, attack: 5,
      description: ru ? "Вор с отмели. Узнаёт людей по походке. Деньги называет по имени того, кому должен." : "Thief from the flats. Knows people by their stride. Names each coin after the person he owes it to.",
      gear: [{ name: ru ? "Воровские инструменты" : "Thieves’ tools", kind: "tool" }, { name: ru ? "Короткий меч" : "Shortsword", kind: "weapon", properties: "1d6+3" }],
      sheet: { role: ru ? "Плут, вор" : "Rogue, thief", level: 3, armorClass: 15,
        attacks: [ru ? "Короткий меч +5, 1к6+3 колющий" : "Shortsword +5, 1d6+3 piercing"],
        skills: ru ? ["Воровские инструменты +7", "Скрытность +7", "Расследование +3", "Восприятие +4"] : ["Thieves’ tools +7", "Stealth +7", "Investigation +3", "Perception +4"],
        abilities: ru ? ["Скрытая атака 2к6", "Быстрые руки"] : ["Sneak attack 2d6", "Fast hands"], spells: [] },
    },
    {
      name: ru ? "Эльма" : "Elma", hp: 20, attack: 5,
      description: ru ? "Маг. Помнит, как собирали штемпельный пресс. Сначала считает, потом спорит." : "Wizard. Remembers the press being built. Counts before arguing.",
      gear: [{ name: ru ? "Медная палочка" : "Copper wand", kind: "focus" }],
      sheet: { role: ru ? "Волшебник" : "Wizard", level: 3, armorClass: 12,
        attacks: [ru ? "Огненный снаряд +5, 1к10 огнём" : "Fire Bolt +5, 1d10 fire"],
        skills: ru ? ["Магия +5", "Расследование +5"] : ["Arcana +5", "Investigation +5"],
        abilities: [ru ? "Сложность спасброска 13" : "Spell save DC 13"],
        spells: [spell(ru ? "Огненный снаряд" : "Fire Bolt", 0, "1d10"),
          spell(ru ? "Волшебная рука" : "Mage Hand", 0, ru ? "Перемещает лёгкие вещи на расстоянии." : "Manipulates light objects at a distance."),
          spell(ru ? "Щит" : "Shield", 1, ru ? "Реакция, КД +5." : "Reaction, AC +5."),
          spell(ru ? "Обнаружение магии" : "Detect Magic", 1, ru ? "Чувствует магию рядом." : "Senses nearby magic."),
          spell(ru ? "Туманный шаг" : "Misty Step", 2, ru ? "Перенос на 30 футов в видимую точку." : "Teleport up to 30 feet to a visible space.")] },
    },
    {
      name: ru ? "Бран" : "Bran", hp: 24, attack: 4,
      description: ru ? "Клерик портового приюта. Прежде чем лечить рану, спрашивает имя." : "Cleric of the dockside refuge. Asks a name before treating a wound.",
      gear: [{ name: ru ? "Булава" : "Mace", kind: "weapon", properties: "1d6+2" }, { name: ru ? "Священный символ" : "Holy symbol", kind: "focus" }],
      sheet: { role: ru ? "Клерик" : "Cleric", level: 3, armorClass: 17,
        attacks: [ru ? "Булава +4, 1к6+2 дробящий" : "Mace +4, 1d6+2 bludgeoning"],
        skills: ru ? ["Медицина +5", "Проницательность +5"] : ["Medicine +5", "Insight +5"],
        abilities: [ru ? "Изгнание нежити" : "Turn undead"],
        spells: [spell(ru ? "Свет" : "Light", 0, ru ? "Светящийся предмет." : "Makes an object shed light."),
          spell(ru ? "Лечение ран" : "Cure Wounds", 1, ru ? "Касание, лечение 1к8+3." : "Touch, heal 1d8+3."),
          spell(ru ? "Благословение" : "Bless", 1, ru ? "1к4 к атакам и спасброскам." : "1d4 to attacks and saves."),
          spell(ru ? "Малое восстановление" : "Lesser Restoration", 2, ru ? "Снимает болезнь или одно из состояний." : "Cures a disease or removes a condition.")] },
    },
  ];
}
