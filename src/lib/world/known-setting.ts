// WORLD_1: the owner's line — the app is private and non-commercial, a fan campaign in a known setting is fine; the
// wizard says so in one line when a published setting is named. Names only, to recognise the case: no text, map or
// lore of any setting is in this repository, and the world itself is built by the model from its own knowledge.

const NAMES = [
  "forgotten realms", "faerun", "faerûn", "sword coast", "baldur", "waterdeep", "neverwinter", "eberron", "greyhawk", "dragonlance", "krynn", "ravenloft", "barovia", "dark sun", "planescape",
  "exandria", "tal'dorei", "wildemount", "golarion", "pathfinder", "warhammer", "middle-earth", "middle earth", "westeros", "the witcher", "witcher", "elder scrolls", "tamriel", "skyrim", "azeroth",
  "warcraft", "star wars", "discworld", "narnia", "hyboria", "conan", "earthsea", "dune", "arrakis", "cyberpunk 2077", "night city", "shadowrun", "vampire: the masquerade", "world of darkness",
  "забытые королевства", "фаэрун", "побережье мечей", "врата балдура", "глубоководье", "невервинтер", "эберрон", "средиземье", "вестерос", "ведьмак", "тамриэль", "скайрим", "азерот", "звёздные войны",
  "звездные войны", "плоский мир", "нарния", "земноморье", "дюна",
];

/** True when the world's own words name a published setting the app can recognise. */
export function knownSettingNamed(text: string): boolean {
  const lower = text.toLocaleLowerCase();
  return NAMES.some((name) => lower.includes(name));
}

export const fanSettingLine = (language: "en" | "ru") => (language === "ru"
  ? "Фанатская кампания по известному сеттингу: не связана с его владельцем и им не одобрена; некоммерческая."
  : "A fan setting: not affiliated with or endorsed by its owner; non-commercial.");
