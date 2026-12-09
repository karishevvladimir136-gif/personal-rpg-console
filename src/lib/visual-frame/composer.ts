// PICTURE_COMPOSER_1: a picture composed by hand from the scene's records. The turn frame (requestFrame) composes itself;
// this is the same path with a hand on it: the player toggles which records are in the shot — the place, the people
// present, the items the last turn named — each by its anchor (the portrait, the full figure, the place's painting, the
// item's picture), picks the model (the frames' model, or a cheaper one beside it), the aspect, and writes one free line
// for mood or composition. Pure and deterministic: the rows of the panel, the aspects and sizes, the price before the
// button, the validation of the hand's choice, and the brief compiled from it in the model's dialect. No model call is
// made for a composed picture, so the price on the button is the whole charge the ledger records for it.
import type { CampaignSnapshot } from "../persistence/contracts.ts";
import { FAL_SIZES, FAST_FAL_IMAGE_MODEL, falImagePriceUsdMicros, falModel, falOutputSize, type FalImageModelId, type FalSizePreset } from "./fal-image.ts";
import { openAIImageTypicalUsdMicros } from "./openai-image.ts";
import { relabel } from "./brief.ts";
import {
  activeStyle, anchorFor, isOpenAIPictureModel, maxReferencesFor, modelForTier, pictureModel, sharedItemAnchor,
  type PictureBoard, type PictureComposition, type PictureSettings,
} from "./pictures.ts";
import { compileRecordsFrame, type ReferenceRole } from "./prompt-compiler.ts";
import { addressesHero, firstParagraph, nameStems, storyText, type Shot } from "./shot.ts";

const isUuidText = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// ---- aspects and sizes ----
/** The aspects every model of the catalogue takes (fal's named sizes, the aspect ratios of Nano Banana, FLUX 3 and Grok,
 * explicit sizes for Seedream and GPT Image). */
export const COMPOSER_ASPECTS = ["square", "4:3", "3:4", "16:9", "9:16"] as const;
export type ComposerAspect = (typeof COMPOSER_ASPECTS)[number];
export const isComposerAspect = (v: unknown): v is ComposerAspect => COMPOSER_ASPECTS.includes(v as ComposerAspect);
const ASPECT_SIZE: Record<ComposerAspect, FalSizePreset> = { square: "square_hd", "4:3": "landscape_4_3", "3:4": "portrait_4_3", "16:9": "landscape_16_9", "9:16": "portrait_16_9" };
/** The size a model draws an aspect at: fal at its own named sizes (each under one megapixel, so a per-megapixel model
 * bills one); GPT Image's wide and tall at the near-megapixel sizes the frames use (pictureSizeFor). */
export function composerSize(model: string, aspect: ComposerAspect): FalSizePreset {
  const preset = ASPECT_SIZE[aspect];
  if (!isOpenAIPictureModel(model)) return preset;
  return preset === "landscape_16_9" ? "landscape_16_9_hd" : preset === "portrait_16_9" ? "portrait_16_9_hd" : preset;
}
/** The aspects a model takes: all five for every model of the catalogue, none for an unknown model. */
export const aspectsFor = (model: string): readonly ComposerAspect[] => (pictureModel(model) ? COMPOSER_ASPECTS : []);
/** The aspect of a composed picture as the picture job reads it from the row's private shot (null for every other picture). */
export function composedSizeOf(shot: unknown, model: string): FalSizePreset | null {
  const aspect = isRecord(shot) && isRecord(shot.composer) && isRecord(shot.composer.choice) ? shot.composer.choice.aspect : null;
  return isComposerAspect(aspect) ? composerSize(model, aspect) : null;
}

// ---- the price before the button ----
/** The price of one composed picture: fal at its list price for this size — exactly what the job records in the ledger
 * (picture-job.ts prices the picture fal returns the same way); GPT Image at the bake-off's typical usage (the row is
 * settled to the reply's exact usage, so its label says «about»). */
