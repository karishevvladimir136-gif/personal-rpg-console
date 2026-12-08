// ENGINE_2D_1 Part 1: a place as one JSON that our renderer draws — the scene
// (the painting with a light layer, or the place composed procedurally). Built on
// the server from what the records already hold: the scene sheet, the place's
// hotspots (Poi rows), the location record and its known exits. Every field is a
// record or null; every intent string is written here, so a renderer only draws,
// picks, and hands back the words of what was clicked. The DM and the rules decide;
// the records remember; the renderer shows.
import type { CampaignSnapshot } from "../../persistence/contracts.ts";
import type { FeatureShape, FeatureState, Poi, PoiKind, SceneSheet, SceneWeather, SheetFeatureKind } from "../contracts.ts";
import { placeIntent, poiIntent } from "../intents.ts";
import { scenePois, sheetSourceOf } from "../scene.ts";
import { engineHash, engineInitials, type EngineLanguage } from "./battle-state.ts";
import type { EngineGrade } from "./grade.ts";

/** The place kinds the renderer has themes and map things for — ENGINE_2D_1's five Greywater kinds and, from ENGINE_2D_3A,
 * fifteen more so any campaign's places draw as what they are — and `other`: the honest grey theme and a plain cairn for
 * a place whose words no kind knows (never a guess). */
export type PlaceKind = "mine" | "village" | "town" | "road" | "ford" | "bridge" | "inn" | "hall" | "temple" | "market" | "gate" | "tower" | "ruin"
  | "cave" | "forest" | "camp" | "farm" | "harbour" | "cemetery" | "dungeon" | "other";
export const PLACE_KINDS: PlaceKind[] = ["mine", "village", "town", "road", "ford", "bridge", "inn", "hall", "temple", "market", "gate", "tower", "ruin",
  "cave", "forest", "camp", "farm", "harbour", "cemetery", "dungeon", "other"];

/** The documented map from a record's kind words to a place kind. The location record has no kind or tags field, so
 * the record read is the DM's region prep `role` of the place («what it is, 1–4 English words»). Whole words only:
 * the head noun (the last word) first, then the others; no word of the map → `other`; no role at all → null.
 * ENGINE_2D_3A: when the head noun names a building of some trade (`BUILDING_NOUNS`: «office», «house», «shop»…), only a
 * building kind among the other words counts («manor house» → hall), never a site («mine office» is not a mine) —
 * else `other`. */
export const PLACE_KIND_WORDS: Record<Exclude<PlaceKind, "other">, readonly string[]> = {
  mine: ["mine", "mines", "mineshaft", "shaft", "adit", "pit", "quarry", "colliery", "diggings", "шахта", "рудник", "копи", "штольня", "карьер"],
  village: ["village", "hamlet", "settlement", "thorp", "деревня", "село", "посёлок", "поселок", "хутор"],
  town: ["town", "city", "borough", "город", "городок"],
  road: ["road", "track", "highway", "trail", "path", "causeway", "crossroads", "дорога", "тракт", "тропа", "перекрёсток", "перекресток"],
  ford: ["ford", "брод"],
  bridge: ["bridge", "мост"],
  inn: ["inn", "tavern", "alehouse", "taproom", "hostelry", "трактир", "таверна", "корчма"],
  hall: ["hall", "manor", "keep", "castle", "palace", "fort", "fortress", "stronghold", "зал", "усадьба", "замок", "палаты", "чертог", "крепость", "дворец"],
  temple: ["temple", "chapel", "shrine", "church", "sanctuary", "abbey", "monastery", "cathedral", "храм", "часовня", "святилище", "церковь", "монастырь"],
  market: ["market", "marketplace", "bazaar", "fair", "рынок", "базар", "ярмарка"],
  gate: ["gate", "gates", "gatehouse", "ворота"],
  tower: ["tower", "watchtower", "lighthouse", "spire", "beacon", "башня", "маяк"],
  ruin: ["ruin", "ruins", "руины", "развалины"],
  cave: ["cave", "caves", "cavern", "grotto", "пещера", "грот"],
  forest: ["forest", "wood", "woods", "grove", "thicket", "лес", "роща", "чаща"],
  camp: ["camp", "encampment", "campsite", "bivouac", "лагерь", "стоянка"],
  farm: ["farm", "farmstead", "homestead", "croft", "ферма"],
  harbour: ["harbour", "harbor", "port", "quay", "wharf", "docks", "dock", "pier", "anchorage", "гавань", "порт", "пристань", "причал"],
  cemetery: ["cemetery", "graveyard", "churchyard", "burial", "кладбище", "погост"],
  dungeon: ["dungeon", "crypt", "catacomb", "catacombs", "vault", "подземелье", "склеп", "катакомбы"],
};
/** Head nouns that name a building of some trade, not what kind of place it is (see PLACE_KIND_WORDS). */
export const BUILDING_NOUNS: readonly string[] = ["office", "house", "shop", "store", "workshop", "warehouse", "hut", "shed", "lodge", "cottage", "home", "barn",
  "дом", "контора", "лавка", "мастерская", "склад", "хижина", "изба"];
