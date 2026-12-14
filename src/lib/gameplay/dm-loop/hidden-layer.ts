// Fix run after session 2, B1 (key finding 2, items 82, 84): the campaign's hidden layer. Campaign creation forbade a
// hidden explanation and nothing gave the DM one, so a strong improviser told an honest, mundane story with no mystery.
// Before the first session (and once for an existing campaign that has none) a private call — the DM's prep — writes
// the bigger truth behind the first case, the factions' hidden aims, 5–10 secrets not tied to places, two or three
// clocks and one wondrous thread into the private notes under a reserved key the budgets never drop. Grounded in the
// world, the canon, the owner's own «Тайны» and what has happened in play; never shown to the player (the owner sees it
// only after opting in). The session digest keeps it current. This module is the pure part: the request, the parse.
import { shiftPrep } from "./second-shift-prep.ts";
import { ROUTES_KEY, adventureDraft, adventureOf, bindRoutes, evidenceOf, readyAdventure, routeAsk, shownVillainClues, type Adventure } from "./adventure.ts";
import type { TurnInput } from "../contracts.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import type { DmEffort } from "../../model-runtime/dm-models.ts";
import type { DmMessage, DmSystemBlock } from "../../server/dm/model/contracts.ts";
import { buildDmLoopContext, estimateTokens } from "./context.ts";
import { HIDDEN_LAYER_KEY, ownerSecretsText, ownerWishesText } from "./private-notes.ts";
import { boundInnerVoice, innerVoiceWrites, INNER_VOICES_PER_CALL, peopleWithoutVoice } from "./inner-voice.ts";
import { ACT_PLAN_KEY, ERRAND_OFFERED_KEY, actPlanOf, parseActPlan, serializeActPlan, type ActPlan } from "./clock.ts";
import { ARC_KEY, TRUTH_KEY, VILLAIN_KEY, arcEndOf, arcStateOf, campaignTruthOf, firstArc, gameTurns, leastServedHook, nextArc, parseArcPrep, parseVillain, pepperClue, serializeArc, serializeVillain, villainOf,
  type ArcPrep, type Villain } from "./arcs.ts";
import { frontFact, frontMovesText, frontsOf, parsePrepFronts, type Front } from "./fronts.ts";
import { HIDDEN_LAYER_KEY as LAYER_KEY, hiddenLayerOf as layerOf, privateNotes } from "./private-notes.ts";
import { COMPANY_LINES_HEADER, companyOn } from "./company.ts";
import { FLOATING_SECRETS_PER_SESSION, SEED_ROWS_MAX, changedSeedFacts, currentRegion, drawSeedTable, fillSeeds, leaveRegion, mergeSeedTable, parsePrepPlaces, parseSeedFill, returnedSeeds, seedFillAsk, seedKey, seedTableOf,
  type Dice, type PrepPlace, type SeedDistribution, type SeedRow } from "./seeds.ts";

export * from "./seeds.ts";

export { HIDDEN_LAYER_KEY, hiddenLayerOf, ownerSecretsText, ownerWishesText } from "./private-notes.ts";
/** Findings S3 §7 (the owner's decision): the dose of the DM's own notes — 24 000 characters (it was 6 000); state carries
 * across sessions by text, raw and in volume. The SQL cap of this one note follows (migration 202610230611). */
export const HIDDEN_LAYER_MAX_CHARS = 24_000;

