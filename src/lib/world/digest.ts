// WORLD_1 Part 2 item 5: what the DM reads of the world. Never the whole sheet (MERGE_ROUND_1's lesson on mass): a
// DIGEST of at most 400 tokens — the realm the party is in, its neighbours, the capital, the faith, what everyone
// knows — and, when a turn needs more, one PAGE by tool (`world_page`: a realm with its fears, places, roads and
// rivers; a place; the powers and the legends). The digest is public knowledge and is kept as a canon document of the
// campaign (the DM's layer 2 reads canon; the owner reads and corrects it in the Library); the pages are DM-private
// notes the context never loads by itself. Pure.
import { estimateTokens } from "../gameplay/dm-loop/tokens.ts";
import { WILD, neighbours, realmAt, type WorldCell, type WorldPlace, type WorldRealm, type WorldSheet } from "./sheet.ts";

export const WORLD_DIGEST_TOKENS = 400;
/** The DM-private facts that hold the pages: `world_overview`, `world_realm_a` …; the context leaves `world_*` facts
 * out of the per-turn notes (context.ts serverKept) — they are read by tool. */
export const WORLD_FACT_PREFIX = "world_";
export const worldDocumentTitle = (sheet: Pick<WorldSheet, "name" | "language">) => (sheet.language === "ru" ? `Мир: ${sheet.name}` : `The world: ${sheet.name}`);

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
const COMPASS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"] as const;
/** The compass side and the days' ride (a cell is about a day) from one cell to another. */
export function bearing(from: WorldCell, to: WorldCell): { side: (typeof COMPASS)[number] | "here"; days: number } {
  const dc = to.c - from.c, dr = to.r - from.r, days = Math.round(Math.hypot(dc, dr));
  if (!days) return { side: "here", days: 0 };
  return { side: COMPASS[(Math.round(Math.atan2(dr, dc) / (Math.PI / 4)) + 8) % 8], days };
}
const capitalOf = (sheet: WorldSheet, realm: WorldRealm): WorldPlace | null => sheet.places.find((place) => place.kind === "capital" && same(place.name, realm.capital)) ?? null;
/** The realms whose land touches a realm's land on the grid. */
export function neighbourRealms(sheet: WorldSheet, realmId: string): WorldRealm[] {
  const touching = new Set<string>();
  for (let r = 0; r < sheet.grid.rows; r++) for (let c = 0; c < sheet.grid.cols; c++) {
    if (realmAt(sheet.grid, { c, r }) !== realmId) continue;
    for (const next of neighbours({ c, r }, sheet.grid)) { const other = realmAt(sheet.grid, next); if (other !== WILD && other !== realmId) touching.add(other); }
  }
  return sheet.realms.filter((realm) => touching.has(realm.id));
}
const where = (sheet: WorldSheet, cell: WorldCell) => { const at = bearing(sheet.party.cell, cell); return at.side === "here" ? "here" : `${at.days} day${at.days === 1 ? "" : "s"} ${at.side}`; };

/** The digest: at most WORLD_DIGEST_TOKENS by the app's own estimate. Parts are dropped from the far end of the world
 * inward until it fits; the party's own realm is never dropped. */
