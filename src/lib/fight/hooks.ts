// FIGHT_FEEL_1: the fight's hooks into the DM loop — one wrapper around the calls that touch a fight (`combat`, `roll`,
// `resource`, `rest`), named in execute.ts's dispatch, nowhere else. The wrapper reads the battlefield before and after
// the call the existing code makes, and adds the stage's layer on top:
//   • combat start — each foe's contour line, its want, target rule and breaking point (stat-block.ts, contour.ts), the
//     budget against the band (band.ts, the seam LEVELING_1 fills), the roles report, the boss's checks, and the plan,
//     objective, clocks and reinforcements the DM gave — kept in the fight's private note (state.ts), told to the DM;
//   • every call — morale by event (morale.ts), the scavenger who loots instead of pursuing, the want that knocks out,
//     the killing blow and a death that end the turn, a party wipe and the Saves / Heroic offer;
//   • next_turn — the clocks and the terrain advance, reinforcements arrive, a villain action falls due, the plan's next
//     step, the acting foe's target (targets.ts);
//   • the new combat actions `telegraph` and `plan`.
// Every public write goes through the existing combat tool (condition, log, intent, place, feature); everything else is
// the private note. Tactical defaults may be overruled. An objective win requires a recorded, met objective. Budget checks
// retain LEVELING_1's deliberate override.
import { ToolReject, type ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { refuse } from "../gameplay/dm-loop/player-agency.ts";
import type { DmLoopReceipt, DmLoopReceiptResult } from "../gameplay/dm-loop/contracts.ts";
import type { JsonObject } from "../gameplay/contracts.ts";
import { parseCombatant, parseField, parsePlacement, type Field, type Placement } from "../live2d/battle/contracts.ts";
import { sight } from "../live2d/battle/geometry.ts";
import { currentSettlement } from "../gameplay/dm-loop/town-detail.ts";
import { budgetDefault, checkBudget, fightBand, type Difficulty, type FightKind } from "./band.ts";
import { contourLine, contourOf, rolesReport, wantFromWords, type Contour, type Lang } from "./contour.ts";
import { EVENT_WORD, RESPONSE_PLAYER, RESPONSE_WORD, rollMorale } from "./morale.ts";
import { fightKey, newFightState, parseFightState, serializeFightState, storedFights, type FightState, type FoeState, type MoraleEvent } from "./state.ts";
import { crText, foeBlock, hasTrait, hpRowFloor, WANTS, type Want } from "./stat-block.ts";
import { storyWeapons, weaponFamilies, weaponLine, weaponName } from "./story-weapons.ts";
import { suggestTarget, targetText, type PartyTarget } from "./targets.ts";
import { fightOptions } from "./options.ts";
import { levelingBandInputOf } from "../leveling/fight.ts";
import { turnedByAttack } from "./turned.ts";

export const FIGHT_TOOLS: ReadonlySet<string> = new Set(["combat", "roll", "resource", "rest"]);
export type FightContext = { language: string; operationId: string; random: (min: number, max: number) => number; receipts: readonly DmLoopReceipt[];
  dungeonLocations?: readonly string[] };
type Args = Record<string, unknown>;
type Runner = (args: Args) => DmLoopReceiptResult;

/** A marker the refusals carry, so a second attempt in the same turn goes through (the DM overrules by insisting). */
const ONCE = "[fight]";
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max = 240) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) ? v : null);

// --- the battlefield as the hooks read it ----------------------------------------------------------------------------
type Seen = { pid: string; entityId: string | null; name: string; side: string; hp: number | null; max: number | null; conditions: string[]; placement: Placement;
  reaction: boolean; withdrawn: boolean; deathFails: number };
type View = { encounterId: string; round: number; field: Field; fighters: Seen[] };
const DOWN = /dead|unconscious|dying|мертв|мёртв|без сознания|при смерти/iu;
const OUT = /fled|surrendered|бежал|сдался/iu;

function viewOf(shadow: ShadowState): View | null {
  const active = shadow.runtime.encounters.find((row) => row.status === "active");
  if (!active) return null;
  const party = new Set(shadow.partyIds());
  const fighters = shadow.runtime.participants.filter((row) => row.encounter_id === active.id).sort((a, b) => a.turn_order - b.turn_order).map((row): Seen => {
    const c = parseCombatant(row.public_resources, { side: row.entity_id && party.has(row.entity_id) ? "party" : "foe" });
    const entity = row.entity_id ? shadow.entity(row.entity_id) : undefined;
    const partyRow = c.side === "party";
    return { pid: row.id, entityId: row.entity_id, name: row.public_name, side: c.side,
      hp: partyRow ? entity?.hp ?? null : c.hp?.current ?? entity?.hp ?? null, max: partyRow ? entity?.max_hp ?? null : c.hp?.max ?? entity?.max_hp ?? null,
      conditions: [...c.conditions], placement: parsePlacement(row.public_position), reaction: c.economy.reaction, withdrawn: c.withdrawn,
      deathFails: c.deathSaves?.fail ?? 0 };
  });
  return { encounterId: active.id, round: active.round, field: parseField((active as { public_field?: unknown }).public_field), fighters };
}
const isDown = (row: Seen) => row.conditions.some((c) => DOWN.test(c)) || (row.hp !== null && row.hp <= 0) || row.deathFails >= 3;
const isDead = (row: Seen) => row.conditions.some((c) => /^dead$|мертв|мёртв/iu.test(c)) || row.deathFails >= 3;
const isOut = (row: Seen) => row.withdrawn || row.conditions.some((c) => OUT.test(c));

// --- the private note --------------------------------------------------------------------------------------------------
export function readFight(shadow: ShadowState, encounterId: string): FightState | null {
  return parseFightState(shadow.privateValue("npc", fightKey(encounterId)));
}
/** One patch per turn for the fight's note, however many calls write it (the commit keeps at most 40 private patches). */
function saveFight(shadow: ShadowState, state: FightState) {
  const key = fightKey(state.encounterId), value = serializeFightState(state);
  const at = shadow.privatePatches.findIndex((patch) => patch.kind === "npc" && patch.key === key && patch.operation === "set");
  if (at < 0) { shadow.setPrivate("npc", key, value); return; }
  shadow.privatePatches[at] = { ...shadow.privatePatches[at], value };
  const bucket = shadow.source.privateState.npc;
  if (isRecord(bucket)) bucket[key] = value;
}

const refId = (shadow: ShadowState, value: unknown): string | null => {
  if (value === undefined || value === null || value === "") return null;
  try { return shadow.resolve(value, ["entities"], "ref").id; } catch { return null; }
};
const refusedBefore = (ctx: FightContext, tag: string) => ctx.receipts.some((row) => !row.result.ok && row.result.reason.includes(`${ONCE}${tag}`));
const lang = (ctx: FightContext): Lang => (ctx.language === "ru" ? "ru" : "en");

function modelWords(shadow: ShadowState, entityId: string): string[] {
  const raw = shadow.privateValue("npc", `character_${entityId}`);
  if (typeof raw !== "string") return [];
  try {
    const model = JSON.parse(raw) as { identity?: { wants?: unknown }; current?: { goal?: unknown } };
    return [...(Array.isArray(model.identity?.wants) ? model.identity!.wants as unknown[] : []), model.current?.goal].filter((t): t is string => typeof t === "string").slice(0, 4);
  } catch { return []; }
}
const contourFor = (foe: FoeState): Contour => contourOf(foe.block, foe.modelWords);
function newFoe(shadow: ShadowState, id: string, name: string, block: FoeState["block"], down: boolean): FoeState {
  return { id, name, block, modelWords: modelWords(shadow, id), hitBy: null, took: 0, down, broken: null, telegraph: null, morale: [], vaAnnounced: [], vaUsed: [], looted: [], robbed: [], outright: false };
}
/** MERGE_ROUND_4 items 3 and 5 (CHAOS_RUN_1): a foe who comes into the fight after its start — a bystander drawn in (the
 * lumper Orla called), a companion who turned on the hero — joins the fight's foes with a contour from their block, so
 * morale, the killing blow and the counts see them (before, only the foes at combat start and arriving reinforcements). */
function joinFoes(shadow: ShadowState, state: FightState, view: View, struck: string | null = null) {
  // a bystander the party just struck (the lumper the hero cut on the chandlery step) is in the fight's count too
  for (const fighter of view.fighters.filter((row) => (row.side === "foe" || (row.side === "other" && row.entityId === struck)) && row.entityId && !state.foes.some((foe) => foe.id === row.entityId))) {
    const entity = shadow.entity(fighter.entityId!);
    const text = shadow.privateValue("npc", `statblock_${fighter.entityId}`);
    state.foes.push(newFoe(shadow, fighter.entityId!, fighter.name, foeBlock({ name: fighter.name, entity: entity ?? null, statblockText: typeof text === "string" ? text : null }), isDown(fighter)));
  }
}
/** The damage this call dealt to `targetId`, when the call says it (a roll's damage, an attack's total, an hp change). */
function damageDealt(shadow: ShadowState, call: { name: string }, args: Args, result: DmLoopReceiptResult): { targetId: string | null; amount: number } | null {
  const value = result.ok && isRecord(result.value) ? result.value : {};
  if (call.name === "roll") {
    const damage = isRecord(value.damage) ? value.damage : null;
    return damage && typeof damage.total === "number" ? { targetId: refId(shadow, args.targetRef) ?? refId(shadow, args.actorRef), amount: damage.total } : null;
  }
  if (call.name === "combat" && args.action === "attack" && typeof value.totalDamage === "number") return { targetId: refId(shadow, args.targetRef), amount: value.totalDamage };
  if (call.name === "combat" && args.action === "hp" && typeof args.delta === "number" && args.delta < 0) return { targetId: refId(shadow, args.actorRef), amount: -args.delta };
  if (call.name === "resource" && String(args.resource).toLowerCase() === "hp" && typeof args.delta === "number" && args.delta < 0) return { targetId: refId(shadow, args.actorRef), amount: -args.delta };
  return null;
}

