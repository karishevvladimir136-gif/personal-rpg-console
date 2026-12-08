"use client";

// DUNGEON_1 Part 1: the dungeon level on the Map tab — as far as the torch reaches. A click (or a drag of the leader's
// token) on a floor cell the party knows writes the walk into the action box; a door, a stair or a thing writes its own
// words. The DM narrates; the records move the party. Levels the party has left are shown as remembered, read only.
import { useEffect, useMemo, useRef, useState } from "react";
import type { DungeonLevelsView, DungeonView } from "@/lib/live2d/dungeon/view";
import { viewWalkable, walkIntent } from "@/lib/live2d/dungeon/view";
import { gridPath } from "@/lib/live2d/engine/walk";
import { cellAt, drawDungeon, frameFor, type DungeonFrame } from "./draw";

type Props = {
  levels: DungeonLevelsView;
  /** Writes the words into the action box (the surface's own `write`). */
  onDraft: (text: string) => void;
  onReady?: (key: string) => void;
  onDrawn?: (key: string) => void;
  /** The painting of the level on screen, cut to the known cells (Part 3); absent: ink. */
  paintingUrl?: (view: DungeonView) => string | null;
  /** The level tab open at first (a remembered level by its location id); absent: the level the party is on. */
  initialLevel?: string | null;
};

export default function DungeonMap({ levels, onDraft, onReady, onDrawn, paintingUrl, initialLevel = null }: Props) {
  const [chosen, setChosen] = useState<string | null>(initialLevel);
  const shown = levels.levels.find((row) => row.locationId === chosen)?.view ?? levels.here ?? levels.levels.at(-1)?.view ?? null;
  const live = !!shown && shown.locationId === levels.here?.locationId;
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 640, height: 480 });
  const [hover, setHover] = useState<[number, number] | null>(null);
  const [dragging, setDragging] = useState(false);
  const [painting, setPainting] = useState<HTMLImageElement | null>(null);
  const language = shown?.language ?? "en";
  const ru = language === "ru";

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.max(200, entry.contentRect.width), height: Math.max(160, entry.contentRect.height) }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const url = shown && paintingUrl ? paintingUrl(shown) : null;
  useEffect(() => {
    if (!url) { queueMicrotask(() => setPainting(null)); return; }
    const image = new Image();
    image.onload = () => setPainting(image);
    image.onerror = () => setPainting(null);
    image.src = url;
  }, [url]);
  const frame: DungeonFrame | null = useMemo(() => (shown ? frameFor(shown, size.width, size.height) : null), [shown, size]);
  const walkable = useMemo(() => (shown ? viewWalkable(shown) : null), [shown]);
  const leader = shown?.party[0] ?? null;
  const path = useMemo(() => {
    if (!live || !hover || !leader || !walkable || !shown || !walkable(hover[0], hover[1])) return null;
    const found = gridPath(shown.grid, (x, y) => !walkable(x, y) && !(x === leader.x && y === leader.y), { x: leader.x, y: leader.y }, { x: hover[0], y: hover[1] });
    return found ? found.map((row) => [row.x, row.y] as [number, number]) : null;
  }, [live, hover, leader, walkable, shown]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !shown || !frame) return;
    const ratio = window.devicePixelRatio || 1;
    element.width = Math.round(size.width * ratio);
    element.height = Math.round(size.height * ratio);
    const ctx = element.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawDungeon(ctx, shown, frame, { painting, hover, path });
    onReady?.(shown.key);
    onDrawn?.(shown.key);
  }, [shown, frame, size, painting, hover, path, onReady, onDrawn]);

  if (!shown || !frame) return null;
  const intentAt = (cell: [number, number]): string | null => {
    if (!live) return null;
    const door = shown.doors.find((row) => row.x === cell[0] && row.y === cell[1]);
    if (door) return door.intent;
    const exit = shown.exits.find((row) => row.x === cell[0] && row.y === cell[1]);
    if (exit) return exit.intent;
    const thing = shown.things.find((row) => row.x === cell[0] && row.y === cell[1]);
    if (thing) return thing.intent;
    if (leader && cell[0] === leader.x && cell[1] === leader.y) return null;
    if (walkable?.(cell[0], cell[1])) {
      const steps = gridPath(shown.grid, (x, y) => !walkable(x, y) && !(x === leader?.x && y === leader?.y), { x: leader?.x ?? cell[0], y: leader?.y ?? cell[1] }, { x: cell[0], y: cell[1] });
      return steps ? walkIntent(cell, (steps.length - 1) * shown.grid.feetPerCell, language) : null;
    }
    return null;
  };
  const point = (event: React.PointerEvent) => {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return cellAt(shown, frame, event.clientX - rect.left, event.clientY - rect.top);
  };
  return (
    <div ref={box} data-testid="dungeon-map" data-level={shown.locationId} data-key={shown.key} data-live={live ? "1" : "0"}
      style={{ position: "absolute", inset: 0, background: "#0b0a09", touchAction: "none" }}>
      <canvas ref={canvas} style={{ width: size.width, height: size.height, display: "block", cursor: dragging ? "grabbing" : "pointer" }}
        aria-label={ru ? `Подземелье: ${shown.title}` : `Dungeon: ${shown.title}`}
        onPointerMove={(event) => setHover(point(event))}
        onPointerLeave={() => { setHover(null); setDragging(false); }}
        onPointerDown={(event) => { const cell = point(event); if (live && cell && leader && cell[0] === leader.x && cell[1] === leader.y) setDragging(true); }}
        onPointerUp={(event) => { const cell = point(event); setDragging(false); if (!cell) return; const text = intentAt(cell); if (text) onDraft(text); }} />
      <div style={{ position: "absolute", left: 10, top: 8, display: "flex", gap: 6, alignItems: "center", font: "12px system-ui, sans-serif", color: "#d9ccb4" }}>
        {levels.levels.map((row) => (
          <button key={row.locationId} type="button" data-dungeon-level={row.depth} aria-pressed={row.view === shown}
            onClick={() => setChosen(row.locationId)}
            style={{ background: row.view === shown ? "#3a3026" : "#1c1915", color: "inherit", border: "1px solid #4a3f33", borderRadius: 4, padding: "2px 8px", cursor: "pointer" }}>
            {(ru ? "Уровень " : "Level ") + row.depth}{row.locationId === levels.here?.locationId ? " •" : ""}
          </button>
        ))}
        <span data-testid="dungeon-counts" style={{ opacity: 0.8 }}>
          {shown.title} · {ru ? "видно" : "seen"} {shown.counts.seen} · {ru ? "в памяти" : "remembered"} {shown.counts.remembered}
        </span>
      </div>
    </div>
  );
}
