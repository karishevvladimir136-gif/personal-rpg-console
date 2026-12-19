// A single private reconciliation question. These cues can request a review, never apply an effect.
// Require both the player's declaration and the DM's confirmation before asking about a handoff.
import type { DmLoopReceipt } from "./contracts.ts";
import type { ShadowState } from "./shadow.ts";

const words = (s: string): string[] => s.normalize("NFC").toLowerCase().replaceAll("ё", "е").match(/[\p{L}\p{N}]+/gu) ?? [];
const give = /^(?:give|gift|hand|pass|lend|offer|дарю|передаю|отдаю|даю|вручаю|протягиваю|сую)$/u;
const passed = /^(?:hands?|passes|gives?|lends?|takes?|accepts?|handed|passed|gave|took|accepted|вручает|передает|отдает|дает|сует|вкладывает|берет|взял[аи]?|принимает|получает|передал[аи]?|отдал[аи]?|вручил[аи]?)$/u;
const uncertain = /^(?:no|not|never|don|doesn|didn|won|would|could|can|will|might|if|unless|refuse[sd]?|decline[sd]?|reject(?:ed|s)?|try|tries|не|нет|если|бы|может|могу|хочу|попробую|пыталась|пытается|отказ\p{L}*|отказыв\p{L}*)$/u;
const clauses = (s: string, verbs: RegExp) => s.split(/[.!;\n]/u).filter(t => !t.includes("?")).map(words)
  .filter(w => w.some((x, i) => verbs.test(x) && !(/^hands?$/u.test(x) && /^(?:my|his|her|your|their|its|the|a|left|right|other)$/u.test(w[i - 1] ?? "")))
    && !w.some(x => uncertain.test(x)));
const inflections = (name: string) => {
  const n = words(name)[0];
  if (!n || n.length < 3) return [];
  if (!/^[а-я]+$/u.test(n)) return [n];
  return [n, n.replace(/[йьая]$/u, "") + (/[йь]$/u.test(n) ? "ю" : /[ая]$/u.test(n) ? "е" : "у")];
};
export function handoffCandidate(input: string, text: string, items: string[], people: string[]) {
  const actions = clauses(input, give);
  if (!actions.length) return null;
  const events = clauses(text, passed);
  for (const action of actions) for (const event of events) {
    const named = (w: string) => action.includes(w) && event.includes(w);
    const possible = items.filter(name => words(name).some(w => w.length >= 3 && !/^(?:the|old|new|для|под|при)$/u.test(w) && named(w)));
    const present = people.filter(name => {
      const forms = inflections(name);
      return forms.some(w => action.includes(w)) && forms.some(w => event.includes(w));
    });
    if (possible.length === 1 && present.length === 1) return { item: possible[0], recipient: present[0] };
  }
  return null;
}

// An incidental loan can vanish between prose and inventory. Only ask for a
// bookkeeping check when both sides describe the exchange. No inferred item,
// lender, terms, action or charge is applied by this cue.
const borrows = /^(?:borrow|borrowing|одалживаю|беру|прошу)$/u;
const lends = /^(?:lends?|lent|loans?|loaned|hands?|handed|brings?|brought|одалживает|одолжил[аи]?|дает|дал[аи]?|передает|вручает|вкладывает|протягивает|приносит|принес[лаи]*)$/u;
const loanSubject = (w: string) => w.replace(/(?:ами|ями|ем|ом|ой|ую|а|я|е|у|ю|о)$/u, "");
export function loanCandidate(input: string, text: string) {
  const targets = clauses(input, borrows).flatMap(words => {
    const verb = words.findIndex(w => borrows.test(w));
    // An incidental tool in a larger action, e.g. “using the lamp I borrow”.
    if (verb >= 2 && /^котор/u.test(words[verb - 1]) && words[verb + 1] === "у")
      return [words[verb - 2]];
    if (verb >= 2 && words[verb - 1] === "i" && words[verb] === "borrow" && !words[verb + 1])
      return [words[verb - 2]];
    if (!words.some(x => /^(?:borrow|borrowing|одалживаю|взаймы|ненадолго|временно)$/u.test(x))
      && !/(?:^| )на (?:время|минут\p{L}*|секунд\p{L}*)(?: |$)/u.test(words.join(" "))) return [];
    const object = words.slice(verb + 1);
    const end = object.findIndex(w => /^(?:from|for|to|and|на|для|и|взаймы|временно|ненадолго)$/u.test(w));
    return object.slice(0, end < 0 ? object.length : end).slice(-1);
  }).map(loanSubject).filter(w => w.length >= 3);
  return targets.length > 0 && clauses(text, lends).some(event => event.some(w => targets.includes(loanSubject(w))));
}

export const REVIEW = "[turn-review]";
export const ATTACK_REF = "[attack-reference]";

