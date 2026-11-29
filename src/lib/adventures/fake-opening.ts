// PLAY_PACKAGE_1 decision 2: the sandbox stand-in's first scene (see adventure-bootstrap.ts). Pure, no provider.
import type { BootstrapTicket } from "./bootstrap-service.ts";
import type { OpeningProposal } from "./bootstrap-contracts.ts";
import type { ProviderResult } from "../gameplay/server-contracts.ts";
import { parseOpeningProposal } from "./bootstrap-validation.ts";

/** PLAY_PACKAGE_1 decision 2: the sandbox stand-in (`RPG_DM_FAKE_MODEL=1`, dev server only — the same switch as
 * `createDmModel`) writes the wizard's first scene too, so `--fake` finishes a campaign with no key. A plain public
 * opening from the context the real DM gets: the hero at a named place in the world, no new people, no questions. */
export function fakeOpeningProposal(ticket: Pick<BootstrapTicket, "context" | "profile">): ProviderResult<OpeningProposal> {
  const context = (ticket.context ?? {}) as { language?: unknown; world?: { title?: unknown }; protagonist?: { name?: unknown } };
  const ru = context.language === "ru";
  const text = (value: unknown, fallback: string) => typeof value === "string" && value.trim() ? value.trim().slice(0, 120) : fallback;
  const hero = text(context.protagonist?.name, ru ? "Герой" : "The hero");
  const world = text(context.world?.title, ru ? "этот мир" : "this world");
  const output = parseOpeningProposal(ru ? {
    schemaVersion: 1,
    location: { name: "Перекрёсток у старой дороги", description: `Тихий перекрёсток в мире «${world}»: указатель, колодец, дорога в обе стороны.` },
    situation: `${hero} стоит на перекрёстке; день только начинается, и ничто пока не решено.`,
    narration: `${hero} стоит у старого указателя. Это заглушка ведущего из песочницы: сцену написала не модель, но игра, броски и записи работают по-настоящему. Куда ты пойдёшь?`,
    actors: [], questions: [],
  } : {
    schemaVersion: 1,
    location: { name: "The crossroads by the old road", description: `A quiet crossroads in ${world}: a signpost, a well, a road running both ways.` },
    situation: `${hero} stands at the crossroads; the day is young and nothing is decided yet.`,
    narration: `${hero} stands by the old signpost. This is the sandbox stand-in game master: no model wrote this scene, but the game, the dice and the records all work for real. Where do you go?`,
    actors: [], questions: [],
  }, ticket.context);
  return { output, usage: { model: ticket.profile.modelId, inputTokens: 0, outputTokens: 0, calls: 0, latencyMs: 0 } };
}
