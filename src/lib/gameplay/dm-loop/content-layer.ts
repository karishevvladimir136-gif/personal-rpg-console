// DM_LAYER_2 (docs/stages/DM_LAYER_2.md): the content layer around a turn — what the DM reads of it before the turn (the
// seed row at the door, the floating-secret count), the marks the DM makes in the turn (note_world kind «content») and
// the server's own step after the turn (the place visited, a new place's kind drawn, the empty-seed flag). The layer is
// DM-private: it travels only in the private tail and «now», and a pure-simulation campaign has none of it.
// The rule over everything: the DM decides at prep, reads at the door. Pure: no server imports.
import { ROUTES_KEY, confirmEvidence, queueEvidence, routesBlock, shownVillainClues, wonderNow } from "./adventure.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import type { CampaignSnapshot } from "../../persistence/contracts.ts";
import { ARC_KEY, VILLAIN_KEY, arcBlock, arcStateOf, dispositionFact, dispositionOf, dispositionsLine, gameTurns, parseDispositionLine, serializeArc, serializeVillain, villainBlock, villainOf } from "./arcs.ts";
import { advanceFronts, agePortents, changedFrontFacts, deadlineGuide, findFront, frontsBlock, frontsOf, markFrontStance, markPortentShown, type FrontMove } from "./fronts.ts";
import {
  FLOATING_SECRETS_PER_SESSION, changedSeedFacts, currentRegion, drawSeedKind, findSeed, markVisited, seedDoorLine, seedTableBlock, seedTableOf, seedsNamedIn,
  type Dice, type SeedRow,
} from "./seeds.ts";

// --- Part 3: the content block — one block beside the voice layer (layer 1, cached), prose, under 500 tokens -----------------

/** The content part of layer 1 for an English campaign: read the seed at the door; intermittent reward (Apocalypse World);
 * every place has a job (Mulligan); downtime is a scene (Howard); a front's portent is shown, not told; three clues to any
 * truth (Alexander); «not written — did not happen» (Mercer); tone as physics (Mulligan). Printed in full in the stage's
 * report for the owner's wording. */
export const CONTENT_LAYER_EN = `Content. What a place holds was decided before the hero looked: the table drew it at prep, and at the door you read the row — you do not write it. An empty place is empty however the hero searches, breaks in or asks; tell it well instead — the dust, who lived here, the weather in it — and let him walk out with nothing but the place. A small find stays small; a thread leads where its row says; the big one is worth the road. Not every door pays, and that is why a paid one counts: a reward that comes every time is a wage.

Every place has a job in the hero's story, even when the job is only to be a place; play the job, not the map. Quiet is a scene too: a road with nothing on it but moor and weather is time the player wants, not a gap to fill with an ambush.

The world moves off screen. A front's portent is shown, never told: the hero sees the chained boat, the smashed sluice, the riders at the ford, and nobody explains what it means; you never move a front's clock yourself. Any truth worth finding has three roads to it: when the hero misses one clue, another waits somewhere else, in another mouth. Floating secrets go where they fit, a few a session and no more.

What is not written did not happen: a promise, a wound, a name, a change of heart goes into the record this turn, or by the next session it is gone — and the table will remember.

Tone is physics. When the hero takes a risk, the world answers the way this setting answers: find the line in the setting, or in what the owner likes, that says what a risk costs here — and let every risk land that way.`;

/** The same block for a Russian campaign — written in Russian, not translated line by line. */
export const CONTENT_LAYER_RU = `Содержание. Что лежит в месте, решено до того, как герой посмотрел: кубы выпали при подготовке, и у двери ты читаешь строку, а не пишешь её. Пустое пусто, как бы герой ни искал и ни ломал; расскажи его хорошо — пыль, кто тут жил, какая в нём погода — и пусть он уйдёт ни с чем, кроме места. Малое остаётся малым, нить ведёт, куда сказано, большое стоит дороги. Платит не каждая дверь, потому оплаченная и дорога: награда всякий раз — это жалованье.

У каждого места есть работа в истории героя, пусть даже просто быть местом; играй работу, а не карту. Тишина — тоже сцена: дорога, где только пустошь и погода, — время, которого игрок хочет, а не дыра под засаду.

Мир движется за кадром. Знамение фронта показывают, а не рассказывают: лодка на цепи, разбитый шлюз, всадники у брода — и никто не объясняет; часы фронта ты не двигаешь. К любой правде ведут три дороги: пропущена одна улика — другая ждёт в других устах. Плавающие тайны — где к месту, несколько за сессию.

Не записано — не было: обещание, рана, имя, перемена в человеке идут в запись в этом же ходу, иначе к следующей сессии их нет, а стол помнит.

Тон — это физика. Когда герой рискует, мир отвечает, как отвечает этот сеттинг: найди в сеттинге или в том, что любит хозяин, строку о цене риска — и пусть каждый риск приземляется так.`;

