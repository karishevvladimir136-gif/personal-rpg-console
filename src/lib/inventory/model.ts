// Fix run after session 2, stage D (docs/runs/fix-s2-inventory-design.md): the one records-and-inventory model,
// shared by the DM's tools (dm-loop/execute.ts), the owner's moves and the screens. Pure: no server imports.
//   - An item is a row of rpg_items; its kind is `category`; bonuses, hands, charges and attunement live in its
//     `detail` (never as an entity counter named after the thing).
//   - A counter is an entity resource with `_max`, only for pools (spell slots, hit dice, class charges); its label
//     in the campaign language lives in the entity's public profile (`counterLabels`), so no screen shows a raw key.
//   - Money is a wallet: on a character, its `currency_<word>` entries (stored with the record's resources since
//     polish group 8, never shown or edited as counters); on a place, a base or a body's pile, `detail.wallet` of the
//     storage. A coin system is recognised from the coin words already recorded (5e: пм, зм, эм, см, мм), which gives
//     the order of value and the full names.
//   - The doll is one eleven-slot set for every humanoid record.
import type { Entity, EquipmentSlot, Item, ItemDetail, Storage } from "../persistence/contracts.ts";

type Lang = "ru" | "en";
const lang = (value: unknown): Lang => (value === "ru" ? "ru" : "en");

