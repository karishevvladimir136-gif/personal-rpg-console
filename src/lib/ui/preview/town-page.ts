// ENGINE_TOWN_0 Part 1: the town preview's query (`?set=town&world=…`) → the player's props. The worlds are the replay
// files under public/preview/town (scripts/engine-town/replay.mjs); the embodied day joins them after Part 2.
// TOWN_12 Part 4: the weeks played again with distance on, and the pairs (`&pair=<on>,<off>`): each «on» world beside its
// «off» twin, the same cycle on one clock.
import type { TownMode, TownPairLink, TownWorldLink } from "./town-player";

export const TOWN_WORLDS: TownWorldLink[] = [
  { id: "sol-week", label: "sol-week · GPT-6.1 Sol" },
  { id: "haiku-week", label: "haiku-week · Haiku 5.5" },
  { id: "opus-week", label: "opus-week · Opus 5.5" },
  { id: "fable52-week", label: "fable52-week · Fable 5.2" },
  { id: "deepseek-week", label: "deepseek-week · DeepSeek V4 Pro" },
  { id: "opus-day-embodied", label: "opus-day-embodied · Opus 5.5, distance on" },
  { id: "opus-week-on", label: "opus-week-on · Opus 5.5, distance on" },
  { id: "fable52-week-on", label: "fable52-week-on · Fable 5.2, distance on" },
  { id: "haiku-week-on-a", label: "haiku-week-on-a · Haiku 5.5, distance on" },
  { id: "haiku-week-on-b", label: "haiku-week-on-b · Haiku 5.5, distance on, seed b" },
  { id: "haiku-week-off-b", label: "haiku-week-off-b · Haiku 5.5, seed b" },
];

/** TOWN_12's pairs: each «on» world beside its «off» twin (the same citizens, the same week, one rule apart). */
export const TOWN_PAIRS: (TownPairLink & { title: string })[] = [
  { on: "opus-week-on", off: "opus-week", label: "Opus 5.5: on · off", title: "Claude Opus 5.5" },
  { on: "fable52-week-on", off: "fable52-week", label: "Fable 5.2: on · off", title: "Claude Fable 5.2" },
  { on: "haiku-week-on-a", off: "haiku-week", label: "Haiku 5.5, seed a: on · off", title: "Claude Haiku 5.5, seed a" },
  { on: "haiku-week-on-b", off: "haiku-week-off-b", label: "Haiku 5.5, seed b: on · off", title: "Claude Haiku 5.5, seed b" },
];

export function townPreviewProps(query: Record<string, string | undefined>) {
  const world = TOWN_WORLDS.some((row) => row.id === query.world) ? query.world! : "sol-week";
  const mode: TownMode = query.mode === "painting" || query.mode === "sketch" ? query.mode : "map";
  const cycle = query.cycle && /^\d+$/.test(query.cycle) ? Number(query.cycle) : null;
  const speed = query.speed && Number(query.speed) > 0 ? Math.min(8, Number(query.speed)) : 1;
  return { worlds: TOWN_WORLDS, pairs: TOWN_PAIRS, world, initialCycle: cycle, mode, play: query.play === "1", speed, words: query.words === "full" ? "full" as const : "line" as const, capture: query.capture === "1" || query.bare === "1", bare: query.bare === "1" };
}

/** `&pair=<on>,<off>`: two worlds of the list (a pair of the list, or any two), else null. */
export function townPairProps(query: Record<string, string | undefined>) {
  const [on, off] = String(query.pair ?? "").split(",");
  if (!on || !off || !TOWN_WORLDS.some((row) => row.id === on) || !TOWN_WORLDS.some((row) => row.id === off)) return null;
  const base = townPreviewProps(query);
  const known = TOWN_PAIRS.find((row) => row.on === on && row.off === off);
  return { pairs: TOWN_PAIRS, on, off, title: known?.title ?? `${on} · ${off}`, initialCycle: base.initialCycle, mode: base.mode, play: base.play, speed: base.speed, capture: query.capture === "1" };
}