export function composerPriceUsdMicros(model: string, aspect: ComposerAspect, references: number): number {
  const [width, height] = FAL_SIZES[composerSize(model, aspect)];
  if (isOpenAIPictureModel(model)) return openAIImageTypicalUsdMicros({ model, width, height, quality: "high", references });
  if (!falModel(model)) return 0;
  // MERGE_ROUND_2 decision 11: the size the job draws at (falOutputSize) and the references counted as fal bills them —
  // the same rule generateFalImage prices the picture by, so the label is the charge
  const [w, h] = falOutputSize(model, composerSize(model, aspect));
  return falImagePriceUsdMicros(model as FalImageModelId, w, h, references);
}
/** An exact label: a fal model billed at a list price. A model fal bills by tokens (Nano Banana 3) is an estimate. */
export const composerPriceExact = (model: string) => !isOpenAIPictureModel(model) && falModel(model)?.pricing !== "tokens";
/** «$0.017» for a list price, «≈ $0.04» for an estimate; cents with two digits from a cent up, three under. */
export function priceLabel(micros: number, exact: boolean) {
  const usd = micros / 1_000_000;
  const text = usd >= 0.1 || Math.round(usd * 1000) % 10 === 0 ? usd.toFixed(2) : usd.toFixed(3);
  return `${exact ? "" : "≈ "}$${text}`;
}
export type ComposerModel = { id: string; label: string; priceUsdMicros: number; exact: boolean; maxReferences: number };
/** The models the panel offers: the frames' model (the live tier the settings chose), and beside it the cheap fast model
 * of Stage V (FLUX.2 [klein] 9B) when it costs less at this aspect. */
export function composerModels(settings: Pick<PictureSettings, "quality" | "models">, aspect: ComposerAspect, references: number): { frames: ComposerModel; cheaper: ComposerModel | null } {
  const row = (id: string): ComposerModel => ({ id, label: pictureModel(id)?.label ?? id, priceUsdMicros: composerPriceUsdMicros(id, aspect, references), exact: composerPriceExact(id), maxReferences: maxReferencesFor(id) });
  const frames = row(modelForTier(settings.quality, settings));
  const cheap = frames.id === FAST_FAL_IMAGE_MODEL ? null : row(FAST_FAL_IMAGE_MODEL);
  return { frames, cheaper: cheap && cheap.priceUsdMicros < frames.priceUsdMicros ? cheap : null };
}

// ---- the rows of the panel ----
export type ComposerAnchor = { pictureId: string; role: ReferenceRole; composition: PictureComposition };
export type ComposerRow = {
  kind: "place" | "person" | "item";
  id: string;
  name: string;
  /** One line of the record (its first sentence). */
  line: string;
  /** The picture that goes as the reference when the row is on; null: the record is named in words only. */
  anchor: ComposerAnchor | null;
  /** The panel's default: the place, the hero and the people the last turn names; items off. */
  on: boolean;
  hero?: boolean;
};
const firstSentence = (text: string | null | undefined, max = 140) => {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  const one = (flat.split(/(?<=[.!?…])\s+/u)[0] ?? flat).trim();
  return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one;
};
/** The people present, as the game screen counts them: the hero, the companions present, the others the turn marks present. */
export function composerPeopleIds(heroId: string | null, companionIds: readonly string[], presentIds: readonly string[] | null): string[] {
  return [...new Set([...(heroId ? [heroId] : []), ...companionIds, ...(presentIds ?? [])])];
}
/** The items a turn's narration names (a whole word, any case), in the order the text first names them — with or without a
 * picture (VIEWS_1's namedItemAnchors takes only the ones drawn). */