// --- kinds and slots -----------------------------------------------------------------------------------------
export const ITEM_KINDS = ["weapon", "focus", "shield", "armor", "clothing", "jewelry", "accessory", "ammunition", "consumable", "tool", "gear", "misc"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
const KIND_WORDS: Record<ItemKind, [string, string]> = {
  weapon: ["оружие", "weapon"], focus: ["фокусировка", "focus"], shield: ["щит", "shield"], armor: ["доспех", "armor"], clothing: ["одежда", "clothing"],
  jewelry: ["украшение", "jewelry"], accessory: ["аксессуар", "accessory"], ammunition: ["боеприпасы", "ammunition"],
  consumable: ["расходуемое", "consumable"], tool: ["инструмент", "tool"], gear: ["снаряжение", "gear"], misc: ["разное", "misc"],
};
export function kindLabel(kind: string, language: unknown): string {
  const words = KIND_WORDS[kind as ItemKind];
  return words ? words[lang(language) === "ru" ? 0 : 1] : kind;
}

export const SLOT_IDS = ["head", "amulet", "cloak", "body", "gloves", "belt", "boots", "ring_left", "ring_right", "hand", "offhand"] as const;
export type SlotId = (typeof SLOT_IDS)[number];
/** The doll (items 14, 27, 33): Baldur's Gate-like, no «Ноги»; each slot names the kinds it takes. WIZARD_POLISH_1 item 8:
 * the hands hold a focus (a rod, a wand, a staff, an orb), the head takes an accessory or a jewel (goggles, a monocle, a
 * circlet) besides a helm or a hat. The same set as `rpg_private.universal_slots` (migration 202612090201). */
export function universalSlots(language: unknown): EquipmentSlot[] {
  const ru = lang(language) === "ru";
  return [
    { id: "head", label: ru ? "Голова" : "Head", accepts: ["armor", "clothing", "accessory", "jewelry"] },
    { id: "amulet", label: ru ? "Амулет" : "Amulet", accepts: ["jewelry", "accessory"] },
    { id: "cloak", label: ru ? "Плащ" : "Cloak", accepts: ["clothing", "armor"] },
    { id: "body", label: ru ? "Броня / одежда" : "Armor / clothing", accepts: ["armor", "clothing"] },
    { id: "gloves", label: ru ? "Перчатки / наручи" : "Gloves / bracers", accepts: ["armor", "clothing", "accessory"] },
    { id: "belt", label: ru ? "Пояс" : "Belt", accepts: ["gear", "accessory", "tool", "clothing"] },
    { id: "boots", label: ru ? "Сапоги" : "Boots", accepts: ["armor", "clothing"] },
    { id: "ring_left", label: ru ? "Кольцо (левая)" : "Ring (left)", accepts: ["jewelry"] },
    { id: "ring_right", label: ru ? "Кольцо (правая)" : "Ring (right)", accepts: ["jewelry"] },
    { id: "hand", label: ru ? "Основная рука" : "Main hand", accepts: ["weapon", "focus", "tool"] },
    { id: "offhand", label: ru ? "Вторая рука" : "Off hand", accepts: ["weapon", "shield", "focus", "tool", "gear"] },
  ];
}
/** Older slot ids → the new set; null: the slot is gone and its item comes off (kept in the inventory). */
export const SLOT_REMAP: Readonly<Record<string, SlotId | null>> = Object.freeze({
  neck: "amulet", talisman: "amulet", ring1: "ring_left", ring2: "ring_right", legs: null,
});
const CURRENT_ACCEPTS = new Map(universalSlots("en").map((slot) => [slot.id, slot.accepts]));
/** A record whose slots are not the eleven (older records, or none yet) gets them; an object or a faction never.
 * WIZARD_POLISH_1: so does a record whose eleven are older than the current set (a head that takes no accessory, a
 * hand that holds no focus) — the new set only adds kinds, so what it wears stays where it is. */
export function needsUniversalSlots(entity: Pick<Entity, "kind" | "equipment_slots">): boolean {
  if (!["player", "companion", "npc"].includes(entity.kind)) return false;
  const ids = entity.equipment_slots.map((slot) => slot.id);
  if (ids.length !== SLOT_IDS.length || SLOT_IDS.some((id) => !ids.includes(id))) return true;
  return entity.equipment_slots.some((slot) => (CURRENT_ACCEPTS.get(slot.id) ?? []).some((kind) => !(slot.accepts ?? []).includes(kind)));
}

/** The kind a thing most likely is, by its head noun only (the owner confirms on the review; an existing
 * `possession` converts by the same rule, else gear). */
export function guessKind(name: string): ItemKind {
  const n = name.toLocaleLowerCase();
  const has = (...stems: string[]) => stems.some((stem) => n.includes(stem));
  if (has("зель", "эликсир", "potion", "elixir", "свиток", "scroll")) return "consumable";
  if (has("стрел", "болт", "пул", "дротик", "arrow", "bolt", "bullet")) return "ammunition";
  if (has("кольц", "перстен", "амулет", "медальон", "ожерел", "ring", "amulet", "necklace", "pendant")) return "jewelry";
  if (/(^|[^а-яё])щит|shield/.test(n)) return "shield";
  if (has("кольчу", "доспех", "латы", "кирас", "бригантин", "armor", "armour", "mail", "breastplate")) return "armor";
  if (has("плащ", "мантия", "роба", "шляп", "капюшон", "сапог", "ботин", "перчат", "рубах", "куртк", "cloak", "robe", "hat", "boots", "gloves", "shirt", "coat"))
    return "clothing";
  if (has("меч", "кинжал", "нож", "топор", "секир", "булав", "молот", "копь", "посох", "лук", "арбалет", "сабл", "скимитар", "рапир", "пистол", "гарпун",
    "sword", "dagger", "knife", "axe", "mace", "hammer", "spear", "staff", "bow", "crossbow", "scimitar", "rapier", "pistol")) return "weapon";
  if (has("набор", "инструмент", "отмычк", "kit", "tools", "picks")) return "tool";
  return "gear";
}

/** WIZARD_POLISH_1 item 8: the kind a new thing is filed under when its record names none (the hero draft, the DM's
 * things): a rod, a wand, an orb, a crystal, a staff (not a quarterstaff) is a focus — before the bolts of «wand of
 * lightning bolts»; goggles, spectacles, a monocle an accessory worn on the head; a circlet, a diadem a jewel; anything
 * else as `guessKind` says (which stays the same rule as the database's `guess_item_kind`). */
export function fileKind(name: string): ItemKind {
  const n = name.toLocaleLowerCase();
  if (/(зель|эликсир|potion|elixir|свиток|scroll)/u.test(n)) return "consumable";
  if (FOCUS_WORDS.test(n) || (STAFF_WORDS.test(n) && !/quarter|боев/u.test(n))) return "focus";
  if (EYEWEAR_WORDS.test(n)) return "accessory";
  if (/(circlet|diadem|tiara|диадем|тиар)/u.test(n)) return "jewelry";
  return guessKind(name);
}
/** A focus by its name: a rod, a wand, an orb, a crystal (a staff is the separate STAFF_WORDS: a quarterstaff stays a weapon). */
const FOCUS_WORDS = /(^|[^\p{L}])(rods?|wands?|orbs?|crystals?|sceptres?|scepters?|totems?|жезл\p{L}*|палоч\p{L}*|скипетр\p{L}*|кристалл\p{L}*|сфер[аыуе]|тотем\p{L}*)($|[^\p{L}])/u;
const STAFF_WORDS = /(^|[^\p{L}])(staff|staves|посох\p{L}*)($|[^\p{L}])/u;
const EYEWEAR_WORDS = /(^|[^\p{L}])(goggles|spectacles|monocles?|eyeglasses|lenses|pince-nez|очк[иоа]\p{L}*|монокл\p{L}*|пенсне|линз\p{L}*)($|[^\p{L}])/u;
/** Goggles, spectacles, a monocle, a circlet: the name points at the head (the hero draft and the doll's slot rule). */
export function wornOnHead(name: string): boolean {
  const n = name.toLocaleLowerCase();
  return EYEWEAR_WORDS.test(n) || /(circlet|diadem|tiara|диадем|тиар|обруч)/u.test(n);
}
/** WIZARD_POLISH_1 item 8: the kind an existing record should obviously have instead of its own — a rod, a wand, an orb
 * filed as an accessory or gear is a focus (a staff too, unless it was filed as a weapon: a quarterstaff); goggles or
 * spectacles filed as gear are an accessory. Null: the record's kind stands (any doubt keeps it). The one-time refile
 * chip offers these; the hero draft and the DM's `item create` file new things by the same rule. */
export function obviousKind(name: string, category: string): ItemKind | null {
  const n = name.toLocaleLowerCase();
  if (/(зель|эликсир|potion|elixir|свиток|scroll)/u.test(n)) return null;
  if (FOCUS_WORDS.test(n) && ["accessory", "jewelry", "gear", "misc", "tool", "weapon", "ammunition"].includes(category)) return "focus";
  if (STAFF_WORDS.test(n) && !/quarter|боев/u.test(n) && ["accessory", "jewelry", "gear", "misc", "tool"].includes(category)) return "focus";
  if (EYEWEAR_WORDS.test(n) && ["gear", "misc", "tool", "weapon"].includes(category)) return "accessory";
  return null;
}

/** WIZARD_POLISH_1 item 7: a thing's charges from its own words — «1/day», «once per day», «7 charges», «max 3 charges»,
 * «recharges at dawn» (one use a day when no number is given), «3 заряда», «1 раз в день». Null: the text names none. */
export function chargesFromText(text: string): { value: number; max: number } | null {
  const t = ` ${text.toLocaleLowerCase().replace(/\s+/g, " ")} `;
  const n = (word: string): number | null => {
    const number = Number(word);
    if (Number.isInteger(number)) return number;
    return ({ once: 1, one: 1, twice: 2, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
      один: 1, одна: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10 } as Record<string, number>)[word] ?? null;
  };
  const counts = [
    // «7 charges», «max 3 charges», «up to 10 charges», «has seven charges»
    /(?:^|[^\p{L}\d+])(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)\s+charges?\b/u,
    // «3 заряда», «семь зарядов»
    /(?:^|[^\p{L}\d+])(\d{1,3}|один|два|три|четыре|пять|шесть|семь|восемь|девять|десять)\s+заряд\p{L}*/u,
    // «1/day», «2 / long rest», «1/день»
    /(?:^|[^\p{L}\d])(\d{1,2})\s*\/\s*(?:day|long rest|dawn|день|сутки|долгий отдых)/u,
    // «once per day», «twice a day», «3 times per day», «2 uses per long rest»
    /(?:^|[^\p{L}\d])(once|twice|\d{1,2}|one|two|three)\s*(?:times?|uses?)?\s*(?:per|a|each)\s+(?:day|long rest)/u,
    // «1 раз в день», «2 раза в сутки»
    /(?:^|[^\p{L}\d])(\d{1,2}|один|два|три)\s+раз\p{L}*\s+(?:в|за)\s+(?:день|сутки)/u,
    // «charges: 7», «заряды: 3»
    /(?:charges|заряды)\s*:\s*(\d{1,3})(?!\d)/u,
    // «max 3», «maximum 3», «(max. 3)», «макс. 3», «максимум 3» (the stage's «max N»)
    // — a count of something else («max 3 creatures») is not a counter
    /(?:^|[^\p{L}])(?:max(?:imum)?|макс(?:имум)?)\.?\s*(\d{1,3})(?=\s*(?:$|[^\p{L}\s\d]|uses?(?!\p{L})|заряд|раз))/u,
  ];
  for (const pattern of counts) {
    const match = pattern.exec(t);
    const max = match ? n(match[1]) : null;
    if (max !== null && max >= 1 && max <= 1000) return { value: max, max };
  }
  if (/(\(daily\)|\bonce daily\b|\brecharges? (?:daily |each day )?at dawn\b|восстанавлива\p{L}* на рассвете)/u.test(t)) return { value: 1, max: 1 };
  return null;
}

// --- item mechanics (detail) ---------------------------------------------------------------------------------
export type ItemBonus = { to: string; value: number };
/** MERGE_PLAY_2B: a thing's rule — what its revision does in the rules (a +1, an extra die, a damage type, a property). */
export type ItemRule = { bonus?: number; damage?: string; damageType?: string; property?: string };
/** What a revision replaced (so the owner can take it back from the changes card): the row's words and rules before it. */
export type ItemRevisedFrom = { at: number; name: string; mechanics: string; rarity: Item["rarity"] | null; rule: ItemRule | null; bonuses: ItemBonus[] };
export type ItemMechanics = { bonuses: ItemBonus[]; hands: 1 | 2; charges: { value: number; max: number } | null; attunement: boolean; rule: ItemRule | null };
type MechanicsDetail = ItemDetail & { bonuses?: ItemBonus[]; hands?: number; charges?: { value: number; max: number }; attunement?: boolean; rule?: ItemRule; revisedFrom?: ItemRevisedFrom };
export function itemMechanics(item: Pick<Item, "detail">): ItemMechanics {
  const detail = (item.detail ?? {}) as MechanicsDetail;
  const bonuses = Array.isArray(detail.bonuses) ? detail.bonuses.filter((row) => row && typeof row.to === "string" && Number.isInteger(row.value)) : [];
  const charges = detail.charges && Number.isInteger(detail.charges.value) && Number.isInteger(detail.charges.max) ? detail.charges : null;
  return { bonuses, hands: detail.hands === 2 ? 2 : 1, charges, attunement: detail.attunement === true, rule: itemRuleOf(detail.rule) };
}
/** A stored rule read back (an empty or malformed one is none). */
export function itemRuleOf(value: unknown): ItemRule | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const rule: ItemRule = {};
  if (Number.isInteger(row.bonus) && row.bonus !== 0) rule.bonus = row.bonus as number;
  if (typeof row.damage === "string" && /^[1-9]\d?[dк][1-9]\d?$/u.test(row.damage)) rule.damage = row.damage;
  if (typeof row.damageType === "string" && row.damageType.trim()) rule.damageType = row.damageType.trim().slice(0, 30);
  if (typeof row.property === "string" && row.property.trim()) rule.property = row.property.trim().slice(0, 60);
  return Object.keys(rule).length ? rule : null;
}
/** The rule in a line — «+1, +1d4 fire, magical» («+1, +1к4 огонь»): the changes card names the mechanical change. */
export function ruleLine(rule: ItemRule | null | undefined, language: unknown = "en"): string {
  if (!rule) return "";
  const ru = lang(language) === "ru";
  const die = rule.damage ? (ru ? rule.damage.replace("d", "к") : rule.damage.replace("к", "d")) : "";
  const parts = [rule.bonus ? `${rule.bonus > 0 ? "+" : "−"}${Math.abs(rule.bonus)}` : "",
    die ? `+${die}${rule.damageType ? ` ${rule.damageType}` : ""}` : rule.damageType ? (ru ? `урон: ${rule.damageType}` : `${rule.damageType} damage`) : "",
    rule.property ?? ""].filter(Boolean);
  return parts.join(", ");
}
/** The revision a thing's record keeps for the owner's undo (absent on a thing never revised). */
export function revisedFromOf(item: Pick<Item, "detail">): ItemRevisedFrom | null {
  const row = (item.detail as MechanicsDetail | undefined)?.revisedFrom;
  return row && typeof row === "object" && typeof row.name === "string" ? row : null;
}
/** 5e: an attuned creature holds at most three attuned items. */
export const ATTUNEMENT_LIMIT = 3;

