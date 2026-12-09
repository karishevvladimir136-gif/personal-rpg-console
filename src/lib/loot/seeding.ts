// LOOT_1 Part 2 item 3–4: when the seeding runs and what it is given. A dungeon level is seeded when its graph is laid
// (DUNGEON_1's first step down: the turn's save carries a level with nodes and no `level:<id>` scope yet); a settlement on
// the party's first entry once TOWN_SEED_1 has seeded it (`settlement:<id>`). The request carries the DM-only secrets
// that bear on the place (the level's node notes, the hidden layer, the owner's secrets), the party at its level, the
// economy, the ledger and the slots. One call a scope; a scope seeded once is never seeded again. Pure apart from `ask`.
import type { Level } from "../live2d/dungeon/level.ts";
import type { RuntimeSource } from "../gameplay/server-contracts.ts";
import { hiddenLayerOf, ownerSecretsText } from "../gameplay/dm-loop/private-notes.ts";
import { currentSettlement, isSeededPlace, townOf } from "../gameplay/dm-loop/town-detail.ts";
import { recordLevel } from "./budget.ts";
import { levelingSourceOf, lootProgress } from "./progress.ts";
import { foeWeapons } from "./foe-gear.ts";
import { placesOf, type Ledger } from "./ledger.ts";
import { applySeed, parseSeedAnswer, seeded, type SeedOutcome, type SeedRequest } from "./seed.ts";
import { levelSlots, settlementSlots } from "./slots.ts";
import type { LootSeedReply } from "./seed-model.ts";

type Snapshot = RuntimeSource["snapshot"];
const SECRETS_MAX = 3000;

/** The party as the seeding call reads it (item 2a, builds: the hero's and the companions' sheets — class, level, attacks,
 * armour, a caster's spells), its level, and its progress by XP: LEVELING_1's ladder where leveling runs (MERGE_ROUND_3
 * seam 1), else a sheet's own XP (`stats.xp`), else the level's start. */
export function partyOf(source: Pick<RuntimeSource, "snapshot" | "runtime"> & Partial<Pick<RuntimeSource, "privateState">>): { line: string; level: number; progress: number } {
  const controlled = new Set(source.runtime.configuration?.controlledEntityIds ?? []);
  const party = source.snapshot.entities.filter((row) => row.kind === "player" || (row.kind === "companion" && controlled.has(row.id)));
  const hero = party.find((row) => row.kind === "player") ?? party[0];
  const sheetOf = (row: (typeof party)[number]) => (row.character_sheet ?? null) as { role?: string | null; level?: number | null; attacks?: string[]; armorClass?: number | null; abilities?: string[]; spells?: unknown[] } | null;
  const levelOf = (row: (typeof party)[number] | undefined) => recordLevel(row);
  const level = Math.max(1, Math.min(20, levelOf(hero) ?? 1));
  const line = party.map((row) => {
    const sheet = sheetOf(row), lvl = levelOf(row);
    const bits = [sheet?.role, lvl ? `level ${lvl}` : null, sheet?.attacks?.length ? `attacks: ${sheet.attacks.slice(0, 2).join(", ")}` : null,
      sheet?.armorClass ? `AC ${sheet.armorClass}` : null, sheet?.spells?.length ? `${sheet.spells.length} spells` : null,
      sheet?.abilities?.length ? `abilities: ${sheet.abilities.slice(0, 2).join(", ")}` : null].filter(Boolean);
    return `${row.name}${row.kind === "companion" ? " (companion)" : ""}${bits.length ? ` — ${bits.join("; ")}` : ""}`.slice(0, 300);
  }).join(" | ");
  // MERGE_ROUND_3 seam 1: the progress «owed» accrues by is leveling's XP ladder where it runs (progress.ts).
  return { line: line || "the hero", level, progress: Math.max(level, lootProgress(levelingSourceOf(source), hero)) };
}
const whereOf = (snapshot: Snapshot) => ({ places: placesOf(snapshot.locations), here: snapshot.publicState.current_location_id });
function secretsOf(source: Pick<RuntimeSource, "privateState" | "dmSecrets">, extra: string): string {
  const parts = [extra, ownerSecretsText(source), hiddenLayerOf(source)].filter(Boolean).join("\n\n");
  return parts.length > SECRETS_MAX ? `${parts.slice(0, SECRETS_MAX)}…` : parts;
}
const ECONOMY_5E = "5e coins (pp 10 gp · gp · sp 1/10 gp · cp 1/100 gp); the records hold no price table, so price things as the 5e rules do (a potion of healing 50 gp, an uncommon item 100–500 gp).";
const languageOf = (snapshot: Snapshot): "en" | "ru" => (snapshot.settings.values.language === "ru" ? "ru" : "en");

