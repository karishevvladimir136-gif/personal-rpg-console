// LEVELING_1 Parts 2–3, the fight's two moments, hooked into `combat` in src/lib/gameplay/dm-loop/execute.ts:
//   * start — the budget check (budget.ts) against the band of the fight's place (bands.ts), else the party's level: the
//     line goes back to the DM on the start's receipt; a fight deadly beyond the owner's factor is refused alone (the
//     ToolReject says why) unless `deliberate: true`; the rated foes are kept for the end;
//   * end — the fight's XP (the stat blocks', by CR) shared out per character, unless the party escaped.
import type { JsonObject } from "../gameplay/contracts.ts";
import type { ToolContext } from "../gameplay/dm-loop/execute.ts";
import { ToolReject, type ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { bandAt, bandLevel } from "./bands.ts";
import { checkFight, fightLine, refusalOf, type FoeIn } from "./budget.ts";
import { pushAward } from "./record.ts";
import { earnedNote, progressIn, recordIn, writeRecord } from "./tool.ts";
import { gameTurnOf, levelingOn, settleQuestBeats, xpFor } from "./progress.ts";

type HpRow = { actorRef?: unknown; max?: unknown; ac?: unknown; cr?: unknown; homebrew?: unknown; attack?: unknown; dpr?: unknown; kind?: unknown };
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** combat start: the budget check. Returns the line and the receipt's value (null when leveling does not run or no foe has a
 * row); throws the refusal when the fight is deadly beyond the factor and not deliberate. */
export function checkFightStart(shadow: ShadowState, args: Record<string, unknown>, ctx: ToolContext, input: { encounterId: string; locationId: string | null }):
  { line: string; value: JsonObject } | null {
  if (!levelingOn({ snapshot: shadow.snapshot, runtime: shadow.runtime })) return null;
  const party = new Set(shadow.partyIds());
  const rows = (Array.isArray(args.hp) ? args.hp as HpRow[] : []);
  const foes: FoeIn[] = rows.flatMap((row) => {
    const ref = shadow.resolve(row.actorRef, ["entities"], "hp.actorRef");
    if (party.has(ref.id)) return [];
    const entity = shadow.entity(ref.id);
    return [{ id: ref.id, name: entity?.name ?? ref.id, cr: row.cr, homebrew: row.homebrew === true, hp: num(row.max), ac: num(row.ac), attack: num(row.attack), dpr: num(row.dpr) }];
  });
  if (!foes.length) return null;
  const record = recordIn(shadow);
  const progress = progressIn(shadow, ctx.input.operationId, record);
  const held = bandAt(record, shadow.snapshot.locations, input.locationId);
  const level = held ? bandLevel(held.band, progress.earned) : progress.earned;
  const check = checkFight({ foes, bandLevel: level, partyLevel: progress.earned, partySize: party.size, deadlyFactor: record.deadlyFactor, deliberate: args.deliberate === true });
  if (check.refused) { const refusal = refusalOf(check, record.deadlyFactor); throw new ToolReject(refusal.reason, refusal.hint); }
  const line = `${fightLine(check)}${held ? "" : " (No band at this place: the party's level stands in for it.)"}`;
  if (check.counted.length) {
    record.fight = { encounterId: input.encounterId, foes: check.counted, rating: check.rating, bandLevel: level };
    writeRecord(shadow, record);
  }
  return { line, value: { xp: check.xp, rating: check.rating, bandLevel: level, partySize: party.size, low: check.band.low, moderate: check.band.moderate, high: check.band.high,
    ...(check.deliberate ? { deliberate: true } : {}), ...(check.unrated.length ? { unrated: check.unrated } : {}), ...(check.strays.length ? { strays: check.strays } : {}) } };
}

/** combat end: the fight's XP, per character (the foes' total over the party), unless the party escaped. */
export function fightXpAtEnd(shadow: ShadowState, ctx: ToolContext, encounterId: string, outcome: string): { line: string; chip: string | null; xp: number } | null {
  if (!levelingOn({ snapshot: shadow.snapshot, runtime: shadow.runtime })) return null;
  const record = recordIn(shadow);
  if (!record.fight || record.fight.encounterId !== encounterId) return null;
  settleQuestBeats(record, shadow.snapshot.quests, gameTurnOf({ runtime: shadow.runtime }, ctx.input.operationId));
  const fight = record.fight;
  record.fight = null;
  const before = progressIn(shadow, ctx.input.operationId, record);
  const total = fight.foes.reduce((sum, row) => sum + row.xp, 0);
  const size = Math.max(1, shadow.partyIds().length);
  const share = outcome === "escape" ? 0 : Math.floor(total / size);
  const gained = Math.min(share, Math.max(0, xpFor(Math.min(record.cap, before.earned + 2)) - 1 - record.xp));
  if (gained > 0) {
    record.xp += gained;
    const names = [...new Map(fight.foes.map((row) => [row.name, row])).keys()].slice(0, 4).join(", ");
    pushAward(record, { turn: before.turn, xp: gained, kind: "fight", why: names });
  }
  writeRecord(shadow, record);
  const after = progressIn(shadow, ctx.input.operationId, record);
  const ru = ctx.language === "ru";
  if (!gained) return { line: outcome === "escape" ? " No XP: the party escaped." : "", chip: null, xp: 0 };
  return { line: ` XP: ${total} for the fight, ${gained} each (${size} in the party); the bar ${after.xp}/${after.next ?? "cap"}.${earnedNote(before, after)}`,
    chip: ru ? `опыт +${gained}` : `+${gained} experience`, xp: gained };
}