/** The slot a thing's name points at among the slots that take its kind («кольцо» → a ring slot, «плащ» → the cloak). */
const SLOT_WORDS: [string[], string[]][] = [
  [["ring_left", "ring_right"], ["кольц", "перстен", "ring"]],
  [["amulet"], ["амулет", "медальон", "ожерел", "подвеск", "талисман", "клык", "amulet", "necklace", "pendant", "talisman"]],
  [["cloak"], ["плащ", "накидк", "cloak", "cape", "mantle"]],
  [["gloves"], ["перчат", "наруч", "рукавиц", "gloves", "gauntlet", "bracer"]],
  [["boots"], ["сапог", "ботин", "башмак", "boots", "shoes"]],
  [["head"], ["шлем", "шляп", "капюшон", "корон", "диадем", "обруч", "очки", "монокл", "пенсне", "helm", "hat", "hood", "crown", "circlet", "goggles", "spectacles", "monocle", "pince-nez"]],
  [["belt"], ["пояс", "ремен", "belt"]],
  [["body"], ["кольчу", "доспех", "латы", "кирас", "бригантин", "панцир", "рубах", "куртк", "мантия", "роба", "камзол", "armor", "armour", "mail", "breastplate", "robe", "shirt", "coat", "jerkin"]],
];
function slotsByName(name: string, category: string, fitting: EquipmentSlot[]): EquipmentSlot[] {
  const n = name.toLocaleLowerCase();
  for (const [ids, words] of SLOT_WORDS)
    if (words.some((word) => n.includes(word))) { const named = fitting.filter((slot) => ids.includes(slot.id)); if (named.length) return named; }
  // Armour or clothing the name says nothing about is worn on the body first.
  if (category === "armor" || category === "clothing") return [...fitting].sort((a, b) => Number(b.id === "body") - Number(a.id === "body"));
  return fitting;
}

