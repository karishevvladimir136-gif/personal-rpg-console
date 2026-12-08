// WORLD_1: an invented continent from a seed — the stand-in for the DM model (the free sandbox's `--fake`, the tests,
// the headless checks) and the source of every synthetic fixture. It writes the same DRAFT the model writes
// (sheet.ts WorldDraft) and goes through the same assembly and checks; nothing of anyone's setting is in it — the
// names are syllables put together from the seed. Pure and deterministic.
import { assembleSheet, nearestCell, type AssembleOptions, type WorldFixed, NOTHING_FIXED } from "./assemble.ts";
import { DRAFT_GRID, REALM_IDS, TERRAIN_CHAR, hashOf, inGrid, neighbours, type WorldCell, type WorldDraft, type WorldSheet, type WorldTerrain } from "./sheet.ts";

type Random = () => number;
/** mulberry32 from a text seed. */
export function seeded(seed: string): Random {
  let a = hashOf(seed) || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lattice = (x: number, y: number, salt: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function valueNoise(x: number, y: number, salt: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const top = lattice(x0, y0, salt) * (1 - sx) + lattice(x0 + 1, y0, salt) * sx, bottom = lattice(x0, y0 + 1, salt) * (1 - sx) + lattice(x0 + 1, y0 + 1, salt) * sx;
  return top * (1 - sy) + bottom * sy;
}
const fbm = (x: number, y: number, salt: number) => valueNoise(x, y, salt) * 0.55 + valueNoise(x * 2.1, y * 2.1, salt + 7) * 0.3 + valueNoise(x * 4.3, y * 4.3, salt + 13) * 0.15;

const HEADS = ["Kar", "Vel", "Osh", "Tam", "Ber", "Ild", "Nor", "Sul", "Fen", "Mar", "Dra", "Hal", "Yr", "Quen", "Eth", "Ast", "Bry", "Cor", "Wen", "Zar"];
const MIDS = ["a", "e", "o", "i", "u", "ae", "ou", "y"];
const REALM_TAILS = ["mark", "holt", "wyn", "dar", "reach", "gard", "vale", "moor", "sund", "heim"];
const TOWN_TAILS = ["ford", "mere", "wick", "haven", "stead", "bridge", "gate", "well", "cross", "port"];
const PEOPLES = ["river-traders who count kin by the boat", "hill clans who keep herds and long grudges", "terrace farmers under elected reeves", "salt-fishers and shipwrights", "caravan folk who winter in walled wells", "foresters sworn to a hunting law"];
const FAITHS = ["the Lantern Keepers, who tend a flame in every hall", "the Tide Mothers, whose shrines stand below the high-water mark", "the Stone Fathers, ancestors asked through carved posts", "the Quiet Road, a rule of wandering judges", "the Green Oath, sworn at old trees", "the Twin Smiths, makers of the first plough and the first sword"];
const LIVINGS = ["grain and river tolls", "wool, cheese and hired spears", "salt fish, pitch and ships", "glass, dyes and caravan dues", "timber, furs and charcoal", "silver from the high mines"];
const KNOWN = ["its week-long river fair", "bridges no flood has taken", "a library cut into a cliff", "horses that fear nothing", "the bitter black wine of its south slopes", "bell-towers that ring the tide"];
const FEARS = ["the passes closing before the grain is in", "what the old mines breathe out in spring", "a succession nobody dares name aloud", "the fleet that did not come home", "the wells going salt", "the wood taking back the cleared land"];

export type SyntheticOptions = { partyPlace?: string; partyRegion?: string; fixed?: WorldFixed; language?: "en" | "ru" };

/** One attempt at a draft for a seed (the caller checks it; see syntheticSheet). */
export function syntheticDraft(seed: string, options: SyntheticOptions = {}): WorldDraft {
  const random = seeded(seed), salt = hashOf(seed) % 9973;
  const { cols, rows } = DRAFT_GRID;
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const used = new Set<string>();
  const name = (tails: readonly string[]) => { for (;;) { const made = `${pick(HEADS)}${pick(MIDS)}${pick(tails)}`; if (!used.has(made)) { used.add(made); return made; } } };
  const fixed = options.fixed ?? NOTHING_FIXED;

  // the land: height falls off towards the sheet's edge, so the continent sits inside a sea; the mountains follow
  // ridge lines (chains, not single peaks), and height is what the rivers run down
  const base = (c: number, r: number) => {
    const x = (c + 0.5) / cols - 0.5, y = (r + 0.5) / rows - 0.5;
    const edge = Math.max(Math.abs(x), Math.abs(y)) / 0.5;
    return fbm(c / 9, r / 9, salt) - 0.36 - Math.pow(Math.hypot(x, y * 1.1) * 1.5, 2.2) * 0.6 - (edge > 0.92 ? 1 : 0);
  };
  const ridge = (c: number, r: number) => Math.max(0, 1 - Math.abs(2 * valueNoise(c / 10 + 3, r / 10 + 3, salt + 31) - 1) - 0.55) * 1.1;
  const height = (c: number, r: number) => { const h = base(c, r); return h < 0 ? h : h * 0.35 + ridge(c, r); };
  const wet = (c: number, r: number) => fbm(c / 7 + 40, r / 7 + 40, salt + 101);
  const terrain: WorldTerrain[][] = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c): WorldTerrain => {
    const h = height(c, r), m = wet(c, r);
    if (h < 0) return "sea";
    if (h > 0.34) return "mountain";
    if (h > 0.2) return "hills";
    if (h < 0.035 && m > 0.52) return "marsh";
    if (m > 0.56) return "forest";
    if (m < 0.38 && r > rows * 0.5) return "desert";
    return "plain";
  }));
  const at = (cell: WorldCell) => terrain[cell.r][cell.c];
  const land = (cell: WorldCell) => at(cell) !== "sea" && at(cell) !== "lake";
  const cells: WorldCell[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ c, r });
  // the largest landmass is the continent; the rest stays as islands no realm holds
  const mass = new Map<string, number>();
  let masses = 0, biggest = -1, biggestSize = 0;
  for (const start of cells) {
    if (!land(start) || mass.has(`${start.c},${start.r}`)) continue;
    const id = masses++, queue = [start];
    mass.set(`${start.c},${start.r}`, id);
    let size = 0;
    while (queue.length) { const here = queue.pop()!; size++; for (const next of neighbours(here, DRAFT_GRID)) if (land(next) && !mass.has(`${next.c},${next.r}`)) { mass.set(`${next.c},${next.r}`, id); queue.push(next); } }
    if (size > biggestSize) { biggestSize = size; biggest = id; }
  }
  const main = (cell: WorldCell) => mass.get(`${cell.c},${cell.r}`) === biggest;
  const coastal = (cell: WorldCell) => neighbours(cell, DRAFT_GRID).some((next) => at(next) === "sea");

  // rivers: from a peak, always to the lowest neighbour, to the sea
  const rivers: WorldDraft["rivers"] = [];
  const riverCells = new Set<string>();
  const peaks = cells.filter((cell) => main(cell) && (at(cell) === "mountain" || at(cell) === "hills")).sort((a, b) => height(b.c, b.r) - height(a.c, a.r));
  const sources: WorldCell[] = [];
  for (const peak of peaks) { if (sources.length >= 12) break; if (sources.every((other) => Math.hypot(other.c - peak.c, other.r - peak.r) > 5)) sources.push(peak); }
  const riverNames = [...fixed.rivers];
  for (const source of sources) {
    if (rivers.length >= 4) break;
    const course: WorldCell[] = [source];
    for (let steps = 0; steps < 80; steps++) {
      const here = course[course.length - 1];
      if (at(here) === "sea" || at(here) === "lake" || (steps > 0 && riverCells.has(`${here.c},${here.r}`))) break;
      const next = neighbours(here, DRAFT_GRID).filter((cell) => !course.some((seen) => seen.c === cell.c && seen.r === cell.r)).sort((a, b) => height(a.c, a.r) - height(b.c, b.r))[0];
      if (!next || height(next.c, next.r) >= height(here.c, here.r)) {
        // a hollow in the lowland with a real river behind it fills: a lake
        if (course.length >= 5 && (at(here) === "plain" || at(here) === "forest" || at(here) === "marsh") && !neighbours(here, DRAFT_GRID).some((cell) => at(cell) === "sea")) terrain[here.r][here.c] = "lake";
        break;
      }
      course.push(next);
    }
    const end = course[course.length - 1];
    if (course.length < 4 || !(at(end) === "sea" || at(end) === "lake" || riverCells.has(`${end.c},${end.r}`))) continue;
    course.forEach((cell) => riverCells.add(`${cell.c},${cell.r}`));
    // a few waypoints, as the model gives them: the source, every third cell, the mouth
    const points = course.filter((_, i) => i === 0 || i === course.length - 1 || i % 3 === 0);
    rivers.push({ name: riverNames.shift() ?? `the ${name(["wash", "run", "water", "flow"])}`, course: points.map((cell) => [cell.c, cell.r]) });
  }

  // realms: capitals on coasts and rivers, far from each other; the land goes to the nearest by travel
  const sites = cells.filter((cell) => main(cell) && at(cell) !== "mountain" && at(cell) !== "marsh" && (coastal(cell) || riverCells.has(`${cell.c},${cell.r}`)));
  const wanted = Math.max(3, Math.min(7, fixed.realms.length || 4 + Math.floor(random() * 2)));
  const capitals: WorldCell[] = [];
  if (sites.length) capitals.push(sites[Math.floor(random() * sites.length)]);
  while (capitals.length < wanted && sites.length) {
    const far = [...sites].sort((a, b) => Math.min(...capitals.map((k) => Math.hypot(k.c - b.c, k.r - b.r))) - Math.min(...capitals.map((k) => Math.hypot(k.c - a.c, k.r - a.r))))[0];
    if (Math.min(...capitals.map((k) => Math.hypot(k.c - far.c, k.r - far.r))) < 4) break;
    capitals.push(far);
  }
  const travel: Record<string, number> = { plain: 1, forest: 1.6, desert: 1.8, marsh: 2.2, hills: 2.2, mountain: 5 };
  const realmOf = new Map<string, number>(), reach = new Map<string, number>();
  const open: { cell: WorldCell; realm: number; cost: number }[] = capitals.map((cell, realm) => ({ cell, realm, cost: 0 }));
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const here = open.shift()!, key = `${here.cell.c},${here.cell.r}`;
    if (reach.has(key)) continue;
    reach.set(key, here.cost); realmOf.set(key, here.realm);
    for (const next of neighbours(here.cell, DRAFT_GRID)) if (land(next) && !reach.has(`${next.c},${next.r}`)) open.push({ cell: next, realm: here.realm, cost: here.cost + (travel[at(next)] ?? 1) });
  }
  const realmMap = terrain.map((row, r) => row.map((_, c) => { const key = `${c},${r}`; return realmOf.has(key) && reach.get(key)! < 26 ? REALM_IDS[realmOf.get(key)!] : "."; }).join(""));

  const places: WorldDraft["places"] = [];
  const realms: WorldDraft["realms"] = capitals.map((cell, index) => {
    const given = fixed.realms[index];
    const realmName = given?.name ?? name(REALM_TAILS), capital = given?.capital ?? name(TOWN_TAILS);
    places.push({ name: capital, kind: "capital", realm: REALM_IDS[index], at: [cell.c, cell.r], line: `The seat of ${realmName}, ${coastal(cell) ? "on the coast" : "on the river"}.`, known: true });
    return { id: REALM_IDS[index], name: realmName, capital, people: PEOPLES[(index + salt) % PEOPLES.length], faith: FAITHS[(index + salt) % FAITHS.length], living: LIVINGS[(index + salt) % LIVINGS.length],
      knownFor: KNOWN[(index + salt) % KNOWN.length], fears: FEARS[(index + salt) % FEARS.length], peril: ["calm", "uneasy", "dangerous"][(index + salt) % 3] };
  });
  // a town in each realm, away from its capital; two half-forgotten sites in the high or the unheld land
  const taken = (cell: WorldCell) => places.some((place) => Math.hypot(place.at[0] - cell.c, place.at[1] - cell.r) < 3);
  const fixedPlaces = fixed.places.filter((place) => !realms.some((realm) => realm.capital === place.name)).map((place) => place.name);
  capitals.forEach((capital, index) => {
    const mine = cells.filter((cell) => realmMap[cell.r][cell.c] === REALM_IDS[index] && at(cell) !== "mountain" && !taken(cell));
    const town = mine.sort((a, b) => Math.hypot(b.c - capital.c, b.r - capital.r) - Math.hypot(a.c - capital.c, a.r - capital.r))[Math.floor(mine.length * 0.25)];
    if (town) places.push({ name: fixedPlaces.shift() ?? name(TOWN_TAILS), kind: "town", realm: REALM_IDS[index], at: [town.c, town.r], line: `A market town of ${realms[index].name}.`, known: index % 2 === 0 });
  });
  const lonely = cells.filter((cell) => land(cell) && (at(cell) === "hills" || realmMap[cell.r][cell.c] === ".") && !taken(cell));
  for (let i = 0; i < 2 && lonely.length; i++) {
    const site = lonely.splice(Math.floor(random() * lonely.length), 1)[0];
    if (taken(site)) continue;
    places.push({ name: fixedPlaces.shift() ?? `the ${pick(["Broken", "Drowned", "Silent", "Ashen"])} ${pick(["Keep", "Abbey", "Stair", "Gate"])} of ${name(["or", "ane", "ith"])}`, kind: "site", realm: null, at: [site.c, site.r], line: "A ruin older than the realms; few have been there and fewer say what they saw.", known: false });
  }

  // roads: every capital to its nearest neighbour capital, and each town to its capital
  const roads: WorldDraft["roads"] = [];
  realms.forEach((realm, index) => {
    const others = realms.map((other, j) => ({ other, d: Math.hypot(capitals[j].c - capitals[index].c, capitals[j].r - capitals[index].r) })).filter((row) => row.other !== realm).sort((a, b) => a.d - b.d);
    if (others[0]) roads.push({ from: realm.capital, to: others[0].other.capital, name: index === 0 ? `the ${name(["way", "road"])}` : "" });
    const town = places.find((place) => place.kind === "town" && place.realm === realm.id);
    if (town) roads.push({ from: realm.capital, to: town.name, name: "" });
  });

  // the party: a few days from the first realm's capital, on open ground
  const home = capitals[0] ?? { c: Math.floor(cols / 2), r: Math.floor(rows / 2) };
  const near = cells.filter((cell) => realmMap[cell.r][cell.c] === REALM_IDS[0] && ["plain", "forest", "hills"].includes(at(cell)) && !taken(cell))
    .sort((a, b) => Math.abs(Math.hypot(a.c - home.c, a.r - home.r) - 4) - Math.abs(Math.hypot(b.c - home.c, b.r - home.r) - 4))[0] ?? home;
  const partyAt = fixed.partyAt && inGrid(fixed.partyAt, DRAFT_GRID) ? nearestCell(fixed.partyAt, DRAFT_GRID, 1, (cell) => land(cell) && realmMap[cell.r][cell.c] !== ".") ?? fixed.partyAt : near;
  const side = (dc: number, dr: number) => {
    const cell = { c: partyAt.c + dc, r: partyAt.r + dr };
    if (!inGrid(cell, DRAFT_GRID)) return "the edge of the known sheet";
    const what = at(cell), holder = realmMap[cell.r][cell.c];
    const who = holder === "." ? "land no realm holds" : `the land of ${realms[REALM_IDS.indexOf(holder as (typeof REALM_IDS)[number])]?.name ?? "a neighbour"}`;
    return what === "sea" ? "the open sea" : `${{ plain: "open fields", forest: "deep forest", hills: "rising hills", mountain: "the mountains", desert: "dry waste", marsh: "fen and reed", lake: "a lake" }[what]}, ${who}`;
  };
  const continent = `${pick(HEADS)}${pick(MIDS)}${pick(["ren", "dor", "wen", "sia", "mund"])}`;
  return {
    name: continent,
    summary: `${continent} is one land between two seas: ${realms.map((realm) => realm.name).join(", ")} share it, their borders along its rivers and ridges. The mountains in its middle feed every river; the roads run from capital to capital.`,
    terrain: terrain.map((row) => row.map((kind) => TERRAIN_CHAR[kind]).join("")), realmMap, realms, places, rivers, roads,
    powers: (fixed.powers.length ? fixed.powers : [`${pick(HEADS)}${pick(MIDS)}th`, `${pick(HEADS)}${pick(MIDS)}ra`]).map((power, index) => ({ name: power, domain: ["the hearth, oaths and the dead", "the sea, trade and bad luck"][index % 2],
      text: `${power} is asked ${index % 2 ? "before a voyage and after a loss" : "at births, at borders and at graves"}; every realm keeps the name, each with its own rites, and no priest of one realm will say the others have it wrong to their faces.` })),
    legends: (fixed.legends.length >= 3 ? fixed.legends.slice(0, 3) : [`The Year the Rivers Ran Backward`, `The Crown under the Hill`, `The Ninth Ship`]).map((title, index) => ({ title, realm: realms[index % realms.length]?.id ?? null,
      text: ["They say the rivers once turned for a season and the sea came up the valleys; the high-water stones still stand far inland.", "A king without heirs is said to sleep under a hill with his crown on; three realms each claim the hill is theirs.", "Nine ships sailed west and eight came home; the ninth is still seen in fog, and sailors will not name it."][index] })),
    party: { place: options.partyPlace || name(TOWN_TAILS), region: options.partyRegion || `the ${name(["shire", "march", "dale"])}`, at: [partyAt.c, partyAt.r], north: side(0, -1), east: side(1, 0), south: side(0, 1), west: side(-1, 0) },
  };
}

/** An invented, consistent sheet for a seed: the first attempt (the seed, then seed#1 …) that passes the checks. */
export function syntheticSheet(seed: string, options: SyntheticOptions & Partial<Pick<AssembleOptions, "source">> = {}): WorldSheet {
  let last = "";
  for (let attempt = 0; attempt < 24; attempt++) {
    const draft = syntheticDraft(attempt ? `${seed}#${attempt}` : seed, options);
    const result = assembleSheet(draft, { language: options.language ?? "en", seed, source: options.source ?? { kind: "synthetic", packVersionIds: [], model: null }, fixed: options.fixed });
    if (result.sheet && result.sheet.rivers.length >= 1) return result.sheet;
    last = result.issues.map((row) => row.message).join(" | ");
  }
  throw new Error(`no consistent synthetic world for seed ${seed}: ${last.slice(0, 400)}`);
}
