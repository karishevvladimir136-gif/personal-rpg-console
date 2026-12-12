// TOWN_FILM_1 Part 1 item 1: a film is a file (scripts/town-film/films/<name>.json) — a list of shots, each a stretch of
// one replayed town (its world, painting or map, from one cycle to another, in so many seconds) with a camera, whose
// words are shown, who is highlighted, and the cards over it. This module reads and checks a script and answers, for
// any second t, exactly what is on screen: the shot, the cycle and how far into it, the camera, the lines revealed, the
// cards and their fade. Deterministic: the same script and t give the same frame (the renderer seeks, never plays).
// Pure; no I/O.

export type FilmMode = "painting" | "map";
export type FilmCardKind = "title" | "caption" | "counter" | "strip" | "black" | "quote" | "insert";
/** One item of a strip or a counter: a head (a stage, a name), a line, a small line under it. */
export type FilmItem = { head: string; text?: string; sub?: string; at?: number; quote?: string; who?: string; tone?: string };
export type FilmCard = {
  /** Seconds from the shot's start; `until` defaults to the shot's end. */
  at: number; until?: number; kind: FilmCardKind;
  text?: string; sub?: string; lines?: string[];
  /** A quote: the citizen's own words, by name and cycle (verbatim; the renderer adds the marks). */
  by?: string; cycle?: number;
  items?: FilmItem[];
  /** A shot of panels: the panel this card speaks of (outlined; the others dimmed). */
  panel?: number;
  /** A strip: how many of its newest items stay in view. */
  page?: number;
  /** A counter or strip filled from the record: the hall's objections as they came. */
  from?: "hall.objections";
  position?: "bottom" | "top" | "center" | "left" | "right";
  /** An insert (Part 2): a painted picture, labelled on screen «painted from their words». */
  image?: string; label?: string;
  /** Where the card's words come from (a report path and line, a record cycle): for the notes, not drawn. */
  source?: string;
};
export type FilmPanel = { world: string; mode?: FilmMode; label?: string; from?: number; to?: number };
export type FilmShot = {
  id: string; world: string; mode: FilmMode; from: number; to: number; seconds: number;
  /** full | place:<id> | citizen:<Name>; `zoom` (≤ 2.5, painting only), `push`: from full to the camera over `pushSeconds`. */
  camera?: string; zoom?: number; push?: boolean; pushSeconds?: number;
  /** on | off | only:<Name>,<Name>; `lines`: exactly these lines (their seq), in this order; `keep`: lines that stay. */
  words?: string; lines?: number[]; keep?: number;
  /** A line shown in part: by its seq, the sentences kept (0-based), the rest marked «…» — verbatim, never reworded. */
  excerpt?: Record<string, number[]>;
  /** Every other line cut to its first n sentences (marked «…»); `maxLines`: at most n lines of a cycle (its first). */
  firstSentences?: number; maxLines?: number;
  highlight?: string[];
  /** Which place names are drawn: all, those visited by the shown cycle (as they first appear), none. */
  places?: "all" | "visited" | "none";
  /** Seconds held at the start (on `from`) and at the end (on `to`) before and after the cycles run. */
  lead?: number; hold?: number;
  cards?: FilmCard[];
  /** A second world beside the first (the mirror), or several panels side by side. */
  split?: string | FilmPanel[];
  /** Where the town is drawn on the 1920 × 1080 frame, [left, top, width, height] (a card beside it); default the whole frame. */
  box?: [number, number, number, number];
  /** A place state (Part 2's protected insert, by its manifest key) drawn in place of the painting; without it, the painting. */
  placeState?: string;
  /** Hide the town (a card fills the frame). */
  blank?: boolean;
  note?: string;
};
export type FilmScript = { format: "town-film-1/script/1"; name: string; title: string; opening?: string; shots: FilmShot[]; notes?: string };

/** A text's sentences, as written: a sentence ends at . ! ? or … (and any closing quote or bracket after it) before a space. */
export function sentencesOf(text: string): string[] {
  return text.replace(/\s+/g, " ").trim().split(/(?<=[.!?…][’”»)\]]*)\s+(?=\S)/u).filter(Boolean);
}

/** The kept sentences of a text, verbatim, with «…» where anything was left out (before, between, after). */
export function excerptOf(text: string, keep: number[]): string {
  const all = sentencesOf(text);
  const picks = [...new Set(keep)].filter((i) => i >= 0 && i < all.length).sort((a, b) => a - b);
  if (!picks.length || picks.length === all.length) return all.join(" ");
  let out = picks[0] > 0 ? "… " : "";
  picks.forEach((i, j) => { out += (j > 0 ? (i === picks[j - 1] + 1 ? " " : " … ") : "") + all[i]; });
  return picks[picks.length - 1] < all.length - 1 ? `${out} …` : out;
}

