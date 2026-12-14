// The shadow state of one dm-loop-v1 turn: a clone of the claimed source that
// every accepted tool call mutates, plus the collapsed RecordChange list that
// the commit sends to SQL. References from the model resolve against it.
import type { JsonObject, MechanicsConfiguration } from "../contracts.ts";
import type { Entity, Item, Location, Quest, Storage } from "../../persistence/contracts.ts";
import type { PrivatePatch, RecordChange, RecordFamily, RuntimeSource } from "../server-contracts.ts";
import { applyAstraShadowChanges } from "../astra-ordered-effects.ts";
import { stableGameplayId } from "../dice.ts";
import { isUuid } from "../../persistence/validation.ts";
import { possessionsLabel } from "./receipt-text.ts";
import type { DmLoopShadowDelta, DmLoopTurnCounters } from "./contracts.ts";
import { companyOn, isPlayerCharacter } from "./company.ts";

/** A rejected tool call: the reason goes back to the model, the turn continues. */
export class ToolReject extends Error {
  readonly hint: string | null;
  constructor(reason: string, hint: string | null = null) {
    super(reason);
    this.name = "ToolReject";
    this.hint = hint;
  }
}
/** Polish 3 §3: two IDs are «nearly the same» when, dashes aside, they are within two edits
 * (a dropped, doubled or mistyped character) of each other and share their first eight characters. */
export function nearlySameId(text: string, id: string): boolean {
  const a = text.toLocaleLowerCase().replace(/-/g, "");
  const b = id.toLocaleLowerCase().replace(/-/g, "");
  if (a === b) return true;
  if (a.slice(0, 8) !== b.slice(0, 8) || Math.abs(a.length - b.length) > 2) return false;
  // Levenshtein distance, bounded at 3 (two rows of the matrix).
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (current[j] < best) best = current[j];
    }
    if (best > 2) return false;
    previous = current;
  }
  return previous[b.length] <= 2;
}

export function reject(condition: unknown, reason: string, hint: string | null = null): asserts condition {
  if (!condition) throw new ToolReject(reason, hint);
}

const familyRank: Record<RecordFamily, number> = {
  entities: 0, locations: 1, storages: 2, items: 3, quests: 4, public_state: 5,
  conversations: 6, rest_records: 6, recipes: 6, effects: 6, encounters: 6,
  encounter_participants: 7, pending_actions: 7, provenance: 7,
};

export type ShadowRef = { family: "entities" | "items" | "locations" | "quests" | "storages"; id: string };

export class ShadowState {
  readonly source: RuntimeSource;
  readonly operationId: string;
  readonly campaignId: string;
  private readonly changes = new Map<string, RecordChange>();
  readonly privatePatches: PrivatePatch[] = [];
  readonly localKeys = new Map<string, ShadowRef>();
  readonly createdIds = new Set<string>();
  minutesAdvanced = 0;
  finished = false;
  /** What this turn created so far, checked against the pinned per-turn limits. */
  counters: DmLoopTurnCounters = { moneyGranted: 0, itemsCreated: 0, charactersCreated: 0 };

  constructor(source: RuntimeSource, operationId: string) {
    this.source = structuredClone(source);
    this.operationId = operationId;
    this.campaignId = source.snapshot.campaign.id;
  }

  /** Rebuild the after-state of an earlier attempt from its persisted delta. */
  static restore(source: RuntimeSource, operationId: string, delta: DmLoopShadowDelta | null): ShadowState {
    const shadow = new ShadowState(source, operationId);
    if (!delta) return shadow;
    for (const change of delta.changes) shadow.apply(change);
    // The claim is the original source. Rebuild both the pending write list and its
    // materialized values once, in order. clone() starts with materialized values instead.
    for (const patch of delta.privatePatches) {
      if (patch.operation === "advance" && patch.kind === "clock" && patch.amount !== null)
        shadow.advanceClock(patch.key, patch.amount);
      else if (patch.operation === "set" && patch.value !== null)
        shadow.setPrivate(patch.kind, patch.key, patch.value);
      else throw new Error("Invalid private checkpoint patch");
    }
    for (const entry of delta.localKeys) shadow.localKeys.set(entry.key, { family: entry.family as ShadowRef["family"], id: entry.id });
    for (const id of delta.createdIds) shadow.createdIds.add(id);
    shadow.source.runtime.worldMinutes = delta.worldMinutes;
    shadow.source.runtime.configuration = structuredClone(delta.configuration);
    shadow.minutesAdvanced = delta.minutesAdvanced;
    shadow.finished = delta.finished;
    if (delta.counters) shadow.counters = { ...delta.counters };
    return shadow;
  }

