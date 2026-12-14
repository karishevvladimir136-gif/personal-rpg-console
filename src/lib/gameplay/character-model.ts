import type { MemorySource, MemorySourceRef } from "../memory/server-contracts.ts";
import type { TurnInput } from "./contracts.ts";
import type { PrivatePatch, RuntimeSource } from "./server-contracts.ts";
import { DmError } from "./dm-errors.ts";
import { isUuid } from "../persistence/validation.ts";

// A compact, server-private value in dm_state.contents.npc.character_<actor UUID>.
// This is interpretation and fictional state, never Canon or positive knowledge.
export type CharacterEvidence = Pick<MemorySourceRef, "kind" | "id" | "version" | "part" | "visibility">;
/** Optional fields keep historical notes valid without assigning them a new scene or a guessed witness. */
export type WitnessMode = "seen" | "heard" | "inferred";
export type MemoryOrigin = { evidence: CharacterEvidence; via?: WitnessMode };
export type CharacterEpisode = MemoryOrigin & { id?: string; meaning: string; cue: string | null; origins?: MemoryOrigin[] };
/** How the person talks (polish group 7): register and vocabulary, sentence length, verbal tics with how
 * often each may sound, what they never say, and ты/вы towards each person. The DM keeps it up to date. */
export type SpeechProfile = {
  register: string;
  sentenceLength: "short" | "mixed" | "long";
  tics: { phrase: string; frequency: "rare" | "sometimes" | "often" }[];
  neverSays: string[];
  address: { actorId: string; form: "ты" | "вы" }[];
};
export type CharacterModel = {
  schemaVersion: 1;
  actorId: string;
  // Ordinary mutations cite the exact committed turn; owner establishment is null.
  basisOperationId: string | null;
  identity: {
    values: string[];
    wants: string[];
    boundaries: string[];
    loyalties: string[];
    signatures: string[];
    observableVoice: string;
  };
  current: {
    goal: string | null;
    stress: "settled" | "strained" | "acute";
    preoccupation: string | null;
    obligation: string | null;
  };
  beliefs: { id?: string; via?: WitnessMode; text: string; confidence: "tentative" | "supported"; aboutActorId: string | null; evidence: CharacterEvidence }[];
  relationships: { actorId: string; affection: "distant" | "open" | "close"; trust: "low" | "guarded" | "earned"; respect: "low" | "mixed" | "high"; unresolvedHurt: string | null; evidence: CharacterEvidence }[];
  episodes: CharacterEpisode[];
  /** Absent on models stored before the polish stage; null until the DM writes it. */
  speech?: SpeechProfile | null;
};

const ID_PREFIX = "character_";

/** Bounds of one Character Model. Since Stage 2b these are anti-garbage limits,
 * not a budget: lists of a dozen entries, texts of a few hundred characters,
 * one model within the 6000-character private-note limit of the dm-loop-v1
 * commit (migration 53). The old turn path's SQL (migration 20) still enforces
 * the original 120/160-character, 2–3-entry bounds on its own commits and on
 * owner corrections; Stage 4 revisits that screen. */
export const CHARACTER_MODEL_BOUNDS = {
  /** Entries per identity list (values, wants, boundaries, loyalties, signatures). */
  listItems: 12,
  /** Characters of a list entry, a current-state field or an unresolved hurt. */
  listText: 400,
  /** Characters of a belief or an episode's meaning. */
  longText: 600,
  voice: 600,
  cue: 160,
  beliefs: 12,
  relationships: 12,
  episodes: 40,
  /** Characters of the stored JSON (polish item 8: 64 000; migration 61 lets a
   * Character Model note hold 160 000 bytes, which this many characters never
   * exceed in UTF-8). */
  chars: 64_000,
  /** Kept for callers that still size the model in bytes (the SQL bound). */
  bytes: 160_000,
  /** The speech profile: tics, «never says» lines and ты/вы pairs. */
  speechItems: 12,
} as const;
const MAX_VALUE_CHARS = CHARACTER_MODEL_BOUNDS.chars;
const MAX_PACKET_BYTES = 48_000;
/** The old turn path's packet of present characters: a budget, not two people (plan §9). */
const MAX_ACTORS = 8;

