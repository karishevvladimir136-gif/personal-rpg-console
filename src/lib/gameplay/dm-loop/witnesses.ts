// DM loop adapter. A character's note is an interpretation, never a new public fact.
// Legacy records keep the evidence they actually carry, even if the original writer
// once replaced a list. No attendee acquires a copy of another person's memories.
import { createHash } from "node:crypto";
import { CHARACTER_MODEL_BOUNDS as B, type CharacterEvidence, type CharacterModel, type MemoryOrigin, type WitnessMode } from "../character-model.ts";
import { reject } from "./shadow.ts";

type Belief = CharacterModel["beliefs"][number];
type Episode = CharacterModel["episodes"][number];
type Relationship = CharacterModel["relationships"][number];
type Changes = {
  beliefs?: { text: string; confidence: Belief["confidence"]; aboutRef?: string; revises?: string; via?: WitnessMode }[];
  relationships?: (Pick<Relationship, "affection" | "trust" | "respect"> & { actorRef: string; unresolvedHurt?: string })[];
  episodes?: { meaning: string; cue?: string; via?: WitnessMode }[];
  foldEpisodes?: { keep: number; summary: string };
};

function key(actor: string, evidence: CharacterEvidence, field: string, text: string, index: number) {
  return field + "_" + createHash("sha256").update(JSON.stringify([actor, evidence, text, index])).digest("hex").slice(0, 16);
}

/** Stable handles for editing historical beliefs. No rewrite of historical data on read. */
export function beliefHandle(actor: string, belief: Belief, index: number) {
  return belief.id ?? key(actor, belief.evidence, "b", belief.text, index);
}

function summary(actor: string, folded: Episode[], text: string): Episode {
  const origins = new Map<string, MemoryOrigin>();
  for (const episode of folded) {
    const { evidence, via } = episode;
    for (const origin of episode.origins ?? [{ evidence, ...(via && { via }) }]) origins.set(JSON.stringify(origin), origin);
  }
  const evidence = folded[0].evidence;
  return { id: key(actor, evidence, "s", text, folded.length), evidence, meaning: text, cue: null, origins: [...origins.values()] };
}

export function updateMemories(actor: { id: string; name: string }, present: boolean, old: CharacterModel | null,
  evidence: CharacterEvidence, changes: Changes, entityId: (ref: string, field: string) => string) {
  const attended = () => reject(present, actor.name + " was not present for this scene.",
    "Only record what this person witnesses, hears or infers when present. A later report belongs to the scene where they hear it.");
  const beliefs = (old?.beliefs ?? []).map((b, index) => ({ ...b, id: beliefHandle(actor.id, b, index) }));
  for (const b of changes.beliefs ?? []) {
    const text = b.text.trim();
    const prior = b.revises ? beliefs.find((row) => row.id === b.revises) : undefined;
    reject(!b.revises || prior, "No such belief for " + actor.name + ".", "Use the id on this person's own card.");
    const aboutActorId = b.aboutRef ? entityId(b.aboutRef, "beliefs.aboutRef") : prior?.aboutActorId ?? null;
    const existing = prior ?? beliefs.find((row) => row.text === text && row.aboutActorId === aboutActorId);
    if (existing && existing.text === text && existing.confidence === b.confidence && existing.aboutActorId === aboutActorId) continue;
    attended();
    const next: Belief = { id: existing?.id ?? key(actor.id, evidence, "b", text, beliefs.length), text, aboutActorId,
      confidence: b.confidence, evidence, ...(b.via && { via: b.via }) };
    if (existing) beliefs[beliefs.indexOf(existing)] = next;
    else beliefs.push(next);
  }
  reject(beliefs.length <= B.beliefs, "Beliefs full. Revise a belief by its id.");
  const relationships = [...(old?.relationships ?? [])];
  for (const r of changes.relationships ?? []) {
    const actorId = entityId(r.actorRef, "relationships.actorRef");
    reject(actorId !== actor.id, actor.name + " cannot have a relationship with themselves.");
    const existing = relationships.find((row) => row.actorId === actorId);
    const hurt = r.unresolvedHurt === undefined ? existing?.unresolvedHurt ?? null : r.unresolvedHurt.trim() || null;
    if (existing && existing.affection === r.affection && existing.trust === r.trust && existing.respect === r.respect && existing.unresolvedHurt === hurt) continue;
    attended();
    const next: Relationship = { actorId, affection: r.affection, trust: r.trust, respect: r.respect, unresolvedHurt: hurt, evidence };
    if (existing) relationships[relationships.indexOf(existing)] = next;
    else relationships.push(next);
  }
  reject(relationships.length <= B.relationships, "Relationships full. Update an existing relationship.");
  const known: Episode[] = (old?.episodes ?? []).map((e, index) => ({ ...e, id: e.id ?? key(actor.id, e.evidence, "e", e.meaning, index) }));
  let episodes = [...known];
  const fold = changes.foldEpisodes;
  if (fold) {
    reject(known.length > 0, actor.name + " has no episodes to fold yet.");
    const count = known.length - fold.keep;
    if (count > 0) episodes = [summary(actor.id, known.slice(0, count), fold.summary.trim()), ...known.slice(count)];
  }
  for (const e of changes.episodes ?? []) {
    const meaning = e.meaning.trim();
    // Old clients can resend the full list. Replaying a line never re-stamps its scene.
    if (known.some((row) => row.meaning === meaning) || episodes.some((row) => row.meaning === meaning)) continue;
    attended();
    episodes.push({ id: key(actor.id, evidence, "e", meaning, episodes.length), evidence, meaning, cue: e.cue?.trim() || null, ...(e.via && { via: e.via }) });
  }
  reject(episodes.length <= B.episodes, actor.name + " has too many episodes.",
    "Fold the oldest into one summary with foldEpisodes { keep, summary } and append the new ones.");
  return { beliefs, relationships, episodes };
}
