// EFFECTS_1 Part 3 item 7: the inn fixture, played twice — the Greywater inn sheet («The Drowned Lantern») with eight
// guests (synthetic people; two of them drunk by their record), the party (Ardal, the hero; Corwin at the candle table;
// Bren; Mira, a wizard invented here), the landlady behind the counter; one fight on a grid laid onto the room's floor.
// A scripted sequence, each step a commit as the combat tool would write it (log lines, hit points, conditions): magic
// missile at one guest, a fireball at the hearth corner, a sword lunge, a heal. Each step's effects are read back from
// those records through the bridge; the battle state (top-down) and the scene state with its people (the room) are
// built from the same records, so both views draw the same effect records. Invented names only; relative imports.
import { defaultEconomy, type Combatant, type Feature, type Field, type LogLine } from "../../../lib/live2d/battle/contracts.ts";
import type { Fighter } from "../../../lib/live2d/battle/battlefield.ts";
import { engineBattleState, type EngineBattleState, type EngineLanguage } from "../../../lib/live2d/engine/battle-state.ts";
import { engineSceneState, placeRoleOf, type EngineSceneState } from "../../../lib/live2d/engine/scene-state.ts";
import { effectsOfTurn, pushEffects, turnActions, type EffectCell, type EffectArea, type EngineEffect, type FightRecords, type ResolvedAction } from "../../../lib/live2d/engine/effects.ts";
import type { Poi, SceneSheet } from "../../../lib/live2d/contracts.ts";
import type { Entity } from "../../../lib/persistence/contracts.ts";
import { floorPoint, roomPoint, type FloorProjection, type RoomPerson } from "../../../lib/live2d-gl/effects-room.ts";
import { GREYWATER, GREYWATER_IDS, greywaterPois, greywaterRegionMap, greywaterSheet, greywaterSnapshot } from "../../../lib/ui/preview/greywater-fixture.ts";
import { EXTRA, PARTY, id, t } from "./gl-battle-fields.ts";

type L = EngineLanguage;
/** The grid laid onto the painting's floor (public/preview/live2d/greywater/inn.jpg, 1344 × 768): the far edge at the
 * hearth's foot, the near edge at the bottom; fitted by eye to the floorboards. */
export const INN_PROJECTION: FloorProjection = { cols: 20, rows: 12, feetPerCell: 5, back: 0.47, front: 0.97, backWidth: 0.66, frontWidth: 1.06 };
export const INN_PICTURE = { url: GREYWATER.inn.picture, width: 1344, height: 768 };
/** The fireball the screen's cast button aims (its range and template), for the hover. */
export const INN_CAST: { name: [string, string]; rangeFeet: number; area: EffectArea } = { name: ["Огненный шар", "Fireball"], rangeFeet: 150, area: { shape: "circle", feet: 20, origin: "point" } };

type Who = { key: string; ru: string; en: string; role: string | null; side: "party" | "other"; kind: Entity["kind"]; entityId: string; cell: EffectCell; hp: number; drunk?: boolean };
const cellOfPoint = (x: number, y: number): EffectCell => { const g = floorPoint(INN_PROJECTION, x, y); return [Math.max(0, Math.min(19, Math.floor(g.gx))), Math.max(0, Math.min(11, Math.floor(g.gy)))]; };
const sheetPerson = (key: "ilsa" | "corwin") => { const at = greywaterPois("inn", "en").find((row) => row.key === `person-${key}`)!; return cellOfPoint(at.x!, at.y!); };
/** The people of the room, in the order they act. The landlady and Corwin stand where the sheet puts them; the rest
 * stand on the floor's cells, their points in the picture laid from those cells. */