function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || keys.some((key) => !Object.hasOwn(value, key)))
    throw new DmError("validation");
  return value as Record<string, unknown>;
}
const B = CHARACTER_MODEL_BOUNDS;
function short(value: unknown, max: number = B.listText): string {
  if (typeof value !== "string" || !value.trim() || value.length > max || value.includes("\0"))
    throw new DmError("validation");
  return value;
}
function maybe(value: unknown, max: number = B.listText): string | null {
  return value === null ? null : short(value, max);
}
function words(value: unknown, max: number): string[] {
  if (!Array.isArray(value) || value.length > max || value.some((item) => typeof item !== "string"))
    throw new DmError("validation");
  return value.map((entry) => short(entry, B.listText));
}
function choice<T extends string>(value: unknown, choices: readonly T[]): T {
  if (typeof value !== "string" || !choices.includes(value as T)) throw new DmError("validation");
  return value as T;
}
function evidence(value: unknown): CharacterEvidence {
  const v = object(value, ["kind", "id", "version", "part", "visibility"]);
  const kind = choice(v.kind, ["scene", "event", "private_event"] as const);
  if (!isUuid(v.id) || !Number.isSafeInteger(v.part) || (v.part as number) < 0 || (v.part as number) > 20)
    throw new DmError("validation");
  return { kind, id: v.id, version: short(v.version, 80), part: v.part as number,
    visibility: choice(v.visibility, ["public", "private"] as const) };
}

function memoryFields(entry: unknown, required: string[], optional: string[]) {
  return object(entry, [...required, ...optional.filter((key) => !!entry && Object.hasOwn(entry as object, key))]);
}
function memoryMeta(row: Record<string, unknown>): { id?: string; via?: WitnessMode } {
  const id = row.id === undefined ? undefined : short(row.id, 80);
  if (id && !/^[a-zA-Z0-9_-]+$/.test(id)) throw new DmError("validation");
  return { ...(id ? { id } : {}), ...(row.via === undefined ? {} : { via: choice(row.via, ["seen", "heard", "inferred"] as const) }) };
}

export function parseSpeechProfile(value: unknown): SpeechProfile {
  const s = object(value, ["register", "sentenceLength", "tics", "neverSays", "address"]);
  if (!Array.isArray(s.tics) || s.tics.length > B.speechItems || !Array.isArray(s.address) || s.address.length > B.speechItems) throw new DmError("validation");
  const address = s.address.map((entry) => { const a = object(entry, ["actorId", "form"]); if (!isUuid(a.actorId)) throw new DmError("validation");
    return { actorId: a.actorId, form: choice(a.form, ["ты", "вы"] as const) }; });
  if (new Set(address.map((a) => a.actorId)).size !== address.length) throw new DmError("validation");
  return { register: short(s.register, B.voice), sentenceLength: choice(s.sentenceLength, ["short", "mixed", "long"] as const),
    tics: s.tics.map((entry) => { const t = object(entry, ["phrase", "frequency"]); return { phrase: short(t.phrase, B.listText), frequency: choice(t.frequency, ["rare", "sometimes", "often"] as const) }; }),
    neverSays: words(s.neverSays, B.speechItems), address };
}

