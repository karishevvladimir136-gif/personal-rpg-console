// DM_PROMPT_DIET_1 Part D′ fix 1 (MERGE_ROUND_3's Foreman fight): the weapon in the story is the weapon on the body. The
// contour said Pit Hand Brann fights with the crossbow (the longest weapon word of his stat block) while the narration put
// a pick in his hands turn after turn. At a fight turn's end the narration is read for the weapons it puts in a foe's
// hands; one the foe does not hold is added to its gear (never refused; nothing is taken away). Deterministic and pure: a
// foe's name, or a distinctive word of it, beside a weapon noun from a closed list (English and Russian). The stat block
// stays read by the one reader (`foeBlock` in stat-block.ts); this module reads only the story.

type Family = { key: string; en: RegExp; ru: RegExp; name: { en: string; ru: string } };
/** The closed list: each family's nouns (a whole token, lower case) and the name the added thing takes. */
const FAMILIES: readonly Family[] = [
  { key: "pick", en: /^(?:pick(?:-?axe)?s?|mattocks?)$/u, ru: /^(?:кирк|кайл)\p{L}*$/u, name: { en: "Pick", ru: "Кирка" } },
  { key: "sword", en: /^(?:(?:long|short|great|broad|back)-?)?swords?$|^(?:scimitars?|sabres?|sabers?|rapiers?|cutlass(?:es)?|falchions?)$/u,
    ru: /^меч(?:а|у|ом|е|и|ей|ам|ами|ах)?$|^(?:сабл|шпаг|палаш)\p{L}*$/u, name: { en: "Sword", ru: "Меч" } },
  { key: "dagger", en: /^(?:daggers?|knife|knives|dirks?|stilettos?)$/u, ru: /^кинжал\p{L}*$|^нож(?:а|у|ом|е|и|ей|ам|ами|ах)?$/u, name: { en: "Dagger", ru: "Кинжал" } },
  { key: "axe", en: /^(?:(?:battle|great|hand)-?)?axes?$|^hatchets?$/u, ru: /^(?:топор|секир)\p{L}*$/u, name: { en: "Axe", ru: "Топор" } },
  { key: "club", en: /^(?:great-?)?clubs?$|^(?:cudgels?|cosh(?:es)?|truncheons?|bludgeons?)$/u, ru: /^(?:дубин|палиц)\p{L}*$/u, name: { en: "Club", ru: "Дубина" } },
  { key: "hammer", en: /^(?:war-?)?hammers?$|^mauls?$/u, ru: /^молот\p{L}*$/u, name: { en: "Hammer", ru: "Молот" } },
  { key: "mace", en: /^(?:maces?|morning-?stars?)$/u, ru: /^булав\p{L}*$/u, name: { en: "Mace", ru: "Булава" } },
  { key: "flail", en: /^flails?$/u, ru: /^кистен\p{L}*$/u, name: { en: "Flail", ru: "Кистень" } },
  { key: "spear", en: /^(?:spears?|pikes?|lances?|halberds?|glaives?|tridents?|polearms?)$/u,
    ru: /^(?:копь|копий|алебард|трезуб|рогатин)\p{L}*$|^копь[её]$|^пик(?:а|и|у|ой|ою)?$/u, name: { en: "Spear", ru: "Копьё" } },
  { key: "javelin", en: /^javelins?$/u, ru: /^(?:дротик|сулиц)\p{L}*$/u, name: { en: "Javelin", ru: "Дротик" } },
  { key: "crossbow", en: /^(?:(?:light|heavy|hand)-)?crossbows?$|^arbalests?$/u, ru: /^арбалет\p{L}*$/u, name: { en: "Crossbow", ru: "Арбалет" } },
  { key: "bow", en: /^(?:long|short)?bows?$/u, ru: /^лук(?:а|у|ом|е|и|ов)?$/u, name: { en: "Bow", ru: "Лук" } },
  { key: "sling", en: /^slings?$/u, ru: /^пращ\p{L}*$/u, name: { en: "Sling", ru: "Праща" } },
  { key: "whip", en: /^whips?$/u, ru: /^кнут\p{L}*$|^плет(?:ь|и|ью|ей)$/u, name: { en: "Whip", ru: "Кнут" } },
  { key: "staff", en: /^(?:quarter-?)?(?:staff|staves)$/u, ru: /^посох\p{L}*$/u, name: { en: "Staff", ru: "Посох" } },
  { key: "sickle", en: /^(?:sickles?|scythes?)$/u, ru: /^серп\p{L}*$/u, name: { en: "Sickle", ru: "Серп" } },
];
const CYRILLIC = /\p{Script=Cyrillic}/u;
const familyOfToken = (low: string): string | null => FAMILIES.find((row) => (CYRILLIC.test(low) ? row.ru : row.en).test(low))?.key ?? null;
// a stat block's weapon word may be a stem («кирк», «пик», «копь»): read it with a nominative ending as well
const familyOfWord = (low: string): string | null => familyOfToken(low) ?? (CYRILLIC.test(low) ? familyOfToken(`${low}а`) : null);