export type EquipPlan = { ok: true; slot: EquipmentSlot; unequip: Item[] } | { ok: false; reason: string; hint?: string };
/** Where an item goes on its owner's doll (the DM's `item equip` and the owner's «Надеть» use this one rule): a slot
 * that takes its kind — the one asked for, else the first free one its name points at (rings: left, then right); a two-handed thing
 * fills the main hand and keeps the off hand empty; what was in the slot comes off and stays in the inventory. */
export function equipPlan(owner: Pick<Entity, "id" | "name" | "equipment_slots">, items: readonly Item[], item: Item, wanted: string | null, language: unknown): EquipPlan {
  const ru = lang(language) === "ru";
  const fitting = owner.equipment_slots.filter((slot) => slot.accepts.includes(item.category));
  if (!fitting.length) return { ok: false, reason: ru ? `У ${owner.name} нет места для вещи вида «${kindLabel(item.category, language)}».` : `${owner.name} has no slot that takes a ${item.category}.`,
    hint: `Slots: ${owner.equipment_slots.map((slot) => `${slot.id} (${slot.accepts.join("/")})`).join(", ") || "none"}.` };
  const worn = items.filter((row) => row.equipped_entity_id === owner.id && row.id !== item.id && row.quantity > 0);
  const at = (slotId: string) => worn.find((row) => row.equipped_slot === slotId) ?? null;
  const twoHanded = itemMechanics(item).hands === 2;
  if (twoHanded && !fitting.some((slot) => slot.id === "hand"))
    return { ok: false, reason: ru ? `${item.name} — двуручная вещь, она берётся в основную руку.` : `${item.name} is two-handed; it goes in the main hand.` };
  const named = slotsByName(item.name, item.category, fitting);
  const slot = twoHanded ? fitting.find((s) => s.id === "hand")!
    : wanted ? fitting.find((s) => s.id === wanted) : named.find((s) => !at(s.id)) ?? named[0];
  if (!slot) return { ok: false, reason: ru ? `Нет слота «${wanted}» для этой вещи.` : `No slot "${wanted}" for a ${item.category}.`, hint: `Fitting slots: ${fitting.map((s) => s.id).join(", ")}.` };
  const mainHand = at("hand");
  if (slot.id === "offhand" && mainHand && itemMechanics(mainHand).hands === 2)
    return { ok: false, reason: ru ? `Вторая рука занята: ${mainHand.name} держат двумя руками.` : `The off hand is taken: ${mainHand.name} is held in both hands.` };
  if (itemMechanics(item).attunement && worn.filter((row) => itemMechanics(row).attunement).length >= ATTUNEMENT_LIMIT)
    return { ok: false, reason: ru ? `Настроиться можно не больше чем на ${ATTUNEMENT_LIMIT} вещи; сначала снимите одну.` : `At most ${ATTUNEMENT_LIMIT} attuned items; take one off first.` };
  const unequip = [at(slot.id), twoHanded ? at("offhand") : null].filter((row): row is Item => !!row);
  return { ok: true, slot, unequip };
}

