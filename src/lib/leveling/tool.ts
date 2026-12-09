// LEVELING_1: the `level` tool's executor (award, beat, reach, offer, band; take — the «Level up» card's, the server's own)
// and the record's read/write through the turn's shadow. Only consistency and the caps are refused: the beats, the bands
// and the offer are the DM's design. Hooked into the DM loop by `case "level"` in src/lib/gameplay/dm-loop/execute.ts.
import type { JsonObject } from "../gameplay/contracts.ts";
import type { Entity } from "../persistence/contracts.ts";
import type { DmLoopReceiptResult } from "../gameplay/dm-loop/contracts.ts";
import type { ToolContext } from "../gameplay/dm-loop/execute.ts";
import { reject, ToolReject, type ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { patchSheet, type AnySheet } from "../inventory/sheet.ts";
import { abilityMod, classOf } from "../live2d/battle/rules-5e.ts";
import { bandLine } from "./bands.ts";
import { awardCap, paceWord, schedule } from "./pace.ts";
import { gameTurnOf, levelingOn, liftToFloor, progressOf, settleQuestBeats, xpFor, type LevelProgress } from "./progress.ts";
import { LEVELING_KEY, parseRecord, emptyRecord, pushAward, serializeRecord, type LevelingRecord } from "./record.ts";
import { picksValid } from "./public.ts";
import { HIT_DIE, MAX_LEVEL } from "./tables.ts";

/** The server's own `level take` call id (the answer turn's first receipt; never the model's). */
export const LEVEL_UP_CALL = "level-up";

type Args = Record<string, unknown>;
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : null);
const KEY = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const ok = (value: JsonObject, summary: string, player: string | null = null): DmLoopReceiptResult => ({ ok: true, value, summary, check: null, player });

// --- the record through the shadow ----------------------------------------------------------------------------
export function recordIn(shadow: ShadowState): LevelingRecord {
  const raw = shadow.privateValue("fact", LEVELING_KEY);
  if (typeof raw !== "string" || !raw) return emptyRecord();
  try { return parseRecord(JSON.parse(raw)); } catch { return emptyRecord(); }
}
export const hasRecordIn = (shadow: ShadowState) => typeof shadow.privateValue("fact", LEVELING_KEY) === "string";
export const writeRecord = (shadow: ShadowState, record: LevelingRecord) => shadow.setPrivate("fact", LEVELING_KEY, serializeRecord(record));

const sheetOf = (entity: Entity) => (entity.character_sheet ?? null) as (AnySheet & { attributes?: { constitution?: number } | null }) | null;
export const sheetLevelOf = (entity: Entity): number | null => {
  const level = sheetOf(entity)?.level;
  return typeof level === "number" && Number.isInteger(level) && level >= 1 ? Math.min(MAX_LEVEL, level) : null;
};
/** The hero's hit die (5e class by the sheet's role; 8 when the class is not named) and Constitution modifier. */
export function cardDice(hero: Entity): { hitDie: number; con: number } {
  const sheet = sheetOf(hero);
  const cls = classOf(sheet?.role ?? null);
  const score = sheet?.attributes?.constitution;
  return { hitDie: (cls && HIT_DIE[cls]) || 8, con: typeof score === "number" && Number.isFinite(score) ? abilityMod(score) : 0 };
}
/** Where the party stands, read inside a turn (this turn's own changes included). */
export function progressIn(shadow: ShadowState, operationId: string, record: LevelingRecord = recordIn(shadow)): LevelProgress {
  const hero = shadow.hero();
  return progressOf(record, { level: sheetLevelOf(hero), quests: shadow.snapshot.quests, turn: gameTurnOf({ runtime: shadow.runtime }, operationId),
    on: levelingOn({ snapshot: shadow.snapshot, runtime: shadow.runtime }), heroId: hero.id, heroName: hero.name });
}
const onlyOn = (shadow: ShadowState) => reject(levelingOn({ snapshot: shadow.snapshot, runtime: shadow.runtime }),
  "Leveling runs only in a D&D 5e campaign whose hero's sheet has a level.", "Narrate progress without the level tool here.");

/** The words after a change that may have earned a level: the card waits for the player; the DM gives it its features. */
export function earnedNote(before: LevelProgress, after: LevelProgress): string {
  if (after.earned <= before.earned) return "";
  return ` Level ${after.earned} is earned: the player's «Level up» card waits until they press it (a rest, a quiet beat — their choice). Give it the level's features and choices with level offer; narrate nothing of the level-up until they take it.`;
}

