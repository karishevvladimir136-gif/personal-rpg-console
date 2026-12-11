// MERGE_ROUND_4 Part 2 item 3 (DM_PROMPT_DIET_1's «Needs the owner» 3): the scene tier read from the cache. On P6 the
// scene tier (5 minutes) was rewritten every turn — it grew 7,464 → 7,707 → 7,884 → 8,042 tokens over four turns — for
// three reasons: what the bookkeeper writes each turn (a note on a person, a plan, a journal line, the party's wounds and
// things) landed in it; presence moved people between tiers with the player's line; and each model carried the count of
// its tics «sounded in the last scenes», which changes with every narration. So the scene tier is now frozen on a
// baseline taken when the scene opens: who was in the scene and named this session, each with a fingerprint of what the
// page shows of them. The scene tier carries those people whose fingerprint still matches, by the baseline's tiers; the
// turn tier carries the rest — the people the bookkeeper changed in this scene and the people who came into it since —
// and every block the turn rewrites (the party's wounds and things, the open journal, the secrets, the content seeds,
// the plans, the ledger, the tic counts). The baseline is one private fact (≤ 6,000 characters), written at the turn's
// end when the scene key changed: the session, the place and the last scene fold. A person the player's line names, or who
// comes into the scene, gets their live view in the turn tier as well (the scene tier keeps the frozen one). Pure.
import type { RuntimeSource } from "../../server-contracts.ts";
import type { JsonObject } from "../../contracts.ts";
import { foldsOf } from "./history.ts";
import type { Presence, PresenceTier } from "./presence.ts";

export const SCENE_BASE_KEY = "diet_scene_base";
const VALUE_MAX = 6000;

export type SceneBase = { key: string; people: ReadonlyMap<string, { tier: PresenceTier; fp: string }> };

/** The scene's key: the session, the place, and the last scene fold (a fold closes a scene; a move or a session end too). */
export function sceneKeyOf(source: Pick<RuntimeSource, "snapshot" | "privateState">): string {
  const folds = foldsOf(source.privateState as JsonObject);
  const last = folds.reduce((n, fold) => Math.max(n, fold.n), 0);
  return `${source.snapshot.publicState.current_session_id ?? "-"}|${source.snapshot.publicState.current_location_id ?? "-"}|${last}`;
}

/** FNV-1a, 32 bits, hex: a short fingerprint (a change of what the page shows of a person changes it). */
function fnv(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 0x01000193) >>> 0; }
  return hash.toString(16).padStart(8, "0");
}
/** What the page shows of a person: the public record and the private model and stat block. */
export function personPrint(source: Pick<RuntimeSource, "snapshot" | "privateState">, id: string): string {
  const row = source.snapshot.entities.find((entity) => entity.id === id);
  const npc = source.privateState.npc && typeof source.privateState.npc === "object" && !Array.isArray(source.privateState.npc) ? source.privateState.npc as Record<string, unknown> : {};
  return fnv(JSON.stringify([row ? [row.name, row.kind, row.details, row.public_profile ?? null] : null, npc[`character_${id}`] ?? null, npc[`statblock_${id}`] ?? null]));
}

const TIER_CHAR: Record<PresenceTier, string> = { scene: "s", session: "n", other: "o" };
const CHAR_TIER: Record<string, PresenceTier> = { s: "scene", n: "session", o: "other" };

/** The stored baseline of the current scene, or null (none yet, another scene's, or unreadable). */
export function sceneBaseOf(source: Pick<RuntimeSource, "snapshot" | "privateState">): SceneBase | null {
  const facts = source.privateState.fact && typeof source.privateState.fact === "object" && !Array.isArray(source.privateState.fact) ? source.privateState.fact as Record<string, unknown> : {};
  const raw = facts[SCENE_BASE_KEY];
  if (typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw) as { k?: unknown; p?: unknown };
    if (parsed.k !== sceneKeyOf(source) || !Array.isArray(parsed.p)) return null;
    const ids = new Map(source.snapshot.entities.map((row) => [row.id.slice(0, 13), row.id]));
    const people = new Map<string, { tier: PresenceTier; fp: string }>();
    for (const entry of parsed.p) {
      if (!Array.isArray(entry) || typeof entry[0] !== "string" || typeof entry[1] !== "string" || typeof entry[2] !== "string") continue;
      const id = ids.get(entry[0]);
      if (id && CHAR_TIER[entry[1]]) people.set(id, { tier: CHAR_TIER[entry[1]]!, fp: entry[2] });
    }
    return { key: parsed.k as string, people };
  } catch { return null; }
}

