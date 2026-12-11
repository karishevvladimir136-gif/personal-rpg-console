// FIGHT_FEEL_1: the fight's private state — the DM's side of one encounter, kept apart from the public battlefield
// (`public_field`, `public_resources` go to every client): each foe's stat block as read, its want and contour inputs,
// the boss's plan and villain actions, the objective, the clocks, the reinforcements, the telegraphs, the morale rolls,
// the turn-ending asks, and the counts the report reads. Stored as one private note, `npc.fight_<encounterId>` (the
// private bucket the commit already saves, never the generic notes list — privateNotes reads fact/clock/consequence
// only), one patch per turn however many calls touch it. Bounded to the private note's 6 000 characters. Pure.
import type { Difficulty, FightKind } from "./band.ts";
import { WANTS, ROLES, type FoeBlock, type Role, type Want, type Scores, ABILITY_KEYS } from "./stat-block.ts";

export const FIGHT_KEY_PREFIX = "fight_";
export const fightKey = (encounterId: string) => `${FIGHT_KEY_PREFIX}${encounterId}`;
export const PRIVATE_NOTE_MAX = 6000;

export type MoraleEvent = "leader" | "heavy" | "aim" | "half" | "dm" | "bloodied";
export type MoraleResponse = "flee" | "withdraw" | "surrender" | "call" | "hide";
export type MoraleRoll = { round: number; event: MoraleEvent; roll: number; total: number; dc: number; broke: boolean; response: MoraleResponse | null };
export type Telegraph = { text: string; round: number; op: string; asked: boolean; landed: boolean; answered: boolean };
export type FoeState = {
  id: string;
  name: string;
  block: FoeBlock;
  modelWords: string[];
  /** The party member who last hurt it (the «one who hurt it» of target choice, the stalked one of a withdrawal). */
  hitBy: string | null;
  /** Damage since the active fighter last changed (heavy damage in one turn: ≥ half of max). */
  took: number;
  down: boolean;
  broken: { round: number; response: MoraleResponse } | null;
  telegraph: Telegraph | null;
  morale: MoraleRoll[];
  /** Villain actions announced (round numbers) and used. */
  vaAnnounced: number[];
  vaUsed: number[];
  looted: string[];
  /** MERGE_ROUND_4 item 2: what the party took from this body (things and coins, by name), for the report's «looted». */
  robbed: string[];
  /** MERGE_ROUND_4 Part 2 item 8: dead outright by massive damage (5e: dropped to 0 with damage left ≥ its maximum). */
  outright: boolean;
};
export type Clock = { key: string; label: string; left: number; lands: string; grow: { key: string; kind: "difficult" | "burning" | "wall" | "cover"; cells: [number, number][]; perRound: number; laid: number } | null; done: boolean };
export type Reinforcement = { key: string; refs: string[]; cells: [number, number][]; inRounds: number; onCall: boolean; due: number | null; arrived: boolean };
export type PlanStep = { text: string; status: "open" | "followed" | "changed"; reason: string | null };
export type Pause = { op: string; kind: "killing-blow" | "death" | "wipe"; who: string; refused: boolean };
export type FightState = {
  v: 1;
  encounterId: string;
  startedOp: string;
  startedRound: number;
  kind: FightKind;
  deliberate: boolean;
  rolesKept: boolean;
  objective: { text: string; rounds: number | null; status: "open" | "met" | "lost"; round: number | null } | null;
  plan: PlanStep[];
  clocks: Clock[];
  reinforcements: Reinforcement[];
  foes: FoeState[];
  budget: { line: string; difficulty: Difficulty | "above high"; aimed: Difficulty } | null;
  halfRolled: boolean;
  activeId: string | null;
  pause: Pause | null;
  /** The killing-blow asks and the deaths told, by name, for the report. */
  asks: string[];
  deaths: string[];
  wipe: { op: string; mode: "saves" | "heroic"; round: number } | null;
  /** Hit points the party lost in this fight (the report's «party HP spent»). */
  partyHp: number;
  end: { outcome: string; by: "objective" | "last-foe" | "party-down" | "foes-broke" | "other"; round: number } | null;
  /** DM_PROMPT_DIET_1 D′ fix 3: the foe the server made the boss by default (a High or deadly fight's leader), or null. */
  defaultBoss: string | null;
  /** MERGE_ROUND_4 item 4: the fight's own clock — the world minute it began at and the seconds since (6 a round). */
  clock: { startMinutes: number; seconds: number } | null;
  /** MERGE_ROUND_4 item 3: the round the hero last acted in, and the turn (operation) that did it — a new turn's attack in
   * the same round is asked once to move the round first (combat next_turn). */
  heroActed: { op: string; round: number } | null;
};

