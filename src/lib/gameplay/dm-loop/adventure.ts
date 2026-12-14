// Adventure preparation and proof of delivery. Both records are DM-private; a tentative
// mark is useful only if its words reach the final, public narration of the same turn.
import type { RuntimeSource } from "../server-contracts.ts";
import { arcStateOf, villainOf } from "./arcs.ts";
import type { ContentMark, ContentStore } from "./content-layer.ts";
import { seedKey, type SeedRow } from "./seeds.ts";

export const ROUTES_KEY = "cl_routes";
export const EVIDENCE_KEY = "cl_evidence";
type Private = Pick<RuntimeSource, "privateState">;
type Wonder = { thing: string; history: string; question: string };
export type Adventure = { arc: number; clues: string[]; wonder: Wonder; reward: string };
type Route = { id: string; text: string; via: "place" | "witness" | "record" | "event"; source: string };
type Plan = { arc: number; routes: Route[]; wonder: Wonder; reward: string };
type Receipt = { turn: number; operation: string; session: string; quote: string };
type Evidence = { shown: Record<string, Receipt>; pending: Record<string, string>; pendingOperation?: string };

const clean = (v: unknown, n: number) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "";
const object = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const parse = (s: unknown) => {
  if (typeof s !== "string") return {};
  try { return object(JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1))); } catch { return {}; }
};
const stored = (source: Private, key: string) => parse(object(source.privateState.fact)[key]);

/** Only the three independent approaches to the main inference belong in the active plan.
 * Extra clues are preserved in the full prep. Older answers remain readable. */