/** The text names the thing: a word of its name (four letters or more, its stem — «секира» in «секирой») is in the text. */
function namesThing(text: string, name: string): boolean {
  const words = name.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4);
  return words.some((word) => text.includes(word.slice(0, Math.max(4, word.length - 2))));
}
/** The bonuses of an actor's equipped items that match a roll's reason or skill (item 14: they reach the roll with
 * their source; a sheet line no longer folds them in). «все проверки» / «all checks» match every check. */
export function equippedBonuses(items: readonly Item[], actorId: string, text: string): { source: string; value: number }[] {
  const wanted = text.toLocaleLowerCase();
  const out: { source: string; value: number }[] = [];
  for (const item of items) {
    if (item.equipped_entity_id !== actorId || item.quantity <= 0) continue;
    for (const bonus of itemMechanics(item).bonuses) {
      const to = bonus.to.toLocaleLowerCase().trim();
      const everything = ["все проверки", "all checks", "все броски", "all rolls"].includes(to);
      const stems = to.split(/[\s,]+/).filter((word) => word.length >= 3).map((word) => word.slice(0, Math.max(3, word.length - 2)));
      if (everything || (stems.length && stems.every((stem) => wanted.includes(stem)))) out.push({ source: `${item.name} ${bonus.value >= 0 ? "+" : ""}${bonus.value}`, value: bonus.value });
    }
    // MERGE_PLAY_2B: a weapon's rule bonus («+1») reaches an attack that names the weapon (its own word, declined or not).
    const rule = itemMechanics(item).rule;
    if (rule?.bonus && item.category === "weapon" && namesThing(wanted, item.name)) out.push({ source: `${item.name} ${rule.bonus >= 0 ? "+" : ""}${rule.bonus}`, value: rule.bonus });
  }
  return out;
}

// --- counters and their labels -------------------------------------------------------------------------------
const POOL_LABELS: Record<string, [string, string]> = {
  hit_dice: ["Кости хитов", "Hit dice"], ki: ["Ки", "Ki"], sorcery_points: ["Очки чародейства", "Sorcery points"],
  arcane_recovery: ["Магическое восстановление", "Arcane recovery"], heroic_inspiration: ["Героическое вдохновение", "Heroic inspiration"],
  channel_divinity: ["Божественный канал", "Channel divinity"], bardic_inspiration: ["Вдохновение барда", "Bardic inspiration"],
  rage: ["Ярость", "Rage"], superiority_dice: ["Кости превосходства", "Superiority dice"], lay_on_hands: ["Наложение рук", "Lay on hands"],
  wild_shape: ["Дикий облик", "Wild shape"], action_surge: ["Всплеск действий", "Action surge"], second_wind: ["Второе дыхание", "Second wind"],
  stress: ["Стресс", "Stress"], sanity: ["Рассудок", "Sanity"], exhaustion: ["Истощение", "Exhaustion"],
};
type Profiled = Pick<Entity, "public_profile">;
function storedLabels(entity: Profiled): Record<string, string> {
  const labels = (entity.public_profile as { counterLabels?: unknown } | undefined)?.counterLabels;
  return labels && typeof labels === "object" && !Array.isArray(labels) ? labels as Record<string, string> : {};
}
/** A counter's label in the campaign language: the label the DM gave (or the migration filled), a known pool, the
 * spell-slot level; otherwise the key made readable (and the screens mark it for renaming). Never a raw key. */
export function counterLabel(entity: Profiled, key: string, language: unknown): string {
  const ru = lang(language) === "ru";
  const stored = storedLabels(entity)[key];
  if (typeof stored === "string" && stored.trim()) return stored.trim();
  const slot = /^spell_slots_(\d)$/.exec(key);
  if (slot) return ru ? `Ячейки ${slot[1]} круга` : `Level ${slot[1]} slots`;
  const pool = POOL_LABELS[key] ?? POOL_LABELS[key.replace(/^resource_/, "")];
  if (pool) return pool[ru ? 0 : 1];
  const text = key.replace(/^resource_/, "").replaceAll(/[_-]+/g, " ").trim();
  return text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : key;
}
const LATIN: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
/** Fix run F (item 32 b): a counter named in any language — «Ячейки 1 круга» is `spell_slots_1`, «Кости хитов» is
 * `hit_dice`, any other name gets a Latin key made from it — and the name is kept as the label the player sees.
 * A Latin identifier stays as it is (no label). Null: nothing usable. */