export function parseCharacterModel(value: unknown): CharacterModel {
  const keys = ["schemaVersion", "actorId", "basisOperationId", "identity", "current", "beliefs", "relationships", "episodes"];
  const hasSpeech = !!value && typeof value === "object" && Object.hasOwn(value, "speech");
  const v = object(value, hasSpeech ? [...keys, "speech"] : keys);
  if (v.schemaVersion !== 1 || !isUuid(v.actorId) || (v.basisOperationId !== null && !isUuid(v.basisOperationId))) throw new DmError("validation");
  const i = object(v.identity, ["values", "wants", "boundaries", "loyalties", "signatures", "observableVoice"]);
  const current = object(v.current, ["goal", "stress", "preoccupation", "obligation"]);
  if (!Array.isArray(v.beliefs) || v.beliefs.length > B.beliefs || !Array.isArray(v.relationships) || v.relationships.length > B.relationships ||
      !Array.isArray(v.episodes) || v.episodes.length > B.episodes) throw new DmError("validation");
  const model: CharacterModel = {
    schemaVersion: 1,
    actorId: v.actorId,
    basisOperationId: v.basisOperationId as string | null,
    identity: { values: words(i.values, B.listItems), wants: words(i.wants, B.listItems), boundaries: words(i.boundaries, B.listItems),
      loyalties: words(i.loyalties, B.listItems), signatures: words(i.signatures, B.listItems), observableVoice: short(i.observableVoice, B.voice) },
    current: { goal: maybe(current.goal), stress: choice(current.stress, ["settled", "strained", "acute"] as const),
      preoccupation: maybe(current.preoccupation), obligation: maybe(current.obligation) },
    beliefs: v.beliefs.map((entry) => {
      const b = memoryFields(entry, ["text", "confidence", "aboutActorId", "evidence"], ["id", "via"]);
      if (b.aboutActorId !== null && !isUuid(b.aboutActorId)) throw new DmError("validation");
      return { ...memoryMeta(b), text: short(b.text, B.longText), confidence: choice(b.confidence, ["tentative", "supported"] as const),
        aboutActorId: b.aboutActorId as string | null, evidence: evidence(b.evidence) };
    }),
    relationships: v.relationships.map((entry) => {
      const r = object(entry, ["actorId", "affection", "trust", "respect", "unresolvedHurt", "evidence"]);
      if (!isUuid(r.actorId) || r.actorId === v.actorId) throw new DmError("validation");
      return { actorId: r.actorId, affection: choice(r.affection, ["distant", "open", "close"] as const),
        trust: choice(r.trust, ["low", "guarded", "earned"] as const), respect: choice(r.respect, ["low", "mixed", "high"] as const),
        unresolvedHurt: maybe(r.unresolvedHurt, B.listText), evidence: evidence(r.evidence) };
    }),
    episodes: v.episodes.map((entry) => {
      const e = memoryFields(entry, ["evidence", "meaning", "cue"], ["id", "via", "origins"]);
      if (e.origins !== undefined && (!Array.isArray(e.origins) || !e.origins.length || e.origins.length > B.chars / 80))
        throw new DmError("validation");
      const origins = Array.isArray(e.origins) ? e.origins.map((item) => {
        const row = memoryFields(item, ["evidence"], ["via"]);
        return { evidence: evidence(row.evidence), ...memoryMeta(row) };
      }) : undefined;
      return { ...memoryMeta(e), evidence: evidence(e.evidence), meaning: short(e.meaning, B.longText),
        cue: maybe(e.cue, B.cue), ...(origins ? { origins } : {}) };
    }),
    ...(hasSpeech ? { speech: v.speech === null ? null : parseSpeechProfile(v.speech) } : {}),
  };
  for (const rows of [model.beliefs, model.episodes]) {
    const ids = rows.flatMap((row) => row.id ? [row.id] : []);
    if (new Set(ids).size !== ids.length) throw new DmError("validation");
  }
  if (model.speech?.address.some((a) => a.actorId === model.actorId)) throw new DmError("validation");
  if (new Set(model.relationships.map((r) => r.actorId)).size !== model.relationships.length ||
      JSON.stringify(model).length > MAX_VALUE_CHARS) throw new DmError("validation");
  return model;
}

function storedModel(source: RuntimeSource, actorId: string): CharacterModel | null {
  const bucket = source.privateState.npc;
  if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) return null;
  const raw = bucket[`${ID_PREFIX}${actorId}`];
  if (raw === undefined) return null;
  if (typeof raw !== "string") throw new DmError("context");
  try {
    const model = parseCharacterModel(JSON.parse(raw));
    if (model.actorId !== actorId) throw new DmError("context");
    return model;
  } catch { throw new DmError("context"); }
}

function sameEvidence(a: CharacterEvidence, source: MemorySource) {
  const b = source.ref;
  return a.kind === b.kind && a.id === b.id && a.version === b.version && a.part === b.part && a.visibility === b.visibility;
}
function authorizedEvidence(source: RuntimeSource, actorId: string, ref: CharacterEvidence): boolean {
  const memory = source.memory;
  if (!memory || memory.campaignId !== source.snapshot.campaign.id || !memory.complete) return false;
  return [...memory.exactEvents, ...memory.historical, ...memory.privateHistorical].some((row) =>
    row.campaignId === memory.campaignId && row.current && row.status === "valid" && row.knownBy.includes(actorId) && sameEvidence(ref, row));
}

export function validateCharacterPatches(source: RuntimeSource, input: TurnInput, patches: PrivatePatch[]) {
  for (const patch of patches) {
    if (patch.kind !== "npc" || !patch.key.startsWith(ID_PREFIX)) continue;
    const actorId = patch.key.slice(ID_PREFIX.length);
    if (!isUuid(actorId) || patch.operation !== "set" || typeof patch.value !== "string" || patch.amount !== null ||
        input.mode === "mechanic" || input.mode === "feedback" || input.mode === "ooc") throw new DmError("validation");
    const actor = source.snapshot.entities.find((row) => row.id === actorId && row.campaign_id === input.campaignId);
    if (!actor || !["npc", "companion"].includes(actor.kind) || (source.worldLogicPresence ?? source.runtime.configuration)?.controlledEntityIds.includes(actorId))
      throw new DmError("validation");
    if (input.mode === "companion" ? actorId !== input.companionId :
      !(source.worldLogicPresence ?? source.runtime.configuration)?.presentEntityIds.includes(actorId)) throw new DmError("validation");
    const old = storedModel(source, actorId);
    if (!old) throw new DmError("validation"); // Only explicit owner correction establishes identity.
    let next: CharacterModel;
    try { next = parseCharacterModel(JSON.parse(patch.value)); } catch { throw new DmError("validation"); }
    if (next.actorId !== actorId || next.basisOperationId !== input.operationId ||
        JSON.stringify(old.identity) !== JSON.stringify(next.identity) ||
        [...next.beliefs.map((v) => v.evidence), ...next.relationships.map((v) => v.evidence), ...next.episodes.flatMap((v) => [v.evidence, ...(v.origins ?? []).map((origin) => origin.evidence)])]
          .some((ref) => !authorizedEvidence(source, actorId, ref)) ||
        [...next.beliefs.map((v) => v.aboutActorId), ...next.relationships.map((v) => v.actorId)]
          .some((id) => id !== null && !source.snapshot.entities.some((row) => row.id === id && row.campaign_id === input.campaignId)))
      throw new DmError("validation");
  }
}

