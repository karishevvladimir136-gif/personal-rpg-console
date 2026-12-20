import { ebbKey, ebbWorld } from "./ebb-key.ts";
import { ebbInvitation, ebbParty } from "./ebb-party.ts";
import type { BootstrapTicket } from "./bootstrap-service.ts";
import type { CreationInput, OpeningProposal } from "./bootstrap-contracts.ts";
import { normalizeHeroDraft } from "./hero-draft.ts";

// Reserved like any other draft and always reviewed before committing. Only the unedited
// templates qualify. The model remains available for ordinary worlds and custom drafts.
export function ebbDraft(ticket: BootstrapTicket) {
  const lang = ticket.context.language;
  if (lang !== "ru" && lang !== "en") return null;
  if (!ebbWorld(ticket.world, lang)) return null;
  const offer = ebbKey[lang], ru = lang === "ru";
  const usage = { model: ticket.profile.modelId, calls: 0, latencyMs: 0, inputTokens: 0, outputTokens: 0 };
  if (ticket.kind === "creation") {
    const input = ticket.input as CreationInput;
    if (input.name !== offer.name || input.description !== offer.description || input.language !== lang) return null;
    const output = normalizeHeroDraft({
      role: ru ? "Воин" : "Fighter", level: 3, hp: 28, armorClass: 18, proficiencyBonus: 2,
      attributes: { strength: 16, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 13, charisma: 10 },
      skills: ru ? ["Атлетика +5", "Восприятие +3"] : ["Athletics +5", "Perception +3"],
      saves: ru ? ["Сила +5", "Телосложение +4"] : ["Strength +5", "Constitution +4"],
      attacks: [ru ? "Длинный меч +5, 1к8+3 рубящий" : "Longsword +5, 1d8+3 slashing"],
      features: ru ? ["Второе дыхание 1к10+3", "Всплеск действий"] : ["Second Wind 1d10+3", "Action Surge"],
      limitations: [ru ? "Не владеет магией" : "Cannot cast spells"],
      counters: [{ key: "second_wind", label: ru ? "Второе дыхание" : "Second Wind", value: 1, max: 1 },
        { key: "action_surge", label: ru ? "Всплеск действий" : "Action Surge", value: 1, max: 1 }],
      items: [
        { name: ru ? "Длинный меч" : "Longsword", kind: "weapon", damage: "1d8+3", slot: "hand" },
        { name: ru ? "Щит" : "Shield", kind: "shield", slot: "offhand" },
        { name: ru ? "Кольчуга" : "Chain mail", kind: "armor", slot: "body" },
        { name: ru ? "Пеньковая верёвка, 50 футов" : "Hemp rope, 50 feet", kind: "gear" },
        { name: ru ? "Факел" : "Torch", kind: "gear", quantity: 3 },
      ], money: [{ code: "gp", amount: 8 }],
    }, input);
    return { output, usage };
  }
  if (ebbInvitation((ticket.context.adventure as { premise?: unknown } | null)?.premise) !== lang) return null;
  const actors = ebbParty(lang).map(p => ({
    name: p.name, description: p.description, capabilities: [p.sheet.role, ...p.sheet.skills], limitations: [],
  }));
  const output: OpeningProposal = {
    schemaVersion: 1, location: { name: offer.place, description: offer.premise },
    situation: offer.premise, narration: offer.narration, actors, questions: [],
  };
  return { output, usage };
}
