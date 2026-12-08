// MERGE_PLAY_2B Part 2 item 3 (EFFECTS_1 amendment 2): a cell by its address. The grid's rulers number the cells from
// the top-left (x across, y down — the same numbers the combat tool takes and the hover shows); a move line in the
// ribbon says how far and which way («Bren moves 4 cells north-east to (7, 3)»); «go to (7, 3)» typed in the box names
// a cell the way a click does. Pure; tested in tests/merge-play-2b-grid.test.mjs.

export type CellXY = { x: number; y: number };
export type AddressLanguage = "ru" | "en";

const COMPASS = {
  en: ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"],
  ru: ["восток", "северо-восток", "север", "северо-запад", "запад", "юго-запад", "юг", "юго-восток"],
} as const;

/** The compass word for a step on the grid (y grows down, so north is up the map); null for no step. */
export function compassOf(dx: number, dy: number, language: AddressLanguage): string | null {
  if (!dx && !dy) return null;
  const angle = Math.atan2(-dy, dx); // north up
  const sector = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return COMPASS[language][sector];
}

/** Cells walked as the grid counts them (a diagonal step is one cell, as the combat tool measures). */
export const cellSteps = (from: CellXY, to: CellXY) => Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));

function cellsWord(count: number, language: AddressLanguage): string {
  if (language === "en") return count === 1 ? "cell" : "cells";
  const ten = count % 10, hundred = count % 100;
  if (ten === 1 && hundred !== 11) return "клетку";
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return "клетки";
  return "клеток";
}

/** The ribbon's move line: «Bren moves 4 cells north-east to (7, 3)» / «Брен проходит 4 клетки на северо-восток до (7, 3)». */
export function moveLine(name: string, from: CellXY, to: CellXY, language: AddressLanguage): string {
  const steps = cellSteps(from, to), way = compassOf(to.x - from.x, to.y - from.y, language);
  if (!steps || !way) return language === "ru" ? `${name} остаётся в (${to.x}, ${to.y})` : `${name} stays at (${to.x}, ${to.y})`;
  return language === "ru" ? `${name} проходит ${steps} ${cellsWord(steps, language)} на ${way} до (${to.x}, ${to.y})`
    : `${name} moves ${steps} ${cellsWord(steps, language)} ${way} to (${to.x}, ${to.y})`;
}

// «go to (7, 3)», «move to 7, 3», «(7, 3)», «7,3», «иду в (7, 3)», «в клетку 7; 3», «к (7, 3)» — a short sentence whose
// only content is the address (nothing else asked: «attack the goblin at (7, 3)» is not an address).
const VERB = String.raw`(?:i\s+)?(?:go|move|walk|step|run|head)(?:\s+(?:to|into|onto))?(?:\s+(?:the\s+)?cell)?|(?:иду|идти|иди|перехожу|перейти|шагаю|бегу|двигаюсь)?\s*(?:в|на|к)?\s*(?:клетк[уеаи])?`;
const ADDRESS = new RegExp(String.raw`^\s*(?:${VERB})?\s*\(?\s*(\d{1,3})\s*[,;]\s*(\d{1,3})\s*\)?\s*[.!]?\s*$`, "iu");

/** The cell a typed sentence names by its address, or null when the sentence is anything more than a move there. */
export function cellAddressOf(text: string): CellXY | null {
  if (text.length > 60) return null;
  const match = ADDRESS.exec(text);
  return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
}

/** The legal move a typed address names: the state's own sentence for that cell (null when the cell is not reachable). */
export function addressIntent(reach: readonly { x: number; y: number; intent: string }[], text: string): { cell: CellXY; intent: string } | null {
  const cell = cellAddressOf(text);
  if (!cell) return null;
  const row = reach.find((move) => move.x === cell.x && move.y === cell.y);
  return row ? { cell, intent: row.intent } : null;
}