export type Token = { raw: string; low: string; at: number; poss: boolean };
const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
/** The words of a text (hyphenated and possessive words whole; «Brann's» is «brann», marked possessive). */
export function tokensOf(text: string): Token[] {
  return [...text.matchAll(TOKEN)].map((m) => {
    const low = m[0].toLocaleLowerCase();
    const poss = /['’]s$/u.test(low);
    return { raw: m[0], low: poss ? low.slice(0, -2) : low, at: m.index ?? 0, poss };
  });
}

/** The weapon families a name or a line names («Light crossbow», «Pick-axe», «crossbow, pick», a stat block's stem). */
export function weaponFamilies(text: string | null | undefined): Set<string> {
  return new Set(tokensOf(text ?? "").map((token) => familyOfWord(token.low)).filter((key): key is string => !!key));
}
/** The name a thing of that family takes when it is added (the campaign's language). */
export function weaponName(family: string, ru: boolean): string {
  const row = FAMILIES.find((f) => f.key === family);
  return row ? (ru ? row.name.ru : row.name.en) : family;
}
/** The stat block's own line for that weapon («Pick: Melee Weapon Attack +3 to hit, … 1d6+1 piercing.»), if it has one. */
export function weaponLine(statblock: string | null | undefined, family: string): string | null {
  for (const part of (statblock ?? "").split(/(?<=[.;])\s+(?=\p{Lu})|\n+/u)) {
    const head = part.split(/[:—–]/u)[0] ?? "";
    if (head.length <= 40 && weaponFamilies(head).has(family)) return part.trim().slice(0, 240);
  }
  return null;
}

const YOU_EN = new Set(["you", "your", "yours", "yourself"]);
const YOU_RU = /^(?:ты|тебя|тебе|тобой|тобою|вы|вас|вам|вами|тво\p{L}*|ваш\p{L}*)$/u;
const HERO_POSS = /^(?:your|yours|my|our|тво\p{L}*|ваш\p{L}*|мо[йяеёюи]\p{L}*|наш\p{L}*)$/u;
const THIRD_POSS = /^(?:his|her|its|their|его|её|ее|их|сво\p{L}*)$/u;
const NEGATION = /^(?:no|without|не|нет|без)$/u;
const DETERMINER = new Set(["a", "an", "the", "his", "her", "its", "their", "this", "that", "these", "those", "one", "another", "each", "both"]);
// Russian instrumental: «ударил киркой Бранна» is a blow with a pick at Brann, not Brann's pick
const INSTRUMENTAL = /(?:ой|ою|ей|ом|ем|ью|ами|ями)$/u;

export type StoryPerson = { id: string; name: string };
type Mention = { index: number; who: string | "party" };

/** Each person's distinctive name words: three letters or more, and no other person's (Pit Hand Coll and Pit Hand Brann
 * are told apart by Coll and Brann alone). A word capitalised in the record matches only capitalised in the story. */
function nameWords(people: readonly (StoryPerson & { party: boolean })[]): { word: string; capital: boolean; who: string | "party" }[] {
  const all = people.flatMap((person) => [...new Set(tokensOf(person.name).map((t) => t.raw).filter((raw) => raw.length >= 3 && !/^\p{N}+$/u.test(raw)))]
    .map((raw) => ({ low: raw.toLocaleLowerCase(), capital: /^\p{Lu}/u.test(raw), who: person.party ? "party" as const : person.id, id: person.id })));
  return all.filter((row) => !all.some((other) => other.id !== row.id && other.low === row.low)).map((row) => ({ word: row.low, capital: row.capital, who: row.who }));
}
/** A story word names a person's name word: the same word (Russian: its stem, any ending); capitalised where the record is. */
export const nameMatch = (token: Token, word: { word: string; capital: boolean }) => {
  if (word.capital && !/^\p{Lu}/u.test(token.raw)) return false;
  if (!CYRILLIC.test(word.word)) return token.low === word.word;
  const stem = word.word.length >= 5 ? word.word.slice(0, -1) : word.word;
  return token.low.startsWith(stem) && token.low.length <= word.word.length + 3;
};

/** The weapons the narration puts in a foe's hands that the foe does not hold: one row per foe and family, in order. */
export function storyWeapons(input: { narration: string; foes: readonly StoryPerson[]; party: readonly StoryPerson[];
  held: ReadonlyMap<string, ReadonlySet<string>>; partyHeld: ReadonlySet<string> }): { foeId: string; family: string; word: string }[] {
  const words = nameWords([...input.foes.map((row) => ({ ...row, party: false })), ...input.party.map((row) => ({ ...row, party: true }))]);
  const out: { foeId: string; family: string; word: string }[] = [];
  const add = (foeId: string, family: string, word: string) => {
    if (input.held.get(foeId)?.has(family) || out.some((row) => row.foeId === foeId && row.family === family)) return;
    out.push({ foeId, family, word });
  };
  for (const paragraph of input.narration.split(/\n\s*\n/u)) {
    const sentences = paragraph.split(/(?<=[.!?…])\s+|\n+/u).map((text) => {
      const tokens = tokensOf(text);
      const mentions: Mention[] = [];
      tokens.forEach((token, index) => {
        if (YOU_EN.has(token.low) || YOU_RU.test(token.low)) { mentions.push({ index, who: "party" }); return; }
        const named = words.find((word) => nameMatch(token, word));
        if (named) mentions.push({ index, who: named.who });
      });
      return { tokens, mentions, names: mentions.filter((m) => !YOU_EN.has(tokens[m.index]!.low) && !YOU_RU.test(tokens[m.index]!.low)) };
    });
    sentences.forEach((sentence, s) => {
      const { tokens, mentions, names } = sentence;
      tokens.forEach((token, w) => {
        const family = familyOfToken(token.low);
        if (!family) return;
        const before = [tokens[w - 1], tokens[w - 2]].filter((t): t is Token => !!t);
        if (before.some((t) => HERO_POSS.test(t.low) || NEGATION.test(t.low))) return;
        const ru = CYRILLIC.test(token.low);
        // «Brann's pick», «Brann's heavy pick»
        const owner = before.map((t) => (t.poss ? mentions.find((m) => tokens[m.index] === t) : undefined)).find((m) => !!m);
        if (owner) { if (owner.who !== "party") add(owner.who, family, token.raw); return; }
        // «his pick»: the nearest name before it in the sentence, else the first name of the paragraph's last sentence that has one
        if (before.some((t) => THIRD_POSS.test(t.low))) {
          const near = names.filter((m) => m.index < w).at(-1);
          const back = near ?? sentences.slice(0, s).reverse().find((row) => row.names.length)?.names[0];
          if (back && back.who !== "party") add(back.who, family, token.raw);
          return;
        }
        // «кирка Бранна»: the Russian genitive (never the instrumental: «киркой Бранна» is a blow at Brann)
        if (ru && !INSTRUMENTAL.test(token.low)) {
          const after = mentions.find((m) => m.index > w && m.index <= w + 2 && m.who !== "party" && !THIRD_POSS.test(tokens[m.index]!.low));
          if (after && after.who !== "party") { add(after.who, family, token.raw); return; }
        }
        // «Coll kneels and spans the crossbow»: the sentence's subject is the foe, no one of the party before the weapon, the
        // weapon a few words on (English: after an article) — and not a weapon the party itself holds
        const first = mentions[0];
        if (!first || first.who === "party" || first.index >= w || w - first.index > 10) return;
        if (mentions.some((m) => m.index < w && m.who === "party")) return;
        if (!ru && !before.concat(tokens[w - 3] ? [tokens[w - 3]!] : []).some((t) => DETERMINER.has(t.low))) return;
        if (input.partyHeld.has(family)) return;
        add(first.who, family, token.raw);
      });
    });
  }
  return out;
}