export function itemsNamedIn(snapshot: Pick<CampaignSnapshot, "items">, narration: string, max = 6) {
  const text = storyText(narration).normalize("NFC");
  const seen = new Set<string>();
  return snapshot.items.filter((row) => row.quantity > 0 && row.name.trim().length >= 3).map((row) => {
    const name = row.name.trim().normalize("NFC").replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    return { row, at: text.search(new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "iu")) };
  }).filter((entry) => entry.at >= 0).sort((a, b) => a.at - b.at).map((entry) => entry.row)
    .filter((row) => { const key = row.name.trim().toLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, max);
}
/** Whether a text names a person (any of their name's words, inflected). */
const names = (text: string, name: string) => {
  const words = text.toLowerCase().replace(/[«»"”“(),.!?;:—–-]/g, " ").split(/\s+/).filter(Boolean);
  return nameStems(name).some((stem) => words.some((word) => word.startsWith(stem)));
};
function personAnchor(board: Pick<PictureBoard, "pictures">, id: string): ComposerAnchor | null {
  const subject = { kind: "entity" as const, id };
  const portrait = anchorFor(board, subject, "portrait").picture;
  if (portrait) return { pictureId: portrait.id, role: "face", composition: "portrait" };
  const figure = anchorFor(board, subject, "figure").picture;
  if (figure) return { pictureId: figure.id, role: "figure", composition: "figure" };
  const holding = anchorFor(board, subject, "holding").picture;
  return holding ? { pictureId: holding.id, role: "person", composition: "holding" } : null;
}
function placeAnchor(board: Pick<PictureBoard, "pictures">, id: string): ComposerAnchor | null {
  const subject = { kind: "location" as const, id };
  // the place's own anchor first; else the 2D scene's painting of it (both show the place, no people)
  const own = anchorFor(board, subject, "location").picture ?? anchorFor(board, subject, "scene").picture;
  return own ? { pictureId: own.id, role: "place", composition: own.composition } : null;
}
/** How many references the hand may toggle: the model's limit less the campaign style's reference image, which always goes. */
export function composerBudget(board: Pick<PictureBoard, "styles">, model: string) {
  return Math.max(0, maxReferencesFor(model) - (activeStyle(board)?.hasReference ? 1 : 0));
}
/** The panel's rows: the place the party is in, every person present (the hero first), the items the last turn named.
 * Public records only; a person the hero has not met is not offered. Defaults: the place, the hero and the people the
 * turn names on, items off — trimmed to the model's budget in that order. */
export function composerRows(input: { snapshot: CampaignSnapshot; board: Pick<PictureBoard, "pictures" | "styles">; peopleIds: readonly string[]; heroId: string | null;
  narration: string | null; model: string }): { place: ComposerRow | null; people: ComposerRow[]; items: ComposerRow[] } {
  const { snapshot, board } = input;
  const cid = snapshot.campaign.id;
  const story = storyText(input.narration ?? "");
  const placeRecord = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id && row.campaign_id === cid && ["known", "visited"].includes(row.status)) ?? null;
  const place: ComposerRow | null = placeRecord
    ? { kind: "place", id: placeRecord.id, name: placeRecord.name, line: firstSentence(placeRecord.description), anchor: placeAnchor(board, placeRecord.id), on: true } : null;
  const people: ComposerRow[] = input.peopleIds.flatMap((id) => {
    const row = snapshot.entities.find((entity) => entity.id === id && entity.campaign_id === cid && ["player", "companion", "npc", "transport", "mount"].includes(entity.kind) && !entity.public_profile?.unmet);
    if (!row) return [];
    const hero = row.id === input.heroId;
    const sheetRole = (row.character_sheet as { role?: unknown } | null | undefined)?.role;
    const line = firstSentence(row.details) || (typeof sheetRole === "string" ? sheetRole : "") || (row.kind === "companion" ? "A companion of the party." : "");
    return [{ kind: "person" as const, id: row.id, name: row.name, line, anchor: personAnchor(board, row.id), on: hero || (!!story && names(story, row.name)), ...(hero ? { hero } : {}) }];
  }).sort((a, b) => Number(!!b.hero) - Number(!!a.hero));
  const items: ComposerRow[] = itemsNamedIn(snapshot, story).map((row) => {
    const picture = sharedItemAnchor(board, snapshot, row.id).picture;
    return { kind: "item" as const, id: row.id, name: row.name, line: firstSentence(row.description) || row.category, anchor: picture ? { pictureId: picture.id, role: "item" as const, composition: picture.composition } : null, on: false };
  });
  // the defaults within the budget: rows with a picture count, in the order place, the hero, the others
  let left = composerBudget(board, input.model);
  for (const row of [...(place ? [place] : []), ...people, ...items]) {
    if (!row.on || !row.anchor) continue;
    if (left > 0) left -= 1; else row.on = false;
  }
  return { place, people, items };
}

// ---- the hand's choice ----
export const COMPOSER_LINE_MAX = 200;
export type ComposerChoice = {
  /** The turn the picture becomes a frame of (the current turn). */
  operationId: string;
  /** The people in the shot, in the panel's order (the hero first). */
  people: string[];
  placeId: string | null;
  items: string[];
  /** The one free line for mood or composition («tense standoff at the desk»); empty for none. */
  line: string;
  aspect: ComposerAspect;
  model: string;
};
/** The hand's choice as the server takes it: ids of records, one line (no line breaks, ≤ 200 characters), a known aspect
 * and model; at most six people and four items. Null when anything is off. */
export function parseComposerChoice(value: unknown): ComposerChoice | null {
  if (!isRecord(value)) return null;
  const allowed = new Set(["operationId", "people", "placeId", "items", "line", "aspect", "model"]);
  if (Object.keys(value).some((key) => !allowed.has(key))) return null;
  const ids = (v: unknown, max: number) => (Array.isArray(v) && v.length <= max && v.every(isUuidText) && new Set(v).size === v.length ? v as string[] : null);
  const people = ids(value.people, 6), items = ids(value.items ?? [], 4);
  const line = typeof value.line === "string" ? value.line.replace(/\s+/g, " ").trim() : value.line === undefined ? "" : null;
  if (!isUuidText(value.operationId) || !people || !items || line === null || line.length > COMPOSER_LINE_MAX || /[\r\n]/.test(String(value.line ?? "")) ||
    !(value.placeId === null || value.placeId === undefined || isUuidText(value.placeId)) || !isComposerAspect(value.aspect) || typeof value.model !== "string" || !pictureModel(value.model))
    return null;
  if (!people.length && !value.placeId && !items.length && !line) return null;
  return { operationId: value.operationId, people, placeId: (value.placeId as string | null | undefined) ?? null, items, line, aspect: value.aspect, model: value.model };
}

// ---- the brief ----
/** The scene's text of a composed picture: the last turn's moment (its first paragraph, as the committed frame reads it)
 * with the line on top as the director's note — unless the line has to replace it: the moment names someone the hand left
 * out of the shot (or speaks to the hero who is not in it), so drawing it would bring that person back. With no line the
 * moment is drawn as it is. */
export function composerScene(input: { narration: string; line: string; inFrame: readonly { id: string; name: string }[]; people: readonly { id: string; name: string }[]; heroId: string | null }) {
  const moment = firstParagraph(storyText(input.narration), true, { max: 480 });
  const inFrame = new Set(input.inFrame.map((row) => row.id));
  const named = moment ? input.people.filter((row) => names(moment, row.name)).map((row) => row.id) : [];
  if (moment && input.heroId && addressesHero(moment) && !named.includes(input.heroId)) named.push(input.heroId);
  const outside = named.filter((id) => !inFrame.has(id));
  const line = input.line.trim();
  if (!moment) return { moment: null, action: line, note: null, replaced: !!line, outside };
  if (!line) return { moment, action: moment, note: null, replaced: false, outside };
  if (outside.length) return { moment, action: line, note: null, replaced: true, outside };
  return { moment, action: moment, note: line, replaced: false, outside };
}
const SECOND_PERSON_EN: [RegExp, string][] = [[/(?<!\p{L})yourself(?!\p{L})/giu, "the hero"], [/(?<!\p{L})your(?!\p{L})/giu, "the hero's"], [/(?<!\p{L})you(?!\p{L})/giu, "the hero"]];
/** Names in the scene's text become the prompt's labels (a name in a picture prompt becomes lettering): the people in the
 * shot by their label, anyone else «someone out of view»; the English second person is the hero. */
export function labelScene(text: string, inFrame: readonly { name: string; label: string }[], others: readonly { name: string }[], heroLabel: string | null) {
  let out = relabel(text, [...inFrame, ...others.filter((row) => !inFrame.some((own) => own.name === row.name)).map((row) => ({ name: row.name, label: "someone out of view" }))]);
  for (const [pattern, word] of SECOND_PERSON_EN) out = out.replace(pattern, heroLabel ? word.replace("the hero", heroLabel) : "someone out of view");
  return out;
}

export type ComposerBriefInput = {
  choice: ComposerChoice;
  snapshot: CampaignSnapshot;
  board: Pick<PictureBoard, "pictures" | "styles">;
  /** The turn's public narration (the committed text). */
  narration: string;
  heroId: string | null;
  /** The look a prompt describes for a person (the visual profile, else the records' appearance) and their gear. */
  look: (entityId: string) => string;
  gear: (entityId: string) => { worn: string[]; packed: string[] };
  down: (entityId: string) => boolean;
  styleText: string;
  worldMinutes: number | null;
};
export class ComposerError extends Error {
  code: "validation" | "not_found";
  constructor(code: ComposerError["code"], message: string) { super(message); this.code = code; }
}
/** The composer's brief: requestFrame's records frame (compileRecordsFrame — the same identity locks, gear, anatomy guard,
 * reference roles and order) with the hand's choices on top: the people and the records the player toggled as the only
 * references, the line as the director's note, the aspect; the campaign style's reference image always last. Throws
 * ComposerError for a record that is not on the public scene or more references than the model takes. */
export function compileComposerFrame(input: ComposerBriefInput) {
  const { choice, snapshot, board } = input;
  const cid = snapshot.campaign.id;
  const entities = choice.people.map((id) => {
    const row = snapshot.entities.find((entity) => entity.id === id && entity.campaign_id === cid && ["player", "companion", "npc", "transport", "mount"].includes(entity.kind) && !entity.public_profile?.unmet);
    if (!row) throw new ComposerError("not_found", "a person of the choice is not on the public records");
    return row;
  });
  // the hero first, then the hand's order
  entities.sort((a, b) => Number(b.id === input.heroId) - Number(a.id === input.heroId));
  const place = choice.placeId ? snapshot.locations.find((row) => row.id === choice.placeId && row.campaign_id === cid && row.id === snapshot.publicState.current_location_id && ["known", "visited"].includes(row.status)) : null;
  if (choice.placeId && !place) throw new ComposerError("not_found", "the place of the choice is not the scene's place");
  const items = choice.items.map((id) => {
    const row = snapshot.items.find((item) => item.id === id && item.campaign_id === cid && item.quantity > 0);
    if (!row) throw new ComposerError("not_found", "an item of the choice is not on the records");
    return row;
  });
  const labels = entities.map((row, index) => ({ name: row.name, label: row.id === input.heroId ? "the hero" : `person ${index + 1}` }));
  const heroLabel = labels.find((_, index) => entities[index].id === input.heroId)?.label ?? null;
  const others = snapshot.entities.filter((row) => row.campaign_id === cid && ["player", "companion", "npc"].includes(row.kind) && !row.public_profile?.unmet);
  const scene = composerScene({ narration: input.narration, line: choice.line, inFrame: entities, people: others, heroId: input.heroId });
  // references: each toggled row's anchor, then the style's reference image (always, when the style has one)
  const references: { id: string; role: ReferenceRole; entityId?: string | null; item?: string }[] = [];
  for (const row of entities) { const anchor = personAnchor(board, row.id); if (anchor) references.push({ id: anchor.pictureId, role: anchor.role, entityId: row.id }); }
  const placePicture = place ? placeAnchor(board, place.id) : null;
  if (placePicture) references.push({ id: placePicture.pictureId, role: "place" });
  for (const row of items) {
    const picture = sharedItemAnchor(board, snapshot, row.id).picture;
    if (picture && !references.some((entry) => entry.id === picture.id)) references.push({ id: picture.id, role: "item", item: row.name.trim() });
  }
  const style = activeStyle(board);
  const max = maxReferencesFor(choice.model);
  if (references.length > composerBudget(board, choice.model)) throw new ComposerError("validation", `the model takes ${max} references`);
  if (style?.hasReference) references.push({ id: style.id, role: "style" });
  // the objects in words: each toggled item is in the frame; one without a picture is described by its record
  const objects = items.map((row) => (sharedItemAnchor(board, snapshot, row.id).picture ? row.name.trim() : `${row.name.trim()}${row.description.trim() ? ` (${firstSentence(row.description, 120).replace(/[.!?…]$/, "")})` : ""}`));
  const action = labelScene(scene.action, labels, others, heroLabel);
  const where = place ? labelScene(firstSentence(place.description, 160).replace(/[.!?…]$/, ""), labels, others, heroLabel) : "";
  const shot: Shot = {
    who: entities.map((row) => row.name),
    action: [action.replace(/[.\s]+$/, ""), objects.length ? `Also in the frame: ${objects.join("; ")}` : ""].filter(Boolean).join(". "),
    where, angle: "medium shot", mood: "",
    caption: firstSentence(scene.replaced ? choice.line : scene.moment ?? choice.line, 200),
  };
  const compiled = compileRecordsFrame({
    modelId: choice.model, shot, style: input.styleText, items: snapshot.items, maxReferences: max, worldMinutes: input.worldMinutes,
    note: scene.note ? labelScene(scene.note, labels, others, heroLabel) : null,
    people: entities.map((row) => ({ name: row.name, entity: row, appearance: input.look(row.id),
      ...(["player", "companion", "npc"].includes(row.kind) ? { gear: input.gear(row.id), down: input.down(row.id) } : {}) })),
    references,
  });
  return { prompt: compiled.prompt, referenceIds: compiled.referenceIds, shot, scene,
    priceUsdMicros: composerPriceUsdMicros(choice.model, choice.aspect, compiled.referenceIds.length) };
}
