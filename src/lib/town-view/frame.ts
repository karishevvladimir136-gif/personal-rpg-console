// ENGINE_TOWN_0 Part 1: the `TownView` adapter. A replay file (scripts/engine-town/replay.mjs) holds, per cycle of a
// saved agent-town world, only what the record says at the end of that cycle: where each citizen is, the places it
// walked through, its energy and credits, whether it is still in the town, the bank's credits, the hall's open and
// closed proposals, and the lines said in the cycle (speak, post, propose, amend, object — verbatim, by name). This
// file turns one such frame into what the renderer draws: the region-state of the town (region-renderer.ts at town
// scale), the figures at their places (the scene sheet's `people` form: name, initials, at, x, y) with energy as a ring,
// a citizen who left as an empty home, each place's `state` word, and the light of the hour. Nothing here is invented
// beyond where a figure stands inside its place (the record does not say: the figures stand round the place's point).
import { engineHash } from "../live2d/engine/battle-state.ts";
import type { EngineRegionState } from "../live2d/engine/region-state.ts";
import { TOWN_PLACES, townViewLayout, type TownLayoutView, type TownPlaceId } from "./layout.ts";

export type TownLineKind = "say" | "post" | "propose" | "amend" | "object" | "leave" | "outside";
/** One line said in a cycle: the citizen's own words, verbatim. `to`: the citizen spoken to by name; `at`: where. */
export type TownLine = { seq: number; by: string; kind: TownLineKind; text: string; to: string | null; at: string; proposal?: string | null };
/** A proposal in the hall as it stands at the end of the cycle (open), or closed in this cycle. */
export type TownMotion = { id: string; by: string; kind: string; status: string; for: number; against: number; filed: number };
/** The record of one cycle, at its end (the replay file's frame). */
export type TownRecordFrame = {
  cycle: number;
  /** Where each citizen is at the end of the cycle (a place id; `street` while on the way, the embodied option). */
  at: Record<string, string>;
  /** The places each citizen who moved went through in the cycle, in order, from where it began the cycle. */
  path: Record<string, string[]>;
  /** The embodied option: the walks across the town under way at the cycle's end (on the street), from and to. */
  ways?: Record<string, { from: string; to: string; blocks: number }>;
  energy: Record<string, number>;
  credits: Record<string, number>;
  /** `in_town` or the exit kind (voluntary_exit, energy_depletion, vote_removal, operator_withdrawal, departure). */
  status: Record<string, string>;
  bank: number;
  motions: TownMotion[];
  /** Shifts worked in the cycle, by place; rests at home by place. */
  work: Record<string, number>;
  rest: Record<string, number>;
  lines: TownLine[];
  /** The world's money ledger (USD, every paid call) to the end of this cycle; null when the world has no call record. */
  usd: number | null;
  /** The cycle was cut by a stop (R1) at a turn boundary: the frame is the state at the stop. */
  partial?: boolean;
};
export type TownCitizen = { id: string; name: string; home: TownPlaceId; initials: string };
/** A whole replay file. */
export type TownReplay = {
  format: "engine-town-0/replay/1";
  world: string;
  label: string;
  family: string;
  source: string;
  cycles: number;
  events: number;
  supply: number;
  citizens: TownCitizen[];
  frames: TownRecordFrame[];
  /** TOWN_12: the layout the world is drawn on when it is not its own name's (an «on» world on its twin's town). */
  layoutSeed?: string;
  /** TOWN_12: the world whose painting fits that layout (absent: the world's own). */
  painting?: string;
};

export type TownLight = { hour: number; day: number; clock: string; time: "dawn" | "day" | "dusk" | "night"; tint: string; alpha: number };
/** The light of a cycle: 24 cycles a day (TOWN_0's clock, «Cycle r (day d, hour h)»). Hour 0 is read as the morning, as
 * the citizens read it («Good morning, everyone», Alder at cycle 1, hour 0): hour h ↔ (6 + h) o'clock. */
export function townLight(cycle: number): TownLight {
  const hour = (cycle - 1) % 24, day = Math.floor((cycle - 1) / 24) + 1;
  const clock = (6 + hour) % 24;
  const time = clock >= 7 && clock < 18 ? "day" : clock >= 18 && clock < 21 ? "dusk" : clock >= 5 && clock < 7 ? "dawn" : "night";
  const tint = time === "day" ? "#fff6e0" : time === "dusk" ? "#b4562a" : time === "dawn" ? "#c98a8a" : "#0d1630";
  const alpha = time === "day" ? 0 : time === "dusk" ? 0.32 : time === "dawn" ? 0.22 : 0.55;
  return { hour, day, clock: `${String(clock).padStart(2, "0")}:00`, time, tint, alpha };
}

