// ENGINE_2D_3B: the five synthetic battlefields beside ENGINE_2D_0's two fights (a winter camp, a mine yard, a village
// green, an inn's common room, a hall's court), the Greywater party and the foe kinds. EFFECTS_1 moved them here from
// gl-battle-states.ts, unchanged, with relative imports only, so that a test in Node can build the seven fields and
// replay their turns; gl-battle-states.ts re-exports everything it exported before. Invented names only.
import { defaultEconomy, type Combatant, type Feature, type Field } from "../../../lib/live2d/battle/contracts.ts";
import type { Fighter } from "../../../lib/live2d/battle/battlefield.ts";
import { engineBattleState, type EngineBattleState, type EngineLanguage, type EngineTheme } from "../../../lib/live2d/engine/battle-state.ts";
import { THEMES } from "../../../lib/live2d-gl/themes.ts";
import { GREYWATER_IDS } from "../../../lib/ui/preview/greywater-fixture.ts";

export const BATTLE_FIGHTS = ["ford", "lair", "winter", "mine", "village", "inn", "hall"] as const;
export type BattleFight = (typeof BATTLE_FIGHTS)[number];
export type L = EngineLanguage;
/** A place theme's five battle materials (the scene themes carry more: palettes, lights). */
export const materials = ({ ground, cover, difficult, wall, elevation }: EngineTheme): EngineTheme => ({ ground, cover, difficult, wall, elevation });
export const t = (language: L, ru: string, en: string) => (language === "ru" ? ru : en);
export const id = (n: number) => `7b7b7b7b-0000-4000-8000-${String(n).padStart(12, "0")}`;
const strip = (y: number, from: number, to: number, skip: number[] = []): [number, number][] => Array.from({ length: to - from + 1 }, (_, i) => [from + i, y] as [number, number]).filter(([x]) => !skip.includes(x));
const block = (x0: number, y0: number, x1: number, y1: number): [number, number][] => { const out: [number, number][] = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]); return out; };

/** The Greywater party in these fights: the fixture's hero and companion, and one more invented companion. */
export const PARTY = {
  ardal: { entityId: GREYWATER_IDS.hero, ru: "Ардал", en: "Ardal", role: "Fighter" },
  corwin: { entityId: GREYWATER_IDS.corwin, ru: "Корвин Хейл", en: "Corwin Hale", role: "Ranger" },
  bren: { entityId: id(3), ru: "Брен", en: "Bren", role: "Cleric" },
} as const;
/** A foe kind: the words a fighter of the kind is named with and the class word its figure's weapon is read from. */
export const FOES = {
  wolf: { ru: "Волк", en: "Wolf", role: null },
  goblin: { ru: "Гоблин", en: "Goblin", role: "Rogue" },
  bandit: { ru: "Разбойник", en: "Bandit", role: "Fighter" },
  witch: { ru: "Ведьма", en: "Hedge witch", role: "Witch" },
  construct: { ru: "Страж-голем", en: "Construct", role: "Fighter" },
} as const;
export type FoeKind = keyof typeof FOES;
export type Stand = { who: keyof typeof PARTY; x: number; y: number } | { foe: FoeKind; n: number; x: number; y: number; hp: [number, number]; down?: boolean };
export type Extra = { title: [string, string]; theme: EngineTheme; ambient: Field["ambient"]; features: (Omit<Feature, "label"> & { ru: string; en: string })[]; stands: Stand[] };