function partyTargets(shadow: ShadowState, view: View): PartyTarget[] {
  return view.fighters.filter((row) => row.side === "party" && !isOut(row) && row.entityId).map((row) => {
    const entity = shadow.entity(row.entityId!);
    const sheet = entity?.character_sheet && typeof entity.character_sheet === "object" ? entity.character_sheet as Record<string, unknown> : null;
    const spells = Array.isArray(sheet?.spells) && (sheet!.spells as unknown[]).length > 0;
    const role = typeof sheet?.role === "string" ? sheet.role : "";
    const caster = spells || /wizard|sorcer|warlock|cleric|druid|bard|волшеб|чароде|колдун|жрец|друид|бард/iu.test(role);
    const light = shadow.snapshot.items.some((item) => item.equipped_entity_id === row.entityId && item.quantity > 0 && /torch|lantern|lamp|факел|фонар|лампа/iu.test(item.name));
    return { id: row.entityId!, name: row.name, placement: row.placement, hp: row.hp, max: row.max, down: isDown(row), caster, light };
  });
}

// --- start -------------------------------------------------------------------------------------------------------------
/** LEVELING_1's check, as `combat start`'s receipt carries it (execute.ts): the fight's one rating when leveling ran it. */
type LevelingCheck = { xp: number; counted: number; rating: "low" | "moderate" | "high" | "deadly"; bandLevel: number; partySize: number; low: number; moderate: number; high: number; deliberate?: boolean };
function levelingCheckOf(value: unknown): LevelingCheck | null {
  const budget = isRecord(value) ? value.budget : null;
  return isRecord(budget) && typeof budget.xp === "number" && typeof budget.rating === "string" && typeof budget.counted === "number" && budget.counted > 0 ? budget as unknown as LevelingCheck : null;
}
/** LEVELING_1's check in the fight's own words (the fight block's line and the default it aims at): the same numbers, the
 * same rating — «deadly» is the fight's «above high». */
function fromLeveling(check: LevelingCheck, kind: FightKind, l: Lang): { xp: number; budget: { high: number }; difficulty: Difficulty | "above high"; aimed: Difficulty; deadly: boolean; bossTooLow: boolean; line: string } {
  const ru = l === "ru";
  const difficulty = check.rating === "deadly" ? "above high" : check.rating;
  const aimed = budgetDefault(kind);
  const word = (d: string) => (ru ? { low: "Low", moderate: "Moderate", high: "High", "above high": "выше High" }[d] ?? d : d);
  const line = ru
    ? `бюджет (уровни): ${check.xp} XP, полоса места ${check.bandLevel} на ${check.partySize} — Low ${check.low} / Moderate ${check.moderate} / High ${check.high}: ${word(difficulty)}${check.deliberate ? ", намеренно" : ""}; по умолчанию — ${word(aimed)}`
    : `budget (leveling): ${check.xp} XP, the place's band ${check.bandLevel} for ${check.partySize} — Low ${check.low} / Moderate ${check.moderate} / High ${check.high}: ${difficulty}${check.deliberate ? ", deliberate" : ""}; the default for a ${kind} is ${aimed}`;
  return { xp: check.xp, budget: { high: check.high }, difficulty, aimed, deadly: check.rating === "deadly", bossTooLow: kind === "boss" && check.rating === "low", line };
}
function onStart(shadow: ShadowState, args: Args, ctx: FightContext, view: View, combat: Runner, startValue: unknown = null): { lines: string[]; value: JsonObject } {
  const l = lang(ctx), ru = l === "ru";
  const kind: FightKind = args.fightKind === "set-piece" || args.fightKind === "boss" ? args.fightKind : "road";
  const state = newFightState({ encounterId: view.encounterId, op: ctx.operationId, round: view.round, kind });
  state.deliberate = args.deliberate === true;
  state.rolesKept = args.rolesKept === true;
  // MERGE_ROUND_4 item 4: the fight keeps its own clock, 6 seconds a round, from the world minute it began at.
  state.clock = { startMinutes: shadow.worldMinutes, seconds: 0 };
  // item 3: a fight this turn's hero attack opened counts as the hero's act in this round
  if (ctx.receipts.some((row) => row.result.ok && ((row.call.name === "roll" && (row.call.arguments as Args).kind === "attack") || (row.call.name === "combat" && (row.call.arguments as Args).action === "attack"))
    && refId(shadow, (row.call.arguments as Args).actorRef) === shadow.hero().id)) state.heroActed = { op: ctx.operationId, round: view.round };
  const rows = new Map(((args.hp as Record<string, unknown>[] | undefined) ?? []).flatMap((row) => { const id = refId(shadow, row.actorRef); return id ? [[id, row] as const] : []; }));
  for (const fighter of view.fighters.filter((row) => row.side === "foe" && row.entityId)) {
    const entity = shadow.entity(fighter.entityId!);
    const text = shadow.privateValue("npc", `statblock_${fighter.entityId}`);
    const block = foeBlock({ name: fighter.name, row: rows.get(fighter.entityId!) ?? null, entity: entity ?? null, statblockText: typeof text === "string" ? text : null });
    state.foes.push(newFoe(shadow, fighter.entityId!, fighter.name, block, isDown(fighter)));
  }
  if (state.foes.some((foe) => foe.block.boss) && kind !== "boss" && args.fightKind === undefined) state.kind = "boss";
  // the objective, the plan, the clocks, the reinforcements (all the DM's)
  if (isRecord(args.objective) && str(args.objective.text)) state.objective = { text: str(args.objective.text, 200), rounds: int(args.objective.rounds), status: "open", round: null };
  state.plan = ((args.plan as unknown[] | undefined) ?? []).map((text) => ({ text: str(text, 200), status: "open" as const, reason: null })).filter((step) => step.text).slice(0, 5);
  addClocks(state, args.clocks);
  addReinforcements(shadow, state, args.reinforcements, view.round);
  // the band and the budget (LEVELING_1's seam, filled in MERGE_ROUND_3: one check, one rating, one refusal, one deliberate).
  // Where leveling rated the fight inside combat start (its receipt carries the check), that rating is the fight's and the
  // refusal has already been made there; only where it did not (another system, or no foe with a CR on its hp row) does
  // this hook rate the fight itself, against the same fightBand().
  const partyEntities = shadow.partyIds().map((id) => shadow.entity(id)).filter((row): row is NonNullable<typeof row> => !!row);
  const here = shadow.snapshot.publicState.current_location_id;
  const leveled = levelingCheckOf(startValue);
  const band = fightBand({ party: partyEntities, placeId: here, onDungeonLevel: !!here && (ctx.dungeonLocations ?? []).includes(here), settlement: !!currentSettlement(shadow.snapshot),
    leveling: levelingBandInputOf(shadow, ctx.operationId) });
  const budget = leveled ? fromLeveling(leveled, state.kind, l) : checkBudget(band, state.foes.map((foe) => ({ name: foe.name, xp: foe.block.xp, cr: foe.block.cr })), state.kind, l);
  state.budget = { line: budget.line, difficulty: budget.difficulty, aimed: budget.aimed };
  if (!leveled && budget.deadly && !state.deliberate)
    throw new ToolReject(ru ? `Этот бой смертелен сверх множителя: ${budget.xp} XP против High полосы ${budget.budget.high} × ${band.deadlyFactor} (полоса ${band.level}, ${band.source}).`
      : `This fight is deadly beyond the factor: ${budget.xp} XP against the band's High ${budget.budget.high} × ${band.deadlyFactor} (band ${band.level}, ${band.source}).`,
      ru ? "Сделай его меньше — или оставь, сказав об этом: combat start с deliberate: true (место предупреждает заранее; решает игрок)."
        : "Build it smaller, or keep it by saying so: combat start with deliberate: true (the place foreshadows it; the player decides).");
  const chosen = defaultBoss(shadow, state, rows, budget.difficulty);
  const planDefaulted = !!chosen && !state.plan.length;
  if (chosen) {
    chosen.block.boss = true;
    chosen.block.villainActions = [...DEFAULT_VA[l]];
    state.defaultBoss = chosen.id;
    if (planDefaulted) state.plan = DEFAULT_PLAN[l].map((text) => ({ text, status: "open" as const, reason: null }));
    if (args.fightKind === undefined) state.kind = "boss";
  }
  // the lines
  const groups = new Map<string, { names: string[]; foe: FoeState; contour: Contour }>();
  for (const foe of state.foes) {
    const contour = contourFor(foe);
    const key = JSON.stringify([foe.block.kind ?? foe.name.replace(/\s*\d+$/, ""), foe.block.scores, foe.block.traits, foe.block.tactic, contour.want, foe.block.breaks, foe.block.boss]);
    const group = groups.get(key);
    if (group) group.names.push(foe.name); else groups.set(key, { names: [foe.name], foe, contour });
  }
  const lines: string[] = [...groups.values()].map((g) => `- ${contourLine(g.names, g.foe.block, g.contour, l)}`);
  // where leveling rated it, its line is already the receipt's first words: the fight's lines do not repeat the budget
  if (!leveled) lines.push(`- ${budget.line}${budget.bossTooLow ? (ru ? " — босс никогда не строится на Low" : " — a boss is never built at Low") : ""}`);
  else if (budget.bossTooLow) lines.push(ru ? "- Босс никогда не строится на Low" : "- A boss is never built at Low");
  const roles = rolesReport(state.foes.map((foe) => ({ name: foe.name, role: contourFor(foe).role, boss: foe.block.boss })), l);
  if (roles.line && !state.rolesKept) lines.push(`- ${roles.line}`);
  for (const foe of state.foes.filter((row) => row.block.boss)) lines.push(`- ${bossLine(foe, l)}`);
  if (chosen) lines.push(ru
    ? `- Босс по умолчанию: ${chosen.name} ведёт бой уровня ${budget.difficulty === "high" ? "High" : "выше High"} — действия злодея в раундах 1–3 (заготовки сервера выше)${planDefaulted ? ", план боя (заготовка сервера)" : ""}, большой ход объявляется за раунд (пауза реакции). Отмена — boss: false в его строке hp.`
    : `- Boss by default: ${chosen.name} leads a ${budget.difficulty} fight — villain actions on rounds 1–3 (the server's defaults above)${planDefaulted ? ", a plan (the server's default)" : ""}, its big move telegraphed a round ahead (the reaction pause). Overrule: boss: false on its hp row.`);
  if (state.kind === "boss" && state.plan.length < 3) lines.push(ru ? "- План боя: 3–5 ходов вперёд не записан (combat start plan) — босс без плана — мешок хитов" : "- The fight's plan: 3–5 moves ahead not written (combat start plan) — a boss with no plan is a bag of hit points");
  if (state.objective) lines.push(`- ${ru ? "Цель" : "Objective"}: ${state.objective.text}${state.objective.rounds ? (ru ? ` (${state.objective.rounds} р.)` : ` (${state.objective.rounds} rounds)`) : ""}`);
  for (const clock of state.clocks) lines.push(`- ${ru ? "Часы" : "Clock"}: ${clock.label} — ${clock.left} ${ru ? "р." : "rounds"}${clock.grow ? (ru ? `, по ${clock.grow.perRound} клет. за раунд` : `, ${clock.grow.perRound} cells a round`) : ""}`);
  for (const group of state.reinforcements) lines.push(`- ${ru ? "Подкрепление" : "Reinforcements"}: ${group.refs.length} — ${group.onCall ? (ru ? `по зову, через ${group.inRounds} р.` : `on a call, ${group.inRounds} rounds after`) : (ru ? `в раунде ${group.due}` : `in round ${group.due}`)}`);
  saveFight(shadow, state);
  void combat;
  return { lines, value: { fight: { foes: state.foes.map((foe) => { const c = contourFor(foe); return { name: foe.name, contour: c.kind, role: c.role, want: c.want, wantFrom: c.wantFrom, never: c.never }; }),
    budget: budget.difficulty, aimed: budget.aimed, rolesIdentical: roles.identical, kind: state.kind, ...(chosen ? { defaultBoss: chosen.name } : {}) } as unknown as JsonObject } };
}

