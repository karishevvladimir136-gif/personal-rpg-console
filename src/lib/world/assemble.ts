// WORLD_1 Part 2: from the model's draft to the stored sheet. The draft is checked for CONSISTENCY ONLY — the grid is
// whole, a capital is on land and in its own realm, a river runs downhill to the sea or a lake, the party's region is
// inside a realm, the owner's sources and placements are kept — never for taste. What can be put right without
// touching the design is put right and written down (`settled`); everything else comes back as an issue for the
// model to repair. Pure.
import {
  DRAFT_GRID, DRAFT_SCALE, REALM_IDS, TERRAIN_CHARS, TERRAIN_RANK, WILD, WORLD_GRID, cellKey, hashOf, inGrid, isWater, neighbours, placeId, realmAt, regionBox, sameCell, terrainAt,
  type WorldCell, type WorldCoverage, type WorldDispute, type WorldDraft, type WorldOrigin, type WorldPeril, type WorldPlace, type WorldPlaceKind, type WorldRiver, type WorldRoad, type WorldSheet,
} from "./sheet.ts";

export type WorldIssue = { code: string; message: string };
/** What the owner's records fix before the model draws: names from the World Library pack (pack-facts.ts) and the
 * party's region where the atlas placed it (draft-grid cell). */
export type WorldFixed = {
  realms: { name: string; capital: string | null }[];
  places: { name: string; realm: string | null }[];
  rivers: string[];
  powers: string[];
  legends: string[];
  disputes: WorldDispute[];
  partyAt: WorldCell | null;
};
export const NOTHING_FIXED: WorldFixed = { realms: [], places: [], rivers: [], powers: [], legends: [], disputes: [], partyAt: null };
export type AssembleOptions = { language: "en" | "ru"; seed: string; source: WorldSheet["source"]; fixed?: WorldFixed;
  /** The last round: a river of the model's own that cannot flow is left off the sheet and said so, not asked again. */
  lenient?: boolean };

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
const PERILS: readonly WorldPeril[] = ["calm", "uneasy", "dangerous"];
const KINDS: readonly WorldPlaceKind[] = ["capital", "town", "site"];
type Grid = { cols: number; rows: number; terrain: string[]; realms: string[] };

/** EPX (scale 2×): each cell becomes four; a corner takes its two neighbours' class when they agree and the opposite
 * two do not — coasts and borders lose their staircase without a random source. */
export function doubleRows(rows: readonly string[]): string[] {
  const at = (c: number, r: number) => rows[Math.max(0, Math.min(rows.length - 1, r))][Math.max(0, Math.min(rows[0].length - 1, c))];
  const out: string[] = [];
  for (let r = 0; r < rows.length; r++) {
    let top = "", bottom = "";
    for (let c = 0; c < rows[r].length; c++) {
      const p = at(c, r), a = at(c, r - 1), b = at(c + 1, r), d = at(c - 1, r), e = at(c, r + 1);
      top += (d === a && d !== e && a !== b ? a : p) + (a === b && a !== d && b !== e ? b : p);
      bottom += (e === d && e !== b && d !== a ? d : p) + (b === e && b !== a && e !== d ? e : p);
    }
    out.push(top, bottom);
  }
  return out;
}
const setChar = (rows: string[], cell: WorldCell, char: string) => { rows[cell.r] = rows[cell.r].slice(0, cell.c) + char + rows[cell.r].slice(cell.c + 1); };

/** The nearest cell that passes `ok`, within `reach` steps (rings outward; ties by the ring's fixed order). */
export function nearestCell(from: WorldCell, grid: { cols: number; rows: number }, reach: number, ok: (cell: WorldCell) => boolean): WorldCell | null {
  for (let ring = 0; ring <= reach; ring++)
    for (let dr = -ring; dr <= ring; dr++)
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
        const cell = { c: from.c + dc, r: from.r + dr };
        if (inGrid(cell, grid) && ok(cell)) return cell;
      }
  return null;
}

/** Least-cost path over the grid (8 neighbours; a diagonal costs 1.4 ×). `step(from, to)`: the cost of entering `to`, or
 * null when the step is not allowed. Null when the goal cannot be reached. */
