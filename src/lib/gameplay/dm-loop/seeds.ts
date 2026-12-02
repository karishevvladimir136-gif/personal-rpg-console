// DM_LAYER_2 Part 1 (docs/stages/DM_LAYER_2.md; docs/DESIGN_LITERATURE.md §4): seeds by place. The DM decides at prep,
// reads at the door. The prep names the region's places and the job of each; the SERVER draws each place's kind from the
// campaign's distribution with the loop's dice (Apocalypse World: «disclaim decision-making»; Alexander: a keyed hex with
// uncertainty) and only then asks the model what the non-empty ones hold. A drawn «empty» stays empty however the hero
// asks. The table is DM-private: structured facts beside the hidden layer (`cl_seeds_<n>`), never the layer's free text,
// so no digest rewrite can lose or upgrade a row. Pure: no server imports.
import type { RuntimeSource } from "../server-contracts.ts";

export const SEED_KINDS = ["empty", "small", "thread", "big"] as const;
export type SeedKind = (typeof SEED_KINDS)[number];
export type SeedState = "unvisited" | "visited" | "returned";
/** One place's row. `job`: what this place does for the hero's story («nothing — a place that is a place» is a job).
 * `what`: the thing found (never for `empty`). `tiedTo`: a hero hook, a faction, a front, or null. */
export type SeedRow = { place: string; region: string; kind: SeedKind; job: string; what: string; tiedTo: string | null; state: SeedState };
export type SeedDistribution = { empty: number; small: number; thread: number; big: number; bigMin: number; bigMax: number };
/** The owner's words (2026-12-01): empty ½, small ¼, thread ⅛+, big rare — at least one and at most two big per region. */
export const DEFAULT_SEED_DISTRIBUTION: SeedDistribution = { empty: 0.5, small: 0.25, thread: 0.17, big: 0.08, bigMin: 1, bigMax: 2 };
/** Shea's floating secrets («not tied to a place»): how many may be revealed in one session. */
export const FLOATING_SECRETS_PER_SESSION = 3;
export const SEED_KEY_PREFIX = "cl_seeds_";
const ROWS_PER_FACT = 8;
export const SEED_ROWS_MAX = 64;

export type Dice = (min: number, max: number) => number;
const flat = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** One kind from the distribution: a d1000 of the loop's dice (`random(min, maxExclusive)`, as every roll here). */
export function drawSeedKind(random: Dice, dist: SeedDistribution = DEFAULT_SEED_DISTRIBUTION): SeedKind {
  const total = dist.empty + dist.small + dist.thread + dist.big;
  const roll = (random(1, 1001) - 0.5) / 1000 * total;
  if (roll < dist.empty) return "empty";
  if (roll < dist.empty + dist.small) return "small";
  if (roll < dist.empty + dist.small + dist.thread) return "thread";
  return "big";
}