export function newFightState(input: { encounterId: string; op: string; round: number; kind: FightKind }): FightState {
  return { v: 1, encounterId: input.encounterId, startedOp: input.op, startedRound: input.round, kind: input.kind, deliberate: false, rolesKept: false,
    objective: null, plan: [], clocks: [], reinforcements: [], foes: [], budget: null, halfRolled: false, activeId: null, pause: null, asks: [], deaths: [], wipe: null, partyHp: 0, end: null, defaultBoss: null,
    clock: null, heroActed: null };
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : fallback);
const cells = (v: unknown): [number, number][] => (Array.isArray(v) ? v.flatMap((c) => (Array.isArray(c) && c.length === 2 && Number.isInteger(c[0]) && Number.isInteger(c[1]) ? [[c[0], c[1]] as [number, number]] : [])).slice(0, 120) : []);
const scoresOf = (v: unknown): Scores | null => (Array.isArray(v) && v.length === 6 && v.every((n) => typeof n === "number") ? Object.fromEntries(ABILITY_KEYS.map((k, i) => [k, v[i] as number])) as Scores
  : isRecord(v) && ABILITY_KEYS.every((k) => typeof v[k] === "number") ? Object.fromEntries(ABILITY_KEYS.map((k) => [k, v[k] as number])) as Scores : null);
/** The stored form is compact: nulls, falses, empty strings and lists are left out (the parser's defaults), the scores
 * are one array, and the block's name is the foe's. */
const compact = (key: string, value: unknown): unknown => {
  if (value === null || value === false || value === "" || (Array.isArray(value) && value.length === 0)) return undefined;
  if (key === "scores" && isRecord(value)) return ABILITY_KEYS.map((k) => value[k]);
  return value;
};
const stringify = (state: FightState) => JSON.stringify({ ...state, foes: state.foes.map((foe) => ({ ...foe, block: { ...foe.block, name: undefined } })) }, compact);

function parseBlock(v: unknown, name: string): FoeBlock {
  const b = isRecord(v) ? v : {};
  return { name, kind: str(b.kind, 40) || null, scores: scoresOf(b.scores), traits: Array.isArray(b.traits) ? b.traits.map((t) => str(t, 40)).filter(Boolean).slice(0, 12) : [],
    cr: typeof b.cr === "number" ? b.cr : null, xp: typeof b.xp === "number" ? b.xp : null, hpMax: typeof b.hpMax === "number" ? b.hpMax : null,
    ranged: typeof b.ranged === "boolean" ? b.ranged : null, boss: b.boss === true,
    villainActions: Array.isArray(b.villainActions) ? b.villainActions.map((t) => str(t, 200)).filter(Boolean).slice(0, 3) : [],
    tactic: str(b.tactic, 240) || null, want: (WANTS as readonly string[]).includes(String(b.want)) ? b.want as Want : null,
    breaks: str(b.breaks, 200) || null, role: (ROLES as readonly string[]).includes(String(b.role)) ? b.role as Role : null, weapon: str(b.weapon, 30) || null };
}

