// MERGE_ROUND_3 Part 4 (docs/stages/MERGE_ROUND_3.md): the «this turn» card. Each module that wants the DM's attention
// this turn hands one line with a tier and an age (turns waiting): a deadline running out (a date in an open journal
// entry or an owner's pin), a landed portent (fronts.ts), the fight's hint while a fight is on (fight/context-part.ts),
// loot owed and a held thing with story left (loot/context-part.ts), the level-up moment and a band's foreshadow line
// (leveling/context-part.ts), the attention ledger's oldest thread, the variety counter, a quotable flag, a due plan.
// One small deterministic assembler, no agent. The tiers, top down: (1) what breaks a promise if unsaid — a deadline today,
// a portent late; (2) what is happening now — the fight; (3) what the player is owed — loot owed, the level-up; (4) the
// rest. Within a tier the older first. At most three lines a turn, ≤ 120 tokens with the header; what does not fit waits
// and ages, and three turns waiting raise it one tier. The modules' own blocks no longer carry these hints: each module
// keeps its records and its tool, only the hint moves here. The queue's ages are a server-kept private fact
// (`turn_card`), written after each game turn, so a rewind restores them with the timeline. Pure.
import type { JsonObject } from "../contracts.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import { estimateTokens } from "./tokens.ts";
import { gameTurnNumber } from "./content-layer.ts";
import { frontsOf, portentHint } from "./fronts.ts";
import { duePlans } from "./plans.ts";
import { parseLedger } from "./ledger.ts";
import { quotableHint } from "./quotable.ts";
import { registerAndVoiceText } from "./lean-layer.ts";
import { parseDmOptions } from "./options.ts";
import { campaignDay, longRestEnds } from "../world-day.ts";
import { fightHint } from "../../fight/context-part.ts";
import { lootHints } from "../../loot/context-part.ts";
import { levelingHints } from "../../leveling/context-part.ts";
import { parseLevelUpLine } from "../../leveling/public.ts";

export const TURN_CARD_KEY = "turn_card";
export const CARD_MAX_LINES = 3;
export const CARD_MAX_TOKENS = 120;
/** Turns waiting after which a hint rises one tier (once). */
export const CARD_RAISE_AFTER = 3;
/** A thread enters the card when the attention ledger counts it this many sessions untouched. */
export const THREAD_QUIET_SESSIONS = 2;
/** The variety counter speaks when the last scenes were this many of one kind in a row. */
export const VARIETY_STREAK = 3;
const DAY = 1440;

export type CardTier = 1 | 2 | 3 | 4;
/** One module's line. `key` is stable while the reason lasts (its age is kept under it); `born`: the game turn the
 * reason began, when the module knows it (a portent's first turn) — older than the queue's own first sight. */
export type CardHint = { key: string; tier: CardTier; line: string; born?: number };
export type CardSource = "deadline" | "portent" | "fight" | "loot-owed" | "level-up" | "loot-held" | "band" | "thread" | "plan" | "quotable" | "variety";
/** The sources in the order a tie is broken (the spec's list). */
export const CARD_SOURCES: readonly CardSource[] = ["deadline", "portent", "fight", "loot-owed", "level-up", "loot-held", "band", "thread", "plan", "quotable", "variety"];
const sourceOf = (key: string): CardSource => (CARD_SOURCES.find((name) => key === name || key.startsWith(`${name}:`)) ?? "variety");

export type CardQueue = Record<string, { since: number; waited: number }>;
export type CardState = { turn: number; queue: CardQueue };
export type RankedHint = CardHint & { since: number; waited: number; age: number; rank: CardTier };
export type TurnCard = { turn: number; shown: RankedHint[]; waiting: RankedHint[]; text: string; tokens: number };

// --- the ranking --------------------------------------------------------------------------------------------------------

/** The queue for this turn: every hint with its first turn and its turns waiting (from the stored queue), its tier after
 * ageing, ranked — the tier, then the older first, then the spec's source order. */
export function rankHints(hints: readonly CardHint[], state: CardState | null, turn: number): RankedHint[] {
  const seen = new Set<string>();
  return hints.filter((hint) => hint.line.trim() && !seen.has(hint.key) && seen.add(hint.key)).map((hint) => {
    const prior = state?.queue[hint.key];
    const since = Math.min(prior?.since ?? turn, hint.born ?? turn, turn);
    const waited = prior?.waited ?? 0;
    const rank = Math.max(1, hint.tier - (waited >= CARD_RAISE_AFTER ? 1 : 0)) as CardTier;
    return { ...hint, since, waited, age: turn - since, rank };
  }).sort((a, b) => a.rank - b.rank || b.age - a.age || CARD_SOURCES.indexOf(sourceOf(a.key)) - CARD_SOURCES.indexOf(sourceOf(b.key)) || a.key.localeCompare(b.key));
}