/** A place's name as the table's key: case, punctuation and a leading article do not matter. */
export function seedKey(name: string): string {
  return name.toLocaleLowerCase().replace(/[«»"'’`.,;:!?()[\]—–-]+/g, " ").replace(/^\s*(the|a|an)\s+/u, "").replace(/\s+/g, " ").trim();
}

export type PrepPlace = { name: string; job: string; hook: string | null };
/** The prep's `places`: every place of the region with its job and the hero hook it could speak to. */
export function parsePrepPlaces(value: unknown): PrepPlace[] {
  const seen = new Set<string>();
  return (Array.isArray(value) ? value : []).flatMap((raw) => {
    const row = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const name = flat(row.name, 80), key = seedKey(name);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [{ name, job: flat(row.job, 160), hook: flat(row.hook, 80) || null }];
  }).slice(0, SEED_ROWS_MAX);
}

/** The table of a region, drawn: one kind per place by the dice, then the region's bounds on `big` (≥ bigMin, ≤ bigMax)
 * and Mulligan's rule — the seeds tied to a hero hook are the big ones first: a big row takes its place's own hook, else
 * the hook the table has used least. The model has chosen nothing here but the places and their jobs. */
export function drawSeedTable(places: readonly PrepPlace[], region: string, random: Dice, options: { dist?: SeedDistribution; heroHooks?: readonly string[] } = {}): SeedRow[] {
  const dist = options.dist ?? DEFAULT_SEED_DISTRIBUTION;
  const hooks = (options.heroHooks ?? []).map((hook) => flat(hook, 80)).filter(Boolean);
  const rows = places.map((place): SeedRow & { hook: string | null } => ({ place: place.name, region, kind: drawSeedKind(random, dist), job: place.job, what: "", tiedTo: null, state: "unvisited", hook: place.hook }));
  const bigs = () => rows.filter((row) => row.kind === "big");
  // Too many: the rows with a hook keep theirs first; the rest come down to a thread.
  if (bigs().length > dist.bigMax) {
    const keep = new Set([...bigs().filter((row) => row.hook), ...bigs().filter((row) => !row.hook)].slice(0, dist.bigMax));
    for (const row of bigs()) if (!keep.has(row)) row.kind = "thread";
  }
  // Too few: the best candidate goes up — a thread with a hook, a thread, a small with a hook, a small, a place with a hook, the first.
  while (rows.length && bigs().length < Math.min(dist.bigMin, rows.length)) {
    const rest = rows.filter((row) => row.kind !== "big");
    const pick = rest.find((row) => row.kind === "thread" && row.hook) ?? rest.find((row) => row.kind === "thread") ?? rest.find((row) => row.kind === "small" && row.hook)
      ?? rest.find((row) => row.kind === "small") ?? rest.find((row) => row.hook) ?? rest[0];
    pick.kind = "big";
  }
  const used = new Map(hooks.map((hook) => [hook, 0]));
  const named = (hook: string | null) => (hook ? hooks.find((known) => seedKey(known) === seedKey(hook) || seedKey(known).includes(seedKey(hook)) || seedKey(hook).includes(seedKey(known))) ?? null : null);
  for (const row of bigs()) {
    const own = named(row.hook);
    const least = own ?? [...used.entries()].sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;
    row.tiedTo = least;
    if (least) used.set(least, (used.get(least) ?? 0) + 1);
  }
  return rows.map((row) => ({ place: row.place, region: row.region, kind: row.kind, job: row.job, what: "", tiedTo: row.tiedTo, state: row.state }));
}

/** A rebuild never re-rolls: a place already on the table keeps its kind, what it holds and its state; only new places are added. */
export function mergeSeedTable(existing: readonly SeedRow[], incoming: readonly SeedRow[]): SeedRow[] {
  const keys = new Set(existing.map((row) => seedKey(row.place)));
  return [...existing, ...incoming.filter((row) => !keys.has(seedKey(row.place)))].slice(0, SEED_ROWS_MAX);
}

/** The row of a place by its name: the same key, else one name inside the other (four letters at least). */
export function findSeed(rows: readonly SeedRow[], placeName: string, options: { region?: string } = {}): SeedRow | null {
  const key = seedKey(placeName);
  if (!key) return null;
  const live = rows.filter((row) => row.state !== "returned" && (!options.region || row.region === options.region));
  return live.find((row) => seedKey(row.place) === key)
    ?? (key.length >= 4 ? live.find((row) => { const other = seedKey(row.place); return other.length >= 4 && (other.includes(key) || key.includes(other)); }) ?? null : null);
}

/** The seeded places a text names (the player's «I break into the miller's house»): whole-name matches, longest first. */
export function seedsNamedIn(rows: readonly SeedRow[], text: string, limit = 3): SeedRow[] {
  const hay = ` ${seedKey(text)} `;
  return rows.filter((row) => row.state !== "returned" && seedKey(row.place).length >= 4 && hay.includes(` ${seedKey(row.place)} `))
    .sort((a, b) => b.place.length - a.place.length).slice(0, limit);
}

export type SeedFill = { place: string; what: string; tiedTo: string | null };
/** What the non-empty rows hold, written by the model AFTER the draw. An empty row takes nothing; a kind never changes;
 * a row that already holds something keeps it; a big row keeps the hook the server tied it to. */
export function fillSeeds(rows: readonly SeedRow[], fills: readonly SeedFill[]): SeedRow[] {
  const byKey = new Map(fills.map((fill) => [seedKey(fill.place), fill]));
  return rows.map((row) => {
    const fill = byKey.get(seedKey(row.place));
    if (!fill || row.kind === "empty" || row.what) return row;
    return { ...row, what: flat(fill.what, 240), tiedTo: row.tiedTo ?? (flat(fill.tiedTo, 80) || null) };
  });
}
export function parseSeedFill(raw: string): SeedFill[] {
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  try {
    const value = JSON.parse(raw.slice(start, end + 1)) as { seeds?: unknown };
    return (Array.isArray(value.seeds) ? value.seeds : []).flatMap((item) => {
      const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
      const place = flat(row.place, 80), what = flat(row.what, 240);
      return place && what ? [{ place, what, tiedTo: flat(row.tiedTo, 80) || null }] : [];
    });
  } catch { return []; }
}
/** The second prep message: the kinds are drawn; the model writes `what` (and `tiedTo`) for the non-empty rows only. */
export function seedFillAsk(rows: readonly SeedRow[], ru: boolean): string {
  const open = rows.filter((row) => row.kind !== "empty" && !row.what && row.state !== "returned");
  const list = open.map((row) => `- ${row.place} — ${row.kind}${row.tiedTo ? ` (tied to: ${row.tiedTo})` : ""}; job: ${row.job || "—"}`).join("\n");
  const empties = rows.filter((row) => row.kind === "empty").map((row) => row.place).join("; ");
  return `The table drew the kind of every place by dice (you chose the places and their jobs; the kinds are not yours to choose, and none may be changed). Write what each NON-EMPTY place holds, from your hidden layer above — in ${ru ? "Russian" : "the campaign language"}, one or two sentences each:
- small: a small thing and no more — a find, a face, a line of rumour, a price; it starts nothing by itself.
- thread: a lead that goes somewhere — say in "tiedTo" where it leads: a faction, a front, a hero hook, another place.
- big: the heart of something — a truth, a person, a thing the campaign turns on; it is tied to the hero's hook named beside it.
Places to fill:
${list || "(none)"}
${empties ? `These are EMPTY and stay empty — write nothing for them: ${empties}.` : ""}
Answer with one JSON object (the server reads only the JSON): { "seeds": [ { "place": "<the name exactly as listed>", "what": "…", "tiedTo": "<a hero hook, a faction, a front, a place, or null>" } ] }`;
}

/** Mercer's buffalo: leaving a region returns its unvisited threads and big seeds to the pool — the next region's prep
 * gets them as material to re-skin. Visited rows, small ones and empty ones stay where they are. */
export function leaveRegion(rows: readonly SeedRow[], region: string): SeedRow[] {
  return rows.map((row) => (row.region === region && row.state === "unvisited" && (row.kind === "thread" || row.kind === "big") ? { ...row, state: "returned" } : row));
}
export const returnedSeeds = (rows: readonly SeedRow[]) => rows.filter((row) => row.state === "returned" && row.what);
export function markVisited(rows: readonly SeedRow[], place: string): { rows: SeedRow[]; first: boolean } {
  const row = findSeed(rows, place);
  if (!row || row.state !== "unvisited") return { rows: [...rows], first: false };
  return { rows: rows.map((other) => (other === row ? { ...other, state: "visited" } : other)), first: true };
}
/** The region the table is in now: the region of its newest row that was not returned. */
export const currentRegion = (rows: readonly SeedRow[]) => rows.filter((row) => row.state !== "returned").at(-1)?.region ?? "";

// --- storage: eight rows a fact (a private fact holds 6 000 characters) -------------------------------------------------

type Stored = { p: string; r: string; k: SeedKind; j: string; w: string; t: string | null; s: SeedState };
function parseRow(raw: unknown): SeedRow | null {
  const row = raw && typeof raw === "object" ? raw as Partial<Stored> : {};
  const place = flat(row.p, 80);
  if (!place || !(SEED_KINDS as readonly string[]).includes(String(row.k))) return null;
  const state = row.s === "visited" || row.s === "returned" ? row.s : "unvisited";
  const kind = row.k as SeedKind;
  return { place, region: flat(row.r, 80), kind, job: flat(row.j, 160), what: kind === "empty" ? "" : flat(row.w, 240), tiedTo: flat(row.t, 80) || null, state };
}
export function seedTableOf(source: Pick<RuntimeSource, "privateState">): SeedRow[] {
  const facts = source.privateState.fact;
  if (!facts || typeof facts !== "object" || Array.isArray(facts)) return [];
  const keys = Object.keys(facts).filter((key) => new RegExp(`^${SEED_KEY_PREFIX}\\d+$`).test(key)).sort((a, b) => Number(a.slice(SEED_KEY_PREFIX.length)) - Number(b.slice(SEED_KEY_PREFIX.length)));
  const rows: SeedRow[] = [];
  for (const key of keys) {
    try { for (const raw of JSON.parse(String((facts as Record<string, unknown>)[key])) as unknown[]) { const row = parseRow(raw); if (row) rows.push(row); } }
    catch { /* an unreadable chunk holds no rows */ }
  }
  return rows;
}
export function seedFacts(rows: readonly SeedRow[]): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = [];
  for (let at = 0; at < rows.length; at += ROWS_PER_FACT)
    out.push({ key: `${SEED_KEY_PREFIX}${at / ROWS_PER_FACT}`, value: JSON.stringify(rows.slice(at, at + ROWS_PER_FACT)
      .map((row): Stored => ({ p: row.place, r: row.region, k: row.kind, j: row.job, w: row.kind === "empty" ? "" : row.what, t: row.tiedTo, s: row.state }))) });
  return out;
}
/** Only the facts whose text changed (a turn's commit carries few private patches). */
export function changedSeedFacts(before: readonly SeedRow[], after: readonly SeedRow[]): { key: string; value: string }[] {
  const old = new Map(seedFacts(before).map((fact) => [fact.key, fact.value]));
  return seedFacts(after).filter((fact) => old.get(fact.key) !== fact.value);
}

// --- what the DM reads ---------------------------------------------------------------------------------------------------

const KIND_RU: Record<SeedKind, string> = { empty: "пусто", small: "малое", thread: "нить", big: "большое" };
/** The whole table, for the DM's private tail: one line a place (the returned ones last, as material). */
export function seedTableBlock(rows: readonly SeedRow[], ru: boolean): string {
  if (!rows.length) return "";
  const live = rows.filter((row) => row.state !== "returned"), back = returnedSeeds(rows);
  const line = (row: SeedRow) => `- ${row.place}${row.region ? ` [${row.region}]` : ""}: ${ru ? KIND_RU[row.kind] : row.kind}${row.state === "visited" ? (ru ? ", герой был" : ", visited") : ""}`
    + `${row.kind === "empty" ? "" : ` — ${row.what || (ru ? "(что именно — решишь один раз у двери и запишешь)" : "(what it is: decided once at the door and recorded)")}`}`
    + `${row.tiedTo ? ` → ${row.tiedTo}` : ""}${row.job ? ` · ${ru ? "работа" : "job"}: ${row.job}` : ""}`;
  const head = ru
    ? "Семена по местам (только твои; виды выпали на кубах при подготовке — до того, как герой посмотрел; вид не меняется никогда):"
    : "Seeds by place (yours alone; the kinds were drawn by dice at prep, before the hero looked; a kind never changes):";
  const returned = back.length ? `\n${ru ? "Вернулись в запас (герой ушёл из края, не дойдя; переодень их в новом месте):" : "Returned to the pool (the hero left the region without reaching them; re-skin them somewhere new):"}\n${back.map((row) => `- ${row.kind}: ${row.what}${row.tiedTo ? ` → ${row.tiedTo}` : ""}`).join("\n")}` : "";
  return `${head}\n${live.map(line).join("\n")}${returned}`;
}

/** At the door: the row of a place the hero is at or acts on, as one instruction the DM reads before the turn. */
export function seedDoorLine(row: SeedRow, ru: boolean): string {
  const job = row.job || (ru ? "место, которое просто место" : "a place that is a place");
  if (ru) {
    const what = row.what || "что именно — реши сейчас, один раз, и запиши (note_world kind content, key seed, value «место: что»)";
    const body = row.kind === "empty" ? `ПУСТО. Здесь нет ни вещи, ни улики, ни человека, который что-то значит, — как бы герой ни искал, ни ломал, ни спрашивал. Расскажи пустое место хорошо: пыль, кто здесь был, какая в нём погода, — и не клади ничего.`
      : row.kind === "small" ? `МАЛОЕ: ${what}. Малое остаётся малым: находка, лицо, слух — и ничего больше за ним не открывается.`
      : row.kind === "thread" ? `НИТЬ: ${what}. Ведёт к: ${row.tiedTo ?? "—"}. Дай нить, не развязку.`
      : `БОЛЬШОЕ: ${what}. Связано с: ${row.tiedTo ?? "—"}. Это то, ради чего сюда стоило дойти.`;
    return `У двери — «${row.place}» (семя выпало при подготовке, до того как герой посмотрел; читай, не повышай): ${body} Работа места: ${job}.`;
  }
  const what = row.what || "what it is: decide now, once, and record it (note_world kind content, key seed, value «place: what»)";
  const body = row.kind === "empty" ? `EMPTY. No thing, no clue and no person who matters is here — however the hero searches, breaks in or asks. Tell the empty place well: the dust, who was here, the weather in it — and put nothing in it.`
    : row.kind === "small" ? `SMALL: ${what}. A small stays a small: a find, a face, a rumour — nothing larger opens behind it.`
    : row.kind === "thread" ? `THREAD: ${what}. It leads to: ${row.tiedTo ?? "—"}. Give the lead, not the answer.`
    : `BIG: ${what}. Tied to: ${row.tiedTo ?? "—"}. This is what the place was worth reaching for.`;
  return `At the door — «${row.place}» (the seed was drawn at prep, before the hero looked; read it, never upgrade it): ${body} The place's job: ${job}.`;
}
