"use client";

import { createContext, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import s from "./world-zoom.module.css";

// Only the current place, from the public board. The synthetic atlas and travel previews
// need no scene provider. Looking here never requests a drawing or creates a turn.
export const PartyScene = createContext<EngineSceneState | null>(null);
const GlScene = dynamic(() => import("../engine/gl-scene"), { ssr: false });
const ignore = () => {};

export function PlaceLayer({ scene, origin, back, close, onIntent }: {
  scene: EngineSceneState;
  origin: { left: number; top: number };
  back: string;
  close: () => void;
  onIntent: (text: string) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const leave = useRef<HTMLButtonElement>(null);
  const ru = scene.language === "ru";
  useEffect(() => {
    leave.current?.focus({ preventScroll: true });
  }, []);
  const exit = () => {
    const pane = wrap.current;
    if (!pane?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { close(); return; }
    const move = pane.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.19)" }],
      { duration: 220, easing: "ease-in", fill: "forwards" });
    move.onfinish = () => { if (wrap.current === pane) close(); };
  };
  return (
    <div ref={wrap} className={s.place} role="region" aria-label={scene.title}
      style={{ transformOrigin: `${origin.left}px ${origin.top}px` }}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); exit(); } }}>
      <GlScene state={scene} variant={scene.picture ? "a" : "b"} onReady={ignore} onDrawn={ignore}
        onIntent={(message) => { if (message.key === scene.key) onIntent(message.text); }} />
      <div className={s.placeNav}>
        <button type="button" ref={leave} onClick={exit} aria-label={ru ? `Вернуться на карту. ${back}` : `Return to map. ${back}`}>← {back}</button>
        <span>{scene.title}</span>
      </div>
    </div>
  );
}
