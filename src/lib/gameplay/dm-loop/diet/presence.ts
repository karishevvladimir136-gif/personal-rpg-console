// DM_PROMPT_DIET_1 Part D (P3, presence): who the page carries whole. Three tiers of people — in the scene (present, the
// party, the companion spoken to, anyone the player's line names), named this session (the session's scenes and the
// attention ledger's «seen this session»), everyone else — and the places the scene touches (where the party is, its
// parent and children, and the places named this session). The codex and the Character Models read the tiers under a
// hard ≈ 8k cap (people in the scene whole, people named this session their core, everyone else one line); the current
// state lists the first two tiers and the places they touch.
import type { RuntimeSource } from "../../server-contracts.ts";
import type { Entity } from "../../../persistence/contracts.ts";
import { parseLedger } from "../ledger.ts";

export type PresenceTier = "scene" | "session" | "other";
export type Presence = { tierOf: (id: string) => PresenceTier; places: ReadonlySet<string>; scene: ReadonlySet<string>; session: ReadonlySet<string> };
/** The hard cap of the codex and the models together (estimated tokens), and its split. */
export const PRESENCE_CAP = 8000;
export const PRESENCE_CODEX = 3200;
export const PRESENCE_MODELS = PRESENCE_CAP - PRESENCE_CODEX;

// Relevance for retrieval only. A match never proves identity or presence. Compare whole words so
// Joanna does not retrieve Anna. Allow short standalone names and common Russian case endings.
const wordsOf = (text: string) => text.normalize("NFC").toLocaleLowerCase().replace(/ё/g, "е").match(/[\p{L}\p{N}]+/gu) ?? [];
export function nameLookup(text: string) {
  const words = new Set(wordsOf(text));
  return (name: string) => {
    const parts = wordsOf(name);
    return parts.some((word) => {
      if (word.length < (parts.length === 1 ? 2 : 4)) return false;
      if (words.has(word)) return true;
      if (!/^[а-я]{4,}$/u.test(word)) return false;
      const stem = word.replace(/[аяьй]$/u, "");
      const endings = word.endsWith("а") ? ["ы", "и", "е", "у", "ой", "ою"]
        : word.endsWith("я") ? ["и", "е", "ю", "ей", "ею"]
        : /[йь]$/u.test(word) ? ["я", "ю", "ем", "е", "и"]
        : /[бвгджзклмнпрстфхцчшщ]$/u.test(word) ? ["а", "у", "ом", "е"] : [];
      return endings.some((ending) => words.has(stem + ending));
    });
  };
}

export function namedIn(name: string, text: string): boolean {
  return nameLookup(text)(name);
}

export function presenceOf(source: RuntimeSource, input: { input: string; companionId?: string | null }): Presence {
  const { snapshot, runtime } = source;
  const scene = new Set<string>([...(runtime.configuration?.presentEntityIds ?? []), ...(runtime.configuration?.controlledEntityIds ?? [])]);
  if (input.companionId) scene.add(input.companionId);
  const people = snapshot.entities.filter((row: Entity) => row.kind === "npc" || row.kind === "companion" || row.kind === "player");
  for (const row of people) if (row.kind === "player") scene.add(row.id);
  const inInput = nameLookup(input.input);
  for (const row of people) if (!scene.has(row.id) && inInput(row.name)) scene.add(row.id);
  const sessionId = snapshot.publicState.current_session_id;
  const inSession = nameLookup(snapshot.scenes.filter((row) => row.session_id === sessionId).map((row) => row.body).join("\n"));
  const session = new Set<string>();
  for (const row of people) if (!scene.has(row.id) && inSession(row.name)) session.add(row.id);
  for (const id of parseLedger(source.privateState).seenThisSession) if (!scene.has(id) && snapshot.entities.some((row) => row.id === id)) session.add(id);
  const here = snapshot.publicState.current_location_id;
  const places = new Set<string>();
  if (here) {
    places.add(here);
    const current = snapshot.locations.find((row) => row.id === here);
    if (current?.detail?.parentId) places.add(current.detail.parentId);
    for (const row of snapshot.locations) if (row.detail?.parentId === here) places.add(row.id);
  }
  for (const row of snapshot.locations) if (inInput(row.name) || inSession(row.name)) places.add(row.id);
  return { scene, session, places, tierOf: (id) => (scene.has(id) ? "scene" : session.has(id) ? "session" : "other") };
}