/** The card: the first three of the queue under «This turn», within 120 tokens (a long line gives way to the others:
 * each is clipped to its share of what the shorter ones leave). Empty when nothing waits. */
export function buildCard(hints: readonly CardHint[], state: CardState | null, turn: number, ru = false): TurnCard {
  const ranked = rankHints(hints, state, turn);
  const shown = ranked.slice(0, CARD_MAX_LINES), waiting = ranked.slice(CARD_MAX_LINES);
  if (!shown.length) return { turn, shown, waiting, text: "", tokens: 0 };
  const head = ru ? "Этот ход:" : "This turn:";
  const prefix = (index: number) => `${index + 1}. `;
  let left = CARD_MAX_TOKENS - estimateTokens(head) - shown.length; // a newline a line
  const need = shown.map((hint, index) => estimateTokens(prefix(index) + hint.line));
  const share = new Array<number>(shown.length).fill(0);
  const order = need.map((n, index) => ({ n, index })).sort((a, b) => a.n - b.n);
  for (const [at, { n, index }] of order.entries()) { share[index] = Math.min(n, Math.floor(left / (order.length - at))); left -= share[index]; }
  const lines = shown.map((hint, index) => clipToTokens(prefix(index) + hint.line, share[index]));
  const text = [head, ...lines].join("\n");
  return { turn, shown, waiting, text, tokens: estimateTokens(text) };
}

/** After the turn: the queue as it stands for the next one — a hint shown waited 0 turns, a hint that did not fit one
 * more; a hint whose reason is gone leaves the queue. */
export function nextCardState(card: Pick<TurnCard, "turn" | "shown" | "waiting">): CardState {
  const queue: CardQueue = {};
  for (const hint of card.shown) queue[hint.key] = { since: hint.since, waited: 0 };
  for (const hint of card.waiting) queue[hint.key] = { since: hint.since, waited: hint.waited + 1 };
  return { turn: card.turn, queue };
}

export function parseCardState(privateState: JsonObject | null | undefined): CardState | null {
  const facts = privateState?.fact;
  const raw = facts && typeof facts === "object" && !Array.isArray(facts) ? (facts as Record<string, unknown>)[TURN_CARD_KEY] : undefined;
  if (typeof raw !== "string" || !raw) return null;
  try {
    const value = JSON.parse(raw) as { turn?: unknown; queue?: unknown };
    const queue: CardQueue = {};
    for (const [key, row] of Object.entries(value.queue && typeof value.queue === "object" ? value.queue as Record<string, { since?: unknown; waited?: unknown }> : {}))
      if (Number.isInteger(row?.since) && Number.isInteger(row?.waited)) queue[key] = { since: row.since as number, waited: Math.max(0, row.waited as number) };
    return { turn: Number.isInteger(value.turn) ? value.turn as number : 0, queue };
  } catch { return null; }
}

function clipToTokens(text: string, budget: number): string {
  if (estimateTokens(text) <= budget) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (estimateTokens(`${text.slice(0, mid)}…`) <= budget) lo = mid; else hi = mid - 1; }
  const cut = text.slice(0, lo);
  const word = cut.replace(/\s+\S*$/u, "");
  return `${(word.length > lo * 0.6 ? word : cut).trimEnd()}…`;
}

// --- the sources the card owns (the modules' own hints come from the modules) -------------------------------------------

type DeadlineSource = Pick<RuntimeSource, "snapshot" | "runtime">;
const EN_DATE = /\b(?:due|by|before|until|till|deadline|no later than|expires?|ends?)\b[^.;!?]{0,40}?\bday\s+(\d{1,3})(?:[,\s]+(?:at\s+|before\s+|by\s+)?(\d{1,2})[:.](\d{2}))?/iu;
const RU_DATE = /(?:срок|до|к|не позже|истекает|кончается)[^.;!?]{0,40}?(?:дн(?:я|ю|ём|ем|ь)\s+(\d{1,3})|(\d{1,3})-?(?:го|му|й)\s+дн(?:я|ю))(?:[,\s]+(?:в|до|к)?\s*(\d{1,2})[:.](\d{2}))?/iu;
/** The world minute a «day N[, HH:MM]» names: the day's own hours from first light (05:00); an hour before first light is
 * the night after it; a day without an hour ends at the next first light. (A long rest that turned the day early is not
 * counted: the date is the owner's or the DM's words, not the clock's.) */
