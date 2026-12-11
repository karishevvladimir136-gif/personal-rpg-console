// ENGINE_2D_0: the battle map as one JSON that any renderer draws — the Godot
// scene (Part A), the Summer copy (Part B), our own WebGL2 renderer (Part C).
// Everything in it is measured here by our geometry and every intent string is
// written here, so a renderer only draws cells and hands back the string of the
// legal cell that was clicked. The DM and the rules decide; the records remember;
// the renderer shows. No campaign data is baked into any renderer: this JSON
// arrives at runtime and is never written to a project file.
import type { Ambient, Cover, Feature, FeatureKind, Field, Side } from "../battle/contracts.ts";
import type { Fighter } from "../battle/battlefield.ts";
import { lightAt, moveCost, sight, type Cell } from "../battle/geometry.ts";
import type { EngineGrade } from "./grade.ts";
import { marksOf, type EngineEffect, type MarkGlyph } from "./effects.ts";
import { takesTurn } from "../battle/acting.ts";

export type EngineLanguage = "ru" | "en";
/** The renderer's invention, chosen per place kind: which procedural material each kind of cell is drawn with. */
export type Material = "earth" | "stone" | "wood" | "water" | "snow";
export type EngineTheme = { ground: Material; cover: Material; difficult: Material; wall: Material; elevation: Material };
export const THEMES = {
  ford: { ground: "earth", cover: "stone", difficult: "water", wall: "wood", elevation: "stone" },
  lair: { ground: "stone", cover: "wood", difficult: "stone", wall: "stone", elevation: "stone" },
  winter: { ground: "snow", cover: "wood", difficult: "snow", wall: "wood", elevation: "stone" },
} as const satisfies Record<string, EngineTheme>;

export type EngineFeature = { key: string; kind: FeatureKind; label: string; cells: [number, number][]; cover: Cover | null; heightFeet: number | null };
/** ENGINE_2D_1 Part 4: `role` — the class word the fighter's record holds (a character sheet's role), else null; the
 * renderer draws a weapon hint from it. */
export type EngineToken = { id: string; name: string; initials: string; side: Side; x: number; y: number; hero: boolean; active: boolean; down: boolean; hp: { current: number; max: number } | null; role: string | null;
  /** ENGINE_2D_3B Part 2: a small top-down token picture drawn where the procedural figure would be (same shadow, ring
   * and HP bar); `key` names what it was made for — campaign, entity (or foe kind) and revision. Absent or null, or a
   * picture that does not load: the procedural figure. */
  portrait?: TokenPortrait | null;
  /** EFFECTS_1: the person's record (the entity id) when there is one — the same person in every view; absent: none. */
  entityId?: string;
  /** EFFECTS_1: the condition marks on record (prone, burning, blinded, poisoned, grappled), drawn beside the figure for
   * as long as the condition is on record; absent: none. */
  marks?: MarkGlyph[] };
/** MAPS_2 Part 2: `disc` — a portrait or a foe kind's token (a bust on a plain ground), cut to a round disc in the
 * fight's atlas; absent: a top-down token picture with its own transparent ground (ENGINE_2D_3B). */
export type TokenPortrait = { url: string; key: string; shape?: "disc" };
/** A legal move of the hero this turn: the cell, its cost, and the exact words for the action box. */
export type EngineReach = { x: number; y: number; feet: number; intent: string };
export type EngineBattleState = {
  kind: "battle-map";
  version: 1;
  /** Changes whenever anything drawn changes; the renderer echoes it back after it has redrawn. */
  key: string;
  language: EngineLanguage;
  title: string;
  round: number;
  activeName: string | null;
  heroToAct: boolean;
  moveLeftFeet: number | null;
  grid: { cols: number; rows: number; feetPerCell: number };
  ambient: Ambient;
  theme: EngineTheme;
  /** ENGINE_2D_2 Part 4: the tile library the renderer draws the materials with (a theme's name); absent or null: the formula. */
  tiles?: string | null;
  /** ENGINE_2D_3B Part 1: a painting of this field seen from above (made from the renderer's own sketch of it), drawn as
   * the ground layer under the state's own light, sight, fire, water, reach and tokens. `key` is the key of the field it
   * was painted from (battleFieldKey): a field that has changed since has no painting. Absent or null: tiles or the formula. */
  battlePainting?: BattlePainting | null;
  /** MERGE_PLAY_2 a4.1: the campaign reference's grade, applied to the battle painting only (tiles, the formula and the
   * figures untouched); absent or null — as painted. Attach with `withGrade` (grade.ts). */
  grade?: EngineGrade | null;
  /** MERGE_PLAY_2 (owner decision 3): the sides' colours from the campaign's look (CSS hex) — the procedural figures'
   * cloth, the token pictures' rims and the marks; absent or null — party verdigris, foes rust. */
  sideColors?: SideColors | null;
  features: EngineFeature[];
  /** Row-major, one per cell: 0 dark, 1 dim, 2 bright (our lightAt). */
  light: number[];
  /** Row-major, one per cell: 1 the hero sees it, 0 not (our sight); all 1 without a placed hero. */
  seen: number[];
  tokens: EngineToken[];
  reach: EngineReach[];
  /** EFFECTS_1: the fighters' ids in the order they act (the turn order row); absent on an older state: the tokens' order. */
  order?: string[];
  /** EFFECTS_1 Part 1: the effects of the latest committed turns — a short queue, oldest first, each stamped with its
   * turn's commit time (effects.ts). Drawn because they were resolved and recorded; drawing them changes nothing. */
  effects?: EngineEffect[];
};