/** The content part of layer 1 in the campaign's language — only for a campaign whose prep wrote the layer. */
export function contentLayer(source: Pick<RuntimeSource, "privateState">, language: "Russian" | "English"): string {
  return hasContentLayer(source) ? (language === "Russian" ? CONTENT_LAYER_RU : CONTENT_LAYER_EN) : "";
}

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
  /** Disposition changes recorded, by session; portents shown in play, by session. */
  dispositions: Record<string, number>;
  portents: Record<string, number>;
};
const EMPTY_LOG: ContentLog = { v: 1, doors: 0, violations: [], reveals: {}, dispositions: {}, portents: {} };
const VIOLATIONS_KEPT = 24;

const fact = (source: Pick<RuntimeSource, "privateState">, key: string): string | null => {
  const facts = source.privateState.fact;
  const raw = facts && typeof facts === "object" && !Array.isArray(facts) ? (facts as Record<string, unknown>)[key] : null;
  return typeof raw === "string" ? raw : null;
};
const counts = (value: unknown): Record<string, number> => Object.fromEntries(Object.entries((value ?? {}) as Record<string, unknown>).filter(([, n]) => Number.isInteger(n)).map(([id, n]) => [id, n as number]));
export function contentLogOf(source: Pick<RuntimeSource, "privateState">): ContentLog {
  const raw = fact(source, CONTENT_LOG_KEY);
  if (!raw) return structuredClone(EMPTY_LOG);
  try {
    const value = JSON.parse(raw) as Partial<ContentLog>;
    return { v: 1, doors: Number.isInteger(value.doors) ? value.doors as number : 0,
      violations: (Array.isArray(value.violations) ? value.violations : []).flatMap((row) => (row && typeof row.place === "string" ? [{ turn: Number(row.turn) || 0, place: row.place, what: String(row.what ?? "") }] : [])),
      reveals: counts(value.reveals), dispositions: counts(value.dispositions), portents: counts(value.portents) };
  } catch { return structuredClone(EMPTY_LOG); }
}
const serializeLog = (log: ContentLog) => JSON.stringify({ ...log, violations: log.violations.slice(-VIOLATIONS_KEPT) });

/** A campaign has the layer once its prep drew a seed table. */
export const hasContentLayer = (source: Pick<RuntimeSource, "privateState">) => !!fact(source, ROUTES_KEY) || seedTableOf(source).length > 0 || frontsOf(source).length > 0 || arcStateOf(source) !== null;

const placeName = (snapshot: CampaignSnapshot, id: string | null | undefined) => (id ? snapshot.locations.find((row) => row.id === id)?.name ?? null : null);
const sessionOf = (snapshot: CampaignSnapshot) => snapshot.publicState.current_session_id ?? "none";

// --- before the turn: what the DM reads ---------------------------------------------------------------------------------

/** How the DM marks the layer (one tool, one kind): read by the single DM and by the bookkeeper; the writer puts the same
 * lines into its ledger as «content: key — value». */
export const CONTENT_MARKS_HELP = `Marks on the content layer — note_world kind content, operation set (a writer's ledger carries each as a line «content: key — value»): secret — a floating secret was revealed (value: which); portent — a landed portent was shown in the world (value: the front's key); against / touched — the hero acted against a front / asked after it or followed its trail (value: the front's key); disposition — a person's disposition toward the hero changed or was set (value «Name: hostile | wary | indifferent | friendly | devoted — why»); evidence — mark only a clue or wonder shown this turn (value «ID: 8–120 exact characters of public narration», ID a1_1 etc., v1 etc., or wonder). Shown does not mean understood. arc_end — a win, loss or deliberate departure with consequences (value: how it ended); villain — the villain died (value: how); seed — what a place drawn after prep holds (value «place: what»).`;

/** The private tail's part: the seed table, the fronts, the villain, the arc and how to mark them (the DM foreshadows
 * from it; the player never sees it). */