export function routePath(grid: { cols: number; rows: number }, from: WorldCell, to: WorldCell, step: (from: WorldCell, to: WorldCell) => number | null): WorldCell[] | null {
  const index = (cell: WorldCell) => cell.r * grid.cols + cell.c;
  const cost = new Float64Array(grid.cols * grid.rows).fill(Infinity), back = new Int32Array(grid.cols * grid.rows).fill(-1);
  const open: WorldCell[] = [from];
  cost[index(from)] = 0;
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (cost[index(open[i])] < cost[index(open[best])]) best = i;
    const here = open.splice(best, 1)[0];
    if (sameCell(here, to)) break;
    for (const next of neighbours(here, grid)) {
      const price = step(here, next);
      if (price === null) continue;
      const total = cost[index(here)] + price * (next.c !== here.c && next.r !== here.r ? 1.4 : 1);
      if (total < cost[index(next)]) { if (cost[index(next)] === Infinity) open.push(next); cost[index(next)] = total; back[index(next)] = index(here); }
    }
  }
  if (cost[index(to)] === Infinity) return null;
  const path: WorldCell[] = [];
  for (let at = index(to); at !== -1; at = back[at]) path.unshift({ c: at % grid.cols, r: Math.floor(at / grid.cols) });
  return path;
}
/** A straight run of cells (a sea lane between two shores). */
function lineCells(a: WorldCell, b: WorldCell): WorldCell[] {
  const n = Math.max(Math.abs(b.c - a.c), Math.abs(b.r - a.r), 1);
  return Array.from({ length: n + 1 }, (_, i) => ({ c: Math.round(a.c + ((b.c - a.c) * i) / n), r: Math.round(a.r + ((b.r - a.r) * i) / n) }));
}

const ROAD_COST: Record<string, number> = { plain: 1, forest: 2, desert: 2, hills: 2.5, marsh: 3, mountain: 8 };

/** The draft's own shape: both maps whole. Without it nothing else can be checked. */
export function draftShapeIssues(draft: WorldDraft): WorldIssue[] {
  const issues: WorldIssue[] = [];
  const check = (name: "terrain" | "realmMap", rows: readonly string[], allowed: (char: string) => boolean, legend: string) => {
    if (rows.length !== DRAFT_GRID.rows) issues.push({ code: `${name}.rows`, message: `${name} has ${rows.length} rows; it must have exactly ${DRAFT_GRID.rows}.` });
    rows.forEach((row, r) => {
      if (row.length !== DRAFT_GRID.cols) issues.push({ code: `${name}.cols`, message: `${name} row ${r} has ${row.length} characters; every row must have exactly ${DRAFT_GRID.cols}.` });
      const bad = [...row].find((char) => !allowed(char));
      if (bad !== undefined) issues.push({ code: `${name}.char`, message: `${name} row ${r} has the character «${bad}»; allowed: ${legend}.` });
    });
  };
  check("terrain", draft.terrain, (char) => char in TERRAIN_CHARS, "~ o . n ^ f d m");
  check("realmMap", draft.realmMap, (char) => char === WILD || (REALM_IDS as readonly string[]).includes(char), "A–G and .");
  return issues.slice(0, 12);
}