const PREP_INSTRUCTIONS = `Your own prep before the next session. This campaign has no hidden layer yet, and it is yours to write. It is your private truth of the campaign — the player never sees it — written in the first person, as your own notes (what I know is really going on, what I have decided each power is after, what I keep back and why), not a summary written about the game from outside. Ground it in the world, the canon, the owner's secrets (when given: build on them, never contradict them) and everything that has happened in play (never contradict an established fact or a person's model). Answer with one JSON object, every text in the campaign language (the server reads only the JSON):
{
  "truth": "the bigger truth behind the visible case — what is really going on, who is behind it and why; 3–6 sentences. Larger than the case; no single person knows all of it",
  "factions": [ { "name": "a faction or power already in the world or implied by it", "hiddenAim": "what it really wants and is doing about it" } ],
  "secrets": [ "5–10 FLOATING secrets, not tied to a place: each a fact the hero can learn from people, documents or signs, wherever they go" ],
  "region": "the name of the region the adventure opens in, a few words",
  "hooks": [ "the hero's own hooks, two to four, a few words each — what in the backstory the hero would bite every time (a person sworn to, a debt, a loss, a name); for a company, each character's" ],
  "places": [ { "name": "a place of the region — every place already on record, by its exact name, and the ones you add: 12 to 20 in all (houses, farms, a mill, a ford, ruins, a shrine, a camp, the road between)", "job": "one line: what this place does for the hero's story; «nothing — a place that is a place» is a valid job", "hook": "the hero's hook this place could speak to, as written in hooks, or null" } ],
  "clocks": [ { "key": "lowercase_key", "label": "what is advancing off screen", "segments": 6, "trigger": "what lands when it fills" } ],
  "fronts": [ { "key": "lowercase_key", "threat": "a danger of the campaign in one line — a faction's move, a creeping harm, a rival, a debt coming due", "impendingDoom": "what happens if nobody acts", "segments": 6, "minutesPerSegment": null, "grimPortents": [ "3–4 steps toward the doom, in order, each a VISIBLE SIGN in the world the hero could see or hear of — never an explanation" ], "people": [ "the one to three named people behind it" ] } ],
  "villain": { "name": "the campaign's one villain", "archetype": "schemer | tyrant | sophisticate | misguided fool | monster", "selfView": "how the villain honestly sees themself — not all villains think they are villains", "network": [ { "name": "two or three named people who work for or with them", "role": "what each does" } ], "reveal": { "truth": "who the villain really is and what they did — the long reveal", "clues": [ "3–4 clues to it, to be peppered one an arc across the campaign" ] } },
  "forHook": "the hero's hook (from hooks) this first arc is for",
  "wonder": { "thing": "magic with a history the hero can meet — an item with a strange sign, a ritual mark, a cipher, an old seal where it should not be", "history": "where it really comes from", "question": "the open question it leaves" },
  "clues": [ "three distinct observable clues to the same essential inference. Leave locations open until the table draws the places" ],
  "reward": "a useful reward tied to a risk or an ingenious solution, grounded in the setting",
  "voices": [ { "name": "a companion, or a named person of the set-up, the records or this layer who will recur — the name exactly as it is written there", "inner": "that person in their own first-person words, three or four lines under 80 words, in the campaign language: what I want, what I fear, what I know and what I hide, how I talk" } ],
  "length": { "hours": <the hours of play the owner's premise or wishes describe for this adventure: about 7 when they describe one adventure with a setup, a middle and an end; null when they give the campaign no length>, "turns": <about ten turns an hour> },
  "errand": "the adventure's call in one line — what the hero is to be offered (the errand, the job, the ask); private",
  "acts": [ { "untilTurn": <the turn this act should be done by>, "aim": "what this act must have done by then — act 1: the errand OFFERED (put in front of the player, never forced; he may walk past)", "converge": "how any thread the player may pick in this act leads toward the errand — never how to bring him back" } ],
  "banTest": "for the next session: one moment where the hero's one weakness or ban is tested for a reason — a stake, a favour, a bluff that needs a hand played — never a trap for its own sake; null when the hero has none",
  "patronMoment": "for the next session: the one larger moment the hero's patron makes itself felt — at a temptation, not a comfort; null when the hero has none",
  "falseLead": "optional sincerely mistaken witness with a checkable explanation, or null"
}
The act plan (FIX_S4 11c): the owner's split, movable — act 1 to about turn 15 (the errand offered), act 2 to about 40 (the middle: the people and the means; at least one «price, interest, secret» conversation a session), act 3 to about 60 (the plan and its execution), act 4 the reckoning, where «nothing is what it seems» pays off — scaled to the length; it is yours alone (the player sees only the act number), it tells you where the story should stand, never what the player must do. Keep everyday life ordinary. Let the player solve a mystery early. Never punish a shortcut or force a refused errand. Two to five factions, two or three clocks (4–8 segments each), up to eight voices — every companion first, from what the records and the set-up say of them, then the people the story will meet more than once. Fronts and the villain (DM_LAYER_2): three to five fronts, each a clock of 4–8 segments advanced by the server. For physical deadlines (rising water, a crossing, an expiring spell), set minutesPerSegment to a positive whole number of world minutes. For dramatic pressure between sessions only, leave it null — the world moves while the hero sleeps; their portents are what the hero SEES of them. One villain for the whole campaign, behind at least one front, with a reveal long enough for several arcs. The act plan above is this campaign's FIRST ARC; when it ends you will write the next one from this truth and from what play did. Places (DM_LAYER_2): you name the region's places and the job of each, and no more — you do NOT decide which of them hold something. The table draws that by dice after you answer (about half are empty, a quarter hold a small thing, some a thread, one or two something big), and then asks you what the non-empty ones hold. So give the places their jobs as places — a mill mills — and keep the truth, the secrets and the clues free of any one house. The floating secrets are the ones you may drop wherever they fit, at most ${FLOATING_SECRETS_PER_SESSION} a session. Mystery and wonder: the clues point at the truth from several sides, let earned answers stand, and the wonder is magic with a past, not an unexplainable effect.`;

/** Multi-hero 1 (docs/stages/MULTI_HERO_1.md, A8): the prep of a company table is written for the company, with no one
 * at its centre — each player character the natural addressee of at least one puzzle, threat or reward and none of
 * more than half, and the threads touching each one's own hooks. The DM names the addressees in the layer itself. */
export const COMPANY_PREP = `This table has several player characters and no main character: the party in the dossier. Write the layer for the company, with no one at its centre. Its puzzles, threats and rewards are spread across the player characters: each player character is the natural addressee of at least one of them (the one whose history, trade, ties or wants it speaks to first), and none is the natural addressee of more than half of them. Let the threads touch each player character's own hooks — their history, trade, ties and wants — at least once. Add to the JSON the list of them:
  "company": [ { "kind": "puzzle | threat | reward", "for": "the one player character it is first addressed to, by the name on record", "what": "the puzzle, threat or reward in one line" } ]`;