export const CITIZEN_NAMES = ["Alder", "Birch", "Cedar", "Dune", "Elm", "Fern", "Gale", "Heath", "Iris", "Juniper"] as const;
export const citizenId = (name: string) => name.trim().toLowerCase();
export const FILM_FPS = 30;
export const FILM_SIZE = { width: 1920, height: 1080 } as const;
const PLACES = new Set(["square", "hall", "bank", "market", "workshop", "press", "north_house", "south_house"]);

/** The script's problems, each a sentence; none when it is good. */
export function checkScript(script: FilmScript, cyclesOf: (world: string) => number | null = () => null): string[] {
  const out: string[] = [];
  if (script.format !== "town-film-1/script/1") out.push(`format is ${String(script.format)}`);
  if (!script.shots?.length) out.push("no shots");
  const names = new Set<string>(CITIZEN_NAMES);
  for (const [i, shot] of (script.shots ?? []).entries()) {
    const at = `shot ${i + 1} (${shot.id})`;
    if (!shot.id) out.push(`${at}: no id`);
    if (!(shot.seconds > 0)) out.push(`${at}: seconds must be > 0`);
    if (!(shot.from >= 1) || !(shot.to >= shot.from)) out.push(`${at}: cycles ${shot.from} → ${shot.to}`);
    const cycles = cyclesOf(shot.world);
    if (cycles !== null && shot.to > cycles) out.push(`${at}: c${shot.to} past ${shot.world}'s ${cycles} cycles`);
    if (shot.mode !== "painting" && shot.mode !== "map") out.push(`${at}: mode ${String(shot.mode)}`);
    if ((shot.lead ?? 0) + (shot.hold ?? 0) > shot.seconds) out.push(`${at}: lead + hold longer than the shot`);
    const cam = shot.camera ?? "full";
    if (cam !== "full" && !/^place:/.test(cam) && !/^citizen:/.test(cam)) out.push(`${at}: camera ${cam}`);
    if (/^place:/.test(cam) && !PLACES.has(cam.slice(6))) out.push(`${at}: no place ${cam.slice(6)}`);
    if (/^citizen:/.test(cam) && !names.has(cam.slice(8))) out.push(`${at}: no citizen ${cam.slice(8)}`);
    if (shot.zoom !== undefined && (shot.zoom < 1 || shot.zoom > 2.5)) out.push(`${at}: zoom ${shot.zoom} outside 1–2.5`);
    if (shot.mode === "map" && (shot.zoom ?? 1) > 1) out.push(`${at}: no zoom on the map art`);
    const words = shot.words ?? "on";
    if (words !== "on" && words !== "off" && !/^only:/.test(words)) out.push(`${at}: words ${words}`);
    for (const n of [...(/^only:/.test(words) ? words.slice(5).split(",") : []), ...(shot.highlight ?? [])]) if (!names.has(n.trim())) out.push(`${at}: no citizen ${n}`);
    for (const [j, card] of (shot.cards ?? []).entries()) {
      if (!(card.at >= 0) || card.at > shot.seconds) out.push(`${at} card ${j + 1}: at ${card.at}`);
      if (card.until !== undefined && (card.until <= card.at || card.until > shot.seconds + 1e-9)) out.push(`${at} card ${j + 1}: until ${card.until}`);
      if (card.kind === "quote" && (!card.by || !card.cycle || !card.text)) out.push(`${at} card ${j + 1}: a quote needs text, by and cycle`);
      if (card.by && !names.has(card.by)) out.push(`${at} card ${j + 1}: no citizen ${card.by}`);
    }
  }
  return out;
}

export const filmSeconds = (script: Pick<FilmScript, "shots">) => script.shots.reduce((sum, shot) => sum + shot.seconds, 0);
export const filmFrames = (script: Pick<FilmScript, "shots">, fps = FILM_FPS) => Math.round(filmSeconds(script) * fps);

/** Where the shots begin, in seconds. */
export function shotStarts(script: Pick<FilmScript, "shots">): number[] {
  const starts: number[] = [];
  let sum = 0;
  for (const shot of script.shots) { starts.push(sum); sum += shot.seconds; }
  return starts;
}

export type FilmMoment = {
  index: number; shot: FilmShot; start: number;
  /** Seconds into the shot, and the share of it (0..1). */
  local: number; share: number;
  /** The cycle on screen and how far into it (the walk from the cycle before; 1 = arrived). */
  cycle: number; progress: number; secondsPerCycle: number;
  /** For the words: how far the shown cycle's lines are revealed (0..1). */
  reveal: number;
};

/** The moment of second t: which shot, and the cycle at which share. Inside a shot the cycles run evenly between the
 * lead and the hold; on the lead the town stands at `from`, arrived; on the hold at `to`. t is clamped to the film. */
