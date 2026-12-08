// MERGE_PLAY_2B amendment 11: the player's choice a turn ends on — its options as chips in the ribbon; a split (darts,
// healing) clicked on the picture, each click one more to that target («3 · 2»), Enter sends the split as the sentence.
// Pure; tested in tests/merge-play-2b-dm.test.mjs.

export type TurnChoice = { options: readonly string[]; split?: number;
  /** FIX_PLAY_1 (amendment 15-cont): a yes/no before a roll whose cost is a resource — the action and its cost, named. */
  ask?: string };
/** How many of the split each option holds so far (by the option's own words). */
export type SplitCounts = Readonly<Record<string, number>>;

/** The choice of a turn as the record carries it (two to six distinct options; a split of 2..12), or null. */
export function choiceOf(value: unknown): TurnChoice | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as { options?: unknown; split?: unknown };
  const options = [...new Set((Array.isArray(row.options) ? row.options : []).filter((option): option is string => typeof option === "string")
    .map((option) => option.trim()).filter(Boolean))].slice(0, 6);
  if (options.length < 2) return null;
  const split = typeof row.split === "number" && Number.isInteger(row.split) && row.split >= 2 && row.split <= 12 ? row.split : undefined;
  const ask = typeof (row as { ask?: unknown }).ask === "string" ? ((row as { ask: string }).ask).replace(/\s+/gu, " ").trim().slice(0, 160) : "";
  return { options, ...(split ? { split } : {}), ...(ask && !split ? { ask } : {}) };
}

/** FIX_PLAY_1: what a yes/no chip puts in the box — the answer with the action it answers («Yes — spend the rod's daily
 * fireball on the boat?» reads as the player's line «Yes: spend the rod's daily fireball on the boat.»). */
export function askAnswer(ask: string, option: string): string {
  const action = ask.replace(/\?+\s*$/u, "").trim();
  return action ? `${option}: ${action.charAt(0).toLocaleLowerCase()}${action.slice(1)}.` : option;
}

/** MERGE_ROUND_1 item 8 (the owner's decision 5): what a click on a chip does — a split adds one to that target; a yes / no
 * of a resource question sends its answer at once (one click, nothing left in the box); any other choice writes the
 * option into the box for the player to send. */
export type ChipAction = { kind: "add"; option: string } | { kind: "send"; text: string } | { kind: "write"; text: string };
export function chipAction(choice: TurnChoice, option: string): ChipAction {
  if (choice.split) return { kind: "add", option };
  if (choice.ask) return { kind: "send", text: askAnswer(choice.ask, option) };
  return { kind: "write", text: option };
}

export const splitUsed = (counts: SplitCounts) => Object.values(counts).reduce((sum, value) => sum + value, 0);
/** One more to the option (never past the split's total). */
export function splitAdd(counts: SplitCounts, option: string, total: number): SplitCounts {
  if (splitUsed(counts) >= total) return counts;
  return { ...counts, [option]: (counts[option] ?? 0) + 1 };
}
/** «3 · 2» — the counts in the order the targets were first picked, the empty ones left out. */
export function splitLine(counts: SplitCounts): string {
  return Object.values(counts).filter((value) => value > 0).join(" · ");
}
/** The split as the player's sentence: «I split them: 3 at the cultist by the door, 2 at the cultist at the altar.» A target
 * is an option's words (a chip) or a figure's name (a click on the grid that no single option names). */
export function splitSentence(counts: SplitCounts, ru: boolean): string | null {
  const parts = Object.entries(counts).filter(([, n]) => n > 0).map(([target, n]) => ru ? `${n} — ${target}` : `${n} at ${target}`);
  if (!parts.length) return null;
  return ru ? `Делю так: ${parts.join(", ")}.` : `I split them: ${parts.join(", ")}.`;
}

const stemsOf = (text: string) => text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4).map((word) => word.slice(0, Math.max(4, word.length - 2)));
/** The target a figure on the grid counts for: the one option whose words name it (its name's stem, or its two letters
 * as the grid marks it), else the figure's own name. */
export function targetOfToken(choice: TurnChoice, token: { name: string; initials?: string }): string {
  return optionOfToken(choice, token) ?? token.name;
}
/** The option whose words name the figure, or null (none, or more than one). */
export function optionOfToken(choice: TurnChoice, token: { name: string; initials?: string }): string | null {
  const stems = stemsOf(token.name);
  const named = choice.options.filter((option) => {
    const text = option.toLocaleLowerCase();
    return stems.some((stem) => text.includes(stem)) || (!!token.initials && new RegExp(`(?<![\\p{L}])${token.initials.toLocaleLowerCase()}(?![\\p{L}])`, "u").test(text));
  });
  if (named.length <= 1) return named[0] ?? null;
  // Several name it: the option that is the figure's name itself, else the one option holding the whole name, else none.
  const name = token.name.toLocaleLowerCase();
  const same = named.filter((option) => option.toLocaleLowerCase() === name);
  const whole = named.filter((option) => option.toLocaleLowerCase().includes(name));
  return same.length === 1 ? same[0] : whole.length === 1 ? whole[0] : null;
}
