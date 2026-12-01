"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { acceptIntent, parseEngineMessage, stateMessage } from "@/lib/live2d/engine/bridge";
import type { EngineBattleState } from "@/lib/live2d/engine/battle-state";
import s from "./engine.module.css";

// Part C is our own renderer in the page; loaded only on its route.
const GlBattleMap = dynamic(() => import("./gl-battle-map"), { ssr: false });

// ENGINE_2D_0: one host for the three renderers. State in (the page posts the
// battle-state JSON into the engine's iframe — or hands it to our in-page WebGL2
// renderer), intents out (the renderer gives back the words of the legal cell
// clicked; the page takes them only if they are one of the state's legal moves,
// and puts them in the action box). Nothing is sent on.

export type HostedState = { id: string; label: string; state: EngineBattleState };
export type Renderer = "godot" | "summer" | "gl";

export function EnginePreview({ renderer, heading, note, states, initial, frameSrc, missing }: {
  renderer: Renderer; heading: string; note: string; states: HostedState[]; initial: number; frameSrc: string | null; missing: string;
}) {
  const [index, setIndex] = useState(initial);
  const current = states[index].state;
  const frame = useRef<HTMLIFrameElement>(null);
  const currentRef = useRef(current);
  const [ready, setReady] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const [firstDrawMs, setFirstDrawMs] = useState<number | null>(null);
  const [action, setAction] = useState("");
  const [refused, setRefused] = useState(0);

  useEffect(() => { currentRef.current = current; }, [current]);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || !frame.current || event.source !== frame.current.contentWindow) return;
      const message = parseEngineMessage(event.data);
      if (!message) return;
      if (message.type === "ready") setReady(message.renderer);
      else if (message.type === "drawn") { setDrawn(message.key); setFirstDrawMs((value) => value ?? Math.round(performance.now())); }
      else {
        const text = acceptIntent(currentRef.current, message);
        if (text) setAction(text); else setRefused((value) => value + 1);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => {
    if (ready && renderer !== "gl") frame.current?.contentWindow?.postMessage(stateMessage(current), window.location.origin);
  }, [ready, current, renderer]);
  const onGlDrawn = useCallback((key: string) => { setDrawn(key); setFirstDrawMs((value) => value ?? Math.round(performance.now())); }, []);
  const onGlIntent = useCallback((message: { key: string; text: string }) => {
    const text = acceptIntent(currentRef.current, message);
    if (text) setAction(text); else setRefused((value) => value + 1);
  }, []);

  const ru = current.language === "ru";
  return (
    <main className={s.page} data-renderer={renderer} data-ready={ready ?? ""} data-state-key={current.key} data-drawn-key={drawn ?? ""} data-first-draw-ms={firstDrawMs ?? ""}>
      <div className={s.wrap}>
        <header className={s.head}><h1>{heading}</h1><p>{note}</p></header>
        <nav className={s.rounds} aria-label={ru ? "Раунды" : "Rounds"}>
          {states.map((row, i) => <button key={row.id} type="button" data-state={row.id} aria-pressed={i === index} onClick={() => { setIndex(i); setAction(""); }}>{row.label}</button>)}
        </nav>
        <div className={s.stage} data-cols={current.grid.cols} data-rows={current.grid.rows} data-reach={JSON.stringify(current.reach.map((row) => [row.x, row.y, row.intent]))}>
          {renderer === "gl"
            ? <GlBattleMap state={current} onReady={setReady} onDrawn={onGlDrawn} onIntent={onGlIntent} />
            : frameSrc
            ? <iframe ref={frame} className={s.frame} src={frameSrc} title={ru ? "Карта боя" : "Battle map"} />
            : <div className={s.missing}>{missing}</div>}
        </div>
        <div className={s.status}>
          <span>{ru ? "Движок" : "Engine"}: <b>{ready ?? "…"}</b></span>
          <span>{current.title} · {ru ? "раунд" : "round"} {current.round}{current.activeName ? ` · ${ru ? "ходит" : "to act"}: ${current.activeName}` : ""}</span>
          <span>{ru ? "Законных ходов" : "Legal moves"}: <b data-testid="reach-count">{current.reach.length}</b>{current.heroToAct && current.moveLeftFeet !== null ? ` · ${current.moveLeftFeet} ${ru ? "фт" : "ft"}` : ""}</span>
          <span>{drawn === current.key ? (ru ? "перерисовано" : "redrawn") : (ru ? "рисует…" : "drawing…")}</span>
          {refused > 0 && <span>{ru ? "Отклонено намерений" : "Intents refused"}: {refused}</span>}
        </div>
        <div className={s.box}>
          <label htmlFor="action-box">{ru ? "Действие" : "Action"}</label>
          <textarea id="action-box" data-testid="action-box" value={action} onChange={(event) => setAction(event.target.value)} placeholder={ru ? "Клик по подсвеченной клетке впишет сюда ход; ДМ решает." : "A click on a lit cell writes the move here; the DM decides."} />
          <p className={s.note}>{ru ? "Предпросмотр: ничего не отправляется." : "Preview: nothing is sent."}</p>
        </div>
      </div>
    </main>
  );
}
