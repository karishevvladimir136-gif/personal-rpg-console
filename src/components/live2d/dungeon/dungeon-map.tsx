"use client";

// The party's public view. All actions are drafts. Panning, switching levels or skipping a
// confirmed walk never sends another action to the engine.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DungeonLevelsView, DungeonView } from "@/lib/live2d/dungeon/view";
import { viewWalkable, walkIntent } from "@/lib/live2d/dungeon/view";
import { gridPath } from "@/lib/live2d/engine/walk";
import { cellAt, drawDungeon, type DungeonFrame } from "./draw";
import { cameraFrame, followCamera, inspectCell, panCamera, pictureKey, type Camera } from "./camera";
import { sampleWalk, walkFrames } from "./trail";
import s from "./dungeon-map.module.css";

type Props = {
  levels: DungeonLevelsView;
  onDraft: (text: string) => void;
  onReady?: (key: string) => void;
  onDrawn?: (key: string) => void;
  paintingUrl?: (view: DungeonView) => string | null;
  initialLevel?: string | null;
};

type Cell = [number, number];
type Gesture = { pointer: number; x: number; y: number; frame: DungeonFrame; leader: boolean; moved: boolean; key: string };

function usePainting(view: DungeonView, url: string | null) {
  const key = pictureKey(view, url);
  const [loaded, setLoaded] = useState<{ key: string; image: HTMLImageElement } | null>(null);
  useEffect(() => {
    if (!key || !url) return;
    let current = true;
    const image = new Image();
    image.onload = () => { if (current) setLoaded({ key, image }); };
    image.src = url;
    return () => { current = false; image.onload = null; };
  }, [key, url]);
  return loaded?.key === key ? loaded.image : null;
}

