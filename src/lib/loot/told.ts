// LOOT_1 Part 4 item 11 (the live run): the things a turn's loot calls laid out must reach the story. In the live camp
// search the DM laid out four ledger things (the ledger marked them found) and finished on two sentences that named none
// of them: the record said «found», the player read nothing. As with a roll's untold outcome (roll-outcome.ts), the
// turn's finish_turn is refused once when a thing that changes something, or every thing laid out, goes untold. The rule
// is loose on purpose (a refusal costs a request): a thing is told when the narration says any distinctive word of its
// name or a word of its line's opening (a summary of the trimmings is enough). Pure.
import type { DmLoopReceipt } from "../gameplay/dm-loop/contracts.ts";

type Shown = { key?: unknown; name?: unknown; line?: unknown; slot?: unknown; change?: unknown };
const STOP = new Set(["the", "and", "with", "from", "into", "that", "this", "your", "their", "of", "a", "an", "in", "on", "at", "by", "to", "for",
  "feet", "foot", "small", "large", "old", "new", "one", "two", "three", "dead", "few", "some"]);
const wordsOf = (text: string) => text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4 && !STOP.has(word));
const stem = (word: string) => (word.length >= 6 ? word.slice(0, -2) : word.length >= 5 ? word.slice(0, -1) : word);
const says = (text: string, word: string) => new RegExp(`(^|[^\\p{L}])${stem(word).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}`, "u").test(text);

/** What this turn's loot calls laid out (search found, take taken), once each. */
export function laidOut(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[]): Shown[] {
  const seen = new Map<string, Shown>();
  for (const row of receipts) {
    if (row.call.name !== "loot" || !row.result.ok) continue;
    const value = (row.result as { value?: { found?: Shown[]; taken?: Shown } }).value;
    for (const thing of [...(value?.found ?? []), ...(value?.taken ? [value.taken] : [])])
      if (typeof thing?.key === "string" && !seen.has(thing.key)) seen.set(thing.key, thing);
  }
  return [...seen.values()];
}

/** The laid-out things the narration does not tell, and whether finish_turn is refused for them. */
export function untoldFinds(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[], narration: string): { untold: string[]; refuse: boolean } {
  const things = laidOut(receipts);
  if (!things.length) return { untold: [], refuse: false };
  const text = narration.toLocaleLowerCase();
  const told = (thing: Shown) => {
    const name = String(thing.name ?? "").split(/\s+[—–]\s+/u)[0]!;
    const line = String(thing.line ?? "").split(/[,.;:]/u)[0]!;
    return [...wordsOf(name), ...wordsOf(line).slice(0, 4)].some((word) => says(text, word));
  };
  const untold = things.filter((thing) => !told(thing));
  const changing = untold.some((thing) => !!thing.change);
  return { untold: untold.map((thing) => String(thing.name ?? thing.key)), refuse: untold.length > 0 && (changing || untold.length === things.length) };
}

/** The refused finish_turn's reason and hint (the campaign's language). */
export function untoldFindsRefusal(language: "ru" | "en", names: readonly string[]): { reason: string; hint: string } {
  const list = names.join("; ");
  return language === "ru"
    ? { reason: `Найденное не рассказано — игрок ничего о нём не прочёл: ${list}.`,
      hint: "Расскажи эти вещи сейчас, текстом, в вещах (строка, материал, метка; первый фрагмент целиком), потом снова вызови finish_turn." }
    : { reason: `The things laid out are not told — the player reads nothing of them: ${list}.`,
      hint: "Narrate them now, as text, in things (the line, the material, the mark; the first fragment in one piece), then call finish_turn again." };
}

/** The note after that refusal, as the roll's untold outcome has its own (run 3's search: the refusal alone, as a tool
 * error, was answered with a bare finish_turn). Its opening marks it for the loop's depth (`isUntoldFindsAsk`). */
const ASK_OPENING = { ru: "Игрок не прочёл, что найдено:", en: "The player has not read what was laid out:" } as const;
export function untoldFindsAsk(language: "ru" | "en", names: readonly string[]): string {
  const list = names.join("; ");
  return language === "ru"
    ? `${ASK_OPENING.ru} ${list}. Расскажи эти вещи сейчас, текстом, на языке кампании — каждую как вещь (строка, материал, метка; первый фрагмент целиком), в границах того, что сказал loot. Потом закрой ход.`
    : `${ASK_OPENING.en} ${list}. Narrate those things now, as text, in the campaign language — each as a thing (its line, the material, the mark; the first fragment in one piece), within what the loot results said. Then finish the turn.`;
}
export const isUntoldFindsAsk = (text: string) => text.startsWith(ASK_OPENING.ru) || text.startsWith(ASK_OPENING.en);
