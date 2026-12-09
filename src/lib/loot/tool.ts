// LOOT_1 Part 3: the DM's loot tool. Every call is checked against the turn's ledger — the ledger as it stood when the
// turn began (read after the claim, `LootBase`), with this turn's earlier accepted loot calls replayed on top (their
// ledger changes are on their receipts as `ops`, so a resumed turn rebuilds the same ledger). Nothing is written to the
// ledger during the turn: after the commit the server saves the replayed ledger (lootSave → the loot store). What the
// player gets is written in the turn itself, through the item and money tools' own paths (the inventory row and the
// «gained» card). A rejected call returns the reason to the model; the turn goes on.
import { ToolReject } from "../gameplay/dm-loop/shadow.ts";
import { narrationNamesPlace } from "../gameplay/dm-loop/town-seed.ts";
import { budgetAt, budgetLine, tierOf, type Rarity } from "./budget.ts";
import { counts, nameKey, tierCounts, thingsAt, type Ledger, type LootThing, type Scope, type Slot } from "./ledger.ts";
import { emptyLootBase, type LootBase } from "./records.ts";
import { parseSeedAnswer } from "./seed.ts";
import type { SlotSpec } from "./slots.ts";
import { checkSeed } from "./validate.ts";

export { LOOT_ACTIONS, LOOT_TOOL } from "./tool-schema.ts";

type Args = Record<string, unknown>;
type Receipt = { call: { name: string; arguments: unknown }; result: { ok: boolean; value?: unknown } };
type ItemResult = { ok: boolean; value?: unknown; player?: string | null; summary?: string; reason?: string };
/** The few things of the turn's shadow state the tool reads. */
export type LootShadow = {
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; name: string; detail?: unknown }[];
    entities: readonly { id: string; name: string; kind?: string; stats?: Record<string, number> | null }[] };
  resolve(value: unknown, families: ("locations" | "entities")[], what: string): { id: string };
  partyIds(): string[];
};
/** The item and money tools' own paths, as the executor hands them over (the card lines come from there). */
export type LootDoors = { item(args: Args): ItemResult; money(args: Args): ItemResult };
export type LootCtx = { loot?: LootBase | null; receipts: readonly Receipt[]; checks: readonly { success: boolean }[]; operationId?: string; playerLine?: string; language?: string };

/** One change of the ledger, carried on the receipt so the save (and a resumed turn) replays it. */
export type LootOp = { key: string; set: Partial<Pick<LootThing, "status" | "itemId" | "holderId" | "told" | "foundTurn" | "woken">> } | { add: LootThing } | { scope: Scope };

const fail = (reason: string, hint: string | null = null): never => { throw new ToolReject(reason, hint); };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function applyOps(ledger: Ledger, ops: readonly LootOp[]): Ledger {
  let things = ledger.things, scopes = ledger.scopes;
  for (const op of ops) {
    if ("add" in op) { if (!things.some((row) => row.key === op.add.key)) things = [...things, op.add]; }
    else if ("scope" in op) scopes = [...scopes.filter((row) => row.key !== op.scope.key), op.scope];
    else things = things.map((row) => (row.key === op.key ? { ...row, ...op.set } : row));
  }
  return things === ledger.things && scopes === ledger.scopes ? ledger : { ...ledger, things, scopes, revision: ledger.revision + 1 };
}
/** The turn's ledger: the base with every accepted loot call of the turn replayed in order. */
export function replayLoot(base: LootBase | null | undefined, receipts: readonly Receipt[]): Ledger {
  let ledger = (base ?? emptyLootBase()).ledger;
  for (const receipt of receipts) {
    if (receipt.call.name !== "loot" || !receipt.result.ok) continue;
    const ops = (receipt.result.value as { ops?: LootOp[] } | undefined)?.ops;
    if (Array.isArray(ops)) ledger = applyOps(ledger, ops);
  }
  return ledger;
}

