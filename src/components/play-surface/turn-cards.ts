// MERGE_PLAY_2 amendments 7 and 9: the cards at the picture's edge, read from a turn's public record — the roll cards
// (the check as the server recorded it: the die kept, the addends, the target, the verdict), the damage card after a
// hit, the DM's one line between them, and the record changes (gained, lost, hurt, healed). Display only: the card is
// the rules' record drawn, never a second roll; nothing private is read (the public turn only). Pure; tested in
// tests/merge-play-2-surface.test.mjs.
import type { PublicTurn, VisibleCheck } from "../../lib/gameplay/contracts.ts";
import { cardState } from "../../lib/gameplay/card-state.ts";
import { checkAddends } from "../../lib/ui/turn-timeline.ts";
import { foldChanges } from "../../lib/ui/campaign-view.ts";
import { parseDiceFormula } from "./dice-glyphs.ts";

export type Verdict = "hit" | "miss" | "success" | "failure" | "critical";
export type Addend = { source: string; value: number };
export type RollCardData = {
  kind: "roll"; key: string; checkId: string;
  actorId: string; actorName: string; initials: string; hero: boolean;
  checkKind: VisibleCheck["kind"];
  /** The DM's name for the check («Melee attack», «Stealth»); null — the card names it by its kind. */
  title: string | null;
  bonuses: Addend[];
  /** The target in the corner: AC for an attack, DC otherwise (absent when the campaign hides the number). */
  target: { label: "AC" | "DC"; value: number } | null;
  /** The die kept, and the other one of an advantage or a disadvantage roll. */
  die: { sides: 20; value: number; other: number | null };
  modifier: number; total: number;
  /** «2 + 8 = 10». */
  sumLine: string;
  verdict: Verdict;
  natural: "crit" | "fumble" | null;
  /** CHECK_TURN_1 Part 2: the difficulty in words, for its own block on the card (the number stays in `target`). */
  difficulty?: VisibleCheck["difficulty"] | null;
  /** FIX_PLAY_1: the card's «Outcome:» line (the first sentence the DM told after it), the DM's silence on it (the
   * interface line), a ruling's three lines (amendment 15-cont). Absent on turns before the stage. */
  outcome?: string | null;
  untold?: boolean;
  ruling?: { check: string; cost: string; ceiling: string } | null;
};
export type DieFace = { sides: number | null; value: number | null };
export type DamageCardData = {
  kind: "damage"; key: string; checkId: string; actorName: string;
  total: number; critical: boolean;
  /** The dice as the record holds them (a row for 2d6); empty when the record names only the total. */
  faces: DieFace[];
  modifier: number | null;
  /** «3 + 5 + 1 = 9», or null when the record holds only the total. */
  sumLine: string | null;
  damageType: string | null;
};
export type LineItem = { kind: "line"; key: string; text: string };
export type ChangeTone = "gained" | "lost" | "hurt" | "healed" | "changed" | "pending";
/** MERGE_PLAY_2B amendment 12: a record change of the turn. `revision`: a thing's revision (the owner may take it back
 * from the changes card when the record keeps what it replaced); `pending`: a write the record does not hold yet. */
export type ChangeCardData = { kind: "change"; key: string; tone: ChangeTone; text: string; revision?: boolean };
export type TurnCard = RollCardData | DamageCardData | LineItem | ChangeCardData;
/** CHECK_TURN_1 Part 2: a roll or damage card whose turn this page watched arrive tumbles once before it settles. */
export type Fresh = { fresh?: boolean };

/** A damage roll as a public check may carry it once the server projects it (the receipt holds formula, dice and total);
 * the record today names only the total in the roll's line, which this reads otherwise. */
export type PublicDamage = { formula?: string | null; dice?: readonly number[] | null; modifier?: number | null; total: number; critical?: boolean | null; type?: string | null };
type CheckWithDamage = VisibleCheck & { damage?: PublicDamage | null };
type CardTurn = Pick<PublicTurn, "id" | "status" | "narration" | "checks" | "changes"> & { stats?: { unrecorded?: string[] } | null;
  cardLines?: PublicTurn["cardLines"] };

export const initialsOf = (name: string) => name.split(/\s+/).map((word) => word[0] ?? "").join("").slice(0, 2).toUpperCase() || "?";
const signed = (value: number) => `${value >= 0 ? "+" : "−"}${Math.abs(value)}`;