export function deadlineMinute(day: number, hour: number | null, minute: number | null): number {
  if (hour === null) return day * DAY + 300;
  const at = hour * 60 + (minute ?? 0);
  return at >= 300 ? (day - 1) * DAY + at : day * DAY + at;
}
export function dateIn(text: string): { day: number; hour: number | null; minute: number | null } | null {
  const en = EN_DATE.exec(text);
  if (en) return { day: Number(en[1]), hour: en[2] ? Number(en[2]) : null, minute: en[3] ? Number(en[3]) : null };
  const ru = RU_DATE.exec(text);
  if (ru) return { day: Number(ru[1] ?? ru[2]), hour: ru[3] ? Number(ru[3]) : null, minute: ru[4] ? Number(ru[4]) : null };
  return null;
}
const clock = (minutes: number) => `${String(Math.floor((minutes % DAY) / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const hoursText = (minutes: number, ru: boolean) => {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return ru ? (h ? `${h} ч${m ? ` ${m} мин` : ""}` : `${m} мин`) : (h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`);
};

/** A deadline running out: an open journal entry or an owner's pin whose words hold a date within a day of the clock —
 * still ahead (tier 1: unsaid, the promise breaks) or passed within the last day (it lands now). The soonest one. */
export function deadlineHint(source: DeadlineSource): CardHint | null {
  const now = source.runtime.worldMinutes;
  const ru = source.snapshot.campaign.language === "ru";
  const rests = longRestEnds(source.runtime.restRecords);
  const today = campaignDay(now, rests);
  const found = [
    ...source.snapshot.quests.filter((quest) => quest.status === "open").map((quest) => ({ key: `deadline:${quest.id}`, name: quest.title,
      text: [quest.title, quest.description, ...(quest.detail?.steps ?? []).filter((step) => !step.done).map((step) => step.text)].join(". ") })),
    ...(source.snapshot.campaign.pinned_facts ?? []).map((pin) => ({ key: `deadline:pin:${pin.id}`, name: pin.text.replace(/\s+/g, " ").slice(0, 60), text: pin.text })),
  ].flatMap((row) => {
    const date = dateIn(row.text);
    if (!date) return [];
    const at = deadlineMinute(date.day, date.hour, date.minute);
    const left = at - now;
    return left <= DAY && left >= -DAY ? [{ ...row, date, at, left }] : [];
  }).sort((a, b) => a.at - b.at);
  const first = found[0];
  if (!first) return null;
  const due = `${ru ? "день" : "day"} ${first.date.day}${first.date.hour !== null ? ` ${clock(first.at)}` : ""}`;
  const more = found.length > 1 ? (ru ? ` (+ещё ${found.length - 1})` : ` (+${found.length - 1} more)`) : "";
  const line = first.left >= 0
    ? (ru ? `Срок: «${first.name}» — ${due}, осталось ${hoursText(first.left, true)} (сейчас день ${today} ${clock(now)}); не дай ему пройти молча.${more}`
      : `Deadline: «${first.name}» — due ${due}, ${hoursText(first.left, false)} from now (day ${today} ${clock(now)}); do not let it pass unsaid.${more}`)
    : (ru ? `Срок прошёл: «${first.name}» — ${due}, ${hoursText(-first.left, true)} назад; последствие наступает сейчас.${more}`
      : `Deadline passed: «${first.name}» — due ${due}, ${hoursText(-first.left, false)} ago; what it promised lands now.${more}`);
  return { key: first.key, tier: 1, line };
}

/** The attention ledger's oldest thread, when it has gone two sessions or more untouched (the ledger's block leaves it
 * out: `ledgerCardThread` names it). */
export function ledgerCardThread(source: Pick<RuntimeSource, "privateState" | "snapshot">): { id: string; title: string; since: number } | null {
  const ledger = parseLedger(source.privateState);
  const rows = Object.entries(ledger.threads).map(([id, since]) => ({ id, since, title: source.snapshot.quests.find((q) => q.id === id && q.status === "open")?.title ?? null }))
    .filter((row): row is { id: string; since: number; title: string } => row.title !== null && row.since >= THREAD_QUIET_SESSIONS)
    .sort((a, b) => b.since - a.since || a.title.localeCompare(b.title));
  return rows[0] ?? null;
}
function threadHint(source: Pick<RuntimeSource, "privateState" | "snapshot">): CardHint | null {
  const row = ledgerCardThread(source);
  if (!row) return null;
  const ru = source.snapshot.campaign.language === "ru";
  return { key: `thread:${row.id}`, tier: 4, line: ru ? `Нить затихла: «${row.title}» — ${row.since} сесс. без движения; ей нужна сцена (подсказка, не норма).`
    : `A thread gone quiet: «${row.title}», ${row.since} sessions untouched — it deserves a scene (a hint, not a quota).` };
}

