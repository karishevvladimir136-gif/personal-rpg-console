// Fronts have either a dramatic beat at session close or a physical deadline in world minutes.
// Only portents that landed are offered to the DM. All clocks live in DM-private cl_front_<key> facts.
import type { RuntimeSource } from "../server-contracts.ts";

export const FRONT_KEY_PREFIX = "cl_front_";
export const PORTENT_TURNS = 3;
export const FRONTS_MAX = 5;

/** A portent (or, with index -1, the doom itself) that landed and is waiting to be shown. `sinceTurn`: the first game turn
 * it can be shown on; `late`: three turns passed without it. */
export type PendingPortent = { index: number; sinceTurn: number; late: boolean };
export type Front = {
  key: string; threat: string; doom: string; people: string[];
  segments: number; filled: number; portents: string[];
  /** How many portents have landed (in order). */
  landed: number;
  pending: PendingPortent[];
  /** Portents the hero has been shown; late: those shown after the three turns, or not at all. */
  shown: number; late: number;
  /** The DM's marks of the open session: the hero acted against the front / touched it. */
  stance: { session: string; against: boolean; touched: boolean } | null;
  /** The last session the clock was advanced for (an advance happens once a session). */
  lastSession: string | null;
  /** Absent on dramatic and historical fronts. cursor is the minute of the last complete segment. */
  timed?: { minutesPerSegment: number; cursor: number | null };
  done: boolean;
};