export function counterKeyOf(name: string): { key: string; label: string | null } | null {
  const text = name.trim().toLocaleLowerCase();
  if (/^[a-z][a-z0-9_ -]{0,59}$/.test(text)) return { key: text.replace(/[\s-]+/g, "_"), label: null };
  const shown = name.trim().slice(0, 60);
  const slot = /(ячейк|слот)\D*([1-9])/u.exec(text);
  if (slot) return { key: `spell_slots_${slot[2]}`, label: shown };
  const pool = Object.entries(POOL_LABELS).find(([, [ru]]) => ru.toLocaleLowerCase() === text);
  if (pool) return { key: pool[0], label: shown };
  const latin = [...text].map((ch) => LATIN[ch] ?? ch).join("").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
  return /^[a-z][a-z0-9_]{0,59}$/.test(latin) ? { key: latin, label: shown } : null;
}
/** Whether a counter has a real label (stored, a known pool or a slot level) — the rest are marked for renaming. */
export function counterLabelled(entity: Profiled, key: string): boolean {
  // A record's «resource_stress» is the known pool «stress» (the noir sample's «?» on Stress).
  return !!storedLabels(entity)[key] || /^spell_slots_\d$/.test(key) || key in POOL_LABELS || key.replace(/^resource_/, "") in POOL_LABELS;
}
/** A counter that is really a thing (potions) — the `resource` tool refuses it and the migration turns it into items. */
export function potionCounter(key: string, label = ""): boolean {
  const text = `${key} ${label}`.toLocaleLowerCase();
  return /(^|[_\s])(healing_)?potions?($|[_\s])|elixir|зель|эликсир/.test(text);
}

// --- money ---------------------------------------------------------------------------------------------------
export type Coin = { code: string; name: string; value: number; words: string[] };
/** The 5e coins in order of value (the smallest is 1): the code shown, the full name on hover, the words (stems) the
 * DM may use for it. A campaign whose recorded money uses any of these words keeps this order and these names. */