// DM_PROMPT_DIET_1 D′ fix 3 (MERGE_ROUND_3's Foreman: a Leader at High, no villain actions given — the server never
// treated him as a boss, and nothing was telegraphed). The leader of a High or deadly fight is a boss by default: the
// three villain actions' shape, a plan where the DM gave none, its big move telegraphed a round ahead (onNextTurn). The
// DM's call wins: any foe given villainActions or boss: true is the boss; boss: false on a row is never one.
const DEFAULT_VA: Record<Lang, readonly string[]> = {
  en: ["moves up to half its speed without provoking and calls its band to close in", "shakes off what holds it and moves toward cover or its way out", "its big move: the worst blow or trick it has, on everyone in reach"],
  ru: ["сдвигается на полскорости без провоцированных атак и зовёт своих сомкнуться", "сбрасывает то, что его держит, и уходит к укрытию или к своему выходу", "его большой ход: худший удар или трюк, что у него есть, — по всем в досягаемости"],
};
const DEFAULT_PLAN: Record<Lang, readonly string[]> = {
  en: ["hold its ground and let its band close in", "press the one who hurt it most", "spend its big move, or break off toward its way out"],
  ru: ["держать место, пока свои смыкаются", "давить того, кто ранил его сильнее всех", "пустить в ход большой ход — или уйти к своему выходу"],
};
const DEFAULT_TELEGRAPH: Record<Lang, string> = {
  en: "gathers itself for its big move — the worst it has, on everyone in reach",
  ru: "собирается для большого хода — худшего, что у него есть, по всем рядом",
};
/** The foe the server makes the boss: in a High or deadly fight with no boss named, the Leader (the highest CR among
 * leaders), else the one foe of the highest CR, else the one foe with a Character Model; never a row with boss: false. */
function defaultBoss(shadow: ShadowState, state: FightState, rows: ReadonlyMap<string, Record<string, unknown>>, difficulty: Difficulty | "above high"): FoeState | null {
  if ((difficulty !== "high" && difficulty !== "above high") || state.foes.some((foe) => foe.block.boss)) return null;
  const open = state.foes.filter((foe) => !foe.down && rows.get(foe.id)?.boss !== false);
  const byCr = (list: FoeState[]) => [...list].sort((a, b) => (b.block.cr ?? -1) - (a.block.cr ?? -1));
  const leaders = byCr(open.filter((foe) => hasTrait(foe.block, "Leader") || hasTrait(foe.block, "Leadership")));
  if (leaders.length) return leaders[0]!;
  const top = byCr(open.filter((foe) => foe.block.cr !== null));
  if (top.length && (top.length === 1 || top[0]!.block.cr! > top[1]!.block.cr!) && (open.length === 1 || top.length > 1)) return top[0]!;
  const modelled = open.filter((foe) => typeof shadow.privateValue("npc", `character_${foe.id}`) === "string");
  return modelled.length === 1 ? modelled[0]! : null;
}

function bossLine(foe: FoeState, l: Lang): string {
  const ru = l === "ru";
  const va = foe.block.villainActions;
  const shape = ru ? ["позиция", "уход", "взрыв"] : ["position", "escape", "explode"];
  const vaText = va.length ? va.map((line, i) => `${i + 1} (${shape[i]}): ${line}`).join("; ") : (ru ? "нет — дай villainActions: раунд 1 позиция, 2 уход, 3 взрыв" : "none — give villainActions: round 1 position, 2 escape, 3 explode");
  const hp = foe.block.hpMax, cr = foe.block.cr;
  const row = cr !== null && hp !== null ? (hp >= hpRowFloor(cr) ? (ru ? `хиты ${hp} — выше строки ПО ${crText(cr)} (${hpRowFloor(cr)})` : `HP ${hp} — above the CR ${crText(cr)} row (${hpRowFloor(cr)})`)
    : (ru ? `хиты ${hp} ниже строки ПО ${crText(cr)} (${hpRowFloor(cr)}): босс строится выше строки (×2–3)` : `HP ${hp} below the CR ${crText(cr)} row (${hpRowFloor(cr)}): a boss is built above its row (×2–3)`)) : "";
  return `${ru ? "Босс" : "Boss"} ${foe.name}: ${ru ? "действия злодея" : "villain actions"} ${vaText}${row ? `; ${row}` : ""}`;
}

function addClocks(state: FightState, raw: unknown) {
  for (const c of Array.isArray(raw) ? raw.filter(isRecord) : []) {
    const rounds = Math.max(1, int(c.rounds) ?? 3);
    // the terrain beat sits flat on the clock (kind + cells, laid in order over its rounds); an older nested grow reads too
    const grow = isRecord(c.grow) && Array.isArray(c.grow.cells) ? c.grow : Array.isArray(c.cells) ? c : null;
    const cells = grow ? (grow.cells as unknown[]).flatMap((cell) => (Array.isArray(cell) && cell.length === 2 && Number.isInteger(cell[0]) && Number.isInteger(cell[1]) ? [[cell[0] as number, cell[1] as number] as [number, number]] : [])).slice(0, 120) : [];
    const key = (str(c.key, 40) || `clock-${state.clocks.length + 1}`).toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    state.clocks.push({ key, label: str(c.label, 80) || key, left: rounds, lands: str(c.lands, 200), done: false,
      grow: cells.length ? { key: `${key}-terrain`.slice(0, 60), kind: (["difficult", "burning", "wall", "cover"].includes(String(grow!.kind)) ? grow!.kind : "difficult") as "difficult", cells,
        perRound: Math.max(1, int(grow!.perRound) ?? Math.ceil(cells.length / rounds)), laid: 0 } : null });
  }
  state.clocks = state.clocks.slice(0, 4);
}
function addReinforcements(shadow: ShadowState, state: FightState, raw: unknown, round: number) {
  for (const r of Array.isArray(raw) ? raw.filter(isRecord) : []) {
    const refs = (Array.isArray(r.refs) ? r.refs : []).map((ref) => refId(shadow, ref)).filter((id): id is string => !!id).slice(0, 8);
    if (!refs.length) continue;
    const cells = (Array.isArray(r.cells) ? r.cells : []).flatMap((cell) => (Array.isArray(cell) && cell.length === 2 && Number.isInteger(cell[0]) && Number.isInteger(cell[1]) ? [[cell[0] as number, cell[1] as number] as [number, number]] : []));
    // no inRounds: the group comes on a call (a foe's broken «call for help», or the DM's plan call), two rounds after it
    const onCall = r.onCall === true || int(r.inRounds) === null;
    const inRounds = Math.max(1, int(r.inRounds) ?? 2);
    state.reinforcements.push({ key: str(r.key, 40) || `group-${state.reinforcements.length + 1}`, refs, cells, inRounds, onCall, due: onCall ? null : round + inRounds, arrived: false });
  }
  state.reinforcements = state.reinforcements.slice(0, 3);
}