export function filmAt(script: Pick<FilmScript, "shots">, t: number): FilmMoment {
  const starts = shotStarts(script);
  const total = filmSeconds(script);
  const time = Math.max(0, Math.min(total - 1e-6, t));
  let index = starts.findIndex((s, i) => time >= s && time < s + script.shots[i].seconds);
  if (index < 0) index = script.shots.length - 1;
  const shot = script.shots[index], start = starts[index], local = time - start;
  const lead = shot.lead ?? 0, hold = shot.hold ?? 0, run = Math.max(0, shot.seconds - lead - hold);
  const steps = shot.to - shot.from;
  const secondsPerCycle = steps > 0 && run > 0 ? run / steps : shot.seconds;
  let cycle = shot.from, progress = 1, reveal = 1;
  if (steps > 0 && run > 0) {
    const x = Math.max(0, Math.min(steps, ((local - lead) / run) * steps));
    if (x > 0) { const c = Math.ceil(x - 1e-9); cycle = shot.from + c; progress = Math.min(1, x - (c - 1)); }
    reveal = local < lead ? local / Math.max(lead, 1e-6) : local >= lead + run ? 1 : progress;
  } else {
    reveal = local / shot.seconds;
  }
  return { index, shot, start, local, share: local / shot.seconds, cycle, progress, secondsPerCycle, reveal };
}

/** A card's opacity at a moment of its shot: a 0.35 s fade in and out (none at the film's own first and last frame). */
export function cardAlpha(card: FilmCard, shot: FilmShot, local: number, fade = 0.35): number {
  const until = card.until ?? shot.seconds;
  if (local < card.at || local > until) return 0;
  const fadeIn = card.at <= 0 ? 1 : Math.min(1, (local - card.at) / fade);
  const fadeOut = until >= shot.seconds ? 1 : Math.min(1, (until - local) / fade);
  return Math.max(0, Math.min(fadeIn, fadeOut));
}

/** How many items of a strip or counter are shown at a moment: spread evenly over the card's time unless each has its own
 * `at` (seconds from the shot's start). */
export function itemsShown(card: FilmCard, shot: FilmShot, local: number, count: number): number {
  const items = card.items ?? [];
  if (items.length && items.every((row) => typeof row.at === "number")) return items.filter((row) => local >= (row.at as number)).length;
  const until = card.until ?? shot.seconds, span = Math.max(1e-6, (until - card.at) * 0.85);
  if (local < card.at) return 0;
  return Math.min(count, 1 + Math.floor(((local - card.at) / span) * count));
}

/** The shot's camera target: full, a place, or a citizen (followed), and its zoom (2 by default, ≤ 2.5; 1 on the map). */
export function shotCamera(shot: FilmShot): { kind: "full" } | { kind: "place"; id: string; zoom: number } | { kind: "citizen"; id: string; zoom: number } {
  const cam = shot.camera ?? "full";
  const zoom = shot.mode === "map" ? 1 : Math.max(1, Math.min(2.5, shot.zoom ?? 2));
  if (cam.startsWith("place:")) return { kind: "place", id: cam.slice(6), zoom };
  if (cam.startsWith("citizen:")) return { kind: "citizen", id: citizenId(cam.slice(8)), zoom };
  return { kind: "full" };
}

/** Whose words a shot shows: everyone, nobody, or the named (ids). */
export function shotSpeakers(shot: FilmShot): "all" | "none" | string[] {
  const words = shot.words ?? "on";
  if (words === "off") return "none";
  if (words.startsWith("only:")) return words.slice(5).split(",").map(citizenId);
  return "all";
}

/** The panels of a shot: the shot's own world, then its split. */
export function shotPanels(shot: FilmShot): FilmPanel[] {
  const own: FilmPanel = { world: shot.world, mode: shot.mode };
  if (!shot.split) return [own];
  if (typeof shot.split === "string") return [own, { world: shot.split, mode: shot.mode }];
  return shot.split.map((row) => ({ mode: shot.mode, ...row }));
}

/** The worlds a script draws (to load them all before the first frame). */
export function scriptWorlds(script: Pick<FilmScript, "shots">): string[] {
  return [...new Set(script.shots.flatMap((shot) => shotPanels(shot).map((row) => row.world)))];
}

/** The film's stills for the eye check: each shot's first and last frame and each card's middle (seconds). */
export function stillTimes(script: Pick<FilmScript, "shots">): { t: number; tag: string }[] {
  const starts = shotStarts(script), out: { t: number; tag: string }[] = [];
  script.shots.forEach((shot, i) => {
    const s = starts[i];
    out.push({ t: s + 0.05, tag: `${String(i + 1).padStart(2, "0")}-${shot.id}-start` });
    for (const [j, card] of (shot.cards ?? []).entries()) {
      const until = card.until ?? shot.seconds;
      out.push({ t: s + card.at + Math.max(0.4, (until - card.at) * 0.75), tag: `${String(i + 1).padStart(2, "0")}-${shot.id}-card${j + 1}-${card.kind}` });
    }
    out.push({ t: s + shot.seconds - 0.05, tag: `${String(i + 1).padStart(2, "0")}-${shot.id}-end` });
  });
  return out.sort((a, b) => a.t - b.t);
}