export type TownFigure = {
  id: string; name: string; initials: string; home: TownPlaceId;
  /** A place id, `street` (on the way), or the home of a citizen who left (drawn empty). */
  at: string;
  /** Where the figure stands (0..1 of the town map) and where it began the cycle (for the walk between frames). */
  x: number; y: number; from: { x: number; y: number }[];
  energy: number; credits: number;
  state: "here" | "on_the_way" | "left";
  /** The lines this citizen said in the cycle (its own words). */
  lines: TownLine[];
};
export type TownPlaceView = { id: TownPlaceId; name: string; x: number; y: number; present: string[]; state: string };
export type TownView = {
  world: string; cycle: number; day: number; light: TownLight;
  region: EngineRegionState;
  places: TownPlaceView[];
  figures: TownFigure[];
  lines: TownLine[];
  bank: number; usd: number | null; partial: boolean;
};

/** The town's region-state (town scale) for a layout: the seven places as marks round the square; no routes, no party. */
export function townRegionState(layout: TownLayoutView, title: string): EngineRegionState {
  const marks = layout.spots.filter((row) => row.kind).map((row) => ({
    locationId: row.id, name: row.name, placeKind: row.kind, knowledge: "visited" as const, x: row.x, y: row.y,
    approximate: false, way: false, opens: false, party: false, terrain: [], intent: "",
  }));
  const body = {
    kind: "region" as const, version: 1 as const, language: "en" as const, title, scale: "town" as const, anchorId: layout.seed, seed: layout.seed,
    crumbs: [{ scale: "town" as const, anchorId: layout.seed, name: title }], terrain: [], marks, routes: [], party: { at: null, route: null },
  };
  return { ...body, key: engineHash(JSON.stringify(body)) };
}

/** Where the n-th of k figures stands at a place: round its point, clear of the place's thing (art pixels → fractions). */
export function standAt(point: { x: number; y: number }, index: number, count: number, square = false): { x: number; y: number } {
  // on the square, all round it (its name sits in the middle); at a place, over the top half and the sides of its thing,
  // so the place's name below it stays clear; two rows when the place is crowded
  const inner = count > 6 ? Math.ceil(count / 2) : count, ring = index < inner ? 0 : 1, n = ring ? count - inner : inner, i = ring ? index - inner : index;
  const angle = square ? -Math.PI / 2 + ((i + ring * 0.5) / n) * Math.PI * 2 : -Math.PI - 0.25 + ((i + 0.5) / n) * (Math.PI + 0.5);
  const r = (square ? 14 : 16) + ring * 6;
  return { x: Number((point.x + (Math.cos(angle) * r) / 320).toFixed(4)), y: Number((point.y + (Math.sin(angle) * r) / 192 - (square ? 0 : 2 / 192)).toFixed(4)) };
}

/** A point part of the way (0..1) along a walk between two places on the streets: through the square unless both
 * stand on one street (layout.ts streetWalk), in art-pixel lengths. */
export function walkPoint(a: { x: number; y: number; ring: number; angle: number }, b: { x: number; y: number; ring: number; angle: number }, t: number): { x: number; y: number } {
  const same = a.ring > 0 && b.ring > 0 && Math.abs(Math.atan2(Math.sin(a.angle - b.angle), Math.cos(a.angle - b.angle))) < 0.05;
  const points = same ? [a, b] : [a, { x: 0.5, y: 0.5 }, b];
  const len = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot((p.x - q.x) * 320, (p.y - q.y) * 192);
  const total = points.slice(1).reduce((sum, p, i) => sum + len(points[i], p), 0) || 1;
  let left = t * total;
  for (let i = 1; i < points.length; i++) {
    const d = len(points[i - 1], points[i]);
    if (left <= d || i === points.length - 1) { const u = d ? Math.min(1, left / d) : 0; return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * u, y: points[i - 1].y + (points[i].y - points[i - 1].y) * u }; }
    left -= d;
  }
  return { x: b.x, y: b.y };
}

const motionWord = (m: TownMotion) => (m.status === "open" ? `${m.id} open — for ${m.for}, against ${m.against}` : `${m.id} ${m.status} (${m.for}–${m.against})`);