/** The party's level: the hero's (the first of the party) record, else 1. */
export function partyLevelOf(shadow: Pick<LootShadow, "snapshot" | "partyIds">): number {
  const ids = shadow.partyIds();
  const levels = ids.map((id) => shadow.snapshot.entities.find((row) => row.id === id)?.stats?.level).filter((v): v is number => typeof v === "number" && v > 0);
  return levels.length ? Math.max(1, Math.min(20, Math.round(levels[0]))) : 1;
}
/** Where the party stands, and the place above it (a level's mine, a place's settlement). */
function hereOf(shadow: LootShadow): { here: string | null; parent: string | null } {
  const here = shadow.snapshot.publicState.current_location_id;
  const place = shadow.snapshot.locations.find((row) => row.id === here);
  const parent = (place?.detail as { parentId?: unknown } | undefined)?.parentId;
  return { here, parent: typeof parent === "string" ? parent : null };
}
const atPlace = (thing: LootThing, here: string | null, parent: string | null) => !!here && (thing.where.levelId === here || thing.where.placeId === here || (!!parent && thing.where.placeId === parent && thing.slot === "odd"));

/** The app's rarity word for a thing (the item record's ladder: common · relic · magic · story). */
export function appRarity(thing: Pick<LootThing, "rarity" | "change" | "fragments">): "common" | "relic" | "magic" | "story" {
  if (thing.rarity !== "mundane") return "magic";
  if (thing.change) return "relic";
  return thing.fragments.length ? "story" : "common";
}
const ladderWord = (rarity: LootThing["rarity"], ru: boolean) => (ru
  ? { mundane: "обычная вещь", common: "обычный (5e)", uncommon: "необычный (5e)", rare: "редкий (5e)", "very-rare": "очень редкий (5e)", legendary: "легендарный (5e)" }
  : { mundane: "mundane", common: "common (5e)", uncommon: "uncommon (5e)", rare: "rare (5e)", "very-rare": "very rare (5e)", legendary: "legendary (5e)" })[rarity];
const asleep = (thing: LootThing) => !!thing.opens && !thing.woken;

/** The inventory item a ledger thing becomes (the item tool's create arguments). */
export function itemArgs(thing: LootThing, ownerRef: string, ru: boolean): Args {
  const told = thing.fragments.slice(0, Math.max(1, thing.told));
  const sleeping = thing.opens ? (ru
    ? ` Спит до ${thing.opens.level ? `${thing.opens.level} уровня` : `настройки (${thing.opens.attunement})`}: ${thing.opens.text}`
    : ` Sleeps until ${thing.opens.level ? `level ${thing.opens.level}` : `attunement (${thing.opens.attunement})`}: ${thing.opens.text}`) : "";
  const properties = `${ladderWord(thing.rarity, ru)}.${thing.change?.text ? ` ${thing.change.text}` : ""}${sleeping}`.trim();
  return {
    action: "create", name: thing.name, category: thing.category, description: [thing.line, ...told].filter(Boolean).join(" ").slice(0, 2000), properties: properties.slice(0, 2000),
    rarity: appRarity(thing), ownerRef, quantity: 1, localKey: `loot-${thing.key}`.slice(0, 60),
    ...(thing.change?.bonus && thing.change.bonus.value ? { bonuses: [{ to: thing.change.bonus.to, value: thing.change.bonus.value }] } : {}),
    ...(thing.change?.rule ? { rule: thing.change.rule } : {}),
    ...(thing.opens?.attunement ? { attunement: true } : {}),
  };
}