// --- the events after any call -------------------------------------------------------------------------------------------
type Outcome = { lines: string[]; player: string[]; value: JsonObject };
function afterCall(shadow: ShadowState, call: { name: string }, args: Args, ctx: FightContext, before: View, after: View, state: FightState, combat: Runner, result: DmLoopReceiptResult | null = null): Outcome {
  const l = lang(ctx), ru = l === "ru";
  const out: Outcome = { lines: [], player: [], value: {} };
  const dealt = result ? damageDealt(shadow, call, args, result) : null;
  const heroId = shadow.hero().id;
  const attackerId = refId(shadow, call.name === "combat" && args.action === "hp" ? args.byRef : args.actorRef);
  const struck = dealt && attackerId && shadow.partyIds().includes(attackerId) ? dealt.targetId : null;
  joinFoes(shadow, state, before, struck);
  joinFoes(shadow, state, after, struck);
  const was = new Map(before.fighters.map((row) => [row.pid, row]));
  const attacker = after.fighters.find((row) => row.entityId === attackerId) ?? null;
  const events: { foe: FoeState; event: MoraleEvent }[] = [];
  const foesNow = after.fighters.filter((row) => row.side !== "party");
  // the party's wounds and falls
  for (const row of after.fighters.filter((r) => r.side === "party")) {
    const prior = was.get(row.pid);
    if (!prior) continue;
    if (prior.hp !== null && row.hp !== null && row.hp < prior.hp) state.partyHp += prior.hp - row.hp;
    if (!isDown(prior) && isDown(row) && attacker && attacker.side !== "party") {
      const foe = state.foes.find((f) => f.id === attacker.entityId);
      if (foe) {
        const contour = contourFor(foe);
        const others = after.fighters.filter((r) => r.side === "party" && r.pid !== row.pid && !isDown(r) && !isOut(r)
          && (attacker.placement.x === null || r.placement.x === null || sight(after.field, { x: attacker.placement.x!, y: attacker.placement.y! }, { x: r.placement.x!, y: r.placement.y! }).visible));
        if (contour.scavenger && contour.want !== "kill" && others.length === 0) {
          foe.looted.push(row.name);
          out.lines.push(ru ? `${foe.name}: ${row.name} пал, а больше никого не видно — обирает тело, а не гонится (падальщик).` : `${foe.name}: ${row.name} is down and no one else is in sight — it loots the body instead of pursuing (a scavenger).`);
        }
        if (contour.want === "capture" && !isDead(row)) out.lines.push(ru ? `${foe.name} хочет взять ${row.name} живым: без сознания, не мёртв — связать после.` : `${foe.name} wants ${row.name} alive: knocked out, not killed — bound after.`);
      }
    }
    if (!isDead(prior) && isDead(row) && !state.deaths.includes(row.name)) {
      state.deaths.push(row.name);
      state.pause = { op: ctx.operationId, kind: "death", who: row.name, refused: false };
      // three failed death saves leave the combat tool's «dying»: the public record says dead (through the combat tool)
      if (row.entityId && !row.conditions.includes("dead")) try { combat({ action: "condition", actorRef: row.entityId, add: ["dead"], remove: ["dying", "unconscious"] }); } catch { /* the line still stands */ }
      out.lines.push(ru ? `${row.name} мёртв. Ход кончается на этом — расскажи как сцену, с весом; следующий ход — партии.` : `${row.name} is dead. The turn ends on it — tell it as a scene, with its weight; the next turn is the party's.`);
    }
  }
  // a party wipe
  const party = after.fighters.filter((r) => r.side === "party" && !isOut(r));
  if (!state.wipe && party.length > 0 && party.every(isDown)) {
    const mode = fightOptions(shadow.source.dmOptions).mode;
    state.wipe = { op: ctx.operationId, mode, round: after.round };
    state.pause = { op: ctx.operationId, kind: "wipe", who: party.map((r) => r.name).join(", "), refused: false };
    const savesContinue = party.some((row) => !isDead(row) && !row.conditions.includes("stable"));
    const savesLine = savesContinue ? (ru ? "; спасброски от смерти идут дальше" : "; the death saves go on") : "";
    out.lines.push(mode === "heroic"
      ? (ru ? `Партия пала — на ногах никого. Режим «Героический»: мёртвый — мёртв. Расскажи сценой — решают обстоятельства: кто стоит, кто может унести, чего хочет враг${savesLine}.` : `The party has fallen — no one stands. Heroic mode: dead is dead. Tell it as a scene — the circumstances decide: who stands, who can carry, what the foe wants${savesLine}.`)
      : (ru ? `Партия пала — на ногах никого. Расскажи сценой — решают обстоятельства (кто стоит, кто унесёт, чего хочет враг)${savesLine}. Режим «Сохранения»: после сцены, не раньше, предложи откат — к началу боя или на N ходов назад; никогда не вмешивайся до.` : `The party has fallen — no one stands. Tell it as a scene — the circumstances decide (who stands, who can carry, what the foe wants)${savesLine}. Saves mode: after the scene, never before, offer the rollback — to the fight's start or N turns back.`));
    if (mode === "saves") out.player.push(ru ? "Партия пала. Можно загрузить сохранение перед этим боем или на несколько ходов раньше." : "The party has fallen. You may load the save from before this fight, or a few turns back.");
  }
  // the foes' wounds and falls
  let leaderFell = false;
  for (const foe of state.foes) {
    const row = foesNow.find((r) => r.entityId === foe.id);
    const prior = row ? was.get(row.pid) : undefined;
    if (!row || !prior) continue;
    const max = row.max ?? foe.block.hpMax ?? 0;
    if (prior.hp !== null && row.hp !== null && row.hp < prior.hp) {
      foe.took += prior.hp - row.hp;
      if (attacker?.side === "party" && attacker.entityId) foe.hitBy = attacker.entityId;
      if (!isDown(row) && max > 0 && foe.took >= max / 2 && !foe.morale.some((m) => m.event === "heavy" && m.round === after.round)) events.push({ foe, event: "heavy" });
      // MERGE_ROUND_4 item 3: crossing to half its hit points or below is an event too (once a fight) — Orla's fight never
      // saw a heavy blow (11 at most in a turn against her 24) and so never rolled.
      else if (!isDown(row) && max > 0 && prior.hp > max / 2 && row.hp <= max / 2 && !foe.morale.some((m) => m.event === "bloodied")) events.push({ foe, event: "bloodied" });
    }
    // MERGE_ROUND_4 Part 2 item 8 (the owner, 12-11): massive damage wins over the killing blow. By 5e as written, a creature
    // dropped to 0 with damage left over equal to its hit point maximum or more dies outright (the lumper: 8 damage on 4 HP).
    const massive = !foe.down && !foe.outright && isDown(row) && !isDead(row) && dealt !== null && dealt.targetId === foe.id && prior.hp !== null && prior.hp > 0
      && max > 0 && dealt.amount - prior.hp >= max;
    if (massive) {
      const had = prior.hp ?? 0;
      foe.outright = true;
      try { combat({ action: "condition", actorRef: foe.id, add: ["dead"], remove: ["unconscious", "dying", "stable"] }); } catch { /* the line still stands */ }
      out.value.deadOutright = foe.name;
      out.lines.push(ru ? `${foe.name} мёртв на месте (огромный урон: ${dealt!.amount} при ${had} хитах, остаток ${dealt!.amount - had} ≥ максимума ${max}). Расскажи это; выбора не предлагай.`
        : `${foe.name} is dead outright (massive damage: ${dealt!.amount} on ${had} HP, ${dealt!.amount - had} left over ≥ its maximum ${max}) — tell it; no choice to offer.`);
    }
    if (!foe.down && (isDown(row) || isOut(row))) {
      foe.down = true;
      const contour = contourFor(foe);
      if (contour.leader && isDown(row)) leaderFell = true;
      // the killing blow is the player's (a significant foe by the hero's hand) — only when massive damage did not kill it
      const standing = state.foes.filter((f) => !f.down);
      const significant = foe.block.boss || shadow.privateValue("npc", `character_${foe.id}`) !== null || standing.length === 0;
      if (isDown(row) && !foe.outright && attackerId === heroId && significant && fightOptions(shadow.source.dmOptions).killingBlow) {
        state.pause = { op: ctx.operationId, kind: "killing-blow", who: foe.name, refused: false };
        state.asks.push(foe.name);
        out.lines.push(ru ? `${foe.name} падает от руки героя. Добивающий удар — за игроком: закончи ход на «Как ты хочешь это сделать?» и не рассказывай удар; следующей репликой игрок скажет, как.`
          : `${foe.name} falls by the hero's hand. The killing blow is the player's: end the turn on «How do you want to do this?» and do not tell the blow; the player's next line says how.`);
        out.value.killingBlow = foe.name;
      }
    }
  }
  if (leaderFell) for (const foe of state.foes.filter((f) => !f.down)) events.push({ foe, event: "leader" });
  halfBand(state, events);
  rollEvents(shadow, ctx, after, state, events, combat, out);
  // a surrender is a foe out of the fight: half the band may have fallen with it
  const more: typeof events = [];
  if (halfBand(state, more)) rollEvents(shadow, ctx, after, state, more, combat, out);
  return out;
}
/** Half the band fallen (down, fled or surrendered) — once a fight: every foe still standing rolls. */
function halfBand(state: FightState, events: { foe: FoeState; event: MoraleEvent }[]): boolean {
  const fallen = state.foes.filter((f) => f.down).length;
  if (state.halfRolled || state.foes.length < 2 || fallen < Math.ceil(state.foes.length / 2)) return false;
  state.halfRolled = true;
  for (const foe of state.foes.filter((f) => !f.down)) events.push({ foe, event: "half" });
  return true;
}

function rollEvents(shadow: ShadowState, ctx: FightContext, view: View, state: FightState, events: { foe: FoeState; event: MoraleEvent }[], combat: Runner, out: Outcome) {
  const l = lang(ctx), ru = l === "ru";
  const seen = new Set<string>();
  for (const { foe, event } of events) {
    if (seen.has(foe.id) || foe.down || foe.broken) continue;
    seen.add(foe.id);
    const row = view.fighters.find((r) => r.entityId === foe.id);
    if (!row) continue;
    const contour = contourFor(foe);
    const caught = row.conditions.some((c) => /grappled|restrained|схвачен|опутан/iu.test(c));
    const callAvailable = state.reinforcements.some((group) => group.onCall && group.due === null && !group.arrived);
    const result = rollMorale({ block: foe.block, contour, event, round: view.round, d20: () => ctx.random(1, 21),
      situation: { hp: row.hp ?? 0, max: row.max ?? foe.block.hpMax ?? 1, caught, callAvailable } });
    if (!result) {
      out.lines.push(ru ? `${foe.name}: ${EVENT_WORD.ru[event]} — не бросает мораль (${contour.never === "mindless" ? "безмозглый" : "фанатик"}).` : `${foe.name}: ${EVENT_WORD.en[event]} — no morale roll (${contour.never}).`);
      continue;
    }
    foe.morale.push(result);
    const roll = `${ru ? "Мдр" : "WIS"} ${result.roll}${result.total !== result.roll ? ` → ${result.total}` : ""} ${ru ? "против СЛ" : "vs DC"} ${result.dc}`;
    if (!result.broke) { out.lines.push(ru ? `Мораль ${foe.name} (${EVENT_WORD.ru[event]}): ${roll} — держится.` : `Morale, ${foe.name} (${EVENT_WORD.en[event]}): ${roll} — holds.`); continue; }
    const response = result.response!;
    foe.broken = { round: view.round, response };
    if (response === "surrender") foe.down = true; // out of the fight
    if (response === "call") for (const group of state.reinforcements.filter((g) => g.onCall && g.due === null && !g.arrived).slice(0, 1)) group.due = view.round + group.inRounds;
    try { combat({ action: "condition", actorRef: foe.id, add: [response === "surrender" ? "surrendered" : "broken"] }); } catch { /* the line still stands */ }
    try { combat({ action: "log", actorRef: foe.id, what: ru ? "мораль" : "morale", result: RESPONSE_PLAYER[l][response](foe.name) }); } catch { /* the line still stands */ }
    out.lines.push(ru ? `Мораль ${foe.name} (${EVENT_WORD.ru[event]}): ${roll} — ломается на ход: ${RESPONSE_WORD.ru[response]}. Расскажи это; оспорь, сказав об этом.`
      : `Morale, ${foe.name} (${EVENT_WORD.en[event]}): ${roll} — breaks for a turn: ${RESPONSE_WORD.en[response]}. Tell it; overrule it by saying so.`);
    out.player.push(RESPONSE_PLAYER[l][response](foe.name));
  }
}

