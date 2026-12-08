// MERGE_PLAY_2 a10 (TWO_HANDS_1 «Needs the owner» 5: «today no turn writes a sheet… so `changed` is reached only by the
// old redraw»): a thing of a place whose state the story changed — a barrel broken, a cart burning, a door shut — reaches
// the place's scene sheet. The DM (or the bookkeeper) names it on upsert_place `things`; after the commit the server
// writes a new revision of the sheet with the thing's state (src/lib/live2d/server/scenes.ts applyThingStates), and the
// surface's lifecycle reads that revision as `changed` → settle → the repaint rule patches round that thing only. Pure.
import { lastingOf, type FeatureState, type SceneSheet, type SheetFeature } from "../../live2d/contracts.ts";
import type { DmLoopReceipt } from "./contracts.ts";

export type PlaceThing = { name: string; state: FeatureState };
/** MERGE_ROUND_1 item 10: `lasting` — the lasting changes the turn wrote to the place's record (Location.detail.lasting). */
export type PlaceThingChange = { locationId: string; things: PlaceThing[]; lasting?: string[] };

/** The accepted upsert_place calls of a turn that changed things, one row per place (a later call on the same thing wins). */
export function placeThingChanges(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[]): PlaceThingChange[] {
  const out = new Map<string, Map<string, PlaceThing>>();
  const lasting = new Map<string, string[]>();
  for (const receipt of receipts) {
    if (receipt.call.name !== "upsert_place" || !receipt.result.ok) continue;
    const value = receipt.result.value as { id?: unknown; things?: unknown; lasting?: unknown } | null;
    if (!value || typeof value.id !== "string" || (!Array.isArray(value.things) && !Array.isArray(value.lasting))) continue;
    const row = out.get(value.id) ?? new Map<string, PlaceThing>();
    for (const thing of (Array.isArray(value.things) ? value.things : []) as PlaceThing[]) row.set(thing.name.toLocaleLowerCase(), thing);
    out.set(value.id, row);
    if (Array.isArray(value.lasting)) lasting.set(value.id, lastingOf([...(lasting.get(value.id) ?? []), ...value.lasting]));
  }
  return [...out].map(([locationId, things]) => ({ locationId, things: [...things.values()], ...(lasting.get(locationId)?.length ? { lasting: lasting.get(locationId)! } : {}) }));
}

const words = (text: string) => text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 3);
/** A word's stem for matching across Russian endings («бочка» / «бочку» / «бочки»). */
const stem = (word: string) => word.slice(0, Math.max(3, word.length - 2));

/** The sheet's feature a thing in words names: the one whose label shares the most stems with it (at least one). */
export function featureForThing(features: readonly SheetFeature[], name: string): SheetFeature | null {
  const wanted = new Set(words(name).map(stem));
  let best: SheetFeature | null = null, score = 0;
  for (const feature of features) {
    const hits = new Set(words(`${feature.label} ${feature.key.replace(/-/g, " ")}`).map(stem).filter((word) => wanted.has(word))).size;
    if (hits > score) { best = feature; score = hits; }
  }
  return best;
}

/** MERGE_PLAY_2 a11: a person the sheet writer names is tied to the person on record (entityId) when the writer left the
 * id out — the whole name, else the first name by its stem — so the surface can offer «talk»; a name with no record
 * stays unlinked (`unlinked` counts them: the DM's records are the authority on people, the sheet writer never makes one). */
export function linkSheetPeople<T extends { people: SceneSheet["people"] }>(sheet: T, entities: readonly { id: string; name: string; kind: string }[]): { sheet: T; unlinked: number } {
  const people = entities.filter((row) => row.kind === "npc" || row.kind === "companion" || row.kind === "player");
  const norm = (text: string) => text.trim().toLocaleLowerCase();
  const first = (text: string) => stem(norm(text).split(/\s+/)[0] ?? "");
  let unlinked = 0;
  const linked = sheet.people.map((person) => {
    if (person.entityId) return person;
    const whole = people.filter((row) => norm(row.name) === norm(person.name));
    const byFirst = whole.length ? whole : people.filter((row) => first(row.name).length >= 3 && first(row.name) === first(person.name));
    if (byFirst.length === 1) return { ...person, entityId: byFirst[0].id };
    unlinked++;
    return person;
  });
  return { sheet: { ...sheet, people: linked }, unlinked };
}

/** The sheet with the things' new states, or null when nothing changes. A state the owner set stays (the owner's edit is
 * the higher authority, ENGINE_2D_2); a thing no feature names is left out (a new thing is the sheet writer's, not ours).
 * MERGE_ROUND_1 item 10: with the record's new lasting lines appended (the repaint rule's third trigger). */
export function sheetWithThings(sheet: SceneSheet, things: readonly PlaceThing[], lasting: readonly string[] = []): SceneSheet | null {
  const had = lastingOf(sheet.lasting);
  const added = lastingOf(lasting).filter((line) => !had.some((have) => have.toLocaleLowerCase() === line.toLocaleLowerCase()));
  const withLasting: SceneSheet = added.length ? { ...sheet, lasting: lastingOf([...had, ...added]) } : sheet;
  const states = sheetThingStates(withLasting, things);
  return states ?? (added.length ? withLasting : null);
}
function sheetThingStates(sheet: SceneSheet, things: readonly PlaceThing[]): SceneSheet | null {
  const owned = new Set(sheet.ownerSet?.state ?? []);
  const next = new Map<string, FeatureState>();
  for (const thing of things) {
    const feature = featureForThing(sheet.features, thing.name);
    if (!feature || owned.has(feature.key) || (feature.state ?? null) === thing.state) continue;
    next.set(feature.key, thing.state);
  }
  if (!next.size) return null;
  return { ...sheet, features: sheet.features.map((row) => (next.has(row.key) ? { ...row, state: next.get(row.key)! } : row)) };
}
