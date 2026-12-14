// LOOT_1 Part 4 item 11 (the live run): the things a turn's loot calls laid out must reach the story. In the live camp
// search the DM laid out four ledger things (the ledger marked them found) and finished on two sentences that named none
// of them: the record said «found», the player read nothing. As with a roll's untold outcome (roll-outcome.ts), the
// turn's finish_turn is refused once when a thing that changes something, or every thing laid out, goes untold. The rule
// is loose on purpose (a refusal costs a request): a thing is told when the narration says any distinctive word of its
// name or a word of its line's opening (a summary of the trimmings is enough). Pure.
import type { DmLoopReceipt } from "../gameplay/dm-loop/contracts.ts";

type Shown = { key?: unknown; name?: unknown; line?: unknown; slot?: unknown; fragment?: unknown; change?: unknown };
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

/** Only player-facing fields of actual results. Never print the private "said"
 * line, the full ledger entry, a failed search or the rest of the lore. */
type Discovery = { key: string; name: string; line: string; fragment: string; prior: number };
const clean = (value: unknown) => typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
const folded = (value: string) => clean(value).toLocaleLowerCase().replace(/[’‘]/gu, "'").replace(/[.!?…]+$/u, "");

function discoveries(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[]): Discovery[] {
  const results: Discovery[] = [];
  for (const thing of laidOut(receipts)) {
    const name = clean(thing.name);
    if (name) results.push({ key: clean(thing.key), name, line: clean(thing.line), fragment: clean(thing.fragment), prior: 0 });
  }
  for (const row of receipts) {
    if (row.call.name !== "loot" || !row.result.ok) continue;
    const value = row.result.value as { action?: string; thing?: string; fragment?: string; ops?: { key?: string; set?: { told?: number } }[] };
    if (value.action !== "lore" || !value.thing || !value.fragment) continue;
    const op = value.ops?.[0];
    if (op?.key && op.set?.told) results.push({ key: op.key, name: clean(value.thing), line: "", fragment: clean(value.fragment), prior: op.set.told - 1 });
  }
  return results;
}

/** Delivery is measured against final public prose. Only a complete missing
 * detail is appended. If even a short line cannot fit, leave it available for
 * a later turn instead of advancing the ledger beyond what the player read. */
export function publicFinds(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[], narration: string, limit: number) {
  const deferred = new Map<string, { told: number; unseen: boolean }>();
  let extra = "";
  for (const { key, name, line, fragment, prior } of discoveries(receipts)) {
    if (deferred.has(key)) continue;
    const text = folded(narration + extra);
    const named = text.includes(folded(name));
    const missing = fragment && !text.includes(folded(fragment)) ? fragment : "";
    if (named && !missing) continue;
    const detail = !named && line && !text.includes(folded(line)) ? line : "";
    const label = named ? "" : name;
    const prefix = extra ? "\n" : "\n\n";
    const full = prefix + [label, [detail, missing].filter(Boolean).join(" ")].filter(Boolean).join(" — ");
    const short = prefix + [label, missing].filter(Boolean).join(" — ");
    const remaining = limit - narration.length - extra.length;
    if (full.length <= remaining) extra += full;
    else if (short.length <= remaining) extra += short;
    else deferred.set(key, { told: prior, unseen: !named });
  }
  return { extra, deferred };
}