/** «+5 Strength · +3 Proficiency» — each addend with its source, as the roll card spells the bonuses. */
export function bonusLine(bonuses: readonly Addend[], label: (source: string) => string = (source) => source): string {
  return bonuses.map((row) => `${signed(row.value)} ${label(row.source)}`.trim()).join(" · ");
}
/** «2 + 8 = 10» («2 − 1 = 1»; «7 = 7» with nothing to add). */
export function sumLine(parts: readonly number[], modifier: number, total: number): string {
  const head = parts.map((value, index) => (index === 0 ? `${value}` : `+ ${value}`)).join(" ");
  return `${head}${modifier ? ` ${modifier > 0 ? "+" : "−"} ${Math.abs(modifier)}` : ""} = ${total}`;
}

export function verdictOf(check: Pick<VisibleCheck, "kind" | "success" | "natural">): Verdict {
  if (check.natural === "crit") return "critical";
  if (check.kind === "attack") return check.success ? "hit" : "miss";
  return check.success ? "success" : "failure";
}

export type AddendWords = { sheet: string; formula: string; cap: string };
const ADDEND_WORDS: AddendWords = { sheet: "sheet and gear", formula: "formula", cap: "bonus cap" };
export function rollCardOf(check: VisibleCheck, heroId: string | null, words: AddendWords = ADDEND_WORDS): RollCardData {
  const index = check.dice.indexOf(check.kept);
  const other = check.dice.length > 1 ? check.dice.find((_, at) => at !== index) ?? null : null;
  return {
    kind: "roll", key: `roll:${check.id}`, checkId: check.id,
    actorId: check.actorId, actorName: check.actorName, initials: initialsOf(check.actorName), hero: check.actorId === heroId,
    checkKind: check.kind, title: check.reason?.trim() || null,
    bonuses: checkAddends(check, words.sheet, { formula: words.formula, cap: words.cap }),
    target: check.dc === null || check.dc === undefined ? null : { label: check.kind === "attack" ? "AC" : "DC", value: check.dc },
    die: { sides: 20, value: check.kept, other },
    modifier: check.modifier, total: check.total, sumLine: sumLine([check.kept], check.modifier, check.total),
    verdict: verdictOf(check), natural: check.natural ?? null, difficulty: check.difficulty ?? null,
  };
}

