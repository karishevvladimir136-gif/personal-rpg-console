// A veto at the point of mutation. Only the literal decision and accepted receipts can
// impose or release a limit. A model's argument, ledger or narration is never consent.
// Unrecognized wording stays with the DM. These rules cannot initiate an action.
import type { DmLoopReceipt } from "./contracts.ts";
import type { ToolContext } from "./execute.ts";
import { ToolReject, type ShadowState } from "./shadow.ts";

type Decision = Pick<ToolContext, "input" | "checks" | "receipts">;
const literal = (ctx: Decision) => ctx.input.mode === "game"
  ? ctx.input.input.normalize("NFC").toLowerCase().replaceAll("ё", "е").replaceAll("’", "'").replace(/\s+/gu, " ").trim()
  : "";
const spoken = /«[^»]*»|“[^”]*”|"[^"]*"/gu;
const marker = "[player-choice]";
export const refuse = (what: string): never => {
  throw new ToolReject(marker + " " + what, "Leave this change open. Respect the player's last words. If a choice is needed, let the player make it.");
};
export const playerChoice = (reason: string) => reason.startsWith(marker);

const talk = /(?<!\p{L})(?:i (?:ask|say|tell|call|shout|speak|talk|question|whisper|reply)|спрашиваю|прошу|говорю|зову|окликаю|кричу|отвечаю|шепчу)(?!\p{L})/u;
const departEN = /^(?:(?:i|we) )?(?:go|walk|move|travel|approach|return|head|leave|run|step|ride|cross|enter|climb|follow|depart|set out|sail|board|descend|come back|make my way|hurry|rush|sneak|take the road)\b/u;
const departRU = /^(?:я |мы )?(?:иду|идем|пойду|пойдем|ухожу|уезжаю|возвращаюсь|отхожу|подхожу|выхожу|захожу|вхожу|перехожу|направляюсь|бегу|еду|спускаюсь|поднимаюсь|следую|плыву|отплываю|забираюсь|добираюсь|бреду|шагаю|приближаюсь|крадусь|двигаюсь|перебираюсь|выйду|вернусь|пройду|зайду|подойду)(?!\p{L})/u;
function declaresTravel(s: string) {
  return s.split(/[.,;!?]|\s(?:and|then|и|затем|потом) /u).some(part => {
    const action = part.trim().replace(/^(?:first|then|сначала|затем|потом) /u, "")
      .replace(/^(i |we |я |мы )?(?:quietly|quickly|slowly|сразу|тихо|быстро|медленно) /u, "$1");
    return departEN.test(action) || departRU.test(action);
  });
}
const stayEN = /\b(?:i (?:stay (?:here|put|where i am)|remain here|stand still)|(?:don't|do not|won't|refuse to|am not going to) (?:go|walk|move|leave|travel|follow|return|enter|board|cross)|without (?:moving|leaving))\b/u;
const stayRU = /(?<!\p{L})(?:остаюсь (?:тут|здесь|на месте)|не (?:двигаюсь|сдвигаюсь|ухожу|иду|пойду|хожу|отхожу|возвращаюсь|вхожу|отплываю|трогаюсь|перехожу|буду (?:идти|уходить|двигаться|возвращаться))|не сходя с места)(?!\p{L})/u;
const condition = /(?<!\p{L})(?:if|unless|если)(?!\p{L})/u;
const onSuccess = /(?:^|[.,;!]\s*)(?:only )?(?:if i (?:succeed|pass the check)|если (?:проверка успешна|я пройду проверку|получится|удастся))\s*,/u;
// In "take the quay watch" the noun is a duty. Look for an English action
// at the start of a clause or one with a player subject.
const wait = /(?:(?:^|[.,;!?]\s*|\b(?:i|we|then|and) )(?:wait|watch|listen|observe|stand guard)|(?<!\p{L})(?:жду|выжидаю|наблюдаю|караулю|слушаю|смотрю))(?!\p{L})/u;
const noTime = /(?<!\p{L})(?:without spending (?:any )?time|no time (?:passes|skip)|do not advance time|не тратя времени|не трачу время|не тратим время|без пропуска времени|не проматывай время)(?!\p{L})/u;
const noWait = /^(?:(?:i )?(?:do not|don't|won't) wait|(?:я )?не жду|без ожидания)[.!]?$/u;
const amountWords: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30,
  одну: 1, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, пятнадцать: 15, двадцать: 20, тридцать: 30,
};
const total = /(?<!\p{L})(?:in total|total|altogether|including (?:the )?(?:walk|journey|travel)|всего|в сумме|включая (?:дорогу|переход)|с учетом дороги)(?!\p{L})/u;
const limit = /(?<!\p{L})(?:at most|no more than|up to|не более|максимум|не дольше)(?!\p{L})/u;

