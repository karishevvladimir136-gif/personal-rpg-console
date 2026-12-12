// TOWN_FILM_1: the towns the films draw, where each replay and painting is served from, and who the citizens were.
// The five weeks and the embodied day are ENGINE_TOWN_0's replays (public/preview/town); TOWN_2's two worlds are this
// stage's adapter's (scripts/town-film/town2.mjs → public/preview/town/film). Part 2's pictures (the 2K repaint, the
// TOWN_2 paintings, the cut-out citizens, the protected place states, the inserts) are listed in the film manifest
// (public/preview/town/film/manifest.json) when they exist; without it the films use ENGINE_TOWN_0's paintings and the
// rings, and a world with no painting is drawn in map mode. Pure.

export type FilmWorld = { id: string; data: string; painting: string | null; model: string; stage: string; label: string };

export const FILM_WORLDS: Record<string, FilmWorld> = {
  "sol-week": { id: "sol-week", data: "/preview/town/sol-week.json", painting: "/preview/town/sol-week-painting.jpg", model: "GPT-6.1 Sol", stage: "TOWN_5", label: "sol-week" },
  "haiku-week": { id: "haiku-week", data: "/preview/town/haiku-week.json", painting: "/preview/town/haiku-week-painting.jpg", model: "Claude Haiku 5.5", stage: "TOWN_11", label: "haiku-week" },
  "opus-week": { id: "opus-week", data: "/preview/town/opus-week.json", painting: "/preview/town/opus-week-painting.jpg", model: "Claude Opus 5.5", stage: "TOWN_11", label: "opus-week" },
  "fable52-week": { id: "fable52-week", data: "/preview/town/fable52-week.json", painting: "/preview/town/fable52-week-painting.jpg", model: "Claude Fable 5.2", stage: "TOWN_11", label: "fable52-week" },
  "deepseek-week": { id: "deepseek-week", data: "/preview/town/deepseek-week.json", painting: "/preview/town/deepseek-week-painting.jpg", model: "DeepSeek V4 Pro", stage: "TOWN_11", label: "deepseek-week" },
  "opus-day-embodied": { id: "opus-day-embodied", data: "/preview/town/opus-day-embodied.json", painting: null, model: "Claude Opus 5.5", stage: "ENGINE_TOWN_0", label: "opus-day-embodied" },
  "sol-hall": { id: "sol-hall", data: "/preview/town/film/sol-hall.json", painting: null, model: "GPT-6.1 Sol", stage: "TOWN_2", label: "sol-hall" },
  "sol-screen": { id: "sol-screen", data: "/preview/town/film/sol-screen.json", painting: null, model: "GPT-6.1 Sol", stage: "TOWN_2", label: "sol-screen" },
};

/** Part 2's pictures, by world and by citizen (paths under /preview/town/film). */
export type FilmManifest = {
  format: "town-film-1/manifest/1";
  /** A painting per world that replaces the default (the 2K repaint, TOWN_2's own); `aspect` = width / height. */
  paintings?: Record<string, { src: string; width: number; height: number; mapMode?: boolean }>;
  /** The painted cut-outs: per citizen id, the two poses (the walk mirrored by flip), each pose's pixel size; the foot point
   * is the picture's bottom middle (the clear margin is trimmed). */
  citizens?: Record<string, { stand: string; walk: string; width: number; height: number; walkWidth?: number; walkHeight?: number }>;
  /** Place states (protected inserts): the world's painting with one place changed, by key («sol-hall:hall:notice»). */
  places?: Record<string, { src: string; width: number; height: number }>;
  /** Illustrations of the imagined, by key. */
  inserts?: Record<string, { src: string; width: number; height: number }>;
  /** The title cards' background. */
  titleBackground?: string;
};

export function worldPainting(world: string, manifest: FilmManifest | null): { src: string; aspect: number | null } | null {
  const own = manifest?.paintings?.[world];
  if (own && !own.mapMode) return { src: own.src, aspect: own.width / own.height };
  if (own?.mapMode) return null;
  const base = FILM_WORLDS[world]?.painting;
  return base ? { src: base, aspect: null } : null;
}

/** The models named on the end card: every family whose citizens the film shows. */
export const modelsOf = (worlds: string[]) => [...new Set(worlds.map((w) => FILM_WORLDS[w]?.model).filter(Boolean))] as string[];