  /** A deep copy to try one tool call on; adopted only when the call is accepted. */
  clone(): ShadowState {
    const copy = new ShadowState(this.source, this.operationId);
    for (const [key, change] of this.changes) copy.changes.set(key, structuredClone(change));
    copy.privatePatches.push(...structuredClone(this.privatePatches));
    for (const [key, ref] of this.localKeys) copy.localKeys.set(key, ref);
    for (const id of this.createdIds) copy.createdIds.add(id);
    copy.minutesAdvanced = this.minutesAdvanced;
    copy.recordAt = this.recordAt;
    copy.finished = this.finished;
    copy.counters = { ...this.counters };
    return copy;
  }

  /** Take over the state of a candidate clone (an accepted tool call). */
  adopt(candidate: ShadowState) {
    this.source.snapshot = candidate.source.snapshot;
    this.source.runtime = candidate.source.runtime;
    this.source.privateState = candidate.source.privateState;
    this.changes.clear();
    for (const change of candidate.changesInOrder()) this.changes.set(`${change.family}:${change.id}`, change);
    this.privatePatches.splice(0, this.privatePatches.length, ...candidate.privatePatches);
    this.localKeys.clear();
    for (const [key, ref] of candidate.localKeys) this.localKeys.set(key, ref);
    this.createdIds.clear();
    for (const id of candidate.createdIds) this.createdIds.add(id);
    this.minutesAdvanced = candidate.minutesAdvanced;
    this.finished = candidate.finished;
    this.counters = { ...candidate.counters };
  }

  changesInOrder(): RecordChange[] {
    return [...this.changes.values()];
  }

  delta(): DmLoopShadowDelta {
    return {
      changes: this.orderedChanges(),
      privatePatches: structuredClone(this.privatePatches),
      localKeys: [...this.localKeys.entries()].map(([key, ref]) => ({ key, family: ref.family, id: ref.id })),
      worldMinutes: this.source.runtime.worldMinutes,
      configuration: structuredClone(this.source.runtime.configuration),
      createdIds: [...this.createdIds],
      minutesAdvanced: this.minutesAdvanced,
      finished: this.finished,
      counters: { ...this.counters },
    };
  }

  /** Collapsed changes, parents before children, one row per record. */
  orderedChanges(): RecordChange[] {
    return [...this.changes.values()].map((change, index) => ({ change, index }))
      .sort((a, b) => familyRank[a.change.family] - familyRank[b.change.family] || a.index - b.index)
      .map((entry) => structuredClone(entry.change));
  }

  get snapshot() { return this.source.snapshot; }
  get runtime() { return this.source.runtime; }
  get worldMinutes() { return this.source.runtime.worldMinutes; }
  /** The minute a record is stamped at (a note's «true since», a plan's due, an item's history): the clock, or — while a
   * message's time passing is written first — the minute the call would have had in the model's own order (recordOrder). */
  recordAt: number | null = null;
  get now() { return this.recordAt ?? this.worldMinutes; }

  /** Apply one validated change to the clone and collapse it into the commit list. */
  apply(change: RecordChange) {
    applyAstraShadowChanges(this.source, [structuredClone(change)]);
    const key = `${change.family}:${change.id}`;
    const before = this.changes.get(key);
    this.changes.set(key, {
      family: change.family, id: change.id,
      expectedRevision: before ? before.expectedRevision : change.expectedRevision,
      values: { ...before?.values, ...structuredClone(change.values) },
    });
    if (!before && change.expectedRevision === null) this.createdIds.add(change.id);
  }

  /** Deterministic ID for a record this turn creates under a local key. */
  newId(key: string): string {
    return stableGameplayId(this.operationId, `dm-loop:${key}`);
  }

  bindLocalKey(key: string, ref: ShadowRef) {
    reject(!this.localKeys.has(key), `The local key "${key}" is already used in this turn.`,
      "Choose another localKey, or refer to the existing record by it.");
    this.localKeys.set(key, ref);
  }

  entity(id: string): Entity | undefined {
    return this.snapshot.entities.find((row) => row.id === id && row.campaign_id === this.campaignId);
  }
  item(id: string): Item | undefined {
    return this.snapshot.items.find((row) => row.id === id && row.campaign_id === this.campaignId);
  }
  location(id: string): Location | undefined {
    return this.snapshot.locations.find((row) => row.id === id && row.campaign_id === this.campaignId);
  }
  quest(id: string): Quest | undefined {
    return this.snapshot.quests.find((row) => row.id === id && row.campaign_id === this.campaignId);
  }
  storage(id: string): Storage | undefined {
    return this.snapshot.storages.find((row) => row.id === id && row.campaign_id === this.campaignId);
  }