// --- the tool -------------------------------------------------------------------------------------------------
export function levelTool(shadow: ShadowState, args: Args, ctx: ToolContext, server: boolean): DmLoopReceiptResult {
  const action = str(args.action);
  const ru = ctx.language === "ru";
  const record = recordIn(shadow);
  const turn = gameTurnOf({ runtime: shadow.runtime }, ctx.input.operationId);
  if (settleQuestBeats(record, shadow.snapshot.quests, turn)) writeRecord(shadow, record);
  if (action === "take") {
    reject(server, "take is the player's «Level up» card; the server calls it when they press it.", "reach the beat (or let the XP fill) and offer the level's features instead.");
    return takeLevel(shadow, args, ctx, record, turn);
  }
  onlyOn(shadow);
  const before = progressIn(shadow, ctx.input.operationId, record);

  if (action === "award") {
    const xp = int(args.xp);
    const reason = str(args.reason, 160);
    reject(xp !== null && xp > 0, "award needs xp (a whole number above 0).");
    reject(reason, "award needs a reason (what earned it; the player sees it).");
    const cap = awardCap(before.earned);
    const given = ctx.receipts.filter((row) => row.call.name === "level" && row.result.ok && row.result.value.kind === "award").reduce((sum, row) => sum + Number(row.result.ok ? row.result.value.xp : 0), 0);
    reject(given + xp! <= cap, `Small awards are capped at ${cap} XP a turn at level ${before.earned} (${given} given this turn).`,
      `Give at most ${Math.max(0, cap - given)} now. A fight gives its stat blocks' XP by itself at combat end.`);
    // MERGE_ROUND_3: XP counts from the earned level's floor (a hero whose sheet starts at level 3 starts at 900, not 0)
    liftToFloor(record, before);
    // Never more than a level ahead of the earned one: the bar cannot run past the level after next.
    const room = Math.max(0, xpFor(Math.min(record.cap, before.earned + 2)) - 1 - record.xp);
    const gained = Math.min(xp!, room);
    record.xp += gained;
    pushAward(record, { turn, xp: gained, kind: "award", why: reason });
    writeRecord(shadow, record);
    const after = progressIn(shadow, ctx.input.operationId, record);
    return ok({ kind: "award", xp: gained, total: after.xp, next: after.next }, `+${gained} XP (${reason}); the bar: ${after.xp}/${after.next ?? "cap"}.${earnedNote(before, after)}`,
      ru ? `Опыт +${gained} — ${reason}` : `+${gained} experience — ${reason}`);
  }

  if (action === "beat") {
    const key = str(args.key, 60);
    const level = int(args.level);
    reject(KEY.test(key), "beat needs a key (lower-case letters, digits, - and _).");
    reject(level !== null && level >= 2 && level <= record.cap, `beat: level is the level it grants, 2 to the campaign's cap ${record.cap}.`);
    const title = str(args.title, 160);
    reject(title, "beat needs a title (what the beat is).");
    const at = record.beats.find((row) => row.key === key);
    reject(!at || at.reachedTurn === null, `The beat «${key}» was already reached on turn ${at?.reachedTurn}.`);
    const questId = args.questRef !== undefined ? shadow.resolve(args.questRef, ["quests"], "questRef").id : at?.questId ?? null;
    const placeId = args.placeRef !== undefined ? shadow.resolve(args.placeRef, ["locations"], "placeRef").id : at?.placeId ?? null;
    const beat = { key, title, level: level!, questId, placeId, reachedTurn: null };
    record.beats = at ? record.beats.map((row) => (row.key === key ? beat : row)) : [...record.beats, beat];
    writeRecord(shadow, record);
    const due = schedule(record.cap)[level!];
    const levels = [...new Set(record.beats.filter((row) => row.reachedTurn === null).map((row) => row.level))].sort((a, b) => a - b);
    return ok({ kind: "beat", key, level: level! }, `Beat «${title}» planned: it grants level ${level} (the pace has level ${level} around turn ${due}; now turn ${turn}). Open beats for levels: ${levels.join(", ")}.`);
  }

  if (action === "reach") {
    const key = str(args.key, 60);
    const beat = record.beats.find((row) => row.key === key);
    reject(beat, `No beat «${key}» in the plan.`, `Planned: ${record.beats.filter((row) => row.reachedTurn === null).map((row) => row.key).join(", ") || "none"} — plan it with level beat first.`);
    reject(beat!.reachedTurn === null, `The beat «${key}» was already reached on turn ${beat!.reachedTurn}.`);
    beat!.reachedTurn = turn;
    const target = Math.min(beat!.level, record.cap);
    const lift = Math.max(0, xpFor(target) - record.xp);
    if (lift) { record.xp += lift; pushAward(record, { turn, xp: lift, kind: "beat", why: beat!.title }); }
    writeRecord(shadow, record);
    const after = progressIn(shadow, ctx.input.operationId, record);
    const pace = paceWord(before.level, before.turnsAtLevel);
    return ok({ kind: "reach", key, level: target, earned: after.earned }, `Beat «${beat!.title}» reached (turn ${turn}; ${before.turnsAtLevel} turns at level ${before.level}, the pace ~${pace.due}: ${pace.state}).${earnedNote(before, after) || " No new level: the party is already there."}`,
      after.earned > before.earned ? (ru ? `Заслужен ${after.earned}-й уровень` : `Level ${after.earned} is earned`) : null);
  }

  if (action === "offer") {
    reject(before.earned > before.level, "No level is waiting on the card: offer comes when one is earned (a beat reached, the bar full).");
    const features = (Array.isArray(args.features) ? args.features : []).map((row) => str(row, 200)).filter(Boolean).slice(0, 8);
    const choices = (Array.isArray(args.choices) ? args.choices : []).flatMap((row) => {
      const c = row as { label?: unknown; options?: unknown };
      const options = [...new Set((Array.isArray(c.options) ? c.options : []).map((o) => str(o, 120)).filter((o) => o && !o.includes(" · ")))].slice(0, 8);
      return str(c.label, 80) && !str(c.label, 80).includes(":") ? [{ label: str(c.label, 80), options }] : [];
    });
    reject(choices.every((c) => c.options.length >= 2), "Each choice needs at least two options.");
    reject(features.length || choices.length, "offer needs the level's features or its choices.");
    const hitDie = int(args.hitDie);
    reject(hitDie === null || [4, 6, 8, 10, 12].includes(hitDie), "hitDie: 4, 6, 8, 10 or 12.");
    record.offer = { level: before.level + 1, features, choices: choices.slice(0, 4), hitDie };
    writeRecord(shadow, record);
    return ok({ kind: "offer", level: before.level + 1 }, `The «Level up» card for level ${before.level + 1} now shows ${features.length} feature(s) and ${choices.length} choice(s); the player takes it when they choose.`);
  }

  if (action === "band") {
    const place = shadow.resolve(args.placeRef, ["locations"], "placeRef");
    const min = int(args.min);
    reject(min !== null && min >= 1 && min <= MAX_LEVEL, "band needs min (a level, 1 to 20).");
    const max = int(args.max) ?? min!;
    reject(max >= min! && max <= MAX_LEVEL, "band: max is at least min.");
    const held = record.bands[place.id];
    if (held?.locked != null) reject(held.locked >= min! && held.locked <= max, `This place's band was locked at ${held.locked} on the first visit; the place keeps it.`,
      "A band is the place's own: it never moves to the party's level. Change the word only, or give a range that holds it.");
    const word = args.word !== undefined ? str(args.word, 160) : held?.word ?? "";
    record.bands[place.id] = { min: min!, max, word, locked: held?.locked ?? (min === max ? min! : null) };
    writeRecord(shadow, record);
    const name = shadow.snapshot.locations.find((row) => row.id === place.id)?.name ?? place.id;
    return ok({ kind: "band", placeId: place.id, min: min!, max }, `Band set. ${bandLine(name, record.bands[place.id], before.earned)}`);
  }
  throw new ToolReject(`Unknown level action "${action}".`);
}