export type BattlePainting = { url: string; width: number; height: number; key: string };
/** MERGE_PLAY_2: the two sides' colours (CSS hex, #rgb or #rrggbb). */
export type SideColors = { party: string; foe: string };
/** Today's colours, kept when the campaign gives none: party verdigris, foes rust (figures-2x.ts). */
export const DEFAULT_SIDE_COLORS: SideColors = { party: "#338c85", foe: "#b33829" };
/** A side colour as 0–1 RGB; an unreadable one falls back to the default for that side. */
export function sideRgb(colors: SideColors | null | undefined, side: keyof SideColors): [number, number, number] {
  const parse = (text: string | undefined) => {
    const hex = (text ?? "").trim().replace(/^#/, "");
    const full = /^[0-9a-f]{3}$/i.test(hex) ? hex.split("").map((ch) => ch + ch).join("") : hex;
    if (!/^[0-9a-f]{6}$/i.test(full)) return null;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as [number, number, number];
  };
  return parse(colors?.[side]) ?? parse(DEFAULT_SIDE_COLORS[side])!;
}
/** The state with the campaign's side colours attached (null: today's); the key changes with them. */
export function withSideColors(state: EngineBattleState, colors: SideColors | null | undefined): EngineBattleState {
  const { key: _old, sideColors: _was, ...rest } = state;
  void _old; void _was;
  const body = colors ? { ...rest, sideColors: { party: colors.party, foe: colors.foe } } : rest;
  return { ...body, key: engineHash(JSON.stringify(body)) };
}
/** The field's revision as a painting sees it: the grid, the materials and every feature's key, kind and cells — not
 * the language of the labels, the round, the tokens, the light or whose turn it is. A painting is kept only for the
 * field key it was made from. */
export function battleFieldKey(state: Pick<EngineBattleState, "grid" | "theme" | "features">): string {
  return engineHash(JSON.stringify({ grid: state.grid, theme: state.theme, features: state.features.map((row) => [row.key, row.kind, row.cells]) }));
}
/** The state with a painting attached — only when the painting was made from this very field; otherwise the state as it is. */
export function withBattlePainting(state: EngineBattleState, painting: BattlePainting | null | undefined): EngineBattleState {
  if (!painting || painting.key !== battleFieldKey(state)) return state;
  const { key: _old, ...body } = { ...state, battlePainting: painting };
  void _old;
  return { ...body, key: engineHash(JSON.stringify(body)) };
}

/** The state with token pictures attached to the tokens that have one (by token id); the others keep the procedural figure. */
export function withTokenPortraits(state: EngineBattleState, portraitOf: (token: EngineToken) => TokenPortrait | null | undefined): EngineBattleState {
  let any = false;
  const tokens = state.tokens.map((row) => { const portrait = portraitOf(row); if (!portrait) return row; any = true; return { ...row, portrait }; });
  if (!any) return state;
  const { key: _old, ...body } = { ...state, tokens };
  void _old;
  return { ...body, key: engineHash(JSON.stringify(body)) };
}

/** EFFECTS_1: the state with its effect queue replaced (the queue the server keeps from turn to turn, pushEffects). */
export function withEffects(state: EngineBattleState, effects: readonly EngineEffect[]): EngineBattleState {
  const { key: _old, effects: _was, ...rest } = state;
  void _old; void _was;
  const body = effects.length ? { ...rest, effects: [...effects] } : rest;
  return { ...body, key: engineHash(JSON.stringify(body)) };
}

/** A two-letter mark: the first letters of the first two words, or the first two letters of a one-word name (Part 4). */
export const engineInitials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? `${words[0][0]}${words[1][0]}` : (words[0] ?? "").slice(0, 2)).toUpperCase();
};
const DOWN = /dead|unconscious|без сознания|мертв|fled|бежал/iu;

/** The feature a cell shows first: anything but a ledge, else the ledge (the React map's order). */
export function featureAtCell(field: Field, cell: Cell): Feature | null {
  const on = (row: Feature) => row.cells.some(([x, y]) => x === cell.x && y === cell.y);
  return field.features.find((row) => row.kind !== "elevation" && on(row)) ?? field.features.find(on) ?? null;
}

/** The words a planned move puts in the action box — the React battle map's drag and every engine's click. */
export function moveIntent(field: Field, from: Cell, to: Cell, language: EngineLanguage): string {
  const feature = featureAtCell(field, to);
  const feet = moveCost(field, from, to).feet;
  if (feature) return language === "ru" ? `Подхожу к ${feature.label}, ${feet} фт.` : `I approach ${feature.label}, ${feet} ft.`;
  return language === "ru" ? `Иду в клетку (${to.x}, ${to.y}), ${feet} фт.` : `I move to cell (${to.x}, ${to.y}), ${feet} ft.`;
}