function timeLimit(s: string) {
  const spans = [...s.matchAll(/(?<![\p{L}\d])([\p{L}\d]+) (?:minutes?|минут(?:а|ы|у)?)(?!\p{L})/gu)];
  if (spans.length !== 1 || /\?|\b(?:ago|later|hours?)\b|(?<!\p{L})(?:назад|через|час\p{L}*)(?!\p{L})/u.test(s)) return null;
  // Do not turn "twenty-five" into a five-minute limit or a range into a single number.
  if (/(?:twenty|thirty|forty|fifty|sixty|двадцать|тридцать|сорок|пятьдесят|шестьдесят|\d)[ –-]+$/u.test(s.slice(0, spans[0].index))) return null;
  const n = spans[0][1];
  const minutes = /^\d{1,5}$/u.test(n) ? Number(n) : amountWords[n];
  if (!Number.isSafeInteger(minutes)) return null;
  if (total.test(s)) return { minutes, inclusive: true };
  if (wait.test(s)) return { minutes, inclusive: false };
  if (limit.test(s) || /(?<!\p{L})(?:exactly|ровно)(?!\p{L})/u.test(s)) return { minutes, inclusive: true };
  return null;
}

/** A plainly declared, stationary wait can encounter a warning even when the
 * model omitted waiting=true. A mixed travel order still needs explicit timing. */
export function statedWait(ctx: Decision) {
  const s = literal(ctx).replace(spoken, " ").trim();
  return /^(?:(?:i |we )?wait|(?:я )?(?:выжидаю|жду))(?!\p{L})/u.test(s) && !declaresTravel(s);
}

/** A named waiver belongs to this decision only. Silence, quoted speech, time
 * skips, conditions and questions are not consent to miss a meeting. A short
 * title is allowed only when it identifies exactly one known appointment. */
