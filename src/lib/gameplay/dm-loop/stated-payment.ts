// PLAY_4_FIXES_2 item 4 (docs/stages/PLAY_4_FIXES_2.md): a payment the player states is paid. PLAYTEST_MODEL_1, turn 34:
// «I count two coppers into his palm. "Now. You've kept your word so far, Nell."» — the journal said «You owe him two
// pennies when you come back». A deed in the player's own words that hands over coin («I pay», «I count … into his palm»,
// «I set two shillings on the counter»; «плачу», «отсчитываю», «кладу … на стойку») is applied by the server before the DM's
// first word: the turn's first receipt is the money call, and the DM's opening says it is paid. An offer («I'll pay»,
// «I offer», «if…», a question) is no payment: the DM still decides those.
// The parser is pure; the step runs through the money tool itself (its checks: enough coin, a real recipient).
import type { RuntimeSource, TurnLease } from "../server-contracts.ts";
import type { TurnInput } from "../contracts.ts";
import type { DmLoopCheckpoint, DmLoopReceipt, DmLoopReceiptResult, DmLoopToolCall } from "./contracts.ts";
import { executeDmLoopTool, knownCurrencies, sameCurrency, STATED_PAYMENT_ID, type ToolContext } from "./execute.ts";
import type { ShadowState } from "./shadow.ts";
import { sentencesOf } from "../journal-subject.ts";

export const STATED_PAYMENT_CALL = STATED_PAYMENT_ID;
export const isStatedPayment = (receipt: Pick<DmLoopReceipt, "call">) => receipt.call.id === STATED_PAYMENT_CALL;

const NUMBERS_EN: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, couple: 2 };
const NUMBERS_RU: Record<string, number> = { один: 1, одну: 1, одна: 1, одно: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8,
  девять: 9, десять: 10, двенадцать: 12, пятнадцать: 15, двадцать: 20, пару: 2 };
// Coin words by family: a campaign's own currency is matched by its label, then through these families.
const FAMILIES: RegExp[] = [/^(?:penn(?:y|ies)|pence|coppers?|cp|пенни|медяк\p{L}*|медн\p{L}*|мм)$/u, /^(?:shillings?|bob|silvers?|sp|шиллинг\p{L}*|серебр\p{L}*|см)$/u,
  /^(?:crowns?|крон\p{L}*)$/u, /^(?:gold|gp|золот\p{L}*|зм)$/u, /^(?:coins?|монет\p{L}*|монетк\p{L}*)$/u];
const DEED_EN = /^(?:and\s+|then\s+|so\s+)?i\s+(?:quickly\s+|quietly\s+|carefully\s+|just\s+)?(?:pay|paid|give|gave|hand|handed|count|counted|press|pressed|put|set|lay|laid|slide|slid|drop|dropped|toss|tossed|flip|flipped|push|pushed|place|placed|tip|tipped)\b/iu;
const DEED_RU = /^(?:и\s+|потом\s+|тогда\s+)?(?:я\s+)?(?:молча\s+|быстро\s+|тихо\s+)?(?:плачу|отдаю|отсчитываю|кладу|выкладываю|вкладываю|протягиваю|даю|передаю|сую|высыпаю)(?!\p{L})|^(?:и\s+|потом\s+)?я\s+(?:заплатил\p{L}*|отдал\p{L}*|отсчитал\p{L}*|положил\p{L}*|выложил\p{L}*|вложил\p{L}*|протянул\p{L}*|дал\p{L}*|передал\p{L}*|сунул\p{L}*)(?!\p{L})/iu;
const NOT_NOW = /\b(?:i'?ll|i will|i'?d|i would|i could|i can|i might|i offer|offering|if|unless|when you|once you|later)\b|(?<!\p{L})(?:предлагаю|если|когда\s+вернусь|могу|смогу|готов)(?!\p{L})|\?/iu;

export type StatedPayment = { amount: number; coin: string; currency: string; toId: string | null; toName: string | null; phrase: string };
export type PaymentPerson = { id: string; name: string };

