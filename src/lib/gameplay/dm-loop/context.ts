// The four-layer request of dm-loop-v1 (plan §10 «весь крафт в кэш», §12 the
// campaign dossier, §11 pinned facts; stage task §1), from the most stable to
// the most volatile (polish 2 §4: the conversation's history sits between the
// world and the living dossier as append-only blocks, so a turn writes only its
// own rows). Breakpoints (fix run A2, at most four on Anthropic): the role, the
// world, the history's end, and the turn's own conversation (its last message,
// and on a continuation the end of the previous request instead of the role):
//   1. how to run the game — role, tool policy, the whole approved DM Craft
//      library (doctrine and every active card), DM Style;
//   2. the world — campaign, theme, DM guide, Canon, rules as knowledge
//      (reference documents), the historical world packet, play settings;
//   3. the living dossier — party and sheets in short form, the codex of people
//      (Character Models by budget, nearest relationships first), factions, the
//      journal (quests, threads, debts, promises, the main arc), owner-pinned
//      facts, private secrets, off-screen plans, the DM prep notebook, the
//      player-likes note, the attention ledger, adventure guidance, memory digests;
//   4. now — the variety counter, retrieved memory, the current state with IDs,
//      recent scenes and exchanges, the player's input.
// Nothing volatile sits in layers 1–3: presence, HP, money, time and the last
// scene kinds live in layer 4. Budgets are in tokens (estimated), never in
// counts of characters; what a budget drops is reported, never lost silently.
//
// THE PAGE RULE (DM_PROMPT_DIET_1; whole text in docs/CLOUD.md «The DM's page»). The split's writer gets the diet's
// page by default (diet/flags.ts: page P6, layer L0, every tool on the list — MERGE_ROUND_4 Part 2; `dietPage`, `dietLayer` and the `diet*` flags in the DM options
// override it), in four tiers by life: campaign (1h: how to DM, the layer, the world, the canon as a page digest),
// session (1h: recaps, notebook, likes), scene (5m: party, people by presence ≤ 8,000 tokens, journal, plans, ledger),
// turn (no mark: this session's scene folds, the current and previous scene verbatim ≤ 12,000 tokens, the live blocks,
// the cards, the clock, and LAST the facts table ≤ 150 tokens). The writer's tools are the situational few; the
// bookkeeper reads the whole records. No UUID on a page: short handles (p/n/t/i/s/e + number). A new block goes in the
// tier of its life; nothing the writer does not act on goes on its page; a test pins the campaign tier's mass ± 500
// tokens (tests/dm-prompt-diet-1-diet.test.mjs) — a change that moves it updates the pin and says why.
import { unmetAnnouncements } from "./announced.ts";
import type { TurnInput, JsonObject, PublicTurn } from "../contracts.ts";
import { inSightOf, sightLine } from "../things-in-sight.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import type { Entity, PublicProfile, Quest } from "../../persistence/contracts.ts";
import { battlefield } from "./battlefield.ts";
import { dungeonPart } from "../../live2d/dungeon/context-part.ts";
import { lootPart } from "../../loot/context-part.ts";
import { levelingPart } from "../../leveling/context-part.ts";
import { isLevelingKey } from "../../leveling/record.ts";
import { fightPart } from "../../fight/context-part.ts";
import { cardForRole, pinnedCraftForStage, type ContextCard } from "../dm-craft-context.ts";
import { tableNotesOf, tableNotesText } from "./table-notes.ts";
import { clockLine, currentActNumber } from "./clock.ts";
import { contentLayer, contentNow, contentTail, isContentKey } from "./content-layer.ts";
import { timeCheckLine, TIME_CHECK_KEY } from "./time-words.ts";
import { ledgerCardThread, turnCard, TURN_CARD_KEY } from "./turn-card.ts";
// DM_PROMPT_DIET_1 Part D: the diet's named hooks (diet/*): the facts table, presence, the canon digest, the history with
// its folds, the layer variants, the handles and the page in its cache order (campaign → session → scene → turn).
import { DIET_OFF, dietOf, type Diet } from "./diet/flags.ts";
import { nameLookup, presenceOf, PRESENCE_CODEX, PRESENCE_MODELS, type Presence } from "./diet/presence.ts";
import { factsTable } from "./diet/facts.ts";
import { canonDigest } from "./diet/canon.ts";
import { dietHistory, FOLD_LINE_EN, FOLD_LINE_RU, FOLD_PREFIX } from "./diet/history.ts";
import { dietLayerText } from "./diet/layer.ts";
import { handlesOf, withHandles, HANDLES_PREFIX, type Handles } from "./diet/handles.ts";
import { dietWriterTools, fightOn, onLevel } from "./diet/tools.ts";
import { compactLanguage, compactWriter, WRITER_TOOLS } from "./writer-guidance.ts";
import { dietPage, partyStatus } from "./diet/page.ts";
import { sceneBase, sceneSplit, SCENE_BASE_KEY, type SceneSplit } from "./diet/scene-base.ts";
import { fallen } from "../../loot/bodies.ts";

/** Polish 3 §7: the cards chosen for a turn, as one block of the volatile tail (empty when none). */
export function craftCardsBlock(cards: ContextCard[], ru = false): string {
  if (!cards.length) return "";
  return `DM Craft cards for this turn (the owner's approved cards chosen for this scene by its words; the doctrine above always applies):\n${cards.map((card) => `## ${card.title}\n${card.guidance}\n${label(ru, "Avoid:")} ${card.avoid}`).join("\n")}`;
}
import { sceneDirection } from "./scene-direction.ts";
import { livingWorldCue } from "./living-world.ts";
import { beliefHandle } from "./witnesses.ts";
import { directSpeaker, episodeAccess, personalMatch, sharedCouncilHistory, speakerCue } from "./speaker-view.ts";
import { parseCharacterModel, type CharacterModel } from "../character-model.ts";
import type { DmSystemBlock } from "../../server/dm/model/contracts.ts";
import { compactSingleRole, reserveNames } from "./compact-single.ts";
import { compactHistory, COMPACT_HISTORY } from "./compact-history.ts";
import { dmRoleText, dmTurnShape, withPureSimulation, writerRoleText, writerTurnShape } from "./roles.ts";
import { campaignLanguageRu, DOCTRINE_HEADER_RU, HEADERS_RU } from "./roles-ru.ts";
import { allPlans, firstInterruption, localTraces, RETIRE_SIGN } from "./plans.ts";
import { voiceExamplesBlock, voiceLayer, voiceReminder, VOICE_TOKEN_CAP_DEFAULT, VOICE_TOKEN_CAP_MAX, VOICE_TOKEN_CAP_MIN } from "./voice.ts";
import { characterSpeechOff, legacyVoiceLayer, registerAndVoiceText } from "./lean-layer.ts";
import { parseLedger, type AttentionLedger } from "./ledger.ts";
import { MEMORY_PRESETS, parseDmOptions } from "./options.ts";
import { companionInitiative, dialectLine, narrationRegister } from "./narration-register.ts";
import { itemMechanics, walletOfEntity, walletOfStorage } from "../../inventory/model.ts";
import { deriveSheet5e, isFifthEdition } from "../../live2d/battle/rules-5e.ts";
import { dmSheetView } from "../../inventory/spell-records.ts";
import type { AnySheet } from "../../inventory/sheet.ts";

const bytes = (text: string) => new TextEncoder().encode(text).length;
const json = (value: unknown) => JSON.stringify(value);

