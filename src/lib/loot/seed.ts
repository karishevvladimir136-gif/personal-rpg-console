// LOOT_1 Part 2 item 4: the seeding call — one request to the campaign's DM model per level or settlement, given the
// DM-only secrets, the tier's budget, the ledger (no repeats), the slots to fill and the rule of Part 2 item 3. It returns
// the things with their lines and story fragments, placed on the nodes / places / foes; the validator (validate.ts) keeps
// what stands on budget and consistency, and the rest is reported with its reason. One answer, no retry: a refused thing
// leaves its slot empty and the scope's flag says so. Pure: the prompt, the parse, the application to the ledger.
import { ITEM_KINDS } from "../inventory/model.ts";
import { budgetAt, budgetLine, tierOf, type Pace } from "./budget.ts";
import { closeScopes, KEY, ladderOf, parseChange, parseOpens, tierCounts, type Ledger, type LootThing, type Scope } from "./ledger.ts";
import type { SlotSpec } from "./slots.ts";
import { checkSeed, type Refusal } from "./validate.ts";

export type SeedRequest = {
  scope: { key: string; kind: "level" | "settlement" | "spot"; label: string };
  language: "en" | "ru";
  system: string;
  partyLevel: number;
  /** The party, as the seeding call needs it: names, classes, the hero first. */
  party: string;
  /** The DM-only secrets that bear on the place (the level's node notes, the campaign's hidden layer, the act plan). */
  secrets: string;
  /** The records' economy in a line (5e: gp; the prices the records hold). */
  economy: string;
  slots: SlotSpec[];
  ledger: Pick<Ledger, "things" | "pace" | "scopes">;
  pace?: Pace;
};

/** The rule of Part 2 item 3 and the craft, as the seeding call reads it. Measured words. */
export const LOOT_SEED_SYSTEM = `You are the dungeon master of a tabletop role-playing game, laying the loot of a place before the party reaches it — by hand, as a craftsman, not as a random table. You fill the SLOTS given; nothing else.

The rule:
- foe: a foe who fights with a thing HAS that thing and it can be taken — its weapon is a record, the weapon its attack names. A named foe's thing is named (a +1 sword called Backbiter, passed from chief to chief). A beast carries a story at most (a mundane thing: a collar, a swallowed ring's tale) — never gear.
- hidden (a secret room, a locked box, a loose stone, a hollow beam) ALWAYS holds a thing that changes something: a number the hero did not have (+1 to +3), or a new ability (boots that cast misty step; a ring warm to the touch that gives +3 to hit), or a thing with a secret and a history, or the only one of its kind. The clue may lie beside it — never instead of it.
- boss: the climax of the level carries its thing, bigger than the level's others.
- quest: what the story promised.
- odd: once a level or settlement, a thing tied to nothing — a skeleton with a ring, a drowned chest, a thing that asks a question.
- hidden and odd come as a SCENE of three records: two arranged things that tell what happened (a headless skeleton with a crossbow in its hand; a note in a cramped hand) and the thing itself, the last line of that sentence.
- trimmings: coins pooled into ONE hoard for the place (not a few coins a bandit), a consumable or two, priced by the campaign's economy. A trimming is never the reward.
- Big, not small: a thing moves a number by a step the hero feels, or opens an ability. Never a +4.5 % robe; never a ring that glows and does nothing. A thing that grants a spell asks the hero to choose.
- A thing may be found early and open later: opens.level (a party level above the current) or opens.attunement; say what wakes.
- The story comes in fragments: give each thing 2–4 short fragments (its origin, its previous owner, what it did), each one sentence, the first to be told on first touch. Draw them from the secrets given, not from a lecture.
- Stay inside the budget's rarities; repeat nothing on the ledger.

Answer with JSON only: {"things":[{"slot":"<slot key>","key":"<a-z0-9_- key>","name":"...","rarity":"mundane|common|uncommon|rare|very rare|legendary","category":"${ITEM_KINDS.join("|")}","line":"what it is in things: material, mark, make — one sentence","change":{"kind":"bonus|ability|secret|unique","text":"what it does in the rules' words","bonus":{"to":"AC|attack|damage|a skill|saves","value":1},"rule":{"bonus":1,"damage":"1d4","damageType":"poison"}},"opens":{"level":5,"text":"what wakes","rule":{"damage":"1d4","damageType":"poison"}},"consumable":false,"coins":{"amount":120,"currency":"gp"},"value":50,"named":false,"fragments":["...","..."],"scene":[{"what":"a headless skeleton","line":"..."},{"what":"a note","line":"..."}],"node":"<node key, for odd and trimmings on a level>","placeId":"<place id, for odd in a settlement>"}]}
Leave out a field that does not apply (change for a trimming; coins for a thing). Write names, lines and fragments in the campaign's language.`;

