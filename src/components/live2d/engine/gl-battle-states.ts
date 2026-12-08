// ENGINE_2D_3B: the battle states our renderer's preview draws — the seven rounds of ENGINE_2D_0's two fights (the
// ford, the lair) and five more synthetic fields, one per place theme that has a tile library (a winter camp, a mine
// yard, a village green, an inn's common room, a hall's court), so that seven different battlefields are sketched,
// painted and measured. Invented names only: the Greywater fixture's hero and companion, one more invented companion,
// and foes that are kinds (wolves, goblins, bandits, a hedge witch, constructs), never individuals. Built on the
// server, sent to the renderer at runtime; nothing here is a campaign's record.
import { defaultEconomy, type Combatant, type Field } from "@/lib/live2d/battle/contracts";
import type { Fighter } from "@/lib/live2d/battle/battlefield";
import { engineBattleState, withBattlePainting, withSideColors, withTokenPortraits, type BattlePainting, type EngineBattleState, type SideColors, type TokenPortrait } from "@/lib/live2d/engine/battle-state";
import { withGrade, type EngineGrade } from "@/lib/live2d/engine/grade";
import { THEMES } from "@/lib/live2d-gl/themes";
import { enginePreviewStates, type PreviewState } from "./preview-states";
import { BATTLE_FIGHTS, EXTRA, extraState, FOES, id, materials, PARTY, t, type BattleFight, type FoeKind, type L, type TokenSubject } from "./gl-battle-fields";

export { BATTLE_FIGHTS, FOES, PARTY, type BattleFight, type FoeKind, type TokenSubject };

export type BattleLook = "formula" | "tiles" | "painting";
/** Which painting of a field: the one the session chose as the truest (`best`), or a named painter's (for the comparison). */
export type BattlePainter = "best" | "nano" | "nano2" | "nano3" | "flash";
export const BATTLE_PAINTERS: BattlePainter[] = ["best", "nano", "nano2", "nano3", "flash"];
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

/** ENGINE_2D_0's two fights hold named foes and no kind words; for the preview each gets the kind its lines suggest. */
export const FIXTURE_KINDS: Record<string, FoeKind> = { "Хват": "bandit", "Косой": "bandit", "Рябой": "bandit", "Вельда": "witch", "Грым": "bandit", "Жук": "goblin" };

/** English words for the labels of ENGINE_2D_0's two Russian-only fields — read by the painter and the ruler only. */
export const FIXTURE_LABELS_EN: Record<string, string> = { boulders: "boulders", shallows: "shallows", hut: "guard hut", cart: "burning cart", fire: "fire", ledge: "ledge", torch: "torch on a post", rubble: "rockfall", wall: "lair wall" };

/** Who a token is for its picture: a party member of the Greywater fixture, or a foe kind — never a name. */
export const TOKEN_SUBJECTS: TokenSubject[] = ["ardal", "corwin", "bren", "wolf", "goblin", "bandit", "witch", "construct"];
/** The token pictures on disk (public/preview/live2d/tokens/tokens.json): per subject its url and its cache key
 * («campaign:entity-or-kind:revision»). */
export type TokenManifest = Partial<Record<TokenSubject, TokenPortrait>>;
export type FigureWay = "procedural" | "tokens";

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
