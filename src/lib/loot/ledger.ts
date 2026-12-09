// LOOT_1 Part 2 item 2: the loot ledger — one record a campaign: every seeded or found thing with its slot, its rarity on
// the campaign system's ladder (5e: common … legendary, or mundane), its line (what it is, in things), its story fragments
// (handed over one at a time), where it lies and who holds it, and the running count against the tier's budget. The
// whole record is DM-private: the player sees a thing only as the inventory item it becomes when taken (the line and
// the fragments told so far). Pure: parse, serialise, count.
import { LADDER, PACES, RARITIES, tierOf, type Ladder, type Pace, type Rarity, type Tier } from "./budget.ts";

export const SLOTS = ["foe", "hidden", "boss", "quest", "odd", "trimmings"] as const;
export type Slot = (typeof SLOTS)[number];
/** What makes a thing more than «a ring that glows»: a number the hero did not have, a new ability, a secret with a
 * history, or the only one of its kind. Trimmings carry none. */
export const CHANGE_KINDS = ["bonus", "ability", "secret", "unique"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export type Change = {
  kind: ChangeKind;
  /** The change in the rules' words («+1 to attack and damage», «casts misty step once a day»). */
  text: string;
  /** A number the sheet reads (the item's bonus to a roll or to AC), +1 … +3. */
  bonus: { to: string; value: number } | null;
  /** The item tool's rule (a weapon's or armour's +N, an extra damage die). */
  rule: { bonus?: number; damage?: string; damageType?: string; property?: string } | null;
};
/** LOOT_1 (the owner's idea, 22:49): a thing found early that opens later — at a party level, or on attunement. */
export type Opens = { level: number | null; attunement: string | null; text: string;
  /** What the item's record gains when it wakes (the item tool's rule). */
  rule: { bonus?: number; damage?: string; damageType?: string } | null };
/** Where a seeded thing lies. A level's node, a foe on a level (a content key) or a person record, a place (a town's
 * place or any location), or a quest's reward (paid when the quest is). */
export type Where = { levelId: string | null; node: string | null; foe: string | null; placeId: string | null; questRef: string | null; label: string };
/** Fallout's arranged scene (PCGamesN on Fallout 4): the odd thing and the hidden place come as three records — the
 * skeleton, the note, the thing — so the room says what happened and the loot is the last line of the sentence. */
export type SceneRecord = { what: string; line: string };
export const STATUSES = ["seeded", "found", "taken", "lost"] as const;
export type Status = (typeof STATUSES)[number];

export type LootThing = {
  key: string;
  slot: Slot;
  /** The slot it fills (the slot builder's key: «hidden-store», «foe-scav-1», «odd»). */
  slotKey: string | null;
  name: string;
  /** The thing in things: the material, the mark, the make («a blackened iron key-ring with a ram's head»). */
  line: string;
  rarity: Ladder;
  category: string;
  /** null: a trimming or a story thing that changes nothing. */
  change: Change | null;
  opens: Opens | null;
  /** A potion, a scroll, a bolt: used up. */
  consumable: boolean;
  /** Coins pooled into the place's one hoard (trimmings only). */
  coins: { amount: number; currency: string } | null;
  /** Its worth in the campaign's money, as the records price things (gp in 5e). */
  value: number | null;
  /** The story, a piece at a time: the first on first touch, the rest on the hero's asks or a lore check. */
  fragments: string[];
  told: number;
  /** A named thing's name is its own («Backbiter»); a plain thing has a plain name. */
  named: boolean;
  scene: SceneRecord[];
  where: Where;
  status: Status;
  /** The item record it became when taken, and who holds it. */
  itemId: string | null;
  holderId: string | null;
  /** The party level and the tier when it was seeded (the budget counts it there). */
  seededLevel: number;
  tier: Tier;
  /** Where it came from: the seeding call of a level or a settlement, or the DM's on-the-spot seed. */
  source: "seed" | "spot";
  /** The scope that placed it (`level:<id>`, `settlement:<id>`, `spot:…`). */
  scope: string | null;
  foundTurn: string | null;
  /** A level-gated thing whose power has woken (opens.level reached; the DM was told). */
  woken: boolean;
};
/** A level or a settlement the seeding call laid (the scope), what it placed, and — once the party has left it — what was
 * found there against what was placed (the under-spend flag the next seeding reads). */
export type Scope = { key: string; kind: "level" | "settlement" | "spot"; label: string; level: number; seededAt: string; model: string | null; costUsd: number;
  placed: number; closed: { at: string; found: number; changing: number; placedChanging: number } | null; flag: string | null };
export type Ledger = { version: 1; pace: Pace; things: LootThing[]; scopes: Scope[]; revision: number };

export const emptyLedger = (pace: Pace = "table"): Ledger => ({ version: 1, pace, things: [], scopes: [], revision: 0 });

export const KEY = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const nullable = (v: unknown, max: number) => text(v, max) || null;
const int = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback);
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
/** «very rare», «Very Rare», «very_rare» → very-rare; anything else not on the ladder → null. */
export function ladderOf(v: unknown): Ladder | null {
  const word = typeof v === "string" ? v.trim().toLowerCase().replace(/[\s_]+/g, "-") : "";
  return (LADDER as readonly string[]).includes(word) ? (word as Ladder) : word === "none" || word === "" ? null : null;
}

