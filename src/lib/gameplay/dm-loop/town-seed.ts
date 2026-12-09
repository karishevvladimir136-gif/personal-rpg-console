// TOWN_SEED_1 Part 1 (docs/stages/TOWN_SEED_1.md): the town seed. On the party's first entry into a settlement (the
// opening counts) a cheap model reads the world's public text and the story so far and names 6–10 places any newcomer
// would have heard of — a name, one line, a district — and the settlement's theme and size. The places are written as
// «heard of» records (status `rumored`) through the DM's own validated `upsert_place`, so a seed changes nothing the
// DM could not; the settlement carries its theme, size and districts in `detail.town`. A visit lights a place
// (`move_party`), and a seeded place the narration names lights as «named» (status `known`).
// Pure: no server imports. The model request lives in town-seed-model.ts; the opening's payload is applied in SQL.
import type { CampaignSnapshot, Location } from "../../persistence/contracts.ts";
import type { JsonObject } from "../contracts.ts";
import type { ShadowState } from "./shadow.ts";
import { executeDmLoopTool, type ToolContext } from "./execute.ts";

export {
  PLACE_KINDS, SEED_MAX_PLACES, SEED_MIN_PLACES, TOWN_SIDES, TOWN_SIZES, TOWN_THEMES, currentSettlement, districtFromWords, isSeededPlace, isSettlement, kindFromName,
  placeChain, placeKnowledge, townOf,
} from "./town-detail.ts";
export type { SeedPlace, TownSeed, NoTown, PlaceKind, PlaceKnowledge, PlaceTown, SettlementTown, TownDetail, TownDistrict, TownSide, TownSize, TownTheme } from "./town-detail.ts";
import { districtFromWords, isKindWord, kindFromName, PLACE_KINDS, SEED_MAX_PLACES, TOWN_SIDES, TOWN_SIZES, TOWN_THEMES, isSeededPlace, isSettlement, parentOf, placeChain, townOf,
  type NoTown, type SeedPlace, type TownSeed, type PlaceTown, type SettlementTown, type TownDistrict, type TownSize, type TownTheme } from "./town-detail.ts";

/** Whether the place the hero stands in still waits for the seed's reading: none of it or its parents is a seeded
 * settlement, it is not a seeded place, and the seed has not found it outside a settlement. Null: nothing to ask. */
export function seedTarget(snapshot: Pick<CampaignSnapshot, "locations" | "publicState">): { current: Location; parents: Location[] } | null {
  const chain = placeChain(snapshot);
  if (!chain.length) return null;
  if (chain.some((row) => isSettlement(townOf(row)))) return null;
  if (townOf(chain[0])) return null;
  return { current: chain[0], parents: chain.slice(1) };
}

// --- the request ------------------------------------------------------------------------------------------------------

export type TownSeedRequest = {
  language: "ru" | "en";
  /** The world's public text: canon documents, the world's description (never the DM guide or hidden notes). */
  world: string;
  /** The story so far: the opening and the latest narration. */
  story: string;
  current: { name: string; description: string };
  parents: { name: string; description: string }[];
  /** Names of places already recorded (never seeded again). */
  known: string[];
  hero: string;
};
export type TownSeedAnswer = { seed: TownSeed | null; costUsdMicros: number; inputTokens: number; outputTokens: number; error: string | null };
export type TownSeedProvider = (request: TownSeedRequest) => Promise<TownSeedAnswer>;

const clip = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** The request to the cheap model for the hero's place, from public material only. */
export function townSeedRequest(snapshot: CampaignSnapshot, target: { current: Location; parents: Location[] }, story: string,
  language: "ru" | "en"): TownSeedRequest {
  const guide = snapshot.dmGuideDocumentId;
  const world = [
    `${snapshot.campaign.title}${snapshot.campaign.subtitle ? ` — ${snapshot.campaign.subtitle}` : ""}`,
    ...snapshot.documents.filter((doc) => doc.status === "canon" && doc.id !== guide).map((doc) => `## ${doc.title}\n${clip(doc.body, 2500)}`),
  ].join("\n\n");
  const hero = snapshot.entities.find((row) => row.kind === "player");
  return {
    language,
    world: clip(world, 6000),
    story: clip(story, 4000),
    current: { name: target.current.name, description: clip(target.current.description ?? "", 600) },
    parents: target.parents.map((row) => ({ name: row.name, description: clip(row.description ?? "", 300) })),
    known: snapshot.locations.map((row) => row.name).slice(0, 60),
    hero: hero ? clip(`${hero.name}: ${hero.details ?? ""}`, 500) : "",
  };
}