/** The draft made into the sheet, or the reasons it cannot be: `sheet` is null while any issue stands. */
export function assembleSheet(draft: WorldDraft, options: AssembleOptions): { sheet: WorldSheet | null; issues: WorldIssue[] } {
  const fixed = options.fixed ?? NOTHING_FIXED;
  const shape = draftShapeIssues(draft);
  if (shape.length) return { sheet: null, issues: shape };
  const issues: WorldIssue[] = [], settled: string[] = [];
  const issue = (code: string, message: string) => { if (issues.length < 24) issues.push({ code, message }); };
  const coarse: Grid = { cols: DRAFT_GRID.cols, rows: DRAFT_GRID.rows, terrain: [...draft.terrain], realms: [...draft.realmMap] };

  // a realm holds land: letters over water come off the map
  let washed = 0;
  for (let r = 0; r < coarse.rows; r++) for (let c = 0; c < coarse.cols; c++)
    if (realmAt(coarse, { c, r }) !== WILD && isWater(terrainAt(coarse, { c, r }))) { setChar(coarse.realms, { c, r }, WILD); washed++; }
  if (washed) settled.push(`${washed} realm cells lay on water and were cleared.`);

  // realms
  if (draft.realms.length < 3 || draft.realms.length > 7) issue("realms.count", `There are ${draft.realms.length} realms; the sheet holds 3 to 7.`);
  const realmIds = new Set<string>();
  for (const realm of draft.realms) {
    if (!(REALM_IDS as readonly string[]).includes(realm.id)) issue("realm.id", `Realm «${realm.name}» has the id «${realm.id}»; ids are single letters A–G.`);
    else if (realmIds.has(realm.id)) issue("realm.id", `Two realms share the id ${realm.id}.`);
    realmIds.add(realm.id);
    if (!realm.name) issue("realm.name", `Realm ${realm.id} has no name.`);
    if (draft.realms.some((other) => other !== realm && same(other.name, realm.name))) issue("realm.name", `Two realms are named «${realm.name}».`);
    if (!coarse.realms.some((row) => row.includes(realm.id))) issue("realm.land", `Realm ${realm.id} «${realm.name}» holds no land on realmMap.`);
    for (const field of ["people", "faith", "living", "knownFor", "fears"] as const) if (!realm[field]) issue("realm.field", `Realm «${realm.name}» has no ${field}.`);
  }
  for (const letter of new Set(coarse.realms.join("").replaceAll(WILD, "")))
    if (!realmIds.has(letter)) issue("realm.unlisted", `realmMap uses the letter ${letter}, but no realm has that id.`);

  // places: on the grid, on land (a mark at the water's edge is moved ashore), each in the realm its cell lies in
  const landCoarse = (cell: WorldCell) => !isWater(terrainAt(coarse, cell));
  type Placed = { name: string; kind: WorldPlaceKind; realm: string | null; at: WorldCell; line: string; known: boolean };
  const placed: Placed[] = [];
  for (const place of draft.places) {
    if (!place.name) { issue("place.name", "A place has no name."); continue; }
    if (placed.some((other) => same(other.name, place.name))) { issue("place.name", `Two places are named «${place.name}».`); continue; }
    let at: WorldCell = { c: place.at[0], r: place.at[1] };
    if (!inGrid(at, coarse)) { issue("place.at", `«${place.name}» is at [${place.at}] — outside the ${DRAFT_GRID.cols} × ${DRAFT_GRID.rows} grid.`); continue; }
    if (!landCoarse(at)) {
      const ashore = nearestCell(at, coarse, 2, landCoarse);
      if (!ashore) { issue("place.water", `«${place.name}» at [${place.at}] is on water with no land within two cells.`); continue; }
      settled.push(`«${place.name}» stood on water at [${at.c},${at.r}] and was moved ashore to [${ashore.c},${ashore.r}].`);
      at = ashore;
    }
    const wantsCapital = place.kind === "capital" || draft.realms.some((realm) => same(realm.capital, place.name));
    const kind: WorldPlaceKind = wantsCapital ? "capital" : (KINDS as readonly string[]).includes(place.kind) ? (place.kind as WorldPlaceKind) : "site";
    const here = realmAt(coarse, at);
    placed.push({ name: place.name, kind, realm: here === WILD ? null : here, at, line: place.line, known: place.known });
  }
  for (const realm of draft.realms) {
    const capital = placed.find((place) => same(place.name, realm.capital));
    if (!realm.capital || !capital) { issue("capital.missing", `Realm «${realm.name}» names the capital «${realm.capital}», but no place of that name is on the sheet.`); continue; }
    if (capital.realm !== realm.id) {
      // a cell or two off the border is a slip of counting, not a contradiction: the capital steps into its own realm
      const home = nearestCell(capital.at, coarse, 3, (cell) => landCoarse(cell) && realmAt(coarse, cell) === realm.id && !placed.some((other) => other !== capital && sameCell(other.at, cell)));
      if (!home) issue("capital.realm", `«${capital.name}», capital of «${realm.name}» (${realm.id}), stands at [${capital.at.c},${capital.at.r}] where realmMap says ${capital.realm ?? "no realm"}.`);
      else { settled.push(`«${capital.name}» stood at [${capital.at.c},${capital.at.r}], outside «${realm.name}», and was moved into it at [${home.c},${home.r}].`); capital.at = home; capital.realm = realm.id; }
    }
  }

  // the party: on land, inside a realm, where the owner's map has it
  let partyAt: WorldCell = { c: draft.party.at[0], r: draft.party.at[1] }, partyRealm = WILD;
  if (!inGrid(partyAt, coarse)) issue("party.at", `The party is at [${draft.party.at}] — outside the grid.`);
  else {
    if (!landCoarse(partyAt)) {
      const ashore = nearestCell(partyAt, coarse, 2, landCoarse);
      if (ashore) { settled.push(`The party's place stood on water and was moved ashore to [${ashore.c},${ashore.r}].`); partyAt = ashore; }
      else issue("party.water", `The party's place at [${draft.party.at}] is on water.`);
    }
    partyRealm = realmAt(coarse, partyAt);
    if (partyRealm === WILD && !fixed.partyAt) {
      const inside = nearestCell(partyAt, coarse, 2, (cell) => landCoarse(cell) && realmAt(coarse, cell) !== WILD);
      if (inside) { settled.push(`The party's region stood on unclaimed land at [${partyAt.c},${partyAt.r}] and was moved inside a realm at [${inside.c},${inside.r}].`); partyAt = inside; partyRealm = realmAt(coarse, inside); }
    }
    if (partyRealm === WILD) issue("party.realm", `The party's region at [${partyAt.c},${partyAt.r}] lies inside no realm on realmMap.`);
    if (fixed.partyAt && Math.max(Math.abs(fixed.partyAt.c - partyAt.c), Math.abs(fixed.partyAt.r - partyAt.r)) > 1)
      issue("party.placed", `The owner's map places the party's region at [${fixed.partyAt.c},${fixed.partyAt.r}]; the draft has it at [${partyAt.c},${partyAt.r}].`);
  }
  if (!draft.party.place || !draft.party.region) issue("party.name", "The party's place and region must both be named.");
  for (const side of ["north", "east", "south", "west"] as const) if (!draft.party[side]) issue("party.around", `What lies a day's ride ${side} of the party is not said.`);

  // the rest of the sheet's contents
  if (!draft.name) issue("name", "The continent has no name.");
  if (!draft.summary) issue("summary", "The summary is empty.");
  if (!draft.powers.length || draft.powers.some((row) => !row.name || !row.text)) issue("powers", "Each god or power needs a name and a paragraph; there must be at least one.");
  if (draft.legends.filter((row) => row.title && row.text).length < 3) issue("legends", `Three legends are asked; ${draft.legends.filter((row) => row.title && row.text).length} are whole.`);

  // the owner's sources keep their names
  for (const realm of fixed.realms) {
    const got = draft.realms.find((row) => same(row.name, realm.name));
    if (!got) issue("pack.realm", `The owner's sources name the realm «${realm.name}»; it is not on the sheet under that name.`);
    else if (realm.capital && !same(got.capital, realm.capital)) issue("pack.capital", `The owner's sources give «${realm.name}» the capital «${realm.capital}»; the sheet says «${got.capital}».`);
  }
  for (const place of fixed.places) if (!placed.some((row) => same(row.name, place.name))) issue("pack.place", `The owner's sources name the place «${place.name}»; it is not on the sheet under that name.`);
  for (const river of fixed.rivers) if (!draft.rivers.some((row) => same(row.name, river))) issue("pack.river", `The owner's sources name the river «${river}»; it is not on the sheet under that name.`);

  // the sheet's own grid: the draft doubled
  const grid: Grid = { cols: WORLD_GRID.cols, rows: WORLD_GRID.rows, terrain: doubleRows(coarse.terrain), realms: doubleRows(coarse.realms) };
  for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) if (isWater(terrainAt(grid, { c, r })) && realmAt(grid, { c, r }) !== WILD) setChar(grid.realms, { c, r }, WILD);
  const land = (cell: WorldCell) => !isWater(terrainAt(grid, cell));
  /** A draft cell's spot on the sheet: the first of its four cells that passes; the block is put back as drawn if none does. */
  const fine = (cell: WorldCell, ok: (cell: WorldCell) => boolean, restore: () => void): WorldCell => {
    const block = [{ c: 0, r: 0 }, { c: 1, r: 0 }, { c: 0, r: 1 }, { c: 1, r: 1 }].map((d) => ({ c: cell.c * DRAFT_SCALE + d.c, r: cell.r * DRAFT_SCALE + d.r }));
    const hit = block.find(ok);
    if (!hit) restore();
    return hit ?? block[0];
  };
  const restoreBlock = (cell: WorldCell) => () => {
    for (const d of [{ c: 0, r: 0 }, { c: 1, r: 0 }, { c: 0, r: 1 }, { c: 1, r: 1 }]) {
      const at = { c: cell.c * DRAFT_SCALE + d.c, r: cell.r * DRAFT_SCALE + d.r };
      setChar(grid.terrain, at, coarse.terrain[cell.r][cell.c]); setChar(grid.realms, at, coarse.realms[cell.r][cell.c]);
    }
  };
  const packNames = { realms: fixed.realms.map((row) => row.name), places: [...fixed.places.map((row) => row.name), ...fixed.realms.flatMap((row) => (row.capital ? [row.capital] : []))] };
  const originOf = (name: string, names: readonly string[]): WorldOrigin => (names.some((row) => same(row, name)) ? "pack" : "invented");
  const places: WorldPlace[] = placed.map((place) => {
    const cell = fine(place.at, (at) => land(at) && (place.realm === null || realmAt(grid, at) === place.realm), restoreBlock(place.at));
    return { id: placeId(place.name), name: place.name, kind: place.kind, realmId: place.realm, cell, line: place.line, known: place.known, origin: originOf(place.name, packNames.places) };
  });

  const party = inGrid(partyAt, coarse) ? fine(partyAt, (at) => land(at) && realmAt(grid, at) === partyRealm, restoreBlock(partyAt)) : { c: 0, r: 0 };

  // rivers: from high ground (or a lake) down to the sea, a lake or another river, never uphill. Checked on the grid the
  // model drew (its own design); on the sheet's grid the river then keeps the bed the draft gave it.
  const rivers: WorldRiver[] = [];
  const riverCoarse = new Set<string>();
  const rankCoarse = (cell: WorldCell) => TERRAIN_RANK[terrainAt(coarse, cell)];
  const waterCoarse = (cell: WorldCell) => isWater(terrainAt(coarse, cell));
  for (const river of draft.rivers) {
    // a river of the owner's sources is always asked for; the model's own, on the last round, is left off and said so
    const riverIssue = (code: string, message: string) => {
      if (options.lenient && !fixed.rivers.some((name) => same(name, river.name))) settled.push(`${message} It was left off the sheet.`);
      else issue(code, message);
    };
    if (!river.name) { riverIssue("river.name", "A river has no name."); continue; }
    const way = river.course.map(([c, r]) => ({ c, r }));
    if (way.length < 2 || way.some((cell) => !inGrid(cell, coarse))) { riverIssue("river.course", `River «${river.name}» needs a course of two or more cells inside the grid.`); continue; }
    if (waterCoarse(way[0])) { riverIssue("river.source", `River «${river.name}» starts at [${way[0].c},${way[0].r}], which is water.`); continue; }
    const path: WorldCell[] = [way[0]];
    let broken = false;
    for (let i = 1; i < way.length && !broken; i++) {
      const goal = way[i], last = i === way.length - 1, from = path[path.length - 1];
      if (waterCoarse(from)) break;
      const leg = routePath(coarse, from, goal, (a, b) => (rankCoarse(b) > rankCoarse(a) ? null : terrainAt(coarse, b) === "sea" && !(last && sameCell(b, goal)) ? null : 1));
      if (!leg) { riverIssue("river.uphill", `River «${river.name}» cannot run downhill from [${from.c},${from.r}] to [${goal.c},${goal.r}]: the ground rises between them (mountain › hills › lowland › water).`); broken = true; }
      else path.push(...leg.slice(1));
    }
    if (broken) continue;
    // the river stops at the first water it meets; at the shore, or beside another river, it runs on into it
    const wet = path.findIndex((cell, i) => i > 0 && waterCoarse(cell));
    const course = wet >= 0 ? path.slice(0, wet + 1) : path;
    const end = course[course.length - 1];
    if (!waterCoarse(end) && !riverCoarse.has(cellKey(end))) {
      const into = neighbours(end, coarse).find(waterCoarse) ?? neighbours(end, coarse).find((cell) => riverCoarse.has(cellKey(cell)) && rankCoarse(cell) <= rankCoarse(end));
      if (!into) { riverIssue("river.mouth", `River «${river.name}» ends at [${end.c},${end.r}], which is neither the sea, a lake nor another river.`); continue; }
      course.push(into);
    }
    const rises = rankCoarse(course[0]) >= 2 || !!nearestCell(course[0], coarse, 1, (cell) => rankCoarse(cell) >= 2 || terrainAt(coarse, cell) === "lake");
    if (!rises) { riverIssue("river.source", `River «${river.name}» rises at [${way[0].c},${way[0].r}], away from any hills, mountains or lake.`); continue; }
    course.forEach((cell) => riverCoarse.add(cellKey(cell)));
    // on the sheet: through the middle of each draft cell, two steps a cell; the bed keeps the draft cell's ground
    const bed: WorldCell[] = [{ c: course[0].c * DRAFT_SCALE + 1, r: course[0].r * DRAFT_SCALE + 1 }];
    const owner: WorldCell[] = [course[0]];
    for (let i = 1; i < course.length; i++) {
      const dc = course[i].c - course[i - 1].c, dr = course[i].r - course[i - 1].r, from = bed[bed.length - 1];
      for (let k = 1; k <= DRAFT_SCALE; k++) { bed.push({ c: from.c + dc * k, r: from.r + dr * k }); owner.push(course[i]); }
    }
    const path96: WorldCell[] = [];
    for (let i = 0; i < bed.length; i++) {
      if (!inGrid(bed[i], grid)) break;
      const ground = terrainAt(coarse, owner[i]);
      if (isWater(ground)) {
        // into the water: the first wet cell ends it; the water cell's own middle is water as the draft drew it
        const middle = i + 1 < bed.length && sameCell(owner[i + 1], owner[i]) ? bed[i + 1] : bed[i];
        if (isWater(terrainAt(grid, bed[i]))) { path96.push(bed[i]); break; }
        if (!sameCell(middle, bed[i])) { path96.push(bed[i]); if (!isWater(terrainAt(grid, middle))) setChar(grid.terrain, middle, coarse.terrain[owner[i].r][owner[i].c]); path96.push(middle); break; }
        setChar(grid.terrain, bed[i], coarse.terrain[owner[i].r][owner[i].c]); path96.push(bed[i]); break;
      }
      if (TERRAIN_RANK[terrainAt(grid, bed[i])] !== TERRAIN_RANK[ground] || isWater(terrainAt(grid, bed[i]))) setChar(grid.terrain, bed[i], coarse.terrain[owner[i].r][owner[i].c]);
      path96.push(bed[i]);
    }
    rivers.push({ name: river.name, path: path96, origin: originOf(river.name, fixed.rivers) });
  }

  // roads between named places; over water it is a sea lane
  const roads: WorldRoad[] = [];
  for (const road of draft.roads) {
    const from = places.find((place) => same(place.name, road.from)), to = places.find((place) => same(place.name, road.to));
    if (!from || !to) { issue("road.end", `A road runs «${road.from}» – «${road.to}», but ${!from ? `«${road.from}»` : `«${road.to}»`} is not a place on the sheet.`); continue; }
    if (from === to || roads.some((row) => (row.from === from.id && row.to === to.id) || (row.from === to.id && row.to === from.id))) continue;
    const path = routePath(grid, from.cell, to.cell, (_from, cell) => ROAD_COST[terrainAt(grid, cell)] ?? null);
    roads.push({ from: from.id, to: to.id, name: road.name, sea: !path, path: path ?? lineCells(from.cell, to.cell) });
  }

  if (issues.length) return { sheet: null, issues };
  const body = {
    version: 1 as const, name: draft.name, summary: draft.summary, language: options.language, seed: options.seed, grid,
    realms: draft.realms.map((realm) => ({ id: realm.id, name: realm.name, capital: realm.capital, people: realm.people, faith: realm.faith, living: realm.living, knownFor: realm.knownFor, fears: realm.fears,
      peril: (PERILS as readonly string[]).includes(realm.peril) ? (realm.peril as WorldPeril) : "uneasy", origin: originOf(realm.name, packNames.realms) })),
    places, rivers, roads,
    powers: draft.powers.map((row) => ({ ...row, origin: originOf(row.name, fixed.powers) })),
    legends: draft.legends.filter((row) => row.title && row.text).map((row) => ({ title: row.title, text: row.text, realmId: row.realm && realmIds.has(row.realm) ? row.realm : null, origin: originOf(row.title, fixed.legends) })),
    party: { place: draft.party.place, region: draft.party.region, cell: party, realmId: partyRealm, box: regionBox(party),
      around: { north: draft.party.north, east: draft.party.east, south: draft.party.south, west: draft.party.west } },
    disputes: fixed.disputes, settled, source: options.source,
  };
  const sheet: WorldSheet = { ...body, coverage: coverageOf(body) };
  const after = sheetIssues(sheet);
  return after.length ? { sheet: null, issues: after } : { sheet, issues: [] };
}