/** The «Level up» card pressed: the next level taken — the hit die rolled on the server (+ Constitution, at least 1), the
 * sheet's level and the picks written, the hit points raised. The answer turn's first receipt (level-up.ts). */
function takeLevel(shadow: ShadowState, args: Args, ctx: ToolContext, record: LevelingRecord, turn: number): DmLoopReceiptResult {
  onlyOn(shadow);
  const progress = progressIn(shadow, ctx.input.operationId, record);
  const level = int(args.level);
  reject(level === progress.level + 1 && progress.earned >= level, `Level ${level} is not waiting on the card (taken ${progress.level}, earned ${progress.earned}).`);
  const hero = shadow.hero();
  const dice = cardDice(hero);
  const offer = record.offer && record.offer.level === level ? record.offer : null;
  const sides = offer?.hitDie ?? dice.hitDie;
  const picks = (Array.isArray(args.picks) ? args.picks : []).map((row) => ({ label: str((row as { label?: unknown }).label, 80), option: str((row as { option?: unknown }).option, 120) }));
  reject(picksValid({ choices: offer?.choices ?? [] }, picks), "The card's choices were not all answered with their own options.");
  // MERGE_ROUND_3 decision 7: rolled on the card, a 1 rerolled once (the second roll stands, a 1 included)
  const first = ctx.random(1, sides + 1);
  const die = first === 1 ? ctx.random(1, sides + 1) : first;
  const rerolled = first === 1 ? " (a 1, rerolled)" : "";
  const gain = Math.max(1, die + dice.con);
  const before = sheetOf(hero) as AnySheet | null;
  const lines = [...(offer?.features ?? []), ...picks.map((pick) => `${pick.label}: ${pick.option}`)].map((line) => `${ctx.language === "ru" ? "Ур." : "Lv"} ${level} — ${line}`.slice(0, 200));
  // The database keeps 40 lines a list, each once (rpg_private.sheet_valid): the newest level's lines win the room.
  const abilities = [...new Set([...((before as { abilities?: string[] } | null)?.abilities ?? []), ...lines])].slice(-40);
  const sheet = patchSheet(before, { level: level!, ...(lines.length ? { abilities } : {}) });
  const maxHp = (hero.max_hp ?? 0) + gain;
  const hp = Math.min(maxHp, (hero.hp ?? hero.max_hp ?? 0) + gain);
  shadow.apply({ family: "entities", id: hero.id, expectedRevision: hero.revision,
    values: { character_sheet: sheet as unknown as JsonObject, ...(hero.max_hp !== null ? { max_hp: maxHp, hp } : {}) } });
  record.taken = [...record.taken, { level: level!, turn, die, sides, con: dice.con, gain, picks: picks.map((pick) => `${pick.label}: ${pick.option}`), ...(first === 1 ? { rerolled: 1 } : {}) }];
  record.levelTurn = turn;
  record.offer = null;
  writeRecord(shadow, record);
  const con = dice.con ? ` ${dice.con < 0 ? "−" : "+"} ${Math.abs(dice.con)}` : "";
  const ru = ctx.language === "ru";
  const rolled = first === 1 ? (ru ? `1 → ${die}` : `1 → ${die}`) : `${die}`;
  const hpText = hero.max_hp !== null ? (ru ? `хиты +${gain} (к${sides}: ${rolled}${con ? `${con} Тел` : ""}) — ${maxHp}` : `hit points +${gain} (d${sides}: ${rolled}${con ? `${con} Con` : ""}) — ${maxHp}`)
    : (ru ? `хиты +${gain} (к${sides}: ${rolled}${con ? `${con} Тел` : ""})` : `hit points +${gain} (d${sides}: ${rolled}${con ? `${con} Con` : ""})`);
  return ok({ kind: "take", level: level!, die, sides, con: dice.con, gain, maxHp: hero.max_hp !== null ? maxHp : null, features: offer?.features ?? [], picks: picks.map((pick) => `${pick.label}: ${pick.option}`), ...(first === 1 ? { rerolled: 1 } : {}) },
    `${hero.name} takes level ${level}: hit points +${gain} (d${sides} rolled ${die}${rerolled}${con}${hero.max_hp !== null ? `, now ${maxHp}` : ""})${lines.length ? `; on the sheet: ${lines.join("; ")}` : ""}.`,
    `${ru ? `${hero.name}: ${level}-й уровень` : `${hero.name}: level ${level}`} · ${hpText}`);
}

/** Where leveling runs (and the campaign has its record), the hero's level comes through the player's «Level up» card:
 * a sheet change of the hero's level by the DM is refused alone (the owner's own correction in the sheet editor stands). */
export function heroLevelGuard(shadow: ShadowState, hero: Entity, level: unknown): void {
  if (level === undefined || level === null || !hasRecordIn(shadow) || !levelingOn({ snapshot: shadow.snapshot, runtime: shadow.runtime })) return;
  reject(level === sheetLevelOf(hero), `${hero.name}'s level comes through the player's «Level up» card, not the sheet.`,
    "Reach the beat (level reach) or let the bar fill; offer the level's features with level offer; the player takes it when they choose.");
}