// --- next_turn -----------------------------------------------------------------------------------------------------------
function onNextTurn(shadow: ShadowState, ctx: FightContext, before: View, after: View, state: FightState, combat: Runner, out: Outcome) {
  const l = lang(ctx), ru = l === "ru";
  for (const foe of state.foes) foe.took = 0;
  const prevPid = before.field.activeParticipantId, nowPid = after.field.activeParticipantId;
  const prev = before.fighters.find((r) => r.pid === prevPid) ?? null;
  const now = after.fighters.find((r) => r.pid === nowPid) ?? null;
  // a broken foe stays broken for its own turn, then the condition goes
  const prevFoe = prev ? state.foes.find((f) => f.id === prev.entityId) : undefined;
  if (prevFoe?.broken && prevFoe.broken.response !== "surrender" && (after.round > prevFoe.broken.round || prevFoe.broken.round === before.round)) {
    try { combat({ action: "condition", actorRef: prevFoe.id, remove: ["broken"] }); } catch { /* gone already */ }
    prevFoe.broken = null;
  }
  const newRound = after.round > before.round;
  if (newRound) {
    // MERGE_ROUND_4 item 4 (CHAOS_RUN_1: seven rounds took seven minutes — the DM advanced the clock a minute a turn): a round
    // is 6 seconds; the world clock follows the fight's seconds (whole minutes only) and the fight block tells the scale.
    state.clock ??= { startMinutes: shadow.worldMinutes, seconds: 0 };
    state.clock.seconds += 6 * (after.round - before.round);
    const target = state.clock.startMinutes + Math.floor(state.clock.seconds / 60);
    if (target > shadow.worldMinutes) { const step = target - shadow.worldMinutes; shadow.source.runtime.worldMinutes += step; shadow.minutesAdvanced += step; }
    for (const clock of state.clocks.filter((c) => !c.done)) {
      clock.left -= 1;
      if (clock.grow && clock.grow.laid < clock.grow.cells.length) {
        clock.grow.laid = Math.min(clock.grow.cells.length, clock.grow.laid + clock.grow.perRound);
        try { combat({ action: "feature", op: "add", key: clock.grow.key, kind: clock.grow.kind, label: clock.label, cells: clock.grow.cells.slice(0, clock.grow.laid), ...(clock.grow.kind === "cover" ? { cover: "half" } : {}) }); }
        catch { /* a cell off the grid: the line still says it */ }
      }
      if (clock.left <= 0) { clock.done = true; out.lines.push(ru ? `Часы «${clock.label}» дошли: ${clock.lands || "это случается сейчас"}.` : `The clock «${clock.label}» runs out: ${clock.lands || "it happens now"}.`); }
      else out.lines.push(ru ? `Часы «${clock.label}»: ${clock.left} р. осталось${clock.grow ? `; на поле ${clock.grow.laid} клет.` : ""}.` : `The clock «${clock.label}»: ${clock.left} ${clock.left === 1 ? "round" : "rounds"} left${clock.grow ? `; ${clock.grow.laid} cells on the field` : ""}.`);
      if (clock.left >= 0) out.player.push(ru ? `${clock.label}: ${clock.left > 0 ? `${clock.left} р.` : "сейчас"}` : `${clock.label}: ${clock.left > 0 ? `${clock.left} rounds` : "now"}`);
    }
    for (const group of state.reinforcements.filter((g) => !g.arrived && g.due !== null && g.due <= after.round)) {
      const placements = group.refs.map((ref, i) => ({ actorRef: ref, x: (group.cells[i] ?? group.cells[0] ?? [0, 0])[0], y: (group.cells[i] ?? group.cells[0] ?? [0, 0])[1], side: "foe" }));
      try {
        combat({ action: "place", placements });
        group.arrived = true;
        for (const ref of group.refs) {
          if (state.foes.some((f) => f.id === ref)) continue;
          const entity = shadow.entity(ref);
          const text = shadow.privateValue("npc", `statblock_${ref}`);
          state.foes.push(newFoe(shadow, ref, entity?.name ?? ref, foeBlock({ name: entity?.name ?? ref, entity: entity ?? null, statblockText: typeof text === "string" ? text : null }), false));
        }
        const names = group.refs.map((ref) => shadow.entity(ref)?.name ?? ref).join(", ");
        out.lines.push(ru ? `Подкрепление прибыло: ${names} — на клетках плана, в конце очереди; бой продолжается.` : `Reinforcements arrive: ${names} — on the plan's cells, at the end of the order; the fight goes on.`);
        out.player.push(ru ? `Подходят ещё: ${names}` : `More arrive: ${names}`);
      } catch (error) { out.lines.push(ru ? `Подкрепление не встало: ${(error as Error).message}` : `The reinforcements could not be placed: ${(error as Error).message}`); }
    }
    if (state.objective?.status === "open" && state.objective.rounds && after.round - state.startedRound >= state.objective.rounds) {
      out.lines.push(ru ? `Цель «${state.objective.text}»: ${state.objective.rounds} р. выдержано — бой может кончиться на цели (combat plan objective met, затем end objective-completion).`
        : `The objective «${state.objective.text}»: ${state.objective.rounds} rounds held — the fight may end on the objective (combat plan objective met, then end objective-completion).`);
    }
  }
  // a villain action falls due at the end of a hero's turn, once a round, rounds 1–3 (position, escape, explode)
  if (prev?.side === "party") for (const boss of state.foes.filter((f) => f.block.boss && !f.down && f.block.villainActions.length)) {
    const round = before.round;
    if (round > 3 || round > boss.block.villainActions.length || boss.vaAnnounced.includes(round)) continue;
    boss.vaAnnounced.push(round);
    const shape = (ru ? ["позиция", "уход", "взрыв"] : ["position", "escape", "explode"])[round - 1];
    out.lines.push(ru ? `Действие злодея ${round} (${shape}) у ${boss.name}: «${boss.block.villainActions[round - 1]}» — сейчас, в конце хода ${prev.name}, вне экономии действий; отметь combat plan villainAction ${round}.`
      : `Villain action ${round} (${shape}) for ${boss.name}: «${boss.block.villainActions[round - 1]}» — now, at the end of ${prev.name}'s turn, outside the action economy; mark it with combat plan villainAction ${round}.`);
    // DM_PROMPT_DIET_1 D′ fix 3: the default boss telegraphs its big move with villain action 2 (unless the DM did): it
    // lands next round, where the reaction pause offers the answer (withFight)
    if (round === 2 && state.defaultBoss === boss.id && !boss.telegraph) {
      const text = DEFAULT_TELEGRAPH[l];
      boss.telegraph = { text, round, op: ctx.operationId, asked: false, landed: false, answered: false };
      try { combat({ action: "intent", actorRef: boss.id, text, noticedByRef: shadow.hero().id }); } catch { /* the private line still stands */ }
      out.lines.push(ru ? `Объявлено на раунд вперёд (заготовка сервера для босса): ${boss.name} — «${text}». Ход ляжет в следующем раунде; у игрока есть раунд на ответ.`
        : `Telegraphed a round ahead (the server's default for a boss): ${boss.name} — «${text}». The move lands next round; the player has a round to answer.`);
      out.player.push(`${boss.name}: ${text}`);
    }
  }
  // the acting foe: its line in short, its target, its plan step
  const nowFoe = now ? state.foes.find((f) => f.id === now.entityId) : undefined;
  if (now && nowFoe && !nowFoe.down) {
    const contour = contourFor(nowFoe);
    const target = targetText(suggestTarget({ foe: now, contour, party: partyTargets(shadow, after), field: after.field, hitBy: nowFoe.hitBy }), l);
    const tactic = contour.overruled ?? contour.tactics[0];
    out.lines.push(ru ? `${nowFoe.name} ходит: ${nowFoe.broken ? `сломлен — ${RESPONSE_WORD.ru[nowFoe.broken.response]}` : tactic}${target && !nowFoe.broken ? `; цель — ${target}` : ""}.`
      : `${nowFoe.name} acts: ${nowFoe.broken ? `broken — ${RESPONSE_WORD.en[nowFoe.broken.response]}` : tactic}${target && !nowFoe.broken ? `; target — ${target}` : ""}.`);
    if (nowFoe.telegraph && !nowFoe.telegraph.landed && after.round > nowFoe.telegraph.round)
      out.lines.push(ru ? `Объявленный ход ${nowFoe.name} — «${nowFoe.telegraph.text}» — может лечь сейчас: если у цели есть ответ, пауза реакции предложит его.` : `${nowFoe.name}'s telegraphed move — «${nowFoe.telegraph.text}» — may land now: if the target has an answer, the reaction pause offers it.`);
    if (nowFoe.block.boss) {
      const step = state.plan.find((s) => s.status === "open");
      if (step) out.lines.push(ru ? `План боя, следующий шаг: «${step.text}» — отметь его (combat plan step: выполнен, или изменён с причиной).` : `The fight's plan, next step: «${step.text}» — mark it (combat plan step: followed, or changed with a reason).`);
    }
  }
}

