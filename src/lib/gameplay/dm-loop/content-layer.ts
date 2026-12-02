// DM_LAYER_2 (docs/stages/DM_LAYER_2.md): the content layer around a turn — what the DM reads of it before the turn (the
// seed row at the door, the floating-secret count), the marks the DM makes in the turn (note_world kind «content») and
// the server's own step after the turn (the place visited, a new place's kind drawn, the empty-seed flag). The layer is
// DM-private: it travels only in the private tail and «now», and a pure-simulation campaign has none of it.
// The rule over everything: the DM decides at prep, reads at the door. Pure: no server imports.
import type { RuntimeSource } from "../server-contracts.ts";
import type { CampaignSnapshot } from "../../persistence/contracts.ts";
import {
  FLOATING_SECRETS_PER_SESSION, changedSeedFacts, currentRegion, drawSeedKind, findSeed, markVisited, seedDoorLine, seedTableBlock, seedTableOf, seedsNamedIn,
  type Dice, type SeedRow,
} from "./seeds.ts";

export const CONTENT_PREFIX = "cl_";
export const CONTENT_LOG_KEY = "cl_log";
/** Every key of the layer is the server's: never listed among the DM's free notes, never set by a plain note_world. */
export const isContentKey = (key: string) => key.startsWith(CONTENT_PREFIX);

export type EmptySeedViolation = { turn: number; place: string; what: string };
/** The layer's running record (one private fact): what the measure of Part 4 reads besides the journal. */
export type ContentLog = {
  v: 1;
  /** Seeded places the hero has entered (a door read). */
  doors: number;
  /** Turns that added an item, a clue or a person at a place whose seed is `empty` (flagged, never blocked). */
  violations: EmptySeedViolation[];
  /** Floating secrets revealed, by session. */
  reveals: Record<string, number>;
};
const EMPTY_LOG: ContentLog = { v: 1, doors: 0, violations: [], reveals: {} };
const VIOLATIONS_KEPT = 24;

const fact = (source: Pick<RuntimeSource, "privateState">, key: string): string | null => {
  const facts = source.privateState.fact;
  const raw = facts && typeof facts === "object" && !Array.isArray(facts) ? (facts as Record<string, unknown>)[key] : null;
  return typeof raw === "string" ? raw : null;
};
export function contentLogOf(source: Pick<RuntimeSource, "privateState">): ContentLog {
  const raw = fact(source, CONTENT_LOG_KEY);
  if (!raw) return structuredClone(EMPTY_LOG);
  try {
    const value = JSON.parse(raw) as Partial<ContentLog>;
    return { v: 1, doors: Number.isInteger(value.doors) ? value.doors as number : 0,
      violations: (Array.isArray(value.violations) ? value.violations : []).flatMap((row) => (row && typeof row.place === "string" ? [{ turn: Number(row.turn) || 0, place: row.place, what: String(row.what ?? "") }] : [])),
      reveals: Object.fromEntries(Object.entries(value.reveals ?? {}).filter(([, n]) => Number.isInteger(n)).map(([id, n]) => [id, n as number])) };
  } catch { return structuredClone(EMPTY_LOG); }
}
const serializeLog = (log: ContentLog) => JSON.stringify({ ...log, violations: log.violations.slice(-VIOLATIONS_KEPT) });

/** A campaign has the layer once its prep drew a seed table. */
export const hasContentLayer = (source: Pick<RuntimeSource, "privateState">) => seedTableOf(source).length > 0;

const placeName = (snapshot: CampaignSnapshot, id: string | null | undefined) => (id ? snapshot.locations.find((row) => row.id === id)?.name ?? null : null);
const sessionOf = (snapshot: CampaignSnapshot) => snapshot.publicState.current_session_id ?? "none";

// --- before the turn: what the DM reads ---------------------------------------------------------------------------------

/** The private tail's part: the whole seed table (the DM foreshadows from it; the player never sees it). */
export function contentTail(source: RuntimeSource, ru: boolean): string {
  return seedTableBlock(seedTableOf(source), ru);
}