export function coins5e(language: unknown): Coin[] {
  const ru = lang(language) === "ru";
  return [
    { code: ru ? "пм" : "pp", name: ru ? "платиновые монеты" : "platinum pieces", value: 1000, words: ["пм", "платин", "pp", "platinum"] },
    { code: ru ? "зм" : "gp", name: ru ? "золотые монеты" : "gold pieces", value: 100, words: ["зм", "золот", "gp", "gold"] },
    { code: ru ? "эм" : "ep", name: ru ? "электрумовые монеты" : "electrum pieces", value: 50, words: ["эм", "электр", "ep", "electrum"] },
    { code: ru ? "см" : "sp", name: ru ? "серебряные монеты" : "silver pieces", value: 10, words: ["см", "серебр", "sp", "silver"] },
    { code: ru ? "мм" : "cp", name: ru ? "медные монеты" : "copper pieces", value: 1, words: ["мм", "медн", "медяк", "cp", "copper"] },
  ];
}
const coinWord = (word: string) => word.toLocaleLowerCase().replace(/[«»"'“”.]/g, "").replace(/\s+/g, " ").trim();
/** The 5e coin a word names («золотые», «зм», «золотых монет», «gold pieces»), else null. */
export function coinOf(word: string, language: unknown): Coin | null {
  const w = coinWord(word);
  if (!w) return null;
  for (const coin of coins5e(language)) {
    if (coin.words.some((stem) => (stem.length <= 2 ? w === stem || w.startsWith(`${stem} `) : w.startsWith(stem) || w.split(" ").some((part) => part.startsWith(stem)))))
      return coin;
  }
  return null;
}

export type Wallet = Record<string, number>;
/** A character's wallet: its currency entries (label → amount; zero kept). */
export function walletOfEntity(entity: Pick<Entity, "resources">): Wallet {
  const wallet: Wallet = {};
  for (const [key, value] of Object.entries(entity.resources ?? {}))
    if (key.startsWith("currency_") && !key.endsWith("_max") && !key.endsWith("_min") && Number.isFinite(value)) wallet[key.slice("currency_".length).replaceAll("_", " ")] = Number(value);
  return wallet;
}
/** A storage's wallet (a place's chest, a base, a body's pile): `detail.wallet`. */
export function walletOfStorage(storage: Pick<Storage, "detail">): Wallet {
  const wallet = (storage.detail as { wallet?: unknown } | undefined)?.wallet;
  if (!wallet || typeof wallet !== "object" || Array.isArray(wallet)) return {};
  return Object.fromEntries(Object.entries(wallet as Record<string, unknown>).filter(([, value]) => Number.isInteger(value) && (value as number) >= 0)) as Wallet;
}
export type WalletPart = { label: string; amount: number; title: string; value: number | null };
/** The wallet in the system's order of value (5e coins first, by value; other currencies after, as recorded), zero
 * coins hidden; the code shown, the full name on hover (items 33, 52). */
export function walletParts(wallet: Wallet, language: unknown): WalletPart[] {
  const parts = Object.entries(wallet).filter(([, amount]) => amount > 0).map(([label, amount], index) => {
    const coin = coinOf(label, language);
    return { label: coin ? coin.code : label, amount, title: coin ? coin.name : label, value: coin ? coin.value : null, index };
  });
  // Two records of one coin (an older «золотые» and «зм») show as one.
  const merged = new Map<string, (typeof parts)[number]>();
  for (const part of parts) {
    const seen = merged.get(part.label);
    if (seen) seen.amount += part.amount; else merged.set(part.label, { ...part });
  }
  return [...merged.values()].sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.index - b.index)
    .map(({ label, amount, title, value }) => ({ label, amount, title, value }));
}
/** Fix S3-pre A-33: the coin in words for its amount — «1 золотая», «3 золотые», «10 золотых»; «10 gold» — so the
 * wallet reads without hovering; an unknown currency keeps its own label. */
export function coinAmountWord(label: string, amount: number, language: unknown): string {
  if (lang(language) === "ru") {
    const stem = ({ пм: "платинов", зм: "золот", эм: "электрумов", см: "серебрян", мм: "медн" } as Record<string, string>)[label];
    if (!stem) return label;
    const n = Math.abs(amount) % 100, last = n % 10;
    return stem + (last === 1 && n !== 11 ? "ая" : last >= 2 && last <= 4 && (n < 12 || n > 14) ? "ые" : "ых");
  }
  return ({ pp: "platinum", gp: "gold", ep: "electrum", sp: "silver", cp: "copper" } as Record<string, string>)[label] ?? label;
}
/** «Кошелёк: 10 зм · 11 см · 26 мм» (or «Кошелёк: пусто»). */
export function walletLine(wallet: Wallet, language: unknown): string {
  const ru = lang(language) === "ru";
  const parts = walletParts(wallet, language);
  return `${ru ? "Кошелёк" : "Purse"}: ${parts.length ? parts.map((part) => `${part.amount} ${part.label}`).join(" · ") : ru ? "пусто" : "empty"}`;
}

// --- stacks --------------------------------------------------------------------------------------------------
const STOP_WORDS = new Set(["для", "из", "с", "со", "и", "в", "на", "of", "for", "the", "a", "an", "with"]);
const stem = (word: string) => (word.length <= 4 ? word : word.slice(0, Math.max(4, word.length - 3)));
const ADJECTIVE = /(ые|ие|ий|ый|ой|ая|яя|ое|ее|ого|его|ых|их|ую|юю|ей|ым|им|ыми|ими)$/;
function nameWords(name: string): string[] {
  return name.toLocaleLowerCase().replace(/ё/g, "е").replace(/[«»"'“”()[\].,:;!?—–-]+/g, " ").split(/\s+/).filter(Boolean);
}
/** A name's words for stacking: lower case, no quotes or punctuation, no stop words, stems. */
export function nameStems(name: string): string[] {
  return nameWords(name).filter((word) => !STOP_WORDS.has(word)).map(stem);
}
/** The head noun's stem: Russian — the first word that is not an adjective («лёгкие болты для арбалета» → «болт»);
 * Latin — the last word before «for / of / with» («light bolts for a crossbow» → «bolts»). */
function headStem(name: string): string {
  const words = nameWords(name);
  if (/[a-z]/.test(words.join(""))) {
    const cut = words.findIndex((word) => ["for", "of", "with"].includes(word));
    const before = (cut > 0 ? words.slice(0, cut) : words).filter((word) => !STOP_WORDS.has(word));
    return stem(before[before.length - 1] ?? "");
  }
  const content = words.filter((word) => !STOP_WORDS.has(word));
  return stem(content.find((word) => !ADJECTIVE.test(word)) ?? content[content.length - 1] ?? "");
}
/** The stems after «для / for» — what a thing is for, not what it is («болты для лёгкого арбалета» → лёгкого арбалета). */
function purposeStems(name: string): Set<string> {
  const words = nameWords(name);
  const cut = words.findIndex((word) => word === "для" || word === "for");
  return new Set(cut < 0 ? [] : words.slice(cut + 1).filter((word) => !STOP_WORDS.has(word)).map(stem));
}
/** Whether two stacks are one thing (conservative: any doubt keeps two). Same owner, storage, kind and plain rarity,
 * neither equipped, lent or pledged, compatible properties, and the names' stems equal — or one name's stems inside
 * the other's with the same head noun, the longer adding only what the thing is for («лёгкие болты» ⊂ «болты для
 * лёгкого арбалета»; «зелье лечения» and «зелье великого лечения» stay two). */
export function sameStack(a: Item, b: Item): boolean {
  if (a.id === b.id || a.quantity <= 0 || b.quantity <= 0) return false;
  if (a.owner_entity_id !== b.owner_entity_id || a.storage_id !== b.storage_id || a.category !== b.category) return false;
  if ((a.rarity ?? "common") !== "common" || (b.rarity ?? "common") !== "common") return false;
  if (a.equipped_entity_id || b.equipped_entity_id || a.detail?.status || b.detail?.status) return false;
  if (a.mechanics.trim() && b.mechanics.trim() && a.mechanics.trim() !== b.mechanics.trim()) return false;
  const setX = new Set(nameStems(a.name)), setY = new Set(nameStems(b.name));
  if (!setX.size || !setY.size) return false;
  if (setX.size === setY.size && [...setX].every((word) => setY.has(word))) return true;
  const [small, large] = setX.size < setY.size ? [setX, setY] : [setY, setX];
  const longer = setX.size < setY.size ? b.name : a.name;
  const purpose = purposeStems(longer);
  return [...small].every((word) => large.has(word)) && headStem(a.name) === headStem(b.name)
    && [...large].every((word) => small.has(word) || purpose.has(word));
}

// --- spells (sheet v2) ---------------------------------------------------------------------------------------
export type SpellRecord = {
  name: string;
  /** 0 = a cantrip. */
  level: number;
  castingTime?: string; range?: string; components?: string; duration?: string; saveOrAttack?: string; damage?: string;
  higherLevels?: string; text?: string;
  ritual?: boolean; concentration?: boolean;
  /** In the spellbook / known. */
  known?: boolean;
  prepared?: boolean;
  /** Fix S3-accept В1: the spell as a thing — a stable id (its picture's subject; one name, one id, so a spell two
   * people know shares one picture as items of a type do), its school in the campaign's words, and its own history
   * («выучено в Кормире», «переписано со свитка»). The database admits them (migration 202610230511). */
  id?: string;
  school?: string;
  history?: string[];
};
/** Fix S3-accept В1: the id a spell keeps — derived from its name (ё = е, case and spaces ignored), so the DM's call,
 * the owner's toggle and the one-time conversion give one spell one id with no generator (and a replayed turn the same). */
export function spellId(name: string): string {
  const key = `spell:${name.trim().toLocaleLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ")}`;
  const hex = [0x811c9dc5, 0x6a09e667, 0x9e3779b9, 0x85ebca6b].map((seed) => {
    let h = seed >>> 0;
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
  }).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${((parseInt(hex[16], 16) & 3) | 8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
export type SpellView = { level: number; label: string; spells: SpellRecord[]; slots: { value: number; max: number } | null; prepared: number };
/** The spells tab's groups: cantrips, then each level with its slot pips and «подготовлено N из M». */
export function spellBook(spells: readonly SpellRecord[], resources: Record<string, number>, language: unknown): SpellView[] {
  const ru = lang(language) === "ru";
  const levels = new Set<number>(spells.map((spell) => spell.level));
  for (const key of Object.keys(resources)) { const m = /^spell_slots_(\d)$/.exec(key); if (m) levels.add(Number(m[1])); }
  return [...levels].sort((a, b) => a - b).map((level) => {
    const max = resources[`spell_slots_${level}_max`];
    const value = resources[`spell_slots_${level}`];
    const rows = spells.filter((spell) => spell.level === level).sort((a, b) => Number(!!b.prepared) - Number(!!a.prepared) || a.name.localeCompare(b.name));
    return { level, label: level === 0 ? (ru ? "Заговоры" : "Cantrips") : ru ? `${level} круг` : `Level ${level}`, spells: rows,
      slots: level > 0 && Number.isFinite(value) ? { value, max: Number.isFinite(max) ? max : value } : null,
      prepared: rows.filter((spell) => spell.prepared).length };
  });
}
/** WIZARD_POLISH_1 item 6: how many levelled spells are prepared (a cantrip is always ready, never counted). */
export function preparedCount(spells: readonly unknown[] | null | undefined): number {
  return (spells ?? []).filter((row) => !!row && typeof row === "object" && Number((row as SpellRecord).level) > 0 && (row as SpellRecord).prepared === true).length;
}
/** The class's maximum is a guard: one more tick over it is refused, with the number; null — the tick stands. An untick,
 * a cantrip, an already prepared spell or a sheet with no maximum are never refused. */
export function prepareRefusal(spells: readonly SpellRecord[], preparedMax: number | null | undefined, spell: Pick<SpellRecord, "level" | "prepared">,
  prepared: boolean, language: unknown): string | null {
  if (!prepared || spell.prepared === true || spell.level <= 0 || preparedMax === null || preparedMax === undefined) return null;
  const count = preparedCount(spells);
  if (count < preparedMax) return null;
  return lang(language) === "ru" ? `Подготовить можно не больше ${preparedMax} (подготовлено ${count}) — сначала снимите отметку с другого заклинания.`
    : `The class prepares at most ${preparedMax} (${count} are prepared) — untick another spell first.`;
}
/** A sheet already over its maximum (a draft, an older record): the line that says by how many; null when it is not. */
export function preparedOver(spells: readonly SpellRecord[], preparedMax: number | null | undefined, language: unknown): string | null {
  const count = preparedCount(spells);
  if (preparedMax === null || preparedMax === undefined || count <= preparedMax) return null;
  return lang(language) === "ru" ? `Подготовлено ${count}, а класс готовит не больше ${preparedMax} — снимите отметку с ${count - preparedMax}.`
    : `${count} spells are prepared; the class prepares ${preparedMax} — untick ${count - preparedMax}.`;
}

/** The line «Колдовать» puts into the action box. */
export function castLine(spell: SpellRecord, slotLevel: number | null, language: unknown): string {
  const ru = lang(language) === "ru";
  if (spell.level === 0 || slotLevel === null) return ru ? `Колдую «${spell.name}» на ` : `I cast ${spell.name} at `;
  return ru ? `Колдую «${spell.name}» ячейкой ${slotLevel} круга на ` : `I cast ${spell.name} with a level ${slotLevel} slot at `;
}