/** The seeding request of a dungeon level whose graph is laid. */
export function levelSeedRequest(level: Level, source: Pick<RuntimeSource, "snapshot" | "runtime" | "privateState" | "dmSecrets">, ledger: Ledger, foeAttacks: Record<string, string> = foeWeapons(level, source)): SeedRequest {
  const party = partyOf(source);
  const notes = [`The level «${level.name}» (depth ${level.depth}): ${level.reason}`,
    ...level.nodes.map((node) => `- ${node.key}: ${node.name}, ${node.role}${node.beat ? ` [${node.beat}]` : ""}${node.note ? ` — ${node.note}` : ""}`),
    ...level.contents.filter((row) => row.note).map((row) => `- ${row.name} (${row.kind}, ${row.node}): ${row.note}`)].join("\n");
  return { scope: { key: `level:${level.locationId}`, kind: "level", label: level.name || "the level" }, language: languageOf(source.snapshot), system: "D&D 5e (2024)",
    partyLevel: party.level, progress: party.progress, party: party.line, secrets: secretsOf(source, notes), economy: ECONOMY_5E, slots: levelSlots(level, foeAttacks), ledger,
    ...whereOf(source.snapshot), placeId: level.locationId };
}

/** The seeding request of the settlement the party stands in (TOWN_SEED_1 has seeded it), or null. */
export function settlementSeedRequest(source: Pick<RuntimeSource, "snapshot" | "runtime" | "privateState" | "dmSecrets">, ledger: Ledger): SeedRequest | null {
  const settlement = currentSettlement(source.snapshot);
  if (!settlement || seeded(ledger, `settlement:${settlement.id}`)) return null;
  const places = source.snapshot.locations.filter((row) => (row.detail as { parentId?: unknown } | null)?.parentId === settlement.id && isSeededPlace(townOf(row)))
    .map((row) => ({ id: row.id, name: row.name, line: (townOf(row) as { line?: string } | null)?.line ?? row.description ?? "" }));
  if (!places.length) return null;
  const quests = (source.snapshot.quests ?? []).filter((row) => row.status === "open")
    .map((row) => ({ id: row.id, title: row.title, reward: String((row as { reward?: unknown }).reward ?? "").slice(0, 200) })).filter((row) => /\b(item|sword|ring|amulet|blade|armou?r|staff|wand|cloak|boots)\b|меч|кольц|амулет|посох|плащ|сапог/iu.test(row.reward));
  const party = partyOf(source);
  return { scope: { key: `settlement:${settlement.id}`, kind: "settlement", label: settlement.name }, language: languageOf(source.snapshot), system: "D&D 5e (2024)",
    partyLevel: party.level, progress: party.progress, party: party.line, secrets: secretsOf(source, `The settlement «${settlement.name}»; its places:\n${places.map((row) => `- ${row.id}: ${row.name} — ${row.line}`).join("\n")}`),
    economy: ECONOMY_5E, slots: settlementSlots({ settlementId: settlement.id, name: settlement.name, places, quests }), ledger, ...whereOf(source.snapshot), placeId: settlement.id };
}

/** The levels a save laid whose scope is not seeded yet. */
export function levelsToSeed(levels: readonly Level[], ledger: Pick<Ledger, "scopes">): Level[] {
  return levels.filter((level) => level.nodes.length > 0 && !seeded(ledger, `level:${level.locationId}`));
}

/** One scope seeded: the call, the parse, the validator, the ledger. */
export async function seedScope(ask: (request: SeedRequest) => Promise<LootSeedReply>, ledger: Ledger, request: SeedRequest, at: string):
  Promise<{ outcome: SeedOutcome | null; reply: LootSeedReply; unplaced: string[]; readable: boolean }> {
  const reply = await ask(request);
  if (reply.error) return { outcome: null, reply, unplaced: [], readable: false };
  const parsed = parseSeedAnswer(reply.text, request.slots, { partyLevel: request.partyLevel, source: "seed", scope: request.scope.key });
  if (!parsed.readable) return { outcome: null, reply, unplaced: parsed.unplaced, readable: false };
  const outcome = applySeed(ledger, request, parsed, { at, model: reply.model, costUsd: reply.costUsd });
  return { outcome, reply, unplaced: parsed.unplaced, readable: true };
}
