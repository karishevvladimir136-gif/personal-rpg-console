// A witnessed handoff follows a successful inventory mutation. Keep a private
// source on the actual participant's card. A receipt's reason is DM data and
// can contain a secret unknown even to the person who just accepted the item.
import type { Entity, Item } from "../../persistence/contracts.ts";
import type { ShadowState } from "./shadow.ts";
import type { TurnInput } from "../contracts.ts";
import { CHARACTER_MODEL_BOUNDS as B } from "../character-model.ts";

const normalized = (s: string) => s.toLowerCase().normalize("NFC").replaceAll("ё", "е").trim().replace(/\s+/gu, " ");
const unresponsive = /^(?:dead|unconscious|dying|asleep|incapacitated|м[её]ртв[аы]?|без сознания|при смерти|спит)$/iu;
const indirect = /(?<!\p{L})(?:secretly|unnoticed|steal|slip|plant|hide|pickpocket|mail|courier|without (?:telling|alerting)|while (?:asleep|sleeping)|незаметно|тайком|краду|прячу|подбрасываю|подкладываю|почт\p{L}*|курьер\p{L}*)(?!\p{L})/iu;

// A conservative grammar for one immediate utterance. Anything with another
// action, listener, aside or ambiguous name is left to explicit note_character.
function addressed(line: string, recipient: Entity, item: string, others: Entity[]) {
  const match = /^(?:(?:i\s+)?(?:give|gift|hand|pass|lend|return)|(?:я\s+)?(?:дарю|отдаю|передаю|вручаю|даю|возвращаю))\s+([\p{L}\p{N} '-]{1,200})[.:]\s*([«“"])([^«»"“”()[\]\n]{1,300})([»”"])[.!?]?$/iu.exec(line.trim());
  if (!match || !["«»", "“”", '""'].includes(match[2] + match[4])) return null;
  const quote = match[3].trim();
  if (!quote || /^(?:ooc|вне игры|out of game)(?!\p{L})/iu.test(quote)) return null;
  const thing = normalized(item);
  // Russian adjective and noun in the accusative, as in «медную чайку».
  const forms = [thing, thing.replace(/ая(?= |$)/gu, "ую").replace(/яя(?= |$)/gu, "юю").replace(/а$/u, "у").replace(/я$/u, "ю")];
  const words = normalized(match[1]);
  const matches = (name: string) => {
    const n = normalized(name);
    const dative = /[ая]$/u.test(n) ? n.slice(0, -1) + "е" : n.replace(/[ьй]$/u, "") + (/[ьй]$/u.test(n) ? "ю" : "у");
    return [n, dative].some(w => forms.some(f => ["", "my ", "the ", "a ", "мою ", "мой ", "свой ", "свою "]
      .some(article => words === w + " " + article + f || words === article + f + " to " + w || words === article + f + " " + w)));
  };
  return matches(recipient.name) && !others.some(e => e.id !== recipient.id && matches(e.name)) ? quote : null;
}

export function handoffMemory(shadow: ShadowState, input: TurnInput, prior: Item, next: Item,
  action: "transfer" | "lend" | "pledge" | "return", ru: boolean) {
  if (input.mode !== "game" || indirect.test(input.input.replace(/«[^»]*»|“[^”]*”|"[^"]*"/gu, " "))) return null;
  const sourceId = prior.detail?.holderId ?? prior.owner_entity_id;
  const targetId = next.detail?.holderId ?? next.owner_entity_id;
  if (!sourceId || !targetId || sourceId === targetId) return null;
  const source = shadow.entity(sourceId), target = shadow.entity(targetId);
  if (!source || !target || (source.kind !== "player" && target.kind !== "player")) return null;
  if (source.hp === 0 || target.hp === 0 || source.conditions.some(c => unresponsive.test(c)) ||
      target.conditions.some(c => unresponsive.test(c))) return null;
  const witness = source.kind === "player" ? target : source;
  if ((witness.kind !== "npc" && witness.kind !== "companion") || shadow.isPlayerCharacter(witness) ||
      !shadow.isPresent(witness.id)) return null;
  // Moving property off an NPC is not evidence they saw it, particularly in
  // combat. Loans and returns identify the lender/holder explicitly.
  if (action === "transfer" && witness === source) return null;
  const words = witness === target && !shadow.company &&
    !target.conditions.some(c => /^(?:deaf|deafened|глух[а-я]*|оглох[а-я]*)$/iu.test(c))
      ? addressed(input.input, target, prior.name, shadow.snapshot.entities) : null;
  if (!words && witness.conditions.some(c => /^(?:blind|blinded|слеп[а-я]*|ослеп[а-я]*)$/iu.test(c))) return null;
  const gift = action === "transfer" && /^(?:(?:я\s+)?дарю|(?:i\s+)?gift)\s/iu.test(input.input.trim());
  const label = ru
    ? { transfer: gift ? "Подарок" : "Передача", lend: "Во временное пользование", pledge: "Залог", return: "Возврат владельцу" }[action]
    : { transfer: gift ? "Gift" : "Handoff", lend: "Loan", pledge: "Pledge", return: "Returned to owner" }[action];
  const terms = (action === "lend" || action === "pledge") && next.detail?.condition;
  const fact = label + " · " + prior.name + " · " + source.name + " → " + target.name + ".";
  const detail = words ? " " + source.name + (ru ? " говорит «" + words + "»" : " says “" + words + "”") : terms ? " " + terms : "";
  // Never truncate an utterance into a different claim.
  const complete = fact.length + detail.length <= B.longText;
  if (fact.length > B.longText || prior.name.length > B.cue) return null;
  return { actorRef: witness.id, episodes: [{ via: words && complete ? "heard" : "seen", meaning: complete ? fact + detail : fact, cue: prior.name }] };
}