// --- the new actions ------------------------------------------------------------------------------------------------------
function telegraphAction(shadow: ShadowState, args: Args, ctx: FightContext, view: View, state: FightState, combat: Runner): DmLoopReceiptResult {
  const ru = lang(ctx) === "ru";
  const id = refId(shadow, args.actorRef);
  const foe = state.foes.find((f) => f.id === id);
  if (!foe) throw new ToolReject("telegraph: actorRef must be a foe in this fight.");
  const text = str(args.text, 200);
  if (!text) throw new ToolReject("telegraph needs text: the big move as the fiction shows it, a round ahead («the mage weaves a ball of fire between his hands»).");
  foe.telegraph = { text, round: view.round, op: ctx.operationId, asked: false, landed: false, answered: false };
  const hero = shadow.hero().id;
  try { combat({ action: "intent", actorRef: foe.id, text, noticedByRef: hero }); } catch { /* the private line still stands */ }
  saveFight(shadow, state);
  return { ok: true, value: { telegraphed: foe.name, round: view.round }, check: null,
    summary: ru ? `Объявлено на раунд вперёд: ${foe.name} — «${text}». Ход ляжет в следующем раунде; у игрока есть раунд на ответ (контрзаклинание, толчок, укрытие).`
      : `Telegraphed a round ahead: ${foe.name} — «${text}». The move lands next round; the player has a round to answer (Counterspell, a shove, cover).`,
    player: ru ? `${foe.name}: ${text}` : `${foe.name}: ${text}` };
}

function planAction(shadow: ShadowState, args: Args, ctx: FightContext, view: View, state: FightState, combat: Runner): DmLoopReceiptResult {
  const l = lang(ctx), ru = l === "ru";
  const lines: string[] = [], player: string[] = [];
  const step = int(args.step);
  if (step !== null) {
    const row = state.plan[step - 1];
    if (!row) throw new ToolReject(`plan step ${step}: the plan has ${state.plan.length} steps.`);
    const changed = str(args.reason, 200);
    row.status = args.stepStatus === "changed" ? "changed" : "followed";
    row.reason = row.status === "changed" ? changed || null : null;
    if (row.status === "changed" && !row.reason) throw new ToolReject("A changed step needs its reason (reason).");
    lines.push(ru ? `Шаг ${step} плана: ${row.status === "followed" ? "выполнен" : `изменён — ${row.reason}`}.` : `Plan step ${step}: ${row.status}${row.reason ? ` — ${row.reason}` : ""}.`);
  }
  if (Array.isArray(args.plan)) {
    state.plan = [...state.plan.filter((s) => s.status !== "open"), ...(args.plan as unknown[]).map((text) => ({ text: str(text, 200), status: "open" as const, reason: null })).filter((s) => s.text)].slice(0, 5);
    lines.push(ru ? `План: ${state.plan.length} шагов.` : `Plan: ${state.plan.length} steps.`);
  }
  const va = int(args.villainAction);
  if (va !== null) {
    const boss = state.foes.find((f) => f.block.boss && f.block.villainActions[va - 1]);
    if (!boss) throw new ToolReject(`villainAction ${va}: no boss in this fight has it.`);
    if (!boss.vaUsed.includes(va)) boss.vaUsed.push(va);
    lines.push(ru ? `Действие злодея ${va} у ${boss.name}: использовано.` : `Villain action ${va} for ${boss.name}: used.`);
  }
  if (args.objectiveStatus === "met" || args.objectiveStatus === "lost") {
    if (!state.objective) throw new ToolReject("This fight has no objective (combat start objective).");
    if (args.objectiveStatus === "met" && state.objective.rounds && view.round - state.startedRound < state.objective.rounds) {
      const left = state.objective.rounds - (view.round - state.startedRound);
      throw new ToolReject(ru ? `Цель удержания ещё не выполнена. Осталось полных раундов: ${left}.`
        : `Hold objective still open. Full rounds remaining: ${left}.`,
        ru ? "Веди инициативу через combat next_turn. Не пропускай решения игроков." : "Use combat next_turn after each actor. Keep player decisions open.");
    }
    state.objective.status = args.objectiveStatus;
    state.objective.round = view.round;
    lines.push(ru ? `Цель «${state.objective.text}»: ${args.objectiveStatus === "met" ? "достигнута" : "потеряна"} (раунд ${view.round}).` : `The objective «${state.objective.text}»: ${args.objectiveStatus} (round ${view.round}).`);
    player.push(ru ? `Цель: ${state.objective.text} — ${args.objectiveStatus === "met" ? "достигнута" : "потеряна"}` : `Objective: ${state.objective.text} — ${args.objectiveStatus}`);
  }
  if (args.call === true) {
    const group = state.reinforcements.find((g) => g.onCall && g.due === null && !g.arrived);
    if (!group) throw new ToolReject("No group waits on a call (combat start reinforcements with onCall).");
    group.due = view.round + group.inRounds;
    lines.push(ru ? `Тревога: подкрепление придёт в раунде ${group.due}.` : `The alarm: reinforcements arrive in round ${group.due}.`);
  }
  if (args.clocks !== undefined) { addClocks(state, args.clocks); lines.push(ru ? `Часы: ${state.clocks.length}.` : `Clocks: ${state.clocks.length}.`); }
  if (args.reinforcements !== undefined) { addReinforcements(shadow, state, args.reinforcements, view.round); lines.push(ru ? `Подкреплений: ${state.reinforcements.length}.` : `Reinforcement groups: ${state.reinforcements.length}.`); }
  const tacticId = refId(shadow, args.actorRef);
  if (tacticId && (args.tactic !== undefined || args.want !== undefined || args.breaks !== undefined)) {
    const foe = state.foes.find((f) => f.id === tacticId);
    if (!foe) throw new ToolReject("actorRef: not a foe in this fight.");
    if (args.tactic !== undefined) foe.block.tactic = str(args.tactic, 240) || null;
    // the want: named outright, or read from the tactic's own words («wants them alive», «takes the purse and goes»)
    const want = typeof args.want === "string" && (WANTS as readonly string[]).includes(args.want) ? args.want as Want : wantFromWords([String(args.tactic ?? "")]);
    if (want) foe.block.want = want;
    if (args.breaks !== undefined) foe.block.breaks = str(args.breaks, 200) || null;
    lines.push(ru ? `${foe.name}: линия ведущего записана.` : `${foe.name}: the DM's line kept.`);
  }
  const out: Outcome = { lines: [], player: [], value: {} };
  const events: { foe: FoeState; event: MoraleEvent }[] = [];
  if (args.objectiveStatus === "met") for (const foe of state.foes.filter((f) => !f.down)) events.push({ foe, event: "aim" });
  for (const ref of Array.isArray(args.moraleRefs) ? args.moraleRefs : []) { const foe = state.foes.find((f) => f.id === refId(shadow, ref)); if (foe && !foe.down) events.push({ foe, event: "dm" }); }
  rollEvents(shadow, ctx, view, state, events, combat, out);
  if (!lines.length && !out.lines.length) throw new ToolReject("plan needs one of: step (+ stepStatus, reason), plan, villainAction, objectiveStatus, call, clocks, reinforcements, moraleRefs, actorRef with tactic/want/breaks.");
  saveFight(shadow, state);
  return { ok: true, value: { plan: state.plan.map((s) => s.status), objective: state.objective?.status ?? null } as unknown as JsonObject, check: null,
    summary: [...lines, ...out.lines].join(" "), player: [...player, ...out.player].join(" · ") || null };
}

// --- the end ---------------------------------------------------------------------------------------------------------------
function onEnd(args: Args, ctx: FightContext, view: View, state: FightState, out: Outcome) {
  const ru = lang(ctx) === "ru";
  const outcome = str(args.outcome, 40);
  const foesLeft = state.foes.filter((f) => !f.down);
  const by: NonNullable<FightState["end"]>["by"] = outcome === "objective-completion" || state.objective?.status === "met" ? "objective"
    : state.wipe ? "party-down" : foesLeft.length === 0 ? "last-foe" : foesLeft.every((f) => f.broken || f.morale.some((m) => m.broke)) ? "foes-broke" : "other";
  state.end = { outcome, by, round: view.round };
  // Morale records an intention. Count only realized exits and surrenders, once per foe.
  const leaving = new Set<string>(), yielding = new Set<string>();
  for (const row of view.fighters) {
    if (row.side !== "foe" || !row.entityId) continue;
    if (row.conditions.some((c) => /^(?:surrendered|сдался|сдалась)$/iu.test(c))) yielding.add(row.entityId);
    else if (row.withdrawn || row.conditions.some((c) => /^(?:fled|бежал|бежала)$/iu.test(c))) leaving.add(row.entityId);
  }
  const fled = leaving.size, surrendered = yielding.size;
  const rolls = state.foes.reduce((n, f) => n + f.morale.length, 0);
  const plan = state.plan.length ? (ru ? `; план: выполнено ${state.plan.filter((s) => s.status === "followed").length}, изменено ${state.plan.filter((s) => s.status === "changed").length}, не отмечено ${state.plan.filter((s) => s.status === "open").length}`
    : `; the plan: followed ${state.plan.filter((s) => s.status === "followed").length}, changed ${state.plan.filter((s) => s.status === "changed").length}, unmarked ${state.plan.filter((s) => s.status === "open").length}`) : "";
  const byText = ru ? { objective: "на цели", "party-down": "партия пала", "last-foe": "на последнем враге", "foes-broke": "враги сломлены", other: "иначе" }[by]
    : { objective: "on the objective", "party-down": "the party fell", "last-foe": "on the last foe", "foes-broke": "the foes broke", other: "otherwise" }[by];
  out.lines.push(ru ? `Бой окончен — ${byText}${state.objective ? ` (цель «${state.objective.text}»: ${state.objective.status === "met" ? "достигнута" : state.objective.status === "lost" ? "потеряна" : "открыта"})` : ""}; бросков морали ${rolls}, бежали ${fled}, сдались ${surrendered}; партия потеряла ${state.partyHp} хитов${plan}.`
    : `The fight ended — ${byText}${state.objective ? ` (objective «${state.objective.text}»: ${state.objective.status})` : ""}; morale rolls ${rolls}, fled ${fled}, surrendered ${surrendered}; the party lost ${state.partyHp} HP${plan}.`);
  out.value.ended = { by, objective: state.objective?.status ?? null, fled, surrendered } as unknown as JsonObject;
  out.player.push(ru ? (by === "objective" ? `Бой окончен на цели: ${state.objective?.text ?? ""}` : "") : (by === "objective" ? `The fight ends on the objective: ${state.objective?.text ?? ""}` : ""));
}