export function privateStateWithoutCharacterModels(source: RuntimeSource) {
  const npc = source.privateState.npc;
  if (!npc || typeof npc !== "object" || Array.isArray(npc)) return source.privateState;
  return { ...source.privateState, npc: Object.fromEntries(Object.entries(npc).filter(([key]) => !key.startsWith(ID_PREFIX))) };
}

export function characterPacket(source: RuntimeSource, input: TurnInput, audience: "narrate"): { actorId: string; observableVoice: string }[];
export function characterPacket(source: RuntimeSource, input: TurnInput, audience: "plan"): {
  actorId: string; identity: CharacterModel["identity"]; current: CharacterModel["current"];
  beliefs: CharacterModel["beliefs"]; relationships: CharacterModel["relationships"]; episodes: CharacterModel["episodes"];
}[];
export function characterPacket(source: RuntimeSource, input: TurnInput, audience: "plan" | "narrate") {
  const controlled = new Set((source.worldLogicPresence ?? source.runtime.configuration)?.controlledEntityIds ?? []);
  const present = new Set((source.worldLogicPresence ?? source.runtime.configuration)?.presentEntityIds ?? []);
  const referencedAt = (name: string) => {
    const text = input.input.toLocaleLowerCase();
    const needle = name.toLocaleLowerCase();
    let at = text.indexOf(needle);
    while (at >= 0) {
      const before = at ? text[at - 1] : "";
      const after = text[at + needle.length] ?? "";
      if ((!before || !/[\p{L}\p{N}]/u.test(before)) && (!after || !/[\p{L}\p{N}]/u.test(after))) return at;
      at = text.indexOf(needle, at + needle.length);
    }
    return -1;
  };
  // Eligibility, an existing valid model, and relevance are resolved before
  // the bounded context cap. Entity insertion order must not hide the person
  // the player actually addressed.
  const candidates = source.snapshot.entities.flatMap((actor) => {
    if (actor.campaign_id !== input.campaignId || !["npc", "companion"].includes(actor.kind) || controlled.has(actor.id)) return [];
    const mention = input.mode === "companion" ? -1 : referencedAt(actor.name);
    const inScene = present.has(actor.id);
    if (input.mode === "companion" ? actor.id !== input.companionId : !inScene && (audience === "narrate" || mention < 0)) return [];
    const model = storedModel(source, actor.id);
    return model ? [{ actor, model, mention, inScene }] : [];
  }).sort((a, b) =>
    (audience === "plan" && input.mode !== "companion" ? Number(b.mention >= 0) - Number(a.mention >= 0) : 0) ||
    (a.mention >= 0 && b.mention >= 0 ? a.mention - b.mention : 0) ||
    Number(b.inScene) - Number(a.inScene) || a.actor.id.localeCompare(b.actor.id));
  const rows = [];
  for (const { actor, model } of candidates.slice(0, MAX_ACTORS)) {
    if (audience === "narrate") {
      rows.push({ actorId: actor.id, observableVoice: model.identity.observableVoice });
      continue;
    }
    const filter = <T extends { evidence: CharacterEvidence }>(items: T[]) => items.filter((item) => authorizedEvidence(source, actor.id, item.evidence));
    rows.push({ actorId: actor.id, identity: model.identity, current: model.current,
      beliefs: filter(model.beliefs), relationships: filter(model.relationships), episodes: filter(model.episodes)
        .filter((episode) => episode.origins?.every((row) => authorizedEvidence(source, actor.id, row.evidence)) ?? true) });
  }
  if (Buffer.byteLength(JSON.stringify(rows), "utf8") > MAX_PACKET_BYTES) throw new DmError("context");
  return rows;
}
