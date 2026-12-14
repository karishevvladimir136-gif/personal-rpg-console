// LOOT_1 Part 3: the DM's loot tool. Every call is checked against the turn's ledger — the ledger as it stood when the
// turn began (read after the claim, `LootBase`), with this turn's earlier accepted loot calls replayed on top (their
// ledger changes are on their receipts as `ops`, so a resumed turn rebuilds the same ledger). Nothing is written to the
// ledger during the turn: the server commits the replayed ledger and the turn together. What the
// player gets is written in the turn itself, through the item and money tools' own paths (the inventory row and the
// «gained» card). A rejected call returns the reason to the model; the turn goes on.
import { ToolReject } from "../gameplay/dm-loop/shadow.ts";
import { budgetAt, budgetLine, recordProgress } from "./budget.ts";
import { levelingSourceOfShadow, lootProgress } from "./progress.ts";
import { closeScopes, counts, ledgerCounts, nameKey, openPlaces, placesOf, SLOTS, thingsAt, type Ledger, type LootThing, type Scope, type Slot } from "./ledger.ts";
import { emptyLootBase, type LootBase } from "./records.ts";
import { foeGear, type BlockSource } from "./foe-gear.ts";
import type { Level } from "../live2d/dungeon/level.ts";
import { parseSeedAnswer } from "./seed.ts";
import type { SlotSpec } from "./slots.ts";
import { checkSeed, PROTECTED } from "./validate.ts";
import type { RecordedCheck } from "../gameplay/server-contracts.ts";
import type { DungeonBase } from "../live2d/dungeon/tool.ts";
import { resolvedSearch, searchRoom } from "./search.ts";
import { fallen, bodyThings, type BodyState } from "./bodies.ts";

export { LOOT_ACTIONS, LOOT_TOOL } from "./tool-schema.ts";

type Args = Record<string, unknown>;
type Receipt = { call: { name: string; arguments: unknown }; result: { ok: boolean; value?: unknown } };
type ItemResult = { ok: boolean; value?: unknown; player?: string | null; summary?: string; reason?: string };
/** The few things of the turn's shadow state the tool reads. */
export type LootShadow = {
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; name: string; detail?: unknown }[];
    entities: readonly (BodyState["snapshot"]["entities"][number] & { stats?: Record<string, number> | null })[];
    /** MERGE_ROUND_4 item 2: what a body carries (the executor's shadow has them; a test's stand-in may not). */
    items?: BodyState["snapshot"]["items"] };
  resolve(value: unknown, families: ("locations" | "entities")[], what: string): { id: string };
  partyIds(): string[];
  isPresent?(id: string): boolean;
};
/** The item and money tools' own paths, as the executor hands them over (the card lines come from there). */
export type LootDoors = { item(args: Args): ItemResult; money(args: Args): ItemResult };
export type LootCtx = { loot?: LootBase | null; receipts: readonly Receipt[]; checks: readonly RecordedCheck[]; dungeon?: DungeonBase | null; operationId?: string; playerLine?: string; language?: string };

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
    if (!receipt.result.ok) continue;
    // MERGE_ROUND_4 item 2: a robbery written by hand (item, money) carries its ledger record as `lootOps`
    const ops = receipt.call.name === "loot" ? (receipt.result.value as { ops?: LootOp[] } | undefined)?.ops : (receipt.result.value as { lootOps?: LootOp[] } | undefined)?.lootOps;
    if (Array.isArray(ops)) ledger = applyOps(ledger, ops);
  }
  return ledger;
}

/** The party's level: the hero's (the first of the party) record, else 1. */
export function partyLevelOf(shadow: Pick<LootShadow, "snapshot" | "partyIds">): number {
  return Math.floor(partyProgressOf(shadow));
}
/** Item 2b (ii): the party's progress — the hero's level plus the XP share of the next. MERGE_ROUND_3 seam 1: LEVELING_1's
 * XP ladder where leveling runs (the shadow's record, so a fight's XP earlier in the turn counts); else the record's step. */