import { estimateTokens } from "./tokens.ts";
import { HIDDEN_LAYER_KEY, hiddenLayerOf, ownerSecretsText, privateNotes, rankNotes, type PrivateNote } from "./private-notes.ts";
import { innerVoiceFor, innerVoiceLine, innerVoices, isInnerVoiceKey } from "./inner-voice.ts";
import { companyOn, companyOrder, inCompanyOrder, isPlayerCharacter, orderCompanyLines } from "./company.ts";
import { campaignDay, longRestEnds } from "../world-day.ts";
export { estimateTokens };
const clipTokens = (text: string, maxTokens: number) => {
  if (estimateTokens(text) <= maxTokens) return text;
  // Trim to the budget by proportion, then by whole lines.
  const ratio = maxTokens / estimateTokens(text);
  let cut = text.slice(0, Math.max(0, Math.floor(text.length * ratio) - 1));
  const lastBreak = cut.lastIndexOf("\n");
  if (lastBreak > cut.length / 2) cut = cut.slice(0, lastBreak);
  return `${cut}\n[… trimmed to the budget …]`;
};
const clipChars = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max)}…`);

/** Token budgets of the layers and of the dossier's parts (stage task §1). */
export const DOSSIER_BUDGETS = {
  // Polish group 7: the role, the twelve approved cards and the voice slot fit in the cached layer.
  layer1: 12000,
  // Polish item 8: more of the window where more text means better play — the canon, the codex,
  // the recent scenes verbatim and the exchanges; the stable parts stay cached.
  layer2: { guide: 6000, canon: 40000, reference: 6000, packet: 6000 },
  // Polish item 12: layer 3 is two blocks — the stable part (cached for an hour)
  // and the session's tail after the breakpoint (Character Models by presence,
  // the open journal, secrets, plans, likes, the ledger), which changes most turns.
  // The DB admits up to 40 pins and 20,000 UTF-8 bytes including JSON. The worst case at our token rate
  // is ASCII (5,000 tokens). Reserve a separate allowance with room for all bullet prefixes and rounding.
  layer3: { party: 4000, codex: 30000, factions: 1200, journal: 4000, pinned: 5200, secrets: 3500, plans: 1500,
    // Fix run F (item 15): the active adventure's whole text, budgeted like a canon document (it was 600 characters).
    notebook: 1500, likes: 300, ledger: 500, adventure: 8000, memory: 4000, models: 16000 },
  layer4: { memory: 6000, scenes: 30000, exchanges: 15000 },
} as const;

export type DossierLayerReport = { layer: number; budgetTokens: number; usedTokens: number; dropped: string[] };

function describeStyle(style: Record<string, unknown> | null, ru = false): string {
  if (!style) return "";
  // MERGE_PLAY_2B amendment 12: the companions' level says what it means («Companion initiative», the middle by default).
  const lines = Object.entries(style).map(([key, value]) => `- ${key}: ${String(value)}${key === "companionAgency" ? ` — ${companionInitiative(value, ru)}` : ""}`);
  return `${label(ru, "DM Style (owner preferences for presentation; they guide tone and pacing, never override state or the player's agency):")}\n${lines.join("\n")}`;
}

/** The part of the day in words (polish item 18): the DM checks «утром / вечером» against it. */
export function partOfDay(minutes: number, language: "ru" | "en" = "en"): string {
  const hour = Math.floor((((minutes % 1440) + 1440) % 1440) / 60);
  const part = hour < 5 ? "night" : hour < 11 ? "morning" : hour < 17 ? "day" : hour < 22 ? "evening" : "night";
  return language === "ru" ? { night: "ночь", morning: "утро", day: "день", evening: "вечер" }[part] : part;
}

/** Day and time of a world minute, stable text for the cached layers. Fix S4 11u′: the day number is the player's
 * screen's (world-day.ts: it turns at first light or at the end of a long rest, never at midnight). */
export function worldDay(minutes: number, longRests: readonly number[] = []): string {
  const day = campaignDay(minutes, longRests);
  const rest = Math.floor(minutes % 1440);
  return `day ${day} ${String(Math.floor(rest / 60)).padStart(2, "0")}:${String(rest % 60).padStart(2, "0")}`;
}

type Budgeted = { text: string; dropped: string[]; used: number };
/** Keeps whole entries in order until the budget is full; names what it dropped. */
function withinBudget(entries: { label: string; text: string }[], budget: number, title: string): Budgeted {
  const kept: string[] = [];
  const dropped: string[] = [];
  let used = 0;
  for (const entry of entries) {
    const cost = estimateTokens(entry.text) + 1;
    if (used + cost > budget) { dropped.push(entry.label); continue; }
    kept.push(entry.text);
    used += cost;
  }
  return { text: kept.length ? `${title}\n${kept.join("\n")}` : "", dropped, used };
}

// --- layer 3: the dossier ---------------------------------------------------
type Models = Map<string, CharacterModel>;
function storedModels(source: RuntimeSource): Models {
  const models: Models = new Map();
  const bucket = source.privateState.npc;
  if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) return models;
  for (const [key, raw] of Object.entries(bucket)) {
    if (!key.startsWith("character_") || typeof raw !== "string") continue;
    try {
      const model = parseCharacterModel(JSON.parse(raw));
      if (key === "character_" + model.actorId) models.set(model.actorId, model);
    } catch { /* an invalid note is not context */ }
  }
  return models;
}
const profileOf = (entity: Entity): PublicProfile => (entity.public_profile && typeof entity.public_profile === "object" ? entity.public_profile : {});

/** MERGE_ROUND_1 (b′): `speechOff` — the language measurement's variant only: the model without its speech profile. */
function modelText(snapshot: RuntimeSource["snapshot"], model: CharacterModel, speechOff = false): string {
  const { schemaVersion: _v, basisOperationId: _b, actorId: _a, ...body } = model;
  void _v; void _b; void _a;
  // Do not spend scene space on internal provenance. Every card carries its own knowledge scope,
  // including a folded memory's modes of access. Full source refs stay in the private model.
  const beliefs = model.beliefs.map((b, i) => ({ id: beliefHandle(model.actorId, b, i), text: b.text, confidence: b.confidence,
    aboutActorId: b.aboutActorId, via: b.via ?? "unspecified" }));
  const episodes = model.episodes.map((e) => ({ meaning: e.meaning, cue: e.cue,
    via: episodeAccess(e) }));
  const text: Record<string, unknown> = {
    ...(beliefs.length || episodes.length ? { witness: "Only this person. Hearing or inferring is not seeing. Never share another card's knowledge.", beliefs, episodes } : {}),
    identity: body.identity, current: body.current,
    relationships: body.relationships.map((r) => ({ affection: r.affection, trust: r.trust, respect: r.respect, unresolvedHurt: r.unresolvedHurt, actorId: snapshot.entities.find((e) => e.id === r.actorId)?.name ?? r.actorId })),
    ...(body.speech ? { speech: speechText(snapshot, body.speech) } : {}) };
  if (speechOff) delete text.speech;
  return json(text);
}
/** Multi-hero 1, fix A2: the order of the player characters for this request at a company table — the round's own
 * message (this turn's input, else the last round on record), else the seats as the table's coin turned them
 * (company.ts `companyOrder`); null at any other table, whose lists stay as they were. */
export function companyOrderOf(source: RuntimeSource, input: Pick<TurnInput, "input"> | null): string[] | null {
  if (!companyOn(source.dmOptions)) return null;
  const rounds = [input?.input ?? "", ...[...source.snapshot.scenes].reverse().filter((row) => row.role === "player").map((row) => row.body)];
  return companyOrder(source.snapshot.entities, source.runtime.configuration?.controlledEntityIds ?? [], parseDmOptions(source.dmOptions).companyStart ?? 0, rounds);
}

/** Present the same seats on public and writer pages without reordering the stored rows or changing who is present. */
function rosterView(source: RuntimeSource, input: Pick<TurnInput, "input"> | null): RuntimeSource {
  const order = companyOrderOf(source, input);
  if (!order) return source;
  const entities = inCompanyOrder(source.snapshot.entities, (row) => row.id, order);
  return { ...source, snapshot: { ...source.snapshot, entities } };
}

function partyInShort(source: RuntimeSource, input: Pick<TurnInput, "input"> | null = null): Budgeted {
  const { snapshot, runtime } = source;
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const order = companyOrderOf(source, input);
  const listed = snapshot.entities.filter((row) => row.kind === "player" || (row.kind === "companion" && controlled.has(row.id)));
  const party = order ? inCompanyOrder(listed, (row) => row.id, order) : listed;
  const company = companyOn(source.dmOptions);
  const entries = party.map((row) => {
    const profile = profileOf(row);
    // Fix S3-accept В1: the spells as one short line each (the prose of «Умения» read as converted), not the cards' texts.
    const sheet = row.character_sheet ? clipChars(json(dmSheetView(row.character_sheet as AnySheet, snapshot.settings.values.language)), 1500) : null;
    // Multi-hero 1: at a company table the three are alike — each a player character, none the hero.
    const line = { id: row.id, name: row.name, role: company ? "player character" : row.kind === "player" ? "hero" : "companion", details: clipChars(row.details, 600),
      stats: row.stats, ...(sheet ? { sheet } : {}), ...(profile.attitude && !company ? { attitudeToHero: profile.attitude.text } : {}),
      ...(profile.relation ? { relation: profile.relation } : {}), ...(profile.homePlaceId ? { home: profile.homePlaceId } : {}) };
    return { label: row.name, text: `- ${json(line)}` };
  });
  return withinBudget(entries, DOSSIER_BUDGETS.layer3.party, company ? "Party — the player characters (identity and sheets; HP, money, items and presence are in the current state):"
    : "Party (identity and sheets; the companions' Character Models are in the session tail; HP, money, items and presence are in the current state):");
}

/** Relationship distance of each person to the party through the models. */
function distances(source: RuntimeSource, models: Models): (id: string) => number {
  const { snapshot, runtime } = source;
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const partyIds = snapshot.entities.filter((row) => row.kind === "player" || controlled.has(row.id)).map((row) => row.id);
  const linked = new Map<string, Set<string>>();
  for (const [actorId, model] of models) for (const r of model.relationships) {
    (linked.get(actorId) ?? linked.set(actorId, new Set()).get(actorId)!).add(r.actorId);
    (linked.get(r.actorId) ?? linked.set(r.actorId, new Set()).get(r.actorId)!).add(actorId);
  }
  return (id: string) => {
    const first = linked.get(id) ?? new Set();
    if (partyIds.some((p) => first.has(p))) return 1;
    for (const other of first) if (partyIds.some((p) => linked.get(other)?.has(p))) return 2;
    return 3;
  };
}

/** The core of a Character Model for a person who is mentioned or relevant but
 * not in the scene (polish item 8): wants, boundaries, the current state, the
 * attitude to the party, the voice, open debts and promises. */
function modelCore(source: RuntimeSource, model: CharacterModel): string {
  const { snapshot, runtime } = source;
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const partyIds = new Set(snapshot.entities.filter((row) => row.kind === "player" || controlled.has(row.id)).map((row) => row.id));
  const name = (id: string) => snapshot.entities.find((e) => e.id === id)?.name ?? id;
  const debts = snapshot.quests.filter((q) => q.status === "open" && (q.kind === "debt" || q.kind === "promise") && q.detail?.counterpartId === model.actorId).map((q) => q.title);
  return json({ wants: model.identity.wants, boundaries: model.identity.boundaries, current: model.current,
    toParty: model.relationships.filter((r) => partyIds.has(r.actorId)).map((r) => ({ who: name(r.actorId), affection: r.affection, trust: r.trust, respect: r.respect, ...(r.unresolvedHurt ? { hurt: r.unresolvedHurt } : {}) })),
    voice: model.identity.observableVoice, signatures: model.identity.signatures, ...(model.speech && !characterSpeechOff(source) ? { speech: speechText(snapshot, model.speech) } : {}),
    ...(debts.length ? { openDebtsAndPromises: debts } : {}) });
}

/** The speech profile with names in place of IDs (polish group 7). */
function speechText(snapshot: RuntimeSource["snapshot"], speech: NonNullable<CharacterModel["speech"]>) {
  return { ...speech, address: speech.address.map((a) => ({ to: snapshot.entities.find((e) => e.id === a.actorId)?.name ?? a.actorId, form: a.form })) };
}

/** Voice stage part 4: the speech profiles of the people in the scene travel in the last block
 * next to the voice reminder (persona drift: attention to the cached layers drops between turns,
 * so the profile is repeated where the player's input is), and a named person who spoke in the
 * last narration without a profile gets one line asking for it — the DM drafts the profile the
 * first time a person speaks (note_character speech; the writer describes how they speak in the
 * ledger's people line and the bookkeeper records it). */
export function speechProfilesBlock(source: RuntimeSource, input: TurnInput, models: Models, role: DmContextRole = "dm"): string {
  // MERGE_ROUND_2 decision 1: no speech profiles on the lean layer (only the measurement's older layer sends them).
  if (source.promptVariant?.speechProfilesOff || source.promptVariant?.registerAndVoice || !legacyVoiceLayer(source)) return "";
  const { snapshot, runtime } = source;
  const present = new Set(runtime.configuration?.presentEntityIds ?? []);
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const order = companyOrderOf(source, input);
  const listed = snapshot.entities.filter((row) => (row.kind === "npc" || row.kind === "companion") &&
    (present.has(row.id) || controlled.has(row.id) || row.id === input.companionId));
  const people = order ? inCompanyOrder(listed, (row) => row.id, order) : listed;
  const name = (id: string) => snapshot.entities.find((e) => e.id === id)?.name ?? id;
  // VOICE_EN_1 part 4: an English campaign reads the ты/вы of the stored address as familiar/formal.
  const english = snapshot.settings.values.language !== "ru";
  const form = (value: "ты" | "вы") => (english ? (value === "ты" ? "familiar" : "formal") : value);
  const lines: string[] = [];
  for (const row of people) {
    const speech = models.get(row.id)?.speech;
    if (!speech) continue;
    const parts = [speech.register, `sentences ${speech.sentenceLength}`];
    if (speech.tics.length) parts.push(`tics: ${speech.tics.map((t) => `«${t.phrase}» (${t.frequency})`).join(", ")}`);
    if (speech.neverSays.length) parts.push(`never says: ${speech.neverSays.join("; ")}`);
    if (speech.address.length) parts.push(`address: ${speech.address.map((a) => `${name(a.actorId)} — ${form(a.form)}`).join(", ")}`);
    lines.push(`- ${row.name}: ${parts.join("; ")}`);
  }
  // Who spoke in the last narration without a profile: a present person whose name stands in a
  // narration that has dialogue lines (a dash line or «…»; in an English campaign also “…” or "…");
  // the hero's own words are the player's.
  const lastNarration = [...snapshot.scenes].reverse().find((row) => row.role === "narration")?.body ?? "";
  const hasDialogue = /(^|\n)\s*[—–-]\s\S/u.test(lastNarration) || /«[^»]{3,}»/u.test(lastNarration)
    || (english && (/“[^”]{3,}”/u.test(lastNarration) || /"[^"\n]{3,}"/u.test(lastNarration)));
  const missing = hasDialogue ? people.filter((row) => !models.get(row.id)?.speech && narrationNamesPerson(lastNarration, row.name)).map((row) => row.name) : [];
  // FIX_PLAY_1 item 9: «sentences short» was read as «speak in fragments» — terse is not elliptical.
  const head = lines.length ? `Speech profiles of the people in the scene (every line of theirs comes from these; a tic at most once a scene; «sentences short» means short whole sentences, never fragments):\n${lines.join("\n")}` : "";
  // VOICE_EN_1 part 4: the English profile names the habit set, the comic stance and the form of address (the stored
  // profile has no field of its own for the stance: it rides in the register line).
  const how = english
    ? (role === "writer"
      ? "in the ledger's people line say how they speak (register, sentence length, a habit set — one ending or gesture and three or four images from their own trade — what they call the hero, their comic stance: how they joke or that they never do, what they never say) so the bookkeeper records it"
      : "note_character speech: register in a line with their comic stance (how they joke, or that they never do) and what they call the hero; sentence length; a habit set as tics with a frequency (one ending or gesture, three or four images from their own trade); what they never say; address towards each person (ты for familiar — a first name, «mate»; вы for formal — a title, «sir»)")
    : (role === "writer"
      ? "in the ledger's people line say how they speak (register, sentence length, a tic with its frequency, what they never say, ты/вы towards the hero) so the bookkeeper records it"
      : "note_character speech (register, sentence length, tics with a frequency, what they never say, ты/вы towards each person)");
  const ask = missing.length ? `${missing.join(", ")} spoke in the last turn without a speech profile: draft it this turn — ${how} — so every later line is theirs.` : "";
  return [head, ask].filter(Boolean).join("\n");
}
/** A person's name (any word of four letters or more, declined forms by a cut stem) in a text. */
function narrationNamesPerson(text: string, personName: string): boolean {
  const lower = text.toLocaleLowerCase();
  return personName.toLocaleLowerCase().split(/[\s,.\-–]+/).filter((word) => word.length >= 4)
    .some((word) => lower.includes(word.length > 5 ? word.slice(0, -2) : word));
}

/** How often each tic and signature of a person sounded in the recent narration
 * (polish item 23): the DM varies them from the counts, a tic once a scene at most. */
export function recentSignatureUses(scenes: { role: string; body: string }[], model: CharacterModel, recent = 12): Record<string, number> {
  const text = scenes.filter((row) => row.role === "narration").slice(-recent).map((row) => row.body.toLocaleLowerCase()).join("\n");
  const phrases = [...(model.speech?.tics.map((t) => t.phrase) ?? []), ...model.identity.signatures];
  const counts: Record<string, number> = {};
  for (const phrase of phrases) {
    const stem = phrase.toLocaleLowerCase().replace(/[«»"'.,!?…()]/g, "").trim();
    if (stem.length < 3) continue;
    // A phrase's stem: its first words cut by two letters each, so declined forms still count.
    const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = stem.split(/\s+/).slice(0, 3).map((word) => escape(word.length > 5 ? word.slice(0, -2) : word)).join("\\S*\\s+");
    const n = (text.match(new RegExp(pattern, "gu")) ?? []).length;
    if (n > 0) counts[phrase] = n;
  }
  return counts;
}

/** At a company table, a campaign subtitle that is one player character's name (the wizard's record) — left out. */
const companySubtitle = (source: RuntimeSource) => companyOn(source.dmOptions) && source.snapshot.entities.some((row) =>
  row.name === source.snapshot.campaign.subtitle && isPlayerCharacter(row, source.runtime.configuration?.controlledEntityIds ?? [], true));
/** A person's place in a company table's order (the player characters first, by the round); 0 for all at any other. */
const seatRank = (order: readonly string[] | null, id: string) => { if (!order) return 0; const at = order.indexOf(id); return at < 0 ? order.length : at; };
/** MERGE_ROUND_4 Part 2 item 3: the turn tier's people — those changed since the scene opened, come into it, or named by the
 * player's line — and the counts of the tics the scene tier's people sounded lately (they change with every narration). */
function sceneMoves(source: RuntimeSource, input: TurnInput, models: Models, presence: Presence, split: SceneSplit, ru: boolean): Budgeted {
  const title = ru ? "Люди, изменившиеся, вошедшие или упомянутые с начала сцены (их нынешний вид главнее записи выше)" : "People changed or come in since the scene opened, or mentioned now (their current record wins over the entry above)";
  const codex = codexOfPeople(source, input, models, presence, false, { keep: split.turnKeeps, title });
  const modelsText = peopleModels(source, input, models, presence, false, { keep: split.turnKeeps, title: `${title} — models:`,
    statKeep: (id) => split.turnKeeps(id) && !split.sceneKeeps(id) });
  const speaker = directSpeaker(source, input);
  const tics = [...models.values()].filter((model) => (!speaker || speaker === model.actorId) &&
    split.frozen.tierOf(model.actorId) === "scene" && split.sceneKeeps(model.actorId)).map((model) => {
    const uses = recentSignatureUses(source.snapshot.scenes, model);
    const name = source.snapshot.entities.find((row) => row.id === model.actorId)?.name;
    return name && Object.keys(uses).length ? `- ${name}: ${Object.entries(uses).map(([phrase, n]) => `«${phrase}» ×${n}`).join(", ")}` : "";
  }).filter(Boolean);
  const names = (ids: readonly string[]) => ids.map((id) => source.snapshot.entities.find((row) => row.id === id)?.name).filter(Boolean).join(", ");
  const text = [codex.text, modelsText.text, tics.length ? `${ru ? "Звучало в последних сценах (разнообразь; присказка не чаще раза за сцену)" : "Sounded in the last scenes (vary; a tic once a scene at most)"}:\n${tics.join("\n")}` : "",
    split.left.length ? `${ru ? "Сейчас отсутствуют" : "Absent now"}: ${names(split.left)}.` : ""].filter(Boolean).join("\n\n");
  return { text, dropped: [...codex.dropped, ...modelsText.dropped], used: estimateTokens(text) };
}

/** The session tail's Character Models (polish item 8): people present in the
 * scene get their full model, people mentioned or relevant the core, the rest
 * one line — while the models budget lasts. */
/** MERGE_ROUND_4 Part 2 item 3: `keep` lists only some people (the scene tier's unchanged, the turn tier's moved); `tics`
 * false leaves the per-turn «sounded in the last scenes» counts out (they go to the turn tier, `ticLines`). */
type PeopleCut = { records?: boolean; keep?: (id: string) => boolean; tics?: boolean; title?: string; statKeep?: (id: string) => boolean };

function peopleModels(source: RuntimeSource, input: TurnInput, models: Models, presence: Presence | null = null, others = true, cut: PeopleCut = {}): Budgeted {
  const { snapshot, runtime } = source;
  const present = new Set(runtime.configuration?.presentEntityIds ?? []);
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const distance = distances(source, models);
  const order = companyOrderOf(source, input);
  // Only the speaker's private card on a direct question. The public cast, mechanics and world
  // stay with the referee. A split bookkeeper still gets the records required to apply changes.
  const focus = cut.records ? null : directSpeaker(source, input);
  const named = nameLookup(input.input);
  const rows = [...models.values()].map((model) => {
    if (focus && model.actorId !== focus) return null;
    const row = snapshot.entities.find((e) => e.id === model.actorId);
    if (!row) return null;
    const mentioned = named(row.name);
    // DM_PROMPT_DIET_1 P3: by presence — in the scene whole, named this session the core, everyone else one line.
    const tier: "present" | "relevant" | "other" = presence ? ({ scene: "present", session: "relevant", other: "other" } as const)[presence.tierOf(row.id)]
      : present.has(row.id) || controlled.has(row.id) || row.id === input.companionId ? "present"
      : mentioned || !!profileOf(row).important || distance(row.id) === 1 ? "relevant" : "other";
    return { row, model, tier, rank: tier === "present" ? 0 : tier === "relevant" ? 1 : 2 };
  }).filter((entry): entry is NonNullable<typeof entry> => entry !== null && (others || entry.tier !== "other") && (!cut.keep || cut.keep(entry.row.id)))
    .sort((a, b) => a.rank - b.rank || seatRank(order, a.row.id) - seatRank(order, b.row.id) || a.row.name.localeCompare(b.row.name));
  // A high retrieval tier can mean the player just mentioned this person. Presence comes from the record.
  const location = (id: string) => present.has(id) || controlled.has(id) || id === input.companionId
    ? "in the scene" : "absent, reference only, cannot witness this scene";
  const signatureLine = (model: CharacterModel) => { if (cut.tics === false) return ""; const uses = recentSignatureUses(snapshot.scenes, model); return Object.keys(uses).length
    ? ` — sounded in the last scenes: ${Object.entries(uses).map(([phrase, n]) => `«${phrase}» ×${n}`).join(", ")} (vary; a tic once a scene at most)` : ""; };
  // Findings S3 §6: a person in the scene brings their voice block, in their card (and a present person without a model, the block alone).
  const voices = innerVoices(source.privateState);
  const voiceOf = (row: Entity) => { const text = innerVoiceFor(row, voices); return text ? `\n  ${innerVoiceLine(text)}` : ""; };
  const unmodelled = (order ? inCompanyOrder(snapshot.entities, (row) => row.id, order) : snapshot.entities).filter((row) => (row.kind === "npc" || row.kind === "companion") && !models.has(row.id) && (!focus || row.id === focus) &&
    (present.has(row.id) || controlled.has(row.id) || row.id === input.companionId) && innerVoiceFor(row, voices) && (!cut.keep || cut.keep(row.id)))
    .map((row) => ({ label: row.name, text: `- ${row.name} (${row.id}, in the scene)${voiceOf(row)}` }));
  const entries = [...rows.map(({ row, model, tier }) => tier === "present"
    ? { label: row.name, text: `- ${row.name} (${row.id}, ${location(row.id)}) — model: ${modelText(snapshot, model, characterSpeechOff(source))}${signatureLine(model)}${voiceOf(row)}` }
    : tier === "relevant" ? { label: row.name, text: `- ${row.name} (${row.id}) — core: ${modelCore(source, model)}` }
      : { label: row.name, text: `- ${row.name} (${row.id}): ${clipChars(model.current.goal ?? model.identity.wants[0] ?? model.identity.observableVoice, 160)}` }), ...unmodelled];
  const modelBudget = presence ? PRESENCE_MODELS : memoryBudgets(source).models;
  // A long personal history used to drop the entire witness. Compress oversized present cards
  // before the normal whole-entry trim. Keep a cue match, the first commitment and the latest event.
  const onstage = rows.filter((entry) => entry.tier === "present");
  if (onstage.reduce((total, _, index) => total + estimateTokens(entries[index].text) + 1, 0) > modelBudget) {
    const share = Math.floor(modelBudget / onstage.length);
    for (const [index, { model, row }] of onstage.entries()) {
      if (estimateTokens(entries[index].text) + 1 <= share) continue;
      const recent = model.episodes.at(-1);
      const { episode: match, belief } = personalMatch(model, input.input, row.name);
      const kept = [...new Set([match, model.episodes[0], recent])].flatMap((e) => e ? [{
        meaning: e === match ? e.meaning : clipChars(e.meaning, 180), via: episodeAccess(e),
      }] : []);
      const beliefs = [...new Set([...(belief ? [belief] : []), ...model.beliefs.slice(-2)])].map((b) => ({
        id: beliefHandle(model.actorId, b, model.beliefs.indexOf(b)), aboutActorId: b.aboutActorId,
        text: b === belief ? b.text : clipChars(b.text, 110), via: b.via ?? "unspecified", confidence: b.confidence }));
      const ties = model.relationships.flatMap((r) => {
        const person = snapshot.entities.find((e) => e.id === r.actorId);
        return person && (person.kind === "player" || controlled.has(person.id) || named(person.name))
          ? [{ who: person.name, affection: r.affection, trust: r.trust, respect: r.respect, hurt: r.unresolvedHurt }] : [];
      });
      const compact = { witness: "This person alone. Partial memory.", episodes: kept, beliefs,
        current: model.current, relationships: ties.slice(0, 2), voice: clipChars(model.identity.observableVoice, 120) };
      entries[index].text = `- ${row.name} (${row.id}, ${location(row.id)}) — model: ${json(compact)}`;
    }
  }
  const budgeted = withinBudget(entries, modelBudget, cut.title ?? "Character Models (private; full for people in the scene, the core for people mentioned or relevant, one line for the rest; identity is fixed, current state and episodes evolve with note_character):");
  const statblocks = Object.entries((source.privateState.npc as JsonObject | undefined) ?? {})
    .filter(([key, value]) => key.startsWith("statblock_") && typeof value === "string" && (!(cut.statKeep ?? cut.keep) || (cut.statKeep ?? cut.keep)!(key.slice("statblock_".length))))
    .map(([key, value]) => { const actor = snapshot.entities.find((row) => row.id === key.slice("statblock_".length)); return actor ? `- ${actor.name}: ${clipChars(String(value), 600)}` : null; })
    .filter(Boolean);
  if (statblocks.length) budgeted.text += `${budgeted.text ? "\n" : ""}Stat blocks (private):\n${statblocks.join("\n")}`;
  return budgeted;
}

/** The codex of people (stable within a session): identity, relation, faction,
 * home, importance — important first, then by relationship distance; never a
 * model (those are the tail's, by presence). */
function codexOfPeople(source: RuntimeSource, input: TurnInput, models: Models, presence: Presence | null = null, others = true, cut: PeopleCut = {}): Budgeted {
  const { snapshot, runtime } = source;
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const present = new Set(runtime.configuration?.presentEntityIds ?? []);
  const people = snapshot.entities.filter((row) => (row.kind === "npc" || row.kind === "companion") && !controlled.has(row.id));
  const distance = distances(source, models);
  // Stable order (no input-dependent sorting, so the block caches): important first, then by distance, then by name.
  const rows = people.map((row) => {
    const profile = profileOf(row);
    const model = models.get(row.id) ?? null;
    const important = !!profile.important || model !== null;
    return { row, profile, model, important, distance: distance(row.id) };
  }).sort((a, b) => Number(b.important) - Number(a.important) || a.distance - b.distance || a.row.name.localeCompare(b.row.name));
  // DM_PROMPT_DIET_1 P3: the codex by presence under its share of the ≈ 8k cap — the people in the scene whole, the people
  // named this session in short, everyone else one line; who is left out is counted, never listed by ID.
  if (presence) {
    const rank = { scene: 0, session: 1, other: 2 } as const;
    // P1: the writer's scene packet leaves everyone else to the bookkeeper's page (no line at all).
    const tiered = rows.map((entry) => ({ ...entry, tier: presence.tierOf(entry.row.id) })).filter((entry) => (others || entry.tier !== "other") && (!cut.keep || cut.keep(entry.row.id))).sort((a, b) => rank[a.tier] - rank[b.tier]);
    const lines = tiered.map(({ row, profile, tier }) => {
      const faction = profile.factionId ? snapshot.entities.find((e) => e.id === profile.factionId)?.name ?? null : null;
      if (tier === "scene") {
        const home = profile.homePlaceId ? snapshot.locations.find((l) => l.id === profile.homePlaceId)?.name ?? null : null;
        return { label: row.name, text: `- ${json({ id: row.id, name: row.name, kind: row.kind,
          ...(!present.has(row.id) && row.id !== input.companionId ? { absent: true } : {}),
          details: clipChars(row.details, 400), ...(profile.relation ? { relation: profile.relation } : {}),
          ...(faction ? { faction } : {}), ...(home ? { home } : {}), ...(profile.important ? { important: true } : {}), ...(profile.unmet ? { notMetYet: true } : {}) })}` };
      }
      if (tier === "session") return { label: row.name, text: `- ${row.name} (${row.id}${faction ? `, ${faction}` : ""}${profile.relation?.group ? `, ${profile.relation.group}` : ""}): ${clipChars(row.details, 140)}` };
      return { label: row.name, text: `- ${row.name} (${row.id}${faction ? `, ${faction}` : ""})` };
    });
    const kept = withinBudget(lines, PRESENCE_CODEX, cut.title ? `${cut.title} — codex:` : "Codex of people (in the scene whole, named this session in short, everyone else one line; their private Character Models are in the session tail):");
    if (kept.dropped.length) kept.text += `\n${kept.dropped.length} more people are in the records (refer to them by their exact name).`;
    return kept;
  }
  const entries = rows.map(({ row, profile }) => {
    const faction = profile.factionId ? snapshot.entities.find((e) => e.id === profile.factionId)?.name ?? null : null;
    const home = profile.homePlaceId ? snapshot.locations.find((l) => l.id === profile.homePlaceId)?.name ?? null : null;
    const head = { id: row.id, name: row.name, kind: row.kind, details: clipChars(row.details, 400),
      ...(profile.relation ? { relation: profile.relation } : {}), ...(faction ? { faction } : {}), ...(home ? { home } : {}),
      ...(profile.important ? { important: true } : {}),
      ...(profile.unmet ? { notMetYet: "the hero has not met this person; the player's screens hide them until your narration names them" } : {}) };
    return { label: row.name, text: `- ${json(head)}` };
  });
  const budgeted = withinBudget(entries, memoryBudgets(source).codex, heading(source, "Codex of people (public identity; their private Character Models are in the session tail):"));
  // Dropped people still exist for the DM: names and IDs only.
  if (budgeted.dropped.length) {
    const names = rows.filter((r) => budgeted.dropped.includes(r.row.name)).map((r) => `${r.row.name} (${r.row.id})`);
    budgeted.text += `\nAlso known (details in the current state): ${names.join(", ")}`;
  }
  return budgeted;
}

function factions(source: RuntimeSource): Budgeted {
  const { snapshot } = source;
  const rows = snapshot.entities.filter((row) => row.kind === "faction");
  const privateNotes = (source.privateState.faction as JsonObject | undefined) ?? {};
  const entries = rows.map((row) => {
    const profile = profileOf(row);
    const members = snapshot.entities.filter((e) => profileOf(e).factionId === row.id).map((e) => e.name);
    return { label: row.name, text: `- ${json({ id: row.id, name: row.name, publicNote: clipChars(row.details, 500), standing: profile.faction?.relation ?? "unknown",
      ...(members.length ? { knownMembers: members } : {}) })}` };
  });
  for (const [key, value] of Object.entries(privateNotes))
    if (typeof value === "string") entries.push({ label: key, text: `- private faction note ${key}: ${clipChars(value, 600)}` });
  return withinBudget(entries, DOSSIER_BUDGETS.layer3.factions, heading(source, "Factions (public standing as the hero knows it; private notes marked):"));
}

type RewardTerms = { currency: string | null; amount: number | null; items: { name: string; quantity: number }[]; note: string | null; issuerId: string | null; paidOperationId: string | null };
function rewardTermsOf(source: RuntimeSource, quest: Quest): RewardTerms | null {
  const facts = source.privateState.fact;
  const raw = facts && typeof facts === "object" && !Array.isArray(facts) ? facts[`quest_reward_${quest.id}`] : undefined;
  if (typeof raw !== "string") return null;
  try { return JSON.parse(raw) as RewardTerms; } catch { return null; }
}
function journal(source: RuntimeSource, which: "stable" | "open" = "open"): Budgeted {
  const { snapshot } = source;
  const name = (id: string | null | undefined) => (id ? snapshot.entities.find((e) => e.id === id)?.name ?? id : null);
  const place = (id: string) => snapshot.locations.find((l) => l.id === id)?.name ?? id;
  const line = (quest: Quest) => {
    const kind = quest.kind ?? "quest";
    const detail = quest.detail ?? {};
    const terms = kind === "quest" ? rewardTermsOf(source, quest) : null;
    const entry: Record<string, unknown> = { id: quest.id, kind, title: quest.title, status: quest.status, description: clipChars(quest.description, 500) };
    if (detail.steps?.length) entry.steps = detail.steps.map((s) => `${s.done ? "[x]" : "[ ]"} ${s.text}`);
    if (detail.locationIds?.length) entry.places = detail.locationIds.map(place);
    if (detail.counterpartId) entry.counterpart = name(detail.counterpartId);
    if (typeof detail.dueWorldMinutes === "number") entry.due = worldDay(detail.dueWorldMinutes, longRestEnds(source.runtime.restRecords));
    if (typeof detail.appointmentLeadMinutes === "number") entry.appointmentLeadMinutes = detail.appointmentLeadMinutes;
    if (detail.owed) entry.owed = detail.owed;
    if (terms) entry.rewardTerms = { ...(terms.currency ? { money: `${terms.amount} ${terms.currency}` } : {}),
      ...(terms.items?.length ? { items: terms.items.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`) } : {}),
      ...(terms.note ? { note: terms.note } : {}), issuer: name(terms.issuerId), paid: !!terms.paidOperationId };
    return `- ${json(entry)}`;
  };
  const order = ["arc", "quest", "thread", "debt", "promise"];
  const open = snapshot.quests.filter((q) => q.status === "open" && q.kind !== "arc").sort((a, b) => order.indexOf(a.kind ?? "quest") - order.indexOf(b.kind ?? "quest") || a.title.localeCompare(b.title));
  const arc = snapshot.quests.filter((q) => q.status === "open" && q.kind === "arc");
  const closed = snapshot.quests.filter((q) => q.status !== "open").sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6);
  if (which === "stable") {
    const entries = [...arc.map((q) => ({ label: q.title, text: line(q) })), ...closed.map((q) => ({ label: q.title, text: line(q) }))];
    return withinBudget(entries, Math.floor(DOSSIER_BUDGETS.layer3.journal / 2), heading(source, "Journal, the long lines (the main arc with its steps; the last closed quests, threads, debts and promises):"));
  }
  const entries = open.map((q) => ({ label: q.title, text: line(q) }));
  return withinBudget(entries, DOSSIER_BUDGETS.layer3.journal, heading(source, "Journal, open now (quests with their server-kept reward terms, open threads, debts and promises):"));
}