// A hero's failed target lookup cannot prove an outcome. Never ask to roll again if any hero attack
// already resolved. Scope the prompt to the current decision and avoid surfacing NPC-only errors.
function missingTarget(shadow: ShadowState, receipts: DmLoopReceipt[]): string | null {
  let pending: string | null = null;
  for (const { call, result } of receipts) {
    const a = call.arguments;
    if (!(call.name === "roll" && a.kind === "attack" || call.name === "combat" && a.action === "attack")) continue;
    if (!result.ok && !result.hint?.startsWith(ATTACK_REF)) continue;
    try { if (shadow.resolve(a.actorRef, ["entities"], "actorRef").id !== shadow.hero().id) continue; } catch { continue; }
    if (result.ok) return null;
    pending = result.hint;
  }
  return pending;
}
export function missingAttackNote(shadow: ShadowState, receipts: DmLoopReceipt[], ru: boolean): string | null {
  if (!missingTarget(shadow, receipts)) return null;
  return ru ? "Атака героя не разрешена. Цель не найдена, броска не было." : "Hero attack unresolved. The target was not found and no attack was rolled.";
}

// A move clears the departure roster. Only ask about a whole sentence
// placing someone in the new scene. Never turn a mention into a write.
const hereRu = /^(\p{L}{3,}) (?:сидит|стоит|ждет) (?:здесь|рядом|за столом|у (?:двери|окна|стола|стойки)|перед тобой)(?: спиной к двери)?$/u;
const hereEn = /^(\p{L}{3,}) (?:sits|stands|waits|is sitting|is standing|is waiting) (?:here|beside you|in front of you|(?:at|by) the (?:table|desk|door|window|counter))(?: with (?:her|his|their) back to the door)?$/u;
const departure = /^(?:ушел|ушла|ушли|выш(?:ел|ла|ли)|уходит|уходишь|выходит|выходишь|исчезает|удаляется|уехал[аи]?|left|leaves|leave|departed|departs|exits|vanishes|gone|away|exited|vanished|disappears|disappeared)$/u;
const indirect = /^(?:вспоминаешь|представляешь|снилось|показалось|кажется|будто|далеко|вдали|фото\p{L}*|снимке|записи|экране|письме|meanwhile|elsewhere|remember|imagine|perhaps|maybe|photo\p{L}*|screen|recording|letter)$/u;