export function partyProgressOf(shadow: Pick<LootShadow, "snapshot" | "partyIds">): number {
  return lootProgress(levelingSourceOfShadow(shadow), shadow.snapshot.entities.find((row) => row.id === shadow.partyIds()[0]));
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
  const room = here && (args.action === "search" || args.action === "take") ? searchRoom(ctx, here) : null;
  const inReach = (thing: LootThing) => atPlace(thing, here, parent) &&
    (!room?.onLevel || !thing.where.node || thing.where.node === room.node);
  const checkFor = (node: string | null, foe: string | null) => here ?
    resolvedSearch(ctx, shadow.partyIds(), { here, node, foe }) : null;
  const guardBody = (id: string) => {
    const person = shadow.snapshot.entities.find((row) => row.id === id);
    if (!person || !fallen(person) || shadow.partyIds().includes(id) || shadow.isPresent?.(id) === false)
      fail("Only a fallen non-party character here can be searched.", "For a willing handover, use item or money transfer.");
  };
  const thingOf = (value: unknown): LootThing => {
    const key = str(value);
    const found = ledger.things.find((row) => row.key === key) ?? ledger.things.find((row) => nameKey(row.name) === nameKey(key));
    return found ?? fail(`No thing "${key}" on the ledger.`, "Use a key from the loot lines in your notes.");
  };
  const show = (thing: LootThing, fragment: string | null) => ({ key: thing.key, name: thing.name, line: thing.line, slot: thing.slot, rarity: thing.rarity,
    ...(thing.change ? { change: thing.change.text } : {}), ...(thing.opens ? { sleeps: thing.opens.text, opensAt: thing.opens.level ?? thing.opens.attunement } : {}),
    ...(thing.coins ? { coins: `${thing.coins.amount} ${thing.coins.currency}` } : {}), ...(thing.slot === "shop" && thing.value ? { price: `${thing.value} gp` } : {}), ...(fragment ? { fragment } : {}),
    ...(thing.scene.length ? { scene: thing.scene.map((row) => `${row.what}: ${row.line}`) } : {}) });
  const turn = ctx.operationId ?? null;
  switch (args.action) {
    case "search": {
      if (!here) fail("The party has no current place.");
      let pool = ledger.things.filter(inReach);
      const foe = str(args.foe), node = str(args.node) || room?.node || null;
      if (room?.onLevel && node !== room.node) fail("The party is not in that room.");
      const check = checkFor(node, foe || null);
      const failed = check?.success === false;
      let body: LootThing[] = [];
      if (foe) {
        let ids = [foe];
        try { ids = [foe, shadow.resolve(foe, ["entities"], "foe").id]; } catch { /* a level's content key */ }
        pool = ledger.things.filter((row) => row.where.foe && (ids.includes(row.where.foe) || nameKey(row.where.label) === nameKey(foe))
          && (inReach(row) || (!row.where.levelId && !row.where.placeId && row.scope === `body:${row.where.foe}`)));
        // MERGE_ROUND_4 item 2: a person's body carries what they hold — laid out as found things the first time it is searched
        const person = ids.length > 1 ? ids[1] : null;
        if (person) guardBody(person);
        if (person && shadow.snapshot.items) body = bodyThings({ snapshot: { entities: shadow.snapshot.entities, items: shadow.snapshot.items }, partyIds: () => shadow.partyIds() }, person, pool, turn).map((row) => ({ ...row, where: { ...row.where, placeId: here, node } }));
      } else if (node) pool = pool.filter((row) => row.where.node === node);
      // a foe's thing is on the body: a search of the room names the body; the body's own search (foe) lays it out
      const seeded = pool.filter((row) => row.status === "seeded");
      const open = foe ? seeded : seeded.filter((row) => !row.where.foe);
      const bodies = foe ? [] : seeded.filter((row) => row.where.foe);
      const onBody = bodies.length ? ` On the bodies here: ${[...new Set(bodies.map((row) => row.where.label))].join(", ")} — search each with foe (${[...new Set(bodies.map((row) => row.where.foe))].join(", ")}).` : "";
      // 2b (i): a boss's or a hidden place's slot here left empty by the seeding is owed — the DM seeds it now
      const owed = foe ? [] : ledger.scopes.filter((row) => !row.closed && (row.placeId === here)).flatMap((row) => row.owedSlots).filter((row) => !node || row.node === node);
      const owing = owed.length ? ` Owed here: ${owed.map((row) => `the ${row.slot} slot at ${row.label}`).join(", ")} — loot seed it (slot ${owed[0].slot}${owed[0].node ? `, node ${owed[0].node}` : ""}) with a thing that changes something; the server sets its rarity.` : "";
      if (body.length) {
        const ops: LootOp[] = body.map((row) => ({ add: row }));
        const onIt = [...body, ...pool.filter((row) => row.status === "found")];
        const taken = pool.filter((row) => row.status === "taken").map((row) => row.name);
        return { value: { action: "search", found: onIt.map((row) => show(row, null)), said: `On the body: ${onIt.map((row) => `${row.name} (${row.key})`).join(", ")} — narrate them in things; loot take hands one over.${taken.length ? ` Taken from it before: ${taken.join(", ")}.` : ""}`, ops },
          summary: `loot search: ${onIt.length} on the body`, player: null };
      }
      if (!open.length) {
        const done = pool.filter((row) => row.status !== "seeded").map((row) => row.name);
        return { value: { action: "search", found: [], said: `${done.length ? `Found here before: ${done.join(", ")}.` : bodies.length ? "Nothing else lies loose here." : "The ledger holds nothing here: improvise trimmings, or seed if the story needs a thing."}${owing}${onBody}`, ops: [] },
          summary: "loot search: nothing seeded here", player: null };
      }
      const ops: LootOp[] = [], found: ReturnType<typeof show>[] = [], stays: string[] = [];
      for (const thing of open) {
        const hidden = thing.slot === "hidden";
        if (hidden && (!check?.success || (thing.where.node && thing.where.node !== node))) { stays.push(thing.name); continue; }
        if (failed && thing.slot !== "trimmings" && thing.slot !== "foe") { stays.push(thing.name); continue; }
        const fragment = thing.told === 0 ? thing.fragments[0] ?? null : null;
        ops.push({ key: thing.key, set: { status: "found", foundTurn: turn, told: Math.max(thing.told, fragment ? 1 : 0) } });
        found.push(show(thing, fragment));
      }
      const said = [found.length ? `Found: ${found.map((row) => row.name).join(", ")} — narrate them in things (the line, the material, the mark), the first fragment in one piece; take hands one over.` : "", owing.trim(), onBody.trim(),
        stays.length ? (failed ? `It stays hidden: ${stays.join(", ")} (a second try costs something — time, noise, a tool — or a rival comes for it).`
          : `Something is hidden here (${stays.length}): show the cue, then end the turn on ask_check (Investigation or Perception); search again in the outcome turn.`) : ""].filter(Boolean).join(" ");
      return { value: { action: "search", found, ...(check ? { checkId: check.id } : {}), ...(stays.length ? { stays: stays.length } : {}), said, ops }, summary: `loot search: ${found.length} found, ${stays.length} stay`, player: null };
    }
    case "take": {
      const thing = thingOf(args.thing);
      if (thing.status === "taken") fail(`${thing.name} is held already${thing.holderId ? ` by ${shadow.snapshot.entities.find((row) => row.id === thing.holderId)?.name ?? "someone"}` : ""}.`, "A hand-over is item transfer (its card line shows it).");
      if (thing.status === "lost") fail(`${thing.name} is gone.`);
      const bodyId = thing.where.foe;
      if (bodyId && (thing.scope === `body:${bodyId}` || shadow.snapshot.entities.some((row) => row.id === bodyId))) guardBody(bodyId);
      const legacyBody = bodyId && thing.scope === `body:${bodyId}` && !thing.where.placeId && !thing.where.levelId;
      if (!inReach(thing) && !legacyBody) fail(`${thing.name} is not here (${thing.where.label}).`);
      if (thing.status === "seeded") {
        const check = checkFor(thing.where.node ?? room?.node ?? null, bodyId);
        if (thing.slot === "hidden" && !check?.success)
          fail(`${thing.name} is hidden: it is found only on a passed check this turn.`, "Show the cue and end the turn on ask_check; search in the outcome turn.");
        if (check?.success === false && thing.slot !== "trimmings" && thing.slot !== "foe")
          fail("The search failed. A direct take cannot find what the search missed.");
      }
      const holder = str(args.holderRef) ? shadow.resolve(args.holderRef, ["entities"], "holderRef").id : shadow.partyIds()[0];
      if (!holder) fail("Who takes it? holderRef.");
      const fragment = thing.told === 0 ? thing.fragments[0] ?? null : null;
      const told = Math.max(thing.told, fragment ? 1 : 0);
      let result: ItemResult;
      // item 2a, merchants: a shop's thing is bought — its price is paid in the same call (refused: not enough coin)
      let paid: ItemResult | null = null;
      if (thing.slot === "shop") {
        if (!thing.value) fail(`${thing.name} has no price on the ledger.`);
        paid = doors.money({ action: "spend", currency: "gp", amount: thing.value, fromRef: holder, reason: ru ? `куплено: ${thing.name}` : `bought: ${thing.name}` });
        if (!paid.ok) fail(paid.reason ?? `${thing.name} costs ${thing.value} gp.`, "Haggle, trade or leave it on the shelf.");
      }
      // MERGE_ROUND_4 item 2: a body's own thing changes hands (the record it is), never a new one
      const fromBody = thing.where.foe && thing.holderId === thing.where.foe && !shadow.partyIds().includes(thing.holderId) ? thing.holderId : null;
      if (fromBody && thing.itemId && !shadow.snapshot.items?.some((row) => row.id === thing.itemId && row.owner_entity_id === fromBody && row.quantity > 0))
        fail("That item is no longer on this body.");
      if (fromBody && thing.coins) result = doors.money({ action: "transfer", currency: thing.coins.currency, amount: thing.coins.amount, fromRef: fromBody, toRef: holder, reason: ru ? `с тела: ${thing.where.label}` : `off the body: ${thing.where.label}` });
      else if (fromBody && thing.itemId) result = doors.item({ action: "transfer", itemRef: thing.itemId, ownerRef: holder });
      else if (thing.coins) result = doors.money({ action: "grant", currency: thing.coins.currency, amount: thing.coins.amount, toRef: holder, reason: ru ? `найдено: ${thing.name}` : `found: ${thing.name}`, sourceRef: `loot:${thing.key}` });
      else result = doors.item(itemArgs({ ...thing, told }, holder, ru));
      if (!result.ok) fail(result.reason ?? `${thing.name} could not be given.`);
      const itemId = fromBody ? thing.itemId : (result.value as { id?: unknown } | undefined)?.id;
      const ops: LootOp[] = [{ key: thing.key, set: { status: "taken", holderId: holder, told, foundTurn: thing.foundTurn ?? turn, ...(typeof itemId === "string" ? { itemId } : {}) } }];
      return { value: { action: "take", taken: show(thing, fragment), ...(fromBody ? { fromBody, thing: thing.name } : {}), holder: shadow.snapshot.entities.find((row) => row.id === holder)?.name ?? holder, ops,
        said: `${thing.name} goes to ${shadow.snapshot.entities.find((row) => row.id === holder)?.name ?? "the holder"}${asleep(thing) ? `; its power sleeps (${thing.opens!.text})` : ""}.` },
        summary: `loot take: ${thing.name}${paid ? ` (bought, ${thing.value} gp)` : ""}`, player: [paid?.player, result.player].filter(Boolean).join("\n") || null };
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
        ...(thing.opens!.rule ? { rule: { ...(thing.change?.rule ?? {}), ...thing.opens!.rule } } : {}),
        ...(thing.opens!.bonus ? { bonuses: [...(thing.change?.bonus ? [thing.change.bonus] : []), thing.opens!.bonus] } : {}), reason: (ru ? `пробуждается: ${thing.opens!.text}` : `wakes: ${thing.opens!.text}`).slice(0, 200) });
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
        const slot = (SLOTS as readonly string[]).includes(String((row as Args).slot)) ? (row as Args).slot as Slot : "odd";
        return { key: `spot-${i + 1}`, slot, where, why: "on the spot", changing: slot === "hidden" || slot === "boss" || slot === "quest", scene: slot === "hidden" || slot === "odd", foe: null };
      });
      const progress = partyProgressOf(shadow), level = Math.floor(progress);
      const scopeKey = `spot:${here}:${turn ?? ledger.revision}`;
      const answer = parseSeedAnswer(JSON.stringify({ things: rows.map((row, i) => ({ ...(row as Args), slot: `spot-${i + 1}` })) }), slots, { partyLevel: level, source: "spot", scope: scopeKey });
      // on the spot: refused above the owed budget (Part 3 item 6) — unless it fills a boss's or a hidden place's slot
      const checked = checkSeed(answer.things, slots, ledger, progress, { playerLine: ctx.playerLine, source: "spot" });
      if (checked.refused.length) fail(checked.refused.map((row) => row.reason).join(" "), "Only budget and consistency are checked: fix these and call again; the design is yours.");
      const keys = checked.accepted;
      const scope: Scope = { key: scopeKey, kind: "spot", label: where.label, level, seededAt: turn ?? "", model: null, costUsd: 0, placeId: here, placed: keys.length, closed: null, flag: null, owedSlots: [] };
      // an owed slot filled here is no longer owed
      const filled = new Set(keys.filter((row) => PROTECTED.has(row.slot)).map((row) => `${row.slot}|${row.where.node ?? ""}`));
      const settled = ledger.scopes.filter((row) => !row.closed && row.placeId === here && row.owedSlots.some((slot) => filled.has(`${slot.slot}|${slot.node ?? ""}`) || (!slot.node && [...filled].some((key) => key.startsWith(`${slot.slot}|`)))))
        .map((row) => ({ ...row, owedSlots: row.owedSlots.filter((slot) => !(filled.has(`${slot.slot}|${slot.node ?? ""}`) || (!slot.node && [...filled].some((key) => key.startsWith(`${slot.slot}|`))))) }));
      return { value: { action: "seed", placed: keys.map((row) => ({ key: row.key, name: row.name, rarity: row.rarity, ...(row.adjusted ? { adjusted: row.adjusted } : {}) })), said: "Placed here; search or take them as the story finds them.",
        ops: [...keys.map((row) => ({ add: row })), { scope }, ...settled.map((row) => ({ scope: row }))] },
        summary: `loot seed: ${keys.length} placed`, player: null };
    }
    default: return fail(`Unknown loot action "${String(args.action)}".`);
  }
}