export function parseFightState(raw: unknown): FightState | null {
  let v: unknown = raw;
  if (typeof raw === "string") { try { v = JSON.parse(raw); } catch { return null; } }
  if (!isRecord(v) || v.v !== 1 || typeof v.encounterId !== "string") return null;
  const foes = Array.isArray(v.foes) ? v.foes.flatMap((f): FoeState[] => {
    if (!isRecord(f) || typeof f.id !== "string") return [];
    const name = str(f.name, 80) || "?";
    return [{ id: f.id, name, block: parseBlock(f.block, name), modelWords: Array.isArray(f.modelWords) ? f.modelWords.map((t) => str(t, 160)).filter(Boolean).slice(0, 4) : [],
      hitBy: typeof f.hitBy === "string" ? f.hitBy : null, took: Math.max(0, int(f.took, 0)), down: f.down === true,
      broken: isRecord(f.broken) ? { round: int(f.broken.round, 0), response: String(f.broken.response) as MoraleResponse } : null,
      telegraph: isRecord(f.telegraph) ? { text: str(f.telegraph.text, 200), round: int(f.telegraph.round, 0), op: String(f.telegraph.op ?? ""), asked: f.telegraph.asked === true, landed: f.telegraph.landed === true, answered: f.telegraph.answered === true } : null,
      morale: Array.isArray(f.morale) ? f.morale.filter(isRecord).map((m) => ({ round: int(m.round, 0), event: String(m.event) as MoraleEvent, roll: int(m.roll, 0), total: int(m.total, 0), dc: int(m.dc, 10), broke: m.broke === true, response: (m.response ?? null) as MoraleResponse | null })).slice(-6) : [],
      vaAnnounced: Array.isArray(f.vaAnnounced) ? f.vaAnnounced.filter((n): n is number => typeof n === "number") : [],
      vaUsed: Array.isArray(f.vaUsed) ? f.vaUsed.filter((n): n is number => typeof n === "number") : [],
      looted: Array.isArray(f.looted) ? f.looted.map((t) => str(t, 80)).filter(Boolean).slice(0, 6) : [],
      robbed: Array.isArray(f.robbed) ? f.robbed.map((t) => str(t, 80)).filter(Boolean).slice(0, 8) : [], outright: f.outright === true }];
  }).slice(0, 20) : [];
  const objective = isRecord(v.objective) && str(v.objective.text, 200) ? { text: str(v.objective.text, 200), rounds: typeof v.objective.rounds === "number" ? v.objective.rounds : null,
    status: (["open", "met", "lost"].includes(String(v.objective.status)) ? v.objective.status : "open") as "open" | "met" | "lost", round: typeof v.objective.round === "number" ? v.objective.round : null } : null;
  return {
    v: 1, encounterId: v.encounterId, startedOp: String(v.startedOp ?? ""), startedRound: int(v.startedRound, 1),
    kind: (["set-piece", "road", "boss"].includes(String(v.kind)) ? v.kind : "road") as FightKind, deliberate: v.deliberate === true, rolesKept: v.rolesKept === true,
    objective,
    plan: Array.isArray(v.plan) ? v.plan.filter(isRecord).map((p) => ({ text: str(p.text, 200), status: (["open", "followed", "changed"].includes(String(p.status)) ? p.status : "open") as PlanStep["status"], reason: str(p.reason, 200) || null })).filter((p) => p.text).slice(0, 5) : [],
    clocks: Array.isArray(v.clocks) ? v.clocks.filter(isRecord).map((c) => ({ key: str(c.key, 40), label: str(c.label, 80), left: int(c.left, 0), lands: str(c.lands, 200), done: c.done === true,
      grow: isRecord(c.grow) ? { key: str(c.grow.key, 60), kind: (["difficult", "burning", "wall", "cover"].includes(String(c.grow.kind)) ? c.grow.kind : "difficult") as "difficult", cells: cells(c.grow.cells), perRound: Math.max(1, int(c.grow.perRound, 1)), laid: Math.max(0, int(c.grow.laid, 0)) } : null })).slice(0, 4) : [],
    reinforcements: Array.isArray(v.reinforcements) ? v.reinforcements.filter(isRecord).map((r) => ({ key: str(r.key, 40), refs: Array.isArray(r.refs) ? r.refs.filter((x): x is string => typeof x === "string").slice(0, 8) : [],
      cells: cells(r.cells), inRounds: Math.max(0, int(r.inRounds, 2)), onCall: r.onCall === true, due: typeof r.due === "number" ? r.due : null, arrived: r.arrived === true })).slice(0, 3) : [],
    foes,
    budget: isRecord(v.budget) ? { line: str(v.budget.line, 400), difficulty: String(v.budget.difficulty) as Difficulty, aimed: String(v.budget.aimed) as Difficulty } : null,
    halfRolled: v.halfRolled === true, activeId: typeof v.activeId === "string" ? v.activeId : null,
    pause: isRecord(v.pause) ? { op: String(v.pause.op), kind: String(v.pause.kind) as Pause["kind"], who: str(v.pause.who, 80), refused: v.pause.refused === true } : null,
    asks: Array.isArray(v.asks) ? v.asks.map((t) => str(t, 80)).slice(-10) : [],
    deaths: Array.isArray(v.deaths) ? v.deaths.map((t) => str(t, 80)).slice(-10) : [],
    wipe: isRecord(v.wipe) ? { op: String(v.wipe.op), mode: v.wipe.mode === "heroic" ? "heroic" : "saves", round: int(v.wipe.round, 0) } : null,
    partyHp: Math.max(0, int(v.partyHp, 0)),
    end: isRecord(v.end) ? { outcome: str(v.end.outcome, 40), by: String(v.end.by) as NonNullable<FightState["end"]>["by"], round: int(v.end.round, 0) } : null,
    defaultBoss: typeof v.defaultBoss === "string" ? v.defaultBoss : null,
    clock: isRecord(v.clock) && typeof v.clock.startMinutes === "number" ? { startMinutes: int(v.clock.startMinutes, 0), seconds: Math.max(0, int(v.clock.seconds, 0)) } : null,
    heroActed: isRecord(v.heroActed) && typeof v.heroActed.op === "string" ? { op: v.heroActed.op, round: int(v.heroActed.round, 1) } : null,
  };
}