export const TOWN_SEED_SYSTEM = `You seed a town for the map of a tabletop role-playing game. The party has just arrived somewhere. First decide whether that place lies in a settlement (a village, a town, a city, a port). If it does not (a road, a forest, a ruin, a camp, a ship at sea), answer {"settlement": null} and nothing else.

If it does, write what any newcomer would have heard of the settlement within an hour of arriving: its well-known places. Only places a resident would point to or a visitor would see from the street — landmarks and public places (the square, the market, the inn, the temple, the bridge, the lighthouse, the guild hall, the office of the company that runs the yard, the road out to the mines) — and places the story text already names. Nothing secret, nothing only an insider would know, no people, no rooms inside a building, no furniture or props.

Answer with one JSON object and nothing else:
{"settlement": {"name": "...", "is": "current" | "parent" | "new", "line": "one line on the settlement", "theme": "village" | "market_town" | "river_port" | "industrial_town" | "walled_city", "size": "hamlet" | "small" | "medium" | "large", "districts": [{"key": "a", "name": "...", "side": "centre" | "north" | "south" | "east" | "west" | "riverside" | "uphill" | "outskirts"}]},
 "current": {"district": "a", "kind": "<kind>"},
 "places": [{"name": "...", "line": "one line, what anyone would say of it", "district": "a", "kind": "<kind>", "near": "the name of another listed place it stands by, or empty", "basis": "landmark" | "story"}]}

Kinds: ${PLACE_KINDS.join(", ")}.

Rules:
- 6 to 10 places. 2 to 5 districts, named the way this settlement would name them and fitting its theme: a river port has quays and a basin, an industrial town works and terraces, a village a green and lanes, a market town a market quarter, a walled city a gate ward and a castle hill.
- "is": "current" when the place the party is in IS the settlement; "parent" when it lies in a recorded parent place that is the settlement; "new" when the settlement has no record yet (give it its name from the text).
- "current" is the district and kind of the place the party is in (omit it when "is" is "current").
- A road leaving the settlement (to the mines, to the coast) is a place of kind "road" in the district on the side it leaves by.
- A place already in the records is never listed again. Names and lines are in the campaign's language.`;

/** The user turn of the seed request. */
export function townSeedUser(request: TownSeedRequest): string {
  return [
    `Campaign language: ${request.language === "ru" ? "Russian" : "English"}.`,
    `World (public):\n${request.world || "(none)"}`,
    `Story so far:\n${request.story || "(none)"}`,
    `The party is in: ${request.current.name}${request.current.description ? ` — ${request.current.description}` : ""}`,
    request.parents.length ? `It lies in: ${request.parents.map((row) => `${row.name}${row.description ? ` (${row.description})` : ""}`).join(" → ")}` : "It lies in no recorded parent place.",
    `Places already recorded: ${request.known.length ? request.known.join("; ") : "(none)"}`,
    request.hero ? `The hero: ${request.hero}` : "",
  ].filter(Boolean).join("\n\n");
}

// --- the answer -------------------------------------------------------------------------------------------------------

const text = (value: unknown, max: number) => typeof value === "string" ? clip(value.replace(/\s+/g, " ").trim(), max) : "";
const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T => (list as readonly unknown[]).includes(value) ? value as T : fallback;
const key = (name: string) => name.trim().toLocaleLowerCase().replace(/^(the|a|an)\s+/u, "");