const flat = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const keyOf = (value: unknown) => flat(value, 40).toLowerCase().replace(/[^a-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");

function timing(interval: unknown, since: unknown): Pick<Front, "timed"> {
  if (typeof interval !== "number" || !Number.isSafeInteger(interval) || interval <= 0) return {};
  const cursor = typeof since === "number" && Number.isSafeInteger(since) && since >= 0 ? since : null;
  return { timed: { minutesPerSegment: interval, cursor } };
}

/** The prep's `fronts` (three to five; a clock of 4–8 segments; three or four portents). */
export function parsePrepFronts(value: unknown): Front[] {
  const seen = new Set<string>();
  return (Array.isArray(value) ? value : []).flatMap((raw) => {
    const row = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const key = keyOf(row.key), threat = flat(row.threat, 240), doom = flat(row.impendingDoom ?? row.doom, 300);
    const portents = (Array.isArray(row.grimPortents) ? row.grimPortents : []).map((item) => flat(item, 240)).filter(Boolean).slice(0, 4);
    if (!key || seen.has(key) || !threat || !doom || portents.length < 2) return [];
    seen.add(key);
    const segments = Math.min(8, Math.max(4, Math.round(Number(row.segments) || 6)));
    const people = (Array.isArray(row.people) ? row.people : []).map((item) => flat(item, 80)).filter(Boolean).slice(0, 4);
    return [{ key, threat, doom, people, ...timing(row.minutesPerSegment, null), segments, filled: 0, portents, landed: 0, pending: [], shown: 0, late: 0, stance: null, lastSession: null, done: false }];
  }).slice(0, FRONTS_MAX);
}

/** The segment at which portent `index` (0-based) lands: the portents are spread evenly before the doom. */
export const portentAt = (front: Pick<Front, "segments" | "portents">, index: number) => Math.max(1, Math.ceil(((index + 1) * front.segments) / (front.portents.length + 1)));

/** How far a front moves for the session that just closed: none while the hero acted against it; two when the hero has
 * been shown it and did not touch it this session (ignored); one otherwise. */
export function frontStep(front: Front, sessionId: string): 0 | 1 | 2 {
  if (front.done || front.timed) return 0;
  const stance = front.stance?.session === sessionId ? front.stance : null;
  if (stance?.against) return 0;
  return front.shown > 0 && !stance?.touched ? 2 : 1;
}

export type FrontMove = { key: string; threat: string; step: number; filled: number; segments: number; landed: string[]; doom: string | null };
/** Settle elapsed time after a game turn (sessionId null) or at session close. A physical intervention
 * holds the minutes spent in that turn. Session changes and mere interest cannot speed a deadline up. */
export function advanceFronts(fronts: readonly Front[], sessionId: string | null, nextTurn: number, worldMinutes?: number, turnStart?: number): { fronts: Front[]; moves: FrontMove[] } {
  const moves: FrontMove[] = [];
  const next = fronts.map((front) => {
    let step: number;
    if (front.timed) {
      if (front.done || worldMinutes === undefined || !Number.isSafeInteger(worldMinutes) || worldMinutes < 0) return front;
      const { minutesPerSegment, cursor } = front.timed;
      const start = cursor ?? turnStart ?? worldMinutes;
      const held = front.stance?.against ? Math.max(0, worldMinutes - Math.max(start, turnStart ?? worldMinutes)) : 0;
      const elapsed = Math.max(0, worldMinutes - start - held);
      step = Math.min(front.segments - front.filled, Math.floor(elapsed / minutesPerSegment));
      front = { ...front, timed: { minutesPerSegment, cursor: start + held + step * minutesPerSegment }, stance: null };
      if (!step) return front;
    } else {
      if (sessionId === null || front.lastSession === sessionId) return front;
      step = frontStep(front, sessionId);
    }
    const filled = Math.min(front.segments, front.filled + step);
    const landedTexts: string[] = [];
    const pending = [...front.pending];
    let landed = front.landed;
    while (landed < front.portents.length && portentAt(front, landed) <= filled) {
      pending.push({ index: landed, sinceTurn: nextTurn, late: false });
      landedTexts.push(front.portents[landed]);
      landed++;
    }
    const done = filled >= front.segments;
    if (done && !front.done) {
      // A long journey may cross the whole deadline. Show the aftermath, never stale warnings.
      if (front.timed) pending.length = 0;
      pending.push({ index: -1, sinceTurn: nextTurn, late: false });
    }
    moves.push({ key: front.key, threat: front.threat, step, filled, segments: front.segments, landed: landedTexts, doom: done && !front.done ? front.doom : null });
    return { ...front, filled, landed, pending, done, stance: null, lastSession: front.timed ? front.lastSession : sessionId };
  });
  return { fronts: next, moves };
}

/** The DM's mark in a turn: the hero acted against the front, or touched it (asked after it, followed its trail). */
export function markFrontStance(front: Front, sessionId: string, mark: "against" | "touched"): Front {
  const stance = front.stance?.session === sessionId ? front.stance : { session: sessionId, against: false, touched: false };
  return { ...front, stance: { ...stance, against: stance.against || mark === "against", touched: true } };
}
/** The DM's mark: the oldest waiting portent of the front was shown in the world this turn. */
export function markPortentShown(front: Front, turn: number): { front: Front; shown: PendingPortent | null } {
  const [first, ...rest] = front.pending;
  if (!first) return { front, shown: null };
  const late = first.late || turn - first.sinceTurn >= PORTENT_TURNS;
  return { front: { ...front, pending: rest, shown: front.shown + 1, late: front.late + (late && !first.late ? 1 : 0) }, shown: first };
}
/** After a turn: a portent still waiting when its three turns are over is counted late, once. */
export function agePortents(front: Front, turn: number): Front {
  if (!front.pending.some((row) => !row.late && turn - row.sinceTurn >= PORTENT_TURNS - 1)) return front;
  let late = front.late;
  const pending = front.pending.map((row) => { if (row.late || turn - row.sinceTurn < PORTENT_TURNS - 1) return row; late++; return { ...row, late: true }; });
  return { ...front, pending, late };
}

// --- storage ------------------------------------------------------------------------------------------------------------

export function parseFront(key: string, raw: unknown): Front | null {
  if (typeof raw !== "string") return null;
  try {
    const value = JSON.parse(raw) as Partial<Front>;
    const portents = (Array.isArray(value.portents) ? value.portents : []).map((item) => flat(item, 240)).filter(Boolean);
    const threat = flat(value.threat, 240);
    if (!threat || !portents.length) return null;
    const segments = Math.min(8, Math.max(4, Math.round(Number(value.segments) || 6)));
    const whole = (n: unknown, max: number) => Math.min(max, Math.max(0, Math.round(Number(n) || 0)));
    return { key, threat, doom: flat(value.doom, 300), people: (Array.isArray(value.people) ? value.people : []).map((item) => flat(item, 80)).filter(Boolean),
      ...timing(value.timed?.minutesPerSegment, value.timed?.cursor),
      segments, filled: whole(value.filled, segments), portents, landed: whole(value.landed, portents.length),
      pending: (Array.isArray(value.pending) ? value.pending : []).flatMap((row) => (row && Number.isInteger(row.index) ? [{ index: row.index, sinceTurn: whole(row.sinceTurn, 1e6), late: row.late === true }] : [])),
      shown: whole(value.shown, 99), late: whole(value.late, 99),
      stance: value.stance && typeof value.stance.session === "string" ? { session: value.stance.session, against: value.stance.against === true, touched: value.stance.touched === true } : null,
      lastSession: typeof value.lastSession === "string" ? value.lastSession : null, done: value.done === true };
  } catch { return null; }
}
export function frontsOf(source: Pick<RuntimeSource, "privateState">): Front[] {
  const facts = source.privateState.fact;
  if (!facts || typeof facts !== "object" || Array.isArray(facts)) return [];
  return Object.entries(facts as Record<string, unknown>).filter(([key]) => key.startsWith(FRONT_KEY_PREFIX)).sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([key, raw]) => { const front = parseFront(key.slice(FRONT_KEY_PREFIX.length), raw); return front ? [front] : []; });
}
export const frontFact = (front: Front): { key: string; value: string } => {
  const { key, ...rest } = front;
  return { key: `${FRONT_KEY_PREFIX}${key}`, value: JSON.stringify(rest) };
};
export function changedFrontFacts(before: readonly Front[], after: readonly Front[]): { key: string; value: string }[] {
  const old = new Map(before.map((front) => { const fact = frontFact(front); return [fact.key, fact.value]; }));
  return after.map(frontFact).filter((fact) => old.get(fact.key) !== fact.value);
}
/** The front a mark names: its key, or a key inside the value («tithe_war — the reeve's men at the ford»). */
export function findFront(fronts: readonly Front[], value: string): Front | null {
  const key = keyOf(value.split(/[\s:—–-]/)[0] ?? "");
  return fronts.find((front) => front.key === keyOf(value)) ?? fronts.find((front) => front.key === key) ?? fronts.find((front) => value.toLowerCase().includes(front.key)) ?? null;
}

// --- what the DM reads --------------------------------------------------------------------------------------------------

/** Only the private, per-turn page sees this projection. The stored cursor includes
 * time bought by the party. Do not tick a clock or infer that a warning was seen. */
export function deadlineGuide(fronts: readonly Front[], worldMinutes: number, ru: boolean): string {
  if (!Number.isSafeInteger(worldMinutes) || worldMinutes < 0) return "";
  const rows = fronts.flatMap((front) => {
    if (front.done || !front.timed || front.stance?.against) return [];
    const { cursor, minutesPerSegment } = front.timed;
    if (cursor === null || cursor > worldMinutes || !Number.isSafeInteger(cursor) || cursor < 0) return [];
    const duration = (front.segments - front.filled) * minutesPerSegment;
    if (!Number.isSafeInteger(duration) || duration <= 0) return [];
    const left = duration - (worldMinutes - cursor);
    return left > 0 ? [{ key: front.key, left }] : [];
  });
  if (!rows.length) return "";
  const times = rows.sort((a, b) => a.left - b.left).slice(0, FRONTS_MAX)
    .map(({ key, left }) => `${key} ≈ ${left} ${ru ? "мин" : "min"}`).join(" · ");
  return ru
    ? `Только ведущему. До исхода при прежнем темпе — ${times}. При повторном осмотре сравни тот же видимый ориентир. Не раскрывай скрытые сроки.`
    : `DM only. Time to outcome at the current rate — ${times}. On a second look, compare the same visible landmark. Keep unseen deadlines private.`;
}

/** The private tail: every front with its clock, its people and its portents (landed, shown, to come). */
export function frontsBlock(fronts: readonly Front[], ru: boolean): string {
  if (!fronts.length) return "";
  const head = !fronts.some((front) => front.timed)
    ? ru
      ? "Фронты (только твои). Часы идут между сессиями на одно деление, на два, если герой знал и не тронул, ни на одно, пока он действует против."
      : "Fronts (yours alone; their clocks move between sessions). One segment, two when the hero knew and left it alone, none while they act against it."
    : ru
    ? "Фронты (только твои). Часы идут сами. Сроки зависят от времени мира, остальные угрозы меняются между сессиями. Действие против угрозы удерживает её на этот ход или сессию:"
    : "Fronts (yours alone). Clocks run automatically. Deadlines use world time, other threats change between sessions. Acting against one holds it for that turn or session:";
  const lines = fronts.map((front) => {
    const doomShown = front.done && !front.pending.some((row) => row.index === -1);
    const warningsShown = front.shown - (doomShown ? 1 : 0);
    const portents = front.portents.map((text, index) => {
      const status = index >= front.landed ? `[${ru ? "на делении" : "at segment"} ${portentAt(front, index)}]`
        : front.pending.some((row) => row.index === index) ? (ru ? "[выпало, покажи]" : "[landed, show it]")
        : index < warningsShown ? (ru ? "[показано]" : "[shown]") : (ru ? "[упущено]" : "[passed unseen]");
      return `${status} ${text}`;
    }).join(" · ");
    const pace = front.timed ? ` (${front.timed.minutesPerSegment} ${ru ? "мин/деление" : "min/segment"})` : "";
    return `- ${front.key}: ${front.threat} — ${ru ? "часы" : "clock"} ${front.filled}/${front.segments}${pace}${front.done ? (ru ? " (исполнилось)" : " (the doom has landed)") : ""}. ${ru ? "Если никто не вмешается" : "If nobody acts"}: ${front.doom}`
      + `${front.people.length ? ` ${ru ? "За этим стоят" : "Behind it"}: ${front.people.join(", ")}.` : ""} ${ru ? "Знамения" : "Portents"}: ${portents}`;
  });
  return `${head}\n${lines.join("\n")}`;
}

/** MERGE_ROUND_3 Part 4: the fronts' one line on the «this turn» card — the oldest landed portent (or doom) still waiting
 * to be shown: tier 1 on its last turn of three or late (unsaid, the promise breaks), else tier 4 with its age from the
 * turn it landed. The fronts block keeps the record ([landed, show it]); this is the hint. */
export function portentHint(fronts: readonly Front[], turn: number, ru: boolean): { key: string; tier: 1 | 4; line: string; born: number } | null {
  const waiting = fronts.flatMap((front) => front.pending.map((row) => ({ front, row }))).sort((a, b) => a.row.sinceTurn - b.row.sinceTurn || a.front.key.localeCompare(b.front.key));
  const first = waiting[0];
  if (!first) return null;
  const { front, row } = first;
  const text = row.index < 0 ? front.doom : front.portents[row.index] ?? "";
  const nth = Math.max(1, turn - row.sinceTurn + 1);
  const over = row.late || nth > PORTENT_TURNS;
  const more = waiting.length > 1 ? (ru ? ` (+ещё ${waiting.length - 1})` : ` (+${waiting.length - 1} more)`) : "";
  const line = ru
    ? `${row.index < 0 ? "Фронт исполнился" : "Знамение выпало"} (${front.key}): «${text}» — видимый знак в мире, не пересказ; ${over ? "сейчас (три хода прошли)" : `ход ${nth} из ${PORTENT_TURNS}`}; затем note_world kind content, key portent, value ${front.key}.${more}`
    : `${row.index < 0 ? "A front's doom landed" : "A portent landed"} (${front.key}): «${text}» — a visible sign in the world, never a retelling; ${over ? "now (its three turns have passed)" : `turn ${nth} of ${PORTENT_TURNS}`}; then note_world kind content, key portent, value ${front.key}.${more}`;
  return { key: `portent:${front.key}:${row.index}`, tier: over || nth >= PORTENT_TURNS ? 1 : 4, line, born: row.sinceTurn };
}

/** For the digest's request: what moved between the sessions, so the «Meanwhile» and the notebook can carry it. */
export function frontMovesText(moves: readonly FrontMove[]): string {
  if (!moves.length) return "";
  return `Between the sessions the fronts moved (the server advanced their clocks; your notebook plans how each landed portent is shown in the first three turns of the next session — a visible sign, not a retelling; the «Meanwhile» may carry one as news, never its cause):\n${moves.map((move) =>
    `- ${move.key} (${move.threat}): ${move.step ? `+${move.step}` : "held — the hero is acting against it"}, now ${move.filled}/${move.segments}${move.landed.length ? `; portent landed: ${move.landed.map((text) => `«${text}»`).join("; ")}` : ""}${move.doom ? `; THE DOOM LANDED: «${move.doom}»` : ""}`).join("\n")}`;
}