const BUILDING_KINDS: readonly PlaceKind[] = ["inn", "hall", "temple", "market", "gate", "tower", "farm"];
export type TimeOfDay = "dawn" | "day" | "dusk" | "night";
export const TIMES_OF_DAY: TimeOfDay[] = ["dawn", "day", "dusk", "night"];

/** The documented map from the sheet's `timeOfDay` words to the four times; whole words, the first that matches. */
export const TIME_OF_DAY_WORDS: Record<TimeOfDay, readonly string[]> = {
  dawn: ["dawn", "sunrise", "daybreak", "morning", "рассвет", "заря", "утро", "утром"],
  day: ["day", "daytime", "noon", "midday", "afternoon", "день", "днём", "днем", "полдень"],
  dusk: ["dusk", "evening", "sunset", "twilight", "сумерки", "вечер", "вечером", "закат"],
  night: ["night", "midnight", "ночь", "ночью", "полночь"],
};
const words = (text: string) => text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function placeKindOf(role: string | null | undefined): PlaceKind | null {
  const list = words(role ?? "");
  if (!list.length) return null;
  const kinds = Object.keys(PLACE_KIND_WORDS) as Exclude<PlaceKind, "other">[];
  const head = list[list.length - 1];
  const building = BUILDING_NOUNS.includes(head);
  for (const word of [head, ...list.slice(0, -1)]) {
    const kind = kinds.find((row) => PLACE_KIND_WORDS[row].includes(word));
    if (kind && (!building || BUILDING_KINDS.includes(kind))) return kind;
  }
  return "other";
}
/** MERGE_PLAY_2 a1: does the role name a building of some trade — an office, a house, a shop, a counting house, a
 * warehouse… (a head noun of BUILDING_NOUNS, or a compound of one: «smokehouse», «guildhall»), whatever noun comes with it?
 * Then its map thing is a house with a sign, never the thing of the kind its modifier names («mine office» is no headframe).
 * A kind that is itself a building (inn, hall, temple, market, gate, tower, farm) keeps its own thing («manor house» → hall,
 * «lighthouse» → tower, «alehouse» → inn). */
export function placeIsBuilding(role: string | null | undefined): boolean {
  const list = words(role ?? "");
  if (!list.length) return false;
  const kind = placeKindOf(role);
  if (kind && BUILDING_KINDS.includes(kind)) return false;
  const head = list[list.length - 1];
  if (BUILDING_NOUNS.includes(head)) return true;
  const kindWord = (Object.values(PLACE_KIND_WORDS) as readonly (readonly string[])[]).some((row) => row.includes(head));
  return !kindWord && /(house|hall|shop|office|store)$/u.test(head) && head.length > 5;
}
export function timeOfDayOf(text: string | null | undefined): TimeOfDay | null {
  for (const word of words(text ?? "")) {
    const time = TIMES_OF_DAY.find((row) => TIME_OF_DAY_WORDS[row].includes(word));
    if (time) return time;
  }
  return null;
}

/** A named thing of the sheet, with its state and — when its hotspot is on screen — where it is (0..1 of the place). */
/** ENGINE_2D_2: `shape` — the sheet's shape word (what the renderer draws); null when not recorded.
 * ENGINE_2D_3C: `placedBy` — who put its hotspot where it is on a painting: `ruler` (found there on the painting by the
 * ruler), `sheet` (not found: the sheet's own point, and the renderer's (b) layer draws the thing on top of the painting,
 * so it is not lost); null — no claim (the records' hotspot as it stands). */