/** The model's answer, checked: a settlement with 2–5 districts and 6–10 places (fewer kept as they are, never invented),
 * each with a known district, a kind from the list and no name already recorded or repeated. Null: not a settlement
 * (or an answer the server cannot read). */
export function parseTownSeed(raw: string, known: readonly string[]): { seed: TownSeed | null; readable: boolean } {
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  let value: unknown = null;
  try { value = start >= 0 && end > start ? JSON.parse(raw.slice(start, end + 1)) : null; } catch { value = null; }
  if (!value || typeof value !== "object") return { seed: null, readable: false };
  const answer = value as { settlement?: unknown; current?: unknown; places?: unknown };
  if (answer.settlement === null) return { seed: { settlement: null, current: null, places: [] }, readable: true };
  const s = answer.settlement as Record<string, unknown> | undefined;
  const name = text(s?.name, 120);
  if (!s || !name) return { seed: null, readable: false };
  const districts: TownDistrict[] = [];
  for (const row of Array.isArray(s.districts) ? s.districts as Record<string, unknown>[] : []) {
    const dname = text(row?.name, 80);
    const dkey = text(row?.key, 12).toLowerCase().replace(/[^a-z0-9]/g, "") || String.fromCharCode(97 + districts.length);
    if (!dname || districts.some((d) => d.key === dkey) || districts.length >= 5) continue;
    districts.push({ key: dkey, name: dname, side: oneOf(row.side, TOWN_SIDES, "centre") });
  }
  if (!districts.length) districts.push({ key: "a", name, side: "centre" });
  const districtOf = (value: unknown) => districts.find((d) => d.key === String(value ?? "").toLowerCase())?.key ?? districts[0].key;
  const taken = new Set(known.map(key));
  taken.add(key(name));
  const places: SeedPlace[] = [];
  for (const row of Array.isArray(answer.places) ? answer.places as Record<string, unknown>[] : []) {
    const pname = text(row?.name, 120);
    if (!pname || taken.has(key(pname)) || places.length >= SEED_MAX_PLACES) continue;
    taken.add(key(pname));
    places.push({ name: pname, line: text(row.line, 200), district: districtOf(row.district), kind: oneOf(row.kind, PLACE_KINDS, "building"),
      near: text(row.near, 120), basis: row.basis === "story" ? "story" : "landmark" });
  }
  const current = answer.current as Record<string, unknown> | undefined;
  const is = s.is === "parent" || s.is === "new" ? s.is : "current";
  return { seed: {
    settlement: { name, is, line: text(s.line, 200), theme: oneOf(s.theme, TOWN_THEMES, "market_town"), size: oneOf(s.size, TOWN_SIZES, "small"), districts },
    current: is === "current" ? null : { district: districtOf(current?.district), kind: oneOf(current?.kind, PLACE_KINDS, "building") },
    places,
  }, readable: true };
}

// --- writing it into the turn's records -----------------------------------------------------------------------------

export type TownSeedReport = { settlement: string | null; settlementId: string | null; theme: TownTheme | null; size: TownSize | null;
  places: string[]; refused: { name: string; reason: string }[] };

const mergeDetail = (shadow: ShadowState, id: string, values: Record<string, unknown>) => {
  const place = shadow.location(id);
  if (!place) return;
  shadow.apply({ family: "locations", id, expectedRevision: place.revision, values: { detail: { ...(place.detail ?? {}), ...values } as unknown as JsonObject } });
};
const call = (shadow: ShadowState, ctx: ToolContext, args: Record<string, unknown>) => {
  const defined = Object.fromEntries(Object.entries(args).filter(([, value]) => value !== undefined && value !== ""));
  return executeDmLoopTool(shadow, { id: "town-seed", name: "upsert_place", arguments: defined as unknown as JsonObject }, { ...ctx, toolCalls: 0 }).result;
};

/**
 * The seed written into the turn's shadow through the DM's own `upsert_place` (each call validated alone: a refused
 * place is skipped and reported, never the turn). A settlement answer: the settlement found or recorded (visited — the
 * hero stands in it), its theme, size and districts in `detail.town`; the hero's place set in its district; every seeded
 * place recorded as heard of in the settlement. A «not a settlement» answer marks the hero's place so it is never asked
 * again.
 */
