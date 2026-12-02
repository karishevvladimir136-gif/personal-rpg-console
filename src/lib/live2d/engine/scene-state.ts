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

/** The place kinds the renderer has themes and map things for (the five Greywater kinds; ENGINE_2D_3A: town, temple,
 * bridge for the town maps), and `other`. */
export type PlaceKind = "mine" | "village" | "road" | "inn" | "hall" | "town" | "temple" | "bridge" | "other";
export const PLACE_KINDS: PlaceKind[] = ["mine", "village", "road", "inn", "hall", "town", "temple", "bridge", "other"];
export type TimeOfDay = "dawn" | "day" | "dusk" | "night";
export const TIMES_OF_DAY: TimeOfDay[] = ["dawn", "day", "dusk", "night"];

/** The documented map from a record's kind words to a place kind. The location record has no kind or tags field, so
 * the record read is the DM's region prep `role` of the place («what it is, 1–4 English words»). Whole words only,
 * the head noun (the last word) first, then the others; no word of the map → `other`; no role at all → null. */
export const PLACE_KIND_WORDS: Record<Exclude<PlaceKind, "other">, readonly string[]> = {
  mine: ["mine", "mines", "mineshaft", "shaft", "adit", "pit", "quarry", "шахта", "рудник", "копи", "штольня"],
  village: ["village", "hamlet", "settlement", "деревня", "село", "посёлок", "поселок", "хутор"],
  road: ["road", "track", "highway", "trail", "дорога", "тракт", "тропа"],
  inn: ["inn", "tavern", "alehouse", "taproom", "трактир", "таверна", "корчма"],
  hall: ["hall", "manor", "keep", "castle", "зал", "усадьба", "замок", "палаты", "чертог"],
  town: ["town", "city", "borough", "город", "городок"],
  temple: ["temple", "chapel", "shrine", "church", "sanctuary", "храм", "часовня", "святилище", "церковь"],
  bridge: ["bridge", "мост"],
};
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
  for (const word of [list[list.length - 1], ...list.slice(0, -1)]) {
    const kind = kinds.find((row) => PLACE_KIND_WORDS[row].includes(word));
    if (kind) return kind;
  }
  return "other";
}
export function timeOfDayOf(text: string | null | undefined): TimeOfDay | null {
  for (const word of words(text ?? "")) {
    const time = TIMES_OF_DAY.find((row) => TIME_OF_DAY_WORDS[row].includes(word));
    if (time) return time;
  }
  return null;
}

/** A named thing of the sheet, with its state and — when its hotspot is on screen — where it is (0..1 of the place). */
/** ENGINE_2D_2: `shape` — the sheet's shape word (what the renderer draws); null when not recorded. */
export type EngineSceneFeature = { key: string; label: string; kind: SheetFeatureKind; mustShow: boolean; state: FeatureState | null; shape: FeatureShape | null; x: number | null; y: number | null };
/** A person the sheet puts here: at their own hotspot, else at the feature they stand at, else nowhere on screen.
 * `role`: the class word their record holds (the character sheet's role), else null. `poiKey`: their own hotspot. */
export type EngineScenePerson = { name: string; side: "party" | "other"; initials: string; role: string | null; at: string | null; poiKey: string | null; x: number | null; y: number | null };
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

export function engineSceneState(input: {
  snapshot: CampaignSnapshot; locationId: string; sheet: SceneSheet; pois: readonly Poi[]; role: string | null;
  presentIds?: readonly string[] | null; picture?: EngineSceneState["picture"]; language: EngineLanguage;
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
    return { key: row.key, label: row.label, kind: row.kind, mustShow: row.mustShow, state: row.state ?? null, shape: row.shape ?? null, x: poi?.x ?? null, y: poi?.y ?? null };
  });
  const people: EngineScenePerson[] = sheet.people.map((row) => {
    const entity = row.entityId ? snapshot.entities.find((item) => item.id === row.entityId && item.campaign_id === snapshot.campaign.id) : null;
    const own = shown.find((poi) => poi.kind === "person" && !!row.entityId && poi.entityId === row.entityId);
    const at = row.at ? byKey.get(row.at) : undefined;
    const spot = own ?? at;
    return { name: row.name, side: entity && (entity.kind === "player" || entity.kind === "companion") ? "party" : "other", initials: engineInitials(row.name),
      role: entity?.character_sheet?.role?.trim() || null, at: row.at, poiKey: own?.key ?? null, x: spot?.x ?? null, y: spot?.y ?? null };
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
