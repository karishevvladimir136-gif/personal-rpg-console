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
/** A thing's place: a direction and the distance in feet from the hero, or a cell of the grid (in a fight).
 * PLAY_4_FIXES_2 item 5: `near` — a person on record the narration puts in the scene with no bearing given: beside the
 * party, drawn on the nearest free cell (the server writes it; the DM's own list gives bearings). */
export type SightBearing = { direction: Compass; feet: number } | { cell: [number, number] } | { near: true };
/** `entityId` is for a person in sight. A light may refer to its visible bearer by exact public name.
 * A bearer never makes somebody present, even when the bearer was named in a previous turn. */
export type ThingInSight = { name: string; kind: SightKind; bearing: SightBearing; moving?: true; entityId?: string; carriedBy?: string };

export const IN_SIGHT_MAX = 8;
/** The stored list: the DM's eight and the people on record the server adds (item 5). */
export const IN_SIGHT_STORED_MAX = 16;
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

// Never turn a partial name, a pronoun or an ambiguous match into a new source of light.
const carrierName = (value: unknown) => {
  const name = clean(value, SIGHT_NAME_MAX + 1);
  return name.length <= SIGHT_NAME_MAX ? name : "";
};
export function lightBearer<T extends { name: string }>(people: readonly T[], raw: unknown): T | null {
  const name = carrierName(raw).toLowerCase();
  if (!name) return null;
  const matches = people.filter((person) => carrierName(person.name).toLowerCase() === name);
  return matches.length === 1 ? matches[0] : null;
}

/** The tool's words: «n 200» (a compass point and feet; «ft» or «feet» may follow) or «cell 7,3». */
function bearingText(text: string): SightBearing | string {
  const said = text.normalize("NFC").trim().toLocaleLowerCase();
  const cell = /^(?:cell|клетка)\s*\(?\s*(\d{1,2})\s*[,;\s]\s*(\d{1,2})\s*\)?$/u.exec(said);
  if (cell) return bearingOf({ cell: [Number(cell[1]), Number(cell[2])] });
  const way = /^([a-zа-яё\s_-]+?)[\s,]+(\d{1,5})\s*(?:ft|feet|foot|фут(?:ов|а)?)?\.?$/u.exec(said);
  if (way) return bearingOf({ direction: way[1], feet: Number(way[2]) });
  return "bearing must be a compass point and feet («n 200») or a cell («cell 7,3»)";
}

