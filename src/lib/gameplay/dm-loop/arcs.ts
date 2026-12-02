// DM_LAYER_2 Part 2 items 6–9 (docs/stages/DM_LAYER_2.md): arcs, the spotlight, the villain and dispositions.
// - The campaign's truth is fixed at the first prep (`cl_truth`); the act plan is one ARC. An arc's end is an event: the
//   act plan completes, or the hero gives the account (the DM's mark). The digest then runs the prep AGAIN — exactly once
//   per arc end — with the consequences on record, the fronts' state, the returned seeds and the hooks not yet bitten, and
//   the next arc's truth, errand and acts come from the campaign's truth and from play (Mercer: «pulling in the
//   consequences for what has already transpired»).
// - Spotlight: each arc names the hero hook it is for; the layer counts per hook; the next arc prefers the least served.
// - The villain: one per campaign, one of Mercer's five archetypes, a network, a reveal with clues peppered across arcs,
//   an honest view of himself («not all villains think they're villains»). Lives across arcs; may die when the dice say.
// - Disposition: every named NPC on record has one of five, with a reason line; it lives across sessions.
// All DM-private facts (`cl_arc`, `cl_truth`, `cl_villain`, `cl_disp_<entity>`). Pure: no server imports.
import type { RuntimeSource } from "../server-contracts.ts";
import { actPlanOf, parseActPlan, type ActPlan } from "./clock.ts";

export const ARC_KEY = "cl_arc";
export const TRUTH_KEY = "cl_truth";
export const VILLAIN_KEY = "cl_villain";
export const DISPOSITION_PREFIX = "cl_disp_";

const flat = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const fact = (source: Pick<RuntimeSource, "privateState">, key: string): string | null => {
  const facts = source.privateState.fact;
  const raw = facts && typeof facts === "object" && !Array.isArray(facts) ? (facts as Record<string, unknown>)[key] : null;
  return typeof raw === "string" && raw ? raw : null;
};
const same = (a: string, b: string) => a.toLocaleLowerCase().replace(/\s+/g, " ").trim() === b.toLocaleLowerCase().replace(/\s+/g, " ").trim();

// --- arcs and the spotlight ---------------------------------------------------------------------------------------------

export type ArcEnd = { turn: number; how: string };
export type ArcState = {
  /** The arc being played (1 for the first). */
  n: number;
  forHook: string | null;
  /** This arc's truth — a facet of the campaign's — and the consequence on record it was born from (arc 2 on). */
  truth: string; bornFrom: string;
  startedTurn: number;
  /** Set when the arc ended and the next one is not written yet. */
  ended: ArcEnd | null;
  /** The hero's hooks and how many arcs each has been served by. */
  hooks: Record<string, number>;
  history: { n: number; forHook: string | null; truth: string; how: string; endedTurn: number }[];
};

export function arcStateOf(source: Pick<RuntimeSource, "privateState">): ArcState | null {
  const raw = fact(source, ARC_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ArcState>;
    const n = Math.max(1, Math.round(Number(value.n) || 1));
    return { n, forHook: flat(value.forHook, 80) || null, truth: flat(value.truth, 800), bornFrom: flat(value.bornFrom, 400), startedTurn: Math.max(1, Math.round(Number(value.startedTurn) || 1)),
      ended: value.ended && Number.isFinite(Number(value.ended.turn)) ? { turn: Number(value.ended.turn), how: flat(value.ended.how, 300) } : null,
      hooks: Object.fromEntries(Object.entries(value.hooks ?? {}).filter(([name, count]) => name && Number.isInteger(count)).map(([name, count]) => [name.slice(0, 80), count as number])),
      history: (Array.isArray(value.history) ? value.history : []).flatMap((row) => (row && Number.isInteger(row.n) ? [{ n: row.n, forHook: flat(row.forHook, 80) || null, truth: flat(row.truth, 400), how: flat(row.how, 300), endedTurn: Number(row.endedTurn) || 0 }] : [])).slice(-12) };
  } catch { return null; }
}
export const serializeArc = (arc: ArcState) => JSON.stringify(arc);
export const campaignTruthOf = (source: Pick<RuntimeSource, "privateState">) => fact(source, TRUTH_KEY) ?? "";