/** The place's `state` word from the record: the bank's credits, the hall's vote, shifts worked, who is home. */
export function placeState(id: TownPlaceId, frame: TownRecordFrame, present: string[], residents: { home: string; status: string }[]): string {
  const work = frame.work[id] ?? 0, rest = frame.rest[id] ?? 0;
  const shifts = work ? `${work} ${work === 1 ? "shift" : "shifts"} worked` : "";
  if (id === "bank") return [`${frame.bank} credits`, shifts].filter(Boolean).join(" · ");
  if (id === "hall") {
    const open = frame.motions.filter((row) => row.status === "open"), closed = frame.motions.filter((row) => row.status !== "open");
    return [...open, ...closed].map(motionWord).join(" · ") || "no vote";
  }
  if (id === "north_house" || id === "south_house") {
    const own = residents.filter((row) => row.home === id), gone = own.filter((row) => row.status !== "in_town").length;
    return [`${present.length} here of ${own.length - gone}`, rest ? `${rest} resting` : "", gone ? `${gone} left — ${gone === 1 ? "an empty place" : "empty places"}` : ""].filter(Boolean).join(" · ");
  }
  if (id === "press") {
    const posts = frame.lines.filter((row) => row.kind === "post").length;
    return [posts ? `${posts} ${posts === 1 ? "post" : "posts"} published` : "", shifts].filter(Boolean).join(" · ") || "quiet";
  }
  return shifts || (present.length ? `${present.length} here` : "empty");
}

export const townInitials = (name: string) => name.slice(0, 2);

/** One frame of a replay → the town as drawn. `previous`: the frame before (where each walk began); none at cycle 1, when
 * every citizen began at the square (TOWN_0's START_PLACE). */
export function townView(replay: Pick<TownReplay, "world" | "label" | "citizens">, frame: TownRecordFrame, layout: TownLayoutView = townViewLayout(replay.world)): TownView {
  const spot = (id: string) => layout.spots.find((row) => row.id === id) ?? null;
  const residents = replay.citizens.map((row) => ({ home: row.home, status: frame.status[row.id] ?? "in_town" }));
  const present = new Map<string, string[]>();
  for (const c of replay.citizens) {
    if ((frame.status[c.id] ?? "in_town") !== "in_town") continue;
    const at = frame.at[c.id];
    present.set(at, [...(present.get(at) ?? []), c.id]);
  }
  const lines = [...frame.lines].sort((a, b) => a.seq - b.seq);
  const figures: TownFigure[] = replay.citizens.map((c) => {
    const status = frame.status[c.id] ?? "in_town";
    const left = status !== "in_town";
    const at = left ? c.home : frame.at[c.id];
    const here = present.get(at) ?? [];
    let point: { x: number; y: number };
    if (at === "street") {
      // on the way (the embodied option): halfway along the walk, between where it set out and where it goes
      const way = frame.ways?.[c.id];
      const a = spot(way?.from ?? "square") ?? spot("square")!, b = spot(way?.to ?? "square") ?? a;
      const k = (present.get("street") ?? []).indexOf(c.id);
      const mid = walkPoint(a, b, 0.5);
      point = { x: Number((mid.x + k * 0.012).toFixed(4)), y: Number(mid.y.toFixed(4)) };
    } else {
      const s = spot(at) ?? spot("square")!;
      point = left ? standAt(s, residents.filter((r) => r.home === c.home).length + 1, 12, false) : standAt(s, here.indexOf(c.id), here.length, s.id === "square");
    }
    const from = (frame.path[c.id] ?? []).slice(0, -1).map((id) => { const s = spot(id) ?? spot("square")!; return { x: s.x, y: s.y }; });
    return {
      id: c.id, name: c.name, initials: c.initials, home: c.home, at, x: point.x, y: point.y, from,
      energy: frame.energy[c.id] ?? 0, credits: frame.credits[c.id] ?? 0, state: left ? "left" : at === "street" ? "on_the_way" : "here",
      lines: lines.filter((row) => row.by === c.id),
    };
  });
  const places: TownPlaceView[] = layout.spots.map((s) => {
    const here = present.get(s.id) ?? [];
    return { id: s.id, name: TOWN_PLACES[s.id], x: s.x, y: s.y, present: here, state: placeState(s.id, frame, here, residents) };
  });
  const light = townLight(frame.cycle);
  return {
    world: replay.world, cycle: frame.cycle, day: light.day, light, region: townRegionState(layout, replay.label),
    places, figures, lines, bank: frame.bank, usd: frame.usd, partial: Boolean(frame.partial),
  };
}
