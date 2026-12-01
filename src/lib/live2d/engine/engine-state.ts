// ENGINE_2D_0 (docs/stages/ENGINE_2D_0.md): the battle map's state as one JSON message for an engine renderer
// (Godot web export in an iframe). Pure, client-safe, built from the same BattleView the React map draws. The engine
// holds nothing of its own: it draws this, and a click on one of `moves` sends back that move's `intent` text
// verbatim — the same words the React map writes into the action box. The DM decides; the records remember.
import type { Ambient, Feature, FeatureKind, Field } from "../battle/contracts.ts";
import { lightAt, moveCost, sight, type Cell } from "../battle/geometry.ts";
import type { Fighter } from "../battle/battlefield.ts";

export const ENGINE_STATE_VERSION = 1;
export type Language = "ru" | "en";

/** The move intent, word for word as the React battle map writes it (a feature on the cell names the move). */
export function moveIntent(feature: Pick<Feature, "label"> | null, to: Cell, feet: number, language: Language): string {
  return feature
    ? (language === "ru" ? `Подхожу к ${feature.label}, ${feet} фт.` : `I approach ${feature.label}, ${feet} ft.`)
    : (language === "ru" ? `Иду в клетку (${to.x}, ${to.y}), ${feet} фт.` : `I move to cell (${to.x}, ${to.y}), ${feet} ft.`);
}

export type EngineToken = {
  id: string; name: string; initials: string; side: "party" | "foe" | "other";
  x: number; y: number; z: number;
  hero: boolean; active: boolean; down: boolean;
  hp: { current: number; max: number } | null;
  conditions: string[];
};
export type EngineFeature = { key: string; kind: FeatureKind; label: string; cells: [number, number][]; cover: string | null; heightFeet: number | null };
export type EngineMove = { x: number; y: number; feet: number; intent: string };
export type EngineState = {
  v: typeof ENGINE_STATE_VERSION;
  /** Increments with every state the page sends; the scene echoes it after it has drawn. */
  seq: number;
  language: Language;
  round: number;
  grid: { cols: number; rows: number; feetPerCell: number };
  ambient: Ambient;
  features: EngineFeature[];
  tokens: EngineToken[];
  /** The hero's turn: where it stands and the feet left; null when it is not the hero's turn. */
  hero: { id: string; x: number; y: number; moveFeet: number } | null;
  /** Foes within the hero's 5-ft reach. */
  reach: string[];
  /** The hero's legal moves this turn: inside the grid, not a wall on the way, not taken, within the feet left. */
  moves: EngineMove[];
  /** Shading from the field and the hero's eyes: cells out of the light, in dim light, out of sight. */
  shade: { dark: [number, number][]; dim: [number, number][]; blind: [number, number][] };
  words: { ft: string; waiting: string };
};

/** The part of the battle model's BattleView the engine reads. */
export type EngineInput = { field: Field; fighters: Fighter[]; hero: Fighter | null; active: Fighter | null };

const DOWN = /dead|unconscious|dying|без сознания|мертв|при смерти|fled|бежал/iu;
const initialsOf = (name: string) => name.split(/\s+/).map((word) => word[0] ?? "").join("").slice(0, 2).toUpperCase();