/** The hook among `hooks` a free text names, or null. */
export function hookNamed(hooks: readonly string[], text: string | null): string | null {
  if (!text) return null;
  const key = text.toLocaleLowerCase();
  return hooks.find((hook) => same(hook, text)) ?? hooks.find((hook) => key.includes(hook.toLocaleLowerCase()) || hook.toLocaleLowerCase().includes(key)) ?? null;
}
/** The least-served hook (ties: the order the prep wrote them in). */
export function leastServedHook(hooks: Record<string, number>): string | null {
  return Object.entries(hooks).sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;
}

/** The first arc, from the first prep: the campaign's hooks counted, the arc's own hook served once. */
export function firstArc(prep: { truth: string; heroHooks: readonly string[]; forHook: string | null }): ArcState {
  const hooks: Record<string, number> = Object.fromEntries(prep.heroHooks.map((hook) => [hook, 0]));
  const forHook = hookNamed(prep.heroHooks, prep.forHook) ?? prep.heroHooks[0] ?? null;
  if (forHook) hooks[forHook] = 1;
  return { n: 1, forHook, truth: flat(prep.truth, 800), bornFrom: "", startedTurn: 1, ended: null, hooks, history: [] };
}

/** Committed game turns so far. */
export const gameTurns = (source: Pick<RuntimeSource, "runtime">) => source.runtime.turns.filter((turn) => turn.mode === "game" && turn.status === "committed").length;

/** Whether the arc has ended: the DM marked the account given (`ended`), or the act plan's turns are played out. */
export function arcEndOf(source: Pick<RuntimeSource, "privateState" | "runtime">): ArcEnd | null {
  const arc = arcStateOf(source);
  if (!arc) return null;
  if (arc.ended) return arc.ended;
  const plan = actPlanOf(source), turns = gameTurns(source);
  return plan && turns >= plan.turns ? { turn: turns, how: "the act plan's turns are played out" } : null;
}
/** An arc end asks for exactly one prep: due while the arc on record has ended and the next is not written. */
export const arcPrepDue = (source: Pick<RuntimeSource, "privateState" | "runtime">) => arcEndOf(source) !== null;

export type ArcPrep = { truth: string; bornFrom: string; forHook: string | null; errand: string; region: string; actPlan: ActPlan | null; villainClue: number | null;
  falseLead: string; banTest: string; text: string };

/** The next arc's prep, read. The act budgets are relative to the arc (turn 1 = its first turn); `startTurn` makes them
 * the campaign's turns, as the clock line counts. Null when there is no arc truth. */
export function parseArcPrep(raw: string, startTurn: number, language: "ru" | "en" = "en"): (ArcPrep & { value: Record<string, unknown> }) | null {
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let value: Record<string, unknown>;
  try { value = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>; } catch { return null; }
  const truth = flat(value.arcTruth, 800), bornFrom = flat(value.bornFrom, 400);
  if (!truth) return null;
  const relative = parseActPlan(value);
  const offset = Math.max(0, startTurn - 1);
  const actPlan = relative ? { ...relative, turns: relative.turns + offset, acts: relative.acts.map((act) => ({ ...act, untilTurn: act.untilTurn + offset })) } : null;
  const clue = Number(value.villainClue);
  const ru = language === "ru";
  const errand = flat(value.errand, 300), falseLead = flat(value.falseLead, 500), banTest = flat(value.banTest, 500);
  const text = [
    `${ru ? "Правда этой арки" : "This arc's truth"}: ${truth}`,
    bornFrom ? `${ru ? "Выросла из" : "Born from"}: ${bornFrom}` : "",
    errand ? `${ru ? "Поручение" : "The errand"}: ${errand}` : "",
    actPlan ? actPlan.acts.map((act) => `- ${ru ? "акт" : "act"} ${act.act}, ${ru ? "до хода" : "to turn"} ${act.untilTurn}: ${act.aim || "—"}${act.converge ? ` (${ru ? "сведение" : "converge"}: ${act.converge})` : ""}`).join("\n") : "",
    falseLead ? `${ru ? "Ложный след" : "The false lead"}: ${falseLead}` : "",
    banTest ? `${ru ? "Слабость героя под нажимом" : "The hero's weakness tested"}: ${banTest}` : "",
  ].filter(Boolean).join("\n");
  return { truth, bornFrom, forHook: flat(value.forHook, 80) || null, errand, region: flat(value.region, 80), actPlan, villainClue: Number.isInteger(clue) && clue >= 1 && clue <= 4 ? clue : null, falseLead, banTest, text, value };
}

