// ENGINE_2D_3B: the battle states our renderer's preview draws — the seven rounds of ENGINE_2D_0's two fights (the
// ford, the lair) and five more synthetic fields, one per place theme that has a tile library (a winter camp, a mine
// yard, a village green, an inn's common room, a hall's court), so that seven different battlefields are sketched,
// painted and measured. Invented names only: the Greywater fixture's hero and companion, one more invented companion,
// and foes that are kinds (wolves, goblins, bandits, a hedge witch, constructs), never individuals. Built on the
// server, sent to the renderer at runtime; nothing here is a campaign's record.
import { defaultEconomy, type Combatant, type Feature, type Field } from "@/lib/live2d/battle/contracts";
import type { Fighter } from "@/lib/live2d/battle/battlefield";
import { engineBattleState, withBattlePainting, withSideColors, withTokenPortraits, type BattlePainting, type EngineBattleState, type EngineLanguage, type EngineTheme, type SideColors, type TokenPortrait } from "@/lib/live2d/engine/battle-state";
import { withGrade, type EngineGrade } from "@/lib/live2d/engine/grade";
import { THEMES } from "@/lib/live2d-gl/themes";
import { GREYWATER_IDS } from "@/lib/ui/preview/greywater-fixture";
import { enginePreviewStates, type PreviewState } from "./preview-states";

export type BattleLook = "formula" | "tiles" | "painting";
/** Which painting of a field: the one the session chose as the truest (`best`), or a named painter's (for the comparison). */
export type BattlePainter = "best" | "nano" | "nano2" | "nano3" | "flash";
export const BATTLE_PAINTERS: BattlePainter[] = ["best", "nano", "nano2", "nano3", "flash"];
export const BATTLE_FIGHTS = ["ford", "lair", "winter", "mine", "village", "inn", "hall"] as const;
export type BattleFight = (typeof BATTLE_FIGHTS)[number];
/** The painter's words for each field's air (the stage's: lair — a torchlit cave; ford — a river crossing at dusk; winter — snow). */
export const FIGHT_AMBIENT: Record<BattleFight, string> = {
  ford: "a river crossing at dusk: a stony ford, low banks, a guard hut",
  lair: "a torchlit cave under a winter lodge: a rough stone floor",
  winter: "a winter camp at the edge of a fir wood: snow everywhere",
  mine: "the yard of a hill mine at dusk: trodden earth under a rock face",
  village: "a village green on a grey day: trodden earth and grass between cottages",
  inn: "the common room of an inn: a floor of worn boards, lamplight",
  hall: "the stone court of a baron's hall: flagstones under a curtain wall",
};

type L = EngineLanguage;
/** A place theme's five battle materials (the scene themes carry more: palettes, lights). */
const materials = ({ ground, cover, difficult, wall, elevation }: EngineTheme): EngineTheme => ({ ground, cover, difficult, wall, elevation });
const t = (language: L, ru: string, en: string) => (language === "ru" ? ru : en);
const id = (n: number) => `7b7b7b7b-0000-4000-8000-${String(n).padStart(12, "0")}`;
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
/** ENGINE_2D_0's two fights hold named foes and no kind words; for the preview each gets the kind its lines suggest. */
export const FIXTURE_KINDS: Record<string, FoeKind> = { "Хват": "bandit", "Косой": "bandit", "Рябой": "bandit", "Вельда": "witch", "Грым": "bandit", "Жук": "goblin" };

type Stand = { who: keyof typeof PARTY; x: number; y: number } | { foe: FoeKind; n: number; x: number; y: number; hp: [number, number]; down?: boolean };
type Extra = { title: [string, string]; theme: EngineTheme; ambient: Field["ambient"]; features: (Omit<Feature, "label"> & { ru: string; en: string })[]; stands: Stand[] };

