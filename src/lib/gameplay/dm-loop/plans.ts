// Off-screen plans of important NPCs and factions (plan §9, stage task §2b):
// private facts whose key starts with "plan_", kept as JSON. The receipts of
// advance_time, move_party and rest list the plans that came due, the dossier
// shows them to the DM, and the session digest advances them for the game
// time that passed. No agent, no background process: a part of the same turn.
import type { JsonObject } from "../contracts.ts";
import type { ShadowState } from "./shadow.ts";
import { PRIVATE_PATCHES_FOR_CALLS } from "./limits.ts";

export const PLAN_PREFIX = "plan_";

export type OffScreenPlan = {
  key: string;
  actorId: string | null;
  goal: string;
  dueWorldMinutes: number;
  setAtWorldMinutes: number;
  consequence: string;
  warning: string;
  interruption?: { place: string; minute: number };
  /** Only a specifically authored, low-stakes change may settle itself in the party's absence.
   * The sign is a private observation candidate, never an instruction or a public discovery. */
  returnTrace?: { place: string; sign: string; landedAt?: number; retired?: boolean };
  status: "open" | "done" | "dropped";
};

export const RETURN_SIGN_LIMIT = 200;
export const RETIRE_SIGN = "note_world(operation=set, kind=fact, key, planStatus=done)";
const LOCAL_TRACE_LIMIT = 3;
const SETTLEMENT_LIMIT = 4;

export const planKey = (key: string) => key.startsWith(PLAN_PREFIX);

export function parsePlan(key: string, raw: unknown): OffScreenPlan | null {
  if (typeof raw !== "string") return null;
  let value: Record<string, unknown>;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!value || typeof value !== "object") return null;
  const cue = value.interruption as { place?: unknown; minute?: unknown } | null;
  const trace = value.returnTrace as Partial<NonNullable<OffScreenPlan["returnTrace"]>> | null;
  const status = value.status === "done" || value.status === "dropped" ? value.status : "open";
  return {
    key, actorId: typeof value.actorId === "string" ? value.actorId : null,
    goal: typeof value.goal === "string" ? value.goal : "",
    dueWorldMinutes: Number.isFinite(Number(value.dueWorldMinutes)) ? Number(value.dueWorldMinutes) : 0,
    setAtWorldMinutes: Number.isFinite(Number(value.setAtWorldMinutes)) ? Number(value.setAtWorldMinutes) : 0,
    consequence: typeof value.consequence === "string" ? value.consequence : "",
    warning: typeof value.warning === "string" ? value.warning : "",
    status,
    ...(trace && typeof trace.place === "string" && trace.place && typeof trace.sign === "string" &&
        trace.sign.trim() && trace.sign.length <= RETURN_SIGN_LIMIT &&
        ((value.status === "open" && trace.landedAt === undefined && (value.actorId === null || typeof value.actorId === "string")) ||
         (status === "done" && Number.isSafeInteger(trace.landedAt) && trace.landedAt === value.dueWorldMinutes))
      ? { returnTrace: { place: trace.place, sign: trace.sign,
        ...(status === "done" ? { landedAt: trace.landedAt, retired: trace.retired === true } : {}) } } : {}),
    ...(cue && typeof cue.place === "string" && typeof cue.minute === "number" && Number.isSafeInteger(cue.minute)
      ? { interruption: { place: cue.place, minute: cue.minute } } : {}),
  };
}

/** Every plan in the private state, open first, soonest due first. */
export function allPlans(privateState: JsonObject): OffScreenPlan[] {
  const bucket = privateState.fact;
  if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) return [];
  return Object.entries(bucket).flatMap(([key, raw]) => (planKey(key) ? [parsePlan(key, raw)] : []))
    .filter((plan): plan is OffScreenPlan => plan !== null)
    .sort((a, b) => Number(a.status !== "open") - Number(b.status !== "open") || a.dueWorldMinutes - b.dueWorldMinutes);
}

/** Open plans whose due time has passed by `worldMinutes`. */
export function duePlans(privateState: JsonObject, worldMinutes: number): OffScreenPlan[] {
  return allPlans(privateState).filter((plan) => plan.status === "open" && plan.dueWorldMinutes <= worldMinutes);
}

export function serializePlan(plan: OffScreenPlan): string {
  const { key: _key, ...body } = plan;
  void _key;
  return JSON.stringify(body);
}

/** The actor must still be able to act independently. A change of allegiance,
 * injury or a missing actor sends the plan back to ordinary DM adjudication. */
export function independentActor(shadow: ShadowState, actorId: string | null): boolean {
  if (actorId === null) return true; // weather, tide and other world events
  const actor = shadow.entity(actorId);
  return !!actor && (actor.kind === "npc" || actor.kind === "faction" || actor.kind === "companion") &&
    !shadow.runtime.configuration?.controlledEntityIds.includes(actorId) &&
    (actor.hp === null || actor.hp > 0) && !actor.conditions.some((c) => /^(dead|unconscious|dying|м[её]ртв|без сознания|при смерти)$/iu.test(c));
}