/** The coverage count (the `usaciv` lesson: count what the grid covers before calling it done). */
export function coverageOf(sheet: Pick<WorldSheet, "grid" | "realms" | "places" | "roads" | "rivers">): WorldCoverage {
  let landCells = 0, realmCells = 0;
  for (let r = 0; r < sheet.grid.rows; r++) for (let c = 0; c < sheet.grid.cols; c++) {
    if (isWater(terrainAt(sheet.grid, { c, r }))) continue;
    landCells++;
    if (realmAt(sheet.grid, { c, r }) !== WILD) realmCells++;
  }
  const capitals = sheet.realms.map((realm) => sheet.places.find((place) => place.kind === "capital" && same(place.name, realm.capital))).filter((place): place is WorldPlace => !!place);
  return { landCells, realmCells, wildCells: landCells - realmCells, realms: sheet.realms.length, realmsWithCapital: capitals.length,
    capitalsWithRoad: capitals.filter((place) => sheet.roads.some((road) => road.from === place.id || road.to === place.id)).length,
    places: sheet.places.length, placesInRealm: sheet.places.filter((place) => place.realmId !== null).length, rivers: sheet.rivers.length };
}

/** The invariants of a finished sheet, checked on the sheet's own grid (also when a stored sheet is read back). */
export function sheetIssues(sheet: WorldSheet): WorldIssue[] {
  const issues: WorldIssue[] = [];
  const { grid } = sheet;
  if (grid.terrain.length !== grid.rows || grid.realms.length !== grid.rows || [...grid.terrain, ...grid.realms].some((row) => row.length !== grid.cols)) return [{ code: "grid", message: "The sheet's grid is not whole." }];
  for (const place of sheet.places) {
    if (!inGrid(place.cell, grid) || isWater(terrainAt(grid, place.cell))) issues.push({ code: "place.water", message: `«${place.name}» is not on land.` });
    else if (place.realmId !== null && realmAt(grid, place.cell) !== place.realmId) issues.push({ code: "place.realm", message: `«${place.name}» is recorded in realm ${place.realmId} but stands in ${realmAt(grid, place.cell)}.` });
  }
  for (const realm of sheet.realms) {
    const capital = sheet.places.find((place) => same(place.name, realm.capital));
    if (!capital || capital.kind !== "capital" || capital.realmId !== realm.id) issues.push({ code: "capital", message: `Realm «${realm.name}» has no capital standing in its own land.` });
  }
  const riverCells = new Set(sheet.rivers.flatMap((river) => river.path.map(cellKey)));
  for (const river of sheet.rivers) {
    const ranks = river.path.map((cell) => TERRAIN_RANK[terrainAt(grid, cell)]);
    if (ranks.some((rank, i) => i > 0 && rank > ranks[i - 1])) issues.push({ code: "river.uphill", message: `River «${river.name}» runs uphill.` });
    const end = river.path[river.path.length - 1];
    const others = new Set([...riverCells].filter((key) => !river.path.some((cell) => cellKey(cell) === key)));
    if (!end || !(isWater(terrainAt(grid, end)) || neighbours(end, grid).some((cell) => isWater(terrainAt(grid, cell)) || others.has(cellKey(cell))) || others.has(cellKey(end))))
      issues.push({ code: "river.mouth", message: `River «${river.name}» does not reach the sea, a lake or another river.` });
  }
  if (!inGrid(sheet.party.cell, grid) || isWater(terrainAt(grid, sheet.party.cell))) issues.push({ code: "party.water", message: "The party's place is not on land." });
  else if (realmAt(grid, sheet.party.cell) === WILD || realmAt(grid, sheet.party.cell) !== sheet.party.realmId) issues.push({ code: "party.realm", message: "The party's region is not inside its realm." });
  return issues;
}

/** The seed the renderer textures the world with: the campaign's id and the continent's name. */
export const worldSeed = (campaignId: string, name: string) => `${campaignId}:${hashOf(name).toString(36)}`;