export const INN_PEOPLE: Who[] = [
  { key: "mira", ru: "Мира", en: "Mira", role: "Wizard", side: "party", kind: "companion", entityId: id(40), cell: [7, 10], hp: 12 },
  { key: "ardal", ru: "Ардал", en: "Ardal", role: "Fighter", side: "party", kind: "player", entityId: GREYWATER_IDS.hero, cell: [10, 7], hp: 18 },
  { key: "bren", ru: PARTY.bren.ru, en: PARTY.bren.en, role: "Cleric", side: "party", kind: "companion", entityId: PARTY.bren.entityId, cell: [5, 9], hp: 16 },
  { key: "corwin", ru: "Корвин Хейл", en: "Corwin Hale", role: "Ranger", side: "party", kind: "companion", entityId: GREYWATER_IDS.corwin, cell: sheetPerson("corwin"), hp: 14 },
  { key: "ilsa", ru: "Хозяйка Ильза", en: "Landlady Ilsa", role: null, side: "other", kind: "npc", entityId: GREYWATER_IDS.ilsa, cell: sheetPerson("ilsa"), hp: 9 },
  { key: "tam", ru: "Возчик Там", en: "Tam the carter", role: null, side: "other", kind: "npc", entityId: id(41), cell: [9, 3], hp: 10 },
  { key: "wenna", ru: "Старая Венна", en: "Old Wenna", role: null, side: "other", kind: "npc", entityId: id(42), cell: [11, 4], hp: 8 },
  { key: "brask", ru: "Браск", en: "Brask", role: null, side: "other", kind: "npc", entityId: id(43), cell: [13, 1], hp: 28 },
  { key: "lisle", ru: "Лисла", en: "Lisle", role: null, side: "other", kind: "npc", entityId: id(44), cell: [17, 2], hp: 18 },
  { key: "fen", ru: "Фен Дори", en: "Fen Dory", role: null, side: "other", kind: "npc", entityId: id(45), cell: [7, 6], hp: 11, drunk: true },
  { key: "hobb", ru: "Хобб", en: "Hobb", role: null, side: "other", kind: "npc", entityId: id(46), cell: [18, 5], hp: 12, drunk: true },
  { key: "merrit", ru: "Меррит", en: "Merrit", role: null, side: "other", kind: "npc", entityId: id(47), cell: [13, 9], hp: 10 },
  { key: "ottie", ru: "Отти", en: "Ottie", role: null, side: "other", kind: "npc", entityId: id(48), cell: [11, 8], hp: 11 },
];
export const INN_GUESTS = ["tam", "wenna", "brask", "lisle", "fen", "hobb", "merrit", "ottie"];
const SHEET_PEOPLE = new Set(["ilsa", "corwin"]);

/** The room's things on the grid, read off the painting: the counter (a diagonal of cells), the hearth at the back right,
 * the barrels, the candle table, the stairs, the chandelier's light. */
const FEATURES: (Omit<Feature, "label"> & { ru: string; en: string })[] = [
  { key: "counter", kind: "wall", ru: "Стойка", en: "Counter", cells: [[5, 6], [6, 5], [7, 4], [8, 3], [9, 2], [10, 1]] },
  { key: "hearth", kind: "burning", ru: "Очаг", en: "Hearth", cells: [[15, 0], [16, 0]], radiusFeet: 15, dimRadiusFeet: 30 },
  { key: "barrels", kind: "cover", ru: "Бочки", en: "Barrels", cover: "half", cells: [[2, 5], [2, 6]] },
  { key: "candle-table", kind: "cover", ru: "Стол со свечой", en: "Candle table", cover: "half", cells: [[17, 9], [18, 9], [18, 10], [19, 10]] },
  { key: "candle", kind: "light", ru: "Свеча", en: "Candle", cells: [[18, 9]], radiusFeet: 5, dimRadiusFeet: 10 },
  { key: "chandelier", kind: "light", ru: "Люстра-колесо", en: "Wheel chandelier", cells: [[10, 4]], radiusFeet: 20, dimRadiusFeet: 40 },
  { key: "stairs", kind: "elevation", ru: "Лестница", en: "Stairs", heightFeet: 5, cells: [[19, 0], [19, 1], [19, 2]] },
];

/** One commit of the scripted sequence: the log lines it adds, the hit points it sets, the conditions it adds, who acts after it. */
type Commit = { lines: { who: string; what: [string, string]; result: [string, string]; round: number }[]; hp: Record<string, number>; add: Record<string, string[]>; active: string;
  /** who walks where (a cell) */ move?: Record<string, EffectCell> };