// The damage in a roll's player line: «… · урон 9 (крит, кости вдвойне)» / «… · damage 9 (critical, dice doubled)», or a
// fight's attack line «Bren → Wolf: 17 vs AC 13 · hit, crit!, 9 damage».
const DAMAGE_PATTERNS = [/(?:урон|damage) (\d+)( \((?:крит|critical))?/u, /(\d+) (?:урона|(?:\p{L}+ )?damage)/u];
export function damageInLine(line: string): { total: number; critical: boolean } | null {
  for (const pattern of DAMAGE_PATTERNS) {
    const match = pattern.exec(line);
    if (match) return { total: Number(match[1]), critical: !!match[2] || /крит|crit/iu.test(line) };
  }
  return null;
}

/** The dice a roll's player line carries after its damage: «damage 9 [2d6+3: 4, 2]» (MERGE_PLAY_2, the server's chip). */
export function damageDiceInLine(line: string): { formula: string; dice: number[] } | null {
  const match = /(?:урон|damage) \d+[^[\n·]*\[([0-9dDкК+−-]+): ([0-9, ]+)\]/u.exec(line);
  if (!match) return null;
  const dice = match[2].split(",").map((value) => Number(value.trim())).filter((value) => Number.isInteger(value) && value > 0);
  return dice.length ? { formula: match[1], dice } : null;
}

/** The damage card of a hit: from the check's own damage when the record carries it, else the total and dice in its line. */
export function damageCardOf(check: CheckWithDamage, line: string | null): DamageCardData | null {
  const inLine = line ? damageDiceInLine(line) : null;
  const recorded = check.damage ?? (inLine ? { ...inLine, total: damageInLine(line ?? "")?.total ?? 0, critical: damageInLine(line ?? "")?.critical ?? false } : null);
  const fromLine = line ? damageInLine(line) : null;
  const total = recorded?.total ?? fromLine?.total ?? null;
  if (total === null || !Number.isFinite(total) || total <= 0) return null;
  const critical = recorded?.critical ?? fromLine?.critical ?? false;
  const formula = parseDiceFormula(recorded?.formula ?? null);
  const modifier = recorded?.modifier ?? formula?.modifier ?? null;
  const sides = formula?.sides ?? null;
  let faces: DieFace[] = [];
  let sum: string | null = null;
  if (recorded?.dice?.length) {
    faces = recorded.dice.map((value) => ({ sides, value }));
    sum = sumLine(recorded.dice, modifier ?? 0, total);
  } else if (formula && formula.count === 1 && !critical && modifier !== null && total - modifier >= 1 && total - modifier <= formula.sides) {
    // One die and its modifier: the face is the total less the modifier — the record's own numbers, nothing rolled here.
    faces = [{ sides, value: total - modifier }];
    sum = sumLine([total - modifier], modifier, total);
  } else if (formula) {
    faces = Array.from({ length: critical ? formula.count * 2 : formula.count }, () => ({ sides, value: null }));
  }
  return { kind: "damage", key: `damage:${check.id}`, checkId: check.id, actorName: check.actorName, total, critical, faces, modifier, sumLine: sum, damageType: recorded?.type ?? null };
}

/** The first sentence the DM told after `at` in the narration (where the roll was made): the line between the cards. */
export function lineAfter(narration: string | null | undefined, at: number | null | undefined): string | null {
  if (!narration || at === null || at === undefined || at < 0 || at >= narration.length) return null;
  const rest = narration.slice(at).replace(/^\s+/u, "");
  const match = /^[\s\S]*?[.!?…]+[»”"’)]*(?=\s|$)/u.exec(rest);
  const sentence = (match ? match[0] : rest).replace(/\s+/gu, " ").trim();
  if ((sentence.match(/\p{L}+/gu) ?? []).length < 2) return null;
  return sentence.length > 220 ? `${sentence.slice(0, 217).replace(/\s+\S*$/u, "")}…` : sentence;
}

const GAINED = /^(?:Получено|Gained|Received|Возвращено|Returned|В лагере|In the camp)(?=[:\s]|$)/u;
const LOST = /^(?:Потерян|Lost|Отдано|Given|Использовано|Used|Залог|Pledged|Одолжено|Lent)(?=[:\s]|$)/u;
const HP = /(?:Хиты|хиты|HP): (\d+) → (\d+)/u;
const FIGHT_HP = /^(.+?): ([−-])(\d+) \((\d+)\/(\d+)\)/u;
/** A record change as a card: what the party gained or lost, who was hurt or healed; anything else stays words. */
export function changeToneOf(change: { tool: string; summary: string }): ChangeTone | null {
  const text = change.summary.trim();
  if (change.tool === "item") return GAINED.test(text) ? "gained" : LOST.test(text) ? "lost" : null;
  if (change.tool === "money") return /^\+/u.test(text) ? "gained" : /^[−-]/u.test(text) ? "lost" : null;
  if (change.tool === "resource" || change.tool === "combat") {
    const hp = HP.exec(text);
    if (hp) return Number(hp[2]) < Number(hp[1]) ? "hurt" : Number(hp[2]) > Number(hp[1]) ? "healed" : null;
    if (change.tool === "combat" && FIGHT_HP.test(text)) return "hurt";
  }
  return null;
}

/** MERGE_PLAY_2B amendment 12: every change the record made this turn is a card — a thing, a disposition («Rhylla: none →
 * wary»), a place marked known, a journal line, a counter — toned where it gains, loses, hurts or heals, «changed»
 * otherwise. Rolls and the fight's attack lines have their own cards; time passing and travel are the clock's. */
const NEUTRAL_TOOLS = new Set(["item", "upsert_character", "upsert_place", "quest", "meet", "holding", "resource", "money", "rest", "note_character"]);
const REVISION = /^(?:Changed|Изменено):/u;
export function changeCardTone(change: { tool: string; summary: string }): ChangeTone | null {
  const tone = changeToneOf(change);
  if (tone) return tone;
  if (!NEUTRAL_TOOLS.has(change.tool)) return null;
  // A thing equipped or put away is the doll's business, not a change of the thing; its revision is.
  if (change.tool === "item" && !REVISION.test(change.summary.trim())) return null;
  return "changed";
}
/** «не записано: седло Дирка» / «not recorded: the bandits' sabres» → the thing alone (the card says «not recorded yet»). */
export const unrecordedText = (line: string) => line.replace(/^(?:не записано|not recorded)(?: yet)?:\s*/iu, "").trim();

/** The roll line a recorded check made (the n-th line that begins with its actor and reason and then its total), or the
 * fight's attack line that names its actor and total. */
function lineIndexOf(check: VisibleCheck, changes: NonNullable<PublicTurn["changes"]>, used: Set<number>, heroId: string | null): number {
  const prefix = `${check.actorId === heroId ? "" : `${check.actorName}: `}${check.reason?.trim() ? `${check.reason.trim()}: ` : ""}`;
  return changes.findIndex((change, index) => {
    if (used.has(index)) return false;
    // As the turn's timeline reads it: the actor and the reason, then a number (a reroll changes the total).
    if (change.tool === "roll") return (change.summary.startsWith(prefix) && /^-?\d/u.test(change.summary.slice(prefix.length))) || fightLine(check, change.summary) !== null;
    if (change.tool === "combat") return fightLine(check, change.summary) !== null;
    return false;
  });
}
/** The fight's attack line of a check: «Orla Venn → Ivo Starke: 20 vs AC 15 · hit, 7 damage» — from `combat attack`, and
 * (MERGE_ROUND_4 item 8, chaos T10) from a `roll` the open fight resolved, a foe's as the hero's: its damage card too. */
function fightLine(check: VisibleCheck, summary: string): string | null {
  return summary.split("\n").find((row) => row.startsWith(`${check.actorName} → `) && row.includes(`: ${check.total} `)) ?? null;
}

/** Every card of a turn, in the record's order: each roll card (and after a hit, the DM's line and the damage card), then
 * the record changes. A card that still waits for the player's die is not drawn here (its number is the player's to
 * reveal); a withdrawn or voided card is gone. */
export function turnCards(turn: CardTurn, options: { heroId: string | null; words?: AddendWords }): TurnCard[] {
  const out: TurnCard[] = [];
  const changes = turn.changes ?? [];
  const used = new Set<number>();
  for (const check of turn.checks as CheckWithDamage[]) {
    if (cardState(turn, check) !== "resolved") continue;
    const lines = turn.cardLines ?? null;
    out.push({ ...rollCardOf(check, options.heroId, options.words), outcome: lines?.outcome?.[check.id] ?? null,
      untold: !!lines?.untold?.includes(check.id), ruling: lines?.ruling?.[check.id] ?? null });
    const at = lineIndexOf(check, changes, used, options.heroId);
    if (at >= 0) used.add(at);
    const change = at >= 0 ? changes[at] : null;
    const row = change ? fightLine(check, change.summary) ?? (change.tool === "combat" ? null : change.summary) : null;
    // An attack deals its damage only on a hit; a save's or a check's line names the damage it dealt, if any.
    const missed = check.kind === "attack" && (check.natural === "fumble" || !(check.success || check.natural === "crit"));
    const damage = missed ? null : damageCardOf(check, row);
    if (!damage) continue;
    const told = lineAfter(turn.narration, change?.at ?? null);
    if (told) out.push({ kind: "line", key: `line:${check.id}`, text: told });
    out.push(damage);
  }
  // Step 3 (the player's note): the hero's changes without noise — a thing got and given up in the same turn nets out, a
  // repeated line is counted once (foldChanges, the same rule as the classic screen's list).
  foldChanges(changes.filter((change) => !change.withdrawn && !change.voided)).forEach((change, index) => {
    const tone = changeCardTone(change);
    if (tone) out.push({ kind: "change", key: `change:${turn.id}:${index}`, tone, text: change.summary.trim(),
      ...(change.tool === "item" && REVISION.test(change.summary.trim()) ? { revision: true } : {}) });
  });
  // The continuation of amendment 12 (failed writes): what the record checker found the turn did not record is shown as
  // «not recorded yet» — never handed to the player to fix by hand.
  (turn.stats?.unrecorded ?? []).forEach((line, index) => {
    const text = unrecordedText(line);
    if (text) out.push({ kind: "change", key: `pending:${turn.id}:${index}`, tone: "pending", text });
  });
  return out;
}