export const EXTRA: Record<Exclude<BattleFight, "ford" | "lair">, Extra> = {
  winter: {
    title: ["Волки у зимней стоянки", "Wolves at the winter camp"], theme: materials(THEMES.winter), ambient: "dim",
    features: [
      { key: "firs", kind: "cover", ru: "ели", en: "fir trees", cover: "half", cells: [[3, 2], [4, 3], [15, 1], [17, 2], [17, 8], [2, 9]] },
      { key: "campfire", kind: "burning", ru: "костёр", en: "campfire", cells: [[9, 6]], radiusFeet: 10, dimRadiusFeet: 25 },
      { key: "sledge", kind: "cover", ru: "сани", en: "sledge", cover: "half", cells: [[11, 7], [12, 7]] },
      { key: "drifts", kind: "difficult", ru: "сугробы", en: "snowdrifts", cells: [[5, 4], [6, 4], [6, 5], [13, 3], [14, 3]] },
      { key: "pond", kind: "difficult", ru: "лёд пруда", en: "pond ice", cells: [[14, 8], [15, 8], [16, 8], [14, 9], [15, 9], [16, 9], [15, 10]] },
      { key: "palisade", kind: "wall", ru: "частокол", en: "palisade", cells: strip(10, 7, 11) },
      { key: "crag", kind: "elevation", ru: "скальный уступ", en: "rock ledge", heightFeet: 10, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]] },
    ],
    stands: [{ who: "ardal", x: 8, y: 7 }, { who: "corwin", x: 10, y: 8 }, { who: "bren", x: 7, y: 8 },
      { foe: "wolf", n: 1, x: 12, y: 4, hp: [11, 11] }, { foe: "wolf", n: 2, x: 5, y: 6, hp: [6, 11] }, { foe: "wolf", n: 3, x: 13, y: 6, hp: [11, 11] }],
  },
  mine: {
    title: ["Гоблины на шахтном дворе", "Goblins in the mine yard"], theme: materials(THEMES.mine), ambient: "dim",
    features: [
      { key: "rockface", kind: "wall", ru: "скальная стена", en: "rock face", cells: strip(0, 0, 19, [9, 10]) },
      { key: "orecart", kind: "cover", ru: "вагонетка", en: "ore cart", cover: "three-quarters", cells: [[9, 4], [10, 4]] },
      { key: "crates", kind: "cover", ru: "ящики", en: "crates", cover: "half", cells: [[5, 6], [5, 7], [14, 5]] },
      { key: "spoil", kind: "difficult", ru: "отвал породы", en: "spoil heap", cells: [[16, 7], [15, 8], [16, 8], [17, 8], [16, 9], [17, 9]] },
      { key: "shed", kind: "wall", ru: "сарай", en: "tool shed", cells: block(2, 3, 3, 4) },
      { key: "lamp", kind: "light", ru: "фонарь на столбе", en: "lamp post", cells: [[8, 2]], radiusFeet: 20, dimRadiusFeet: 40 },
      { key: "staging", kind: "elevation", ru: "помост", en: "timber staging", heightFeet: 5, cells: block(12, 1, 14, 2) },
      { key: "barrels", kind: "cover", ru: "бочки", en: "barrels", cover: "half", cells: [[7, 9], [8, 9]] },
    ],
    stands: [{ who: "ardal", x: 7, y: 6 }, { who: "corwin", x: 4, y: 8 }, { who: "bren", x: 6, y: 8 },
      { foe: "goblin", n: 1, x: 11, y: 5, hp: [7, 7] }, { foe: "goblin", n: 2, x: 13, y: 2, hp: [7, 7] }, { foe: "goblin", n: 3, x: 15, y: 6, hp: [3, 7] }],
  },
  village: {
    title: ["Разбойники на деревенской площади", "Bandits on the village green"], theme: materials(THEMES.village), ambient: "bright",
    features: [
      { key: "well", kind: "cover", ru: "колодец", en: "well", cover: "half", cells: [[10, 5]] },
      { key: "stall", kind: "cover", ru: "прилавок", en: "market stall", cover: "half", cells: [[6, 3], [7, 3]] },
      { key: "house", kind: "wall", ru: "дом старосты", en: "reeve's house", cells: block(14, 1, 17, 3) },
      { key: "fence", kind: "cover", ru: "плетень", en: "wattle fence", cover: "half", cells: strip(7, 2, 5) },
      { key: "oak", kind: "cover", ru: "старый дуб", en: "old oak", cover: "three-quarters", cells: [[3, 2]] },
      { key: "cart", kind: "cover", ru: "телега", en: "cart", cover: "half", cells: [[12, 8], [13, 8]] },
      { key: "mud", kind: "difficult", ru: "грязь", en: "mud", cells: [[8, 8], [9, 8], [9, 9], [10, 9]] },
      { key: "barrels", kind: "cover", ru: "бочки", en: "barrels", cover: "half", cells: [[16, 5], [17, 5]] },
    ],
    stands: [{ who: "ardal", x: 8, y: 6 }, { who: "corwin", x: 5, y: 8 }, { who: "bren", x: 7, y: 7 },
      { foe: "bandit", n: 1, x: 11, y: 4, hp: [11, 11] }, { foe: "bandit", n: 2, x: 13, y: 6, hp: [11, 11] }, { foe: "bandit", n: 3, x: 15, y: 9, hp: [0, 11], down: true }],
  },
  inn: {
    title: ["Драка в общем зале", "A brawl in the common room"], theme: materials(THEMES.inn), ambient: "dim",
    features: [
      { key: "counter", kind: "wall", ru: "стойка", en: "counter", cells: strip(2, 14, 17) },
      { key: "hearth", kind: "burning", ru: "очаг", en: "hearth", cells: [[2, 1], [3, 1]], radiusFeet: 15, dimRadiusFeet: 30 },
      { key: "tables", kind: "cover", ru: "столы", en: "tables", cover: "half", cells: [[5, 5], [6, 5], [10, 7], [11, 7], [6, 9], [7, 9]] },
      { key: "benches", kind: "difficult", ru: "опрокинутые лавки", en: "overturned benches", cells: [[8, 5], [9, 5], [12, 8]] },
      { key: "barrels", kind: "cover", ru: "бочки", en: "barrels", cover: "half", cells: [[18, 4], [18, 5]] },
      { key: "stairs", kind: "elevation", ru: "лестница наверх", en: "stairs up", heightFeet: 5, cells: block(17, 9, 18, 10) },
      { key: "posts", kind: "cover", ru: "опорные столбы", en: "roof posts", cover: "half", cells: [[9, 3], [13, 6]] },
      { key: "chandelier", kind: "light", ru: "люстра", en: "chandelier", cells: [[10, 5]], radiusFeet: 20, dimRadiusFeet: 40 },
    ],
    stands: [{ who: "ardal", x: 7, y: 6 }, { who: "corwin", x: 4, y: 8 }, { who: "bren", x: 5, y: 7 },
      { foe: "bandit", n: 1, x: 10, y: 6, hp: [11, 11] }, { foe: "witch", n: 1, x: 15, y: 4, hp: [18, 18] }, { foe: "bandit", n: 2, x: 12, y: 9, hp: [5, 11] }],
  },
  hall: {
    title: ["Стражи-големы во дворе", "Constructs in the hall court"], theme: materials(THEMES.hall), ambient: "dim",
    features: [
      { key: "curtain", kind: "wall", ru: "стена двора", en: "court wall", cells: strip(0, 0, 19, [9, 10]) },
      { key: "pillars", kind: "cover", ru: "колонны", en: "pillars", cover: "full", cells: [[5, 3], [14, 3], [5, 8], [14, 8]] },
      { key: "brazier", kind: "burning", ru: "жаровня", en: "brazier", cells: [[10, 6]], radiusFeet: 10, dimRadiusFeet: 25 },
      { key: "rack", kind: "cover", ru: "оружейная стойка", en: "spear rack", cover: "half", cells: [[16, 5], [16, 6]] },
      { key: "chest", kind: "cover", ru: "окованный сундук", en: "iron-bound chest", cover: "half", cells: [[18, 10]] },
      { key: "stair", kind: "elevation", ru: "лестница на стену", en: "wall stair", heightFeet: 10, cells: block(17, 1, 18, 2) },
      { key: "broken", kind: "difficult", ru: "битый камень", en: "broken stone", cells: [[7, 9], [8, 9], [8, 10]] },
      { key: "statue", kind: "cover", ru: "статуя", en: "statue", cover: "half", cells: [[2, 5]] },
    ],
    stands: [{ who: "ardal", x: 8, y: 7 }, { who: "corwin", x: 6, y: 9 }, { who: "bren", x: 7, y: 8 },
      { foe: "construct", n: 1, x: 11, y: 4, hp: [33, 33] }, { foe: "construct", n: 2, x: 12, y: 7, hp: [21, 33] }],
  },
};