function useWalk(view: DungeonView) {
  const [rest, setRest] = useState(view);
  const [progress, setProgress] = useState({ key: view.key, value: 0 });
  const frames = useMemo(() => walkFrames(rest, view), [rest, view]);
  useEffect(() => {
    if (rest.key === view.key) return;
    let start: number | undefined;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tick = (time: number) => {
      if (!frames || reduced.matches || document.hidden) { setRest(view); return; }
      start ??= time;
      const value = (time - start) / Math.min(2400, 180 * (frames.length - 1));
      if (value >= 1) setRest(view);
      else {
        setProgress({ key: view.key, value });
        request = requestAnimationFrame(tick);
      }
    };
    let request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [view, rest, frames]);
  const value = progress.key === view.key ? progress.value : 0;
  return { drawn: frames ? sampleWalk(frames, value) : view, playing: !!frames, skip: () => setRest(view) };
}

export default function DungeonMap(props: Props) {
  // A remembered floor is a choice for this visit. Follow the party on both descent and return.
  return <FloorPicker key={props.levels.here?.locationId} {...props} />;
}

function FloorPicker(props: Props) {
  const { levels, initialLevel = null } = props;
  const [preferred, choose] = useState(initialLevel);
  const shown = levels.levels.find((row) => row.locationId === preferred)?.view ?? levels.here ?? levels.levels.at(-1)?.view;
  if (!shown) return null;
  const live = shown.locationId === levels.here?.locationId;
  return <Board key={shown.locationId + (live ? "-live" : "-memory")} {...props} shown={shown} live={live}
    choose={choose} />;
}

function Board({ levels, shown, live, choose, paintingUrl, onDraft, onReady, onDrawn }: Props & {
  shown: DungeonView; live: boolean; choose: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [size, setSize] = useState({ width: 640, height: 480 });
  const [hovered, setHovered] = useState<{ key: string; cell: Cell } | null>(null);
  const [manual, setManual] = useState<Camera | "overview" | null>(null);
  const [dragging, setDragging] = useState(false);
  const ru = shown.language === "ru";
  const painting = usePainting(shown, paintingUrl?.(shown) ?? null);
  const { drawn, playing, skip } = useWalk(shown);
  const leader = shown.party[0];
  const hover = !playing && hovered?.key === shown.key ? hovered.cell : null;
  const frame = cameraFrame(drawn, size, manual ?? followCamera(drawn, size));
  const walkable = useMemo(() => viewWalkable(shown), [shown]);
  const pathTo = (cell: Cell | null): Cell[] | null => {
    if (!live || !cell || !leader || !walkable(cell[0], cell[1])) return null;
    const steps = gridPath(shown.grid, (x, y) => !walkable(x, y) && !(x === leader.x && y === leader.y),
      { x: leader.x, y: leader.y }, { x: cell[0], y: cell[1] });
    return steps ? steps.map(({ x, y }) => [x, y]) : null;
  };
  const subject = hover && inspectCell(shown, ...hover);
  const path = subject ? null : pathTo(hover);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const rect = entry.contentRect;
      if (rect.width && rect.height) setSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(size.width * ratio), height = Math.round(size.height * ratio);
    if (element.width !== width || element.height !== height) {
      element.width = width;
      element.height = height;
    }
    const ctx = element.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawDungeon(ctx, drawn, frame, { painting, hover, path });
  }, [drawn, frame, size, painting, hover, path]);
  useEffect(() => {
    if (playing) return;
    onReady?.(shown.key);
    onDrawn?.(shown.key);
  }, [playing, shown.key, painting, onReady, onDrawn]);

  function zoom(factor: number) {
    const camera = panCamera(frame, 0, 0);
    setManual({ ...camera, cell: camera.cell * factor });
    setHovered(null);
  }
  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return cellAt(shown, frame, event.clientX - rect.left, event.clientY - rect.top);
  }
  function release() {
    gesture.current = null;
    setDragging(false);
    setHovered(null);
  }
  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    const held = gesture.current;
    if (playing || (held && held.pointer !== event.pointerId)) return;
    if (held) {
      const dx = event.clientX - held.x, dy = event.clientY - held.y;
      if (Math.hypot(dx, dy) > 5) held.moved = true;
      if (held.moved && !held.leader) {
        setHovered(null);
        setManual(panCamera(held.frame, dx, dy));
        return;
      }
    }
    const cell = point(event);
    if (!cell) setHovered(null);
    else if (hover?.[0] !== cell[0] || hover[1] !== cell[1]) setHovered({ key: shown.key, cell });
  }
  function up(event: React.PointerEvent<HTMLCanvasElement>) {
    const held = gesture.current;
    if (held?.pointer !== event.pointerId) return;
    const cell = point(event);
    const moved = held.moved || Math.hypot(event.clientX - held.x, event.clientY - held.y) > 5;
    const rect = event.currentTarget.getBoundingClientRect();
    release();
    if (event.clientX < rect.left || event.clientY < rect.top || event.clientX >= rect.right || event.clientY >= rect.bottom ||
      !live || !cell || playing || held.key !== shown.key || (moved && !held.leader)) return;
    const item = inspectCell(shown, ...cell);
    if (item) {
      if (item.intent) onDraft(item.intent);
      return;
    }
    const steps = pathTo(cell);
    if (steps && steps.length > 1) onDraft(walkIntent(cell, (steps.length - 1) * shown.grid.feetPerCell, shown.language));
  }
  const hint = !live ? (ru ? "В памяти" : "Remembered") : playing ? (ru ? "В пути" : "Walking")
    : subject?.label ?? (path && path.length > 1 ? (path.length - 1) * shown.grid.feetPerCell + (ru ? " фт" : " ft")
      : shown.lastWalk?.stop === "foes" && shown.foes.length ? (ru ? "В поле зрения" : "In sight") + " · " + shown.foes[0].name
      : (ru ? "Видно " : "Seen ") + shown.counts.seen + (ru ? " · В памяти " : " · Remembered ") + shown.counts.remembered);

  return (
    <div className={s.board} data-testid="dungeon-map" data-level={shown.locationId} data-key={shown.key} data-live={live ? "1" : "0"}
      data-camera={manual === "overview" || (!live && !manual) ? "overview" : manual ? "manual" : "follow"}>
      <div className={s.header}>
        <div className={s.floors}>
          {levels.levels.map((row) => (
            <button key={row.locationId} type="button" data-dungeon-level={row.depth} aria-pressed={row.locationId === shown.locationId}
              title={row.title} onClick={() => choose(row.locationId)}>
              {(ru ? "Уровень " : "Level ") + row.depth}{row.locationId === levels.here?.locationId ? " •" : ""}
            </button>
          ))}
        </div>
        <span className={s.title}>{shown.title}</span>
      </div>
      <div ref={box} className={s.viewport}>
        <canvas ref={canvas} tabIndex={0} style={{ cursor: dragging ? "grabbing" : hover && live ? "pointer" : "grab" }}
          aria-label={ru ? `Подземелье. ${shown.title}. Стрелки сдвигают карту, пробел открывает обзор.`
            : `Dungeon. ${shown.title}. Use arrows to pan or Space for an overview.`}
          onKeyDown={(event) => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            const shift: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] };
            const delta = shift[event.key];
            if (delta) setManual(panCamera(frame, frame.cell * delta[0], frame.cell * delta[1]));
            else if (event.key === " ") setManual(manual === "overview" ? null : "overview");
            else if (event.key === "+" || event.key === "=") zoom(1.25);
            else if (event.key === "-") zoom(0.8);
            else if (event.key === "Escape") { skip(); setManual(null); }
            else return;
            setHovered(null);
            event.stopPropagation();
            event.preventDefault();
          }}
          onPointerMove={move} onPointerLeave={() => { if (!gesture.current) setHovered(null); }}
          onPointerDown={(event) => {
            if (playing || !event.isPrimary || event.button !== 0) return;
            const cell = point(event);
            const isLeader = live && !!cell && !!leader && cell[0] === leader.x && cell[1] === leader.y;
            gesture.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, frame, leader: isLeader, key: shown.key, moved: false };
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragging(true);
          }}
          onPointerUp={up} onPointerCancel={release} onLostPointerCapture={release} />
        <span data-testid="dungeon-counts" className={s.readout}>{hint}</span>
      </div>
      <div className={s.controls}>
        {playing && <button type="button" onClick={skip}>{ru ? "Пропустить" : "Skip"}</button>}
        {live && <button type="button" aria-pressed={manual === null} onClick={() => setManual(null)}>{ru ? "Отряд" : "Party"}</button>}
        <button type="button" aria-pressed={manual === "overview" || (!live && !manual)} onClick={() => setManual("overview")}>{ru ? "Обзор" : "Overview"}</button>
        <button type="button" aria-label={ru ? "Отдалить" : "Zoom out"} onClick={() => zoom(0.8)}>−</button>
        <button type="button" aria-label={ru ? "Приблизить" : "Zoom in"} onClick={() => zoom(1.25)}>+</button>
      </div>
    </div>
  );
}