const words = (text: string) => text.toLocaleLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
/** The campaign's currency a coin word names (its own label first, then the word's family), else null. */
function currencyOf(coin: string, currencies: readonly string[]): string | null {
  const own = currencies.find((label) => sameCurrency(label, coin));
  if (own) return own;
  const family = FAMILIES.find((row) => row.test(coin));
  if (!family) return null;
  return currencies.find((label) => label.split(" ").some((word) => family.test(word))) ?? null;
}
/** Speech removed: the deed is in the player's narration, never in what the hero says («Two shillings against…»). */
const narration = (text: string) => text.replace(/«[^»]*»|“[^”]*”|"[^"]*"/gu, " ");

/** Counting or moving money is ambiguous. An explicit payment, handover, or an outward
 * destination is evidence of a spend. Leave ambiguous prose to the normal turn. */
function handsOverCoin(sentence: string, match: string, language: "ru" | "en"): boolean {
  const rest = sentence.slice(match.length);
  if (language === "ru") {
    if (/(?<!\p{L})(?:себе|(?:в|на)\s+(?:свои?|свою|своём|своем|мой|мою)|обратно|назад|не|позже)(?!\p{L})/iu.test(rest)) return false;
    return /(?:плачу|заплатил\p{L}*|отдаю|отдал\p{L}*|передаю|передал\p{L}*|даю|дал\p{L}*)$/iu.test(match)
      || /(?<!\p{L})(?:ему|ей|им|тебе|вам|на\s+(?:стойку|прилавок)|в\s+(?:ладонь|руки|чашу|миску)\s+(?:ему|ей|им|тебе|вам))(?!\p{L})/iu.test(rest);
  }
  if (/\b(?:myself|ourselves|(?:in(?:to)?|on(?:to)?|to)\s+(?:my|our)|not|tomorrow|instead|later)\b/iu.test(rest)) return false;
  return /\b(?:pay|paid|give|gave|hand|handed|tip|tipped)$/iu.test(match)
    || /\b(?:in(?:to)?|to|on(?:to)?)\s+(?:(?:his|her|their|your|the|[\p{L}’']+['’]s)\s+){1,2}(?:hands?|palm|bowl|counter|till|tray|plate|cup|register)\b/iu.test(rest)
    || /\b(?:to|towards?)\s+(?:him|her|them|you)\b/iu.test(rest);
}

/** The payment the player's own deed makes this turn, or null. `people` are the persons present (a named one is paid). */
export function statedPayment(input: string, options: { language: "ru" | "en"; currencies: readonly string[]; people: readonly PaymentPerson[]; partyIds?: readonly string[] }): StatedPayment | null {
  if (!options.currencies.length) return null;
  const numbers = options.language === "ru" ? NUMBERS_RU : NUMBERS_EN;
  for (const sentence of sentencesOf(narration(input))) {
    const deed = options.language === "ru" ? DEED_RU : DEED_EN;
    const match = deed.exec(sentence.trim());
    if (!match || NOT_NOW.test(sentence) || !handsOverCoin(sentence.trim(), match[0], options.language)) continue;
    const tokens = words(sentence);
    for (let i = 0; i < tokens.length; i++) {
      const amount = /^\d{1,4}$/u.test(tokens[i]) ? Number(tokens[i]) : numbers[tokens[i]] ?? null;
      // «a few», «a couple of», «a handful» are no «a» = 1 (the couple counts on its own word).
      if (!amount || (amount === 1 && /^(?:few|couple|handful|lot|bit|little|purse|pouch|пару|горсть)$/u.test(tokens[i + 1] ?? ""))) continue;
      // «two coppers», «a copper penny», «a couple of shillings», «две медные монеты».
      for (let at = i + 1; at <= i + 3 && at < tokens.length; at++) {
        const currency = currencyOf(tokens[at], options.currencies);
        if (!currency) continue;
        // «keeping the eight pennies back», «seven pennies left» — kept, not paid.
        const kept = /^(?:back|left|aside|over)$/u.test(tokens[at + 1] ?? "") || tokens.slice(Math.max(0, i - 2), i).some((word) => /^(?:keep|keeping|kept|оставляю|оставив|оставляя)$/u.test(word));
        if (kept) break;
        const to = payee(sentence, input, options.people, options.partyIds ?? []);
        return { amount, coin: tokens[at], currency, toId: to?.id ?? null, toName: to?.name ?? null, phrase: sentence.trim().slice(0, 200) };
      }
    }
  }
  return null;
}
/** Who is paid: a person present named in the deed itself, else the one present person named anywhere in the turn who is
 * not of the party («…into his palm. "Now, Nell."» — Nell, not Dunne the companion asked about his coin). */