/** The handler: resolve, act on the turn's ledger, answer the DM; the item and money paths write what the player gets. */
export function lootTool(shadow: LootShadow, args: Args, ctx: LootCtx, doors: LootDoors): { value: Record<string, unknown>; summary: string; player: string | null } {
  if (ctx.loot === undefined) fail("The loot ledger is not available in this turn.");
  const ledger = replayLoot(ctx.loot, ctx.receipts);
  const { here, parent } = hereOf(shadow);
  const ru = ctx.language === "ru";
  const passed = ctx.checks.some((row) => row.success), failed = ctx.checks.length > 0 && !passed;
  const thingOf = (value: unknown): LootThing => {
    const key = str(value);
    const found = ledger.things.find((row) => row.key === key) ?? ledger.things.find((row) => nameKey(row.name) === nameKey(key));
    return found ?? fail(`No thing "${key}" on the ledger.`, "Use a key from the loot lines in your notes.");
  };
  const show = (thing: LootThing, fragment: string | null) => ({ key: thing.key, name: thing.name, line: thing.line, slot: thing.slot, rarity: thing.rarity,
    ...(thing.change ? { change: thing.change.text } : {}), ...(thing.opens ? { sleeps: thing.opens.text, opensAt: thing.opens.level ?? thing.opens.attunement } : {}),
    ...(thing.coins ? { coins: `${thing.coins.amount} ${thing.coins.currency}` } : {}), ...(fragment ? { fragment } : {}),
    ...(thing.scene.length ? { scene: thing.scene.map((row) => `${row.what}: ${row.line}`) } : {}) });
  const turn = ctx.operationId ?? null;
  switch (args.action) {
    case "search": {
      if (!here) fail("The party has no current place.");
      let pool = ledger.things.filter((row) => atPlace(row, here, parent));
      const foe = str(args.foe), node = str(args.node);
      if (foe) {
        let ids = [foe];
        try { ids = [foe, shadow.resolve(foe, ["entities"], "foe").id]; } catch { /* a level's content key */ }
        pool = ledger.things.filter((row) => row.where.foe && (ids.includes(row.where.foe) || nameKey(row.where.label).startsWith(nameKey(foe))));
      } else if (node) pool = pool.filter((row) => row.where.node === node);
      const open = pool.filter((row) => row.status === "seeded");
      if (!open.length) {
        const done = pool.filter((row) => row.status !== "seeded").map((row) => row.name);
        return { value: { action: "search", found: [], said: done.length ? `Found here before: ${done.join(", ")}.` : "The ledger holds nothing here: improvise trimmings, or seed if the story needs a thing.", ops: [] },
          summary: "loot search: nothing seeded here", player: null };
      }
      const ops: LootOp[] = [], found: ReturnType<typeof show>[] = [], stays: string[] = [];
      for (const thing of open) {
        const hidden = thing.slot === "hidden";
        if (hidden && !passed) { stays.push(thing.name); continue; }
        if (failed && thing.slot !== "trimmings" && thing.slot !== "foe") { stays.push(thing.name); continue; }
        const fragment = thing.told === 0 ? thing.fragments[0] ?? null : null;
        ops.push({ key: thing.key, set: { status: "found", foundTurn: turn, told: Math.max(thing.told, fragment ? 1 : 0) } });
        found.push(show(thing, fragment));
      }
      const said = [found.length ? `Found: ${found.map((row) => row.name).join(", ")} — narrate them in things (the line, the material, the mark), the first fragment in one piece; take hands one over.` : "",
        stays.length ? (failed ? `It stays hidden: ${stays.join(", ")} (a second try costs something — time, noise, a tool — or a rival comes for it).`
          : `Something is hidden here (${stays.length}): show the cue, then end the turn on ask_check (Investigation or Perception); search again in the outcome turn.`) : ""].filter(Boolean).join(" ");
      return { value: { action: "search", found, ...(stays.length ? { stays: stays.length } : {}), said, ops }, summary: `loot search: ${found.length} found, ${stays.length} stay`, player: null };
    }
    case "take": {
      const thing = thingOf(args.thing);
      if (thing.status === "taken") fail(`${thing.name} is held already${thing.holderId ? ` by ${shadow.snapshot.entities.find((row) => row.id === thing.holderId)?.name ?? "someone"}` : ""}.`, "A hand-over is item transfer (its card line shows it).");
      if (thing.status === "lost") fail(`${thing.name} is gone.`);
      if (thing.status === "seeded") {
        if (!atPlace(thing, here, parent) && !thing.where.foe) fail(`${thing.name} is not here (${thing.where.label}).`);
        if (thing.slot === "hidden" && !passed) fail(`${thing.name} is hidden: it is found only on a passed check this turn.`, "Show the cue and end the turn on ask_check; search in the outcome turn.");
      }
      const holder = str(args.holderRef) ? shadow.resolve(args.holderRef, ["entities"], "holderRef").id : shadow.partyIds()[0];
      if (!holder) fail("Who takes it? holderRef.");
      const fragment = thing.told === 0 ? thing.fragments[0] ?? null : null;
      const told = Math.max(thing.told, fragment ? 1 : 0);
      let result: ItemResult;
      if (thing.coins) result = doors.money({ action: "grant", currency: thing.coins.currency, amount: thing.coins.amount, toRef: holder, reason: ru ? `найдено: ${thing.name}` : `found: ${thing.name}`, sourceRef: `loot:${thing.key}` });
      else result = doors.item(itemArgs({ ...thing, told }, holder, ru));
      if (!result.ok) fail(result.reason ?? `${thing.name} could not be given.`);
      const itemId = (result.value as { id?: unknown } | undefined)?.id;
      const ops: LootOp[] = [{ key: thing.key, set: { status: "taken", holderId: holder, told, foundTurn: thing.foundTurn ?? turn, ...(typeof itemId === "string" ? { itemId } : {}) } }];
      return { value: { action: "take", taken: show(thing, fragment), holder: shadow.snapshot.entities.find((row) => row.id === holder)?.name ?? holder, ops,
        said: `${thing.name} goes to ${shadow.snapshot.entities.find((row) => row.id === holder)?.name ?? "the holder"}${asleep(thing) ? `; its power sleeps (${thing.opens!.text})` : ""}.` },
        summary: `loot take: ${thing.name}`, player: result.player ?? null };
    }
    case "lore": {
      const thing = thingOf(args.thing);
      if (thing.status === "seeded") fail(`${thing.name} has not been found yet.`);
      const fragment = thing.fragments[thing.told] ?? null;
      if (!fragment) return { value: { action: "lore", thing: thing.name, said: "All of its story that the ledger holds is told; anything more is yours to invent or to leave unknown.", ops: [] }, summary: `loot lore: ${thing.name} (all told)`, player: null };
      const ops: LootOp[] = [{ key: thing.key, set: { told: thing.told + 1 } }];
      let player: string | null = null;
      if (thing.itemId) {
        const known = thing.fragments.slice(0, thing.told + 1);
        const modified = doors.item({ action: "modify", itemRef: thing.itemId, description: [thing.line, ...known].join(" ").slice(0, 2000), reason: ru ? `узнано: ${fragment}`.slice(0, 200) : `learned: ${fragment}`.slice(0, 200) });
        if (modified.ok) player = modified.player ?? null;
      }
      return { value: { action: "lore", thing: thing.name, fragment, left: thing.fragments.length - thing.told - 1, said: "Tell this piece, in one piece; no more.", ops }, summary: `loot lore: ${thing.name}`, player };
    }
    case "wake": {
      const thing = thingOf(args.thing);
      if (!thing.opens) fail(`${thing.name} has nothing sleeping in it.`);
      if (thing.woken) fail(`${thing.name} is awake already.`);
      if (thing.status !== "taken" || !thing.itemId) fail(`${thing.name} is not held by the party.`);
      const level = partyLevelOf(shadow);
      if (thing.opens!.level !== null && level < thing.opens!.level) fail(`${thing.name} opens at level ${thing.opens!.level}; the party is level ${level}.`);
      const result = doors.item({ action: "modify", itemRef: thing.itemId, properties: `${ladderWord(thing.rarity, ru)}.${thing.change?.text ? ` ${thing.change.text}` : ""} ${ru ? "Пробудилось" : "Awake"}: ${thing.opens!.text}`.slice(0, 2000),
        ...(thing.opens!.rule ? { rule: { ...(thing.change?.rule ?? {}), ...thing.opens!.rule } } : {}), reason: (ru ? `пробуждается: ${thing.opens!.text}` : `wakes: ${thing.opens!.text}`).slice(0, 200) });
      if (!result.ok) fail(result.reason ?? `${thing.name} could not change.`);
      return { value: { action: "wake", thing: thing.name, said: `${thing.name} wakes: ${thing.opens!.text}`, ops: [{ key: thing.key, set: { woken: true } }] }, summary: `loot wake: ${thing.name}`, player: result.player ?? null };
    }
    case "seed": {
      if (!here) fail("The party has no current place.");
      const node = str(args.node) || null;
      // the ledger first: what is seeded here and not yet found is laid out before anything new
      const waiting = thingsAt(ledger, { levelId: here, node }).concat(thingsAt(ledger, { placeId: here })).filter((row) => row.status === "seeded");
      if (waiting.length) fail(`The ledger holds ${waiting.length} thing(s) here not yet found (${waiting.map((row) => row.key).join(", ")}): search first.`);
      const rows = Array.isArray(args.things) ? args.things : [];
      if (!rows.length || rows.length > 3) fail("seed takes one to three things.");
      const onLevel = !!node || ledger.scopes.some((row) => row.key === `level:${here}`);
      const where = { levelId: onLevel ? here : null, node, foe: null, placeId: onLevel ? null : here, questRef: null, label: shadow.snapshot.locations.find((row) => row.id === here)?.name ?? "here" };
      const slots: SlotSpec[] = rows.map((row, i) => {
        const slot = (["foe", "hidden", "boss", "quest", "odd", "trimmings"] as Slot[]).includes((row as Args).slot as Slot) ? (row as Args).slot as Slot : "odd";
        return { key: `spot-${i + 1}`, slot, where, why: "on the spot", changing: slot === "hidden" || slot === "boss" || slot === "quest", scene: slot === "hidden" || slot === "odd", foe: null };
      });
      const level = partyLevelOf(shadow);
      const scopeKey = `spot:${here}:${turn ?? ledger.revision}`;
      const answer = parseSeedAnswer(JSON.stringify({ things: rows.map((row, i) => ({ ...(row as Args), slot: `spot-${i + 1}` })) }), slots, { partyLevel: level, source: "spot", scope: scopeKey });
      const checked = checkSeed(answer.things, slots, ledger, level, { playerLine: ctx.playerLine });
      if (checked.refused.length) fail(checked.refused.map((row) => row.reason).join(" "), "Only budget and consistency are checked: fix these and call again; the design is yours.");
      const keys = checked.accepted;
      const scope: Scope = { key: scopeKey, kind: "spot", label: where.label, level, seededAt: turn ?? "", model: null, costUsd: 0, placed: keys.length, closed: null, flag: null };
      return { value: { action: "seed", placed: keys.map((row) => ({ key: row.key, name: row.name, rarity: row.rarity })), said: "Placed here; search or take them as the story finds them.", ops: [...keys.map((row) => ({ add: row })), { scope }] },
        summary: `loot seed: ${keys.length} placed`, player: null };
    }
    default: return fail(`Unknown loot action "${String(args.action)}".`);
  }
}

