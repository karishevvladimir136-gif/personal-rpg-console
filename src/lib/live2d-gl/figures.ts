// ENGINE_2D_1 Part 4: a figure's weapon hint, from the class word the record holds (a character sheet's role) — the
// renderer's invention of how such a person is drawn, never a sprite file. No class word, or one not in the map: none.
export type Weapon = "blade" | "bow" | "staff" | "dagger" | "mace" | "axe";
export const WEAPON_CODE: Record<Weapon, number> = { blade: 1, bow: 2, staff: 3, dagger: 4, mace: 5, axe: 6 };
export const WEAPON_WORDS: Record<Weapon, readonly string[]> = {
  blade: ["fighter", "warrior", "paladin", "knight", "soldier", "swordsman", "воин", "рыцарь", "паладин", "боец", "мечник", "солдат"],
  bow: ["ranger", "hunter", "archer", "scout", "следопыт", "охотник", "лучник", "разведчик"],
  staff: ["wizard", "mage", "sorcerer", "warlock", "druid", "маг", "волшебник", "чародей", "чародейка", "колдун", "колдунья", "ведьма", "друид"],
  dagger: ["rogue", "thief", "assassin", "вор", "плут", "разбойник", "убийца"],
  mace: ["cleric", "priest", "жрец", "клирик", "священник"],
  axe: ["barbarian", "berserker", "варвар", "берсерк"],
};
export function weaponOf(classWord: string | null | undefined): Weapon | null {
  const words = (classWord ?? "").toLocaleLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  for (const word of words) for (const weapon of Object.keys(WEAPON_WORDS) as Weapon[]) if (WEAPON_WORDS[weapon].includes(word)) return weapon;
  return null;
}
export const weaponCode = (classWord: string | null | undefined) => { const weapon = weaponOf(classWord); return weapon ? WEAPON_CODE[weapon] : 0; };