export function applyTownSeed(shadow: ShadowState, seed: TownSeed, target: { current: Location; parents: Location[] }, ctx: ToolContext,
  operationId: string): TownSeedReport {
  const report: TownSeedReport = { settlement: null, settlementId: null, theme: null, size: null, places: [], refused: [] };
  const current = shadow.location(target.current.id);
  if (!current) return report;
  if (!seed.settlement) {
    mergeDetail(shadow, current.id, { town: { v: 1, none: true, seed: operationId } satisfies NoTown });
    return report;
  }
  const s = seed.settlement;
  let settlementId: string | null = null;
  if (s.is === "current") settlementId = current.id;
  else if (s.is === "parent" && target.parents.length)
    settlementId = (target.parents.find((row) => key(row.name) === key(s.name)) ?? target.parents[0]).id;
  else {
    const existing = shadow.snapshot.locations.find((row) => key(row.name) === key(s.name));
    if (existing && existing.id !== current.id) settlementId = existing.id;
    else {
      const oldParent = parentOf(current);
      const made = call(shadow, ctx, { name: s.name, description: s.line, status: "visited", localKey: "town-seed-settlement",
        ...(typeof oldParent === "string" ? { parentRef: oldParent } : {}) });
      if (!made.ok) { report.refused.push({ name: s.name, reason: made.reason }); return report; }
      settlementId = String(made.value.id);
    }
  }
  const settlement = shadow.location(settlementId!);
  if (!settlement) return report;
  if (settlement.status !== "visited") call(shadow, ctx, { ref: settlement.id, status: "visited" });
  const districtName = (keyOf: string) => s.districts.find((d) => d.key === keyOf)?.name ?? "";
  mergeDetail(shadow, settlement.id, { town: { v: 1, theme: s.theme, size: s.size, districts: s.districts, seed: operationId } satisfies SettlementTown });
  if (settlement.id !== current.id && seed.current) {
    const placed = call(shadow, ctx, { ref: current.id, ...(parentOf(shadow.location(current.id)) === settlement.id ? {} : { parentRef: settlement.id }),
      whereabouts: districtName(seed.current.district) || undefined });
    if (!placed.ok) report.refused.push({ name: current.name, reason: placed.reason });
    mergeDetail(shadow, current.id, { town: { v: 1, district: seed.current.district, kind: seed.current.kind, basis: "current", n: -1 } satisfies PlaceTown });
  }
  seed.places.forEach((place, index) => {
    const made = call(shadow, ctx, { name: place.name, description: place.line, status: "rumored", parentRef: settlement.id,
      whereabouts: districtName(place.district) || undefined, localKey: `town-seed-${index}` });
    if (!made.ok) { report.refused.push({ name: place.name, reason: made.reason }); return; }
    mergeDetail(shadow, String(made.value.id), { town: { v: 1, district: place.district, kind: place.kind, ...(place.near ? { near: place.near } : {}), basis: place.basis, n: index } satisfies PlaceTown });
    report.places.push(place.name);
  });
  Object.assign(report, { settlement: settlement.name, settlementId: settlement.id, theme: s.theme, size: s.size });
  return report;
}

// --- a place added later to a seeded settlement ------------------------------------------------------------------------

/** After a turn: every place the DM put in a seeded settlement without the seed gets its kind (from its name), its
 * district (from its whereabouts) and the next turn in the plan's lots — so the plan lays it out without moving any
 * earlier lot. Returns the places adopted. */
export function adoptTownPlaces(shadow: ShadowState): string[] {
  const adopted: string[] = [];
  for (const settlement of shadow.snapshot.locations) {
    const town = townOf(settlement);
    if (!isSettlement(town)) continue;
    const children = shadow.snapshot.locations.filter((row) => parentOf(row) === settlement.id);
    let next = Math.max(-1, ...children.map((row) => { const own = townOf(row); return isSeededPlace(own) ? own.n ?? -1 : -1; })) + 1;
    for (const child of children) {
      if (townOf(child)) continue;
      const whereabouts = (child.detail as { whereabouts?: string } | undefined)?.whereabouts;
      mergeDetail(shadow, child.id, { town: { v: 1, district: districtFromWords(town, whereabouts), kind: kindFromName(child.name), basis: "story", n: next++ } satisfies PlaceTown });
      adopted.push(child.name);
    }
  }
  return adopted;
}