/** The variety counter, when it has something to say: the last scenes were three or more of one kind in a row. */
export function varietyHint(source: Pick<RuntimeSource, "runtime" | "snapshot">, operationId: string | null): CardHint | null {
  const recent = source.runtime.turns.filter((turn) => turn.status === "committed" && turn.id !== operationId && Array.isArray(turn.sceneKinds) && turn.sceneKinds.length)
    .slice(-12).map((turn) => turn.sceneKinds as string[]);
  const last = recent.at(-1)?.[0];
  if (!last) return null;
  let streak = 0;
  for (let i = recent.length - 1; i >= 0 && recent[i].includes(last); i--) streak++;
  if (streak < VARIETY_STREAK) return null;
  const all = ["combat", "conversation", "mystery", "exploration", "quiet", "humor", "trade", "travel"];
  const seen = new Set(recent.flat());
  const missing = all.filter((kind) => !seen.has(kind));
  const ru = source.snapshot.campaign.language === "ru";
  return { key: "variety", tier: 4, line: ru ? `Разнообразие: ${streak} сцен(ы) «${last}» подряд — подумай о другом роде${missing.length ? `; давно не было: ${missing.join(", ")}` : ""} (подсказка, не норма).`
    : `Variety: ${streak} ${last} scenes in a row — consider another kind${missing.length ? `; not seen lately: ${missing.join(", ")}` : ""} (a hint, not a quota).` };
}

/** The oldest off-screen plan that has come due by the clock. */
function planHint(source: Pick<RuntimeSource, "privateState" | "runtime" | "snapshot">): CardHint | null {
  const due = duePlans(source.privateState, source.runtime.worldMinutes);
  const plan = due[0];
  if (!plan) return null;
  const actor = plan.actorId ? source.snapshot.entities.find((row) => row.id === plan.actorId)?.name ?? null : null;
  const goal = plan.goal.replace(/\s+/g, " ").trim().slice(0, 90);
  const ru = source.snapshot.campaign.language === "ru";
  const more = due.length > 1 ? (ru ? ` (+ещё ${due.length - 1})` : ` (+${due.length - 1} more)`) : "";
  return { key: `plan:${plan.key}`, tier: 4, line: ru ? `План пришёл в срок: ${actor ? `${actor} — ` : ""}«${goal}»; продвинь его (note_world planStatus или следующий шаг), герою — только то, что до него доходит.${more}`
    : `A plan came due: ${actor ? `${actor} — ` : ""}«${goal}»; advance it (note_world planStatus or its next step); the hero sees only what reaches them.${more}` };
}

/** Every hint of this turn, from every source, in the spec's order (the ranking sorts them). */
export function cardHints(source: RuntimeSource, operationId: string | null, playerLine = ""): CardHint[] {
  const ru = source.snapshot.campaign.language === "ru";
  const turn = gameTurnNumber(source, operationId);
  const lastCommitted = source.runtime.turns.filter((row) => row.status === "committed" && row.id !== operationId).at(-1)?.id ?? null;
  const safe = <T,>(make: () => T): T | null => { try { return make(); } catch { return null; } };
  const hints = [
    safe(() => deadlineHint(source)),
    // a pure simulation has no content layer (its fronts never reach the DM)
    parseDmOptions(source.dmOptions).pureSimulation ? null : safe(() => portentHint(frontsOf(source), turn, ru)),
    // MERGE_ROUND_4 item 7: the turn's own id — the killing-blow ask only on the turn whose killing blow is asked
    safe(() => fightHint(source, operationId)),
    ...(safe(() => lootHints(source)) ?? []),
    // the turn the player pressed «Level up» takes the level before the DM's first word (the opening says so): no
    // «the card waits» line on that turn
    ...(safe(() => levelingHints(source, operationId)) ?? []).filter((hint) => !(hint.key.startsWith("level-up:") && parseLevelUpLine(playerLine))),
    safe(() => threadHint(source)),
    safe(() => planHint(source)),
    // the quotable check speaks only where the context's voice layer is on (context.ts: no lean layer, no replaced register)
    source.voiceLayerOff || registerAndVoiceText(source, "English", false) ? null : safe(() => quotableHint(source.voiceFlags, lastCommitted, ru ? "ru" : "en")),
    safe(() => varietyHint(source, operationId)),
  ];
  return hints.filter((hint): hint is CardHint => !!hint && !!hint.line);
}

/** The card of this turn for a source (the stored queue's ages applied). */
export function turnCard(source: RuntimeSource, operationId: string | null, playerLine = ""): TurnCard {
  return buildCard(cardHints(source, operationId, playerLine), parseCardState(source.privateState), gameTurnNumber(source, operationId), source.snapshot.campaign.language === "ru");
}

/** The after-turn write: the queue's ages for the next turn, as the private fact `turn_card`. */
export function turnCardFact(source: RuntimeSource, operationId: string, playerLine = ""): string {
  return JSON.stringify(nextCardState(turnCard(source, operationId, playerLine)));
}
