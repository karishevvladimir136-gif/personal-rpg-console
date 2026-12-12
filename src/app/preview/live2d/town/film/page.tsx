import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { TownFilm } from "@/lib/town-film/film";
import { TownSketch } from "@/lib/town-film/sketch";
import { FILM_WORLDS } from "@/lib/town-film/worlds";
import { checkScript, type FilmScript } from "@/lib/town-film/script";

/** TOWN_FILM_1 Part 1: the town films, frame by frame. Behind LIVE2D_ENGINE_PREVIEW=1.
 * ?script=a|b|c (scripts/town-film/films/<name>.json) &t=<seconds> — the frame at second t; the renderer seeks with
 * window.__filmSeek(t). The town page (?set=town&world=) is untouched.
 * ?sketch=<film world> — that town bare at 320 × 192, the sketch the painter is given (Part 2). */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  if (query.sketch) {
    if (!FILM_WORLDS[query.sketch]) notFound();
    return <TownSketch world={query.sketch} />;
  }
  const name = query.script && /^[a-z0-9-]{1,40}$/.test(query.script) ? query.script : "a";
  let script: FilmScript;
  try {
    script = JSON.parse(await readFile(join(process.cwd(), "scripts", "town-film", "films", `${name}.json`), "utf8"));
  } catch {
    notFound();
  }
  const problems = checkScript(script);
  if (problems.length) return <main style={{ padding: 40, color: "#e8a08a", fontSize: 24 }}>Film script {name}: {problems.join("; ")}</main>;
  const t = query.t && Number.isFinite(Number(query.t)) ? Number(query.t) : 0;
  return <TownFilm script={script} initialT={t} />;
}
