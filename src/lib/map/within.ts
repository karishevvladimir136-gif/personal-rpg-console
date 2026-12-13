// FIX_FROM_FLAGS_1 Part 2 (flag 7): whether a place the DM hung under a town lies inside it or only near it. The pit head
// «near Marrowgate» was drawn as a pin on the town's picture; a place the DM names as outside the town («near», «on the road
// to», «half a day east of») hangs under the region, not under the town. The DM's own words decide: the bookkeeper's
// `upsert_place` records `detail.within` from the place's whereabouts when it writes them (execute.ts), and a place written
// before this round is read the same way from its whereabouts — the «re-read once» needs no migration,
// because the rule is the same pure function of words already on record. Pure; no imports.

export type Within = "town" | "region";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Words that put a place outside the settlement it is named with: «near / outside / beyond <the town>», a distance («half a
 * day east», «two miles»), «on the road to». A bare «near» is no such word: «near the square» is in the town. */
function outside(text: string, town: string | null): boolean {
  const name = town ? `|${escape(town.trim())}` : "";
  const toTown = new RegExp(`\\b(?:near|nearby|outside|beyond|past|off|away from|out of)\\s+(?:the\\s+)?(?:town|city|village|walls?|gates?${name})\\b`, "iu");
  const toTownRu = new RegExp(`(?:^|\\s)(?:возле|около|недалеко от|неподалёку от|неподалеку от|за)\\s+(?:город\\S*|стен\\S*|ворот\\S*${name})`, "iu");
  return toTown.test(text) || toTownRu.test(text)
    || /\b(?:a|an|one|two|three|four|five|half a|half an|\d+)\s+(?:mile|league|hour|day|day's|days')s?\b/iu.test(text)
    || /\bon the (?:road|way|track|causeway|path) (?:to|from|out of)\b/iu.test(text)
    || /(?:^|\s)(?:в пути|по дороге (?:в|к|на))/iu.test(text)
    || /(?:^|\s)в\s+(?:\S+\s+)?(?:мил|верст|дн[яеи]|дне|час|получас)\S*/iu.test(text);
}
const INSIDE = [
  /\b(?:in|inside|within) (?:the )?(?:town|city|village|walls)\b/iu,
  /(?:^|\s)(?:в городе|внутри стен)(?:\s|$|[,.])/iu,
];

/** Inside the town or out in the region, from the DM's words for where the place is; null when the words do not say.
 * `town`: the settlement's name («near Marrowgate»). */
export function withinFromWords(text: string | null | undefined, town: string | null = null): Within | null {
  const words = (text ?? "").trim();
  if (!words) return null;
  if (INSIDE.some((rule) => rule.test(words))) return "town";
  return outside(words, town) ? "region" : null;
}

/** A place's `within`: the record's (the bookkeeper's), else read from its whereabouts (a place written before), else
 * inside — a place hung under a town without words otherwise lies in it. */
export function withinOf(location: { detail?: unknown }, town: string | null = null): Within {
  const detail = (location.detail ?? {}) as { within?: unknown; whereabouts?: unknown };
  if (detail.within === "town" || detail.within === "region") return detail.within;
  return withinFromWords(typeof detail.whereabouts === "string" ? detail.whereabouts : null, town) ?? "town";
}

/** The places' tree with `within` applied: a place the words put outside its parent hangs one level up (the pit head «near
 * Marrowgate» under the region, beside the town, not on its plan). Pure: the same records, other parents. */
export function withWithin<T extends { locations: readonly { id: string; name: string; detail?: unknown }[] }>(snapshot: T): T {
  const byId = new Map(snapshot.locations.map((row) => [row.id, row]));
  const parentOf = (row: { detail?: unknown }) => { const id = (row.detail as { parentId?: unknown } | undefined)?.parentId; return typeof id === "string" ? id : null; };
  let changed = false;
  const locations = snapshot.locations.map((row) => {
    const parentId = parentOf(row);
    const parent = parentId ? byId.get(parentId) : undefined;
    if (!parent || withinOf(row, parent.name) !== "region") return row;
    changed = true;
    const up = parentOf(parent);
    const { parentId: _old, ...rest } = (row.detail ?? {}) as Record<string, unknown>;
    void _old;
    return { ...row, detail: up ? { ...rest, parentId: up, nearId: parent.id } : { ...rest, nearId: parent.id } };
  });
  return changed ? { ...snapshot, locations } as T : snapshot;
}
