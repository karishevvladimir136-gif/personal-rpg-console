// MAPS_2 Part 3 (SCENE_THINGS): the things in sight — one output of the DM layer on the turn record. For each thing the
// narration puts in the hero's perception that is not already a record (a boat, a cart, an animal, a stranger, an object,
// a light), finish_turn `inSight` gives its name, its kind, its bearing from the hero (a compass direction and feet, or a
// cell of the fight's grid) and whether it moves. The threshold rule's «what appears» is exactly this list. The list is
// the state at the end of the turn: the place's map from above draws the latest committed turn's list, so a thing stays
// while the turns keep listing it and leaves when the narration says it left or a turn ends without it.
// Pure: the parser the server uses on finish_turn and the shapes the surface reads.

// MERGE_ROUND_2 decision 3: a sound with a direction stays on the list as `sound` — drawn as heard (a sound glyph, no
// body, the bearing as a short arc), never as a thing seen.
export const SIGHT_KINDS = ["boat", "cart", "animal", "person", "object", "light", "sound"] as const;
export type SightKind = (typeof SIGHT_KINDS)[number];
/** The eight compass points; north is the top of the place's map from above (the far side of the place). */
export const COMPASS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;
export type Compass = (typeof COMPASS)[number];
/** A thing's place: a direction and the distance in feet from the hero, or a cell of the grid (in a fight). */
export type SightBearing = { direction: Compass; feet: number } | { cell: [number, number] };
export type ThingInSight = { name: string; kind: SightKind; bearing: SightBearing; moving?: true };

export const IN_SIGHT_MAX = 8;
export const SIGHT_NAME_MAX = 80;
/** A mile: farther than that is the horizon, not a thing on the place's map. */
export const SIGHT_FEET_MAX = 5280;
export const SIGHT_CELL_MAX = 59;

const WORDS: Record<string, Compass> = {
  n: "n", north: "n", ne: "ne", northeast: "ne", e: "e", east: "e", se: "se", southeast: "se",
  s: "s", south: "s", sw: "sw", southwest: "sw", w: "w", west: "w", nw: "nw", northwest: "nw",
  "с": "n", "север": "n", "св": "ne", "северовосток": "ne", "в": "e", "восток": "e", "юв": "se", "юговосток": "se",
  "ю": "s", "юг": "s", "юз": "sw", "югозапад": "sw", "з": "w", "запад": "w", "сз": "nw", "северозапад": "nw",
};
/** A direction in the tool's words or spelled out («north-east», «Северо-запад»); anything else → null. */
export function compassOf(value: unknown): Compass | null {
  if (typeof value !== "string") return null;
  return WORDS[value.toLocaleLowerCase().replace(/[\s_-]+/gu, "")] ?? null;
}
/** The step on the map one cell in a direction (x right, y down; north is up). */
export const COMPASS_STEP: Record<Compass, [number, number]> = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1] };

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.normalize("NFC").replace(/\s+/gu, " ").trim().slice(0, max).trim() : "");
const nameKey = (name: string) => name.toLocaleLowerCase().replace(/^(?:the|a|an)\s+/u, "");

/** The tool's words: «n 200» (a compass point and feet; «ft» or «feet» may follow) or «cell 7,3». */
function bearingText(text: string): SightBearing | string {
  const said = text.normalize("NFC").trim().toLocaleLowerCase();
  const cell = /^(?:cell|клетка)\s*\(?\s*(\d{1,2})\s*[,;\s]\s*(\d{1,2})\s*\)?$/u.exec(said);
  if (cell) return bearingOf({ cell: [Number(cell[1]), Number(cell[2])] });
  const way = /^([a-zа-яё\s_-]+?)[\s,]+(\d{1,5})\s*(?:ft|feet|foot|фут(?:ов|а)?)?\.?$/u.exec(said);
  if (way) return bearingOf({ direction: way[1], feet: Number(way[2]) });
  return "bearing must be a compass point and feet («n 200») or a cell («cell 7,3»)";
}

function bearingOf(value: unknown): SightBearing | string {
  if (typeof value === "string") return bearingText(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) return "bearing needs a direction and feet, or a cell";
  const row = value as { direction?: unknown; feet?: unknown; cell?: unknown };
  if (Array.isArray(row.cell)) {
    const [x, y] = row.cell;
    if (Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x <= SIGHT_CELL_MAX && y <= SIGHT_CELL_MAX) return { cell: [x, y] };
    return `bearing cell must be two whole numbers from 0 to ${SIGHT_CELL_MAX}`;
  }
  const direction = compassOf(row.direction);
  if (!direction) return "bearing direction must be a compass point (n, ne, e, se, s, sw, w, nw)";
  const feet = typeof row.feet === "number" && Number.isFinite(row.feet) ? Math.round(row.feet) : NaN;
  if (!(feet >= 0 && feet <= SIGHT_FEET_MAX)) return `bearing feet must be a number from 0 to ${SIGHT_FEET_MAX}`;
  return { direction, feet };
}

/** finish_turn `inSight`, checked: each thing kept or dropped with its reason (one bad entry never costs the turn). A
 * name already on record (`recordNames`, lower case) is dropped: a person on record is marked present instead. */
export function parseInSight(value: unknown, recordNames: ReadonlySet<string> = new Set()): { things: ThingInSight[]; dropped: { name: string; reason: string }[] } {
  const things: ThingInSight[] = [];
  const dropped: { name: string; reason: string }[] = [];
  if (value === undefined || value === null) return { things, dropped };
  if (!Array.isArray(value)) return { things, dropped: [{ name: "", reason: "inSight must be a list" }] };
  const seen = new Set<string>();
  for (const raw of value) {
    const row = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const name = clean(row.name, SIGHT_NAME_MAX);
    const drop = (reason: string) => dropped.push({ name, reason });
    if (!name) { drop("a thing needs its name"); continue; }
    const kind = typeof row.kind === "string" ? row.kind.toLocaleLowerCase().trim() : "";
    if (!(SIGHT_KINDS as readonly string[]).includes(kind)) { drop(`kind must be one of ${SIGHT_KINDS.join(", ")}`); continue; }
    const key = nameKey(name);
    if (recordNames.has(key) || recordNames.has(name.toLocaleLowerCase())) { drop("already a record: mark a person present instead (upsert_character present true)"); continue; }
    if (seen.has(key)) { drop("listed twice"); continue; }
    const bearing = bearingOf(row.bearing);
    if (typeof bearing === "string") { drop(bearing); continue; }
    if (things.length >= IN_SIGHT_MAX) { drop(`at most ${IN_SIGHT_MAX} things`); continue; }
    seen.add(key);
    things.push({ name, kind: kind as SightKind, bearing, ...(row.moving === true ? { moving: true as const } : {}) });
  }
  return { things, dropped };
}

/** A stored list read back (the turn record, the public turn): only well-formed things survive. */
export function inSightOf(value: unknown): ThingInSight[] {
  return parseInSight(value).things;
}

/** One line for the DM's context and the tests: «the lighter (boat, n 200 ft, moving)». */
export function sightLine(thing: ThingInSight): string {
  const where = "cell" in thing.bearing ? `cell ${thing.bearing.cell[0]},${thing.bearing.cell[1]}` : `${thing.bearing.direction} ${thing.bearing.feet} ft`;
  return `${thing.name} (${thing.kind}, ${where}${thing.moving ? ", moving" : ""})`;
}