export function parseChange(raw: unknown): Change | null {
  if (!isRecord(raw)) return null;
  const kind = oneOf(CHANGE_KINDS, raw.kind, "bonus");
  const bonus = isRecord(raw.bonus) && text(raw.bonus.to, 60) && typeof raw.bonus.value === "number" ? { to: text(raw.bonus.to, 60), value: int(raw.bonus.value, -6, 6, 0) } : null;
  const rule = isRecord(raw.rule) ? {
    ...(typeof raw.rule.bonus === "number" ? { bonus: int(raw.rule.bonus, -3, 3, 0) } : {}),
    ...(typeof raw.rule.damage === "string" && /^[1-9][0-9]?d[1-9][0-9]?$/.test(raw.rule.damage.trim()) ? { damage: raw.rule.damage.trim() } : {}),
    ...(text(raw.rule.damageType, 30) ? { damageType: text(raw.rule.damageType, 30) } : {}),
    ...(text(raw.rule.property, 60) ? { property: text(raw.rule.property, 60) } : {}),
  } : null;
  return { kind, text: text(raw.text, 240), bonus, rule: rule && Object.keys(rule).length ? rule : null };
}
export function parseOpens(raw: unknown): Opens | null {
  if (!isRecord(raw)) return null;
  const level = typeof raw.level === "number" ? int(raw.level, 2, 20, 2) : null;
  const attunement = nullable(raw.attunement, 80);
  if (level === null && attunement === null) return null;
  const rule = isRecord(raw.rule) ? {
    ...(typeof raw.rule.bonus === "number" ? { bonus: int(raw.rule.bonus, -3, 3, 0) } : {}),
    ...(typeof raw.rule.damage === "string" && /^[1-9][0-9]?d[1-9][0-9]?$/.test(raw.rule.damage.trim()) ? { damage: raw.rule.damage.trim() } : {}),
    ...(text(raw.rule.damageType, 30) ? { damageType: text(raw.rule.damageType, 30) } : {}),
  } : null;
  return { level, attunement, text: text(raw.text, 240), rule: rule && Object.keys(rule).length ? rule : null };
}
export function parseWhere(raw: unknown): Where {
  const r = isRecord(raw) ? raw : {};
  return { levelId: nullable(r.levelId, 80), node: nullable(r.node, 60), foe: nullable(r.foe, 80), placeId: nullable(r.placeId, 80), questRef: nullable(r.questRef, 200), label: text(r.label, 120) };
}
export function parseThing(raw: unknown): LootThing | null {
  if (!isRecord(raw) || typeof raw.key !== "string" || !KEY.test(raw.key) || !text(raw.name, 80)) return null;
  const rarity = ladderOf(raw.rarity) ?? "mundane";
  const seededLevel = int(raw.seededLevel, 1, 20, 1);
  return {
    key: raw.key, slot: oneOf(SLOTS, raw.slot, "trimmings"), slotKey: nullable(raw.slotKey, 80), name: text(raw.name, 80), line: text(raw.line, 300), rarity, category: text(raw.category, 30) || "other",
    change: parseChange(raw.change), opens: parseOpens(raw.opens), consumable: raw.consumable === true,
    coins: isRecord(raw.coins) && typeof raw.coins.amount === "number" && raw.coins.amount > 0 ? { amount: int(raw.coins.amount, 1, 1_000_000, 1), currency: text(raw.coins.currency, 32) || "gp" } : null,
    value: typeof raw.value === "number" && raw.value >= 0 ? Math.round(raw.value) : null,
    fragments: Array.isArray(raw.fragments) ? raw.fragments.map((row) => text(row, 400)).filter(Boolean).slice(0, 6) : [],
    told: int(raw.told, 0, 6, 0), named: raw.named === true,
    scene: Array.isArray(raw.scene) ? raw.scene.filter(isRecord).map((row) => ({ what: text(row.what, 80), line: text(row.line, 240) })).filter((row) => row.what).slice(0, 4) : [],
    where: parseWhere(raw.where), status: oneOf(STATUSES, raw.status, "seeded"), itemId: nullable(raw.itemId, 80), holderId: nullable(raw.holderId, 80),
    seededLevel, tier: ([1, 2, 3, 4] as const).includes(raw.tier as Tier) ? (raw.tier as Tier) : tierOf(seededLevel),
    source: raw.source === "spot" ? "spot" : "seed", scope: nullable(raw.scope, 120), foundTurn: nullable(raw.foundTurn, 80), woken: raw.woken === true,
  };
}
function parseScope(raw: unknown): Scope | null {
  if (!isRecord(raw) || !text(raw.key, 80)) return null;
  const closed = isRecord(raw.closed) ? { at: text(raw.closed.at, 80), found: int(raw.closed.found, 0, 999, 0), changing: int(raw.closed.changing, 0, 999, 0), placedChanging: int(raw.closed.placedChanging, 0, 999, 0) } : null;
  return { key: text(raw.key, 80), kind: oneOf(["level", "settlement", "spot"] as const, raw.kind, "level"), label: text(raw.label, 120), level: int(raw.level, 1, 20, 1),
    seededAt: text(raw.seededAt, 40), model: nullable(raw.model, 80), costUsd: typeof raw.costUsd === "number" ? raw.costUsd : 0, placed: int(raw.placed, 0, 999, 0), closed, flag: nullable(raw.flag, 300) };
}
/** A stored ledger, read leniently (an unreadable row is an empty ledger). */
export function parseLedger(raw: unknown): Ledger {
  if (!isRecord(raw)) return emptyLedger();
  const things = Array.isArray(raw.things) ? raw.things.map(parseThing).filter((row): row is LootThing => row !== null).slice(0, 400) : [];
  const scopes = Array.isArray(raw.scopes) ? raw.scopes.map(parseScope).filter((row): row is Scope => row !== null).slice(0, 200) : [];
  return { version: 1, pace: oneOf(PACES, raw.pace, "table"), things, scopes, revision: int(raw.revision, 0, 1e9, 0) };
}
export const ledgerJson = (ledger: Ledger) => structuredClone(ledger) as unknown as Record<string, unknown>;