  /** The player's hero: the controlled player entity. */
  hero(): Entity {
    const controlled = this.runtime.configuration?.controlledEntityIds ?? [];
    const hero = this.snapshot.entities.find((row) => row.kind === "player" &&
      row.campaign_id === this.campaignId && (controlled.length === 0 || controlled.includes(row.id)))
      ?? this.snapshot.entities.find((row) => row.kind === "player" && row.campaign_id === this.campaignId);
    reject(hero, "This campaign has no player character yet.");
    return hero;
  }

  /** Multi-hero 1: a company table (the DM option «company»). */
  get company(): boolean {
    return companyOn(this.source.dmOptions);
  }
  /** A player character: the hero; at a company table also every controlled party member (company.ts). */
  isPlayerCharacter(entity: Entity | null | undefined): boolean {
    return isPlayerCharacter(entity, this.runtime.configuration?.controlledEntityIds ?? [], this.company);
  }

  /** Party: the hero plus companions marked controlled. */
  partyIds(): string[] {
    const hero = this.hero();
    const controlled = new Set(this.runtime.configuration?.controlledEntityIds ?? []);
    return [hero.id, ...this.snapshot.entities.filter((row) => row.kind === "companion" &&
      row.campaign_id === this.campaignId && controlled.has(row.id) && row.id !== hero.id).map((row) => row.id)];
  }

  isPresent(entityId: string): boolean {
    return this.runtime.configuration?.presentEntityIds.includes(entityId) ?? false;
  }

  /** Resolve a model reference: an ID, a local key, or a unique exact name. */
  resolve(value: unknown, families: ShadowRef["family"][], what: string): ShadowRef {
    reject(typeof value === "string" && value.trim().length > 0, `${what} is missing.`);
    const text = value.trim();
    const local = this.localKeys.get(text);
    if (local && families.includes(local.family)) return local;
    // (the guard is called on an unknown so the string type survives the false branch)
    if (isUuid(text as unknown)) {
      for (const family of families) {
        if (this.rowsOf(family).some((row) => row.id === text)) return { family, id: text };
      }
      throw new ToolReject(`${what}: no ${families.join("/")} record with ID ${text} in this campaign.`,
        "Use an ID from the context or a local key of a record created in this turn.");
    }
    const lower = text.toLocaleLowerCase();
    // Polish 3 §3: a model copies an ID the state lists and drops or doubles a character
    // (the bake-off's move_party rejection: «db431570-f3e9-542c-cea-…» for «…-9cea-…»).
    // A hex-and-dash string that is one or two edits away from exactly one listed ID is that ID.
    if (/^[0-9a-f-]{30,40}$/i.test(lower) && !isUuid(text as unknown)) {
      const near = families.flatMap((family) => this.rowsOf(family).filter((row) => nearlySameId(lower, row.id)).map((row) => ({ family, id: row.id })));
      if (near.length === 1) return near[0];
    }
    const matches: ShadowRef[] = [];
    for (const family of families) {
      for (const row of this.rowsOf(family)) {
        const named = row as unknown as { name?: unknown; title?: unknown };
        const name = typeof named.name === "string" ? named.name : typeof named.title === "string" ? named.title : "";
        if (name.toLocaleLowerCase() === lower) matches.push({ family, id: row.id });
      }
    }
    if (matches.length === 1) return matches[0];
    if (matches.length > 1)
      throw new ToolReject(`${what}: the name "${text}" matches several records.`,
        `Use one of the IDs: ${matches.map((m) => m.id).join(", ")}.`);
    // One retry should be enough: the rejection names the closest existing
    // records (shared words, or one name containing the other) with their IDs.
    const close = this.closeNames(text, families);
    throw new ToolReject(`${what}: nothing named "${text}" exists yet and it is not a local key of this turn.`,
      close.length ? `Did you mean ${close.map((row) => `${row.name} (${row.id})`).join(", ")}? Use that ID, or create a new record first (upsert_character / upsert_place / item create).`
        : `Known ${families.join("/")}: ${this.knownNames(families).join(", ") || "none"}. Create the record first (upsert_character / upsert_place / item create) or use an existing ID.`);
  }

  private namesOf(families: ShadowRef["family"][]): { family: ShadowRef["family"]; id: string; name: string }[] {
    return families.flatMap((family) => this.rowsOf(family).map((row) => {
      const named = row as unknown as { name?: unknown; title?: unknown };
      return { family, id: row.id, name: typeof named.name === "string" ? named.name : typeof named.title === "string" ? named.title : "" };
    })).filter((row) => row.name);
  }