function pinnedFacts(source: RuntimeSource): Budgeted {
  const pins = source.snapshot.campaign.pinned_facts ?? [];
  const entries = pins.map((pin) => ({ label: pin.id, text: `- ${pin.text}` }));
  return withinBudget(entries, DOSSIER_BUDGETS.layer3.pinned, heading(source, "Owner-pinned facts (always true; the owner's word outranks everything but a later owner correction):"));
}

const RESERVED_FACTS = new Set(["notebook", "notebook_session", "ledger", "variety", "metrics", "depth_state", TIME_CHECK_KEY, HIDDEN_LAYER_KEY, TURN_CARD_KEY]);
// Findings S3 §6: a person's voice block travels in their card (peopleModels), never in the general notes.
const serverKept = (_kind: string, key: string) => isLevelingKey(key) || key.startsWith("world_") || key.startsWith("act_") || key.startsWith("quest_reward_") || key.startsWith("paid_grant_") || key.startsWith("holding_") || key.startsWith("plan_") || RESERVED_FACTS.has(key) || isInnerVoiceKey(key) || isContentKey(key) || key.startsWith(FOLD_PREFIX) || key.startsWith(HANDLES_PREFIX) || key === SCENE_BASE_KEY;
/** Fix run B1/B2: the owner's secrets and the hidden layer head the private notes and are never budget-dropped; the
 * notes follow in priority order (open clocks and consequences, open facts newest first, closed ones last) with their
 * validity, so a budget drops the closed notes first. */