/** The stored text: compact JSON, trimmed to the private note's bound (the oldest morale lines and the plan's reasons go first). */
export function serializeFightState(state: FightState): string {
  let text = stringify(state);
  if (text.length <= PRIVATE_NOTE_MAX) return text;
  const slim: FightState = structuredClone(state);
  for (const foe of slim.foes) { foe.morale = foe.morale.slice(-2); foe.modelWords = foe.modelWords.slice(0, 1); foe.block.tactic = foe.block.tactic?.slice(0, 120) ?? null; }
  text = stringify(slim);
  if (text.length <= PRIVATE_NOTE_MAX) return text;
  for (const foe of slim.foes) { foe.modelWords = []; foe.block.villainActions = foe.block.villainActions.map((line) => line.slice(0, 80)); foe.block.traits = foe.block.traits.slice(0, 4); }
  slim.plan = slim.plan.map((step) => ({ ...step, text: step.text.slice(0, 80), reason: step.reason?.slice(0, 60) ?? null }));
  text = stringify(slim);
  if (text.length <= PRIVATE_NOTE_MAX) return text;
  for (const foe of slim.foes) {
    foe.name = foe.name.slice(0, 30); foe.morale = foe.morale.slice(-1); foe.looted = []; foe.robbed = (foe.robbed ?? []).slice(0, 2); foe.block.kind = null; foe.block.traits = foe.block.traits.slice(0, 2);
    foe.block.villainActions = foe.block.villainActions.map((line) => line.slice(0, 40)); foe.block.tactic = foe.block.tactic?.slice(0, 60) ?? null; foe.block.breaks = foe.block.breaks?.slice(0, 60) ?? null;
    if (foe.telegraph) foe.telegraph.text = foe.telegraph.text.slice(0, 60);
  }
  if (slim.budget) slim.budget.line = slim.budget.line.slice(0, 120);
  text = stringify(slim);
  // last: the fallen foes leave the note first, then the last-listed — the note stays valid JSON, never cut mid-way
  while (text.length > PRIVATE_NOTE_MAX && slim.foes.length) {
    const fallen = slim.foes.map((foe) => foe.down).lastIndexOf(true);
    slim.foes.splice(fallen >= 0 ? fallen : slim.foes.length - 1, 1);
    text = stringify(slim);
  }
  return text;
}

/** Every fight state stored in the private bucket, newest first by the order the notes were written. */
export function storedFights(privateState: Record<string, unknown>): FightState[] {
  const bucket = privateState.npc;
  if (!isRecord(bucket)) return [];
  return Object.entries(bucket).filter(([key]) => key.startsWith(FIGHT_KEY_PREFIX)).map(([, raw]) => parseFightState(raw)).filter((row): row is FightState => row !== null).reverse();
}