// --- the wrapper ------------------------------------------------------------------------------------------------------------
/** The hook named in execute.ts: wraps one call of `combat`, `roll`, `resource` or `rest`. `run` is the existing tool on
 * the same candidate shadow; `combat` runs the existing combat tool for the layer's own public writes. */
/** MERGE_ROUND_4 item 2: a thing the party took off a fallen foe's body, kept on the foe in the fight that has them (the
 * newest), for the report's «looted». */
export function noteRobbed(shadow: ShadowState, personId: string, what: string) {
  const state = storedFights(shadow.source.privateState as Record<string, unknown>).find((row) => row.foes.some((foe) => foe.id === personId));
  const foe = state?.foes.find((row) => row.id === personId);
  if (!state || !foe || foe.robbed.includes(what)) return;
  foe.robbed = [...foe.robbed, what].slice(-8);
  saveFight(shadow, state);
}

/** MERGE_ROUND_4 item 4: advance_time while a fight is on is asked once — a fight's time runs by rounds (6 seconds each, the
 * server moves the clock with them); the second call goes through (a real pause in the fight). */
export function fightTimeGuard(shadow: ShadowState, minutes: number, ctx: FightContext) {
  if (minutes <= 0 || refusedBefore(ctx, "time")) return;
  const view = viewOf(shadow);
  if (!view || !readFight(shadow, view.encounterId)) return;
  const ru = lang(ctx) === "ru";
  throw new ToolReject(`${ONCE}time ${ru ? "Идёт бой: его время идёт раундами — 6 секунд раунд, часы двигает сервер вместе с раундами (combat next_turn). advance_time в бою не нужен." : "A fight is on: its time runs by rounds — 6 seconds a round, and the server moves the clock with them (combat next_turn). No advance_time in a fight."}`,
    ru ? "Если время и правда прыгнуло (долгая пауза в бою), повтори вызов — второй пройдёт." : "If time really jumps (a long pause in the fight), call it again — the second one goes through.");
}

export function withFight(shadow: ShadowState, call: { name: string }, args: Args, ctx: FightContext, run: () => DmLoopReceiptResult, combat: Runner): DmLoopReceiptResult {
  if (call.name === "rest") return restWithBand(shadow, args, ctx, run);
  let before = viewOf(shadow);
  const action = call.name === "combat" ? str(args.action, 20) : "";
  let state = before ? readFight(shadow, before.encounterId) : null;
  const l = lang(ctx), ru = l === "ru";
  // An encounter end writes a public outcome and can award XP. Check before either write, including legacy fights.
  if (before && action === "end" && args.outcome === "objective-completion" && state?.objective?.status !== "met") {
    const open = state?.objective?.status === "open";
    throw new ToolReject(ru ? "Нельзя завершить бой по цели. Нет выполненной цели." : "Cannot end by objective-completion without a recorded, met objective.",
      open ? (ru ? "Если условие уже выполнено, сначала combat plan с objectiveStatus=met." : "Only if actually achieved, first use combat plan with objectiveStatus=met.")
        : (ru ? "Конец раунда — combat next_turn. Оставь бой активным, пока не определён исход." : "End an actor's turn with combat next_turn. Keep the encounter active until an actual outcome."));
  }
  if (call.name === "combat" && (action === "telegraph" || action === "plan")) {
    if (!before || !state) throw new ToolReject(`combat ${action}: no fight with the stage's state is active.`, "Start one with combat start.");
    return action === "telegraph" ? telegraphAction(shadow, args, ctx, before, state, combat) : planAction(shadow, args, ctx, before, state, combat);
  }
  // a turn that ends on a killing-blow ask or a death: the next blow or turn is refused once in the same turn. A wipe stops
  // nothing (the spec ends the turn on a death, and offers the rollback after a wipe): a fallen hero's death saves go on.
  const advancing = (call.name === "combat" && (action === "attack" || action === "next_turn" || action === "move")) || (call.name === "roll" && (args.kind === "attack" || (args.kind === "save" && typeof args.damage === "string")));
  // A batch or retry is still the decision that asked the question. Unlike
  // tactical warnings, repeating these calls cannot answer for the player.
  // Check accepted receipts, including those restored after a lost response.
  if (before?.field.pendingReaction && (advancing || ["reaction", "position", "place", "hp", "end"].includes(action))) {
    const askedHere = ctx.receipts.some(r => r.result.ok && r.call.name === "combat" &&
      r.call.arguments.action === "reaction" && r.call.arguments.resolved !== true);
    if (askedHere) refuse(ru ? "Реакцию выбирает игрок. Заверши ход и дождись его ответа."
      : "The player chooses the reaction. Finish this turn and wait for their answer.");
    if (action !== "reaction" || args.resolved !== true) {
      throw new ToolReject(ru ? "Если игрок уже ответил, сначала запиши combat reaction с resolved=true. Иначе дождись выбора."
        : "If the player answered, first record combat reaction with resolved=true. Otherwise wait for their choice.");
    }
  }
  if (state?.pause && state.pause.kind !== "wipe" && state.pause.op === ctx.operationId && advancing && !refusedBefore(ctx, `pause:${state.pause.kind}`)) {
    const why = state.pause.kind === "killing-blow" ? (ru ? `добивающий удар по ${state.pause.who} — за игроком` : `the killing blow on ${state.pause.who} is the player's`)
      : (ru ? `${state.pause.who} мёртв — это сцена` : `${state.pause.who} is dead — that is a scene`);
    throw new ToolReject(`${ONCE}pause:${state.pause.kind} ${ru ? `Ход кончается здесь: ${why}. Закончи ход сейчас (finish_turn).` : `The turn ends here: ${why}. Finish the turn now (finish_turn).`}`,
      ru ? "Если ты всё же продолжаешь, повтори вызов — второй пройдёт." : "If you go on anyway, call it again — the second one goes through.");
  }
  // a telegraphed move landing: the player gets the round and the reaction pause offers the answer, once
  if (before && state && advancing && (action === "attack" || call.name === "roll")) {
    const actorId = refId(shadow, args.actorRef);
    const foe = state.foes.find((f) => f.id === actorId && f.telegraph && !f.telegraph.landed);
    const targetId = refId(shadow, args.targetRef);
    const target = before.fighters.find((r) => r.entityId === targetId);
    if (foe?.telegraph && target?.side === "party") {
      if (foe.telegraph.op === ctx.operationId && foe.telegraph.round === before.round && !refusedBefore(ctx, "telegraph:round"))
        throw new ToolReject(`${ONCE}telegraph:round ${ru ? `«${foe.telegraph.text}» объявлено в этом раунде: ход ложится в следующем — у игрока есть раунд на ответ.` : `«${foe.telegraph.text}» was telegraphed this round: the move lands next round — the player has a round to answer.`}`,
          ru ? "Повтори вызов, чтобы всё же ударить сейчас." : "Call it again to strike now anyway.");
      // one refusal per landing: a DM who insisted past the round has overruled the pause as well
      if (target.reaction && !before.field.pendingReaction && !foe.telegraph.asked && !foe.telegraph.answered && !refusedBefore(ctx, "telegraph:answer") && !refusedBefore(ctx, "telegraph:round"))
        throw new ToolReject(`${ONCE}telegraph:answer ${ru ? `Объявленный ход ${foe.name} ложится на ${target.name}, у которого есть реакция: сначала предложи ответ — combat reaction (trigger, варианты: контрзаклинание, Щит, укрытие), и закончи ход; после выбора игрока — атакуй снова.`
          : `${foe.name}'s telegraphed move lands on ${target.name}, whose reaction is unspent: offer the answer first — combat reaction (trigger, options: Counterspell, Shield, cover), and end the turn; after the player chooses, attack again.`}`,
          ru ? "Повтори вызов, чтобы разрешить без ответа." : "Call it again to resolve it with no answer offered.");
    }
  }
  // MERGE_ROUND_4 item 3 (CHAOS_RUN_1, the ossuary): the DM never called combat next_turn, so the round stayed 1 for the
  // whole fight — the reinforcements due in round 2 never came, the clocks never moved, no morale event of a new round.
  // A new turn's attack by the hero in the round the hero already acted in (an earlier turn) means the round has passed:
  // the server runs the turns in between itself (each next_turn with its events: clocks, reinforcements, villain actions)
  // until the hero is up in the next round, and says so. Another attack in the same turn is the same round (Action Surge).
  const heroAttack = (call.name === "roll" && args.kind === "attack") || (call.name === "combat" && action === "attack") ? refId(shadow, args.actorRef) === shadow.hero().id : false;
  const moved: Outcome = { lines: [], player: [], value: {} };
  if (before && state && heroAttack && state.heroActed && state.heroActed.op !== ctx.operationId && state.heroActed.round === before.round && !state.pause) {
    const heroId = shadow.hero().id;
    const passed: Outcome = { lines: [], player: [], value: {} };
    let view: View = before;
    for (let step = 0; step <= before.fighters.length + 1; step++) {
      try { combat({ action: "next_turn" }); } catch { break; }
      const now = viewOf(shadow);
      if (!now) break;
      onNextTurn(shadow, ctx, view, now, state, combat, passed);
      view = now;
      if (now.round > before.round && now.fighters.find((row) => row.pid === now.field.activeParticipantId)?.entityId === heroId) break;
    }
    if (view.round > before.round) {
      // the turns that passed are not prompted again (their «X acts» lines); the round's events stand
      const events = [...new Set(passed.lines.filter((line) => !/^[^:]{1,60} (?:acts|ходит): /u.test(line)))];
      moved.lines.push(ru ? `Раунд ${view.round}: сервер сдвинул раунд (герой уже действовал в раунде ${before.round} прошлым ходом, а combat next_turn так и не прозвучал) — ходы между ними прошли. Дальше веди их сам: combat next_turn после хода каждого.`
        : `Round ${view.round}: the server moved the round on (the hero acted in round ${before.round} on an earlier turn and no combat next_turn followed) — the turns in between have passed. From here, run them yourself: combat next_turn after each one's turn.`, ...events);
      moved.player.push(...passed.player);
      moved.value.roundMoved = view.round;
      before = view;
    }
  }
  const result = run();
  if (!result.ok) return result;
  // MERGE_ROUND_4 item 5: the hero's attack on a companion of the party turns her (out of the party, among the foes).
  const turned = turnedByAttack(shadow, call, args, ctx);
  const after = viewOf(shadow);
  const lines: string[] = [...moved.lines, ...(turned ? [turned] : [])], player: string[] = [...moved.player];
  let value: JsonObject = { ...moved.value };
  if (call.name === "combat" && action === "start" && after) {
    const started = onStart(shadow, args, ctx, after, combat, result.value);
    lines.push(ru ? "Линии боя (по умолчанию сервера из стат-блоков; ведущий может оспорить, сказав об этом — tactic, want, breaks в строке hp или combat plan):" : "The fight's lines (the server's defaults from the stat blocks; overrule by saying so — tactic, want, breaks on the hp row, or combat plan):", ...started.lines);
    value = started.value;
    state = readFight(shadow, after.encounterId);
  } else if (before && state) {
    const view = after ?? { ...before, fighters: viewAfterEnd(shadow, before) };
    const out = afterCall(shadow, call, args, ctx, before, view, state, combat, result);
    if (heroAttack) state.heroActed = { op: ctx.operationId, round: view.round };
    // item 3's guard is for a round nobody moved: once the DM runs combat next_turn, the order has moved on since the
    // hero's act (an ambush's opening blow, then round 1 starting at the top with the hero, is not a round passed)
    if (call.name === "combat" && action === "next_turn") state.heroActed = null;
    if (call.name === "combat" && action === "next_turn" && after) onNextTurn(shadow, ctx, before, after, state, combat, out);
    if (call.name === "combat" && action === "reaction") for (const foe of state.foes.filter((f) => f.telegraph && !f.telegraph.landed)) { foe.telegraph!.asked = true; if (args.resolved === true) foe.telegraph!.answered = true; }
    if (advancing && (action === "attack" || call.name === "roll")) {
      const foe = state.foes.find((f) => f.id === refId(shadow, args.actorRef) && f.telegraph && !f.telegraph.landed && after && after.round > f.telegraph.round);
      if (foe?.telegraph) { foe.telegraph.landed = true; out.value.telegraphed = true; out.lines.push(ru ? `Это объявленный ход: «${foe.telegraph.text}».` : `This is the telegraphed move: «${foe.telegraph.text}».`); }
    }
    if (call.name === "combat" && action === "end") onEnd(args, ctx, before, state, out);
    saveFight(shadow, state);
    lines.push(...out.lines); player.push(...out.player.filter(Boolean)); value = { ...value, ...out.value };
  }
  // MERGE_ROUND_4 item 10: in a fight with the stage's state the killing blow is asked by the hook alone — never when massive
  // damage killed the foe, never for a foe the hook does not ask about (Fix run B3's «player's moment» predates it; on T9
  // it asked about the lumper while the record stayed empty). The ask and the record are one.
  const moment = state && result.ok && isRecord(result.value) && typeof result.value.playerMoment === "string" && !value.killingBlow;
  if (!lines.length && !player.length && !moment) return result;
  const merged: JsonObject = { ...result.value, ...value };
  if (moment) delete merged.playerMoment;
  return { ...result, summary: lines.length ? `${result.summary}\n${lines.join("\n")}` : result.summary, value: merged,
    player: [result.player, ...player].filter(Boolean).join(" · ") || null };
}
/** After `combat end` the encounter is no longer active: the fighters as they stood at the end (same rows). */
function viewAfterEnd(shadow: ShadowState, before: View): Seen[] {
  const party = new Set(shadow.partyIds());
  return before.fighters.map((row) => {
    const raw = shadow.runtime.participants.find((p) => p.id === row.pid);
    if (!raw) return row;
    const c = parseCombatant(raw.public_resources, { side: row.entityId && party.has(row.entityId) ? "party" : "foe" });
    return { ...row, conditions: [...c.conditions], hp: row.side === "party" ? shadow.entity(row.entityId ?? "")?.hp ?? row.hp : c.hp?.current ?? row.hp };
  });
}