const COMMITS: { id: string; label: [string, string]; commit: Commit | null }[] = [
  { id: "inn-0", label: ["До", "Before"], commit: null },
  { id: "inn-1", label: ["Волшебная стрела", "Magic missile"], commit: { active: "mira", hp: { tam: 0 }, add: { tam: ["unconscious"] },
    lines: [{ who: "mira", round: 1, what: ["волшебная стрела", "magic missile"], result: ["10 урона → Возчик Там", "10 damage → Tam the carter"] }] } },
  { id: "inn-2", label: ["Огненный шар", "Fireball"], commit: { active: "ardal", hp: { brask: 4, lisle: 6 }, add: { brask: ["burning"], lisle: ["burning"] },
    lines: [{ who: "mira", round: 2, what: ["огненный шар", "fireball"], result: ["24 урона → Браск", "24 damage → Brask"] },
      { who: "mira", round: 2, what: ["огненный шар", "fireball"], result: ["12 урона → Лисла", "12 damage → Lisle"] }] } },
  { id: "inn-3", label: ["Удар мечом", "A sword lunge"], commit: { active: "bren", hp: { ottie: 4 }, add: {}, move: { ardal: [10, 8] },
    lines: [{ who: "ardal", round: 2, what: ["длинный меч", "longsword"], result: ["15 против КД 11 · попал, 7 урона → Отти", "15 vs AC 11 · hit, 7 damage → Ottie"] }] } },
  { id: "inn-4", label: ["Лечение", "A heal"], commit: { active: "corwin", hp: { brask: 11 }, add: {}, lines: [] } },
];

const pid = (n: number) => id(600 + n);
const combatant = (who: Who, over: Partial<Combatant> = {}): Combatant => ({ initiative: null, active: false, side: who.side, economy: defaultEconomy(), conditions: who.drunk ? ["drunk"] : [],
  deathSaves: null, hp: { current: who.hp, max: who.hp }, known: [], intent: null, defending: false, withdrawn: false, ac: null, resist: [], immune: [], vulnerable: [], ...over });

export type InnStep = { id: string; label: string; records: FightRecords; actions: ResolvedAction[]; effects: EngineEffect[]; battle: EngineBattleState; scene: EngineSceneState; people: RoomPerson[] };

/** The sequence: five states (before, then each commit), each with its battle state (and the effect queue), its scene
 * state and the room's people. `at`: the newest commit's time (the page opened now plays it). */