function payee(deed: string, input: string, people: readonly PaymentPerson[], partyIds: readonly string[]): PaymentPerson | null {
  const inDeed = people.filter((person) => namedIn(deed, person.name));
  if (inDeed.length === 1) return inDeed[0];
  const named = people.filter((person) => !partyIds.includes(person.id) && namedIn(input, person.name));
  return named.length === 1 ? named[0] : null;
}
/** A person is named when a word of their name (three letters or more) stands in the text as a word. */
function namedIn(text: string, name: string): boolean {
  const said = new Set(words(text).map((word) => word.replace(/'s$/u, "")));
  return words(name).some((word) => word.length >= 3 && said.has(word));
}

/** The money call the server makes for it: a transfer to the named person, else a spend from the purse. */
export function statedPaymentCall(paid: StatedPayment, heroId: string, language: "ru" | "en"): DmLoopToolCall {
  const reason = language === "ru" ? `заплачено, как написал игрок: «${paid.phrase}»` : `paid as the player wrote it: «${paid.phrase}»`;
  return { id: STATED_PAYMENT_CALL, name: "money", arguments: (paid.toId
    ? { action: "transfer", fromRef: heroId, toRef: paid.toId, amount: paid.amount, currency: paid.currency }
    : { action: "spend", fromRef: heroId, amount: paid.amount, currency: paid.currency, reason }) as DmLoopToolCall["arguments"] };
}

/** The line that opens the DM's turn: it is paid (or why not). */
export function statedPaymentLine(receipt: DmLoopReceipt, ru: boolean): string {
  const result = receipt.result as DmLoopReceiptResult;
  if (result.ok) {
    return ru
      ? `Оплачено, как написал игрок (сервер провёл это до тебя): ${result.player ?? result.summary}. Это уже заплачено: расскажи как оплату; не записывай её снова и никогда как долг.`
      : `Paid as the player wrote it (the server applied it before you): ${result.player ?? result.summary}. It is paid now: tell it as paid; never record it again, and never as a debt.`;
  }
  return ru
    ? `Игрок написал, что платит, но платёж не прошёл: ${result.reason}. Ничего не заплачено; расскажи это в истории.`
    : `The player wrote that they pay, but the payment did not go through: ${result.reason}. Nothing was paid; tell it so in the story.`;
}

/** The step: once a turn (a resume finds the receipt), game and companion turns only, before the DM's first call. */
export async function payStated(input: { source: RuntimeSource; turn: TurnInput; loop: DmLoopCheckpoint; shadow: ShadowState; lease: TurnLease; ctx: ToolContext;
  heroId: string | null; recordDmTool: (lease: TurnLease, position: number, call: DmLoopToolCall, result: DmLoopReceiptResult) => Promise<DmLoopReceipt>;
  live: (receipt: DmLoopReceipt) => void }): Promise<DmLoopReceipt | null> {
  const { loop, shadow, turn } = input;
  const recorded = loop.receipts.find(isStatedPayment);
  if (recorded) return recorded;
  if ((turn.mode !== "game" && turn.mode !== "companion") || !input.heroId || loop.receipts.some((row) => row.call.name !== "roll" && row.call.id !== "wizard-companion")) return null;
  const configuration = input.source.runtime.configuration;
  const people = shadow.snapshot.entities.filter((row) => row.campaign_id === shadow.campaignId && row.kind !== "player" && row.kind !== "faction"
    && (configuration?.presentEntityIds ?? []).includes(row.id)).map((row) => ({ id: row.id, name: row.name }));
  const paid = statedPayment(turn.input, { language: input.ctx.language, currencies: knownCurrencies(shadow), people, partyIds: shadow.partyIds() });
  if (!paid) return null;
  const call = statedPaymentCall(paid, input.heroId, input.ctx.language);
  const executed = executeDmLoopTool(shadow, call, input.ctx);
  const receipt = await input.recordDmTool(input.lease, loop.receipts.length, call, executed.result);
  loop.receipts.push(receipt);
  input.live(receipt);
  return receipt;
}