export function worldDigest(sheet: WorldSheet): { text: string; tokens: number; dropped: string[] } {
  const home = sheet.realms.find((realm) => realm.id === sheet.party.realmId) ?? sheet.realms[0];
  const near = neighbourRealms(sheet, home.id), far = sheet.realms.filter((realm) => realm !== home && !near.includes(realm));
  const capital = capitalOf(sheet, home);
  const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  const head = [
    `${sheet.name}. ${short(sheet.summary, 320)}`,
    `The party: ${sheet.party.place}, in ${sheet.party.region}, in the realm of ${home.name} — capital ${home.capital}${capital ? ` (${where(sheet, capital.cell)})` : ""}. People: ${short(home.people, 110)}. Faith: ${short(home.faith, 110)}. Lives by: ${short(home.living, 80)}. Known for: ${short(home.knownFor, 90)}.`,
    `A day's ride — north: ${short(sheet.party.around.north, 70)}; east: ${short(sheet.party.around.east, 70)}; south: ${short(sheet.party.around.south, 70)}; west: ${short(sheet.party.around.west, 70)}.`,
  ];
  const optional: { label: string; text: string }[] = [
    ...(sheet.disputes.length ? [{ label: "disputes", text: `Sources disagree (the owner has not settled it; do not settle it for them): ${sheet.disputes.slice(0, 3).map((row) => `${row.subject}'s ${row.field} — ${row.used} here, ${row.others.join(" / ")} by another source`).join("; ")}.` }] : []),
    { label: "tool", text: "More by tool: world_page with a realm's, place's or river's name (or «powers», «legends») gives its page. When the party heads for a place on the world map, record it with upsert_place under the same name." },
    ...(near.length ? [{ label: "neighbours", text: `Neighbours: ${near.map((realm) => { const seat = capitalOf(sheet, realm); return `${realm.name} (capital ${realm.capital}${seat ? `, ${where(sheet, seat.cell)}` : ""}; ${short(realm.knownFor, 60)})`; }).join("; ")}.` }] : []),
    ...(sheet.powers.length ? [{ label: "powers", text: `Powers everyone names: ${sheet.powers.slice(0, 5).map((power) => `${power.name} (${short(power.domain, 40)})`).join("; ")}.` }] : []),
    ...(sheet.legends.length ? [{ label: "legends", text: `Legends everyone has heard: ${sheet.legends.slice(0, 3).map((legend) => legend.title).join("; ")}.` }] : []),
    ...(far.length ? [{ label: "far realms", text: `Further off: ${far.map((realm) => `${realm.name} (capital ${realm.capital})`).join("; ")}.` }] : []),
  ];
  const dropped: string[] = [];
  const kept = [...optional];
  const text = () => [...head, ...kept.map((row) => row.text)].join("\n");
  while (kept.length && estimateTokens(text()) > WORLD_DIGEST_TOKENS) dropped.unshift(kept.pop()!.label);
  let out = text();
  // the head alone is over (very long names or a wordy summary): clip it — the budget is a promise
  while (estimateTokens(out) > WORLD_DIGEST_TOKENS) out = `${out.slice(0, Math.floor(out.length * 0.94)).trimEnd()}…`;
  return { text: out, tokens: estimateTokens(out), dropped };
}

export type WorldPageRecord = { key: string; title: string; names: string[]; text: string };
const PAGE_CHARS = 5200;

/** The pages the tool serves: the overview (powers, legends, every realm in a line) and one per realm. DM-private. */
export function worldPages(sheet: WorldSheet): WorldPageRecord[] {
  const overview: WorldPageRecord = {
    key: `${WORLD_FACT_PREFIX}overview`, title: `${sheet.name} — the world`, names: [sheet.name, "overview", "world", "powers", "gods", "legends", "обзор", "мир", "боги", "легенды", ...sheet.powers.map((row) => row.name), ...sheet.legends.map((row) => row.title)],
    text: [
      `${sheet.name}. ${sheet.summary}`,
      `Realms: ${sheet.realms.map((realm) => `${realm.name} (capital ${realm.capital}; ${realm.peril})`).join("; ")}.`,
      "Gods and powers:", ...sheet.powers.map((power) => `- ${power.name} — ${power.domain}. ${power.text}`),
      "Legends:", ...sheet.legends.map((legend) => `- ${legend.title}${legend.realmId ? ` (${sheet.realms.find((realm) => realm.id === legend.realmId)?.name ?? ""})` : ""}: ${legend.text}`),
      ...(sheet.disputes.length ? ["Where the owner's sources disagree (unsettled):", ...sheet.disputes.map((row) => `- ${row.subject}, ${row.field}: ${row.used} (drawn) / ${row.others.join(" / ")}`)] : []),
    ].join("\n").slice(0, PAGE_CHARS),
  };
  const realmPages = sheet.realms.map((realm): WorldPageRecord => {
    const places = sheet.places.filter((place) => place.realmId === realm.id);
    const ids = new Set(places.map((place) => place.id));
    const name = (id: string) => sheet.places.find((place) => place.id === id)?.name ?? id;
    const roads = sheet.roads.filter((road) => ids.has(road.from) || ids.has(road.to));
    const rivers = sheet.rivers.filter((river) => river.path.some((cell) => realmAt(sheet.grid, cell) === realm.id));
    const home = realm.id === sheet.party.realmId;
    return {
      key: `${WORLD_FACT_PREFIX}realm_${realm.id.toLowerCase()}`, title: realm.name, names: [realm.name, realm.capital, ...places.map((place) => place.name), ...rivers.map((river) => river.name)],
      text: [
        `${realm.name}${home ? " — the realm the party is in" : ""}. Capital: ${realm.capital}. (${realm.origin === "pack" ? "from the owner's sources" : "invented for this campaign"})`,
        `People: ${realm.people}`, `Faith: ${realm.faith}`, `Lives by: ${realm.living}`, `Known for: ${realm.knownFor}`,
        `Fears (DM-side; the realm does not say it aloud): ${realm.fears}`, `The roads are ${realm.peril}.`,
        `Neighbours: ${neighbourRealms(sheet, realm.id).map((other) => other.name).join(", ") || "none by land"}.`,
        "Places (from the party: days and side; grid cell):",
        ...places.map((place) => `- ${place.name} — ${place.kind}; ${where(sheet, place.cell)}; cell ${place.cell.c},${place.cell.r}; ${place.known ? "everyone knows of it" : "only rumoured"}. ${place.line}`),
        ...(roads.length ? [`Roads: ${roads.map((road) => `${name(road.from)} – ${name(road.to)}${road.name ? ` («${road.name}»)` : ""}${road.sea ? " by sea" : `, about ${Math.max(1, road.path.length - 1)} days`}`).join("; ")}.`] : []),
        ...(rivers.length ? [`Rivers: ${rivers.map((river) => river.name).join(", ")}.`] : []),
        ...sheet.legends.filter((legend) => legend.realmId === realm.id).map((legend) => `Legend told here — ${legend.title}: ${legend.text}`),
      ].join("\n").slice(0, PAGE_CHARS),
    };
  });
  const lonely = sheet.places.filter((place) => place.realmId === null);
  if (lonely.length) overview.text = `${overview.text}\nPlaces no realm holds: ${lonely.map((place) => `${place.name} (${place.kind}; ${where(sheet, place.cell)}; ${place.known ? "known" : "only rumoured"}) — ${place.line}`).join(" ")}`.slice(0, PAGE_CHARS);
  overview.names.push(...lonely.map((place) => place.name));
  return [overview, ...realmPages];
}

const words = (value: string) => value.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 1);
/** The tool's answer: the page that carries the asked name (a realm, its capital, a place, a river, «powers»,
 * «legends»); when nothing matches, the names that can be asked. Reads the DM's private facts as stored. */
export function worldPage(facts: unknown, query: string): { found: boolean; title: string; page: string; available: string[] } {
  const stored = facts && typeof facts === "object" && !Array.isArray(facts) ? (facts as Record<string, unknown>) : {};
  const pages = Object.entries(stored).filter(([key, value]) => key.startsWith(WORLD_FACT_PREFIX) && typeof value === "string").map(([key, value]) => readPage(key, value as string))
    .filter((page): page is WorldPageRecord => page !== null).sort((a, b) => a.key.localeCompare(b.key));
  const available = pages.map((page) => page.title);
  const wanted = query.trim().toLocaleLowerCase();
  if (!pages.length || !wanted) return { found: false, title: "", page: "", available };
  const exact = pages.find((page) => page.names.some((name) => same(name, wanted)));
  const asked = words(wanted);
  const loose = exact ?? pages.find((page) => page.names.some((name) => { const have = words(name); return asked.every((word) => have.includes(word)) || (have.length > 0 && have.every((word) => asked.includes(word))); }));
  return loose ? { found: true, title: loose.title, page: loose.text, available } : { found: false, title: "", page: "", available };
}
/** A page as a private fact's value: a JSON header line (title and the names it answers to), then the text. */
export const pageFactValue = (page: WorldPageRecord) => `${JSON.stringify({ title: page.title, names: page.names.slice(0, 60) })}\n${page.text}`.slice(0, 5900);
function readPage(key: string, stored: string): WorldPageRecord | null {
  // a note kept with its validity (private-notes.ts's envelope) carries the page in «v»
  let value = stored;
  if (stored.startsWith("{\"v\":")) { try { const note = JSON.parse(stored) as { v?: unknown }; if (typeof note.v === "string") value = note.v; } catch { /* a plain page */ } }
  const cut = value.indexOf("\n");
  if (cut < 0) return null;
  try {
    const head = JSON.parse(value.slice(0, cut)) as { title?: unknown; names?: unknown };
    if (typeof head.title !== "string" || !Array.isArray(head.names)) return null;
    return { key, title: head.title, names: head.names.filter((name): name is string => typeof name === "string"), text: value.slice(cut + 1) };
  } catch { return null; }
}
