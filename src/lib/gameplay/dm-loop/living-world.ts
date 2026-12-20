// A private decision aid. Only the DM can commit an action or a change of mind.
// The clock and plan receipts still own resolution, including when the party is away.
import type { CharacterModel } from "../character-model.ts";
import type { TurnInput } from "../contracts.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import { nameLookup } from "./diet/presence.ts";
import { parseDmOptions } from "./options.ts";
import { allPlans } from "./plans.ts";
import { directSpeaker, personalMatch } from "./speaker-view.ts";
import { estimateTokens } from "./tokens.ts";

// These are opportunities to consider a choice, never authorization for an action.
const opening = /(?:^| )(?:offer|invite|propose|bargain|refuse|challenge|promise|demand|trust|reveal|предлагаю|приглашаю|отказываюсь|обещаю|требую|доверяю|торгуюсь|раскрываю)(?: |$)/u;
const yieldFloor = /(?:^| )(?:let (?:her|him|them) (?:choose|decide|speak)|wait to see (?:what|whether)|give (?:her|him|them) (?:the floor|a choice)|даю (?:ей|ему|им) (?:слово|решить|выбрать)|уступаю слово|на что (?:она|он|они) реш\p{L}*|жду (?:ее|его|их) решени\p{L}*)(?: |$)/u;
const unavailable = /^(?:dead|unconscious|dying|incapacitated|м[её]ртв(?:а|ый|ая)?|без сознания|при смерти|недееспособ\p{L}*)$/iu;

export function livingWorldCue(source: RuntimeSource, input: TurnInput, models: ReadonlyMap<string, CharacterModel>, ru: boolean): string {
  const { snapshot, runtime } = source;
  const config = runtime.configuration;
  if (!config || !models.size || input.mode !== "game" || input.mechanic || input.companionId ||
      input.campaignId !== snapshot.campaign.id || source.astraResponseMode === "public-unified" ||
      parseDmOptions(source.dmOptions).pureSimulation || runtime.encounters.some(e => e.status !== "ended")) return "";

  const focus = directSpeaker(source, input);
  // An unresolved or ambiguous direct address is no invitation for another speaker.
  if (!focus && /^\s*[«“"—–-]?\s*[\p{L}-]+(?:\s+\p{Lu}[\p{L}-]*)?\s*[,!?]/u.test(input.input)) return "";
  const words = input.input.normalize("NFC").toLowerCase().replaceAll("ё", "е").replace(/[^\p{L}]+/gu, " ").trim();
  const choice = yieldFloor.test(words);
  const offer = opening.test(words);
  const named = nameLookup(input.input);
  const someoneNamed = snapshot.entities.some(e => e.campaign_id === input.campaignId &&
    (e.kind === "npc" || e.kind === "companion") && named(e.name));
  const plans = allPlans(source.privateState).filter(p => p.status === "open" && p.setAtWorldMinutes <= runtime.worldMinutes &&
    p.setAtWorldMinutes < p.dueWorldMinutes && p.goal.trim());
  const players = snapshot.entities.filter(e => e.campaign_id === input.campaignId && config.controlledEntityIds.includes(e.id));
  const candidates = snapshot.entities.flatMap(actor => {
    if (actor.campaign_id !== input.campaignId || actor.public_profile?.unmet || (actor.kind !== "npc" && actor.kind !== "companion") ||
        !config.presentEntityIds.includes(actor.id) || config.controlledEntityIds.includes(actor.id) ||
        (actor.hp !== null && actor.hp <= 0) || actor.conditions.some(c => unavailable.test(c.trim()))) return [];
    const namedHere = named(actor.name);
    if (focus ? focus !== actor.id : (someoneNamed && !namedHere) || actor.kind === "companion") return [];
    const model = models.get(actor.id);
    if (!model || model.actorId !== actor.id) return [];
    const { current, identity } = model;
    const plan = plans.find(p => p.actorId === actor.id);
    const aim = current.goal || plan?.goal || current.obligation || identity.wants[0];
    if (!aim) return [];
    const match = personalMatch(model, input.input, actor.name);
    const grounded = match.score >= (focus ? 1 : 2);
    const due = !!plan && plan.dueWorldMinutes <= runtime.worldMinutes;
    // An ordinary line, the passage of turns or mere proximity cannot force a scene.
    if (!choice && !offer && !grounded && !(due && namedHere)) return [];
    const relationship = players.length === 1 && players[0].kind === "player"
      ? model.relationships.find(r => r.actorId === players[0].id) : undefined;
    const stake = current.obligation && current.obligation !== aim ? { duty: current.obligation }
      : identity.boundaries[0] ? { boundary: identity.boundaries[0] }
      : identity.loyalties[0] ? { loyalty: identity.loyalties[0] } : {};
    const detail = { who: actor.name, aim, ...stake, trustInPlayer: relationship?.trust,
      ...(grounded && match.belief ? { belief: [match.belief.via ?? "unspecified", match.belief.confidence] } : {}),
      ...(plan ? { plan: due ? "due" : "pending" } : {}) };
    const score = Number(namedHere) * 8 + Number(grounded) * 4 + Number(due) * 2 + Number(current.stress === "acute");
    return [{ score, detail }];
  }).sort((a, b) => b.score - a.score);
  if (!candidates.length || candidates[0].score === candidates[1]?.score) return "";

  const { detail } = candidates[0];
  const question = detail.plan === "due"
    ? (ru ? "Что ещё выполнимо? Срок не гарантирует успех." : "What is still feasible? A deadline cannot guarantee success.")
    : detail.belief?.includes("tentative")
    ? (ru ? "Как поступить при сомнениях? Догадка может быть ошибочной." : "How would they act in doubt? Their belief could be wrong.")
    : offer
    ? (ru ? "Что стоит согласие? Возможны отказ или свои условия." : "What would agreement cost? They can refuse or set terms.")
    : (ru ? "Что персонаж сделает по своей воле? Может и промолчать." : "What would they do of their own accord? Silence can fit.");
  const prompt = ru
    ? "Только для ведущего. Учитывай лишь знания этого персонажа. Покажи лишь наблюдаемое. Будущий шаг запиши как план. Решение за игроком."
    : "Private. Use only this person's knowledge. Show only what is observable. Record any future step as a plan. Leave the player's choice open.";
  const text = prompt + " " + question + "\n" + JSON.stringify(detail);
  // Never drop a qualifier or turn a clipped negation into a motive.
  return estimateTokens(text) <= 165 ? text : "";
}
