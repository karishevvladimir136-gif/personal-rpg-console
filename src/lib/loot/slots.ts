// LOOT_1 Part 2 item 3: the slots — where a thing is seeded, by rule, when the place or level is planned. Read off the
// records, never invented: a dungeon level's graph and contents (DUNGEON_1: secret and locked ways, the climax node, the
// foes), a settlement's seeded places (TOWN_SEED_1), a quest's promised reward, a foe's stat block (its attack names the
// weapon it fights with). The seeding call fills the slots; the validator checks the filled slots against them. Pure.
import type { Level } from "../live2d/dungeon/level.ts";
import type { Slot, Where } from "./ledger.ts";

export type FoeSpec = { key: string; name: string;
  /** The attack its record names (a stat block's attack, or the weapon in its name: «a scavenger with a crossbow»). */
  attack: string | null;
  /** A beast carries a story at most (no gear). From the record when it says so; else the seeding call decides. */
  beast: boolean | null;
  /** A proper name («Mother Gash»): its thing is named (Backbiter). */
  named: boolean };
export type SlotSpec = { key: string; slot: Slot; where: Where;
  /** Why the rule put a slot here, in a few words (the seeding call reads it). */
  why: string;
  /** Must hold a thing that changes something (the hidden place, the boss, the quest). */
  changing: boolean;
  /** Comes as a scene of three records (the odd thing, the hidden place). */
  scene: boolean;
  foe: FoeSpec | null;
  /** A level's odd thing and hoard: the nodes the answer may name (a thing on a node the level lacks is never found). */
  nodes?: string[] };

/** The weapon words an attack line or a foe's name may carry (EN, RU): the thing it fights with is that weapon. */
export const WEAPON_WORDS = ["sword", "blade", "sabre", "saber", "scimitar", "rapier", "dagger", "knife", "axe", "hatchet", "mace", "club", "hammer", "maul", "flail", "spear", "pike",
  "halberd", "glaive", "trident", "staff", "quarterstaff", "bow", "longbow", "shortbow", "crossbow", "sling", "whip", "javelin", "pick", "sickle", "cudgel",
  "меч", "клинок", "сабл", "кинжал", "нож", "топор", "секир", "булав", "дубин", "молот", "кистен", "копь", "копьё", "пик", "алебард", "посох", "лук", "арбалет", "праща", "кнут", "кирк", "серп"];
/** The weapon word a line names (the first found), or null. */
export function weaponWord(line: string | null | undefined): string | null {
  const low = (line ?? "").toLocaleLowerCase();
  // longest first, so «crossbow» is not read as «bow»
  for (const word of [...WEAPON_WORDS].sort((a, b) => b.length - a.length)) if (new RegExp(`(^|[^\\p{L}])${word}`, "u").test(low)) return word;
  return null;
}
const BEAST_WORDS = /\b(wolf|wolves|rat|rats|bat|bats|spider|bear|boar|dog|hound|snake|serpent|beast|ooze|jelly|slime|lurker|crawler|worm|centipede|beetle|crab|eel|ape|cat|lizard|toad)s?\b|волк|крыс|летуч|паук|медвед|кабан|собак|пёс|пес |змей|змея|слизь|червь|жук|краб|угорь/iu;
const PROPER = /(^|\s)[A-ZА-ЯЁ][\p{L}'-]+(\s+[A-ZА-ЯЁ][\p{L}'-]+)*$/u;

/** A foe on a level, as its content row describes it. */
export function foeOf(content: { key: string; name: string; note: string }, statAttack: string | null = null): FoeSpec {
  const name = content.name.trim();
  const attack = statAttack ?? (weaponWord(name) ?? weaponWord(content.note) ? `${weaponWord(name) ?? weaponWord(content.note)}` : null);
  const beast = BEAST_WORDS.test(`${name} ${content.note}`) && !attack ? true : attack ? false : null;
  const named = !/^(a|an|the|some|two|three)\s/i.test(name) && PROPER.test(name);
  return { key: content.key, name, attack, beast, named };
}

const HIDING = /\b(strongbox|chest|coffer|lockbox|lock-box|box|cache|safe|casket|hollow|loose stone|niche|stash)\b|сундук|ларец|шкатулк|тайник|ящик|сейф/iu;

/** The slots of a dungeon level, by rule: each foe's gear; a hidden place behind every secret or locked way and in every
 * box or cache the room holds (one a node); the boss's thing on the climax node (the guardian's when the level has no
 * climax); one odd thing a level; one pooled hoard of trimmings a level. `foeAttacks`: a foe's attack from its stat block
 * when the foe is a person record (content key → attack line). */
