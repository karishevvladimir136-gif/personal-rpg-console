// FIGHT_FEEL_1 Part 2: a foe's stat block as the fight reads it — the six scores, the traits by name, CR and XP, the
// boss's villain actions, and the DM's own overrules (tactic, want, breaking point, role). The app keeps a stat block in
// three places (Part 1): the combat start's hp row (the DM's numbers for this fight), the record's sheet and stats, and
// the DM's private free text (`npc.statblock_<id>`). The hp row wins, then the sheet's attributes, the stats, the text.
// Pure: no I/O, no server imports.
//
// MERGE_ROUND_3 seam 3 (fight → loot): the weapon a foe fights with is read here, once — `blockWeapon()` over the block's
// own attacks (the sheet's attack lines, the private stat block), then the hp row's kind, then the name and the DM's note.
// The fight's contour fights with it (a bow or a crossbow makes it ranged) and LOOT_1's foe gear (`foe-gear.ts`,
// `slots.ts`) lays that same weapon on the body.

export const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type AbilityKey = (typeof ABILITY_KEYS)[number];
export type Scores = Record<AbilityKey, number>;
export const WANTS = ["kill", "purse", "capture", "guard", "drive-off", "feed"] as const;
export type Want = (typeof WANTS)[number];
export const ROLES = ["brute", "skirmisher", "artillery", "controller", "leader", "minion", "solo"] as const;
export type Role = (typeof ROLES)[number];

export type FoeBlock = {
  name: string;
  kind: string | null;
  scores: Scores | null;
  /** Trait names as the stat block gives them (Nimble Escape, Pack Tactics, Spellcasting…), and the fight's flags
   * the DM may add as traits (Mindless, Fanatic, Disciplined, Leader, Scavenger). */
  traits: string[];
  cr: number | null;
  xp: number | null;
  hpMax: number | null;
  ranged: boolean | null;
  boss: boolean;
  villainActions: string[];
  /** The DM's overrules — the design is the DM's; the contour is the default. */
  tactic: string | null;
  want: Want | null;
  breaks: string | null;
  role: Role | null;
  /** The weapon it fights with (`blockWeapon`): the thing on its body when it falls (LOOT_1's foe gear). */
  weapon: string | null;
};

/** The weapon words an attack line or a foe's name may carry (EN, RU): the thing it fights with is that weapon. */
export const WEAPON_WORDS = ["sword", "blade", "sabre", "saber", "scimitar", "rapier", "dagger", "knife", "axe", "hatchet", "mace", "club", "hammer", "maul", "flail", "spear", "pike",
  "halberd", "glaive", "trident", "staff", "quarterstaff", "bow", "longbow", "shortbow", "crossbow", "sling", "whip", "javelin", "pick", "sickle", "cudgel",
  "меч", "клинок", "сабл", "кинжал", "нож", "топор", "секир", "булав", "дубин", "молот", "кистен", "копь", "копьё", "пик", "алебард", "посох", "лук", "арбалет", "праща", "кнут", "кирк", "серп"];
const BY_LENGTH = [...WEAPON_WORDS].sort((a, b) => b.length - a.length);
/** The weapon word a line names (the longest found, so «crossbow» is not read as «bow»), or null. */
export function weaponWord(line: string | null | undefined): string | null {
  const low = (line ?? "").toLocaleLowerCase();
  for (const word of BY_LENGTH) if (new RegExp(`(^|[^\\p{L}])${word}`, "u").test(low)) return word;
  return null;
}
const RANGED_WEAPONS = new Set(["bow", "longbow", "shortbow", "crossbow", "sling", "javelin", "лук", "арбалет", "праща"]);
/** THE ONE READER (seam 3): the weapon a foe fights with — its block's attacks first, then what its kind, name and note
 * name. Loot's foe gear and the fight's contour both call this. */
export function blockWeapon(input: { attacks?: readonly string[] | null; statblockText?: string | null; kind?: string | null; name?: string | null; note?: string | null }): string | null {
  for (const line of [...(input.attacks ?? []), input.statblockText ?? "", input.kind ?? "", input.name ?? "", input.note ?? ""]) {
    const word = weaponWord(line);
    if (word) return word;
  }
  return null;
}
export const isRangedWeapon = (weapon: string | null | undefined) => !!weapon && RANGED_WEAPONS.has(weapon);