/** Resolve only fresh deadline crossings. A missed deadline while present
 * must never turn into automatic success just because the party later left.
 * On a journey the party is away until arrival. At an exact tie the party
 * can still act. No time, knowledge or property changes are implied. */
export function settleAwayPlans(shadow: ShadowState, before: number, departedFrom: string | null = null) {
  const here = shadow.snapshot.publicState.current_location_id;
  const now = shadow.worldMinutes;
  let room = Math.min(SETTLEMENT_LIMIT, PRIVATE_PATCHES_FOR_CALLS - shadow.privatePatches.length);
  const settledPlanKeys: string[] = [];
  const due = duePlans(shadow.source.privateState, now).filter((plan) => {
    const trace = plan.returnTrace;
    if (!trace || !here || room <= 0 || !plan.consequence.trim() || plan.dueWorldMinutes <= before ||
        plan.setAtWorldMinutes >= plan.dueWorldMinutes || !shadow.location(trace.place) ||
        (here === trace.place && (!departedFrom || now === plan.dueWorldMinutes)) ||
        !independentActor(shadow, plan.actorId) ||
        (plan.actorId && shadow.isPresent(plan.actorId) && departedFrom !== trace.place)) return true;
    const value = serializePlan({ ...plan, status: "done", returnTrace: { ...trace, landedAt: plan.dueWorldMinutes } });
    if (value.length > 6000) return true; // an imported note must fit the SQL patch bound
    room--;
    shadow.setPrivate("fact", plan.key, value);
    settledPlanKeys.push(plan.key);
    return false;
  });
  return { due, settledPlanKeys };
}

/** Only the trace at this exact place, never the actor's motive, the
 * unobserved cause, the private plan text or the schedule of a future event. */
export function localTraces(privateState: JsonObject, place: string | null, now: number) {
  if (!place) return [];
  return allPlans(privateState).reverse().flatMap(({ key, status, returnTrace: trace }) =>
    status === "done" && trace?.place === place && !trace.retired && trace.landedAt !== undefined && trace.landedAt <= now
      ? [{ key, sign: trace.sign }] : []).slice(0, LOCAL_TRACE_LIMIT);
}

/** A visible change can interrupt waiting only at the agreed location. Legacy and remote plans
 * have no window. Never expose a hidden deadline by truncating an ordinary wait. */
export function firstInterruption(privateState: JsonObject, at: string | null, now: number, minutes: number) {
  if (!at || !Number.isSafeInteger(now) || !Number.isSafeInteger(minutes) || minutes <= 0) return null;
  let earliest: number | null = null;
  const warnings: string[] = [];
  for (const plan of allPlans(privateState)) {
    const cue = plan.interruption;
    if (plan.status !== "open" || !cue || !plan.warning.trim() || cue.place !== at ||
        cue.minute <= now || cue.minute > now + minutes || cue.minute >= plan.dueWorldMinutes) continue;
    if (earliest === null || cue.minute < earliest) {
      earliest = cue.minute;
      warnings.length = 0;
    }
    if (earliest === cue.minute && warnings.length < 4) warnings.push(plan.warning);
  }
  return earliest === null ? null : { elapsed: earliest - now, warnings };
}

/** Player-known commitments are independent of hidden plans. A local warning
 * stays local. An explicit rendezvous can be remembered anywhere. Crossing
 * (now, then] once instead of mutating a "seen" flag makes rewind and retry
 * deterministic. No one travels, changes allegiance or learns a fact here. */
export function meetingWindows(shadow: ShadowState, minutes: number) {
  const now = shadow.worldMinutes;
  return shadow.snapshot.quests.flatMap(quest => {
    if (quest.campaign_id !== shadow.campaignId || quest.status !== "open" || quest.kind !== "promise") return [];
    const { dueWorldMinutes: due, appointmentLeadMinutes: lead, locationIds, counterpartId } = quest.detail ?? {};
    if (typeof lead !== "number" || !Number.isSafeInteger(lead) || lead < 0 || lead > 1440 ||
      typeof due !== "number" || !Number.isSafeInteger(due) || !Array.isArray(locationIds) ||
      !counterpartId || !shadow.entity(counterpartId)) return [];
    const place = shadow.location(locationIds[0])?.name;
    const elapsed = due - lead - now;
    if (!place || elapsed <= 0 || elapsed > minutes) return [];
    return [{ elapsed, title: quest.title, place, lead }];
  }).sort((a, b) => a.elapsed - b.elapsed || a.title.localeCompare(b.title));
}

export function meetingNotice(windows: ReturnType<typeof meetingWindows>, waived: number, ru: boolean) {
  const pending = windows.filter((_, index) => index !== waived);
  if (!pending.length) return null;
  const elapsed = pending[0].elapsed;
  const lines = pending.filter(w => w.elapsed === elapsed).slice(0, 3).map(w => {
    const when = ru ? (w.lead ? "через " + w.lead + " мин" : "сейчас") : (w.lead ? "in " + w.lead + " min" : "now");
    return w.title + " · " + w.place + " · " + when;
  });
  const question = ru ? "Время остановлено. Пойти на встречу или пропустить её?" : "Time paused. Keep the appointment or skip it?";
  return { elapsed, text: lines.join(" / ") + ". " + question };
}