function privateSecrets(source: RuntimeSource, input: Pick<TurnInput, "input"> | null = null): Budgeted {
  // Game player 2: a pure-simulation campaign has no secrets and no hidden layer — none reach the DM even if stored.
  const pure = parseDmOptions(source.dmOptions).pureSimulation;
  const owner = pure ? "" : ownerSecretsText(source);
  // Multi-hero 1, fix A2: a company layer's own list of puzzles, threats and rewards follows the round's order.
  const order = companyOrderOf(source, input);
  const stored = pure ? "" : hiddenLayerOf(source);
  const layer = order ? orderCompanyLines(stored, order.map((id) => source.snapshot.entities.find((row) => row.id === id)?.name ?? "")) : stored;
  const head = [owner ? `${heading(source, "The owner's own secrets (DM-only; build on them, never contradict them):")}\n${owner}` : "", layer].filter(Boolean).join("\n\n");
  const validity = (note: PrivateNote) => note.until !== null ? ` (closed — was true${note.since !== null ? ` from ${worldDay(note.since)}` : ""} until ${worldDay(note.until)})`
    : note.since !== null ? ` (since ${worldDay(note.since)})` : "";
  const entries = rankNotes(privateNotes(source.privateState, serverKept)).map((note) => ({ label: `${note.kind}:${note.key}`,
    text: `- ${note.kind} ${note.key}${validity(note)}: ${clipChars(note.text, 800)}` }));
  const notes = withinBudget(entries, memoryBudgets(source).secrets, heading(source, "Private DM notes (never shown to the player; facts, clocks, consequences; set, advance or close them with note_world; recall finds closed and older ones):"));
  return { text: [head, notes.text].filter(Boolean).join("\n\n"), dropped: notes.dropped, used: notes.used + (head ? estimateTokens(head) : 0) };
}
/** Fix run B2 (4): the memory gauge of the owner panel — the private notes against their budget. */
export function privateNotesGauge(source: RuntimeSource): { used: number; budget: number; notes: number; closed: number; dropped: number; hiddenLayer: boolean; pureSimulation: boolean;
  /** FIX_S4 11c: the act the story is in by the act plan (the plan itself stays DM-private); null without a plan. */
  act: number | null } {
  const all = privateNotes(source.privateState, serverKept);
  const result = privateSecrets(source);
  // Game player 2: «pure simulation» has no layer by design — the gauge says so instead of «not yet».
  const pureSimulation = parseDmOptions(source.dmOptions).pureSimulation;
  return { used: result.used, budget: memoryBudgets(source).secrets, notes: all.length, closed: all.filter((note) => note.until !== null).length,
    dropped: result.dropped.length, hiddenLayer: !pureSimulation && !!hiddenLayerOf(source), pureSimulation, act: pureSimulation ? null : currentActNumber(source) };
}

function offScreenPlans(source: RuntimeSource): Budgeted {
  const plans = allPlans(source.privateState).filter((plan) => plan.status === "open");
  const local = localTraces(source.privateState, source.snapshot.publicState.current_location_id, source.runtime.worldMinutes);
  const next = firstInterruption(source.privateState, source.snapshot.publicState.current_location_id, source.runtime.worldMinutes, 525600);
  const entries = plans.map((plan) => ({ label: plan.key, text: `- ${json({ key: plan.key,
    actor: plan.actorId ? source.snapshot.entities.find((e) => e.id === plan.actorId)?.name ?? plan.actorId : "the world",
    goal: clipChars(plan.goal, 600), due: worldDay(plan.dueWorldMinutes), consequence: plan.consequence, warning: plan.warning || null,
    ...(plan.returnTrace ? { settlesIfAbsentAt: plan.returnTrace.place } : {}) })}` }));
  if (local.length) entries.unshift({ label: "local consequences", text: (source.snapshot.campaign.language === "ru"
    ? `Только для ведущего. Покажи лишь доступный восприятию след. Причина и чужие знания требуют доказательств. После показа сними подсказку только через ${RETIRE_SIGN}, без close.`
    : `Local changes, private. Show only perceptible signs. Do not give away the cause or assume anyone knows. Retire a used sign only with ${RETIRE_SIGN}, never close.`) + " " + json(local) });
  if (next) {
    const signs = clipChars(next.warnings.join(" / "), 320);
    entries.unshift({ label: "next local change", text: source.snapshot.campaign.language === "ru"
      ? `Если герой ждёт здесь, через ${next.elapsed} мин. он сможет вмешаться. Покажи только доступное восприятию: ${signs}. Выполни заранее заявленное действие и остановись. advance_time waiting=true.`
      : `If waiting here, the hero can intervene in ${next.elapsed} minutes. Show only what reaches them: ${signs}. Include their declared response and stop. advance_time waiting=true.` });
  }
  return withinBudget(entries, DOSSIER_BUDGETS.layer3.plans, heading(source, "Off-screen plans (private; the receipts of time passing list those that came due; resolve with note_world planStatus):"));
}

function notebook(source: RuntimeSource): Budgeted {
  const facts = source.privateState.fact;
  const text = facts && typeof facts === "object" && !Array.isArray(facts) && typeof facts.notebook === "string" ? facts.notebook : "";
  if (!text.trim()) return { text: "", dropped: [], used: 0 };
  const clipped = clipTokens(text, DOSSIER_BUDGETS.layer3.notebook);
  return { text: `${heading(source, "DM prep notebook (private; written between sessions — situations, not plot; ripe seeds; what engaged the player):")}\n${clipped}`,
    dropped: clipped === text ? [] : ["notebook tail"], used: estimateTokens(clipped) };
}

/** The likes note in two parts (polish item 15). Fix run A2: the player's own words (the wizard and the
 * owner's edits; the DM never rewrites them) are stable and travel in the cached world layer
 * (`ownerLikes`); the DM's own observations stay in the tail, newest last, and finish_turn playerLikes
 * appends to them — never rewrites them whole (item 71: a rewrite dropped the owner's DC rule). */
/** Findings S3 §1 (DM_TONE_1 step 4): «Что мне нравится в играх» reaches the DM as a person's words about what they enjoy,
 * not as a specification (its Russian is in HEADERS_RU). */
export const OWNER_LIKES_HEADER = "What the owner — the person you play with — enjoys in games, in their own words (from the wizard and their edits). A person telling you what they like, not a specification: let it guide your choices; it is theirs, so never rewrite it:";
export function ownerLikes(source: RuntimeSource): string {
  const likes = (source.snapshot.campaign.player_likes ?? "").trim();
  const theme = (source.snapshot.campaign.theme ?? "").trim();
  return [likes ? `${heading(source, OWNER_LIKES_HEADER)} ${clipChars(likes, 2000)}` : "",
    theme ? `Campaign theme question (return to it in different guises; never moralize, not in every scene): ${clipChars(theme, 400)}` : ""].filter(Boolean).join("\n");
}
/** FIX_S4 item 1: the out-of-game exchanges of this table as records — this session's whole, earlier ones in a line. */
function tableNotes(source: RuntimeSource): Budgeted {
  const { text, dropped } = tableNotesText(tableNotesOf(source.runtime.turns), source.snapshot.publicState.current_session_id ?? null, instructionsRu(source));
  return { text, dropped: dropped ? [`table notes: ${dropped} older exchange(s)`] : [], used: estimateTokens(text) };
}

function playerLikes(source: RuntimeSource): Budgeted {
  const observed = (source.snapshot.campaign.dm_likes ?? "").trim();
  // The newest observations when the notes are long (they are appended, newest last).
  const recent = observed.length > 1200 ? `…${observed.slice(-1200).replace(/^[^\n]*\n/, "")}` : observed;
  const text = recent ? `Your observations of what the player enjoys (newest last; finish_turn playerLikes appends a new line — the notes are never rewritten whole): ${recent}` : "";
  return { text, dropped: [], used: estimateTokens(text) };
}

function attentionLedger(source: RuntimeSource, ledger: AttentionLedger): Budgeted {
  const { snapshot } = source;
  const lines: string[] = [];
  // Multi-hero 1, fix A2: at a company table the party's members are player characters, not companions the DM keeps in
  // focus — the line would name two of the three, by place.
  const company = companyOn(source.dmOptions);
  const controlled = source.runtime.configuration?.controlledEntityIds ?? [];
  const companions = Object.entries(ledger.companions).filter(([id]) => !company || !isPlayerCharacter(snapshot.entities.find((e) => e.id === id), controlled, true))
    .map(([id, since]) => ({ name: snapshot.entities.find((e) => e.id === id)?.name ?? null, since }))
    .filter((row): row is { name: string; since: number } => row.name !== null).sort((a, b) => b.since - a.since);
  if (companions.length) lines.push(`companions, sessions since last in focus: ${companions.map((row) => `${row.name} ${row.since}`).join("; ")}`);
  // MERGE_ROUND_3 Part 4: the oldest thread gone quiet is the ledger's line on the «this turn» card, not repeated here
  const carded = ledgerCardThread(source)?.id ?? null;
  const threads = Object.entries(ledger.threads).filter(([id]) => id !== carded).map(([id, since]) => ({ title: snapshot.quests.find((q) => q.id === id && q.status === "open")?.title ?? null, since }))
    .filter((row): row is { title: string; since: number } => row.title !== null).sort((a, b) => b.since - a.since);
  if (threads.length) lines.push(`open threads, debts, promises and quests, sessions since last touched: ${threads.map((row) => `«${row.title}» ${row.since}`).join("; ")}`);
  if (!lines.length) return { text: "", dropped: [], used: 0 };
  const text = `Attention ledger (session ${ledger.session}; a story that has not sounded for a while deserves a scene — a hint, not a quota):\n- ${lines.join("\n- ")}`;
  return { text: clipTokens(text, DOSSIER_BUDGETS.layer3.ledger), dropped: [], used: Math.min(estimateTokens(text), DOSSIER_BUDGETS.layer3.ledger) };
}

/** Fix S3-pre A-15: the first turn's line (its Russian in HEADERS_RU). */
export const FIRST_TURN_COMPANIONS = "This is the campaign's first turn: the people the owner marked as going with the hero («С героем идут» / «Going with the hero» above) are recorded as companions in this turn — upsert_character kind companion, party true — with what the set-up says of them.";

function adventureGuidance(source: RuntimeSource): Budgeted {
  const context = source.adventureContext as { title?: string; premise?: string; pacing?: { kind?: string; custom?: string | null }; boundaries?: string[] } | undefined;
  if (!context?.title) return { text: "", dropped: [], used: 0 };
  const pacing = context.pacing?.kind ?? "open";
  const pace = { quick: "a quick adventure: one sitting, converge soon, few detours", evening: "an evening adventure: a few hours of play, a clear arc with room for one detour",
    mini_arc: "a mini arc: several sessions, several threads converging", open: "open play: no planned convergence", custom: context.pacing?.custom ?? "custom pacing" }[pacing] ?? pacing;
  // Fix run F (item 15): the owner writes his adventure's set-up here (who goes with the hero, the job, the places) —
  // the whole text reaches every turn while the adventure is active, and what it states is established.
  const premise = clipTokens((context.premise ?? "").trim(), DOSSIER_BUDGETS.layer3.adventure - 400);
  // Fix S3-pre A-15: the people the owner marked as going with the hero join the party in the campaign's first turn.
  const firstTurn = !source.runtime.turns.some((turn) => turn.status === "committed" && turn.mode === "game");
  const companions = firstTurn && /(С героем ид[уё]т|Going with the hero)/iu.test(context.premise ?? "") ? `\n${heading(source, FIRST_TURN_COMPANIONS)}` : "";
  const text = `Active adventure «${context.title}» — the owner's set-up for it. The starting situation is established for this adventure. Later actions and corrections supersede it. Never replay the opening, reset a resolved situation or accept a job for the player. Pacing guides density only:\n${premise}\nPacing: ${pace}. Rewards: reward power follows the party's actual level and resources in the state; invent no reward power beyond what the world established; loot is what the place plausibly holds.${companions}`;
  return { text: clipTokens(text, DOSSIER_BUDGETS.layer3.adventure), dropped: [], used: Math.min(estimateTokens(text), DOSSIER_BUDGETS.layer3.adventure) };
}