/** The rows «at the door» this turn: the place the hero is at, and any seeded place the player's message names. */
export function doorRows(source: RuntimeSource, playerInput: string): SeedRow[] {
  const rows = seedTableOf(source);
  if (!rows.length) return [];
  const here = placeName(source.snapshot, source.snapshot.publicState.current_location_id);
  const at = here ? findSeed(rows, here) : null;
  const named = seedsNamedIn(rows, playerInput);
  return [...new Set([...(at ? [at] : []), ...named])].slice(0, 3);
}

/** «Now»: the door line of each such place and the floating-secret count of this session. */
export function contentNow(source: RuntimeSource, playerInput: string, ru: boolean): string {
  if (!hasContentLayer(source)) return "";
  const doors = doorRows(source, playerInput).map((row) => seedDoorLine(row, ru));
  const revealed = contentLogOf(source).reveals[sessionOf(source.snapshot)] ?? 0;
  const cap = FLOATING_SECRETS_PER_SESSION;
  const secrets = ru
    ? `Плавающие тайны (не привязаны к месту): в этой сессии открыто ${revealed} из ${cap}.${revealed >= cap ? " Предел сессии достигнут: больше ни одной до следующей." : ""} Открыл — отметь (note_world kind content, key secret, value — какая).`
    : `Floating secrets (not tied to a place): ${revealed} of ${cap} revealed this session.${revealed >= cap ? " The session's cap is reached: no more until the next one." : ""} When one is revealed, mark it (note_world kind content, key secret, value: which).`;
  return [...doors, secrets].join("\n");
}

// --- in the turn: the DM's marks (note_world kind «content») ------------------------------------------------------------

export type ContentStore = {
  source: Pick<RuntimeSource, "privateState" | "snapshot">;
  setPrivate(kind: "fact", key: string, value: string): void;
};
export type ContentMark = { ok: true; summary: string; value: Record<string, unknown> } | { ok: false; reason: string; hint: string | null };
export const CONTENT_MARKS = ["secret", "seed"] as const;

/** One mark of the DM. `secret`: a floating secret was revealed this turn (counted against the session's cap; counted even
 * past it — the measure reads the excess). `seed`: what a place the table drew AFTER prep holds — once, never for an empty
 * place, never over what is already written. */
export function applyContentMark(store: ContentStore, key: string, value: string): ContentMark {
  if (key === "secret") {
    const log = contentLogOf(store.source), session = sessionOf(store.source.snapshot as CampaignSnapshot);
    const count = (log.reveals[session] ?? 0) + 1;
    store.setPrivate("fact", CONTENT_LOG_KEY, serializeLog({ ...log, reveals: { ...log.reveals, [session]: count } }));
    return { ok: true, summary: "floating secret counted", value: { revealedThisSession: count, cap: FLOATING_SECRETS_PER_SESSION, overCap: count > FLOATING_SECRETS_PER_SESSION } };
  }
  if (key === "seed") {
    const at = value.indexOf(":");
    const place = at > 0 ? value.slice(0, at).trim() : "", what = at > 0 ? value.slice(at + 1).trim() : "";
    if (!place || !what) return { ok: false, reason: "A seed mark's value is «place: what it holds».", hint: null };
    const rows = seedTableOf(store.source), row = findSeed(rows, place);
    if (!row) return { ok: false, reason: `No seed row for "${place.slice(0, 60)}".`, hint: "Use the place's name as the seed table lists it." };
    if (row.kind === "empty") return { ok: false, reason: `«${row.place}» was drawn EMPTY: it holds nothing, and that does not change.`, hint: "Tell the empty place well; put nothing in it." };
    if (row.what) return { ok: false, reason: `«${row.place}» already holds what was written for it.`, hint: "Read the row; it does not change." };
    const next = rows.map((other) => (other === row ? { ...other, what: what.replace(/\s+/g, " ").slice(0, 240) } : other));
    for (const change of changedSeedFacts(rows, next)) store.setPrivate("fact", change.key, change.value);
    return { ok: true, summary: "seed written", value: { place: row.place, kind: row.kind } };
  }
  return { ok: false, reason: `Unknown content mark "${key.slice(0, 40)}".`, hint: `key: ${CONTENT_MARKS.join(", ")}.` };
}