const SCORE_WORDS: Record<AbilityKey, RegExp> = {
  str: /(?:^|[^\p{L}])(?:str|strength|сил[аы]?|сил)(?![\p{L}])/iu,
  dex: /(?:^|[^\p{L}])(?:dex|dexterity|лов|ловкость)(?![\p{L}])/iu,
  con: /(?:^|[^\p{L}])(?:con|constitution|тел|телосложение)(?![\p{L}])/iu,
  int: /(?:^|[^\p{L}])(?:int|intelligence|инт|интеллект)(?![\p{L}])/iu,
  wis: /(?:^|[^\p{L}])(?:wis|wisdom|мдр|муд|мудрость)(?![\p{L}])/iu,
  cha: /(?:^|[^\p{L}])(?:cha|charisma|хар|харизма)(?![\p{L}])/iu,
};
const ATTRIBUTE_NAMES: Record<AbilityKey, string> = { str: "strength", dex: "dexterity", con: "constitution", int: "intelligence", wis: "wisdom", cha: "charisma" };
const clampScore = (n: number) => Math.max(1, Math.min(30, Math.round(n)));

/** «STR 16 (+3) DEX 12 (+1)…», «Сил 8 (−1) Лов 14 (+2)…», «Strength 16»: the six scores, when all six are written. */
const SCORE_TEXT: Record<AbilityKey, string> = {
  str: "str|strength|сил[аы]?", dex: "dex|dexterity|лов|ловкость", con: "con|constitution|тел|телосложение",
  int: "int|intelligence|инт|интеллект", wis: "wis|wisdom|мдр|муд|мудрость", cha: "cha|charisma|хар|харизма",
};
export function scoresFromText(text: string | null | undefined): Scores | null {
  if (!text) return null;
  const out: Partial<Scores> = {};
  for (const key of ABILITY_KEYS) {
    const match = new RegExp(`(?:^|[^\\p{L}])(?:${SCORE_TEXT[key]})\\.?\\s*[:=]?\\s*(\\d{1,2})(?!\\d)`, "iu").exec(text);
    if (match) out[key] = clampScore(Number(match[1]));
  }
  return ABILITY_KEYS.every((key) => typeof out[key] === "number") ? out as Scores : null;
}

/** The record's own numbers: `stats` under any of the usual names (str, strength, сила…). */
export function scoresFromStats(stats: Record<string, unknown> | null | undefined): Scores | null {
  if (!stats) return null;
  const out: Partial<Scores> = {};
  for (const [name, value] of Object.entries(stats)) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 1 || value > 30) continue;
    const key = ABILITY_KEYS.find((k) => SCORE_WORDS[k].test(` ${name.replace(/[_-]/g, " ")}`) && !/mod|бонус|save|спас/iu.test(name));
    if (key && out[key] === undefined) out[key] = clampScore(value);
  }
  return ABILITY_KEYS.every((key) => typeof out[key] === "number") ? out as Scores : null;
}

/** The sheet's attributes ({strength: 16, …}), as the wizard and the companions keep them. */
export function scoresFromSheet(sheet: unknown): Scores | null {
  const attributes = sheet && typeof sheet === "object" ? (sheet as { attributes?: unknown }).attributes : null;
  if (!attributes || typeof attributes !== "object") return null;
  const out: Partial<Scores> = {};
  for (const key of ABILITY_KEYS) {
    const value = (attributes as Record<string, unknown>)[ATTRIBUTE_NAMES[key]];
    if (typeof value === "number" && Number.isFinite(value)) out[key] = clampScore(value);
  }
  return ABILITY_KEYS.every((key) => typeof out[key] === "number") ? out as Scores : null;
}

/** [STR, DEX, CON, INT, WIS, CHA] as the combat start's hp row gives them. */
export function scoresFromArray(value: unknown): Scores | null {
  if (!Array.isArray(value) || value.length !== 6 || !value.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  return Object.fromEntries(ABILITY_KEYS.map((key, i) => [key, clampScore(value[i] as number)])) as Scores;
}

/** «1/4», «2», «0.5» → a number; null otherwise. */
export function parseCr(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 30) return value;
  if (typeof value !== "string") return null;
  const text = value.trim().replace(",", ".");
  const frac = /^(\d)\s*\/\s*(\d)$/.exec(text);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 && n <= 30 ? n : null;
}
/** «Challenge 1/4 (50 XP)», «CR 2», «Опасность 1/4 (50 опыта)», «ПО 3». */
export function crFromText(text: string | null | undefined): { cr: number | null; xp: number | null } {
  if (!text) return { cr: null, xp: null };
  const cr = /(?:challenge|\bcr\b|опасност\p{L}*|\bпо\b|\bкр\b)\s*[:=]?\s*(\d{1,2}(?:\s*\/\s*\d)?(?:[.,]\d+)?)/iu.exec(text);
  const xp = /(\d[\d\s,.]{0,8})\s*(?:xp|опыт\p{L}*)/iu.exec(text);
  const xpValue = xp ? Number(xp[1].replace(/[\s,.]/g, "")) : null;
  return { cr: cr ? parseCr(cr[1]) : null, xp: xpValue && Number.isFinite(xpValue) ? xpValue : null };
}