export function innSequence(language: L = "ru", at = Date.UTC(2026, 11, 2, 12, 0)): InnStep[] {
  const ru = language === "ru";
  // the records the steps start from
  const field: Field = { grid: { cols: 20, rows: 12, feetPerCell: 5 }, locationId: GREYWATER_IDS.inn, ambient: "dim", activeParticipantId: pid(0), turnInRound: 0, opening: null, rules: true,
    pendingReaction: null, log: [], features: FEATURES.map(({ ru: r, en, ...row }) => ({ ...row, label: t(language, r, en) })) };
  let fighters: Fighter[] = INN_PEOPLE.map((who, i) => ({ participantId: pid(i), entityId: who.entityId, name: t(language, who.ru, who.en), turnOrder: i + 1,
    placement: { position: "nearby", x: who.cell[0], y: who.cell[1], z: 0 }, combatant: combatant(who, { active: i === 0 }) }));
  let records: FightRecords = { field, fighters, hp: (row) => row.combatant.hp };
  // the room: the sheet's people with the fight's added, each with their own hotspot where they stand
  const snapshot = greywaterSnapshot(language);
  const hero = snapshot.entities.find((row) => row.id === GREYWATER_IDS.hero)!;
  for (const who of INN_PEOPLE) if (!snapshot.entities.some((row) => row.id === who.entityId)) {
    snapshot.entities.push({ ...structuredClone(hero), id: who.entityId, kind: who.kind, name: t(language, who.ru, who.en), conditions: who.drunk ? ["drunk"] : [],
      character_sheet: who.role ? { schemaVersion: 2, mode: "structured_rpg", role: who.role } : null } as Entity);
  }
  const base = greywaterSheet("inn", language, ru ? "вечер" : "evening", null);
  const sheet: SceneSheet = { ...base, people: [...base.people, ...INN_PEOPLE.filter((who) => !SHEET_PEOPLE.has(who.key)).map((who) => ({ name: t(language, who.ru, who.en), entityId: who.entityId, at: null }))] };
  const pois = greywaterPois("inn", language);
  const template = pois.find((row) => row.kind === "person")!;
  INN_PEOPLE.filter((who) => !SHEET_PEOPLE.has(who.key)).forEach((who, i) => {
    const p = roomPoint(INN_PROJECTION, who.cell[0] + 0.5, who.cell[1] + 0.5);
    pois.push({ ...template, id: id(700 + i), key: `person-${who.key}`, label: t(language, who.ru, who.en), entityId: who.entityId, x: Math.round(p.x * 1e4) / 1e4, y: Math.round(p.y * 1e4) / 1e4 } as Poi);
  });
  const scene = engineSceneState({ snapshot, locationId: GREYWATER_IDS.inn, sheet, pois, role: placeRoleOf({ regionMaps: [greywaterRegionMap(language)] }, GREYWATER_IDS.inn), picture: INN_PICTURE, language })!;
  const entityOf = (i: number) => sheet.people[i]?.entityId ?? null;

  const steps: InnStep[] = [];
  let queue: EngineEffect[] = [];
  const turns = COMMITS.length - 1;
  COMMITS.forEach((step, n) => {
    let actions: ResolvedAction[] = [];
    if (step.commit) {
      const commit = step.commit;
      const index = (key: string) => INN_PEOPLE.findIndex((who) => who.key === key);
      fighters = fighters.map((row, i) => {
        const key = INN_PEOPLE[i].key, hp = commit.hp[key], add = commit.add[key] ?? [];
        const to = commit.move?.[key];
        return { ...row, ...(to ? { placement: { ...row.placement, x: to[0], y: to[1] } } : {}),
          combatant: { ...row.combatant, active: i === index(commit.active), ...(hp !== undefined ? { hp: { current: hp, max: row.combatant.hp!.max } } : {}),
            conditions: [...row.combatant.conditions, ...add] } };
      });
      const log: LogLine[] = [...records.field.log, ...commit.lines.map((line) => ({ round: line.round, actor: t(language, INN_PEOPLE[index(line.who)].ru, INN_PEOPLE[index(line.who)].en),
        what: line.what[ru ? 0 : 1], result: line.result[ru ? 0 : 1], ref: null }))];
      const next: FightRecords = { field: { ...records.field, log, activeParticipantId: pid(index(commit.active)) }, fighters, hp: (row) => row.combatant.hp };
      actions = turnActions(records, next);
      // each commit a minute apart, the last one at `at`
      queue = pushEffects(queue, effectsOfTurn(actions), at - (turns - n) * 60_000);
      records = next;
    }
    const battle = engineBattleState({ title: t(language, "Утопленный фонарь: драка", "The Drowned Lantern: a brawl"), round: step.commit?.lines[0]?.round ?? 1, field: records.field, fighters: records.fighters,
      heroId: pid(1), activeId: records.field.activeParticipantId, language, theme: EXTRA.inn.theme, hp: (row) => row.combatant.hp,
      roleOf: (row) => INN_PEOPLE[records.fighters.indexOf(row)]?.role ?? null, effects: queue });
    const people: RoomPerson[] = scene.people.map((person, i) => {
      const token = battle.tokens.find((row) => row.entityId === entityOf(i));
      // the sheet's own two stand at their hotspots; the others where their cell lies on the floor (a walk moves them)
      const sheetOwn = INN_PEOPLE.some((who) => SHEET_PEOPLE.has(who.key) && who.entityId === entityOf(i));
      const floor = token && !sheetOwn ? roomPoint(INN_PROJECTION, token.x + 0.5, token.y + 0.5) : null;
      return { ref: entityOf(i), name: person.name, initials: person.initials, side: token?.side ?? person.side, role: person.role, x: floor?.x ?? person.x ?? 0.5, y: floor?.y ?? person.y ?? 0.8,
        cell: token ? [token.x, token.y] : null, hero: token?.hero ?? false, active: token?.active ?? false, down: token?.down ?? false, marks: token?.marks ?? [] };
    });
    steps.push({ id: step.id, label: step.label[ru ? 0 : 1], records, actions, effects: queue, battle, scene, people });
  });
  return steps;
}