export function adventureDraft(raw: Record<string, unknown>, arc: number): Adventure {
  const magic = object(raw.wonder);
  const clues: string[] = [];
  const seen = new Set<string>();
  for (const item of Array.isArray(raw.clues) ? raw.clues : []) {
    const text = clean(item, 240), key = seedKey(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    clues.push(text);
    if (clues.length === 3) break;
  }
  return { arc, clues, reward: clean(raw.reward, 160), wonder: {
    thing: clean(magic.thing, 160), history: clean(magic.history, 200), question: clean(magic.question, 160),
  } };
}
export const readyAdventure = (draft: Adventure) => draft.clues.length === 3 && Object.values(draft.wonder).every(Boolean);

/** The existing seed-fill request is the only second pass. It can repair a thin first draft. */
export function routeAsk(draft: Adventure): string {
  return [
    'In the same JSON include "routes": [{"clue":1,"via":"place","source":"exact place name"}]. Give each of the three clues its own accessible, independent source. Use only NEW thread or big rows from this draw and include that evidence in their "what". Also allow "witness", "record" or "event" with a concrete source outside the rooms. No two clues should require the same encounter or roll. Never place evidence in empty or small rooms. If a clue mentions one, someone elsewhere can report what happened there.',
    ...draft.clues.map((text, i) => String(i + 1) + ") " + text),
    !readyAdventure(draft) ? 'Complete the missing prep in this JSON too. Include "clues" (three different observations supporting the same inference) and "wonder" with "thing", "history", "question". Keep the original observations in order.' : "",
  ].filter(Boolean).join("\n");
}

const channel = (v: unknown): v is Route["via"] => v === "place" || v === "witness" || v === "record" || v === "event";
const outside = ["witness", "record", "event"] as const;

/** Each binding gets a different source. A blocked, repeated or missing binding receives
 * an independent non-room channel. The fallback names no new NPC and changes no room. */
export function bindRoutes(draft: Adventure, fresh: readonly SeedRow[], answer: string | null): Plan {
  const reply = parse(answer);
  const repair = adventureDraft(reply, draft.arc);
  const { arc, wonder, clues, reward } = adventureDraft({
    clues: [...draft.clues, ...repair.clues],
    wonder: Object.values(draft.wonder).every(Boolean) ? draft.wonder : repair.wonder,
    reward: draft.reward || repair.reward,
  }, draft.arc);
  const proposed = (Array.isArray(reply.routes) ? reply.routes : []).slice(0, 6).map(object);
  const places = new Map(fresh.filter((r) => r.state === "unvisited" && (r.kind === "big" || r.kind === "thread") && r.what)
    .map((r) => [seedKey(r.place), r.place]));
  const used = new Set<string>();
  const channels = new Set<Route["via"]>();
  const routes = clues.map((text, i): Route => {
    const id = "a" + arc + "_" + (i + 1);
    const item = proposed.find((r) => r.clue === i + 1);
    if (item && channel(item.via)) {
      const name = clean(item.source, 100), key = seedKey(name);
      const source = item.via === "place" ? places.get(key) : name;
      if (key && source && !used.has(key) && (item.via === "place" || !fresh.some((r) => seedKey(r.place) === key))) {
        used.add(key);
        channels.add(item.via);
        return { id, text, via: item.via, source };
      }
    }
    const via = outside.find((v) => !channels.has(v)) ?? "event";
    channels.add(via);
    return { id, text, via, source: "" };
  });
  return { arc, wonder, reward, routes };
}

export function adventureOf(source: Private): Plan | null {
  const row = stored(source, ROUTES_KEY);
  const arc = arcStateOf(source)?.n ?? 1;
  if (row.arc !== arc || !Array.isArray(row.routes)) return null;
  const routes = row.routes.slice(0, 3).flatMap((v, i): Route[] => {
    const r = object(v);
    return r.id === "a" + arc + "_" + (i + 1) && channel(r.via) && typeof r.text === "string"
      ? [{ id: r.id, text: clean(r.text, 240), via: r.via, source: clean(r.source, 100) }] : [];
  });
  const { reward, wonder } = adventureDraft(row, arc);
  return { arc, routes, reward, wonder };
}

/** Fixed IDs survive retries. Villain clues span arcs. Keep the latest wonder per
 * the table and current arc's local evidence. The backing operations keep the public text. */
export function evidenceOf(source: Private): Evidence {
  const row = stored(source, EVIDENCE_KEY);
  const result: Evidence = { shown: {}, pending: {} };
  const arc = arcStateOf(source)?.n ?? 1;
  const valid = (k: string) => k === "wonder" || /^v[1-4]$/.test(k) || [1, 2, 3].some((i) => k === "a" + arc + "_" + i);
  for (const [key, item] of Object.entries(object(row.shown))) {
    const r = object(item);
    if (valid(key) && typeof r.operation === "string" && typeof r.turn === "number" && typeof r.quote === "string")
      result.shown[key] = { turn: r.turn, operation: clean(r.operation, 64), quote: clean(r.quote, 120), session: clean(r.session, 64) };
  }
  if (typeof row.pendingOperation === "string") result.pendingOperation = clean(row.pendingOperation, 64);
  for (const [key, item] of Object.entries(object(row.pending))) {
    if (valid(key) && typeof item === "string") result.pending[key] = clean(item, 120);
  }
  return result;
}

export const shownVillainClues = (source: Private) =>
  new Set(Object.keys(evidenceOf(source).shown).filter((id) => id.startsWith("v")).map((id) => Number(id.slice(1))));

export function queueEvidence(store: ContentStore, value: string): ContentMark {
  const m = /^(v[1-4]|a\d+_[1-3]|wonder)\s*:\s*([\s\S]+)$/u.exec(value.trim());
  const plan = adventureOf(store.source);
  const permitted = [...(plan?.routes.map((r) => r.id) ?? []), ...(villainOf(store.source)?.clues.map((_, i) => "v" + (i + 1)) ?? []), ...(plan ? ["wonder"] : [])];
  const quote = clean(m?.[2], 121);
  if (!m || !permitted.includes(m[1]) || quote.length < 8 || quote.length > 120)
    return { ok: false, reason: "Give an evidence ID and 8–120 exact characters from this turn's public narration.", hint: permitted.join(", ") };
  const record = evidenceOf(store.source);
  const id = m[1], session = store.source.snapshot.publicState.current_session_id ?? "none";
  if (record.shown[id] && (id !== "wonder" || record.shown[id].session === session))
    return { ok: true, summary: "already shown", value: { id } };
  // A restored shadow may include an unconfirmed mark. Never let the next line of
  // public dialogue retroactively prove an earlier operation's private quotation.
  if (store.operationId !== record.pendingOperation) record.pending = {};
  if (store.operationId) record.pendingOperation = store.operationId;
  if (id.startsWith("a") && Object.entries(record.pending).some(([other, text]) => other !== id && other.startsWith("a") && text === quote))
    return { ok: false, reason: "This exact observation already backs another approach this turn.", hint: "Only mark the route actually followed, using its own public words." };
  record.pending[id] = quote;
  store.setPrivate("fact", EVIDENCE_KEY, JSON.stringify(record));
  return { ok: true, summary: "evidence awaits public text", value: { id } };
}

export function confirmEvidence(store: ContentStore, operation: string, turn: number, publicText: string): void {
  const record = evidenceOf(store.source);
  if (!Object.keys(record.pending).length) return;
  if (record.pendingOperation !== undefined ? record.pendingOperation !== operation : !!store.operationId) {
    store.setPrivate("fact", EVIDENCE_KEY, JSON.stringify({ shown: record.shown, pending: {} }));
    return;
  }
  const text = publicText.replace(/\s+/g, " ");
  const session = store.source.snapshot.publicState.current_session_id ?? "none";
  for (const [id, quote] of Object.entries(record.pending)) {
    if (quote.length >= 8 && quote.length <= 120 && text.includes(quote)) record.shown[id] = { operation, session, turn, quote };
  }
  store.setPrivate("fact", EVIDENCE_KEY, JSON.stringify({ shown: record.shown, pending: {} }));
}

export function routesBlock(source: Private, ru: boolean): string {
  const plan = adventureOf(source);
  if (!plan) return "";
  const { shown } = evidenceOf(source);
  const via = ru ? { place: "место", event: "видимое последствие", record: "доступная запись", witness: "свидетель" }
    : { place: "place", event: "visible consequence", record: "accessible record", witness: "witness" };
  return [
    ru ? "Пути к разгадке. Это источники улик. Упомянутое в улике место может оставаться пустым. Вне комнат используй только то, что правдоподобно доступно." :
      "Evidence sources. A place mentioned in the evidence can still be empty. Outside rooms use only plausibly accessible sources.",
    ...plan.routes.map((r) => [r.id, shown[r.id] ? (ru ? "уже показано" : "already shown") : via[r.via], shown[r.id] ? "" : r.source, r.text].filter(Boolean).join(" · ")),
    plan.reward && (ru ? "Чем вознаградить находчивость: " : "Reward for ingenuity: ") + plan.reward,
    ru ? "Дай ответ за верный ход. Проверка может менять цену или время. Умную разгадку признай сразу." :
      "Reward an apt investigation with an answer. A check can change cost or time. Honour an early solution.",
  ].filter(Boolean).join("\n");
}

/** A direct request can set aside this turn's optional prompt. Never change the campaign,
 * cancel a front, or infer a policy from a mention of quiet, reported speech or an NPC. */
export function wonderNow(source: RuntimeSource, ru: boolean, input = ""): string {
  const current = input.trim();
  if (/(?:^|[.!?]\s+)(?:i (?:want|need) (?:a )?quiet (?:moment|evening|break)|(?:я )?хочу (?:минуту тишины|тихий вечер))[.!]?$/iu.test(current)) return "";
  const plan = adventureOf(source);
  const last = evidenceOf(source).shown.wonder;
  if (!plan || last?.session === (source.snapshot.publicState.current_session_id ?? "none")) return "";
  if (last) return ru ? "Если игрок сам вернулся к этому делу, доступна новая грань чуда. Не повторяй прежнее открытие и не прерывай передышку."
    : "A fresh facet of wonder is available if the player returns to this pursuit. Do not repeat the discovery or interrupt a breather.";
  const w = plan.wonder;
  return (ru ? "Возможное чудо для выбранного дела. Если игрок отказался от этого дела или хочет передышку, отложи находку. " :
    "A wonder is available for the chosen pursuit. Set it aside if the player declines this job or asks for quiet. ") +
    [w.thing, w.history, w.question].filter(Boolean).join(" · ");
}