/** The arc after its end and the next one's prep: the ended arc goes to the history, the new one's hook is served. */
export function nextArc(arc: ArcState, end: ArcEnd, prep: Pick<ArcPrep, "truth" | "bornFrom" | "forHook">, startTurn: number): ArcState {
  const names = Object.keys(arc.hooks);
  const forHook = hookNamed(names, prep.forHook) ?? leastServedHook(arc.hooks);
  const hooks = { ...arc.hooks, ...(forHook ? { [forHook]: (arc.hooks[forHook] ?? 0) + 1 } : {}) };
  return { n: arc.n + 1, forHook, truth: prep.truth, bornFrom: prep.bornFrom, startedTurn: startTurn, ended: null, hooks,
    history: [...arc.history, { n: arc.n, forHook: arc.forHook, truth: arc.truth.slice(0, 400), how: end.how, endedTurn: end.turn }].slice(-12) };
}

export function arcBlock(source: Pick<RuntimeSource, "privateState">, ru: boolean): string {
  const arc = arcStateOf(source);
  if (!arc) return "";
  const truth = campaignTruthOf(source);
  const hooks = Object.entries(arc.hooks).map(([name, count]) => `${name} — ${count}`).join("; ");
  if (ru) return [`Арка ${arc.n}${arc.forHook ? ` (для зацепки героя: ${arc.forHook})` : ""}.${arc.n > 1 && arc.truth ? ` Правда арки: ${arc.truth}` : ""}${arc.bornFrom ? ` Выросла из: ${arc.bornFrom}` : ""}`,
    truth ? `Правда кампании (не меняется; арки растут из неё и из игры): ${truth}` : "",
    hooks ? `Зацепки героя и сколько арок каждой служило: ${hooks}.` : "",
    arc.history.length ? `Прошлые арки: ${arc.history.map((row) => `${row.n} — ${row.how}`).join("; ")}.` : "",
    arc.ended ? `Арка окончена (${arc.ended.how}); следующую ты напишешь между сессиями.` : "Когда поручение исполнено или провалено и герой дал отчёт — отметь конец арки (note_world kind content, key arc_end, value — чем кончилось)."].filter(Boolean).join("\n");
  return [`Arc ${arc.n}${arc.forHook ? ` (for the hero's hook: ${arc.forHook})` : ""}.${arc.n > 1 && arc.truth ? ` The arc's truth: ${arc.truth}` : ""}${arc.bornFrom ? ` Born from: ${arc.bornFrom}` : ""}`,
    truth ? `The campaign's truth (fixed; arcs are born from it and from play): ${truth}` : "",
    hooks ? `The hero's hooks and how many arcs have served each: ${hooks}.` : "",
    arc.history.length ? `Arcs before: ${arc.history.map((row) => `${row.n} — ${row.how}`).join("; ")}.` : "",
    arc.ended ? `The arc has ended (${arc.ended.how}); you write the next one between sessions.` : "When the errand is done or lost and the hero has given the account, mark the arc's end (note_world kind content, key arc_end, value: how it ended)."].filter(Boolean).join("\n");
}

// --- the villain --------------------------------------------------------------------------------------------------------

export const VILLAIN_ARCHETYPES = ["schemer", "tyrant", "sophisticate", "misguided fool", "monster"] as const;
export type Villain = { name: string; archetype: (typeof VILLAIN_ARCHETYPES)[number]; selfView: string; network: { name: string; role: string }[];
  reveal: string; clues: { text: string; arc: number | null }[]; alive: boolean; fate: string };

export function parseVillain(input: unknown): Villain | null {
  let value = input;
  if (typeof value === "string") { try { value = JSON.parse(value); } catch { return null; } }
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const name = flat(row.name, 120);
  if (!name) return null;
  const said = flat(row.archetype, 40).toLowerCase();
  const archetype = VILLAIN_ARCHETYPES.find((kind) => said === kind) ?? VILLAIN_ARCHETYPES.find((kind) => said.includes(kind.split(" ").at(-1)!)) ?? "schemer";
  const reveal = row.reveal && typeof row.reveal === "object" ? row.reveal as Record<string, unknown> : { truth: row.reveal, clues: row.clues };
  const clues = (Array.isArray(reveal.clues) ? reveal.clues : []).map((item) => (item && typeof item === "object"
    ? { text: flat((item as Record<string, unknown>).text, 240), arc: Number.isInteger((item as Record<string, unknown>).arc) ? (item as Record<string, unknown>).arc as number : null } : { text: flat(item, 240), arc: null }))
    .filter((clue) => clue.text).slice(0, 4);
  const network = (Array.isArray(row.network) ? row.network : []).map((item) => (item && typeof item === "object"
    ? { name: flat((item as Record<string, unknown>).name, 80), role: flat((item as Record<string, unknown>).role, 160) } : { name: flat(item, 80), role: "" })).filter((person) => person.name).slice(0, 3);
  return { name, archetype, selfView: flat(row.selfView ?? row.disposition, 300), network, reveal: flat(reveal.truth, 400), clues, alive: row.alive !== false, fate: flat(row.fate, 200) };
}
export const villainOf = (source: Pick<RuntimeSource, "privateState">) => parseVillain(fact(source, VILLAIN_KEY));
export const serializeVillain = (villain: Villain) => JSON.stringify({ ...villain, reveal: { truth: villain.reveal, clues: villain.clues } });
/** The clue an arc peppers in: the one the arc's prep chose, else the first not yet given. */
export function pepperClue(villain: Villain, arc: number, chosen: number | null): Villain {
  if (villain.clues.some((clue) => clue.arc === arc)) return villain;
  const at = chosen !== null && villain.clues[chosen - 1] && villain.clues[chosen - 1].arc === null ? chosen - 1 : villain.clues.findIndex((clue) => clue.arc === null);
  return at < 0 ? villain : { ...villain, clues: villain.clues.map((clue, index) => (index === at ? { ...clue, arc } : clue)) };
}
export function villainBlock(villain: Villain | null, arc: number, ru: boolean): string {
  if (!villain) return "";
  const clues = villain.clues.map((clue, index) => `${index + 1}) ${clue.text}${clue.arc === null ? "" : clue.arc === arc ? (ru ? " [эта арка]" : " [this arc]") : (ru ? ` [арка ${clue.arc}]` : ` [arc ${clue.arc}]`)}`).join(" ");
  const network = villain.network.map((person) => `${person.name}${person.role ? ` (${person.role})` : ""}`).join(", ");
  if (ru) return `Злодей кампании (один на всю кампанию; живёт сквозь арки; может умереть, когда так скажут кубы): ${villain.name} — ${villain.archetype}.${villain.alive ? "" : ` МЁРТВ: ${villain.fate || "—"}.`} Как он сам себя видит: ${villain.selfView || "—"}. Сеть: ${network || "—"}. Раскрытие (долгое, по уликам; не раньше, чем герой сложит их сам): ${villain.reveal || "—"}. Улики: ${clues || "—"}`;
  return `The campaign's villain (one for the whole campaign; lives across arcs; may die when the dice say): ${villain.name} — ${villain.archetype}.${villain.alive ? "" : ` DEAD: ${villain.fate || "—"}.`} How he sees himself: ${villain.selfView || "—"}. Network: ${network || "—"}. The reveal (long, by clues; never before the hero puts them together): ${villain.reveal || "—"}. Clues: ${clues || "—"}`;
}

// --- dispositions -------------------------------------------------------------------------------------------------------

export const DISPOSITIONS = ["hostile", "wary", "indifferent", "friendly", "devoted"] as const;
export type DispositionWord = (typeof DISPOSITIONS)[number];
export type Disposition = { disposition: DispositionWord; reason: string; turn: number };
const DISPOSITION_RU: Record<DispositionWord, string> = { hostile: "враждебен", wary: "насторожен", indifferent: "равнодушен", friendly: "расположен", devoted: "предан" };
const WORDS_RU: Record<string, DispositionWord> = { "враждебен": "hostile", "враждебна": "hostile", "насторожен": "wary", "насторожена": "wary", "равнодушен": "indifferent", "равнодушна": "indifferent",
  "расположен": "friendly", "расположена": "friendly", "дружелюбен": "friendly", "дружелюбна": "friendly", "предан": "devoted", "предана": "devoted" };

export function dispositionWord(value: unknown): DispositionWord | null {
  const word = flat(value, 40).toLocaleLowerCase();
  return (DISPOSITIONS as readonly string[]).includes(word) ? word as DispositionWord : WORDS_RU[word] ?? null;
}
/** «Name: wary — she saw him pocket the seal» (also «Name → wary (why)»): who, the word, the reason line. */
export function parseDispositionLine(line: string): { name: string; disposition: DispositionWord; reason: string } | null {
  const found = /^\s*(.+?)\s*(?::|→|->|—|–)\s*([\p{L}]+)\s*(?:(?:—|–|-|:|,|\()\s*(.*?)\)?\s*)?$/u.exec(line);
  if (!found) return null;
  const disposition = dispositionWord(found[2]);
  return disposition && found[1] ? { name: found[1].trim().slice(0, 120), disposition, reason: flat(found[3] ?? "", 240) } : null;
}
export function dispositionOf(source: Pick<RuntimeSource, "privateState">, entityId: string): Disposition | null {
  const raw = fact(source, `${DISPOSITION_PREFIX}${entityId}`);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { d?: unknown; why?: unknown; turn?: unknown };
    const disposition = dispositionWord(value.d);
    return disposition ? { disposition, reason: flat(value.why, 240), turn: Number(value.turn) || 0 } : null;
  } catch { return null; }
}
export const dispositionFact = (entityId: string, value: Disposition): { key: string; value: string } =>
  ({ key: `${DISPOSITION_PREFIX}${entityId}`, value: JSON.stringify({ d: value.disposition, why: value.reason, turn: value.turn }) });