// --- the weapon in the story (DM_PROMPT_DIET_1 D′ fix 1) ---------------------------------------------------------------------
/** Lays a weapon on a foe's body as its gear (execute.ts's giveGear, passed in: execute.ts imports this module). */
export type GiveGear = (entityId: string, gear: { name: string; kind: "weapon"; equipped: boolean; properties?: string }[]) => unknown;
/** At a fight turn's end (both runtimes, before the commit): a weapon the narration put in a foe's hands that the foe does
 * not hold (its fight line's weapon, its items) is added — an item on its body, and the fight line's weapon («crossbow,
 * pick»). Never refused, nothing taken away. The fights read: the active one, and any active when the turn began.
 * Returns «Foe: weapon» for each addition (the turn's diagnostic). */
export function storyWeaponsAtTurnEnd(shadow: ShadowState, narration: string, give: GiveGear, activeAtStart: readonly string[] = []): string[] {
  const ids = [...new Set([...shadow.runtime.encounters.filter((row) => row.status === "active").map((row) => row.id), ...activeAtStart])];
  const ru = shadow.snapshot.settings.values.language === "ru";
  const added: string[] = [];
  for (const id of ids) {
    const state = readFight(shadow, id);
    if (!state?.foes.length || !narration.trim()) continue;
    const items = shadow.snapshot.items.filter((row) => row.campaign_id === shadow.campaignId && row.quantity > 0);
    const partyIds = new Set(shadow.partyIds());
    const party = [...partyIds].flatMap((pid) => { const row = shadow.entity(pid); return row ? [{ id: row.id, name: row.name }] : []; });
    const owns = (item: (typeof items)[number], who: (id: string) => boolean) => (!!item.owner_entity_id && who(item.owner_entity_id)) || (!!item.equipped_entity_id && who(item.equipped_entity_id));
    const held = new Map(state.foes.map((foe) => [foe.id, new Set([...weaponFamilies(foe.block.weapon), ...items.filter((item) => owns(item, (x) => x === foe.id)).flatMap((item) => [...weaponFamilies(item.name)])])]));
    const partyHeld = new Set(items.filter((item) => owns(item, (x) => partyIds.has(x))).flatMap((item) => [...weaponFamilies(item.name)]));
    const found = storyWeapons({ narration, foes: state.foes.map((foe) => ({ id: foe.id, name: foe.name })), party, held, partyHeld });
    for (const row of found) {
      const foe = state.foes.find((f) => f.id === row.foeId);
      if (!foe || !shadow.entity(foe.id)) continue;
      const name = weaponName(row.family, ru);
      const statblock = shadow.privateValue("npc", `statblock_${foe.id}`);
      const properties = weaponLine(typeof statblock === "string" ? statblock : null, row.family);
      // held in hand where its hands are free; else carried (a weapon it already holds is never put away for it)
      const armed = shadow.snapshot.items.some((item) => item.campaign_id === shadow.campaignId && item.quantity > 0 && item.equipped_entity_id === foe.id && weaponFamilies(item.name).size > 0);
      give(foe.id, [{ name, kind: "weapon", equipped: !armed, ...(properties ? { properties } : {}) }]);
      const word = name.toLocaleLowerCase();
      const joined = foe.block.weapon ? `${foe.block.weapon}, ${word}` : word;
      if (joined.length <= 30) foe.block.weapon = joined;
      added.push(`${foe.name}: ${word}`);
    }
    if (found.length) saveFight(shadow, state);
  }
  return added;
}

// --- rests -------------------------------------------------------------------------------------------------------------------
/** Part 2 item 12: a long rest in a dangerous band may be interrupted — the server rolls the band's encounter chance once per
 * rest (a d6 at or under the band's danger); an interrupted rest recovers nothing and the DM narrates what came. */
function restWithBand(shadow: ShadowState, args: Args, ctx: FightContext, run: () => DmLoopReceiptResult): DmLoopReceiptResult {
  if (args.kind !== "long" || args.safe !== true) return run(); // an unsafe rest is the DM's own judgment already
  const ru = lang(ctx) === "ru";
  const here = shadow.snapshot.publicState.current_location_id;
  const party = shadow.partyIds().map((id) => shadow.entity(id)).filter((row): row is NonNullable<typeof row> => !!row);
  // MERGE_ROUND_3 seam 2: the rest's danger comes from the place's band where leveling runs (no flat 1-in-6 on the road).
  const band = fightBand({ party, placeId: here, onDungeonLevel: !!here && (ctx.dungeonLocations ?? []).includes(here), settlement: !!currentSettlement(shadow.snapshot),
    leveling: levelingBandInputOf(shadow, ctx.operationId) });
  if (band.restDanger <= 0) return run();
  const die = ctx.random(1, 7);
  const interrupted = die <= band.restDanger;
  if (interrupted) args.safe = false;
  const result = run();
  if (!result.ok) return result;
  const line = interrupted
    ? (ru ? `Отдых прерван: к6 = ${die} (≤ ${band.restDanger}, опасность места). Что-то приходит — расскажи; отдых не восстанавливает.` : `The rest is interrupted: d6 = ${die} (≤ ${band.restDanger}, the place's danger). Something comes — narrate it; the rest recovers nothing.`)
    : (ru ? `Бросок опасности отдыха: к6 = ${die} (> ${band.restDanger}) — ночь прошла спокойно.` : `The rest's danger roll: d6 = ${die} (> ${band.restDanger}) — the night passes quietly.`);
  return { ...result, summary: `${result.summary}\n${line}`, value: { ...result.value, restDanger: { die, chance: band.restDanger, interrupted } } as JsonObject,
    player: interrupted ? [result.player, ru ? "Отдых прерван" : "The rest is interrupted"].filter(Boolean).join(" · ") : result.player ?? null };
}