type MemoryRow = { text: string; attribution: string | null; authority: string; unresolved: boolean };
const memoryLine = (row: MemoryRow) =>
  `- [${row.authority}${row.unresolved ? ", unresolved" : ""}${row.attribution ? `, ${row.attribution}` : ""}] ${row.text}`;
/** The campaign's chapters (polish item 22): the «Ранее в…» of the closed
 * sessions, newest first, written by the Stage 4 digest — the one memory of a
 * loop campaign, in place of the legacy summaries. Slow-moving, so cached. */
function sessionRecaps(source: RuntimeSource): Budgeted {
  const sessions = source.snapshot.sessions.filter((row) => row.status === "closed" && row.recap.trim())
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const entries = sessions.map((row, index) => ({ label: `session ${row.title}`, text: `- ${index === 0 ? "(the last session) " : ""}«${row.title}»: ${clipChars(row.recap.trim(), 1200)}` }));
  return withinBudget(entries, DOSSIER_BUDGETS.layer3.memory, heading(source, "Previous sessions («Ранее в…», newest first; what the player knows):"));
}

/** Retrieved memory rows change with every turn and input: volatile layer. Polish 2 §4: a public row
 * that the history window already quotes verbatim is left out (the recent scenes travel once, cached). */
function memoryRecent(source: RuntimeSource, inWindow: Set<string> = new Set(), canonByPages = false): Budgeted {
  const memory = source.memory;
  if (!memory) return { text: "", dropped: [], used: 0 };
  const parts: string[] = [];
  const fold = (text: string) => text.replace(/\s+/g, " ").trim();
  // DM_PROMPT_DIET_1 P2: with the canon by pages, the canon's rows come through recall, not the retrieval.
  const historical = memory.historical.filter((row) => !inWindow.has(fold(row.text)) && !(canonByPages && row.authority === "canon"));
  if (historical.length) parts.push(`${heading(source, "Retrieved memory (public, quoted; the recent scenes are above):")}\n${historical.map(memoryLine).join("\n")}`);
  // Never bring another witness's private record back as an unattributed historical quote.
  // This also avoids replaying a superseded belief on the legacy speech layer.
  const privateRows = memory.privateHistorical.filter((row) => !/"key"\s*:\s*"(?:rewound"|character_|voice_)/u.test(row.text));
  if (privateRows.length) parts.push(`${heading(source, "Recent and retrieved private memory (DM-only):")}\n${privateRows.map(memoryLine).join("\n")}`);
  if (memory.checkpoint) parts.push(`Resume point: ${json(memory.checkpoint.resume)}`);
  const text = parts.join("\n\n");
  const clipped = clipTokens(text, DOSSIER_BUDGETS.layer4.memory);
  return { text: clipped, dropped: clipped === text ? [] : ["retrieved memory tail"], used: estimateTokens(clipped) };
}

/** Polish 2 §4: the conversation so far — the public scene rows (the player's lines, the narration,
 * the notes; the opening included) as append-only blocks, oldest first, within item 8's budget for
 * the scenes and the exchanges. A block's text never changes once written (a committed turn is
 * history), so the cache finds the prefix up to the previous turn at the block boundaries and each
 * turn writes only its own rows. When the window is full, the oldest rows leave in buckets of
 * HISTORY_BUCKET rows («компактно»; the wider presets slide in bigger buckets), not one per turn: one rewrite every
 * eight turns or so, instead of every turn. */
export const HISTORY_BUDGET = DOSSIER_BUDGETS.layer4.scenes + DOSSIER_BUDGETS.layer4.exchanges;
export const HISTORY_BUCKET = MEMORY_PRESETS.compact.bucket;
/** Fix run A2 (item 23): the budgets of the campaign's «Память ведущего» preset (the DM options). */
export function memoryBudgets(source: RuntimeSource) {
  return MEMORY_PRESETS[parseDmOptions(source.dmOptions).memory];
}
export function historyBudget(source: RuntimeSource): number {
  return memoryBudgets(source).history;
}
export function conversationHistory(source: RuntimeSource): { blocks: string[]; dropped: string[]; used: number; rows: number; bodies: string[] } {
  const HISTORY_BUDGET = historyBudget(source);
  const bucket = memoryBudgets(source).bucket;
  const rows = source.snapshot.scenes.map((row) => `[${row.role}] ${row.body}`);
  const bodies = source.snapshot.scenes.map((row) => row.body.replace(/\s+/g, " ").trim());
  const costs = rows.map((text) => estimateTokens(text) + 2);
  let start = rows.length, used = 0;
  while (start > 0 && used + costs[start - 1] <= HISTORY_BUDGET) { start--; used += costs[start]; }
  if (start > 0) {
    start = Math.min(rows.length, Math.ceil(start / bucket) * bucket);
    used = costs.slice(start).reduce((sum, cost) => sum + cost, 0);
  }
  const kept = rows.slice(start);
  if (!kept.length) return { blocks: [], dropped: start > 0 ? ["older scenes before the window"] : [], used: 0, rows: 0, bodies: [] };
  const blocks = kept.map((text, index) => (index === 0 ? `${heading(source, "Recent scenes and exchanges (oldest first; the conversation so far, public):")}\n${text}` : text));
  return { blocks, dropped: start > 0 ? ["older scenes before the window"] : [], used, rows: kept.length, bodies: bodies.slice(start) };
}

/** A public page for Teach DM and table questions. Select fields even for direct provider calls with an
 * unprojected source. No game page, hidden rolls, private folds, world packets, models or adventure prep. */
export function publicTableBlocks(source: RuntimeSource): DmSystemBlock[] {
  const roster = rosterView(source, null);
  const { snapshot, runtime } = roster;
  const language = snapshot.settings.values.language === "ru" ? "Russian" : "English";
  const campaign = [
    `Campaign: ${snapshot.campaign.title}. Campaign language: ${language}.`,
    `Rules: ${snapshot.settings.values.rulesSystem ?? "campaign rules"}.`,
    describeStyle((snapshot.settings.values.dmStyle ?? null) as Record<string, unknown> | null, language === "Russian"),
    pinnedFacts(source).text,
    sessionRecaps(source).text,
  ].filter(Boolean).join("\n\n");
  const place = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id);
  const here = new Set(runtime.configuration?.presentEntityIds ?? []);
  const publicNow = [
    `At the table: ${worldDay(runtime.worldMinutes, longRestEnds(runtime.restRecords))}${place ? `, ${place.name}` : ""}.`,
    `Present: ${snapshot.entities.filter((row) => here.has(row.id)).map((row) => row.name).join(", ")}.`,
    partyStatus(roster),
    tableNotes(source).text,
  ].filter(Boolean).join("\n\n");
  const history = dietHistory({ ...source, privateState: {} }, worldDay);
  return [
    { text: campaign, cache: true, ttl: "1h" },
    ...(history.blocks.length ? [{ text: history.blocks.join("\n"), cache: true, ttl: "5m" as const }] : []),
    { text: publicNow, cache: false },
  ];
}

/** PLAY_4_FIXES_2 item 2: the one line a rewind leaves the DM (`rpg_rewind` writes it into the restored timeline's private
 * facts), shown until a game turn commits after the rewind. */
export function rewoundLine(source: Pick<RuntimeSource, "privateState" | "runtime">): { undoneByARewind?: string } {
  const bucket = source.privateState?.fact;
  const raw = bucket && typeof bucket === "object" && !Array.isArray(bucket) ? (bucket as Record<string, unknown>).rewound : undefined;
  if (typeof raw !== "string") return {};
  let parsed: { after?: unknown; note?: unknown };
  try { parsed = JSON.parse(raw); } catch { return {}; }
  const last = source.runtime.turns.filter((turn) => turn.status === "committed" && (turn.mode === "game" || turn.mode === "companion")).at(-1);
  return typeof parsed.note === "string" && last?.id === parsed.after ? { undoneByARewind: parsed.note } : {};
}

/** MAPS_2 Part 3: the last committed game turn's things in sight, as lines («the lighter (boat, n 200 ft, moving)»). */
export function lastInSight(turns: readonly PublicTurn[], operationId: string): { inSightAtTheEndOfLastTurn?: string[] } {
  const last = turns.filter((turn) => turn.status === "committed" && turn.mode === "game" && turn.id !== operationId).at(-1);
  const things = inSightOf(last?.inSight);
  return things.length ? { inSightAtTheEndOfLastTurn: things.map(sightLine) } : {};
}

function currentState(source: RuntimeSource, input: TurnInput, presence: Presence | null = null): { text: string; dropped: string[]; corrections: string } {
  const { snapshot, runtime } = source;
  const config = runtime.configuration;
  const present = new Set(config?.presentEntityIds ?? []);
  const controlled = new Set(config?.controlledEntityIds ?? []);
  const place = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id);
  // Fix run D (§1, §2): a wallet, never currency counters; counters with their names; the sheet of schema 2.
  const counters = (resources: Record<string, number>) => Object.fromEntries(Object.entries(resources).filter(([key]) => !key.startsWith("currency_")));
  // Fix S3-accept Г3: the party's AC and saves as the server counts them (5e: worn things and effects), the number the
  // player's sheet shows and `combat attack` uses — the sheet's own armorClass is the old record.
  const fifth = isFifthEdition(snapshot.settings?.values?.rulesSystem);
  const counted = (row: Entity) => {
    const derived = deriveSheet5e({ entity: row, items: snapshot.items, language: snapshot.campaign.language });
    return { counted: { ...(derived.ac ? { armourClass: derived.ac.value, how: derived.ac.text } : {}),
      ...(derived.saves.length ? { saves: Object.fromEntries(derived.saves.map((save) => [save.label, save.value])) } : {}) } };
  };
  // Multi-hero 1: at a company table every controlled party member reads as the player record does — kind player, role
  // player character — so no record stands out as the hero.
  const company = companyOn(source.dmOptions);
  const pc = (row: Entity) => company && (row.kind === "player" || (row.kind === "companion" && controlled.has(row.id)));
  // Fix A2: the player characters first, in the round's order (at any other table, the records as they are).
  const order = companyOrderOf(source, input);
  const rows = order ? inCompanyOrder(snapshot.entities, (row) => row.id, order) : snapshot.entities;
  // DM_PROMPT_DIET_1 P3: by presence the state lists the people in the scene and named this session (the rest are the codex's lines).
  const listed = (row: Entity) => !presence || presence.tierOf(row.id) !== "other" || controlled.has(row.id) || present.has(row.id);
  const entities = rows.filter((row) => row.kind !== "faction" && listed(row)).map((row) => {
    const wallet = walletOfEntity(row);
    const labels = row.public_profile?.counterLabels;
    return { id: row.id, name: row.name, kind: pc(row) ? "player" : row.kind,
      role: pc(row) ? "player character" : row.kind === "player" ? "hero" : controlled.has(row.id) ? "party" : undefined,
      present: present.has(row.id), hp: row.hp, maxHp: row.max_hp, stats: row.stats, resources: counters(row.resources),
      ...(Object.keys(wallet).length ? { wallet } : {}), ...(labels && Object.keys(labels).length ? { counterLabels: labels } : {}),
      conditions: row.conditions, slots: row.equipment_slots.map((slot) => slot.id), details: clipChars(row.details, 300),
      ...((row.kind === "player" || controlled.has(row.id)) && row.character_sheet ? { sheet: dmSheetView(row.character_sheet as AnySheet, snapshot.settings.values.language) } : {}),
      ...(fifth && (row.kind === "player" || controlled.has(row.id)) ? counted(row) : {}) };
  });
  const factionRows = snapshot.entities.filter((row) => row.kind === "faction").map((row) => ({ id: row.id, name: row.name, kind: "faction" }));
  const listedIds = new Set(rows.filter((row) => row.kind !== "faction" && listed(row)).map((row) => row.id));
  const placeStorages = new Set(snapshot.storages.filter((row) => row.kind !== "place" || row.detail?.locationId === place?.id).map((row) => row.id));
  const itemListed = (row: (typeof snapshot.items)[number]) => !presence || (row.owner_entity_id ? listedIds.has(row.owner_entity_id) : row.storage_id ? placeStorages.has(row.storage_id) : true);
  const items = snapshot.items.filter((row) => row.quantity > 0 && itemListed(row)).map((row) => {
    const mech = itemMechanics(row);
    const detail = row.detail ?? {};
    return { id: row.id, name: row.name,
      category: row.category, quantity: row.quantity, owner: row.owner_entity_id, storage: row.storage_id,
      equipped: row.equipped_slot, ...(row.rarity ? { rarity: row.rarity } : {}), description: clipChars(row.description, 300), properties: clipChars(row.mechanics, 300),
      ...(mech.bonuses.length ? { bonuses: mech.bonuses } : {}), ...(mech.hands === 2 ? { hands: 2 } : {}), ...(mech.charges ? { charges: mech.charges } : {}),
      ...(mech.attunement ? { attunement: true } : {}), ...(detail.status ? { status: detail.status, holder: detail.holderId ?? null } : {}) };
  });
  const storages = snapshot.storages.filter((row) => !presence || (row.entity_id ? listedIds.has(row.entity_id) : row.kind !== "place" || row.detail?.locationId === place?.id)).map((row) => {
    const wallet = walletOfStorage(row);
    // MERGE_ROUND_4 item 2: a person's own things are stored as «merchant» (the table's kinds); the page calls them what
    // they are — a person's, or a body's once the person is down (loot search with foe lays a body out)
    const holder = row.entity_id ? snapshot.entities.find((entity) => entity.id === row.entity_id) : undefined;
    const kind = row.kind === "merchant" && holder && (holder.kind === "npc" || holder.kind === "companion") ? (fallen(holder) ? "body" : "person") : row.kind;
    return { id: row.id, name: row.name, kind, owner: row.entity_id, ...(row.detail?.holding ? { holding: row.detail.holding } : {}),
      ...(row.kind === "place" ? { place: row.detail?.locationId ?? null, here: row.detail?.locationId === place?.id } : {}),
      ...(Object.keys(wallet).length ? { wallet } : {}) };
  });
  // Fix run D (§5): the owner's own moves since the DM last touched those things (the owner's word wins).
  const ownerMoves = snapshot.items.filter((row) => row.quantity > 0 && (row.detail?.history ?? []).at(-1)?.event?.startsWith("owner_"))
    .map((row) => ({ at: row.detail!.history!.at(-1)!.at, line: `${row.name}: ${row.detail!.history!.at(-1)!.note}` }))
    .sort((a, b) => b.at - a.at).slice(0, 10).map((row) => row.line);
  const locations = snapshot.locations.map((row) => (presence && !presence.places.has(row.id) ? { id: row.id, name: row.name } : { id: row.id, name: row.name, status: row.status,
    current: row.id === place?.id, description: clipChars(row.description, 500), ...(row.detail?.questIds?.length ? { questIds: row.detail.questIds } : {}) }));
  const quests = snapshot.quests.filter((row) => row.status === "open").map((row) => ({ id: row.id, kind: row.kind ?? "quest", title: row.title }));
  const encounters = runtime.encounters.filter((row) => row.status !== "ended").map((row) => ({ id: row.id, status: row.status,
    round: row.round, summary: row.public_summary,
    participants: runtime.participants.filter((p) => p.encounter_id === row.id).map((p) => ({ entity: p.entity_id, name: p.public_name, position: p.public_position })) }));
  // The lean writer sees only the current bearings and corrections, without the bookkeeper's inventory or IDs.
  const unmet = unmetAnnouncements({ turns: runtime.turns, operationId: input.operationId, entities: snapshot.entities,
    items: snapshot.items, campaignId: snapshot.campaign.id, fifth, language: snapshot.campaign.language });
  const corrections = {
    ...(ownerMoves.length ? { ownerMovesSinceYouLastTouchedThem: ownerMoves } : {}),
    ...lastInSight(runtime.turns, input.operationId),
    ...rewoundLine(source),
    ...(unmet.length ? { yourAnnouncedCorrectionDidNotStand: unmet } : {}),
  };
  const state = { worldMinutes: runtime.worldMinutes, worldDay: worldDay(runtime.worldMinutes, longRestEnds(runtime.restRecords)),
    timeOfDay: `${partOfDay(runtime.worldMinutes, snapshot.campaign.language === "ru" ? "ru" : "en")} (check every «morning / evening / since…» against this clock)`, currentPlace: place ? { id: place.id, name: place.name } : null,
    characters: entities, factions: factionRows, items, storages,
    places: locations, openJournal: quests, activeEncounters: encounters,
    openRests: runtime.restRecords.filter((row) => row.status === "planned").map((row) => ({ id: row.id, kind: row.kind })),
    ...corrections };
  // Polish 2 §4: the recent scenes and exchanges left this volatile block for the append-only history
  // (conversationHistory); «now» keeps only what changes — the state, the counters, the reminder.
  return { corrections: Object.keys(corrections).length ? json(corrections) : "",
    text: `${heading(source, "Current state (before this turn; IDs are the references tools accept):")}\n${json(state)}${snapshot.scenes.length ? "" : "\n\nThe campaign is just beginning: no scenes yet."}`, dropped: [] };
}