/** Part 3 item 9: a thing on the ledger that the narration names (every distinctive word of its name) lights as found. */
export function namedOps(ledger: Ledger, narration: string, here: string | null, turn: string | null): LootOp[] {
  if (!narration || !here) return [];
  const names = ledger.things.map((row) => row.name);
  return ledger.things.filter((row) => row.status === "seeded" && row.slot !== "hidden" && (row.where.levelId === here || row.where.placeId === here)
    && narrationNamesPlace(narration, row.name, names.filter((name) => name !== row.name)))
    .map((row) => ({ key: row.key, set: { status: "found" as const, foundTurn: turn } }));
}

/** What afterCommit saves: the ledger the turn read and the ledger after its accepted loot calls and the narration's
 * naming (null: nothing changed, or the ledger was not read). */
export function lootSave(base: LootBase | null | undefined, receipts: readonly Receipt[], narration: string, here: string | null, turn: string | null): { before: LootBase; after: Ledger } | null {
  if (!base) return null;
  const replayed = replayLoot(base, receipts);
  const after = applyOps(replayed, namedOps(replayed, narration, here, turn));
  return after === base.ledger ? null : { before: base, after };
}

/** LOOT_1 Part 3 item 6: the net under the item tool — a thing that changes something comes from the ledger. Once a
 * campaign keeps a ledger (anything seeded), an item created outside the loot tool with a rule, a bonus or the magic
 * rarity is refused with the reason and the tier's budget; trimmings (no change) pass. Null: allowed. */
export function lootGate(args: Args, ctx: { loot?: LootBase | null; lootCall?: boolean; receipts: readonly Receipt[] }, partyLevel: number): string | null {
  if (ctx.lootCall || !ctx.loot || args.action !== "create") return null;
  const ledger = replayLoot(ctx.loot, ctx.receipts);
  if (!ledger.things.length) return null;
  const changing = args.rarity === "magic" || args.rule !== undefined || (Array.isArray(args.bonuses) && args.bonuses.length > 0);
  if (!changing) return null;
  const budget = budgetAt(partyLevel, ledger.pace, tierCounts(ledger, tierOf(partyLevel)));
  return `A thing that changes something comes from the loot ledger: loot take a seeded thing, or loot seed it here within the budget (${budgetLine(budget)}).`;
}

/** The ledger's counts for the report and the DM's line: things found this tier against the table. */
export function foundAgainstTable(ledger: Ledger, partyLevel: number): { rarity: Rarity; found: number; table: number }[] {
  const tier = tierOf(partyLevel), budget = budgetAt(partyLevel, ledger.pace, tierCounts(ledger, tier));
  return budget.rows.filter((row) => row.table > 0).map((row) => ({ rarity: row.rarity, found: row.found, table: row.table }));
}
export { counts };