function bearingOf(value: unknown, stored = false): SightBearing | string {
  if (typeof value === "string") return bearingText(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) return "bearing needs a direction and feet, or a cell";
  const row = value as { direction?: unknown; feet?: unknown; cell?: unknown; near?: unknown };
  if (stored && row.near === true) return { near: true };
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
 * name already on record (`recordNames`, lower case) is dropped — unless `people` binds it (lower-case name → id): a
 * person on record listed as kind person stays in sight, bound to the record (PLAY_4_FIXES_2 item 5). `stored`: a list read
 * back (the server's `near` and `entityId` kept, up to IN_SIGHT_STORED_MAX). */
export function parseInSight(value: unknown, recordNames: ReadonlySet<string> = new Set(), options: { people?: ReadonlyMap<string, string>; carriers?: readonly { id: string; name: string; present: boolean }[]; stored?: boolean } = {}):
  { things: ThingInSight[]; dropped: { name: string; reason: string }[] } {
  const max = options.stored ? IN_SIGHT_STORED_MAX : IN_SIGHT_MAX;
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
    const person = options.people?.get(key) ?? options.people?.get(name.toLocaleLowerCase()) ?? (options.stored && typeof row.entityId === "string" ? row.entityId : null);
    if (!person && (recordNames.has(key) || recordNames.has(name.toLocaleLowerCase()))) { drop("already a record: mark a person present instead (upsert_character present true)"); continue; }
    if (person && kind !== "person" && kind !== "animal") { drop("a record listed in sight is a person (kind person)"); continue; }
    if (seen.has(key)) { drop("listed twice"); continue; }
    const bearing = bearingOf(row.bearing, options.stored);
    if (typeof bearing === "string") { drop(bearing); continue; }
    if (things.length >= max) { drop(`at most ${max} things`); continue; }
    seen.add(key);
    const carriedBy = kind === "light" ? carrierName(row.carriedBy) : "";
    things.push({ name, kind: kind as SightKind, bearing, ...(row.moving === true ? { moving: true as const } : {}),
      ...(person ? { entityId: person } : {}), ...(carriedBy ? { carriedBy } : {}) });
  }
  // The same turn can also list a person explicitly. Resolve only after the entire list
  // has been checked so the order of light and person cannot change the result.
  if (!options.stored && things.some((thing) => thing.carriedBy)) {
    const present = (options.carriers ?? []).filter((row) => row.present || things.some((thing) => thing.entityId === row.id));
    for (const thing of things) {
      if (!thing.carriedBy) continue;
      const holder = lightBearer(present, thing.carriedBy);
      if (holder) thing.carriedBy = carrierName(holder.name);
      else delete thing.carriedBy;
    }
  }
  return { things, dropped };
}

/** A stored list read back (the turn record, the public turn): only well-formed things survive. */
export function inSightOf(value: unknown): ThingInSight[] {
  return parseInSight(value, new Set(), { stored: true }).things;
}

/** One line for the DM's context and the tests: «the lighter (boat, n 200 ft, moving)». */
export function sightLine(thing: ThingInSight): string {
  const where = "cell" in thing.bearing ? `cell ${thing.bearing.cell[0]},${thing.bearing.cell[1]}` : "near" in thing.bearing ? "in the scene, by the party" : `${thing.bearing.direction} ${thing.bearing.feet} ft`;
  return `${thing.name} (${thing.kind}, ${where}${thing.moving ? ", moving" : ""}${thing.carriedBy ? `, carried by ${thing.carriedBy}` : ""})`;
}

// ---- PLAY_4_FIXES_2 item 5: the list the turn keeps (MAPS_2's things in sight, settled by the server) ----
// PLAYTEST_MODEL_1 turns 5 and 11–16: Nell, Pell and the poleman were in the story and not on the map's list; a moored
// lighter was tagged «moving»; the lighter and the Office window went 110 ft NW → 100 ft N → 110 ft NW while nobody moved.

/** A person on record the turn may put in sight. */
export type SightPerson = { id: string; name: string; present: boolean; party: boolean };
const STOP_NAME = new Set(["the", "a", "an", "of", "at", "in", "on", "with", "from", "and", "by", "to"]);
/** The words that name a record in a text: its proper names, else the head of a description («The poleman of the unlit
 * lighter» → poleman). */
function nameWordsOf(name: string): string[] {
  const words = name.match(/[\p{L}][\p{L}'’-]*/gu) ?? [];
  const proper = words.filter((word) => /^\p{Lu}/u.test(word) && !STOP_NAME.has(word.toLocaleLowerCase()) && word.length >= 3);
  if (proper.length) return proper.map((word) => word.toLocaleLowerCase().replace(/['’]s$/u, ""));
  const phrase: string[] = [];
  for (const word of words) { const w = word.toLocaleLowerCase(); if (phrase.length && STOP_NAME.has(w)) break; if (!STOP_NAME.has(w)) phrase.push(w); }
  return phrase.length ? [phrase.at(-1)!] : [];
}
const textWords = (text: string) => new Set((text.toLocaleLowerCase().match(/[\p{L}]+/gu) ?? []).map((word) => word.replace(/['’]s$/u, "")));
/** The narration's own words: speech taken out (a name in a line someone says is no one standing there). */
const outsideSpeech = (text: string) => text.replace(/«[^»]*»|“[^”]*”|"[^"]*"/gu, " ");

const MOTION = /(?<!\p{L})(?:moves?|moving|drifts?|drifting|rows?|rowing|poles?\s+(?:off|away|out|up|down|along)|sails?|sailing|casts?\s+off|pulls?\s+(?:away|out|off|in)|heads?\s+(?:off|away|out|up|down|for|toward|towards)|comes?\s+(?:in|up|down|on|toward|towards|closer|nearer)|coming\s+(?:in|up|down|on|toward|towards|closer)|goes|going|approach\p{L}*|pass(?:es|ing)|leaves?|leaving|cross(?:es|ing)|rolls?\s+(?:off|away|on|forward|toward|towards)|glides?|swings?\s+out|slides?\s+(?:off|away|out)|runs?|running|walks?|walking|rides?|riding|flies|flying|climbs?|climbing|creeps?|creeping|plod\p{L}*|trundl\p{L}*|движ\p{L}*|плыв\p{L}*|отплыва\p{L}*|отчалива\p{L}*|подплыва\p{L}*|ид[её]т|ехал\p{L}*|едет|катит\p{L}*|бежит|летит|уходит|приближа\p{L}*|проходит|проезжа\p{L}*)(?!\p{L})/iu;
const KIND_WORDS: Partial<Record<SightKind, string[]>> = { boat: ["boat", "vessel", "barge", "craft", "lighter", "лодка", "лодк", "баржа"], cart: ["cart", "wagon", "waggon", "телега", "повозка"],
  light: ["light", "lamp", "lantern", "огонь", "фонарь"] };
/** Whether the narration says a thing moves: a sentence (outside speech) holds its name's head, or its kind's word, and a
 * verb of going («the lighter casts off», «a cart comes up the road»). A boat that «shifts on the current» does not go. */
export function narrationMoves(narration: string, thing: Pick<ThingInSight, "name" | "kind">): boolean {
  const heads = [...nameWordsOf(thing.name), ...(KIND_WORDS[thing.kind] ?? [])];
  const sentences = outsideSpeech(narration).split(/(?<=[.!?…])\s+|\n+/u);
  return sentences.some((sentence) => { const words = textWords(sentence); return heads.some((head) => words.has(head) || words.has(`${head}s`)) && MOTION.test(sentence); });
}

const MEMORY = /(?<!\p{L})(?:had|would|remember\p{L}*|recall\p{L}*|earlier|yesterday|ago|once|before|told\s+(?:her|him|them|you)|said\s+(?:that|earlier)|помни\p{L}*|вчера|раньше|когда-то|говорил\p{L}*)(?!\p{L})/iu;
const FEET = (bearing: SightBearing): [number, number] | null => ("direction" in bearing ? [COMPASS_STEP[bearing.direction][0] * bearing.feet / Math.hypot(...COMPASS_STEP[bearing.direction]), COMPASS_STEP[bearing.direction][1] * bearing.feet / Math.hypot(...COMPASS_STEP[bearing.direction])] : null);
const overlap = (a: string, b: string) => { const x = textWords(a), y = textWords(b); let n = 0; for (const word of x) if (word.length >= 3 && !STOP_NAME.has(word) && y.has(word)) n++; return n; };
/** The last turn's thing a thing of this turn is (its record, else the same kind with the most name words in common). */
function sameThing(thing: ThingInSight, last: readonly ThingInSight[], taken: Set<number>): number {
  if (thing.entityId) return last.findIndex((row, index) => !taken.has(index) && row.entityId === thing.entityId);
  let best = -1, score = 0;
  last.forEach((row, index) => {
    if (taken.has(index) || row.kind !== thing.kind || row.entityId) return;
    const n = nameKey(row.name) === nameKey(thing.name) ? 99 : overlap(row.name, thing.name);
    if (n > score) { best = index; score = n; }
  });
  return best;
}

/** The turn's list as kept: `moving` only where the narration says it goes; an unmoved thing at its last bearing unless the
 * party moved (move_party, or every unmoved thing shifted alike — the hero walked); the people on record the narration
 * names in the scene (present or of the party, named outside speech) in sight, at their last bearing or beside the party.
 * `notes` tell the DM what changed. Null in, nobody named: null out (no list). */
export function settleInSight(input: { said: readonly ThingInSight[] | null | undefined; last: readonly ThingInSight[]; narration: string;
  people: readonly SightPerson[]; partyMoved: boolean; fight?: boolean }): { things: ThingInSight[] | null; notes: string[] } {
  const notes: string[] = [];
  const things: ThingInSight[] = (input.said ?? []).map((thing) => ({ ...thing }));
  for (const thing of things) {
    if (!thing.moving || thing.kind === "person" || thing.kind === "animal" || thing.kind === "sound") continue;
    if (narrationMoves(input.narration, thing)) continue;
    delete thing.moving;
    notes.push(`${thing.name}: not moving — the story does not say it goes`);
  }
  // The bearings of what did not move.
  if (!input.partyMoved && !input.fight) {
    const taken = new Set<number>();
    const pairs = things.flatMap((thing) => {
      if (thing.moving || "cell" in thing.bearing || "near" in thing.bearing) return [];
      const index = sameThing(thing, input.last, taken);
      if (index < 0) return [];
      const before = input.last[index];
      // Taking, passing, carrying or setting down a lamp breaks the stationary-bearing rule.
      if (before.carriedBy || thing.carriedBy || before.moving || !("direction" in before.bearing)) return [];
      taken.add(index);
      return [{ thing, before }];
    });
    const shifts = pairs.map(({ thing, before }) => { const a = FEET(before.bearing)!, b = FEET(thing.bearing)!; return [b[0] - a[0], b[1] - a[1]] as [number, number]; });
    const walked = shifts.length >= 2 && shifts.every((row) => Math.hypot(row[0], row[1]) >= 10)
      && shifts.every((row) => Math.hypot(row[0] - shifts[0][0], row[1] - shifts[0][1]) <= 15);
    if (!walked) pairs.forEach(({ thing, before }) => {
      const now = thing.bearing as { direction: Compass; feet: number }, was = before.bearing as { direction: Compass; feet: number };
      if (now.direction === was.direction && now.feet === was.feet) return;
      thing.bearing = { direction: was.direction, feet: was.feet };
      notes.push(`${thing.name}: kept at ${was.direction} ${was.feet} ft — nothing moved (you gave ${now.direction} ${now.feet} ft)`);
    });
  }
  // The people on record in the scene: named in the narration's own words (not in speech); one not marked present only in
  // a sentence that is not a memory («Pell had said…», «as Nell told her yesterday»).
  const sentences = outsideSpeech(input.narration).split(/(?<=[.!?…])\s+|\n+/u);
  const nowSentences = sentences.filter((sentence) => !MEMORY.test(sentence));
  const names = (rows: string[], person: SightPerson) => rows.some((sentence) => { const words = textWords(sentence); return nameWordsOf(person.name).some((word) => words.has(word)); });
  for (const person of input.people) {
    if (things.some((thing) => thing.entityId === person.id || nameKey(thing.name) === nameKey(person.name))) continue;
    if (!names(person.present || person.party ? sentences : nowSentences, person)) continue;
    if (things.length >= IN_SIGHT_STORED_MAX) break;
    const before = input.last.find((thing) => thing.entityId === person.id);
    const bearing: SightBearing = before && !input.partyMoved && !before.moving ? before.bearing : { near: true };
    things.push({ name: person.name, kind: "person", bearing, entityId: person.id });
    notes.push(`${person.name}: in sight (named in the scene)`);
  }
  return { things: things.length || input.said ? things : null, notes };
}