function rollMode(source: RuntimeSource): string {
  const values = source.snapshot.settings.values;
  const mode = values.dicePresentation === "hidden" ? "all rolls by the DM, hidden from the player"
    : values.dicePresentation === "all-player-rolls" ? "every player roll is shown to the player"
      : "important player rolls are shown to the player, the rest stay with the DM";
  return `Roll mode: ${mode}${values.interactiveDice ? "; interactive dice are on (a shown check pauses for the player)" : ""}${values.showDc ? "; DCs may be shown" : "; DCs stay hidden"}. Check frequency preference: ${values.checkFrequency}. Difficulty: ${values.difficulty.preset} (recovery ${values.difficulty.recovery}, defeat ${values.difficulty.defeat}).`;
}

/** Polish 3 §2: whose layer 1 the context carries — the game master of today's loop or the writer of the split. */
export type DmContextRole = "dm" | "writer";
export type DmLoopContext = {
  role: DmContextRole;
  compactSingle?: "fight" | "scene";
  /** Short IDs on the current battlefield, derived only from the immutable turn source. */
  combatHandles?: Handles;
  system: DmSystemBlock[];
  /** The blocks by name (the bookkeeper's layers are built from the living part, the tail and «now»);
   * `tailBase` is the tail without this role's cards and the time line, for another role's own cards. */
  parts: { howToDm: string; world: string; history: string[]; living: string; tail: string; tailBase: string; now: string; timeLine: string;
    /** MERGE_ROUND_3 Part 4: the «this turn» card (the end of `now`; empty when nothing waits). */
    card: string };
  /** Polish 3 §7: the cards chosen for this turn (filtered by the role) and the whole library with triggers and roles. */
  craft: { selected: ContextCard[]; library: ContextCard[] };
  /** The player's literal input with its addressee, as the first user message. */
  user: string;
  cachedPrefixBytes: number;
  totalBytes: number;
  /** Estimated tokens per layer and what each budget dropped (stage task §1). */
  layers: DossierLayerReport[];
  /** The deterministic memory queries used for retrieval (plan §11). */
  memoryQuery: string;
  /** DM_PROMPT_DIET_1 Part D: the writer's diet (absent on the single loop's page): its switches, the handles of the page,
   * the writer's tools this turn (null: as they were) and the bookkeeper's added lines (the fold's). */
  diet?: { settings: Diet; handles: Handles | null; writerTools: string[] | null; bookkeeperLines: string;
    /** MERGE_ROUND_4 Part 2 item 3: the scene's baseline to store at the turn's end (null: the stored one is this scene's). */
    sceneBase?: string | null };
};

/** Explicit memory queries, built before retrieval without a model call: the
 * input itself, the names of the scene's participants and of the people and
 * places it mentions, the titles of the open journal entries (plan §11). */
export function memoryQueryFor(source: RuntimeSource, input: TurnInput): string {
  const { snapshot, runtime } = source;
  const present = new Set(runtime.configuration?.presentEntityIds ?? []);
  const named = nameLookup(input.input);
  const names = new Set<string>();
  for (const row of snapshot.entities) {
    if (row.kind === "player") continue;
    if (present.has(row.id) || row.id === input.companionId || named(row.name)) names.add(row.name);
  }
  for (const row of snapshot.locations) if (named(row.name)) names.add(row.name);
  const place = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id);
  if (place) names.add(place.name);
  const quests = snapshot.quests.filter((q) => q.status === "open").map((q) => q.title).slice(0, 8);
  const questions = [...names].slice(0, 12).map((name) => `What is known about ${name}?`);
  return [input.input, ...questions, ...quests.map((title) => `Open: ${title}`)].join("\n");
}