/** The hero's legal moves now: only on the hero's own turn, a straight move within the feet left, never into a wall
 * or onto another token — the same measure the React map's drag preview uses. */
export function legalMoves(field: Field, hero: Fighter | null, activeId: string | null, fighters: readonly Fighter[], language: EngineLanguage, heroDown: boolean): EngineReach[] {
  if (!hero || heroDown || hero.participantId !== activeId || hero.placement.x === null || hero.placement.y === null) return [];
  const from = { x: hero.placement.x, y: hero.placement.y };
  const left = hero.combatant.economy.moveFeet;
  const taken = new Set(fighters.filter((row) => row.placement.x !== null && row.placement.y !== null).map((row) => `${row.placement.x},${row.placement.y}`));
  const reach: EngineReach[] = [];
  for (let y = 0; y < field.grid.rows; y++) for (let x = 0; x < field.grid.cols; x++) {
    if (taken.has(`${x},${y}`)) continue;
    const cost = moveCost(field, from, { x, y });
    if (cost.blocked || cost.feet <= 0 || cost.feet > left) continue;
    reach.push({ x, y, feet: cost.feet, intent: moveIntent(field, from, { x, y }, language) });
  }
  return reach;
}

/** The short stable key of a state's body (FNV-1a), shared by every engine state. */
export function engineHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

export function engineBattleState(input: {
  title: string; round: number; field: Field; fighters: readonly Fighter[]; heroId: string | null; activeId: string | null;
  hp: (fighter: Fighter) => { current: number; max: number } | null; language: EngineLanguage; theme: EngineTheme; tiles?: string | null;
  /** The class word of a fighter's record, when it holds one. */
  roleOf?: (fighter: Fighter) => string | null;
  /** EFFECTS_1: the effect queue the server keeps (pushEffects over the turns' committed records). */
  effects?: readonly EngineEffect[];
}): EngineBattleState {
  const { field, fighters, language } = input;
  const { cols, rows, feetPerCell } = field.grid;
  const hero = fighters.find((row) => row.participantId === input.heroId) ?? null;
  const active = fighters.find((row) => row.participantId === input.activeId) ?? null;
  const tokens: EngineToken[] = fighters.filter((row) => row.placement.x !== null && row.placement.y !== null).map((row) => {
    const hp = input.hp(row);
    return {
      id: row.participantId, name: row.name, initials: engineInitials(row.name), side: row.combatant.side, x: row.placement.x!, y: row.placement.y!,
      hero: row.participantId === hero?.participantId, active: row.participantId === active?.participantId,
      down: row.combatant.conditions.some((word) => DOWN.test(word)) || (hp !== null && hp.current <= 0), hp,
      role: input.roleOf?.(row)?.trim() || null,
      ...(row.entityId ? { entityId: row.entityId } : {}),
      ...(marksOf(row.combatant.conditions).length ? { marks: marksOf(row.combatant.conditions) } : {}),
    };
  });
  const heroDown = tokens.find((row) => row.hero)?.down ?? false;
  const heroCell = hero && hero.placement.x !== null && hero.placement.y !== null ? { x: hero.placement.x, y: hero.placement.y } : null;
  const light: number[] = [], seen: number[] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const here = field.ambient === "bright" ? "bright" : lightAt(field, { x, y }).light;
    light.push(here === "dark" ? 0 : here === "dim" ? 1 : 2);
    seen.push(!heroCell || (heroCell.x === x && heroCell.y === y) || sight(field, heroCell, { x, y }).visible ? 1 : 0);
  }
  const body = {
    kind: "battle-map" as const, version: 1 as const, language, title: input.title, round: input.round,
    activeName: active?.name ?? null, heroToAct: !!hero && hero.participantId === active?.participantId && !heroDown,
    moveLeftFeet: hero ? hero.combatant.economy.moveFeet : null,
    grid: { cols, rows, feetPerCell }, ambient: field.ambient, theme: input.theme, ...(input.tiles ? { tiles: input.tiles } : {}),
    features: field.features.map((row) => ({ key: row.key, kind: row.kind, label: row.label, cells: row.cells.map(([x, y]) => [x, y] as [number, number]), cover: row.cover ?? null, heightFeet: row.heightFeet ?? null })),
    light, seen, tokens, reach: legalMoves(field, hero, input.activeId, fighters, language, heroDown),
    // MERGE_ROUND_4 item 6 (chaos T11: the ribbon should read «Ivo and Orla only»): the row lists only the fighters who
    // take a turn — a foe who is down and a bystander (side «other») stay on the map as tokens, but not in the order.
    order: [...fighters].filter((row) => row.placement.x !== null && row.placement.y !== null && takesTurn(row, input.hp(row)?.current ?? null))
      .sort((a, b) => a.turnOrder - b.turnOrder).map((row) => row.participantId),
    ...(input.effects?.length ? { effects: [...input.effects] } : {}),
  };
  return { ...body, key: engineHash(JSON.stringify(body)) };
}