export type PlacedBy = "sheet" | "ruler";
export type EngineSceneFeature = { key: string; label: string; kind: SheetFeatureKind; mustShow: boolean; state: FeatureState | null; shape: FeatureShape | null; x: number | null; y: number | null; placedBy: PlacedBy | null };
/** A person the sheet puts here: at their own hotspot, else at the feature they stand at, else nowhere on screen.
 * `role`: the class word their record holds (the character sheet's role), else null. `poiKey`: their own hotspot. */
export type EngineScenePerson = { name: string; side: "party" | "other"; initials: string; role: string | null; at: string | null; poiKey: string | null; x: number | null; y: number | null;
  /** MERGE_PLAY_2B (EFFECTS_1's named one-line addition): the person's record, so the room's effects find them by id,
   * not by the sheet's order; null when the sheet names someone with no record. */
  entityId: string | null };
/** A clickable point: a hotspot of the records with its words for the action box. */
export type EngineHotspot = { key: string; kind: PoiKind; label: string; note: string; x: number; y: number; approximate: boolean; intent: string };
/** A known way out of the place (the location record's child, parent or neighbour), with the travel words. `poiKey`:
 * the exit hotspot that leads there, when there is one (the renderer puts the way out at it). */
export type EngineExit = { locationId: string; name: string; relation: "child" | "parent" | "neighbour"; poiKey: string | null; intent: string };
export type EngineSceneState = {
  kind: "scene";
  version: 1;
  /** Changes whenever anything drawn changes; the renderer echoes it back after it has redrawn. */
  key: string;
  language: EngineLanguage;
  title: string;
  /** From the record's kind words (PLACE_KIND_WORDS); null when the records give none. */
  placeKind: PlaceKind | null;
  /** From the sheet's `timeOfDay` (TIME_OF_DAY_WORDS); null when the sheet gives none or other words. */
  timeOfDay: TimeOfDay | null;
  /** The sheet's `weather`; null when not recorded. */
  weather: SceneWeather | null;
  /** The sheet's light clause, as words for the page; the renderer does not read it. */
  light: string;
  summary: string;
  crowded: boolean;
  /** The place's painted illustration (variant a), when a ready one exists. */
  picture: { url: string; width: number; height: number } | null;
  features: EngineSceneFeature[];
  people: EngineScenePerson[];
  hotspots: EngineHotspot[];
  exits: EngineExit[];
  /** MERGE_PLAY_2 a4.1: the campaign reference's grade, applied to the painting (variant a) only; absent or null — as
   * painted. Attach with `withGrade` (grade.ts), which re-keys the state. */
  grade?: EngineGrade | null;
};

export { engineInitials as sceneInitials } from "./battle-state.ts";

/** The region prep's `role` of a place: the record of what the place is (see PLACE_KIND_WORDS). */
export function placeRoleOf(board: { regionMaps: { prep: { places: { locationId: string; role: string }[] } | null }[] }, locationId: string): string | null {
  for (const map of board.regionMaps) {
    const role = map.prep?.places.find((row) => row.locationId === locationId)?.role;
    if (role) return role;
  }
  return null;
}

/** ENGINE_2D_3C: the ruler-placed hotspot path. A painting made without a sketch (Way A) claims no positions; the ruler
 * says where each thing is on it. A found thing's hotspot moves to where the ruler found it (`ruler`); a lost thing keeps
 * the sheet's point (`sheet`). A person's hotspot moves with the thing they stand at, by the same offset as on the sheet.
 * Pure: hotspots in, hotspots and who placed each out; a hotspot the ruler was not asked about is left as it is. */
export function rulerPlacedPois<T extends { key: string; kind: PoiKind; x: number | null; y: number | null }>(
  pois: readonly T[], sheetPoints: Readonly<Record<string, { x: number; y: number }>>, found: Readonly<Record<string, { x: number; y: number } | null>>,
  standsAt: Readonly<Record<string, string | null>> = {},
): { pois: T[]; placedBy: Record<string, PlacedBy> } {
  const placedBy: Record<string, PlacedBy> = {};
  const at = new Map<string, { x: number; y: number }>();
  for (const [key, point] of Object.entries(sheetPoints)) {
    if (!(key in found)) continue;
    const hit = found[key];
    const ok = !!hit && Number.isFinite(hit.x) && Number.isFinite(hit.y) && hit.x >= 0 && hit.x <= 1 && hit.y >= 0 && hit.y <= 1;
    placedBy[key] = ok ? "ruler" : "sheet";
    at.set(key, ok ? { x: hit!.x, y: hit!.y } : point);
  }
  const clamp = (v: number) => Math.min(0.98, Math.max(0.02, v));
  const out = pois.map((poi) => {
    const own = at.get(poi.key);
    if (own) return { ...poi, x: own.x, y: own.y };
    const thing = poi.kind === "person" ? standsAt[poi.key] : null;
    const moved = thing ? at.get(thing) : undefined;
    const mine = sheetPoints[poi.key], theirs = thing ? sheetPoints[thing] : undefined;
    if (moved && mine && theirs) return { ...poi, x: clamp(moved.x + mine.x - theirs.x), y: clamp(moved.y + mine.y - theirs.y) };
    return mine ? { ...poi, x: mine.x, y: mine.y } : poi;
  });
  return { pois: out, placedBy };
}