/** The trait names the fight knows (English and Russian stat blocks), matched in the given lines or free text. */
export const KNOWN_TRAITS: readonly { name: string; words: RegExp }[] = [
  { name: "Nimble Escape", words: /nimble\s+escape|проворн\p{L}*\s+побег|ловк\p{L}*\s+(?:побег|уход|отступлени)/iu },
  { name: "Pack Tactics", words: /pack\s+tactics|тактик\p{L}*\s+стаи/iu },
  { name: "Spellcasting", words: /spellcasting|колдовство|использовани\p{L}*\s+заклинаний|накладывани\p{L}*\s+заклинаний/iu },
  { name: "Aggressive", words: /\baggressive\b|агрессивн/iu },
  { name: "Sunlight Sensitivity", words: /sunlight\s+sensitivity|чувствительност\p{L}*\s+к\s+солн/iu },
  { name: "Martial Advantage", words: /martial\s+advantage|воинск\p{L}*\s+преимуществ/iu },
  { name: "Undead Fortitude", words: /undead\s+fortitude|стойкост\p{L}*\s+нежит/iu },
  { name: "Charge", words: /\bcharge\b|\bнатиск\b|атак\p{L}*\s+с\s+разбега/iu },
  { name: "Pounce", words: /\bpounce\b|наскок|прыжок\s+на/iu },
  { name: "Ambusher", words: /\bambusher\b|засадник/iu },
  { name: "Surprise Attack", words: /surprise\s+attack|внезапн\p{L}*\s+атак/iu },
  { name: "Cunning Action", words: /cunning\s+action|хитр\p{L}*\s+действи/iu },
  { name: "Sneak Attack", words: /sneak\s+attack|скрыт\p{L}*\s+атак/iu },
  { name: "Reckless", words: /\breckless\b|безрассудн/iu },
  { name: "Rampage", words: /\brampage\b|буйство|неистовств/iu },
  { name: "Flyby", words: /\bflyby\b|облёт|облет/iu },
  { name: "Parry", words: /\bparry\b|парировани/iu },
  { name: "Leadership", words: /\bleadership\b|лидерств|командир\p{L}*\s+голос/iu },
  { name: "Legendary Actions", words: /legendary\s+(?:actions?|resistance)|легендарн/iu },
  { name: "Multiattack", words: /multiattack|мультиатак/iu },
  // The fight's flags (the DM's word in traits, or the stat block's own)
  { name: "Mindless", words: /\bmindless\b|безмозгл|неразумн/iu },
  { name: "Fanatic", words: /\bfanatic(?:al)?\b|фанатик|фанатичн/iu },
  { name: "Disciplined", words: /\bdisciplined\b|дисциплинирован/iu },
  { name: "Leader", words: /\bleader\b|\bвожак|\bглавар|\bатаман|\bкомандир\b/iu },
  { name: "Scavenger", words: /\bscavenger\b|мародёр|мародер|падальщик/iu },
];
export function traitsFromText(...texts: (string | null | undefined)[]): string[] {
  const all = texts.filter(Boolean).join("\n");
  return KNOWN_TRAITS.filter((trait) => trait.words.test(all)).map((trait) => trait.name);
}
/** A trait list normalised to the known names where one matches; unknown names kept as given (up to 12). */
export function normaliseTraits(given: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const raw of given) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const known = KNOWN_TRAITS.find((trait) => trait.words.test(raw));
    out.push(known ? known.name : raw.replace(/\s+/g, " ").trim().slice(0, 40));
  }
  return [...new Set(out)].slice(0, 12);
}
export const hasTrait = (block: Pick<FoeBlock, "traits">, name: string) => block.traits.some((trait) => trait.toLowerCase() === name.toLowerCase());

/** Whether the stat block names a ranged attack (a bow, a crossbow, a sling, a thrown spear, a ranged spell). */
export function rangedFromText(...texts: (string | null | undefined)[]): boolean | null {
  const all = texts.filter(Boolean).join("\n");
  if (!all.trim()) return null;
  return /ranged|shortbow|longbow|crossbow|\bbow\b|sling|javelin|dart|ray|bolt|дальнобойн|лук\b|арбалет|праща|дротик|метательн|луч|снаряд|болт/iu.test(all);
}

