// FIGHT_FEEL_1: the combat tool's new words, as schema only (no runtime imports, so the tool list carries them anywhere).
// Spread into `combat` in dm-loop/tools.ts: two actions (telegraph, plan), the start's fight fields, the hp row's stat
// block fields. Lean on purpose: the schema sits in every turn's cached prefix; bounds and shapes are the hooks' parsers'.
// A foe's want is named in the hp row at start; later the hooks read it from the plan's tactic words. Its role comes from
// the contour (the DM keeps one role for all with rolesKept).
import type { DmSchema } from "../server/dm/model/schema-compiler.ts";
import { WANTS } from "./stat-block.ts";

export const FIGHT_ACTIONS = ["telegraph", "plan"] as const;
const s = (description?: string): DmSchema => ({ type: "string", minLength: 1, maxLength: 240, ...(description ? { description } : {}) });
const opt = <T extends DmSchema>(schema: T): T => ({ ...schema, optional: true });
const pick = (values: readonly string[], description?: string): DmSchema => ({ type: "string", enum: [...values], ...(description ? { description } : {}) });
const int = (minimum: number, maximum: number, description?: string): DmSchema => ({ type: "integer", minimum, maximum, ...(description ? { description } : {}) });
const list = (items: DmSchema, maxItems: number, description?: string): DmSchema => ({ type: "array", maxItems, items, ...(description ? { description } : {}) });
const flag = (description?: string): DmSchema => opt({ type: "boolean", ...(description ? { description } : {}) });
const cell: DmSchema = { type: "array", minItems: 2, maxItems: 2, items: { type: "integer", minimum: 0, maximum: 59 } };
const ref: DmSchema = { type: "string", minLength: 1, maxLength: 200 };

/** Added to the hp row of `combat start`: the stat block as the fight reads it, and the DM's overrules. */
export const FIGHT_HP_ROW: Record<string, DmSchema> = {
  scores: opt({ type: "array", minItems: 6, maxItems: 6, items: { type: "integer", minimum: 1, maximum: 30 }, description: "STR DEX CON INT WIS CHA." }),
  traits: opt(list(s(), 12, "Trait names; also Mindless, Fanatic, Disciplined, Leader, Scavenger.")),
  cr: opt({ type: "string", minLength: 1, maxLength: 5 }),
  villainActions: opt(list(s(), 3, "A boss: rounds 1–3.")),
  boss: flag("false: not the boss (a High fight's leader is one by default)."),
  tactic: opt(s()),
  want: opt(pick(WANTS)),
  breaks: opt(s()),
};
/** Added to the combat tool's top-level parameters. */
export const FIGHT_FIELDS: Record<string, DmSchema> = {
  fightKind: opt(pick(["set-piece", "road", "boss"])),
  objective: opt({ type: "object", properties: { text: s(), rounds: opt(int(1, 20)) } }),
  plan: opt(list(s(), 5)),
  clocks: opt(list({ type: "object", properties: { label: s(), rounds: int(1, 10), lands: opt(s()),
    kind: opt(pick(["difficult", "burning", "wall", "cover"])), cells: opt(list(cell, 120, "Terrain laid over the rounds.")) } }, 4)),
  reinforcements: opt(list({ type: "object", properties: { refs: list(ref, 8), cells: list(cell, 8), inRounds: opt(int(1, 10)) } }, 3)),
  deliberate: flag(),
  rolesKept: flag(),
  step: opt(int(1, 5)),
  stepStatus: opt(pick(["followed", "changed"])),
  villainAction: opt(int(1, 3)),
  objectiveStatus: opt(pick(["met", "lost"])),
  call: flag(),
  moraleRefs: opt(list(ref, 8)),
  tactic: opt(s()),
  breaks: opt(s()),
};

export const FIGHT_DESCRIPTION = " Fight. start: fightKind (road: a Moderate budget, else High), objective (beyond killing; rounds to hold), plan (3–5 moves, private), clocks (tick each round; cells: terrain laid in order), reinforcements (inRounds, else on a call), deliberate (deadly beyond the factor), rolesKept; hp rows: scores, traits, cr, villainActions (a boss), your tactic, want, breaks. The server answers each foe's line and rolls morale. telegraph: a big move a round ahead (actorRef, text). plan: step + stepStatus (+ reason), villainAction, objectiveStatus, call, moraleRefs, a foe's tactic or breaks (actorRef).";