export function buildDmLoopContext(source: RuntimeSource, input: TurnInput, options: { role?: DmContextRole; compactSingle?: boolean } = {}): DmLoopContext {
  const { snapshot } = source;
  const role: DmContextRole = options.role ?? "dm";
  const language = snapshot.settings.values.language === "ru" ? "Russian" : "English";
  const layers: DossierLayerReport[] = [];
  let craft: ReturnType<typeof pinnedCraftForStage> = null;
  try { craft = pinnedCraftForStage(source, input, "plan"); } catch { craft = null; }
  // Polish 3 §7: always-on stays short — layer 1 is the role, the turn shape, the voice slot, the
  // campaign language, the core doctrine and the style; the library is no longer listed whole. The
  // cards the selector chose for this turn (at most two, by the input's words and the public signal)
  // travel in the volatile tail, filtered by the role (the single loop takes every one).
  // Polish group 7 / voice stage: the voice part of layer 1 and the owner's «Образцы голоса» by the
  // campaign's examples mode (five diverse passages, stable per session; or the whole bank up to the
  // cap) — cached with the role. The replay's «off» variant leaves the whole slot out (`voiceLayerOff`).
  // FIX_PLAY_1 Part 3 (the measurement only): an instruction in place of the register and voice blocks.
  // MERGE_ROUND_2 decision 1: the lean layer stands there by default (lean-layer.ts); "" only on the measurement's older layer.
  // Fix run B4: «Инструкции ведущего: русские» — the native Russian role, language line and headers for a Russian campaign.
  const ru = instructionsRu(source);
  // DM_PROMPT_DIET_1 Part D: the diet runs on the writer's page of the split (the single loop's page is as it was).
  const diet: Diet = role === "writer" ? dietOf(source.dmOptions) : DIET_OFF;
  const presence = diet.presence || diet.twoPages ? presenceOf(source, input) : null;
  // The layer variant (L1–L3) stands where the lean layer would (never over a measurement's instruction or «literary»).
  const layerVariant = diet.layer !== "L0" && !source.promptVariant?.registerAndVoice?.trim() && !legacyVoiceLayer(source)
    && parseDmOptions(source.dmOptions).narration !== "literary" ? dietLayerText(diet.layer, ru, language) : "";
  const settings = parseDmOptions(source.dmOptions);
  const writerTools = role === "writer" ? dietWriterTools(source, diet) : null;
  // Keep the compact experiment out of the single loop and specialist pages.
  const compact = role === "writer" && settings.dietWriter === "compact" && !settings.company && !settings.pureSimulation
    && diet.page === "P6" && !diet.tools && diet.layer === "L0" && !source.promptVariant && settings.narration === "plain"
    && !fightOn(source) && !onLevel(source);
  const compactSingle = options.compactSingle && role === "dm" && input.mode !== "companion"
    && !settings.company && !settings.pureSimulation && !source.promptVariant && settings.narration === "plain";
  const combatPage = !!compactSingle && fightOn(source);
  const replaced = compact || combatPage ? compactLanguage(language, ru) : layerVariant || registerAndVoiceText(source, language, ru);
  const voiceOptions = { tokenCap: source.voiceTokenCap, seed: snapshot.publicState.current_session_id ?? snapshot.campaign.id, layerOff: !!source.voiceLayerOff || !!replaced,
    // FIX_PLAY_1 item 9: a voice sample in period dialect travels only with the owner's «period British» switch on.
    periodBritish: !!parseDmOptions(source.dmOptions).periodBritish };
  const voiceMode = source.voiceMode ?? (source.voiceExamplesOn ? "five" : "off");
  // An explicit examples choice is independent of the built-in voice prose. Measurement overrides still isolate it.
  const samplesOff = source.voiceLayerOff || !!source.promptVariant?.registerAndVoice?.trim();
  const examples = voiceExamplesBlock(source.voiceSamples, samplesOff ? "off" : voiceMode, { ...voiceOptions, language });
  const voice = voiceOptions.layerOff ? examples.text : voiceLayer(language, source.voiceSamples, voiceMode, voiceOptions);
  const tools = writerTools ?? WRITER_TOOLS;
  const roleText = compactSingle ? compactSingleRole(ru, combatPage) : compact ? compactWriter(tools, ru) : role === "writer" ? writerRoleText(ru, tools) : dmRoleText(ru);
  const shape = compact || compactSingle ? "" : role === "writer" ? writerTurnShape(language) : dmTurnShape(language);
  const howToDm = [settings.pureSimulation ? withPureSimulation(roleText, ru) : roleText, shape, voice,
    // DM_LAYER_2 Part 3: the content block beside the voice layer — only for a campaign whose prep wrote the content layer.
    settings.pureSimulation ? "" : contentLayer(source, language),
    ru ? campaignLanguageRu() : `Campaign language: ${language}. Narrate and voice characters in ${language}; keep established names in the campaign's spelling.`,
    craft?.doctrine ? `${ru ? DOCTRINE_HEADER_RU : "DM Craft — how to run (the owner's approved doctrine):"}\n${craft.doctrine.title}\n${craft.doctrine.guidance}\n${label(ru, "Avoid:")} ${craft.doctrine.avoid}` : "",
    describeStyle((craft?.style ?? snapshot.settings.values.dmStyle ?? null) as Record<string, unknown> | null, ru),
    // MERGE_PLAY_2B amendment 14: «Narration: plain · literary» (plain by default).
    replaced || narrationRegister(parseDmOptions(source.dmOptions).narration, ru, { detailRuleOff: !!source.promptVariant?.detailRuleOff }),
    // FIX_PLAY_1 item 9: the dialect axis — neutral English unless the owner's «period British» switch is on.
    language === "English" && (!replaced || (settings.periodBritish && !source.promptVariant?.registerAndVoice)) ? dialectLine(settings.periodBritish) : ""].filter(Boolean).join("\n\n");
  layers.push({ layer: 1, budgetTokens: DOSSIER_BUDGETS.layer1 + (examples.mode === "all" ? Math.min(VOICE_TOKEN_CAP_MAX, Math.max(VOICE_TOKEN_CAP_MIN, source.voiceTokenCap ?? VOICE_TOKEN_CAP_DEFAULT)) : 0),
    usedTokens: estimateTokens(howToDm), dropped: [...(examples.dropped ? [`voice examples: ${examples.dropped} passage(s) beyond the cap`] : []),
      // VOICE_EN_1: what the examples left out on purpose (counted, never silent).
      ...(examples.mode !== "off" && examples.otherLanguage ? [`voice examples: ${examples.otherLanguage} passage(s) not in the campaign's language`] : []),
      ...(examples.mode !== "off" && examples.dialect ? [`voice examples: ${examples.dialect} passage(s) in period dialect (the «period British» switch is off)`] : [])] });
  const selectedCards = (craft?.cards ?? []).filter((card) => cardForRole(card.role, role));
  const cardsText = craftCardsBlock(selectedCards, ru);

  // Layer 2: the world.
  const guide = snapshot.documents.find((doc) => doc.id === snapshot.dmGuideDocumentId);
  const canon = snapshot.documents.filter((doc) => doc.status === "canon" && doc.id !== guide?.id);
  const reference = snapshot.documents.filter((doc) => doc.status === "reference" && doc.id !== guide?.id);
  // DM_PROMPT_DIET_1 P2: the canon by pages — the digest here, the pages through recall.
  const canonText: Budgeted = diet.canonPages ? { ...canonDigest(canon), used: 0 }
    : withinBudget(canon.map((doc) => ({ label: doc.title, text: `## ${doc.title}\n${clipTokens(doc.body, DOSSIER_BUDGETS.layer2.canon)}` })),
      DOSSIER_BUDGETS.layer2.canon, heading(source, "Canon documents (established facts of this world):"));
  const referenceText = withinBudget(reference.map((doc) => ({ label: doc.title, text: `## ${doc.title}\n${clipTokens(doc.body, Math.floor(DOSSIER_BUDGETS.layer2.reference / 2))}` })),
    DOSSIER_BUDGETS.layer2.reference, heading(source, "Rules and reference knowledge (World Library; rules are knowledge, not code):"));
  const guideText = guide?.body.trim() ? clipTokens(guide.body, DOSSIER_BUDGETS.layer2.guide) : "";
  const packet = source.worldTakeover ? clipTokens(json({ actors: source.worldTakeover.actors, policy: source.worldTakeover.policy, threads: source.worldTakeover.unresolvedThreads, recentEvents: source.worldTakeover.recentWorldEvents }), DOSSIER_BUDGETS.layer2.packet) : "";
  const likesText = ownerLikes(source);
  const world = [
    `Campaign: ${snapshot.campaign.title}${snapshot.campaign.subtitle && !companySubtitle(source) ? ` — ${snapshot.campaign.subtitle}` : ""}.`,
    likesText,
    guideText ? `${heading(source, "DM guide (owner's standing guidance for this campaign):")}\n${guideText}` : "",
    canonText.text, referenceText.text,
    packet ? `${heading(source, "Historical world packet (reference evidence from the World Logic era; current structured state outranks it):")}\n${packet}` : "",
    rollMode(source),
  ].filter(Boolean).join("\n\n");
  const layer2Budget = DOSSIER_BUDGETS.layer2.guide + DOSSIER_BUDGETS.layer2.canon + DOSSIER_BUDGETS.layer2.reference + DOSSIER_BUDGETS.layer2.packet;
  layers.push({ layer: 2, budgetTokens: layer2Budget, usedTokens: estimateTokens(world), dropped: [...canonText.dropped, ...referenceText.dropped,
    ...(guide && guideText !== guide.body.trim() ? ["DM guide tail"] : [])] });

  // Layer 3: the dossier — the stable part (cached for an hour: it changes when a
  // person is met, a quest closes or a session ends) and the session's tail
  // (polish item 12: the models, the open journal, secrets, plans, likes and the
  // ledger change most turns, so they sit after the last breakpoint).
  const models = storedModels(source);
  const ledger = parseLedger(source.privateState);
  // DM_PROMPT_DIET_1: the bookkeeper reads the whole records (its parts are built without presence); presence trims the writer's page only.
  const named = { party: partyInShort(source, input), codex: codexOfPeople(source, input, models), factions: factions(source), journalStable: journal(source, "stable"),
    pins: pinnedFacts(source), notebook: notebook(source), adventure: adventureGuidance(source), recaps: sessionRecaps(source) };
  const stableParts = [named.pins, named.party, named.codex, named.factions, named.journalStable, named.notebook, named.adventure, named.recaps];
  // DM_LAYER_2: the content layer's private part (the seed table) follows the hidden layer; none in a pure simulation.
  const pureSimulation = parseDmOptions(source.dmOptions).pureSimulation;
  const contentPart: Budgeted = { text: pureSimulation ? "" : contentTail(source, snapshot.settings.values.language === "ru"), dropped: [], used: 0 };
  const volatile = { models: peopleModels(source, input, models, null, true, { records: role === "writer" }), journalOpen: journal(source, "open"), tableNotes: tableNotes(source), secrets: privateSecrets(source, input),
    content: contentPart, plans: offScreenPlans(source), playerLikes: playerLikes(source), ledger: attentionLedger(source, ledger), battlefield: battlefield(source),
    fight: fightPart(source), dungeon: dungeonPart(source), loot: lootPart(source), leveling: levelingPart(source, input.operationId) };
  const tailParts = [volatile.models, volatile.journalOpen, volatile.tableNotes, volatile.secrets, volatile.content, volatile.plans,
    volatile.playerLikes, volatile.ledger, volatile.battlefield, volatile.fight, volatile.dungeon, volatile.loot, volatile.leveling];
  const livingOf = (parts: Budgeted[]) => parts.map((part) => part.text).filter(Boolean).join("\n\n")
    || "No dossier yet. Start it as the story needs: note_character for people who matter, note_world for secrets and plans, quest for the journal.";
  const tailOf = (parts: Budgeted[]) => parts.map((part) => part.text).filter(Boolean).join("\n\n")
    || "This session's tail is empty so far: no Character Models, open journal entries, private notes or plans yet.";
  const living = livingOf(stableParts);
  const tailBase = tailOf(tailParts);
  // the writer's own codex and Character Models by presence (P3): the same blocks with the people tiered
  const writerCodex = presence ? codexOfPeople(source, input, models, presence) : named.codex;
  const writerModels = presence || (role === "writer" && directSpeaker(source, input)) ? peopleModels(source, input, models, presence) : volatile.models;
  const writerLiving = presence ? livingOf(stableParts.map((part) => (part === named.codex ? writerCodex : part))) : living;
  const writerTailBase = writerModels !== volatile.models ? tailOf(tailParts.map((part) => (part === volatile.models ? writerModels : part))) : tailBase;
  // Polish 3 §7: the cards chosen for this turn and the one line of the time-word check (nothing when it passed).
  // (The quotable-line check's line moved to the «this turn» card, MERGE_ROUND_3 Part 4.)
  const timeLine = timeCheckLine(source.privateState, snapshot.settings.values.language === "ru" ? "ru" : "en");
  const tail = [tailBase, cardsText, timeLine].filter(Boolean).join("\n\n");
  const writerTail = writerModels !== volatile.models ? [writerTailBase, cardsText, timeLine].filter(Boolean).join("\n\n") : tail;
  const memory = memoryBudgets(source);
  const stableBudget = DOSSIER_BUDGETS.layer3.party + memory.codex + DOSSIER_BUDGETS.layer3.factions + Math.floor(DOSSIER_BUDGETS.layer3.journal / 2) +
    DOSSIER_BUDGETS.layer3.pinned + DOSSIER_BUDGETS.layer3.notebook + DOSSIER_BUDGETS.layer3.adventure + DOSSIER_BUDGETS.layer3.memory;
  const tailBudget = memory.models + DOSSIER_BUDGETS.layer3.journal + memory.secrets + DOSSIER_BUDGETS.layer3.plans +
    DOSSIER_BUDGETS.layer3.likes + DOSSIER_BUDGETS.layer3.ledger;

  // Layer 6 (polish 2 §4): the conversation so far as append-only blocks, between the world and the
  // living dossier — a new turn only appends a block, so the cached prefix up to the previous turn
  // survives; the living dossier after it is small and rewritten each turn at the 5-minute rate,
  // where before it would have forced the whole history to be rewritten whenever a person was met.
  // DM_PROMPT_DIET_1 P4 (and P1's last exchanges): the current scene and the one before, verbatim, with the folds before them.
  const dayOf = (minutes: number) => worldDay(minutes, longRestEnds(source.runtime.restRecords));
  const history = diet.history ? dietHistory(source, dayOf) : diet.twoPages ? dietHistory(source, dayOf, 6000) : conversationHistory(source);
  // Play 10. Project only the rows this page would already receive. Keep the
  // original body set for retrieval deduplication below so omitted lines do
  // not reappear through a second channel. Character cards remain separate.
  const compactScene = compactSingle && !combatPage && input.mode === "game";
  const speaker = directSpeaker(source, input);
  const selection = compactScene && history.rows
    ? compactHistory(snapshot.scenes.slice(-history.rows), snapshot.campaign.id, speaker ? "" : input.input, ru, settings.memory)
    : null;
  const recent = selection?.blocks ?? history.blocks;
  const excerpt = selection?.quote ?? "";
  const shown = excerpt ? [...recent, excerpt] : recent;
  const budget = compactScene ? COMPACT_HISTORY[settings.memory] : historyBudget(source);
  for (const [index, block] of shown.entries())
    layers.push({ layer: 6, budgetTokens: budget, usedTokens: estimateTokens(block),
      dropped: index === 0 ? [...history.dropped, ...(selection?.dropped ?? [])] : [] });
  layers.push({ layer: 3, budgetTokens: stableBudget, usedTokens: estimateTokens(living), dropped: stableParts.flatMap((part) => part.dropped) });
  layers.push({ layer: 4, budgetTokens: tailBudget, usedTokens: estimateTokens(tail), dropped: tailParts.flatMap((part) => part.dropped) });

  // Layer 5: now — only what changes with the turn.
  // Retrieval can recover an omitted detail even if the scene has a fold. Only verbatim quotes are duplicates.
  const retrieved = memoryRecent(source, new Set(history.bodies), diet.canonPages);
  // The bookkeeper has no verbatim window. A retrieved row already quoted to the writer can be new to it.
  const recordsMemory = role === "writer" && history.bodies.length ? memoryRecent(source, new Set(), diet.canonPages) : retrieved;
  const state = currentState(source, input);
  const writerState = presence && !diet.twoPages ? currentState(source, input, presence) : state;
  // Voice stage part 4: the speech profiles of the people present next to the reminder, after the state.
  // FIX_S4 11c: the clock line (the act plan's budget, the errand, the real time at the table); none without a plan.
  const clock = parseDmOptions(source.dmOptions).pureSimulation ? "" : clockLine(source, input.operationId, ru);
  // DM_LAYER_2: the seed row at the door and the floating-secret count (DM-only, like the clock line).
  const content = pureSimulation ? "" : contentNow(source, input.input, snapshot.settings.values.language === "ru");
  // MERGE_ROUND_3 Part 4: the «this turn» card closes «now», last before the player's input (the variety counter, the
  // landed portent, the fight's targets and ask, loot owed, the level-up, the quiet thread, a due plan, the quotable flag
  // and a deadline running out are its lines, at most three — no longer in their modules' blocks).
  const card = turnCard(source, input.operationId, input.mode === "game" ? input.input : "").text;
  // DM_PROMPT_DIET_1 item 1: the facts-of-the-scene table, always the last block before the player's input (after the card).
  const facts = diet.facts ? factsTable(source, ru) : "";
  const profiles = speaker ? new Map([...models].filter(([id]) => id === speaker)) : models;
  const speech = [speechProfilesBlock(source, input, profiles, role), speakerCue(source, input, models, ru),
    livingWorldCue(source, input, models, ru), sceneDirection(source, input, ru)].filter(Boolean).join("\n\n");
  const reminder = voiceReminder(language, { layerOff: voiceOptions.layerOff });
  const now = [recordsMemory.text, state.text, clock, content, speech, reminder, card, facts].filter(Boolean).join("\n\n");
  const writerNow = [retrieved.text, writerState.text, clock, content, speech, reminder, card, facts].filter(Boolean).join("\n\n");
  layers.push({ layer: 5, budgetTokens: DOSSIER_BUDGETS.layer4.memory, usedTokens: estimateTokens(writerNow), dropped: [...retrieved.dropped, ...writerState.dropped] });

  const addressee = input.mode === "companion" && input.companionId
    ? `The player speaks to ${snapshot.entities.find((e) => e.id === input.companionId)?.name ?? "a companion"} (${input.companionId})${input.listenerIds.length ? `; also listening: ${input.listenerIds.map((id) => snapshot.entities.find((e) => e.id === id)?.name ?? id).join(", ")}` : ""}. The companion answers in their own voice from what they know.`
    : "";
  const user = `${addressee ? `${addressee}\n\n` : ""}Player: ${input.input}`;
  const system: DmSystemBlock[] = [
    { text: howToDm, cache: true, ttl: "1h" },
    { text: world, cache: true, ttl: "1h" },
    ...recent.map((text, index) => ({ text, cache: true, ttl: "1h" as const, breakpoint: index === recent.length - 1, story: true })),
    // The living dossier follows the history: rewritten each turn (the prefix before it grew). Fix run A2:
    // on Anthropic it carries no breakpoint of its own any more — the turn's request caches its whole
    // conversation (`cacheTurn`: the end of the messages and the end of the previous request), which
    // covers the living part, the tail and «now» for every continuation; OpenAI keeps it in its prefix.
    { text: writerLiving, cache: true, ttl: "5m", breakpoint: false },
    ...(excerpt ? [{ text: excerpt, cache: false, story: true }] : []),
    { text: writerTail, cache: false },
    { text: writerNow, cache: false },
  ];
  const cachedPrefixBytes = bytes(howToDm) + bytes(world) + recent.reduce((sum, text) => sum + bytes(text), 0) + bytes(writerLiving);
  let built: DmLoopContext = { role, ...(compactSingle ? { compactSingle: combatPage ? "fight" : "scene" } : {}), system, parts: { howToDm, world, history: shown, living, tail, tailBase, now, timeLine, card },
    craft: { selected: selectedCards, library: craft?.library ?? [] }, user, cachedPrefixBytes,
    totalBytes: cachedPrefixBytes + bytes(excerpt) + bytes(writerTail) + bytes(writerNow) + bytes(user), layers, memoryQuery: memoryQueryFor(source, input) };
  // DM_PROMPT_DIET_1 item 3 (and P1): the writer's page from its own list, in the cache order campaign → session → scene → turn.
  let sceneBaseValue: string | null = null;
  if (diet.sceneCache || diet.twoPages) {
    const guideLine = guideText ? `${heading(source, "DM guide (owner's standing guidance for this campaign):")}\n${guideText}` : "";
    const writerWorld = diet.twoPages
      ? [`Campaign: ${snapshot.campaign.title}${snapshot.campaign.subtitle && !companySubtitle(source) ? ` — ${snapshot.campaign.subtitle}` : ""}.`, guideLine,
        diet.canonPages ? canonText.text : "", rollMode(source)].filter(Boolean).join("\n\n")
      : world.replace(likesText ? `${likesText}\n\n` : "\u0000", "");
    // MERGE_ROUND_4 Part 2 item 3: on the two pages the scene tier is the scene as it opened (the baseline, scene-base.ts);
    // what a turn rewrites — the party's wounds and things, the open journal, the secrets, the seeds, the plans, the ledger,
    // the people changed or come in, the tic counts — is the turn tier's, so the scene tier is read from the cache.
    const based = diet.twoPages && presence ? sceneBase(source, presence) : null;
    const split = based && presence ? sceneSplit(source, based.base, presence) : null;
    const partyNow = diet.twoPages ? partyStatus(rosterView(source, input)) : "";
    sceneBaseValue = based?.write ?? null;
    const paged = dietPage({ diet, ru, howToDm, world: writerWorld,
      roleDropped: layers[0].dropped,
      worldDropped: diet.twoPages
        ? [...(diet.canonPages ? canonText.dropped : []), ...(guide && guideText !== guide.body.trim() ? ["DM guide tail"] : [])]
        : layers[1].dropped,
      historyDropped: history.dropped,
      session: [named.recaps, named.notebook, likesText, volatile.playerLikes],
      scene: split
        ? [named.pins, named.party, codexOfPeople(source, input, models, split.frozen, false, { keep: split.sceneKeeps }),
          peopleModels(source, input, models, split.frozen, false, { keep: split.sceneKeeps, tics: false }), named.factions, named.journalStable, named.adventure]
        : diet.twoPages
        ? [named.pins, named.party, partyNow, codexOfPeople(source, input, models, presence, false), peopleModels(source, input, models, presence, false), named.factions, named.journalStable, volatile.journalOpen,
          volatile.secrets, volatile.content, volatile.plans, named.adventure, volatile.ledger]
        : [named.pins, named.party, writerCodex, named.factions, named.journalStable, named.adventure, writerModels,
          volatile.journalOpen, volatile.secrets, volatile.content, volatile.plans, volatile.ledger],
      history: history.blocks,
      turn: [...(split && presence ? [partyNow, sceneMoves(source, input, models, presence, split, ru), volatile.journalOpen, volatile.secrets,
        volatile.content, volatile.plans, volatile.ledger] : []),
        volatile.tableNotes, volatile.battlefield, volatile.fight, volatile.dungeon, volatile.loot, volatile.leveling, cardsText, timeLine,
        retrieved, diet.twoPages ? state.corrections : writerState.text, clock, content, speech, reminder, card, facts] });
    built = { ...built, system: paged.system, layers: paged.layers.length === paged.system.length ? paged.layers : built.layers,
      cachedPrefixBytes: paged.system.filter((block) => block.cache).reduce((sum, block) => sum + bytes(block.text), 0) };
    built.totalBytes = paged.system.reduce((sum, block) => sum + bytes(block.text), 0) + bytes(user);
  }
  // DM_PROMPT_DIET_1 item 6: the handles in place of the UUIDs, on every block the writer and the bookkeeper read.
  const handles: Handles | null = diet.handles ? handlesOf(source) : null;
  if (handles) built = { ...built, system: built.system.map((block) => ({ ...block, text: withHandles(block.text, handles) })),
    parts: { ...built.parts, world: withHandles(built.parts.world, handles), history: built.parts.history.map((text) => withHandles(text, handles)),
      living: withHandles(built.parts.living, handles), tail: withHandles(built.parts.tail, handles), tailBase: withHandles(built.parts.tailBase, handles),
      now: withHandles(built.parts.now, handles), card: withHandles(built.parts.card, handles) } };
  if (combatPage) {
    // Reuse the established codec on the three structured, volatile blocks.
    // Preserve canon, instructions, verbatim history and the player's own text.
    const combatHandles = handlesOf(source);
    reserveNames(combatHandles, [...snapshot.entities.map(e => e.name), ...snapshot.items.map(i => i.name),
      ...snapshot.locations.map(l => l.name), ...snapshot.quests.map(q => q.title)]);
    const blocks = built.system.map((block, i) => i < built.system.length - 3 ? block
      : { ...block, text: withHandles(block.text, combatHandles) });
    built = { ...built, combatHandles, system: blocks,
      cachedPrefixBytes: blocks.reduce((n, block) => n + (block.cache ? bytes(block.text) : 0), 0),
      totalBytes: blocks.reduce((n, block) => n + bytes(block.text), bytes(user)) };
  }
  if (role === "writer") built.diet = { settings: diet, handles, writerTools,
    bookkeeperLines: diet.history ? (ru ? FOLD_LINE_RU : FOLD_LINE_EN) : "", sceneBase: sceneBaseValue };
  return built;
}