export function contentTail(source: RuntimeSource, ru: boolean): string {
  if (!hasContentLayer(source)) return "";
  const arc = arcStateOf(source);
  return [seedTableBlock(seedTableOf(source), ru), frontsBlock(frontsOf(source), ru), villainBlock(villainOf(source), arc?.n ?? 1, ru, shownVillainClues(source)), arcBlock(source, ru), routesBlock(source, ru), CONTENT_MARKS_HELP].filter(Boolean).join("\n\n");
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

/** «Now»: the door line of each such place and the floating-secret count of this session. (A landed portent's line moved
 * to the «this turn» card in MERGE_ROUND_3 Part 4: turn-card.ts, fronts.ts portentHint.) */
export function contentNow(source: RuntimeSource, playerInput: string, ru: boolean): string {
  if (!hasContentLayer(source)) return "";
  const doors = doorRows(source, playerInput).map((row) => seedDoorLine(row, ru));
  const revealed = contentLogOf(source).reveals[sessionOf(source.snapshot)] ?? 0;
  const cap = FLOATING_SECRETS_PER_SESSION;
  const secrets = ru
    ? `Плавающие тайны (не привязаны к месту): в этой сессии открыто ${revealed} из ${cap}.${revealed >= cap ? " Предел сессии достигнут: больше ни одной до следующей." : ""} Открыл — отметь (note_world kind content, key secret, value — какая).`
    : `Floating secrets (not tied to a place): ${revealed} of ${cap} revealed this session.${revealed >= cap ? " The session's cap is reached: no more until the next one." : ""} When one is revealed, mark it (note_world kind content, key secret, value: which).`;
  const presentIds = new Set(source.runtime.configuration?.presentEntityIds ?? []);
  const present = source.snapshot.entities.filter((row) => presentIds.has(row.id) && row.kind === "npc").map((row) => ({ id: row.id, name: row.name }));
  const deadlines = deadlineGuide(frontsOf(source), source.runtime.worldMinutes, ru);
  return [...doors, deadlines, secrets, wonderNow(source, ru, playerInput), dispositionsLine(source, present, ru)].filter(Boolean).join("\n");
}

// --- in the turn: the DM's marks (note_world kind «content») ------------------------------------------------------------

export type ContentStore = {
  source: Pick<RuntimeSource, "privateState" | "snapshot"> & Partial<Pick<RuntimeSource, "runtime">>;
  /** The game turn being played, when the caller knows it. */
  turn?: number;
  /** Immutable on the real shadow, including recovery after a pause. */
  readonly operationId?: string;
  setPrivate(kind: "fact", key: string, value: string): void;
};
export type ContentMark = { ok: true; summary: string; value: Record<string, unknown> } | { ok: false; reason: string; hint: string | null };
export const CONTENT_MARKS = ["evidence", "secret", "seed", "portent", "against", "touched", "disposition", "arc_end", "villain"] as const;

/** One mark of the DM. `secret`: a floating secret was revealed this turn (counted against the session's cap; counted even
 * past it — the measure reads the excess). `seed`: what a place the table drew AFTER prep holds — once, never for an empty
 * place, never over what is already written. `portent`: a landed portent was shown. `against` / `touched`: the hero's
 * stance toward a front this turn or session. `disposition`: a person's
 * disposition toward the hero. `arc_end`: the account was given. `villain`: the villain died. */
export function applyContentMark(store: ContentStore, key: string, value: string): ContentMark {
  if (key === "evidence") return queueEvidence(store, value);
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
  const session = sessionOf(store.source.snapshot as CampaignSnapshot);
  if (key === "portent" || key === "against" || key === "touched") {
    const fronts = frontsOf(store.source), front = findFront(fronts, value);
    if (!front) return { ok: false, reason: `No front "${value.slice(0, 60)}".`, hint: `Fronts: ${fronts.map((row) => row.key).join(", ") || "none"}.` };
    if (key === "portent") {
      const turn = store.turn ?? gameTurns(store.source as RuntimeSource) + 1;
      const marked = markPortentShown(front, turn);
      if (!marked.shown) return { ok: false, reason: `No portent of ${front.key} is waiting to be shown.`, hint: "A front’s clock determines when portents land." };
      for (const change of changedFrontFacts(fronts, fronts.map((row) => (row === front ? marked.front : row)))) store.setPrivate("fact", change.key, change.value);
      const log = contentLogOf(store.source);
      store.setPrivate("fact", CONTENT_LOG_KEY, serializeLog({ ...log, portents: { ...log.portents, [session]: (log.portents[session] ?? 0) + 1 } }));
      return { ok: true, summary: "portent shown", value: { front: front.key, late: marked.front.late > front.late } };
    }
    for (const change of changedFrontFacts(fronts, fronts.map((row) => (row === front ? markFrontStance(front, session, key) : row)))) store.setPrivate("fact", change.key, change.value);
    return { ok: true, summary: key === "against" ? front.timed ? "the hero holds the deadline this turn" : "the hero acts against the front: its clock holds this session" : "the hero touched the front", value: { front: front.key, clock: `${front.filled}/${front.segments}` } };
  }
  if (key === "disposition") {
    const parsed = parseDispositionLine(value);
    if (!parsed) return { ok: false, reason: "A disposition mark's value is «Name: hostile | wary | indifferent | friendly | devoted — why».", hint: null };
    const people = (store.source.snapshot as CampaignSnapshot).entities.filter((row) => row.kind === "npc" || row.kind === "companion");
    const name = parsed.name.toLocaleLowerCase();
    const person = people.find((row) => row.name.toLocaleLowerCase() === name) ?? people.find((row) => row.name.toLocaleLowerCase().includes(name) || name.includes(row.name.toLocaleLowerCase()));
    if (!person) return { ok: false, reason: `No person on record named "${parsed.name.slice(0, 60)}".`, hint: "Record the person first (upsert_character), then their disposition." };
    const before = dispositionOf(store.source, person.id);
    const turn = store.turn ?? gameTurns(store.source as RuntimeSource) + 1;
    const row = dispositionFact(person.id, { disposition: parsed.disposition, reason: parsed.reason || before?.reason || "", turn });
    store.setPrivate("fact", row.key, row.value);
    if (before?.disposition !== parsed.disposition) {
      const log = contentLogOf(store.source);
      store.setPrivate("fact", CONTENT_LOG_KEY, serializeLog({ ...log, dispositions: { ...log.dispositions, [session]: (log.dispositions[session] ?? 0) + 1 } }));
    }
    return { ok: true, summary: "disposition recorded", value: { person: person.name, disposition: parsed.disposition, was: before?.disposition ?? null } };
  }
  if (key === "arc_end") {
    if (!value.trim()) return { ok: false, reason: "Describe the outcome that ended the arc.", hint: null };
    const arc = arcStateOf(store.source);
    if (!arc) return { ok: false, reason: "This campaign has no arc on record.", hint: null };
    if (arc.ended) return { ok: false, reason: "The arc's end is already marked; the next arc is written between sessions.", hint: null };
    const turn = store.turn ?? gameTurns(store.source as RuntimeSource) + 1;
    store.setPrivate("fact", ARC_KEY, serializeArc({ ...arc, ended: { turn, how: value.replace(/\s+/g, " ").trim().slice(0, 300) || "the account was given" } }));
    return { ok: true, summary: "the arc has ended; the next one is written between sessions", value: { arc: arc.n } };
  }
  if (key === "villain") {
    const villain = villainOf(store.source);
    if (!villain) return { ok: false, reason: "This campaign has no villain on record.", hint: null };
    store.setPrivate("fact", VILLAIN_KEY, serializeVillain({ ...villain, alive: false, fate: value.replace(/\s+/g, " ").trim().slice(0, 200) }));
    return { ok: true, summary: "the villain's death recorded", value: { villain: villain.name } };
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
export function contentAfterTurn(args: { before: RuntimeSource; store: ContentStore; operationId: string; random: Dice; publicText?: string }): ContentTurnReport | null {
  const { before, store, random } = args;
  if (!hasContentLayer(before)) return null;
  const started = seedTableOf(before);
  const turn = gameTurnNumber(before, args.operationId);
  confirmEvidence(store, args.operationId, turn, args.publicText ?? "");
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
  // A portent still waiting when its three turns are over is counted late.
  const fronts = frontsOf(store.source);
  const elapsed = advanceFronts(fronts, null, turn + 1, store.source.runtime?.worldMinutes, before.runtime.worldMinutes);
  for (const change of changedFrontFacts(fronts, elapsed.fronts.map((front) => agePortents(front, turn)))) store.setPrivate("fact", change.key, change.value);
  for (const change of changedSeedFacts(seedTableOf(store.source), rows)) store.setPrivate("fact", change.key, change.value);
  if (serializeLog(log) !== serializeLog(contentLogOf(store.source))) store.setPrivate("fact", CONTENT_LOG_KEY, serializeLog(log));
  return report;
}

// --- between sessions: the fronts move ------------------------------------------------------------------------------------

/** Session beats run once per closed session. Physical deadlines use the same clock as in play. */
export function frontsBetweenSessions(source: Pick<RuntimeSource, "privateState" | "runtime">, sessionId: string): { writes: { kind: "fact"; key: string; value: string }[]; moves: FrontMove[] } {
  const fronts = frontsOf(source);
  const advanced = advanceFronts(fronts, sessionId, gameTurns(source) + 1, source.runtime.worldMinutes);
  return { writes: changedFrontFacts(fronts, advanced.fronts).map((row) => ({ kind: "fact" as const, ...row })), moves: advanced.moves };
}