/** Only things on the system's ladder count against the budget; a coin hoard, a note or a mundane tool never does. */
export const counts = (thing: Pick<LootThing, "rarity">): thing is LootThing & { rarity: Rarity } => (RARITIES as readonly string[]).includes(thing.rarity);
/** The ledger's counts by rarity for one tier: seeded (placed, found or not; a lost thing still was placed) and found. */
export function tierCounts(ledger: Pick<Ledger, "things">, tier: Tier): { seeded: Partial<Record<Rarity, number>>; found: Partial<Record<Rarity, number>> } {
  const seeded: Partial<Record<Rarity, number>> = {}, found: Partial<Record<Rarity, number>> = {};
  for (const thing of ledger.things) {
    if (!counts(thing) || thing.tier !== tier) continue;
    seeded[thing.rarity] = (seeded[thing.rarity] ?? 0) + 1;
    if (thing.status === "found" || thing.status === "taken") found[thing.rarity] = (found[thing.rarity] ?? 0) + 1;
  }
  return { seeded, found };
}
/** A name as the duplicate check reads it: lower case, no article, no punctuation. */
export const nameKey = (name: string) => name.normalize("NFKC").toLocaleLowerCase().replace(/^(the|a|an)\s+/, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** The things at a place: a level's (any node, or one node), a foe's, a town place's. */
export function thingsAt(ledger: Pick<Ledger, "things">, at: { levelId?: string | null; node?: string | null; foe?: string | null; placeId?: string | null }): LootThing[] {
  return ledger.things.filter((thing) => {
    if (at.foe) return thing.where.foe === at.foe;
    if (at.levelId) return thing.where.levelId === at.levelId && (!at.node || thing.where.node === at.node);
    if (at.placeId) return thing.where.placeId === at.placeId;
    return false;
  });
}

/** LOOT_1 (the owner, 22:49: «пять часов квестов и боёв — в инвентаре та же хуйня»): a level or a settlement the party has
 * left is closed — what was found there against what was placed — and flagged when a thing that changes something was
 * left behind, so the next seeding makes it up. `open`: the scope keys the party still stands in. */
export function closeScopes(ledger: Ledger, open: ReadonlySet<string>, at: string): Ledger {
  let changed = false;
  const scopes = ledger.scopes.map((scope) => {
    if (scope.closed || scope.kind === "spot" || open.has(scope.key)) return scope;
    const mine = ledger.things.filter((row) => row.scope === scope.key);
    const found = mine.filter((row) => row.status === "found" || row.status === "taken");
    const placedChanging = mine.filter((row) => row.change).length, changing = found.filter((row) => row.change).length;
    changed = true;
    const left = mine.filter((row) => row.change && row.status === "seeded").map((row) => row.name);
    return { ...scope, closed: { at, found: found.length, changing, placedChanging },
      flag: scope.flag ?? (changing < placedChanging ? `${scope.label}: left with ${changing} of ${placedChanging} things that change something found (behind: ${left.join(", ")}).` : null) };
  });
  return changed ? { ...ledger, scopes, revision: ledger.revision + 1 } : ledger;
}
/** The tier's spend so far against the table by the party's level (found, not placed): under by two or more is flagged. */
export function underSpent(ledger: Pick<Ledger, "things" | "pace">, partyLevel: number, expected: (rarity: Rarity) => number): string | null {
  const tier = tierOf(partyLevel), { found } = tierCounts(ledger, tier);
  const short = RARITIES.map((rarity) => ({ rarity, gap: Math.floor(expected(rarity)) - (found[rarity] ?? 0) })).filter((row) => row.gap >= 2);
  return short.length ? `Tier ${tier} is under its budget at level ${partyLevel}: ${short.map((row) => `${row.gap} ${row.rarity}`).join(", ")} fewer found than the table.` : null;
}