export function lootSeedUser(request: SeedRequest): string {
  const pace = request.pace ?? request.ledger.pace;
  const budget = budgetAt(request.partyLevel, pace, tierCounts(request.ledger, tierOf(request.partyLevel)));
  const flags = request.ledger.scopes.filter((row) => row.flag).slice(-3).map((row) => `- ${row.flag}`);
  const names = request.ledger.things.map((row) => row.name).slice(-60);
  const slots = request.slots.map((slot) => {
    const foe = slot.foe ? ` — foe «${slot.foe.name}»${slot.foe.attack ? `, attack: ${slot.foe.attack}` : ""}${slot.foe.beast === true ? ", a beast" : slot.foe.beast === null ? ", beast or not: your call (a beast gets a story at most)" : ""}${slot.foe.named ? ", named" : ""}` : "";
    return `- ${slot.key} (${slot.slot}) at ${slot.where.label}: ${slot.why}${foe}${slot.changing ? "; MUST change something" : ""}${slot.scene ? "; comes as a scene of three records" : ""}`;
  });
  return [
    `Campaign language: ${request.language === "ru" ? "Russian" : "English"}. System: ${request.system}. The party: ${request.party}.`,
    `Place: ${request.scope.label} (${request.scope.kind}).`,
    `Budget: ${budgetLine(budget)}`,
    `Economy: ${request.economy}`,
    flags.length ? `Under-spent before (make it up here if the story allows):\n${flags.join("\n")}` : "",
    `The DM-only secrets of this place and the campaign (draw the fragments from them):\n${request.secrets || "(none recorded)"}`,
    `On the ledger already (no repeats): ${names.join("; ") || "nothing yet"}.`,
    `Slots to fill (one thing each; trimmings may be a hoard and a consumable or two):\n${slots.join("\n")}`,
  ].filter(Boolean).join("\n\n");
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const keyOf = (v: unknown, fallback: string) => {
  const key = typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) : "";
  return KEY.test(key) ? key : fallback;
};

/** The things of an answer, read against the slots (each placed where its slot says; odd and trimmings at the node or
 * place the answer names). Unreadable rows are dropped; `readable`: the answer was JSON with a things list. */