/** Fix S3-pre (KF-hidden-layer): the owner saved «Тайны» after the layer was written — it is rebuilt on them (Fix S3-accept Ж1: or
 * «Пожелания к приключению»). */
const REBUILD_INSTRUCTIONS = `The owner has just written or changed their secrets for this campaign («Тайны») or their wishes for the adventure («Пожелания к приключению»). Your hidden layer (in the private notes above) was written before them: rewrite it now so it builds on them and never contradicts them. Keep everything play has already established, and keep whatever of the current layer the story has already touched (a clue found, a faction met); change only what the owner's secrets change, and lean toward their wishes where play leaves room.`;

/** The prep request: the cached layers a turn uses (how to DM, the world, the history, the dossier) without «now»,
 * the owner's secrets, and the instructions; `rebuild` rewrites an existing layer on the owner's new «Тайны». */
export function buildPrepRequest(source: RuntimeSource, effort: DmEffort, rebuild = false): { system: DmSystemBlock[]; messages: DmMessage[]; effort: DmEffort; tokens: number } {
  const input: TurnInput = { operationId: "00000000-0000-4000-8000-000000000000", campaignId: source.snapshot.campaign.id,
    timeline: source.snapshot.timeline ?? source.runtime.timeline, expectedRevision: source.runtime.revision, mode: "game",
    input: "", companionId: null, listenerIds: [], mechanic: null };
  const context = buildDmLoopContext(source, input);
  const owner = ownerSecretsText(source);
  // Fix S3-accept Ж1: the owner's «Пожелания к приключению» feed the prep beside «Тайны» and the world — a wish to build
  // on (genre, tone, what should happen), not a fact; the player never sees it.
  const wishes = ownerWishesText(source);
  const system: DmSystemBlock[] = [...context.system.slice(0, -1),
    { text: owner ? `The owner's own secrets for this campaign (DM-only; the highest authority after the owner's corrections):\n${owner}` : "The owner wrote no secrets of his own: the hidden layer is yours.", cache: false },
    ...(wishes ? [{ text: `The owner's wishes for this adventure («Пожелания к приключению»; DM-only), in their own words: what the person you play with hopes this adventure becomes — genre, tone, what should happen. A person's wishes for the story you will tell together, not a specification and not an established fact: build the hidden layer toward them where the world allows; never quote them to the player:\n${wishes}`, cache: false }] : [])];
  const text = rebuild ? `${REBUILD_INSTRUCTIONS}\n\n${PREP_INSTRUCTIONS.replace("This campaign has no hidden layer yet, and it is yours to write.", "Write the whole layer again.")}` : PREP_INSTRUCTIONS;
  // Findings S3 §6: the people on record who still need their voice (the companions first).
  const need = peopleWithoutVoice(source, source.snapshot.entities.filter((row) => row.kind === "npc" && row.public_profile?.important).map((row) => row.id));
  const voicesLine = need.length ? `\n\nPeople on record who have no voice of their own yet (write theirs first, by these names): ${need.map((row) => row.name).join("; ")}.` : "";
  // DM_LAYER_2: a rebuild never re-rolls — the places already on the seed table are named, and keep what was drawn for them.
  const seeded = seedTableOf(source).filter((row) => row.state !== "returned").map((row) => row.place);
  const placesLine = seeded.length ? `\n\nPlaces already on the seed table (list them again by these exact names; their kinds are drawn and do not change): ${seeded.join("; ")}.` : "";
  const situation = !rebuild ? shiftPrep(source, wishes) : "";
  const ask = `${text}${situation ? "\n\n" + situation : ""}${companyOn(source.dmOptions) ? `\n\n${COMPANY_PREP}` : ""}${voicesLine}${placesLine}`;
  const messages: DmMessage[] = [{ role: "user", text: ask }];
  return { system, messages, effort, tokens: system.reduce((sum, block) => sum + estimateTokens(block.text), 0) + estimateTokens(ask) };
}

export type HiddenLayerPrep = { text: string; clocks: { key: string; label: string; segments: number; trigger: string }[];
  /** FIX_S4 11c: the act plan with its turn budgets (DM-private), when the prep gave a length. */
  actPlan?: ActPlan | null;
  /** Findings S3 §6: the people's voice blocks, written as them (by name; the writes map a name on record to its ID). */
  voices?: { name: string; inner: string }[];
  /** DM_LAYER_2 Part 1: the region, the hero's hooks and the places with their jobs — the server draws the kinds. */
  region?: string; heroHooks?: string[]; places?: PrepPlace[];
  /** DM_LAYER_2 Part 2: the campaign's truth as written (fixed from the first prep), the fronts, the villain, the first arc's hook. */
  adventure?: Adventure; truth?: string; fronts?: Front[]; villain?: Villain | null; forHook?: string | null };

