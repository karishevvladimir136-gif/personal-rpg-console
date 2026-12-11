// DM_PROMPT_DIET_1 Part D item 1: the facts-of-the-scene table — at most 150 tokens, always the last block before the
// player's input (after the «this turn» card). The day and the hour from the clock; every open deadline with its date and
// what is owed to whom (the journal's dated entries and the owner's pins that name a date: a deadline is a record with a
// date, so it cannot drift); the hero's purse; the hero's promises; where the party is and who is present. The DM is told
// these are the table's facts and that a line contradicting them is wrong. The playtest's three complaints are its tests:
// the fee «in four days» told as «the day after tomorrow» too early, the clock stuck after a rewind, the purse never seen.
import { activeFightClock } from "../../../fight/context-part.ts";
import type { RuntimeSource } from "../../server-contracts.ts";
import type { Quest } from "../../../persistence/contracts.ts";
import { walletLine, walletOfEntity } from "../../../inventory/model.ts";
import { campaignDay, longRestEnds } from "../../world-day.ts";
import { estimateTokens } from "../tokens.ts";

export const FACTS_TOKEN_CAP = 150;
export const FACTS_HEADER_EN = "Facts of the table (from the records; a line of yours that contradicts them is wrong):";
export const FACTS_HEADER_RU = "Факты стола (из записей; твоя строка, которая им противоречит, — ошибка):";

const clip = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);
const hhmm = (minutes: number) => { const rest = ((Math.floor(minutes) % 1440) + 1440) % 1440; return `${String(Math.floor(rest / 60)).padStart(2, "0")}:${String(rest % 60).padStart(2, "0")}`; };
const DATE_WORDS = /\b(day \d+|by|due|deadline|until|before|tomorrow|tonight)\b|(день \d+|срок|до |завтра|к утру|к вечеру)/iu;

/** «today», «tomorrow», «the day after tomorrow», «in 4 days», «overdue» — the due day against the clock's day. */
export function dueWords(dueMinutes: number, nowMinutes: number, longRests: readonly number[], ru = false): string {
  if (dueMinutes < nowMinutes) {
    const hours = Math.max(1, Math.round((nowMinutes - dueMinutes) / 60));
    return ru ? `просрочено на ${hours} ч` : `overdue by ${hours} h`;
  }
  const days = campaignDay(dueMinutes, longRests) - campaignDay(nowMinutes, longRests);
  if (days <= 0) { const hours = Math.max(0, Math.round((dueMinutes - nowMinutes) / 60)); return ru ? `сегодня, через ${hours} ч` : `today, in ${hours} h`; }
  if (days === 1) return ru ? "завтра" : "tomorrow";
  if (days === 2) return ru ? "послезавтра" : "the day after tomorrow";
  return ru ? `через ${days} дн.` : `in ${days} days`;
}

/** The table: its lines, newest-first deadlines clipped to the token cap (the journal keeps the rest). */
export function factsTable(source: RuntimeSource, ru = false): string {
  const { snapshot, runtime } = source;
  const rests = longRestEnds(runtime.restRecords);
  const now = runtime.worldMinutes;
  const name = (id: string | null | undefined) => (id ? snapshot.entities.find((row) => row.id === id)?.name ?? null : null);
  const place = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id);
  const parent = place?.detail?.parentId ? snapshot.locations.find((row) => row.id === place.detail!.parentId) : null;
  const hero = snapshot.entities.find((row) => row.kind === "player");
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const present = (runtime.configuration?.presentEntityIds ?? []).filter((id) => id !== hero?.id).map(name).filter((n): n is string => !!n);
  const lines: string[] = [];
  // MERGE_ROUND_4 item 4: in a fight the time to the second (a round is 6 seconds)
  const inFight = activeFightClock(source);
  const clockText = inFight ?? hhmm(now);
  lines.push(ru ? `- Сейчас: день ${campaignDay(now, rests)}, ${clockText}${place ? `; место: ${place.name}${parent ? ` (${parent.name})` : ""}` : ""}.`
    : `- Now: day ${campaignDay(now, rests)}, ${clockText}${place ? `; at ${place.name}${parent ? ` (${parent.name})` : ""}` : ""}.`);
  if (present.length) lines.push(ru ? `- Рядом: ${present.join(", ")}.` : `- Present: ${present.join(", ")}.`);
  if (hero) lines.push(`- ${walletLine(walletOfEntity(hero), ru ? "ru" : "en")}.`);
  const open = snapshot.quests.filter((row) => row.campaign_id === snapshot.campaign.id && row.status === "open");
  const dated = open.filter((row) => typeof row.detail?.dueWorldMinutes === "number").sort((a, b) => a.detail!.dueWorldMinutes! - b.detail!.dueWorldMinutes!);
  const entry = (row: Quest) => {
    const due = row.detail?.dueWorldMinutes;
    const whom = row.detail?.owed ? clip(row.detail.owed, 60) : name(row.detail?.counterpartId) ?? "";
    const when = typeof due === "number" ? `day ${campaignDay(due, rests)} ${hhmm(due)} (${dueWords(due, now, rests, ru)})` : (ru ? "без даты" : "no date");
    return `«${clip(row.title, 48)}»${whom ? ` — ${whom}` : ""} — ${ru ? when.replace(/^day /u, "день ") : when}`;
  };
  const deadlines = dated.filter((row) => row.kind !== "promise").map((row) => `- ${ru ? "Срок" : "Due"}: ${entry(row)}.`);
  const promises = [...dated.filter((row) => row.kind === "promise"), ...open.filter((row) => row.kind === "promise" && typeof row.detail?.dueWorldMinutes !== "number")]
    .map((row) => `- ${ru ? "Обещано" : "Promised"}: ${entry(row)}.`);
  const pins = (snapshot.campaign.pinned_facts ?? []).filter((pin) => DATE_WORDS.test(pin.text)).map((pin) => `- ${ru ? "Владелец" : "Owner"}: ${clip(pin.text, 110)}`);
  const header = ru ? FACTS_HEADER_RU : FACTS_HEADER_EN;
  const optional = [...deadlines, ...promises, ...pins];
  const kept = [...lines];
  let left = 0;
  for (const [index, line] of optional.entries()) {
    const more = optional.length - index - 1;
    const tail = more ? `\n- ${ru ? `и ещё ${more} — в журнале` : `${more} more in the journal`}.` : "";
    if (estimateTokens([header, ...kept, line].join("\n") + tail) > FACTS_TOKEN_CAP) { left = optional.length - index; break; }
    kept.push(line);
  }
  if (left) kept.push(`- ${ru ? `и ещё ${left} — в журнале` : `${left} more in the journal`}.`);
  void controlled;
  return [header, ...kept].join("\n");
}
