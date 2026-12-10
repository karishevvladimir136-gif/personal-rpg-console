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

/** A name is named in a text by any of its words of four letters or more (a stem for the longer ones: «Марте» names «Марта»). */
export function namedIn(name: string, lowerText: string): boolean {
  return name.toLocaleLowerCase().split(/[\s,.\-–'’]+/u).filter((word) => word.length >= 4)
    .some((word) => lowerText.includes(word.length > 6 ? word.slice(0, -2) : word));
}

export function presenceOf(source: RuntimeSource, input: { input: string; companionId?: string | null }): Presence {
  const { snapshot, runtime } = source;
  const scene = new Set<string>([...(runtime.configuration?.presentEntityIds ?? []), ...(runtime.configuration?.controlledEntityIds ?? [])]);
  if (input.companionId) scene.add(input.companionId);
  const people = snapshot.entities.filter((row: Entity) => row.kind === "npc" || row.kind === "companion" || row.kind === "player");
  for (const row of people) if (row.kind === "player") scene.add(row.id);
  const lowerInput = input.input.toLocaleLowerCase();
  for (const row of people) if (!scene.has(row.id) && namedIn(row.name, lowerInput)) scene.add(row.id);
  const sessionId = snapshot.publicState.current_session_id;
  const sessionText = snapshot.scenes.filter((row) => row.session_id === sessionId).map((row) => row.body).join("\n").toLocaleLowerCase();
  const session = new Set<string>();
  for (const row of people) if (!scene.has(row.id) && sessionText && namedIn(row.name, sessionText)) session.add(row.id);
  for (const id of parseLedger(source.privateState).seenThisSession) if (!scene.has(id) && snapshot.entities.some((row) => row.id === id)) session.add(id);
  const here = snapshot.publicState.current_location_id;
  const places = new Set<string>();
  if (here) {
    places.add(here);
    const current = snapshot.locations.find((row) => row.id === here);
    if (current?.detail?.parentId) places.add(current.detail.parentId);
    for (const row of snapshot.locations) if (row.detail?.parentId === here) places.add(row.id);
  }
  for (const row of snapshot.locations) if (namedIn(row.name, lowerInput) || (sessionText && namedIn(row.name, sessionText))) places.add(row.id);
  return { scene, session, places, tierOf: (id) => (scene.has(id) ? "scene" : session.has(id) ? "session" : "other") };
}