  /** Records whose name shares a word with the text or contains it (or vice versa). */
  closeNames(text: string, families: ShadowRef["family"][]): { family: ShadowRef["family"]; id: string; name: string }[] {
    const lower = text.toLocaleLowerCase();
    const words = new Set(lower.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3));
    return this.namesOf(families).filter((row) => {
      const name = row.name.toLocaleLowerCase();
      return name.includes(lower) || lower.includes(name) ||
        name.split(/[^\p{L}\p{N}]+/u).some((w) => w.length >= 3 && words.has(w));
    }).slice(0, 6);
  }

  knownNames(families: ShadowRef["family"][]): string[] {
    return this.namesOf(families).slice(0, 12).map((row) => `${row.name} (${row.id})`);
  }

  rowsOf(family: ShadowRef["family"]): { id: string; campaign_id: string }[] {
    const rows = family === "entities" ? this.snapshot.entities : family === "items" ? this.snapshot.items
      : family === "locations" ? this.snapshot.locations : family === "quests" ? this.snapshot.quests
      : this.snapshot.storages;
    return rows.filter((row) => row.campaign_id === this.campaignId);
  }

  /** Names close to a given one (same words, case-insensitive) for a creation hint. */
  similarEntities(name: string): Entity[] {
    const words = new Set(name.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3));
    if (!words.size) return [];
    return this.snapshot.entities.filter((row) => row.campaign_id === this.campaignId &&
      row.name.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).some((w) => w.length >= 3 && words.has(w)));
  }

  /** Storage that holds an entity's possessions, created on demand. */
  storageFor(entity: Entity): Storage {
    const existing = this.snapshot.storages.filter((row) => row.campaign_id === this.campaignId &&
      row.entity_id === entity.id).sort((a, b) => a.id.localeCompare(b.id))[0];
    if (existing) return existing;
    const kind: Storage["kind"] = entity.kind === "player" ? "player" : entity.kind === "companion" ? "companion"
      : entity.kind === "npc" ? "merchant" : "transport";
    const id = this.newId(`storage:${entity.id}`);
    // Named in the campaign language (polish item 19): «Вещи Марты», not «Possessions of Марта».
    this.apply({ family: "storages", id, expectedRevision: null,
      values: { name: possessionsLabel(this.snapshot.settings.values.language === "ru" ? "ru" : "en", entity.name).slice(0, 160), kind, entity_id: entity.id } });
    return this.storage(id)!;
  }

  /** The shared camp stock (always exists; created on first use). */
  campStorage(): Storage {
    const existing = this.snapshot.storages.filter((row) => row.campaign_id === this.campaignId &&
      row.kind === "camp").sort((a, b) => a.id.localeCompare(b.id))[0];
    if (existing) return existing;
    const id = this.newId("storage:camp");
    this.apply({ family: "storages", id, expectedRevision: null, values: { name: this.snapshot.settings.values.language === "ru" ? "Лагерь" : "Camp", kind: "camp", entity_id: null } });
    return this.storage(id)!;
  }

  setConfiguration(next: MechanicsConfiguration) {
    this.source.runtime.configuration = structuredClone(next);
  }

  configuration(): MechanicsConfiguration {
    const current = this.runtime.configuration;
    if (current) return structuredClone(current);
    const hero = this.hero();
    return { profile: "console-basic-v1", controlledEntityIds: [hero.id], presentEntityIds: [hero.id],
      nearbyStorageIds: [], safeLocationIds: [], itemRules: [] };
  }

  /** Private fact bucket as the shadow sees it (patches of this turn included). */
  privateValue(kind: PrivatePatch["kind"], key: string): string | number | null {
    const bucket = this.source.privateState[kind];
    const value = bucket && typeof bucket === "object" && !Array.isArray(bucket) ? bucket[key] : undefined;
    return typeof value === "string" || typeof value === "number" ? value : null;
  }

  setPrivate(kind: PrivatePatch["kind"], key: string, value: string) {
    const bucket = this.source.privateState[kind];
    const next: JsonObject = bucket && typeof bucket === "object" && !Array.isArray(bucket) ? bucket : {};
    next[key] = value;
    this.source.privateState[kind] = next;
    this.privatePatches.push({ kind, key, operation: "set", value, amount: null });
  }

  advanceClock(key: string, amount: number) {
    const bucket = this.source.privateState.clock;
    const next: JsonObject = bucket && typeof bucket === "object" && !Array.isArray(bucket) ? bucket : {};
    next[key] = Number(next[key] ?? 0) + amount;
    this.source.privateState.clock = next;
    this.privatePatches.push({ kind: "clock", key, operation: "advance", value: null, amount });
  }
}