export type TokenSubject = keyof typeof PARTY | FoeKind;
/** EFFECTS_1: also the records the state was built from — the field and the fighters — so a later turn can be replayed. */
export function extraState(fight: Exclude<BattleFight, "ford" | "lair">, language: L, tiles: boolean): { state: EngineBattleState; who: Map<string, TokenSubject>; field: Field; fighters: Fighter[]; roles: Map<string, string | null> } {
  const spec = EXTRA[fight];
  const pid = (n: number) => id(500 + BATTLE_FIGHTS.indexOf(fight) * 20 + n);
  const combatant = (side: Combatant["side"], over: Partial<Combatant> = {}): Combatant => ({
    initiative: null, active: false, side, economy: defaultEconomy(), conditions: [], deathSaves: null, hp: null, known: [], intent: null, defending: false, withdrawn: false, ac: null, resist: [], immune: [], vulnerable: [], ...over });
  const roles = new Map<string, string | null>(), who = new Map<string, TokenSubject>();
  const fighters: Fighter[] = spec.stands.map((row, index) => {
    const participantId = pid(index + 1);
    who.set(participantId, "who" in row ? row.who : row.foe);
    if ("who" in row) {
      const person = PARTY[row.who];
      roles.set(participantId, person.role);
      return { participantId, entityId: person.entityId, name: t(language, person.ru, person.en), turnOrder: index + 1, placement: { position: "nearby", x: row.x, y: row.y, z: 0 }, combatant: combatant("party", { active: index === 0 }) };
    }
    const kind = FOES[row.foe];
    roles.set(participantId, kind.role);
    const several = spec.stands.filter((other) => "foe" in other && other.foe === row.foe).length > 1;
    return { participantId, entityId: null, name: `${t(language, kind.ru, kind.en)}${several ? ` ${row.n}` : ""}`, turnOrder: index + 1, placement: { position: "far", x: row.x, y: row.y, z: 0 },
      combatant: combatant("foe", { hp: { current: row.hp[0], max: row.hp[1] }, conditions: row.down ? ["dead"] : [] }) };
  });
  const field: Field = { grid: { cols: 20, rows: 12, feetPerCell: 5 }, locationId: null, ambient: spec.ambient, activeParticipantId: pid(1), turnInRound: 0, opening: null, rules: true, pendingReaction: null, log: [],
    features: spec.features.map(({ ru, en, ...row }) => ({ ...row, label: t(language, ru, en) })) };
  const state = engineBattleState({
    title: t(language, spec.title[0], spec.title[1]), round: 1, field, fighters, heroId: pid(1), activeId: pid(1), language, theme: spec.theme, ...(tiles ? { tiles: fight } : {}),
    hp: (fighter) => (fighter.combatant.side === "party" ? { current: fighter.entityId === PARTY.corwin.entityId ? 9 : 18, max: 18 } : fighter.combatant.hp),
    roleOf: (fighter) => roles.get(fighter.participantId) ?? null,
  });
  return { state, who, field, fighters, roles };
}