function arrivalReview(shadow: ShadowState, text: string, receipts: DmLoopReceipt[], ru: boolean) {
  const destinations = receipts.flatMap(r => r.call.name === "move_party" && r.result.ok ? [r.result.value.placeId] : []);
  if (destinations.length !== 1 || !destinations[0] || destinations[0] !== shadow.snapshot.publicState.current_location_id) return null;
  const prose = text.normalize("NFC").toLowerCase().replaceAll("ё", "е")
    .replace(/«[^»]*»|“[^”]*”|"[^"]*"|‘[^’]*’|'[^']*'/gu, "…");
  if (words(prose).some(w => departure.test(w) || indirect.test(w))) return null;
  const names = new Set<string>();
  for (const line of prose.split("\n")) {
    if (/^\s*[-—–>]|[«»“”„"‘’']/u.test(line)) continue;
    for (const sentence of line.split(/[.!](?:\s+|$)/u)) {
      const match = hereRu.exec(sentence.trim()) ?? hereEn.exec(sentence.trim());
      if (match) names.add(match[1]);
    }
  }
  if (names.size !== 1) return null;
  const matches = shadow.snapshot.entities.filter(e => e.campaign_id === shadow.campaignId && names.has(words(e.name)[0]));
  if (matches.length !== 1) return null;
  const actor = matches[0];
  if (words(actor.name).length !== 1 || actor.kind !== "npc" || shadow.isPresent(actor.id) || shadow.createdIds.has(actor.id) ||
    (actor.hp !== null && actor.hp <= 0 && actor.max_hp !== null) ||
    receipts.some(r => r.call.name === "upsert_character" && r.result.ok && r.result.value.id === actor.id && r.result.value.present === false)) return null;
  const request = JSON.stringify({ ref: actor.id, present: true });
  return REVIEW + (ru
    ? " Проверь, здесь ли " + actor.name + " после прибытия. Только если персонаж действительно здесь, запиши upsert_character " + request + ". Иначе ничего не меняй. Затем finish_turn без повтора рассказа."
    : " Check whether " + actor.name + " is here after arrival. Only if actually present, record upsert_character " + request + ". Otherwise change nothing. Then finish_turn without repeating the scene.");
}

export function reviewBeforeFinish(shadow: ShadowState, input: string, text: string, receipts: DmLoopReceipt[], ru: boolean) {
  if (!text || receipts.some(r => r.call.name === "finish_turn" && !r.result.ok && r.result.reason.startsWith(REVIEW))) return null;
  if (words(input).some(w => give.test(w))) {
    const hero = shadow.hero();
    const items = shadow.snapshot.items.filter(i => i.owner_entity_id === hero.id && i.quantity > 0 && !i.detail?.holderId);
    const people = shadow.snapshot.entities.filter(e => e.campaign_id === shadow.campaignId && e.id !== hero.id && e.kind !== "faction" && shadow.isPresent(e.id));
    const found = handoffCandidate(input, text, items.map(i => i.name), people.map(p => p.name));
    if (found && !receipts.some(r => r.call.name === "item" && r.result.ok && r.result.value.name === found.item &&
      ["lend", "transfer", "pledge"].includes(String(r.call.arguments.action)))) {
      const pair = JSON.stringify(found);
      return ru ? REVIEW + " Проверь передачу вещи " + pair + ". Если она состоялась, запиши item transfer или временное item lend с itemRef и ownerRef. Если нет, оставь как есть. Затем finish_turn без повтора рассказа."
        : REVIEW + " Check the handoff " + pair + ". If it happened, use item transfer or a temporary item lend with itemRef and ownerRef. Otherwise change nothing. Then finish_turn without repeating the scene.";
    }
  }
  if (loanCandidate(input, text) && !receipts.some(r => r.call.name === "item" && r.result.ok && r.call.arguments.action === "lend")) {
    return ru ? REVIEW + " Проверь, дали ли вещь во временное пользование. Если герой её взял, найди её у владельца (item create только если её нет), запиши item lend с условием возврата. При фактическом возврате запиши transfer владельцу. Иначе ничего не меняй. Заверши ход без повтора рассказа."
      : REVIEW + " Check the temporary loan. If accepted, find the lender's item (item create only if missing), record item lend with return terms, and transfer it back only on actual return. Otherwise change nothing. Close without repeating the scene.";
  }
  const badTarget = missingTarget(shadow, receipts);
  if (badTarget && shadow.runtime.encounters.some(e => e.status === "active") &&
    !receipts.some(r => r.result.ok && r.call.name === "combat" && ["reaction", "end", "next_turn"].includes(String(r.call.arguments.action)))) {
    return REVIEW + " " + badTarget + " Resolve only the failed attack if still legal. Keep an uncertain target open. Do not narrate an unrolled hit.";
  }
  if (!shadow.runtime.encounters.some(e => e.status === "active")) return arrivalReview(shadow, text, receipts, ru);
  // Only an explicit approach and a rejected attack with a measured route warrant a movement question.
  if (!/(?:^|[^\p{L}])(?:i (?:move|step|dash|charge|advance|close|rush)|приближаюсь|сближаюсь|подхожу|бегу|рывком|делаю шаг)(?!\p{L})/iu.test(input)) return null;
  const hero = shadow.hero();
  let moved = false;
  for (let i = receipts.length - 1; i >= 0; i--) {
    const { call, result } = receipts[i], a = call.arguments;
    if (result.ok && call.name === "combat" && ["start", "end", "reaction", "next_turn"].includes(String(a.action))) break;
    if (call.name !== "combat" && call.name !== "roll") continue;
    try { if (shadow.resolve(a.actorRef, ["entities"], "actorRef").id !== hero.id) continue; } catch { continue; }
    if (result.ok && (a.action === "attack" || a.kind === "attack")) break;
    if (result.ok && a.action === "move") {
      if (result.value.actionAvailable !== true || !result.value.guidance) break;
      moved = true;
    }
    if (!result.ok && result.hint?.includes('combat {"action":"move"')) {
      if (moved) return REVIEW + (ru
        ? " Перемещение не потратило действие. Проверь текущую дистанцию. Разреши заявленный удар один раз, если он возможен. Не двигай героя повторно."
        : " The approach spent movement only. Check the new distance. Resolve the declared attack once if now legal. Do not move again or skip a reaction.");
      return REVIEW + " " + result.reason + " " + result.hint + " The declared approach has no move receipt. Respect any obstacle or player choice. Do not invent a new round.";
    }
  }
  return null;
}

export const HP_CONFLICT = "No manual HP loss for that attack on ";
// A rejected damage write is private. Only surface the hero's own final public HP, once,
// without leaking a foe, a hidden roll, an attempted amount or raw provider text.
export function confirmedHeroHp(shadow: ShadowState, receipts: DmLoopReceipt[], ru: boolean): string | null {
  for (const r of receipts) {
    if (r.call.name !== "resource" || r.result.ok || !r.result.reason.startsWith(HP_CONFLICT)) continue;
    const hero = shadow.hero();
    if (hero.hp == null || hero.max_hp == null) continue;
    try { if (shadow.resolve(r.call.arguments.actorRef, ["entities"], "actorRef").id !== hero.id) continue; } catch { continue; }
    return ru ? `Здоровье героя в конце хода: ${hero.hp}/${hero.max_hp}.` : `Hero HP at the end of the turn: ${hero.hp}/${hero.max_hp}.`;
  }
  return null;
}
