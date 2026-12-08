"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { EngineEffect } from "@/lib/live2d/engine/effects";
import { createSceneRenderer, sceneModel, sceneRect, type SceneRenderer } from "@/lib/live2d-gl/scene-renderer";
import { createRoomRenderer, figureHeight, type FloorProjection, type RoomPerson, type RoomRenderer } from "@/lib/live2d-gl/effects-room";
import { sceneDrawable } from "@/lib/live2d-gl/room-people";
import { linkFallbackNote } from "@/lib/live2d-gl/link-guard";
import { MarkGlyphIcon } from "./gl-battle-glyph";
import s from "./gl-battle-map.module.css";
import own from "./gl-battle-views.module.css";

// EFFECTS_1 Part 3: the fight in the room — the scene renderer draws the place (its painting under our light, variant
// a; unchanged, its own canvas), the room layer over it draws the people as figures at their points of the sheet and
// the same effect records as the grid (effects-room.ts), and a light layer over both brightens what a burst lights.
// The people's names and marks are text over it. The room is a picture here: its clicks are the grid's (the flip).

export default function GlBattleRoom({ scene, people, effects, projection, drawnKey, onReady, onDrawn, effectClock = null, reducedMotion = null, compact = false }: {
  scene: EngineSceneState;
  people: RoomPerson[];
  effects: readonly EngineEffect[];
  projection: FloorProjection;
  /** The key the page waits for (the battle state's): echoed once the room has drawn. */
  drawnKey: string;
  onReady?: (renderer: string) => void;
  onDrawn?: (key: string) => void;
  effectClock?: number | null;
  reducedMotion?: boolean | null;
  compact?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const sceneCanvas = useRef<HTMLCanvasElement>(null), roomCanvas = useRef<HTMLCanvasElement>(null), lightCanvas = useRef<HTMLCanvasElement>(null);
  const renderers = useRef<{ scene: SceneRenderer; room: RoomRenderer } | null>(null);
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // HOTFIX: the scene's program is slow to link on this device (or failed): the fallback frame, until it draws
  const [unlinked, setUnlinked] = useState(false);
  const [facts, setFacts] = useState({ playing: 0, figures: 0, lights: 0, waiting: "", walking: "", begun: 0 });
  const callbacks = useRef({ onReady, onDrawn, drawnKey });
  useEffect(() => { callbacks.current = { onReady, onDrawn, drawnKey }; }, [onReady, onDrawn, drawnKey]);
  // the figures replace the people's hotspot rings: the scene is drawn without them.
  // MERGE_PLAY_2B: a scene with no painting is 3C's (b) scene, which draws its own figures at the sheet's points — the
  // room layer then draws only the effects (and rings) at those figures' points, and the poses the scene has not (a
  // walk, a fall, a lunge, a body on the floor). A painted scene draws no figures of its own (3C's people are its quiet
  // marks), so the room layer draws them there, at the sheet's points.
  const drawn = useMemo(() => {
    const bare = { ...scene, hotspots: scene.hotspots.filter((row) => row.kind !== "person") };
    if (scene.picture) return { place: bare, people, composed: null };
    const keep = sceneDrawable(effects, people);
    const place = { ...bare, people: scene.people.filter((row) => !!row.entityId && keep.has(row.entityId)) };
    const composed = sceneModel(place, "b").composed;
    const at = new Map((composed?.figures ?? []).map((row) => [row.name, row]));
    return { place, composed, people: people.map((row): RoomPerson => {
      const figure = row.ref && keep.has(row.ref) ? at.get(row.name) : undefined;
      return figure && composed ? { ...row, x: (figure.x + 0.5) / composed.cols, y: (figure.y + 1) / composed.rows, sceneFigure: true } : row;
    }) };
  }, [scene, people, effects]);
  const place = drawn.place;
  const aspect = scene.picture ? scene.picture.width / scene.picture.height : 16 / 9;
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setSystemReduced(query.matches);
    read(); query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  const reduced = reducedMotion ?? systemReduced;
  const settings = useRef({ reduced, effectClock });
  useEffect(() => { settings.current = { reduced, effectClock }; renderers.current?.room.setReduced(reduced); renderers.current?.room.setEffectClock(effectClock); }, [reduced, effectClock]);

  useEffect(() => {
    if (!sceneCanvas.current || !roomCanvas.current) return;
    let made: { scene: SceneRenderer; room: RoomRenderer } | null = null;
    try {
      const a = createSceneRenderer(sceneCanvas.current), b = createRoomRenderer(roomCanvas.current, lightCanvas.current);
      made = a && b ? { scene: a, room: b } : null;
    } catch (error) { console.error(error); }
    if (!made) { queueMicrotask(() => setFailed("WebGL2 is not available in this browser.")); return; }
    renderers.current = made;
    made.room.setReduced(settings.current.reduced); made.room.setEffectClock(settings.current.effectClock);
    callbacks.current.onReady?.("webgl2 · room");
    // a machine that draws slowly (software drawing) rests after a slow frame, three times its length (2 s at most),
    // so the page keeps answering — as the battle renderer does — except while a turn's effects play
    let frame = 0, last = 0, acked: string | null = null, seen = "", rest = 40, sceneShown = false, fallback = false;
    const start = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < rest) return;
      last = now;
      const t0 = performance.now();
      const key = made.scene.frame((now - start) / 1000);
      if (key) sceneShown = true;
      const stuck = [made.scene.status(), made.room.status()].some((status) => status === "slow" || status === "failed");
      if (stuck !== fallback) { fallback = stuck; setUnlinked(stuck); }
      const drawn = made.room.frame((now - start) / 1000, sceneShown);
      const took = performance.now() - t0;
      // while a turn's effects wait or play, the next frame is drawn as soon as this one is done
      rest = drawn.active ? 40 : took > 60 ? Math.min(2000, took * 3) : 40;
      if (key && callbacks.current.drawnKey !== acked) { acked = callbacks.current.drawnKey; callbacks.current.onDrawn?.(acked); }
      const said = `${drawn.playing}|${drawn.figures}|${drawn.lights}|${drawn.waitingMarks.join(" ")}|${drawn.walking.join(" ")}|${drawn.begun}`;
      if (said !== seen) { seen = said; setFacts({ playing: drawn.playing, figures: drawn.figures, lights: drawn.lights, waiting: drawn.waitingMarks.join(" "), walking: drawn.walking.join(" "), begun: drawn.begun }); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); made.scene.destroy(); made.room.destroy(); renderers.current = null; };
  }, []);
  useEffect(() => { renderers.current?.scene.setScene(place, "a"); }, [place]);
  useEffect(() => { renderers.current?.room.setPeople(drawn.people, effects, projection, aspect); }, [drawn.people, effects, projection, aspect]);
  useEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight, dpr: window.devicePixelRatio || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  // the painting no finer than its own pixels (software drawing is slow); the room layer at the page's pixels, at most 1.5
  const rect = useMemo(() => {
    if (!size) return null;
    // (b): the scene's own grid, the room layer laid on the same rectangle (one pixel ratio for both)
    if (drawn.composed) { const one = sceneRect(place, "b", drawn.composed, size.w, size.h, Math.min(1.5, size.dpr)); return { scene: one, room: one }; }
    const pictureDpr = Math.max(1, Math.min(size.dpr, ((scene.picture?.width ?? 1344) * 1.05) / Math.max(1, size.w)));
    return { scene: sceneRect(place, "a", null, size.w, size.h, pictureDpr), room: sceneRect(place, "a", null, size.w, size.h, Math.min(1.5, size.dpr)) };
  }, [size, place, scene.picture, drawn.composed]);
  useEffect(() => { if (rect) { renderers.current?.scene.setRect(rect.scene); renderers.current?.room.setRect(rect.room); } }, [rect]);

  // names over the heads, and the marks on record (once their effect has landed)
  const held = new Set(facts.waiting.split(" ").filter(Boolean));
  const css = rect ? { x: rect.room.x / rect.room.dpr, y: rect.room.y / rect.room.dpr, w: rect.room.w / rect.room.dpr, h: rect.room.h / rect.room.dpr } : null;
  const walkers = new Set(facts.walking.split(" ").filter(Boolean));
  const labels = css ? drawn.people.filter((row) => !row.ref || !walkers.has(row.ref)).map((row) => {
    const h = figureHeight(projection, row.y) * css.h, left = css.x + row.x * css.w, foot = css.y + row.y * css.h;
    return { row, left, top: row.down ? foot - h * 0.35 : foot - h - 4, marks: row.marks.filter((glyph) => !held.has(`${row.ref}:${glyph}`)) };
  }) : [];
  const glyphCount = labels.reduce((sum, row) => sum + row.marks.length, 0);
  const ru = scene.language === "ru";
  return (
    <div ref={wrap} className={`${s.wrap} ${own.room}`} data-room-figures={facts.figures} data-room-effects={facts.playing} data-room-begun={facts.begun} data-room-lights={facts.lights} data-room-glyphs={glyphCount}
      data-room-down={people.filter((row) => row.down).length} data-room-scene-figures={drawn.people.filter((row) => row.sceneFigure).length} data-reduced={reduced ? "1" : "0"}>
      <canvas ref={sceneCanvas} className={s.canvas} aria-label={scene.title} />
      <canvas ref={roomCanvas} className={own.layer} aria-hidden="true" />
      <canvas ref={lightCanvas} className={`${own.layer} ${own.light}`} aria-hidden="true" />
      {css && (
        <div className={s.overlay} aria-hidden="true">
          {labels.map(({ row, left, top, marks }) => (
            <span key={row.ref ?? row.name} className={own.who} data-person={row.ref ?? ""} data-down={row.down ? "1" : "0"} style={{ left, top }}>
              {!compact && <b className={s.mark} style={{ position: "static", transform: "none", fontSize: 13 }} title={row.name}>{row.initials}</b>}
              {marks.map((glyph) => <span key={glyph} className={s.glyph} data-glyph={glyph} style={{ position: "static", width: compact ? 12 : 17, height: compact ? 12 : 17 }}><MarkGlyphIcon glyph={glyph} size={compact ? 10 : 15} ru={ru} /></span>)}
            </span>
          ))}
        </div>
      )}
      {failed && <div className={s.failed}>{failed}</div>}
      {!failed && unlinked && <div className={s.failed} data-fallback="link">{linkFallbackNote(ru)}</div>}
    </div>
  );
}