export function parseSeedAnswer(raw: string, slots: readonly SlotSpec[], context: { partyLevel: number; source: "seed" | "spot"; scope?: string }): { things: LootThing[]; readable: boolean; unplaced: string[] } {
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  let value: unknown = null;
  try { value = start >= 0 && end > start ? JSON.parse(raw.slice(start, end + 1)) : null; } catch { value = null; }
  if (!isRecord(value) || !Array.isArray(value.things)) return { things: [], readable: false, unplaced: [] };
  const things: LootThing[] = [], unplaced: string[] = [];
  value.things.forEach((row, index) => {
    if (!isRecord(row) || !text(row.name, 80)) return;
    const slot = slots.find((entry) => entry.key === text(row.slot, 80));
    if (!slot) { unplaced.push(`${text(row.name, 80)}: no slot "${text(row.slot, 80)}"`); return; }
    const where = { ...slot.where };
    if (!where.node && !where.foe && where.levelId && text(row.node, 60)) where.node = text(row.node, 60);
    if (slot.slot === "odd" && !where.levelId && text(row.placeId, 80)) where.placeId = text(row.placeId, 80);
    const category = (ITEM_KINDS as readonly string[]).includes(text(row.category, 30)) ? text(row.category, 30) : "misc";
    const change = slot.slot === "trimmings" && !row.change ? null : parseChange(row.change);
    things.push({
      key: keyOf(row.key, `${slot.key}-${index + 1}`.slice(0, 60)), slot: slot.slot, slotKey: slot.key, name: text(row.name, 80), line: text(row.line, 300),
      rarity: ladderOf(row.rarity) ?? "mundane", category, change: change && (change.text || change.bonus || change.rule) ? change : null, opens: parseOpens(row.opens),
      consumable: row.consumable === true || category === "consumable",
      coins: isRecord(row.coins) && typeof row.coins.amount === "number" && row.coins.amount > 0 ? { amount: Math.round(row.coins.amount), currency: text(row.coins.currency, 32) || "gp" } : null,
      value: typeof row.value === "number" && row.value >= 0 ? Math.round(row.value) : null,
      fragments: Array.isArray(row.fragments) ? row.fragments.map((entry) => text(entry, 400)).filter(Boolean).slice(0, 6) : [], told: 0, named: row.named === true,
      scene: Array.isArray(row.scene) ? row.scene.filter(isRecord).map((entry) => ({ what: text(entry.what, 80), line: text(entry.line, 240) })).filter((entry) => entry.what).slice(0, 4) : [],
      where, status: "seeded", itemId: null, holderId: null, seededLevel: context.partyLevel, tier: tierOf(context.partyLevel), source: context.source, scope: context.scope ?? null, foundTurn: null, woken: false,
    });
  });
  return { things, readable: true, unplaced };
}

export type SeedOutcome = { ledger: Ledger; accepted: LootThing[]; refused: Refusal[]; empty: string[] };

/** The answer applied: the validator keeps what stands; the scope is recorded with what it placed and, when a slot that
 * must change something stays empty, a flag for the next seeding. */
export function applySeed(ledger: Ledger, request: Pick<SeedRequest, "scope" | "slots" | "partyLevel" | "pace">, answer: { things: LootThing[] },
  meta: { at: string; model: string | null; costUsd: number; playerLine?: string }): SeedOutcome {
  // the scopes the party has left are closed first (the under-spend flag the prompt read is theirs)
  const closedLedger = closeScopes(ledger, new Set([request.scope.key]), meta.at);
  const checked = checkSeed(answer.things.map((row) => ({ ...row, scope: request.scope.key })), request.slots, closedLedger, request.partyLevel, { pace: request.pace, playerLine: meta.playerLine });
  const filled = new Set(checked.accepted.map((row) => row.slotKey));
  const empty = request.slots.filter((slot) => slot.changing && !filled.has(slot.key)).map((slot) => slot.key);
  const scope: Scope = { key: request.scope.key, kind: request.scope.kind, label: request.scope.label, level: request.partyLevel, seededAt: meta.at, model: meta.model, costUsd: meta.costUsd,
    placed: checked.accepted.length, closed: null, flag: empty.length ? `${request.scope.label}: ${empty.length} slot(s) that must change something stayed empty (${empty.join(", ")}).` : null };
  const next: Ledger = { ...closedLedger, things: [...closedLedger.things, ...checked.accepted], scopes: [...closedLedger.scopes.filter((row) => row.key !== scope.key), scope], revision: closedLedger.revision + 1 };
  return { ledger: next, accepted: checked.accepted, refused: checked.refused, empty };
}

/** Has this scope been seeded (a level is seeded once; a replayed hook writes nothing)? */
export const seeded = (ledger: Pick<Ledger, "scopes">, scopeKey: string) => ledger.scopes.some((row) => row.key === scopeKey && row.kind !== "spot");
