// ENGINE_TOWN_0 Part 1: the town preview's query (`?set=town&world=…`) → the player's props. The worlds are the replay
// files under public/preview/town (scripts/engine-town/replay.mjs); the embodied day joins them after Part 2.
import type { TownMode, TownWorldLink } from "./town-player";

export const TOWN_WORLDS: TownWorldLink[] = [
  { id: "sol-week", label: "sol-week · GPT-6.1 Sol" },
  { id: "haiku-week", label: "haiku-week · Haiku 5.5" },
  { id: "opus-week", label: "opus-week · Opus 5.5" },
  { id: "fable52-week", label: "fable52-week · Fable 5.2" },
  { id: "deepseek-week", label: "deepseek-week · DeepSeek V4 Pro" },
  { id: "opus-day-embodied", label: "opus-day-embodied · Opus 5.5, distance on" },
];

export function townPreviewProps(query: Record<string, string | undefined>) {
  const world = TOWN_WORLDS.some((row) => row.id === query.world) ? query.world! : "sol-week";
  const mode: TownMode = query.mode === "painting" || query.mode === "sketch" ? query.mode : "map";
  const cycle = query.cycle && /^\d+$/.test(query.cycle) ? Number(query.cycle) : null;
  const speed = query.speed && Number(query.speed) > 0 ? Math.min(8, Number(query.speed)) : 1;
  return { worlds: TOWN_WORLDS, world, initialCycle: cycle, mode, play: query.play === "1", speed, words: query.words === "full" ? "full" as const : "line" as const, capture: query.capture === "1" || query.bare === "1", bare: query.bare === "1" };
}