/** The number of the game turn being played (committed game turns before it, plus one), as the clock line counts. */
export function gameTurnNumber(source: Pick<RuntimeSource, "runtime">, operationId: string | null): number {
  return source.runtime.turns.filter((turn) => turn.mode === "game" && turn.status === "committed" && turn.id !== operationId).length + 1;
}

// --- after the turn: the server's own step ------------------------------------------------------------------------------

export type ContentTurnReport = { doors: string[]; drawn: { place: string; kind: string }[]; violation: EmptySeedViolation | null };

/** What a turn's records added, by a diff of the public records before and after it: people, things, leads. */
export function turnAdditions(before: CampaignSnapshot, after: CampaignSnapshot): { people: string[]; items: string[]; leads: string[] } {
  const ids = <T extends { id: string }>(rows: readonly T[]) => new Set(rows.map((row) => row.id));
  const hadEntity = ids(before.entities), hadItem = ids(before.items), hadQuest = ids(before.quests);
  return {
    people: after.entities.filter((row) => !hadEntity.has(row.id) && (row.kind === "npc" || row.kind === "companion")).map((row) => row.name),
    items: after.items.filter((row) => !hadItem.has(row.id)).map((row) => row.name),
    leads: after.quests.filter((row) => !hadQuest.has(row.id)).map((row) => row.title),
  };
}

/**
 * After a turn's records are in the shadow and before the commit: the place the turn ended at is marked visited (a door
 * read); every place the DM added this turn gets its kind from the dice at once (the DM writes what a non-empty one holds
 * when the hero is at its door); and a turn that began or ended at an EMPTY place and added an item, a lead or a person
 * there, or counted a floating secret there, is flagged — logged for the measure, never blocked.
 */
export function contentAfterTurn(args: { before: RuntimeSource; store: ContentStore; operationId: string; random: Dice }): ContentTurnReport | null {
  const { before, store, random } = args;
  const started = seedTableOf(before);
  if (!started.length) return null;
  const turn = gameTurnNumber(before, args.operationId);
  const after = store.source.snapshot as CampaignSnapshot;
  let rows = seedTableOf(store.source);
  const report: ContentTurnReport = { doors: [], drawn: [], violation: null };
  // New places: drawn now, in the region the table is in.
  const region = currentRegion(rows);
  const known = new Set(before.snapshot.locations.map((row) => row.id));
  for (const location of after.locations) {
    if (known.has(location.id) || findSeed(rows, location.name)) continue;
    const kind = drawSeedKind(random);
    rows = [...rows, { place: location.name.slice(0, 80), region, kind, job: "", what: "", tiedTo: null, state: "unvisited" }];
    report.drawn.push({ place: location.name, kind });
  }
  // The empty-seed flag: the place the turn stood in (where it began when the hero did not move, where it ended when he did).
  const beganAt = placeName(before.snapshot, before.snapshot.publicState.current_location_id), endedAt = placeName(after, after.publicState.current_location_id);
  const stood = endedAt ? findSeed(started, endedAt) : null;
  let log = contentLogOf(store.source);
  if (stood?.kind === "empty") {
    const added = turnAdditions(before.snapshot, after);
    const session = sessionOf(after);
    const secret = (log.reveals[session] ?? 0) > (contentLogOf(before).reveals[session] ?? 0);
    const what = [...added.items.map((name) => `item: ${name}`), ...added.people.map((name) => `person: ${name}`), ...added.leads.map((name) => `lead: ${name}`), ...(secret ? ["a floating secret"] : [])];
    if (what.length) {
      report.violation = { turn, place: stood.place, what: what.join("; ").slice(0, 300) };
      log = { ...log, violations: [...log.violations, report.violation] };
    }
  }
  // The door read: the place the turn ended at, visited for the first time.
  for (const name of new Set([beganAt, endedAt].filter((value): value is string => !!value))) {
    const marked = markVisited(rows, name);
    if (marked.first) { rows = marked.rows; report.doors.push(name); }
  }
  log = { ...log, doors: log.doors + report.doors.length };
  for (const change of changedSeedFacts(seedTableOf(store.source), rows)) store.setPrivate("fact", change.key, change.value);
  if (serializeLog(log) !== serializeLog(contentLogOf(store.source))) store.setPrivate("fact", CONTENT_LOG_KEY, serializeLog(log));
  return report;
}
