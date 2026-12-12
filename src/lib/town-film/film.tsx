"use client";

// TOWN_FILM_1 Part 1 item 1: a film at second t. Loads every town the script draws (the replays and their paintings, and
// Part 2's manifest when there is one) before the first frame, then draws the moment `filmAt(script, t)` names: the
// shot's town (or its panels side by side), the camera, the walk, the words, and the cards on top. The renderer
// (scripts/town-film/render.mjs) seeks with `window.__filmSeek(t)` and waits for `main[data-settled]` to name that t.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { TownReplay } from "@/lib/town-view/frame";
import { cardAlpha, citizenId, filmAt, filmSeconds, scriptWorlds, shotCamera, shotPanels, shotSpeakers, type FilmScript } from "./script";
import { FILM_WORLDS, worldPainting, type FilmManifest } from "./worlds";
import { TownFrame } from "./town-frame";
import { FilmCards, type HallObjection } from "./cards";
import s from "./film.module.css";

type Loaded = { replays: Record<string, TownReplay & { hall?: { objections: HallObjection[] } }>; manifest: FilmManifest | null };
const W = 1920, H = 1080;

/** Where each panel goes on the 1920 × 1080 frame: one fills it; two side by side; five as three over two. */
function panelBoxes(count: number): { left: number; top: number; width: number; height: number }[] {
  if (count <= 1) return [{ left: 0, top: 0, width: W, height: H }];
  if (count === 2) return [0, 1].map((i) => ({ left: i * (W / 2), top: 60, width: W / 2, height: 600 }));
  const out = [];
  for (let i = 0; i < count; i++) {
    const row = i < 3 ? 0 : 1, inRow = row === 0 ? Math.min(3, count) : count - 3, col = row === 0 ? i : i - 3;
    const width = 600, height = 338, gap = 24;
    const left = (W - (inRow * width + (inRow - 1) * gap)) / 2 + col * (width + gap);
    out.push({ left, top: 70 + row * (height + 76), width, height });
  }
  return out;
}