/** Translate application labels before adjoining player text. A pin, literal inscription or quotation
 * may itself contain a complete section heading. Its spelling is part of the campaign. */
export function instructionsRu(source: RuntimeSource): boolean {
  return source.snapshot.settings?.values?.language === "ru" && parseDmOptions(source.dmOptions).instructions === "ru";
}
const label = (ru: boolean, english: string) => ru ? HEADERS_RU[english] ?? english : english;
const heading = (source: RuntimeSource, english: string) => label(instructionsRu(source), english);

/** For callers passing one complete titled block. Only its leading label is eligible. */
export function localizeHeaders(text: string): string {
  const en = Object.keys(HEADERS_RU).find((key) => text.startsWith(key));
  return en ? HEADERS_RU[en] + text.slice(en.length) : text;
}

/** Fix run A3 (item 75): the party council — one line to a companion — is a light call. Session 2's ran
 * a full turn (129k input tokens, 48 s, $0.30). The council reads only what a conversation needs: how to
 * DM (the same cached layer 1, so its cache is shared with the turns), and one small block with the
 * speaker's own Character Model, the scene, their outstanding agreements and shared discussions. */
export const COUNCIL_HISTORY_TOKENS = 6000;
export function buildCouncilContext(source: RuntimeSource, input: TurnInput): DmLoopContext {
  const full = buildDmLoopContext(source, input);
  const { snapshot, runtime } = source;
  const models = storedModels(source);
  const speaker = snapshot.entities.find((row) => row.id === input.companionId) ?? null;
  const listeners = input.listenerIds.map((id) => snapshot.entities.find((row) => row.id === id)).filter((row): row is Entity => !!row && row.kind !== "player");
  const place = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id);
  const present = new Set(runtime.configuration?.presentEntityIds ?? []);
  const people = [speaker, ...listeners].filter((row): row is Entity => !!row).map((row) => {
    if (row.id !== speaker?.id) return `- ${row.name} (${row.id}, listens)`;
    const model = models.get(row.id);
    const voice = innerVoiceFor(row, innerVoices(source.privateState));
    return `- ${row.name} (${row.id}, speaks): ${clipChars(row.details, 400)}${model ? `\n  model: ${modelText(snapshot, model, characterSpeechOff(source))}` : ""}${voice ? `\n  ${innerVoiceLine(voice)}` : ""}`;
  });
  const recent = sharedCouncilHistory(source, input, COUNCIL_HISTORY_TOKENS);
  const journalTitles = snapshot.quests.filter((row) => row.status === "open" && speaker &&
    row.detail?.counterpartId === speaker.id && (row.kind === "promise" || row.kind === "debt"))
    .map((row) => `${row.kind}: ${row.title}`).slice(0, 12);
  // Fix run B4: the council's own lines in Russian with «Инструкции ведущего: русские».
  const ru = instructionsRu(source);
  const presentNames = rosterView(source, input).snapshot.entities.filter((row) => present.has(row.id)).map((row) => row.name).join(", ");
  const sceneLine = ru
    ? `Сцена: ${place ? `${place.name}. ` : ""}${worldDay(runtime.worldMinutes, longRestEnds(runtime.restRecords))}, ${partOfDay(runtime.worldMinutes, "ru")}. Здесь: ${presentNames || "отряд"}.`
    : `The scene: ${place ? `${place.name}. ` : ""}${worldDay(runtime.worldMinutes, longRestEnds(runtime.restRecords))}, ${partOfDay(runtime.worldMinutes, snapshot.campaign.language === "ru" ? "ru" : "en")}. Present: ${presentNames || "the party"}.`;
  const council = [
    ru ? "Совет отряда: герой говорит со спутником между ходами истории. Отвечай за спутника его голосом, из того, что он знает и чего хочет, и по его собственному суждению — он может не согласиться с героем; один обмен репликами; слушатели вставляют слово, когда это их дело. Больше ничего не рассказывай: ни новых событий, ни своих бросков; запиши только то, что изменил разговор (note_character, note_world), и минуты, которые он занял (advance_time), потом finish_turn. Если разговор оставляет открытым то, что герой мог бы знать или понять, но ещё не знает (метка, имя, прочесть спутника, вспомнить), исход неясен и ошибка что-то стоит, — закончи на ask_check об этом вместо finish_turn: ответ спутника остаётся, бросает игрок."
      : `Party council: the hero speaks with a companion between the story's turns. Answer as the companion, in their own voice, from what they know and want and by their own judgement — they may disagree with the hero; one exchange; the listeners may add a line when it is theirs to say. Narrate nothing else: no new events, no rolls of your own; record only what the talk changed (note_character, note_world) and the minutes it took (advance_time), then finish_turn. When the talk leaves open something the hero could know or work out and does not yet (a mark, a name, a read of the companion, a recollection), the outcome is uncertain and a wrong answer would cost, end on ask_check for it instead of finish_turn: the companion's answer stands, the player rolls.`,
    people.length ? `${ru ? "Личная память говорящего. Слушатели слышат лишь сказанное." : "Speaker’s private perspective. Listeners hear only spoken words."}\n${people.join("\n")}` : "",
    sceneLine,
    journalTitles.length ? `${ru ? "Открытый журнал (заголовки)" : "Open journal (titles)"}: ${journalTitles.join("; ")}` : "",
    recent.length ? `${heading(source, "The last exchanges, verbatim (oldest first):")}\n${recent.join("\n")}` : "",
    speakerCue(source, input, models, ru),
  ].filter(Boolean).join("\n\n");
  const system: DmSystemBlock[] = [{ text: full.parts.howToDm, cache: true, ttl: "1h" }, { text: council, cache: false }];
  const layers: DossierLayerReport[] = [full.layers[0], { layer: 7, budgetTokens: COUNCIL_HISTORY_TOKENS + DOSSIER_BUDGETS.layer3.party + 8000, usedTokens: estimateTokens(council), dropped: [] }];
  const cachedPrefixBytes = bytes(full.parts.howToDm);
  return { ...full, system, layers, cachedPrefixBytes, totalBytes: cachedPrefixBytes + bytes(council) + bytes(full.user),
    memoryQuery: input.input,
    parts: { ...full.parts, world: "", history: [], living: "", tail: council, tailBase: council, now: "", timeLine: "", card: "" } };
}

/** The tools of the party council: notes and time, then the close (fix run A3). */
// CHECK_TURN_1: a council line may end on the hero's check (a read of the companion, a recollection) — the Roll button's
// answer is the next game turn.
export const COUNCIL_TOOLS = ["note_character", "note_world", "advance_time", "finish_turn", "ask_check"] as const;

/** Private strings (12+ characters) that appear literally in a public text and
 * are not themselves public. A diagnostic, never a turn failure (stage task §5).
 * Stage 4 (§6): a hit whose private source is a Character Model of a character
 * present in the scene, voiced in dialogue, is reported as a self-disclosure —
 * an NPC revealing their own information in character is play, not a leak. */
export function suspectedLiteralLeaks(source: RuntimeSource, input: TurnInput, publicText: string): { leaks: string[]; selfDisclosures: string[] } {
  const privateValues = new Map<string, "model" | "note">();
  const publicValues = new Set<string>([input.input]);
  const collect = (value: unknown, into: (text: string) => void, depth = 0) => {
    if (depth > 20 || value === null || value === undefined) return;
    if (typeof value === "string") {
      into(value);
      if (/^[[{]/.test(value.trim())) { try { collect(JSON.parse(value), into, depth + 1); } catch { /* prose */ } }
    } else if (Array.isArray(value)) value.forEach((child) => collect(child, into, depth + 1));
    else if (typeof value === "object") Object.values(value as JsonObject).forEach((child) => collect(child, into, depth + 1));
  };
  const presentModels = new Set((source.runtime.configuration?.presentEntityIds ?? []).map((id) => `character_${id}`));
  for (const [kind, bucket] of Object.entries(source.privateState)) {
    if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) continue;
    for (const [key, value] of Object.entries(bucket as JsonObject)) {
      const origin = kind === "npc" && presentModels.has(key) ? "model" : "note";
      collect(value, (text) => { if (!privateValues.has(text) || origin === "note") privateValues.set(text, origin); });
    }
  }
  collect(source.memory?.privateHistorical, (text) => privateValues.set(text, "note"));
  collect(source.memory?.privateSummary?.entries, (text) => privateValues.set(text, "note"));
  const addPublic = (text: string) => publicValues.add(text);
  collect(source.snapshot.entities.map((row) => ({ name: row.name, details: row.details })), addPublic);
  collect(source.snapshot.items.map((row) => ({ name: row.name, description: row.description, mechanics: row.mechanics })), addPublic);
  collect(source.snapshot.locations, addPublic);
  collect(source.snapshot.quests, addPublic);
  collect(source.snapshot.documents.map((doc) => doc.body), addPublic);
  collect(source.snapshot.scenes.map((scene) => scene.body), addPublic);
  const knownPublic = [...publicValues].join("\n").toLocaleLowerCase();
  const lower = publicText.toLocaleLowerCase();
  const leaks: string[] = [];
  const selfDisclosures: string[] = [];
  for (const [secret, origin] of privateValues) {
    const text = secret.trim();
    // Short words and enum values (such as a stress level) are not secrets.
    if (text.length < 12 || /^[a-z_]+$/.test(text)) continue;
    const needle = text.toLocaleLowerCase();
    if (knownPublic.includes(needle) || !lower.includes(needle)) continue;
    const at = lower.indexOf(needle);
    // Inside quoted speech (« », " ", or a dash line) and from a present character's model: the character said it.
    const before = lower.slice(Math.max(0, at - 400), at);
    const quoted = /[«"“]/.test(before) && (before.split(/[«"“]/).length - 1) > (before.split(/[»"”]/).length - 1) || /(^|\n)\s*[—–-]\s[^\n]*$/.test(before);
    (origin === "model" && quoted ? selfDisclosures : leaks).push(text.slice(0, 80));
  }
  return { leaks, selfDisclosures };
}
