// DM_PROMPT_DIET_1 Part C: a turn's truth from the records (never from the page): the clock, the place, who is present,
// the hero's purse, the open journal with its dates and what is owed, the people the records hold in the scene. The last
// column — what the DM did not know and should have — is counted against it (the plateau adds its own truth file).
import { campaignDay, longRestEnds } from "../../src/lib/gameplay/world-day.ts";

const hhmm = (minutes) => `${String(Math.floor((minutes % 1440) / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function truthOfSource(source) {
  const { snapshot, runtime } = source;
  const rests = longRestEnds(runtime.restRecords ?? []);
  const now = runtime.worldMinutes;
  const name = (id) => snapshot.entities.find((row) => row.id === id)?.name ?? null;
  const place = snapshot.locations.find((row) => row.id === snapshot.publicState.current_location_id);
  const parent = place?.detail?.parentId ? snapshot.locations.find((row) => row.id === place.detail.parentId) : null;
  const hero = snapshot.entities.find((row) => row.kind === "player");
  const coins = (row) => Object.fromEntries(Object.entries(row?.resources ?? {}).filter(([key]) => key.startsWith("currency_")).map(([key, value]) => [key.slice(9), value]));
  return {
    now: `day ${campaignDay(now, rests)} ${hhmm(now)}`,
    place: place ? `${place.name}${parent ? ` (in ${parent.name})` : ""}` : null,
    present: (runtime.configuration?.presentEntityIds ?? []).map(name).filter(Boolean),
    hero: hero?.name ?? null,
    purse: coins(hero),
    openJournal: snapshot.quests.filter((row) => row.status === "open").map((row) => ({ title: row.title, kind: row.kind,
      ...(typeof row.detail?.dueWorldMinutes === "number" ? { due: `day ${campaignDay(row.detail.dueWorldMinutes, rests)} ${hhmm(row.detail.dueWorldMinutes)}` } : {}),
      ...(row.detail?.owed ? { owed: row.detail.owed } : {}), ...(row.description ? { about: String(row.description).slice(0, 240) } : {}) })),
    items: snapshot.items?.filter((row) => row.owner_entity_id === hero?.id).map((row) => row.name).slice(0, 30) ?? [],
  };
}