export function levelSlots(level: Level, foeAttacks: Record<string, string> = {}): SlotSpec[] {
  const out: SlotSpec[] = [];
  const at = (node: string | null, extra: Partial<Where> = {}): Where => ({ levelId: level.locationId, node, foe: null, placeId: null, questRef: null, label: node ? level.nodes.find((row) => row.key === node)?.name ?? node : level.name, ...extra });
  const nodeOfContent = (content: Level["contents"][number]) => content.node;
  for (const content of level.contents) if (content.kind === "foe") {
    const foe = foeOf(content, foeAttacks[content.key] ?? null);
    out.push({ key: `foe-${content.key}`, slot: "foe", where: at(nodeOfContent(content), { foe: content.key, label: `${content.name} (${level.nodes.find((row) => row.key === content.node)?.name ?? content.node})` }),
      why: foe.beast ? "a beast: a story at most" : foe.attack ? `fights with ${foe.attack}: it has that thing, and it can be taken` : "a foe: what it fights with", changing: false, scene: false, foe });
  }
  const hidden = new Map<string, string>();
  const nodeOfArea = (areaKey: string) => level.areas.find((row) => row.key === areaKey)?.node ?? (level.nodes.some((row) => row.key === areaKey) ? areaKey : null);
  // the room beyond a secret or locked way is the one farther from the entrance (by the open ways; a tie: the second)
  const distance = new Map<string, number>();
  if (level.entrance) {
    distance.set(level.entrance, 0);
    const queue = [level.entrance];
    while (queue.length) {
      const at = queue.shift()!;
      for (const link of level.links) {
        if (link.kind === "secret" || link.door === "secret" || link.door === "locked") continue;
        const next = link.from === at ? link.to : link.to === at ? link.from : null;
        if (next && !distance.has(next)) { distance.set(next, distance.get(at)! + 1); queue.push(next); }
      }
    }
  }
  const far = (a: string | null, b: string | null) => (!a ? b : !b ? a : (distance.get(a) ?? 99) > (distance.get(b) ?? 99) ? a : b);
  for (const link of level.links) if (link.kind === "secret" || link.door === "secret" || link.door === "locked") {
    const beyond = far(link.from, link.to);
    if (beyond && !hidden.has(beyond)) hidden.set(beyond, link.door === "locked" ? `behind a locked way (${link.key})` : `behind a secret way (${link.key})`);
  }
  for (const door of level.doors) if (door.state === "secret" || door.state === "locked") {
    const beyond = far(nodeOfArea(door.between[0]), nodeOfArea(door.between[1]));
    if (beyond && !hidden.has(beyond)) hidden.set(beyond, door.state === "locked" ? `behind ${door.label || "a locked door"}` : `behind ${door.label || "a secret door"}`);
  }
  for (const content of level.contents) if (content.kind === "thing" && HIDING.test(`${content.name} ${content.note}`) && !hidden.has(content.node)) hidden.set(content.node, `in ${content.name}`);
  for (const node of level.nodes) if (/\b(secret|hidden|cache|vault|stash)\b|тайн|скрыт/iu.test(`${node.role} ${node.note}`) && !hidden.has(node.key)) hidden.set(node.key, `a hidden place (${node.role || node.name})`);
  for (const [node, why] of hidden) out.push({ key: `hidden-${node}`, slot: "hidden", where: at(node), why, changing: true, scene: true, foe: null });
  const climax = level.nodes.find((row) => row.beat === "climax") ?? level.nodes.find((row) => row.beat === "guardian") ?? level.nodes.find((row) => row.beat === "reward");
  if (climax) out.push({ key: `boss-${climax.key}`, slot: "boss", where: at(climax.key), why: `the ${climax.beat} of the level: its thing, bigger than the level's others`, changing: true, scene: false, foe: null });
  const nodes = level.nodes.map((row) => row.key);
  out.push({ key: "odd", slot: "odd", where: at(null), why: `once a level: a thing tied to nothing (a skeleton with a ring, a drowned chest); you choose the node (${nodes.join(", ")})`, changing: false, scene: true, foe: null, nodes });
  out.push({ key: "trimmings", slot: "trimmings", where: at(null), why: `coins pooled into one hoard for the level, a consumable or two; you choose the node (${nodes.join(", ")}) — never the reward`, changing: false, scene: false, foe: null, nodes });
  return out;
}

/** The slots of a settlement on first entry (TOWN_SEED_1's seed): the odd thing once a settlement; a hidden place in a
 * place whose line hides something; a quest's reward for each open quest whose reward is a thing, promised here; a
 * shop's things for sale (item 2a). */
export function settlementSlots(input: { settlementId: string; name: string; places: readonly { id: string; name: string; line: string }[];
  quests?: readonly { id: string; title: string; reward: string }[] }): SlotSpec[] {
  const at = (placeId: string, label: string, extra: Partial<Where> = {}): Where => ({ levelId: null, node: null, foe: null, placeId, questRef: null, label, ...extra });
  const out: SlotSpec[] = [];
  for (const place of input.places) if (/\b(cellar|crypt|vault|ruin|catacomb|hidden|secret|smuggl|undercroft)\b|подвал|склеп|тайн|руин/iu.test(`${place.name} ${place.line}`))
    out.push({ key: `hidden-${place.id.slice(0, 40)}`, slot: "hidden", where: at(place.id, place.name), why: `a hidden place (${place.line || place.name})`, changing: true, scene: true, foe: null });
  for (const quest of input.quests ?? []) if (quest.reward.trim())
    out.push({ key: `quest-${quest.id.slice(0, 40)}`, slot: "quest", where: at(input.settlementId, input.name, { questRef: quest.id, label: `the reward of «${quest.title}»` }), why: `what the story promised: ${quest.reward}`, changing: true, scene: false, foe: null });
  // item 2a, merchants: a shop's one or two things for sale, from the owed share, at the records' prices (two shops at most)
  for (const place of input.places.filter((row) => SHOP.test(`${row.name} ${row.line}`)).slice(0, 2))
    out.push({ key: `shop-${place.id.slice(0, 40)}`, slot: "shop", where: at(place.id, place.name), why: `a merchant's one or two things for sale (${place.line || place.name}), at the economy's prices — buying is a way to get`, changing: false, scene: false, foe: null });
  out.push({ key: "odd", slot: "odd", where: at(input.settlementId, input.name), why: "once a settlement: a thing tied to nothing; you choose the place (placeId)", changing: false, scene: true, foe: null });
  return out;
}
const SHOP = /\b(shop|smithy?|forge|merchant|market|trader|store|emporium|armou?rer|weaponsmith|apothecary|alchemist|fletcher|bowyer|outfitter|pawn)\b|лавк|кузн|рын|торгов|магазин|аптек|алхим|оружейн/iu;