function baseNow(source: Pick<RuntimeSource, "snapshot" | "privateState">, presence: Presence): { json: string; base: SceneBase } {
  const rows = source.snapshot.entities.filter((row) => (row.kind === "npc" || row.kind === "companion") && presence.tierOf(row.id) !== "other")
    .sort((a, b) => Number(presence.tierOf(a.id) === "session") - Number(presence.tierOf(b.id) === "session") || a.id.localeCompare(b.id));
  const stored: [string, string, string][] = [];
  const people = new Map<string, { tier: PresenceTier; fp: string }>();
  const key = sceneKeyOf(source);
  for (const row of rows) {
    const entry: [string, string, string] = [row.id.slice(0, 13), TIER_CHAR[presence.tierOf(row.id)], personPrint(source, row.id)];
    if (JSON.stringify({ k: key, p: [...stored, entry] }).length > VALUE_MAX) break;
    stored.push(entry);
    people.set(row.id, { tier: presence.tierOf(row.id), fp: entry[2] });
  }
  return { json: JSON.stringify({ k: key, p: stored }), base: { key, people } };
}

/** The scene's baseline: the stored one when it is this scene's, else the scene as it stands now (written at the turn's end,
 * so the next turn's scene tier is this turn's). `write` is the value to store, or null when the stored one is this scene's.
 * Over the value's bound the session's people go first (they render in the turn tier then). */
export function sceneBase(source: Pick<RuntimeSource, "snapshot" | "privateState">, presence: Presence): { base: SceneBase; write: string | null } {
  const stored = sceneBaseOf(source);
  if (stored) return { base: stored, write: null };
  const now = baseNow(source, presence);
  return { base: now.base, write: now.json };
}

const RANK: Record<PresenceTier, number> = { scene: 0, session: 1, other: 2 };
export type SceneSplit = {
  /** The baseline's tiers: the scene tier renders by these. */
  frozen: Presence;
  /** The scene tier carries a person (and their stat block) only when this holds: in the baseline, the fingerprint unchanged. */
  sceneKeeps: (id: string) => boolean;
  /** The turn tier: the people changed since the baseline, come into the scene or this session since, or come closer
   * (named by the player's line, come into the scene) — by their live tier. */
  turnKeeps: (id: string) => boolean;
  /** The baseline's people in the scene who are not in it now (one line in the turn tier). */
  left: string[];
};
/** The split of the people between the scene tier (frozen) and the turn tier. */
export function sceneSplit(source: Pick<RuntimeSource, "snapshot" | "privateState">, base: SceneBase, presence: Presence): SceneSplit {
  const changed = new Set<string>();
  for (const [id, entry] of base.people) if (personPrint(source, id) !== entry.fp) changed.add(id);
  const turn = new Set(changed);
  for (const row of source.snapshot.entities) {
    if (row.kind !== "npc" && row.kind !== "companion") continue;
    const live = presence.tierOf(row.id);
    const was = base.people.get(row.id)?.tier ?? "other";
    if (live !== "other" && RANK[live] < RANK[was]) turn.add(row.id);
  }
  const scene = new Set([...base.people].filter(([, entry]) => entry.tier === "scene").map(([id]) => id));
  const session = new Set([...base.people].filter(([, entry]) => entry.tier === "session").map(([id]) => id));
  const frozen: Presence = { scene, session, places: presence.places, tierOf: (id) => (scene.has(id) ? "scene" : session.has(id) ? "session" : "other") };
  const left = [...scene].filter((id) => presence.tierOf(id) !== "scene" && !changed.has(id));
  return { frozen, sceneKeeps: (id) => base.people.has(id) && !changed.has(id), turnKeeps: (id) => turn.has(id) || (!base.people.has(id) && presence.tierOf(id) !== "other"), left };
}