const wantOf = (value: unknown): Want | null => (typeof value === "string" && (WANTS as readonly string[]).includes(value) ? value as Want : null);
const roleOf = (value: unknown): Role | null => (typeof value === "string" && (ROLES as readonly string[]).includes(value) ? value as Role : null);
const text = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** One foe's block: the combat start's row first (the DM's numbers for this fight), then the record and its private text. */
export function foeBlock(input: {
  name: string;
  row?: Record<string, unknown> | null;
  entity?: { stats?: Record<string, unknown> | null; character_sheet?: unknown; max_hp?: number | null; details?: string | null } | null;
  statblockText?: string | null;
  /** The DM's note on the foe where the record has one (a dungeon level's content row). */
  note?: string | null;
}): FoeBlock {
  const row = input.row ?? {};
  const sheet = input.entity?.character_sheet && typeof input.entity.character_sheet === "object" ? input.entity.character_sheet as Record<string, unknown> : null;
  const sheetLines = (key: string) => (Array.isArray(sheet?.[key]) ? (sheet![key] as unknown[]).filter((line): line is string => typeof line === "string") : []);
  const abilities = sheetLines("abilities"), attacks = sheetLines("attacks");
  const free = input.statblockText ?? "";
  const scores = scoresFromArray(row.scores) ?? scoresFromSheet(sheet) ?? scoresFromStats(input.entity?.stats ?? null) ?? scoresFromText(free);
  const fromText = crFromText(free);
  const cr = parseCr(row.cr) ?? fromText.cr;
  const traits = [...new Set([...normaliseTraits(Array.isArray(row.traits) ? row.traits : []), ...traitsFromText(free, abilities.join("\n"))])].slice(0, 12);
  // DM_PROMPT_DIET_1 D′ fix 3: the DM's «boss: false» is the explicit call and wins (no boss, no default boss)
  const boss = row.boss === true || (row.boss !== false && Array.isArray(row.villainActions) && row.villainActions.length > 0);
  const weapon = blockWeapon({ attacks, statblockText: free, kind: text(row.kind, 40), name: input.name, note: input.note ?? null });
  return {
    name: input.name,
    kind: text(row.kind, 40) || null,
    scores,
    traits,
    cr,
    xp: typeof row.xp === "number" && row.xp >= 0 ? Math.round(row.xp) : fromText.xp ?? (cr !== null ? xpForCr(cr) : null),
    hpMax: typeof row.max === "number" ? row.max : input.entity?.max_hp ?? null,
    // the block's own attacks decide; the hp row's kind or the name may only add a bow they name («crossbowman»), never take one away
    ranged: typeof row.ranged === "boolean" ? row.ranged : rangedFromText(free, attacks.join("\n")) ?? (rangedFromText(text(row.kind, 40), input.name) || isRangedWeapon(weapon) ? true : null),
    boss,
    villainActions: Array.isArray(row.villainActions) ? row.villainActions.map((line) => text(line, 200)).filter(Boolean).slice(0, 3) : [],
    tactic: text(row.tactic, 240) || null,
    want: wantOf(row.want),
    breaks: text(row.breaks, 200) || null,
    role: roleOf(row.role),
    weapon,
  };
}

// --- CR, XP and the HP row (the 5e tables) ------------------------------------------------------------------------
/** Experience points by challenge rating (the 5e Monster Manual / SRD table). */
const CR_XP: readonly [number, number][] = [[0, 10], [0.125, 25], [0.25, 50], [0.5, 100], [1, 200], [2, 450], [3, 700], [4, 1100], [5, 1800], [6, 2300],
  [7, 2900], [8, 3900], [9, 5000], [10, 5900], [11, 7200], [12, 8400], [13, 10000], [14, 11500], [15, 13000], [16, 15000], [17, 18000], [18, 20000],
  [19, 22000], [20, 25000], [21, 33000], [22, 41000], [23, 50000], [24, 62000], [25, 75000], [26, 90000], [27, 105000], [28, 120000], [29, 135000], [30, 155000]];
export function xpForCr(cr: number): number {
  let best = CR_XP[0];
  for (const row of CR_XP) if (row[0] <= cr + 1e-9) best = row;
  return best[1];
}
/** The hit points a monster of a CR is built with (the 2014 DMG's «Monster Statistics by Challenge Rating», the row's
 * lower bound): a boss is built above its row (Sly Flourish: «double or triple the hit points»). */
const CR_HP_FLOOR: readonly [number, number][] = [[0, 1], [0.125, 7], [0.25, 36], [0.5, 50], [1, 71], [2, 86], [3, 101], [4, 116], [5, 131], [6, 146], [7, 161],
  [8, 176], [9, 191], [10, 206], [11, 221], [12, 236], [13, 251], [14, 266], [15, 281], [16, 296], [17, 311], [18, 326], [19, 341], [20, 356]];
export function hpRowFloor(cr: number): number {
  let best = CR_HP_FLOOR[0];
  for (const row of CR_HP_FLOOR) if (row[0] <= cr + 1e-9) best = row;
  return cr > 20 ? 356 + Math.round((cr - 20) * 45) : best[1];
}
export const crText = (cr: number) => (cr === 0.125 ? "1/8" : cr === 0.25 ? "1/4" : cr === 0.5 ? "1/2" : String(cr));