const EXTRA: Record<Exclude<BattleFight, "ford" | "lair">, Extra> = {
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

/** English words for the labels of ENGINE_2D_0's two Russian-only fields — read by the painter and the ruler only. */
export const FIXTURE_LABELS_EN: Record<string, string> = { boulders: "boulders", shallows: "shallows", hut: "guard hut", cart: "burning cart", fire: "fire", ledge: "ledge", torch: "torch on a post", rubble: "rockfall", wall: "lair wall" };

/** Who a token is for its picture: a party member of the Greywater fixture, or a foe kind — never a name. */
export type TokenSubject = keyof typeof PARTY | FoeKind;
export const TOKEN_SUBJECTS: TokenSubject[] = ["ardal", "corwin", "bren", "wolf", "goblin", "bandit", "witch", "construct"];
/** The token pictures on disk (public/preview/live2d/tokens/tokens.json): per subject its url and its cache key
 * («campaign:entity-or-kind:revision»). */
export type TokenManifest = Partial<Record<TokenSubject, TokenPortrait>>;
export type FigureWay = "procedural" | "tokens";

function extraState(fight: Exclude<BattleFight, "ford" | "lair">, language: L, tiles: boolean): { state: EngineBattleState; who: Map<string, TokenSubject> } {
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
  return { state, who };
}

const LABEL: Record<BattleFight, [string, string]> = { ford: ["Брод", "Ford"], lair: ["Логово", "Lair"], winter: ["Зима", "Winter"], mine: ["Шахта", "Mine"], village: ["Деревня", "Village"], inn: ["Трактир", "Inn"], hall: ["Зал", "Hall"] };
export const fightOf = (stateId: string) => stateId.replace(/-\d+$/, "") as BattleFight;

/** The paintings on disk: per fight and painter, the file's url, its size and the key of the field it was painted from;
 * `accepted` — the session's verdict on the chosen one (ENGINE_2D_3B: false where the painting added a thing the field
 * does not hold). */
export type PaintingManifest = Partial<Record<BattleFight, Partial<Record<Exclude<BattlePainter, "best">, BattlePainting>> & { best?: Exclude<BattlePainter, "best">; accepted?: boolean }>>;
/** MERGE_PLAY_2 (owner decision 4): a field whose painting was not accepted (the ford, the lair, the inn: each added a
 * thing) has no painting anywhere — it draws its tiles, whichever painter is asked for. */
export function paintingOf(manifest: PaintingManifest | undefined, fight: BattleFight, painter: BattlePainter = "best"): BattlePainting | null {
  const row = manifest?.[fight];
  if (!row || row.accepted === false) return null;
  return (painter === "best" ? (row.best ? row[row.best] : row.nano2 ?? row.nano) : row[painter]) ?? null;
}

/** Twelve states: ford-1…4, lair-1…3 (ENGINE_2D_0's rounds), then winter-1, mine-1, village-1, inn-1, hall-1. `look`:
 * the formula, the tile library, or the painting of the field (kept only when it was painted from this field; while it
 * loads, and wherever there is none, the tiles are drawn — the interim look). `figures`: the procedural figures, or the
 * token pictures for those that have one (the Greywater party by entity, foes by kind; ENGINE_2D_0's two heroes have
 * none and keep their figures). */
export function battleGlStates(language: L, options: { look?: BattleLook; painter?: BattlePainter; paintings?: PaintingManifest; figures?: FigureWay; tokens?: TokenManifest;
  /** MERGE_PLAY_2: the sides' colours of the campaign's look, and the grade of its paintings (null: today's look). */
  sideColors?: SideColors | null; grade?: EngineGrade | null } = {}): PreviewState[] {
  const look = options.look ?? "formula", tiles = look !== "formula";
  const subjects = new Map<string, TokenSubject>();
  const fixture = enginePreviewStates(language, tiles);
  for (const row of fixture) for (const token of row.state.tokens) { const kind = FIXTURE_KINDS[token.name.split(/\s+/)[0]]; if (kind) subjects.set(token.id, kind); }
  const extra = (Object.keys(EXTRA) as (keyof typeof EXTRA)[]).map((fight) => {
    const made = extraState(fight, language, tiles);
    for (const [tokenId, subject] of made.who) subjects.set(tokenId, subject);
    return { id: `${fight}-1`, label: `${t(language, LABEL[fight][0], LABEL[fight][1])} · 1`, state: made.state };
  });
  let rows: PreviewState[] = [...fixture, ...extra];
  if (look === "painting") rows = rows.map((row) => ({ ...row, state: withBattlePainting(row.state, paintingOf(options.paintings, fightOf(row.id), options.painter)) }));
  if (options.figures === "tokens") rows = rows.map((row) => ({ ...row, state: withTokenPortraits(row.state, (token) => { const subject = subjects.get(token.id); return subject ? options.tokens?.[subject] ?? null : null; }) }));
  if (options.sideColors) rows = rows.map((row) => ({ ...row, state: withSideColors(row.state, options.sideColors) }));
  if (options.grade) rows = rows.map((row) => ({ ...row, state: withGrade(row.state, options.grade) }));
  return rows;
}

/** ENGINE_2D_3B Part 2: the figure gallery (`?set=figures`) — every weapon on each side, the poses (standing, acting,
 * down), the hero's ring; then the same line-up with the token pictures beside their procedural twins. Two states. */
export function figureGalleryStates(language: L, tokens: TokenManifest = {}): PreviewState[] {
  const classes = [null, "Fighter", "Ranger", "Wizard", "Rogue", "Cleric", "Barbarian"];
  const combatant = (side: Combatant["side"], over: Partial<Combatant> = {}): Combatant => ({
    initiative: null, active: false, side, economy: defaultEconomy(), conditions: [], deathSaves: null, hp: null, known: [], intent: null, defending: false, withdrawn: false, ac: null, resist: [], immune: [], vulnerable: [], ...over });
  const field = (cols: number, rows: number, active: string | null): Field => ({ grid: { cols, rows, feetPerCell: 5 }, locationId: null, ambient: "bright", activeParticipantId: active, turnInRound: 0, opening: null, rules: true, pendingReaction: null, log: [], features: [] });
  const theme = materials(THEMES.village);
  const gid = (n: number) => id(900 + n);
  // 1 — the procedural figures: a row per side with every weapon, then the poses
  const roles = new Map<string, string | null>();
  const fighters: Fighter[] = [];
  const add = (n: number, name: string, side: Combatant["side"], x: number, y: number, role: string | null, over: Partial<Combatant> = {}) => {
    roles.set(gid(n), role);
    fighters.push({ participantId: gid(n), entityId: null, name, turnOrder: n, placement: { position: "nearby", x, y, z: 0 }, combatant: combatant(side, over) });
  };
  classes.forEach((role, i) => {
    add(1 + i, role ?? t(language, "Без класса", "No class"), "party", 1 + i * 2, 2, role);
    add(11 + i, `${role ?? t(language, "Без класса", "No class")} ·`, "foe", 1 + i * 2, 4, role, { hp: { current: 6 + i * 2, max: 18 } });
  });
  add(21, t(language, "Герой", "The hero"), "party", 1, 6, "Fighter");
  add(22, t(language, "Ходит", "Acting"), "foe", 3, 6, "Barbarian", { hp: { current: 12, max: 18 } });
  add(23, t(language, "Прохожий", "Bystander"), "other", 5, 6, null);
  add(24, t(language, "Жрец", "Priest"), "other", 7, 6, "Cleric");
  add(25, t(language, "Пал", "Down"), "party", 10, 6, "Ranger", { conditions: ["unconscious"] });
  add(26, t(language, "Убит", "Slain"), "foe", 13, 6, "Fighter", { hp: { current: 0, max: 11 }, conditions: ["dead"] });
  const figures = engineBattleState({ title: t(language, "Фигуры: стороны, оружие по классу, позы", "Figures: sides, a weapon by class, poses"), round: 1, field: field(15, 8, gid(22)), fighters, heroId: gid(21), activeId: gid(22),
    hp: (fighter) => fighter.combatant.hp, language, theme, roleOf: (fighter) => roles.get(fighter.participantId) ?? null });
  // 2 — the token pictures over their procedural twins: the party, then one per foe kind; the last column down
  const pairs: Fighter[] = [], subjectOf = new Map<string, TokenSubject>(), pairRoles = new Map<string, string | null>();
  TOKEN_SUBJECTS.forEach((subject, i) => {
    const party = subject in PARTY, words = party ? PARTY[subject as keyof typeof PARTY] : FOES[subject as FoeKind];
    for (const [row, n] of [[2, 100 + i], [5, 120 + i]] as const) {
      pairRoles.set(gid(n), words.role);
      if (row === 2) subjectOf.set(gid(n), subject);
      pairs.push({ participantId: gid(n), entityId: null, name: t(language, words.ru, words.en), turnOrder: n, placement: { position: "nearby", x: 1 + i * 2, y: row, z: 0 },
        combatant: combatant(party ? "party" : "foe", party ? {} : { hp: { current: 9, max: 12 } }) });
    }
  });
  const twins = withTokenPortraits(engineBattleState({ title: t(language, "Жетоны (сверху) и процедурные фигуры (снизу)", "Token pictures (above) and procedural figures (below)"), round: 1, field: field(17, 7, gid(100)), fighters: pairs, heroId: gid(100), activeId: gid(100),
    hp: (fighter) => fighter.combatant.hp, language, theme, roleOf: (fighter) => pairRoles.get(fighter.participantId) ?? null }), (token) => { const subject = subjectOf.get(token.id); return subject ? tokens[subject] ?? null : null; });
  return [{ id: "figures", label: t(language, "Фигуры", "Figures"), state: figures }, { id: "tokens", label: t(language, "Жетоны", "Tokens"), state: twins }];
}

/** One state per fight (its first), in English where the fixture has English: what is sketched, painted and measured. */
export function battleFields(language: L = "en"): { id: BattleFight; ambient: string; state: EngineBattleState; labelsEn: Record<string, string> }[] {
  const states = battleGlStates(language);
  return BATTLE_FIGHTS.map((fight) => {
    const state = states.find((row) => row.id === `${fight}-1`)!.state;
    const english = fight === "ford" || fight === "lair" ? FIXTURE_LABELS_EN : Object.fromEntries(EXTRA[fight].features.map((row) => [row.key, row.en]));
    return { id: fight, ambient: FIGHT_AMBIENT[fight], state, labelsEn: Object.fromEntries(state.features.map((row) => [row.key, english[row.key] ?? row.label])) };
  });
}