export function engineSceneState(input: {
  snapshot: CampaignSnapshot; locationId: string; sheet: SceneSheet; pois: readonly Poi[]; role: string | null;
  presentIds?: readonly string[] | null; picture?: EngineSceneState["picture"]; language: EngineLanguage;
  /** ENGINE_2D_3C: who placed each thing's hotspot on the painting (rulerPlacedPois); absent — no claim. */
  placedBy?: Readonly<Record<string, PlacedBy>> | null;
}): EngineSceneState | null {
  const { snapshot, sheet, language } = input;
  const place = snapshot.locations.find((row) => row.id === input.locationId && row.campaign_id === snapshot.campaign.id);
  const source = sheetSourceOf(snapshot, input.locationId);
  if (!place || !source) return null;
  // The hotspots a scene shows now: positioned, not hidden, still in the records (the React scene's own rule).
  const shown = scenePois(input.pois, snapshot, input.locationId, { presentIds: input.presentIds ?? null });
  const byKey = new Map(shown.map((row) => [row.key, row]));
  const features: EngineSceneFeature[] = sheet.features.map((row) => {
    const poi = byKey.get(row.key);
    return { key: row.key, label: row.label, kind: row.kind, mustShow: row.mustShow, state: row.state ?? null, shape: row.shape ?? null, x: poi?.x ?? null, y: poi?.y ?? null,
      placedBy: poi && input.placedBy?.[row.key] ? input.placedBy[row.key] : null };
  });
  const people: EngineScenePerson[] = sheet.people.map((row) => {
    const entity = row.entityId ? snapshot.entities.find((item) => item.id === row.entityId && item.campaign_id === snapshot.campaign.id) : null;
    const own = shown.find((poi) => poi.kind === "person" && !!row.entityId && poi.entityId === row.entityId);
    const at = row.at ? byKey.get(row.at) : undefined;
    const spot = own ?? at;
    return { name: row.name, side: entity && (entity.kind === "player" || entity.kind === "companion") ? "party" : "other", initials: engineInitials(row.name),
      role: entity?.character_sheet?.role?.trim() || null, at: row.at, poiKey: own?.key ?? null, x: spot?.x ?? null, y: spot?.y ?? null, entityId: entity?.id ?? null };
  });
  const hotspots: EngineHotspot[] = shown.map((poi) => ({
    key: poi.key, kind: poi.kind, label: poi.label, note: poi.note, x: poi.x!, y: poi.y!, approximate: poi.approximate, intent: poiIntent(poi, language),
  }));
  const exits: EngineExit[] = source.exits.map((row) => ({
    locationId: row.id, name: row.name, relation: row.relation,
    poiKey: shown.find((poi) => poi.kind === "exit" && poi.targetLocationId === row.id)?.key ?? null, intent: placeIntent(row.name, language),
  }));
  const body = {
    kind: "scene" as const, version: 1 as const, language, title: place.name,
    placeKind: placeKindOf(input.role), timeOfDay: timeOfDayOf(sheet.timeOfDay), weather: sheet.weather ?? null,
    light: sheet.light, summary: sheet.summary, crowded: sheet.crowded, picture: input.picture ?? null,
    features, people, hotspots, exits,
  };
  return { ...body, key: engineHash(JSON.stringify(body)) };
}

/** Every intent a scene state offers: its hotspots' and its exits' words. */
export const sceneIntents = (state: Pick<EngineSceneState, "hotspots" | "exits">) => [...state.hotspots.map((row) => row.intent), ...state.exits.map((row) => row.intent)];