/** One engine message from the battle view. `hpOf` is the battle model's (party HP from the record, foes from the mirror). */
export function engineState(input: { view: EngineInput; round: number; seq: number; language: Language; hpOf: (fighter: Fighter) => { current: number; max: number } | null }): EngineState {
  const { view, language } = input;
  const { field } = view;
  const { cols, rows, feetPerCell } = field.grid;
  const placed = view.fighters.filter((row) => row.placement.x !== null && row.placement.y !== null);
  const tokens: EngineToken[] = placed.map((row) => {
    const hp = input.hpOf(row);
    return {
      id: row.participantId, name: row.name, initials: initialsOf(row.name), side: row.combatant.side,
      x: row.placement.x!, y: row.placement.y!, z: row.placement.z ?? 0,
      hero: view.hero?.participantId === row.participantId, active: view.active?.participantId === row.participantId,
      down: row.combatant.conditions.some((word) => DOWN.test(word)) || (hp !== null && hp.current <= 0),
      hp, conditions: row.combatant.conditions,
    };
  });
  const heroToken = tokens.find((row) => row.hero) ?? null;
  const heroCell: Cell | null = heroToken ? { x: heroToken.x, y: heroToken.y } : null;
  const yourTurn = !!view.hero && !!heroToken && view.active?.participantId === view.hero.participantId && !heroToken.down;
  const moveFeet = view.hero?.combatant.economy.moveFeet ?? 0;

  const taken = new Set(tokens.map((row) => `${row.x},${row.y}`));
  const moves: EngineMove[] = [];
  if (yourTurn && heroCell && moveFeet > 0) {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (taken.has(`${x},${y}`)) continue;
      const cost = moveCost(field, heroCell, { x, y });
      if (cost.blocked || cost.feet <= 0 || cost.feet > moveFeet) continue;
      const feature = field.features.find((row) => row.kind !== "elevation" && row.cells.some(([fx, fy]) => fx === x && fy === y))
        ?? field.features.find((row) => row.cells.some(([fx, fy]) => fx === x && fy === y)) ?? null;
      moves.push({ x, y, feet: cost.feet, intent: moveIntent(feature, { x, y }, cost.feet, language) });
    }
  }
  const reach = heroToken ? tokens.filter((row) => row.side !== "party" && !row.down && Math.max(Math.abs(row.x - heroToken.x), Math.abs(row.y - heroToken.y)) <= 1 && row.z === heroToken.z).map((row) => row.id) : [];

  const shade: EngineState["shade"] = { dark: [], dim: [], blind: [] };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (field.ambient !== "bright") { const light = lightAt(field, { x, y }).light; if (light === "dark") shade.dark.push([x, y]); else if (light === "dim") shade.dim.push([x, y]); }
    if (heroCell && !(heroCell.x === x && heroCell.y === y) && !sight(field, heroCell, { x, y }).visible) shade.blind.push([x, y]);
  }
  return {
    v: ENGINE_STATE_VERSION, seq: input.seq, language, round: input.round,
    grid: { cols, rows, feetPerCell },
    ambient: field.ambient,
    features: field.features.map((row) => ({ key: row.key, kind: row.kind, label: row.label, cells: row.cells, cover: row.cover ?? null, heightFeet: row.heightFeet ?? null })),
    tokens,
    hero: yourTurn && heroToken && view.hero ? { id: heroToken.id, x: heroToken.x, y: heroToken.y, moveFeet } : null,
    reach, moves, shade,
    words: language === "ru" ? { ft: "фт", waiting: "Ждём состояние от страницы…" } : { ft: "ft", waiting: "Waiting for the page's state…" },
  };
}

/** The messages between the page and the engine iframe (postMessage, same origin only, JSON strings). */
export type PageToEngine = { type: "state"; state: EngineState };
export type EngineToPage =
  | { type: "ready"; engine: string; renderer: string }
  | { type: "drawn"; seq: number; tokens: number; moves: number; layout: { ox: number; oy: number; cell: number; width: number; height: number } }
  | { type: "intent"; text: string; cell: [number, number] };

export function parseEngineMessage(data: unknown): EngineToPage | null {
  if (typeof data !== "string" || data.length > 20_000) return null;
  let value: unknown;
  try { value = JSON.parse(data); } catch { return null; }
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.type === "ready" && typeof row.engine === "string") return { type: "ready", engine: row.engine, renderer: typeof row.renderer === "string" ? row.renderer : "" };
  if (row.type === "intent" && typeof row.text === "string" && row.text.length <= 500 && Array.isArray(row.cell)) return { type: "intent", text: row.text, cell: [Number(row.cell[0]), Number(row.cell[1])] };
  if (row.type === "drawn" && typeof row.seq === "number") {
    const layout = (row.layout ?? {}) as Record<string, unknown>;
    return { type: "drawn", seq: row.seq, tokens: Number(row.tokens) || 0, moves: Number(row.moves) || 0, layout: { ox: Number(layout.ox) || 0, oy: Number(layout.oy) || 0, cell: Number(layout.cell) || 0, width: Number(layout.width) || 0, height: Number(layout.height) || 0 } };
  }
  return null;
}

/** An intent from the engine is accepted only when it is one of the moves the page sent for that state. */
export const acceptIntent = (state: EngineState | null, message: { text: string; cell: [number, number] }) =>
  !!state && state.moves.some((row) => row.x === message.cell[0] && row.y === message.cell[1] && row.intent === message.text);