export function TownFilm({ script, initialT }: { script: FilmScript; initialT: number }) {
  const [t, setT] = useState(initialT);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [drawnMaps, setDrawnMaps] = useState<Record<string, boolean>>({});
  const worlds = useMemo(() => scriptWorlds(script), [script]);

  useEffect(() => {
    let live = true;
    (async () => {
      const manifest: FilmManifest | null = await fetch("/preview/town/film/manifest.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const replays: Loaded["replays"] = {};
      for (const world of worlds) {
        const source = FILM_WORLDS[world];
        if (!source) throw new Error(`no film world ${world}`);
        const r = await fetch(source.data);
        if (!r.ok) throw new Error(`${world}: HTTP ${r.status}`);
        replays[world] = await r.json();
      }
      // every picture decoded before the first frame, so a seek never waits on the network
      const pictures = new Set<string>();
      for (const world of worlds) { const p = worldPainting(world, manifest); if (p) pictures.add(p.src); }
      for (const row of Object.values(manifest?.citizens ?? {})) { pictures.add(row.stand); pictures.add(row.walk); }
      for (const row of Object.values(manifest?.places ?? {})) pictures.add(row.src);
      for (const row of Object.values(manifest?.inserts ?? {})) pictures.add(row.src);
      for (const shot of script.shots) for (const card of shot.cards ?? []) if (card.image) pictures.add(card.image);
      if (manifest?.titleBackground) pictures.add(manifest.titleBackground);
      await Promise.all([...pictures].map(async (src) => { const img = new Image(); img.src = src; try { await img.decode(); } catch { /* a missing picture falls back */ } }));
      await document.fonts.ready;
      if (live) setLoaded({ replays, manifest });
    })().catch((error) => live && setFailed(String(error)));
    return () => { live = false; };
  }, [worlds, script]);

  const seek = useCallback((value: number) => setT(value), []);
  useEffect(() => { (window as unknown as { __filmSeek?: (v: number) => void }).__filmSeek = seek; }, [seek]);
  const onDrawn = useCallback((world: string, ok: boolean) => setDrawnMaps((old) => (old[world] === ok ? old : { ...old, [world]: ok })), []);

  if (failed) return <main className={s.film}><p className={s.fail}>Film: {failed}</p></main>;
  const moment = filmAt(script, t);
  const { shot } = moment;
  const panels = shotPanels(shot);
  const boxes = panels.length === 1 && shot.box ? [{ left: shot.box[0], top: shot.box[1], width: shot.box[2], height: shot.box[3] }] : panelBoxes(panels.length);
  const manifest = loaded?.manifest ?? null;
  const primary = loaded?.replays[shot.world];
  const activePanel = (shot.cards ?? []).find((card) => typeof card.panel === "number" && cardAlpha(card, shot, moment.local) > 0)?.panel ?? null;
  const push = shot.push ? { share: Math.min(1, moment.local / (shot.pushSeconds ?? Math.min(3, shot.seconds * 0.6))) } : null;

  return (
    <main className={s.film} data-film={script.name} data-t={t.toFixed(4)} data-shot={shot.id} data-ready={loaded ? "yes" : ""} data-settled={loaded ? t.toFixed(4) : ""}
      data-seconds={filmSeconds(script).toFixed(3)} data-maps={JSON.stringify(drawnMaps)}>
      {loaded && !shot.blank && panels.map((panel, i) => {
        const replay = loaded.replays[panel.world];
        const box = boxes[i];
        const compact = panels.length > 2;
        const from = panel.from ?? shot.from, to = panel.to ?? shot.to;
        // a panel with its own cycles runs them on the shot's clock (the same share)
        const own = panel.from !== undefined || panel.to !== undefined ? filmAt({ shots: [{ ...shot, from, to }] }, moment.local) : moment;
        const painting = (panel.mode ?? shot.mode) === "map" ? null : worldPainting(panel.world, manifest);
        const placeState = i === 0 && shot.placeState ? manifest?.places?.[shot.placeState]?.src ?? null : null;
        return (
          <div key={`${shot.id}-${i}`} className={`${s.panel} ${activePanel === null ? "" : activePanel === i ? s.activePanel : s.quietPanel}`} style={box} data-panel={panel.world}>
            <TownFrame replay={replay} world={panel.world} mode={panel.mode ?? shot.mode} painting={painting} placeState={placeState}
              cycle={own.cycle} progress={own.progress} secondsPerCycle={own.secondsPerCycle} reveal={own.reveal}
              camera={i === 0 && panels.length === 1 ? shotCamera(shot) : { kind: "full" }} push={i === 0 ? push : null}
              speakers={panels.length > 1 ? "none" : shotSpeakers(shot)} lines={shot.lines} keep={shot.keep} fromCycle={from}
              excerpt={shot.excerpt} firstSentences={shot.firstSentences} maxLines={shot.maxLines}
              highlight={(shot.highlight ?? []).map(citizenId)} places={shot.places ?? (compact ? "none" : "all")}
              cutouts={painting ? manifest?.citizens ?? null : null} clock={t} width={box.width} height={box.height} compact={compact}
              corner={!compact} label={panels.length > 1 ? panel.world : null} onDrawn={onDrawn} />
          </div>
        );
      })}
      {loaded && !shot.blank && panels.length > 1 && panels.map((panel, i) => (
        <div key={`label-${i}`} className={s.panelLabel} style={{ left: boxes[i].left, width: boxes[i].width, top: boxes[i].top + boxes[i].height + 10 }}>
          {panel.label ?? `${panel.world} · ${FILM_WORLDS[panel.world]?.model ?? ""}`}
        </div>
      ))}
      {loaded && <FilmCards shot={shot} local={moment.local} objections={primary?.hall?.objections ?? null} titleBackground={manifest?.titleBackground ?? null} />}
    </main>
  );
}
