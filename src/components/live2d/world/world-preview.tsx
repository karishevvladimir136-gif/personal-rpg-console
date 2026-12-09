"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { EngineRegionState } from "@/lib/live2d/engine/region-state";
import type { PublicWorld } from "@/lib/world/sheet-public";
import type { ZoomLevel } from "@/lib/live2d-gl/world-zoom";
import s from "../engine/engine.module.css";

const WorldZoom = dynamic(() => import("./world-zoom"), { ssr: false });

/** WORLD_1 Part 3: the preview's host — the zoom in the middle, the action box under it. A click on a mark writes its
 * travel intent into the box; nothing is sent on. Synthetic records only. */
export function WorldPreview({ world, region, town, language, start }: { world: PublicWorld; region: EngineRegionState | null; town: EngineRegionState | null; language: "ru" | "en"; start: ZoomLevel }) {
  const [action, setAction] = useState("");
  const [level, setLevel] = useState<ZoomLevel>(start);
  const ru = language === "ru";
  return (
    <main className={s.page} data-renderer="gl-world" data-level={level}>
      <div className={s.wrap} style={{ width: "min(100%, 1320px)" }}>
        <header className={s.head}>
          <h1>{ru ? "Мир · край · город — один зум" : "World · region · town — one zoom"}</h1>
          <p>{ru ? "Выдуманный мир по листу мира; колесо, щипок или кнопки приближают. Клик по месту впишет «Идём в…»." : "An invented world from its sheet; the wheel, a pinch or the buttons zoom. A click on a place writes «We go to…»."}</p>
        </header>
        <div className={s.stage} style={{ aspectRatio: "auto", height: "min(70vh, 720px)" }}>
          <WorldZoom world={world} region={region} town={town} language={language} start={start} onIntent={setAction} onLevel={setLevel} />
        </div>
        <div className={s.box}>
          <label htmlFor="action-box">{ru ? "Действие" : "Action"}</label>
          <textarea id="action-box" data-testid="action-box" value={action} onChange={(event) => setAction(event.target.value)} />
          <p className={s.note}>{ru ? "Предпросмотр: ничего не отправляется." : "Preview: nothing is sent."}</p>
        </div>
      </div>
    </main>
  );
}