// --- «named»: a heard-of place the story names --------------------------------------------------------------------------

const STOP = new Set(["the", "of", "a", "an", "at", "on", "in", "by", "and", "to", "old", "new", "great", "little", "upper", "lower",
  "в", "на", "у", "и", "с", "за", "под", "над", "при", "старый", "старая", "старое", "новый", "новая", "новое", "большой", "малый"]);
const nameWords = (name: string) => name.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 3 && !STOP.has(word.toLocaleLowerCase()));
const stemOf = (word: string) => { const w = word.toLocaleLowerCase(); return w.length >= 6 ? w.slice(0, -2) : w.length >= 4 ? w.slice(0, -1) : w; };
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The word starts a sentence: nothing before it but the text's start or a sentence's end (quotes and dashes skipped). */
const sentenceStart = (narration: string, at: number) => /(^|[.!?…:\n])[\s«»"“”„'‘’()\[\]—–-]*$/u.test(narration.slice(0, at));
/** The capitalised words of the narration that do not start a sentence: the ones it uses as names. */
function namedWords(narration: string): string[] {
  const out: string[] = [];
  for (const match of narration.matchAll(/(?<![\p{L}\p{N}])\p{Lu}[\p{L}\p{N}]*/gu))
    if (match[0].length >= 3 && !STOP.has(match[0].toLocaleLowerCase()) && !sentenceStart(narration, match.index!)) out.push(match[0]);
  return out;
}
const said = (text: string, word: string, capital: boolean) =>
  new RegExp(`(^|[^\\p{L}])${capital ? escape(word[0]!.toLocaleUpperCase()) + escape(stemOf(word).slice(1)) : escape(stemOf(word))}`, "u")
    .test(capital ? text : text.toLocaleLowerCase());

/** Whether the narration names the place (MERGE_ROUND_2 decision 14 = TOWN_SEED_1's (b) + (c)):
 * - every distinctive word of its name (stem-matched), so «the lighthouse» names «The Lighthouse»;
 * - or every distinctive word but the kind words, said as a name (capitalised, one of them past a sentence's start),
 *   so «the lamp on Gull Rock» names «Gull Rock Lighthouse» while «Coal barges…» does not name «Coal Exchange»;
 * - or a capitalised short form, not starting a sentence, that is a word of this name and of no other place of the
 *   town (`others`: the settlement and its other places), so «The Rock's lit» names «Gull Rock Lighthouse».
 * A stray «the» names nothing. */
export function narrationNamesPlace(narration: string, name: string, others: readonly string[] = []): boolean {
  const words = nameWords(name);
  if (!words.length) return false;
  if (words.every((word) => said(narration, word, false))) return true;
  const asNames = namedWords(narration).map((word) => word.toLocaleLowerCase());
  const namesWord = (named: string, word: string) => named.startsWith(stemOf(word));
  const proper = words.filter((word) => !isKindWord(word));
  if (proper.length && proper.length < words.length && proper.every((word) => said(narration, word, true))
    && proper.some((word) => asNames.some((named) => namesWord(named, word)))) return true;
  const elsewhere = others.flatMap(nameWords);
  return asNames.some((named) => words.some((word) => namesWord(named, word)) && !elsewhere.some((word) => namesWord(named, word)));
}

/** After a turn: every heard-of place of a seeded settlement whose name the narration says becomes «named» (known).
 * A place the DM changed this turn is left as the DM left it; one the seed wrote this turn may light at once. */
export function lightNamedPlaces(shadow: ShadowState, before: Pick<CampaignSnapshot, "locations">, narration: string,
  seededNow: ReadonlySet<string> = new Set()): string[] {
  if (!narration.trim()) return [];
  const was = new Map(before.locations.map((row) => [row.id, row]));
  const lit: string[] = [];
  for (const place of shadow.snapshot.locations) {
    const old = was.get(place.id);
    if (place.status !== "rumored" || !isSeededPlace(townOf(place))) continue;
    if (!seededNow.has(place.id) && (!old || old.revision !== place.revision)) continue;
    const parent = parentOf(place);
    const town = shadow.snapshot.locations.filter((row) => row.id !== place.id && (row.id === parent || (parent && parentOf(row) === parent)));
    if (!narrationNamesPlace(narration, place.name, town.map((row) => row.name))) continue;
    shadow.apply({ family: "locations", id: place.id, expectedRevision: place.revision, values: { status: "known" } });
    lit.push(place.name);
  }
  return lit;
}

// --- the opening's payload ----------------------------------------------------------------------------------------------

/** The opening commit's `townSeed` (migration 202612080001): the seed in records the SQL writes in the opening's own
 * transaction — the opening place is the one the commit creates, so it is named by role, never by ID. */
export type OpeningTownSeed = {
  v: 1;
  /** Null: the opening place is the settlement itself. */
  settlement: { name: string; description: string; detail: { town: SettlementTown } } | null;
  /** The opening place's own detail: the settlement's town when it is the settlement, else its district. */
  opening: { whereabouts: string | null; town: SettlementTown | PlaceTown };
  places: { name: string; description: string; whereabouts: string | null; town: PlaceTown }[];
};

/** The seed of an opening as the opening commit carries it (no parents exist before the opening). Null when the
 * opening is not in a settlement — nothing is written, and the first turn there does not ask again only if the
 * opening place is marked; the SQL marks it from `opening.town` when given. */
export function openingTownSeed(seed: TownSeed, requestId: string): OpeningTownSeed | null {
  if (!seed.settlement) return null;
  const s = seed.settlement;
  const town: SettlementTown = { v: 1, theme: s.theme, size: s.size, districts: s.districts, seed: requestId };
  const districtName = (keyOf: string) => s.districts.find((d) => d.key === keyOf)?.name ?? null;
  const own = s.is === "current" || !seed.current;
  return {
    v: 1,
    settlement: own ? null : { name: s.name, description: s.line, detail: { town } },
    opening: own ? { whereabouts: null, town } : { whereabouts: districtName(seed.current!.district), town: { v: 1, district: seed.current!.district, kind: seed.current!.kind, basis: "current", n: -1 } },
    places: seed.places.map((place, index) => ({ name: place.name, description: place.line, whereabouts: districtName(place.district),
      town: { v: 1, district: place.district, kind: place.kind, ...(place.near ? { near: place.near } : {}), basis: place.basis, n: index } })),
  };
}

// --- the turn's step ----------------------------------------------------------------------------------------------------

/** The story the seed reads: the last two narration scenes and the player's line. */
export function townSeedStory(snapshot: Pick<CampaignSnapshot, "scenes">, playerLine = ""): string {
  const told = snapshot.scenes.filter((row) => row.role === "narration").sort((a, b) => a.sequence - b.sequence).slice(-2).map((row) => row.body);
  return [...told, playerLine ? `Player: ${playerLine}` : ""].filter(Boolean).join("\n\n");
}

export type TownSeedStart = { targetId: string; answer: Promise<TownSeedAnswer> };
const failed = (error: string): TownSeedAnswer => ({ seed: null, costUsdMicros: 0, inputTokens: 0, outputTokens: 0, error });

/** At the start of a turn: when the hero's place waits for the seed, its request goes out at once, alongside the DM's
 * writing, so the commit rarely waits for it. */
export function startTownSeed(provider: TownSeedProvider, snapshot: CampaignSnapshot, language: "ru" | "en", playerLine: string): TownSeedStart | null {
  const target = seedTarget(snapshot);
  if (!target) return null;
  const answer = provider(townSeedRequest(snapshot, target, townSeedStory(snapshot, playerLine), language)).catch((error: unknown) => failed(String((error as Error)?.message ?? error).slice(0, 120)));
  return { targetId: target.current.id, answer };
}

const within = (answer: Promise<TownSeedAnswer>, ms: number) => Promise.race([answer,
  new Promise<TownSeedAnswer>((resolve) => { const timer = setTimeout(() => resolve(failed("timeout")), ms); (timer as { unref?: () => void }).unref?.(); })]);

export type TownSeedDiagnostic = { kind: "town_seed"; settlement: string | null; theme: string | null; places: string[]; refused: string[];
  named: string[]; adopted?: string[]; costUsd: number; error: string | null };

/**
 * Before the commit, after the DM's records are in the shadow: the place the turn ended at, when it waits for the seed,
 * is read (the request started with the turn when the hero did not move; a new one, bounded, when he did) and the seed
 * written; then every heard-of place the narration names lights as «named». Null when nothing happened. Never throws.
 */
export async function townSeedAfterTurn(args: { provider: TownSeedProvider | null; started: TownSeedStart | null; shadow: ShadowState;
  before: Pick<CampaignSnapshot, "locations">; narration: string; ctx: ToolContext; operationId: string; language: "ru" | "en";
  waitMs?: number }): Promise<TownSeedDiagnostic | null> {
  const { shadow } = args;
  let report: TownSeedReport | null = null, costUsd = 0, error: string | null = null;
  try {
    const target = args.provider ? seedTarget(shadow.snapshot) : null;
    if (target && args.provider) {
      const answer = await within(args.started && args.started.targetId === target.current.id ? args.started.answer
        : args.provider(townSeedRequest(shadow.snapshot, target, `${townSeedStory(shadow.snapshot)}\n\n${args.narration}`.trim(), args.language)),
        args.waitMs ?? 15_000);
      costUsd = answer.costUsdMicros / 1_000_000;
      error = answer.error;
      if (answer.seed) report = applyTownSeed(shadow, answer.seed, target, args.ctx, args.operationId);
    }
  } catch (caught) {
    error = String((caught as Error)?.message ?? caught).slice(0, 120);
  }
  let adopted: string[] = [];
  try { adopted = adoptTownPlaces(shadow); } catch { adopted = []; }
  const named = lightNamedPlaces(shadow, args.before, args.narration, new Set(report?.places.length ? shadow.snapshot.locations
    .filter((row) => report!.places.includes(row.name) && isSeededPlace(townOf(row))).map((row) => row.id) : []));
  if (!report && !named.length && !adopted.length && !error) return null;
  return { kind: "town_seed", settlement: report?.settlement ?? null, theme: report?.theme ?? null, places: report?.places ?? [],
    refused: (report?.refused ?? []).map((row) => `${row.name}: ${row.reason}`.slice(0, 200)), named, ...(adopted.length ? { adopted } : {}), costUsd, error };
}

/** The seed request of an opening, from what the opening's DM saw in public (the world, the hero) and the reviewed
 * opening itself: its place has no parents yet, and it is the only place recorded. */
export function openingSeedRequest(review: { location: { name: string | null; description: string | null }; situation: string | null; narration: string | null },
  context: unknown): TownSeedRequest | null {
  const name = review.location.name?.trim();
  if (!name) return null;
  const c = (context && typeof context === "object" ? context : {}) as { language?: unknown; world?: unknown; protagonist?: { name?: unknown; description?: unknown } };
  const language = c.language === "ru" || c.language === "Russian" ? "ru" : "en";
  const hero = c.protagonist && typeof c.protagonist === "object" ? [c.protagonist.name, c.protagonist.description].filter((v) => typeof v === "string").join(": ") : "";
  return {
    language,
    world: clip(typeof c.world === "string" ? c.world : JSON.stringify(c.world ?? ""), 6000),
    story: clip([review.situation ?? "", review.narration ?? ""].filter(Boolean).join("\n\n"), 4000),
    current: { name, description: clip(review.location.description ?? "", 600) },
    parents: [],
    known: [name],
    hero: clip(hero, 500),
  };
}