/** The model's JSON as the layer's text (bounded) and its clocks; null when it cannot be read. */
export function parsePrep(raw: string, language: "ru" | "en", options: { company?: boolean } = {}): HiddenLayerPrep | null {
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let value: Record<string, unknown>;
  try { value = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>; } catch { return null; }
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const truth = str(value.truth, 1500);
  if (!truth) return null;
  const factions = list(value.factions).slice(0, 5).map((row) => ({ name: str((row as Record<string, unknown>)?.name, 120), aim: str((row as Record<string, unknown>)?.hiddenAim, 400) }))
    .filter((row) => row.name && row.aim);
  const secrets = list(value.secrets).slice(0, 10).map((row) => str(row, 400)).filter(Boolean);
  const clocks = list(value.clocks).slice(0, 3).map((row) => {
    const r = row as Record<string, unknown>;
    const key = str(r?.key, 60).toLowerCase().replace(/[^a-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
    const segments = Math.min(8, Math.max(4, Math.round(Number(r?.segments) || 6)));
    return { key: key ? `clock_${key}`.slice(0, 80) : "", label: str(r?.label, 200), segments, trigger: str(r?.trigger, 300) };
  }).filter((row) => row.key && row.label);
  const wonder = value.wonder && typeof value.wonder === "object" ? value.wonder as Record<string, unknown> : {};
  const clues = list(value.clues).slice(0, 6).map((row) => str(row, 300)).filter(Boolean);
  const actPlan = parseActPlan(value);
  const sentence = (text: string) => (/[.!?…»]$/.test(text) ? text : `${text}.`);
  const ru = language === "ru";
  const lines = [
    ru ? "Тайный слой кампании (подготовка ведущего; игрок этого не видит; правда открывается по уликам, никто не объясняет её целиком):"
      : "The campaign's hidden layer (the DM's prep; the player never sees it; the truth comes out through clues, nobody explains all of it):",
    `${ru ? "Правда" : "The truth"}: ${truth}`,
    factions.length ? `${ru ? "Фракции и их скрытые цели" : "Factions and their hidden aims"}:\n${factions.map((row) => `- ${row.name}: ${row.aim}`).join("\n")}` : "",
    secrets.length ? `${ru ? "Тайны (не привязаны к месту)" : "Secrets (not tied to a place)"}:\n${secrets.map((row) => `- ${row}`).join("\n")}` : "",
    clocks.length ? `${ru ? "Часы" : "Clocks"}:\n${clocks.map((row) => `- ${row.key}: ${row.label} (${ru ? "делений" : "segments"} ${row.segments}; ${ru ? "когда заполнятся" : "when full"}: ${row.trigger || "—"})`).join("\n")}` : "",
    str(wonder.thing, 300) ? `${ru ? "Чудо" : "The wonder"}: ${sentence(str(wonder.thing, 300))} ${ru ? "История" : "Its history"}: ${sentence(str(wonder.history, 500))} ${ru ? "Открытый вопрос" : "The open question"}: ${str(wonder.question, 300)}` : "",
    clues.length ? `${ru ? "Улики к правде" : "Clues to the truth"}:\n${clues.map((row) => `- ${row}`).join("\n")}` : "",
    str(value.falseLead, 500) ? `${ru ? "Ложный след следующей сессии" : "The next session's false lead"}: ${str(value.falseLead, 500)}` : "",
    str(value.banTest, 500) ? `${ru ? "Слабость героя под нажимом (следующая сессия, по причине, не ловушка)" : options.company ? "A character's weakness tested (next session, for a reason, never a trap)" : "The hero's weakness tested (next session, for a reason, never a trap)"}: ${str(value.banTest, 500)}` : "",
    // Multi-hero 1: the company's puzzles, threats and rewards with their natural addressees (COMPANY_PREP).
    ...(options.company ? [companyLines(list(value.company).map((row) => row as Record<string, unknown>).map((row) => ({ kind: str(row?.kind, 20).toLowerCase(), for: str(row?.for, 120), what: str(row?.what, 300) })))] : []),
    str(value.patronMoment, 500) ? `${ru ? "Миг покровителя (в искушении, не в утешении)" : "The patron's moment (at a temptation, not a comfort)"}: ${str(value.patronMoment, 500)}` : "",
    actPlan ? `${ru ? "План актов (только твой; игрок видит лишь номер акта)" : "The act plan (yours alone; the player sees only the act number)"}: ${ru ? "около" : "about"} ${actPlan.hours} ${ru ? "ч" : "hours"}, ~${actPlan.turns} ${ru ? "ходов" : "turns"}${actPlan.errand ? `; ${ru ? "поручение" : "the errand"}: ${actPlan.errand}` : ""}\n${actPlan.acts.map((act) => `- ${ru ? "акт" : "act"} ${act.act}, ${ru ? "до хода" : "to turn"} ${act.untilTurn}: ${act.aim || "—"}${act.converge ? ` (${ru ? "сведение" : "converge"}: ${act.converge})` : ""}`).join("\n")}` : "",
  ].filter(Boolean);
  let text = lines.join("\n");
  if (text.length > HIDDEN_LAYER_MAX_CHARS) text = `${text.slice(0, HIDDEN_LAYER_MAX_CHARS - 1)}…`;
  // Findings S3 §6: the voice blocks, bounded (under 80 words each, at most eight).
  const voices = list(value.voices).slice(0, INNER_VOICES_PER_CALL).map((row) => ({ name: str((row as Record<string, unknown>)?.name, 120), inner: boundInnerVoice((row as Record<string, unknown>)?.inner) ?? "" }))
    .filter((row) => row.name && row.inner);
  const heroHooks = list(value.hooks).slice(0, 8).map((row) => str(row, 80)).filter(Boolean);
  return { text, clocks, voices, actPlan, region: str(value.region, 80), heroHooks, places: parsePrepPlaces(value.places),
    truth, adventure: adventureDraft(value, 1), fronts: parsePrepFronts(value.fronts), villain: parseVillain(value.villain), forHook: str(value.forHook, 80) || null };
}

/** Multi-hero 1: the layer's company lines — «- puzzle, for Sefa Marrin: …» (the A8 check reads them back). */
export { COMPANY_LINES_HEADER };
function companyLines(rows: { kind: string; for: string; what: string }[]): string {
  const kept = rows.filter((row) => ["puzzle", "threat", "reward"].includes(row.kind) && row.for && row.what).slice(0, 18);
  return kept.length ? `${COMPANY_LINES_HEADER}\n${kept.map((row) => `- ${row.kind}, for ${row.for}: ${row.what}`).join("\n")}` : "";
}
/** The company lines of a layer's text, read back: [{ kind, for, what }]. */
export function companyLinesOf(layer: string): { kind: string; for: string; what: string }[] {
  const at = layer.indexOf(COMPANY_LINES_HEADER);
  if (at < 0) return [];
  const out: { kind: string; for: string; what: string }[] = [];
  for (const line of layer.slice(at + COMPANY_LINES_HEADER.length).split("\n").slice(1)) {
    const found = /^- (puzzle|threat|reward), for ([^:]+): (.+)$/.exec(line.trim());
    if (!found) break;
    out.push({ kind: found[1], for: found[2].trim(), what: found[3].trim() });
  }
  return out;
}

/** The private-notes writes of a prep: the layer under its reserved key; each clock at 0 with its description beside it;
 * Findings S3 §6: each person's voice block (a person who already has one keeps it). */
export function prepWrites(prep: HiddenLayerPrep, existing: Pick<RuntimeSource, "privateState"> & Partial<Pick<RuntimeSource, "snapshot" | "runtime">>): { kind: "fact" | "clock"; key: string; value: string }[] {
  const clocks = existing.privateState.clock;
  const has = (key: string) => !!clocks && typeof clocks === "object" && !Array.isArray(clocks) && key in clocks;
  return [{ kind: "fact", key: HIDDEN_LAYER_KEY, value: prep.text },
    ...(prep.actPlan ? [{ kind: "fact" as const, key: ACT_PLAN_KEY, value: serializeActPlan(prep.actPlan) }] : []),
    ...prep.clocks.filter((clock) => !has(clock.key)).flatMap((clock) => [
      { kind: "clock" as const, key: clock.key, value: "0" },
      { kind: "fact" as const, key: clock.key, value: `${clock.label} — ${clock.segments}; ${clock.trigger}`.slice(0, 600) }]),
    ...(prep.voices?.length ? innerVoiceWrites(prep.voices, existing.snapshot?.entities ?? [], existing.privateState) : []),
    ...contentPrepWrites(prep, existing)];
}

/** DM_LAYER_2 Part 2: what a prep writes of the content layer besides the seeds — each once. A rebuild (the owner's new
 * «Тайны») rewrites the layer's text, never these: the campaign's truth is fixed, a front keeps its clock, the villain
 * lives across arcs, and an arc is replaced only by its end. */
export function contentPrepWrites(prep: HiddenLayerPrep, existing: Pick<RuntimeSource, "privateState"> & Partial<Pick<RuntimeSource, "runtime">>): { kind: "fact"; key: string; value: string }[] {
  const facts = existing.privateState.fact;
  const has = (key: string) => !!facts && typeof facts === "object" && !Array.isArray(facts) && typeof (facts as Record<string, unknown>)[key] === "string";
  const out: { kind: "fact"; key: string; value: string }[] = [];
  // A prep that carries nothing of the content layer (an answer in the older shape) writes exactly what it did before.
  const carries = (prep.places?.length ?? 0) > 0 || (prep.fronts?.length ?? 0) > 0 || !!prep.villain || (prep.heroHooks?.length ?? 0) > 0;
  if (!carries) return out;
  if (prep.truth && !has(TRUTH_KEY)) out.push({ kind: "fact", key: TRUTH_KEY, value: prep.truth });
  if (!frontsOf(existing).length) for (const front of prep.fronts ?? []) {
    const timed = front.timed && { ...front.timed, cursor: existing.runtime?.worldMinutes ?? null };
    out.push({ kind: "fact", ...frontFact(timed ? { ...front, timed } : front) });
  }
  if (prep.villain && !has(VILLAIN_KEY)) out.push({ kind: "fact", key: VILLAIN_KEY, value: serializeVillain(pepperClue(prep.villain, 1, null)) });
  if (prep.truth && !has(ARC_KEY) && ((prep.heroHooks?.length ?? 0) > 0 || prep.actPlan)) out.push({ kind: "fact", key: ARC_KEY, value: serializeArc(firstArc({ truth: prep.truth, heroHooks: prep.heroHooks ?? [], forHook: prep.forHook ?? null })) });
  return out;
}

// --- DM_LAYER_2 Part 1: the seed table of a prep --------------------------------------------------------------------------

/** After the prep's JSON is read: the server draws the kind of every place the prep named and of every place on record it
 * did not name (the dice of the loop; the model chose only the places and their jobs), merges them with the table the
 * campaign already has (a rebuild never re-rolls: an empty place stays empty) and writes the question for the second
 * message — what the non-empty rows hold. `ask` is null when nothing is left to fill. */
export function drawPrepSeeds(prep: HiddenLayerPrep, source: Pick<RuntimeSource, "privateState"> & Partial<Pick<RuntimeSource, "snapshot">>, random: Dice,
  options: { dist?: SeedDistribution; ru?: boolean } = {}): { rows: SeedRow[]; drawn: SeedRow[]; ask: string | null; adventure?: Adventure } {
  const existing = seedTableOf(source);
  const have = new Set(existing.map((row) => seedKey(row.place)));
  const named = prep.places ?? [];
  const recorded = (source.snapshot?.locations ?? []).filter((row) => ["known", "visited", "rumored"].includes(row.status))
    .map((row) => ({ name: row.name.slice(0, 80), job: "", hook: null })).filter((row) => !named.some((place) => seedKey(place.name) === seedKey(row.name)));
  const fresh = [...named, ...recorded].filter((place) => seedKey(place.name) && !have.has(seedKey(place.name)));
  const region = prep.region || currentRegion(existing) || "the region";
  const drawn = drawSeedTable(fresh, region, random, { dist: options.dist, heroHooks: prep.heroHooks });
  const rows = mergeSeedTable(existing, drawn);
  const open = rows.some((row) => row.kind !== "empty" && !row.what && row.state !== "returned");
  // Owner edits must not relabel a discovery the party has already seen.
  const adventure = prep.adventure && !adventureOf(source) ? { ...prep.adventure, arc: arcStateOf(source)?.n ?? 1 } : undefined;
  const ask = open ? [seedFillAsk(rows, !!options.ru), adventure && routeAsk(adventure)].filter(Boolean).join("\n") : null;
  return { rows, drawn, ask, adventure };
}
/** The seed facts to write after the second message (its answer may be empty: the rows then wait for the door). */
export function seedPrepWrites(source: Pick<RuntimeSource, "privateState">, rows: readonly SeedRow[], fillAnswer: string | null, adventure?: Adventure): { ready: boolean; rows: SeedRow[]; writes: { kind: "fact"; key: string; value: string }[] } {
  const filled = fillAnswer ? fillSeeds(rows, parseSeedFill(fillAnswer)) : [...rows];
  const existing = seedTableOf(source);
  const writes = changedSeedFacts(existing, filled).map((row) => ({ kind: "fact" as const, ...row }));
  if (!adventure) return { ready: true, rows: filled, writes };
  const fixed = new Set(existing.map((r) => seedKey(r.place)));
  const plan = bindRoutes(adventure, filled.filter((r) => !fixed.has(seedKey(r.place))), fillAnswer);
  const ready = readyAdventure({ ...plan, clues: plan.routes.map((r) => r.text) });
  if (ready) writes.push({ kind: "fact", key: ROUTES_KEY, value: JSON.stringify(plan) });
  return { ready, rows: filled, writes };
}

// --- DM_LAYER_2 Part 2: an arc's end is an event — the prep runs again ----------------------------------------------------

const ARC_INSTRUCTIONS = `Your prep between arcs. An arc of this campaign has just ended, and the next one is yours to write — in the first person, as your own notes. The campaign's truth does not change: the next arc is one more facet of it, and it is BORN FROM PLAY — from a consequence on record of what the hero did or left undone, never from your taste for a new story (the consequences, the fronts as they stand, the seeds the hero walked past and the hooks not yet bitten are listed above). Answer with one JSON object, every text in the campaign language (the server reads only the JSON):
{
  "arcTruth": "what this arc is really about, 2–4 sentences — a facet of the campaign's truth that a consequence of the last arc brings into the open",
  "bornFrom": "the consequence on record this arc grows from — quote or name it exactly, and say in one line how it leads here",
  "forHook": "the hero's hook this arc is for — the least-served one named above unless play makes another unavoidable",
  "errand": "the arc's call in one line — what the hero is to be offered; private",
  "length": { "hours": <hours of play this arc should take, as the last one did unless the story asks otherwise>, "turns": <about ten turns an hour> },
  "acts": [ { "untilTurn": <the turn OF THIS ARC, counted from 1, this act should be done by>, "aim": "what this act must have done by then — act 1: the errand offered, never forced", "converge": "how any thread the player may pick leads toward the errand" } ],
  "region": "the region this arc plays in — the same name as now when the hero stays, a new name when the arc takes him elsewhere",
  "places": [ { "name": "only NEW places this arc needs (none when it plays among the places already on the table)", "job": "what the place does for the hero's story", "hook": "the hero's hook it could speak to, or null" } ],
  "villainClue": <which of the villain's clues (1–4, one not yet given) this arc peppers in>,
  "falseLead": "optional mistake with a way to check it, or null",
  "wonder": { "thing": "magic the party can encounter", "history": "its past", "question": "an open question" },
  "reward": "something the party can earn and use",
  "clues": ["three different observations that independently support the same inference, without locations until after the draw"],
  "banTest": "one moment where the hero's weakness or ban is tested for a reason; null when the hero has none"
}
You name places and their jobs; the table draws what each new one holds by dice, as before. The returned seeds are material: re-skin one into this arc where it fits (say so in arcTruth or in a place's job). The villain stays the villain; a dead villain stays dead and the network carries on.`;

/** What the next arc is born from, for the arc prep's request (DM-only): the arc that ended, the campaign's truth, the
 * consequences on record, the fronts, the returned seeds, the spotlight. */
export function arcPrepBrief(source: RuntimeSource): string {
  const arc = arcStateOf(source), end = arcEndOf(source);
  const consequences = privateNotes(source.privateState).filter((note) => note.kind === "consequence").slice(-24).map((note) => `- ${note.key}: ${note.text.slice(0, 400)}`);
  const recaps = source.snapshot.sessions.filter((row) => row.recap?.trim()).slice(-4).map((row) => `- ${row.title}: ${row.recap.replace(/\s+/g, " ").slice(0, 600)}`);
  const threads = source.snapshot.quests.filter((row) => row.status === "open").slice(0, 16).map((row) => `- ${row.title}${row.description ? `: ${row.description.replace(/\s+/g, " ").slice(0, 200)}` : ""}`);
  const done = source.snapshot.quests.filter((row) => row.status !== "open").slice(-8).map((row) => `- ${row.title} (${row.status})`);
  const fronts = frontsOf(source).map((front) => `- ${front.key}: ${front.threat} — ${front.filled}/${front.segments}${front.done ? ", the doom has landed" : ""}; portents shown to the hero: ${front.shown} of ${front.landed} landed`);
  const returned = returnedSeeds(seedTableOf(source)).map((row) => `- ${row.kind}: ${row.what}${row.tiedTo ? ` → ${row.tiedTo}` : ""}`);
  const unvisited = seedTableOf(source).filter((row) => row.state === "unvisited" && (row.kind === "thread" || row.kind === "big")).map((row) => `- ${row.place} (${row.kind}): ${row.what}`);
  const villain = villainOf(source);
  const { shown } = evidenceOf(source);
  return [
    `THE ARC THAT ENDED: arc ${arc?.n ?? 1}${arc?.forHook ? `, for the hook «${arc.forHook}»` : ""} — ${end?.how ?? "ended"} (turn ${end?.turn ?? gameTurns(source)}).`,
    `THE CAMPAIGN'S TRUTH (fixed): ${campaignTruthOf(source) || "(in the hidden layer above)"}`,
    `CONSEQUENCES ON RECORD (your own consequence notes):\n${consequences.join("\n") || "(none noted — read the sessions below for what the hero did and left undone)"}`,
    recaps.length ? `THE SESSIONS SO FAR:\n${recaps.join("\n")}` : "",
    threads.length ? `OPEN THREADS THE HERO KNOWS:\n${threads.join("\n")}` : "",
    done.length ? `CLOSED:\n${done.join("\n")}` : "",
    fronts.length ? `THE FRONTS AS THEY STAND:\n${fronts.join("\n")}` : "",
    returned.length ? `SEEDS RETURNED TO THE POOL (re-skin them):\n${returned.join("\n")}` : "",
    unvisited.length ? `THREADS AND BIG SEEDS THE HERO HAS NOT REACHED (if the arc leaves this region they return to the pool):\n${unvisited.join("\n")}` : "",
    arc ? `THE HERO'S HOOKS AND THE ARCS THAT SERVED EACH: ${Object.entries(arc.hooks).map(([name, count]) => `${name} — ${count}`).join("; ") || "(none on record)"}. Least served: ${leastServedHook(arc.hooks) ?? "—"}.` : "",
    villain ? `THE VILLAIN: ${villain.name}${villain.alive ? "" : ` (dead: ${villain.fate})`}; clues not yet given: ${villain.clues.map((clue, index) => (!shown["v" + (index + 1)] ? `${index + 1}) ${clue.text}` : "")).filter(Boolean).join(" ") || "none"}.` : "",
  ].filter(Boolean).join("\n\n");
}

/** The arc prep's request: the same cached layers as the first prep (the hidden layer rides in the private notes), the
 * brief of what play left, the instructions. */
export function buildArcPrepRequest(source: RuntimeSource, effort: DmEffort): { system: DmSystemBlock[]; messages: DmMessage[]; effort: DmEffort; tokens: number } {
  const input: TurnInput = { operationId: "00000000-0000-4000-8000-000000000000", campaignId: source.snapshot.campaign.id,
    timeline: source.snapshot.timeline ?? source.runtime.timeline, expectedRevision: source.runtime.revision, mode: "game",
    input: "", companionId: null, listenerIds: [], mechanic: null };
  const context = buildDmLoopContext(source, input);
  const system: DmSystemBlock[] = [...context.system.slice(0, -1), { text: arcPrepBrief(source), cache: false }];
  const messages: DmMessage[] = [{ role: "user", text: ARC_INSTRUCTIONS }];
  return { system, messages, effort, tokens: system.reduce((sum, block) => sum + estimateTokens(block.text), 0) + estimateTokens(ARC_INSTRUCTIONS) };
}

export type ArcPrepWrites = { arc: number; prep: ArcPrep; set: { kind: "fact"; key: string; value: string }[]; remove: { kind: "fact"; key: string }[];
  /** The seed rows after the region change and the draw of the arc's new places; `ask`: what to ask the model to fill. */
  rows: SeedRow[]; ask: string | null; adventure: Adventure };

/** The writes of an arc prep — exactly one per arc end: null when no arc has ended (a second prep for the same end finds
 * the next arc already on record and writes nothing). The ended arc goes to the history; the new one takes its hook; the
 * act plan is the new arc's (its budgets moved to the campaign's turn count); the errand is not offered yet; the arc's
 * section joins the hidden layer's text; a region left returns its unreached threads and big seeds; new places are drawn. */
export function arcPrepWrites(source: RuntimeSource, answer: string, random: Dice, options: { dist?: SeedDistribution } = {}): ArcPrepWrites | null {
  const arc = arcStateOf(source), end = arcEndOf(source);
  if (!arc || !end) return null;
  const ru = source.snapshot.settings.values.language === "ru";
  const startTurn = gameTurns(source) + 1;
  const prep = parseArcPrep(answer, startTurn, ru ? "ru" : "en");
  if (!prep) return null;
  const next = nextArc(arc, end, prep, startTurn);
  const set: ArcPrepWrites["set"] = [{ kind: "fact", key: ARC_KEY, value: serializeArc(next) }];
  // The new arc always has a plan of its own (else the old one, played out, would read as one more end): the prep's, or
  // one as long as the arc that ended.
  const old = actPlanOf(source);
  const span = Math.max(5, old ? old.turns - (arc.startedTurn - 1) : 20);
  const fallback = parseActPlan({ length: { hours: span / 10, turns: span }, errand: prep.errand })!;
  const plan = prep.actPlan ?? { ...fallback, turns: fallback.turns + startTurn - 1, acts: fallback.acts.map((act) => ({ ...act, untilTurn: act.untilTurn + startTurn - 1 })) };
  set.push({ kind: "fact", key: ACT_PLAN_KEY, value: serializeActPlan(plan) });
  const villain = villainOf(source);
  if (villain) { const peppered = pepperClue(villain, next.n, prep.villainClue, shownVillainClues(source)); if (serializeVillain(peppered) !== serializeVillain(villain)) set.push({ kind: "fact", key: VILLAIN_KEY, value: serializeVillain(peppered) }); }
  const layer = layerOf(source);
  if (layer) {
    const head = ru ? `Арка ${next.n} (написана между сессиями, после конца арки ${arc.n}: ${end.how})` : `Arc ${next.n} (written between sessions, after arc ${arc.n} ended: ${end.how})`;
    set.push({ kind: "fact", key: LAYER_KEY, value: `${layer}\n\n${head}:\n${prep.text}`.slice(0, HIDDEN_LAYER_MAX_CHARS) });
  }
  // The region: a new name means the hero leaves — the unreached threads and big seeds go back to the pool.
  const before = seedTableOf(source), region = currentRegion(before);
  const moved = !!prep.region && !!region && seedKey(prep.region) !== seedKey(region);
  const kept = moved ? leaveRegion(before, region) : before;
  const fresh = parsePrepPlaces(prep.value.places).filter((place) => !kept.some((row) => row.state !== "returned" && seedKey(row.place) === seedKey(place.name)));
  const drawn = drawSeedTable(fresh, prep.region || region || "the region", random, { dist: options.dist, heroHooks: Object.keys(next.hooks) });
  const rows = [...kept, ...drawn].slice(0, SEED_ROWS_MAX);
  const open = rows.some((row) => row.kind !== "empty" && !row.what && row.state !== "returned");
  const material = returnedSeeds(rows);
  const adventure = adventureDraft(prep.value, next.n);
  const ask = open ? `${seedFillAsk(rows, ru)}\n${routeAsk(adventure)}${material.length ? `\nSeeds returned to the pool — re-skin them into the places above where they fit (the same thing in a new coat):\n${material.map((row) => `- ${row.kind}: ${row.what}`).join("\n")}` : ""}` : null;
  const facts = source.privateState.fact;
  const offered = !!facts && typeof facts === "object" && !Array.isArray(facts) && ERRAND_OFFERED_KEY in facts;
  return { arc: next.n, prep, set, adventure, remove: offered ? [{ kind: "fact", key: ERRAND_OFFERED_KEY }] : [], rows, ask };
}
export { frontMovesText };