export function waivedAppointment(ctx: Decision, titles: string[]): number {
  const line = literal(ctx);
  if (!line || /[?«"“]/u.test(line) || condition.test(line)) return -1;
  const match = /^(?:(?:i |we )?skip (?:the )?|(?:я |мы )?(?:пропускаю|пропускаем) )(.*?)(?:[.!]|,? (?:and (?:i |we )?wait|и (?:жду|ждем))(?=[ .!]|$)|$)/u.exec(line);
  const name = match?.[1].trim();
  if (!name || /^(?:время|день|ночь|time|today|tomorrow)$/u.test(name)) return -1;
  const matches = titles.flatMap((title, index) => {
    const key = title.normalize("NFC").toLowerCase().replaceAll("ё", "е").replaceAll("’", "'").replace(/\s+/gu, " ").trim();
    return key === name || (name.length >= 4 && key.startsWith(name + " ")) ? [index] : [];
  });
  return matches.length === 1 ? matches[0] : -1;
}

/** A request to skip routine time is still a wait for personal commitments. */
export function timeSkip(ctx: Decision) {
  return /(?:\b(?:skip (?:the )?(?:time|routine)|fast[- ]forward|pass the time)\b|(?<!\p{L})(?:пропуст(?:ить|им)|пропускаю|промотать|проматываю) (?:это )?время(?!\p{L}))/u.test(literal(ctx).replace(spoken, " "));
}

function appointmentNotice(receipts: readonly DmLoopReceipt[]): string | null {
  for (const r of receipts) {
    if (r.call.name !== "advance_time" || !r.result.ok) continue;
    const pause = r.result.value.pause;
    if (pause && typeof pause === "object" && !Array.isArray(pause) && typeof pause.appointment === "string")
      return pause.appointment;
  }
  return null;
}

function conditionalTravel(s: string) {
  if (!condition.test(s)) return false;
  return !s.split(/[.!;]/u).some(part => {
    // "I walk to the pier and ask if ..." already declares travel.
    const prefix = part.split(condition, 1)[0];
    return declaresTravel(prefix) && (!condition.test(part) || talk.test(prefix) || /\bask\b/u.test(prefix));
  });
}

// Walking to a post and watching for ten minutes can take more than ten in total.
// "Ten minutes including the walk" is one shared allowance across the whole operation.
export function guardTime(shadow: ShadowState, ctx: Decision, tool: string, minutes: number) {
  const line = literal(ctx);
  if (!minutes) return;
  if (appointmentNotice(ctx.receipts)) refuse("The player must choose what to do about this appointment first. Do not move or spend more time.");
  if (!line) return;
  const s = line.replace(spoken, " ").trim();
  const walking = declaresTravel(s);
  if (tool === "move_party") {
    if (!walking && (stayEN.test(line) || stayRU.test(line) || talk.test(s) || wait.test(s) || /^[«“"]/.test(line) || s.endsWith("?")))
      refuse("The player did not choose to travel. Keep the party here. Ask how to reach someone out of earshot.");
    if (conditionalTravel(s)) {
      // Never accept a secret check, a bystander's success, or a private note as the hero's permission.
      const last = ctx.checks.at(-1);
      if (!onSuccess.test(s) || !last?.success || last.visibility !== "player" || last.actorId !== shadow.hero().id)
        refuse("The player's travel condition is unresolved. Keep the current location and clarify the choice.");
    }
  }
  if (tool !== "move_party" && (noTime.test(line) || noWait.test(line))) refuse("The player explicitly ruled out waiting or spending extra time.");
  if ((tool !== "move_party" || !walking) && ctx.receipts.some(r => r.call.name === "advance_time" && r.result.ok && !!r.result.value.pause))
    refuse("A local event already stopped the wait. Leave unused minutes with the player.");
  const cap = timeLimit(s);
  if (!cap || (!cap.inclusive && tool === "move_party")) return;
  const travel = cap.inclusive ? 0 : ctx.receipts.reduce((sum, r) =>
    sum + (r.call.name === "move_party" && r.result.ok ? Number(r.result.value.minutes ?? 0) : 0), 0);
  const left = Math.max(0, cap.minutes - (shadow.minutesAdvanced - travel));
  if (left === 0) refuse("The player’s time allowance is exhausted. Do not spend any more minutes.");
  if (minutes > left) throw new ToolReject(`Player time limit: ${left} min remain${cap.inclusive ? " including travel" : " apart from travel"}. Retry only within that allowance.`);
}

const noPay = /(?<!\p{L})(?:(?:i )?(?:do not|don't|won't|refuse to|am not going to) (?:pay|buy|spend|purchase|tip|hand over (?:money|coin))|no payment|without paying|не (?:плачу|заплачу|оплачиваю|покупаю|куплю|трачу|отдаю денег|буду (?:платить|покупать|тратить)|предлагаю денег)|без оплаты)(?!\p{L})/u;
const priceOnly = /\b(?:how much|what(?:'s| is) the price|ask (?:about |for )?the price|wait for (?:a |the )?price)\b|(?<!\p{L})(?:сколько стоит|спрашиваю (?:о цене|цену)|назовут (?:сумму|цену))(?!\p{L})/u;
const paid = /\bi (?:pay|buy|purchase|hand over)\b|(?<!\p{L})(?:плачу|покупаю|оплачиваю)(?!\p{L})/u;
export function guardPayment(ctx: Decision) {
  const line = literal(ctx);
  if (noPay.test(line) || (priceOnly.test(line) && !paid.test(line.replace(spoken, " "))))
    refuse("The player has not agreed to pay. Quote the price or leave the deal open.");
}

const keep = /(?<!\p{L})(?:(?:don't|do not|won't|refuse to) (?:give|lend|hand|offer|sell|transfer|spend|consume|use|drink|eat|pledge)|without (?:giving|handing|lending|spending|using)|не (?:отдаю|отдам|даю|дарю|передаю|передам|продаю|одалживаю|использую|трачу|пью|ем|заложу|закладываю|буду (?:давать|отдавать|дарить|передавать|использовать))|оставляю (?:его |ее |это )?себе)(?!\p{L})/u;
const loan = /\bi (?:lend|loan)\b|(?<!\p{L})(?:одалживаю|даю на время|даю взаймы)(?!\p{L})/u;
export function guardItem(ctx: Decision, action: string, name: string) {
  const s = literal(ctx);
  if (!s) return;
  // In a mixed order ("keep the key, give her the rope"), restrict only the named object.
  const words = name.toLowerCase().replaceAll("ё", "е").match(/\p{L}{3,}/gu) ?? [];
  const named = (clause: string) => clause.match(/\p{L}{2,}/gu)?.some(token =>
    words.some(w => /^[а-я]+$/u.test(w) ? token.startsWith(w.replace(/[аяьйу]$/u, "")) : token === w));
  const mentions = s.split(/[.,;!?]| (?:but|а|но) /u).filter(named);
  const clauses = mentions.length ? mentions : [s];
  if (clauses.some(c => keep.test(c)) || mentions.some(c => /\bi keep (?!watch|an eye|looking)|(?<!\p{L})оставляю у себя /u.test(c)))
    refuse("Keep the player's item. Do not give it away or use it up.");
  if (action === "transfer" && clauses.some(c => loan.test(c)))
    throw new ToolReject("This is a temporary loan. Use item lend with the same itemRef and the borrower as ownerRef.");
}

const noJob = /\bi (?:decline|refuse|turn down|don't accept|do not accept) (?:any |the |this |a |new )*(?:job|contract|quest|offer|mission|work|assignment)s?\b|(?<!\p{L})(?:не (?:беру|принимаю|возьму) (?:нов\p{L}* )?(?:поручени\p{L}*|работ\p{L}*|задани\p{L}*|заказ\p{L}*)|отказываюсь от (?:работы|задания|поручения))(?!\p{L})/u;
const noPromise = /\b(?:i (?:don't|do not|won't|refuse to) (?:promise|commit|agree|swear)|no promises|i (?:promise|commit to) nothing)\b|(?<!\p{L})(?:не (?:обещаю|клянусь|обязуюсь|соглашаюсь)|обещаний не даю)(?!\p{L})/u;
const noDebt = /\b(?:no debts?|i (?:do not|don't|won't) (?:borrow|owe))\b|(?<!\p{L})(?:не беру в долг|не занимаю|ничего не должен|ничего не должна)(?!\p{L})/u;
export function guardCommitment(ctx: Decision, kind: string) {
  const s = literal(ctx);
  if ((kind === "quest" && noJob.test(s)) || (kind === "promise" && noPromise.test(s)) || (kind === "debt" && noDebt.test(s)))
    refuse("The player declined this commitment. A lead may remain a thread. Do not turn it into an obligation.");
}

/** Show a correction only when a refusal and the already streamed story conflict.
 * Never quote tool text, hidden claims or unconfirmed amounts. */
export function agencyNote(receipts: DmLoopReceipt[], text: string, ru: boolean) {
  const appointment = appointmentNotice(receipts);
  if (appointment) return appointment;
  const refused = new Set(receipts.filter(r => !r.result.ok && playerChoice(r.result.reason)).map(r => r.call.name));
  if (!refused.size) return null;
  const accepted = (name: string) => receipts.some(r => r.call.name === name && r.result.ok);
  const claims = text.toLowerCase().replaceAll("ё", "е").replace(spoken, " ");
  if (refused.has("move_party") && !accepted("move_party") &&
    /\byou (?:walk|return|leave|reach|go|arrive|travel|cross|enter|step|head)\b|(?<!\p{L})(?:ты |вы )?(?:возвращаешься|возвращаетесь|уходишь|уходите|идешь|приходишь|подходишь|входишь|добираешься)(?!\p{L})/u.test(claims))
    return ru ? "Герой остался на прежнем месте. Переход не состоялся." : "You stayed where you were. No travel took place.";
  if (refused.has("money") && !accepted("money") &&
    /\byou (?:pay|spend|buy)\b|(?<!\p{L})(?:платишь|покупаешь|тратишь)(?!\p{L})/u.test(claims))
    return ru ? "Оплата не состоялась." : "The payment did not go through.";
  return null;
}