export function dispositionsOf(source: Pick<RuntimeSource, "privateState">): Record<string, Disposition> {
  const facts = source.privateState.fact;
  if (!facts || typeof facts !== "object" || Array.isArray(facts)) return {};
  return Object.fromEntries(Object.keys(facts).filter((key) => key.startsWith(DISPOSITION_PREFIX)).flatMap((key) => {
    const id = key.slice(DISPOSITION_PREFIX.length), value = dispositionOf(source, id);
    return value ? [[id, value]] : [];
  }));
}
/** «Now»: the disposition of everyone present toward the hero (a named NPC without one is asked for). */
export function dispositionsLine(source: Pick<RuntimeSource, "privateState">, present: readonly { id: string; name: string }[], ru: boolean): string {
  if (!present.length) return "";
  const rows = present.map((person) => {
    const value = dispositionOf(source, person.id);
    if (!value) return `${person.name} — ${ru ? "ещё не записано: запиши в этом ходу" : "not on record yet: set it this turn"}`;
    return `${person.name} — ${ru ? DISPOSITION_RU[value.disposition] : value.disposition}${value.reason ? ` (${value.reason})` : ""}`;
  });
  return ru
    ? `Отношение к герою тех, кто здесь (живёт между сессиями; изменилось в ходу — запиши: note_world kind content, key disposition, value «Имя: hostile | wary | indifferent | friendly | devoted — почему»): ${rows.join("; ")}.`
    : `Disposition toward the hero of those present (it lives across sessions; when a turn changes it, record it: note_world kind content, key disposition, value «Name: hostile | wary | indifferent | friendly | devoted — why»): ${rows.join("; ")}.`;
}