const escapeText = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A word of a thing's name as the narration may say it: a Russian word by its stem (cases change the ending, a vowel
 * may drop: Камень → камнем); any other word whole, a plural or a possessive allowed. */
const wordPattern = (word: string) => /\p{Script=Cyrillic}/u.test(word)
  ? `${escapeText(word.length >= 6 ? word.slice(0, -3) : word.length >= 4 ? word.slice(0, -1) : word)}\\p{L}*`
  : `${escapeText(word)}(?:['’]s|s['’]?|es|['’])?`;
/** Whether the narration names a thing: the words of its name in a row, in order (an ending may change: a plural, a
 * possessive, a Russian case), its leading article and anything after a dash left out; every capitalised word of the
 * name but the first (sentence case: «Камень удачи Тобина») capitalised in the narration too; a one-word name only as a
 * name (capitalised, not a sentence's first word: «Crossbow bolts litter the floor» names nothing).
 * Stricter than the town seed's place rule: «The Scavengers' Take» is not named by «scavengers» and «takes» apart. */
export function narrationNamesThing(narration: string, name: string): boolean {
  const core = name.split(/\s+[—–]\s+/u)[0]!.replace(/^(the|a|an)\s+/iu, "");
  const words = core.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length || (words.length === 1 && !/^\p{Lu}/u.test(words[0]!))) return false;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${words.map((word) => `(${wordPattern(word)})`).join("[^\\p{L}\\p{N}]{1,3}")}(?![\\p{L}\\p{N}])`, "giu");
  for (const match of narration.matchAll(pattern)) {
    const said = match.slice(1);
    if (words.length === 1 && /(^|[.!?…:\n])[\s«»"“”„'‘’()\[\]—–-]*$/u.test(narration.slice(0, match.index!))) continue;
    if (words.every((word, i) => (i === 0 && words.length > 1) || !/^\p{Lu}/u.test(word) || /^\p{Lu}/u.test(said[i]!))) return true;
  }
  return false;
}

/** Part 3 item 9: a thing on the ledger that the narration names (narrationNamesThing) lights as found. */
export function namedOps(ledger: Ledger, narration: string, here: string | null, turn: string | null): LootOp[] {
  if (!narration || !here) return [];
  return ledger.things.filter((row) => row.status === "seeded" && row.slot !== "hidden" && (row.where.levelId === here || row.where.placeId === here)
    && narrationNamesThing(narration, row.name))
    .map((row) => ({ key: row.key, set: { status: "found" as const, foundTurn: turn } }));
}

/** What the turn commits: the ledger the turn read and the ledger after its accepted loot calls, the narration's naming,
 * the gear of the foes the turn laid (`levels`: the dungeon's levels after the turn; foe-gear.ts), and the places the
 * party has left closed (their unfound things stop holding the budget; null: nothing changed, or the ledger was not read). */
export function lootSave(base: LootBase | null | undefined, receipts: readonly Receipt[], narration: string,
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; detail?: unknown }[]; entities?: readonly { kind?: string; stats?: Record<string, unknown> | null; character_sheet?: unknown }[] },
  turn: string | null, levels: readonly Level[] = [], blocks: BlockSource | null = null): { before: LootBase; after: Ledger } | null {
  if (!base) return null;
  const here = snapshot.publicState.current_location_id;
  const replayed = replayLoot(base, receipts);
  const level = Math.max(1, Math.min(20, Math.floor(recordProgress(snapshot.entities?.find((row) => row.kind === "player")))));
  const geared = levels.length ? foeGear(replayed, levels, level, blocks) ?? replayed : replayed;
  const named = applyOps(geared, namedOps(geared, narration, here, turn));
  const after = here ? closeScopes(named, openPlaces(placesOf(snapshot.locations), here), turn ?? "") : named;
  return after === base.ledger ? null : { before: base, after };
}

/** LOOT_1 Part 3 item 6: the net under the item tool — a thing that changes something comes from the ledger. Once a
 * campaign keeps a ledger (anything seeded), an item created outside the loot tool with a rule, a bonus or the magic
 * rarity is refused with the reason and the tier's budget; trimmings (no change) pass. Null: allowed. */
export function lootGate(args: Args, ctx: { loot?: LootBase | null; lootCall?: boolean; receipts: readonly Receipt[] }, progress: number): string | null {
  if (ctx.lootCall || !ctx.loot || args.action !== "create") return null;
  const ledger = replayLoot(ctx.loot, ctx.receipts);
  if (!ledger.things.length) return null;
  const changing = args.rarity === "magic" || args.rule !== undefined || (Array.isArray(args.bonuses) && args.bonuses.length > 0);
  if (!changing) return null;
  const budget = budgetAt(progress, ledger.pace, ledgerCounts(ledger));
  return `A thing that changes something comes from the loot ledger: loot take a seeded thing, or loot seed it here within the budget (${budgetLine(budget)}).`;
}

export { counts };
