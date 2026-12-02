"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { acceptIntent, stateIntents, type EngineState } from "@/lib/live2d/engine/bridge";
import type { EngineSceneState, PlaceKind } from "@/lib/live2d/engine/scene-state";
import type { SceneVariant } from "@/lib/live2d-gl/scene-renderer";
import { composeScene } from "@/lib/live2d-gl/scene-compose";
import { themeOf } from "@/lib/live2d-gl/themes";
import { SceneSound } from "./scene-sound";
import s from "./engine.module.css";

// Our renderer in the page; loaded only on its route.
const GlScene = dynamic(() => import("./gl-scene"), { ssr: false });
const GlRegion = dynamic(() => import("./gl-region"), { ssr: false });

// ENGINE_2D_1: the host of our renderer's scene screen — the states above, the
// canvas in the middle, the ways out and the action box under it. State in (the
// page hands the JSON to the renderer), intents out (the renderer gives back the
// words of what was clicked; the page takes them only if they are one of the
// state's own intents, and puts them in the action box). Nothing is sent on.

export type HostedEngineState = { id: string; label: string; state: EngineState };

export function GlHost({ heading, note, states, initial, variant = "a", links, showAllHotspots = false, pulse, accent }: {
  heading: string; note: string; states: HostedEngineState[]; initial: number; variant?: SceneVariant; links?: { href: string; label: string; current: boolean }[];
  /** MERGE_PLAY_2 a5: the scene's hotspots — every ring and name shown; the keys that pulse once; the dots' accent. */
  showAllHotspots?: boolean; pulse?: readonly string[]; accent?: string;
}) {
  const [index, setIndex] = useState(initial);
  const current = states[index].state;
  const currentRef = useRef(current);
  const [ready, setReady] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const [firstDrawMs, setFirstDrawMs] = useState<number | null>(null);
  const [action, setAction] = useState("");
  const [refused, setRefused] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  // MERGE_PLAY_2 a5: while the action box has focus the scene's dots go quiet
  const [typing, setTyping] = useState(false);
  useEffect(() => { currentRef.current = current; }, [current]);
  const onDrawn = useCallback((key: string) => { setDrawn(key); setFirstDrawMs((value) => value ?? Math.round(performance.now())); }, []);
  const onIntent = useCallback((message: { key: string; text: string }) => {
    const text = acceptIntent(currentRef.current, message);
    if (text) setAction(text); else setRefused((value) => value + 1);
  }, []);

  const ru = current.language === "ru";
  const scene = current.kind === "scene" ? current : null;
  const region = current.kind === "region" ? current : null;
  // Amendment 1: a settlement's map opens from its mark; the breadcrumb leads back. Navigation only — nothing is recorded.
  const open = (scale: "region" | "town", anchorId: string | null) => {
    const at = states.findIndex((row) => row.state.kind === "region" && row.state.scale === scale && row.state.anchorId === anchorId && !row.state.party.route);
    if (at >= 0) { setIndex(at); setAction(""); }
  };
  return (
    <main className={s.page} data-renderer={`gl-${current.kind}${scene ? `-${variant}` : ""}`} data-ready={ready ?? ""} data-state-key={current.key} data-drawn-key={drawn ?? ""} data-first-draw-ms={firstDrawMs ?? ""}>
      <div className={s.wrap}>
        <header className={s.head}><h1>{heading}</h1><p>{note}</p></header>
        {links && <nav className={s.rounds} aria-label={ru ? "Вариант" : "Variant"}>{links.map((row) => <a key={row.href} href={row.href} className={s.link} aria-current={row.current ? "page" : undefined}>{row.label}</a>)}</nav>}
        <nav className={s.rounds} aria-label={ru ? "Состояния" : "States"}>
          {states.map((row, i) => <button key={row.id} type="button" data-state={row.id} aria-pressed={i === index} onClick={() => { setIndex(i); setAction(""); }}>{row.label}</button>)}
        </nav>
        {region && (
          <nav className={s.crumbs} aria-label={ru ? "Уровни карты" : "Map levels"}>
            {region.crumbs.map((row, i) => i < region.crumbs.length - 1
              ? <span key={`${row.scale}-${row.anchorId}`}><button type="button" data-crumb={row.scale} onClick={() => open(row.scale, row.anchorId)}>{row.name}</button> ›</span>
              : <b key={`${row.scale}-${row.anchorId}`}>{row.name}</b>)}
            <span className={s.scale}>{region.scale === "town" ? (ru ? "масштаб города" : "town scale") : (ru ? "масштаб края" : "region scale")}</span>
          </nav>
        )}
        <div className={s.stage} data-intents={stateIntents(current).length}>
          {scene && <GlScene state={scene} variant={variant} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} onHover={setHover} showAllHotspots={showAllHotspots} pulse={pulse} quietFocus={typing} accent={accent} />}
          {region && <GlRegion state={region} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} onOpen={(anchorId) => open("town", anchorId)} />}
        </div>
        <div className={s.status}>
          <span>{ru ? "Рендер" : "Renderer"}: <b>{ready ?? "…"}</b></span>
          <span>{current.title}</span>
          {scene && <SceneFacts scene={scene} variant={variant} />}
          {scene && <SceneSound state={scene} hover={hover} />}
          <span>{ru ? "Кликабельно" : "Clickable"}: <b data-testid="intent-count">{stateIntents(current).length}</b></span>
          <span>{drawn === current.key ? (ru ? "перерисовано" : "redrawn") : (ru ? "рисует…" : "drawing…")}</span>
          {refused > 0 && <span>{ru ? "Отклонено намерений" : "Intents refused"}: {refused}</span>}
        </div>
        {scene && scene.exits.length > 0 && (
          <div className={s.exits}>
            <span>{ru ? "Выходы" : "Ways out"}:</span>
            {scene.exits.map((row) => <button key={row.locationId} type="button" data-exit={row.locationId} onClick={() => onIntent({ key: scene.key, text: row.intent })}>→ {row.name}</button>)}
          </div>
        )}
        <div className={s.box}>
          <label htmlFor="action-box">{ru ? "Действие" : "Action"}</label>
          <textarea id="action-box" data-testid="action-box" value={action} onChange={(event) => setAction(event.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} placeholder={region
            ? (ru ? "Клик по месту впишет сюда «Идём в…»; ДМ решает." : "A click on a place writes «We go to…» here; the DM decides.")
            : (ru ? "Клик по точке впишет сюда намерение; ДМ решает." : "A click on a hotspot writes the intent here; the DM decides.")} />
          <p className={s.note}>{ru ? "Предпросмотр: ничего не отправляется." : "Preview: nothing is sent."}</p>
        </div>
      </div>
    </main>
  );
}

const TOD_RU = { dawn: "рассвет", day: "день", dusk: "сумерки", night: "ночь" } as const;
const WEATHER_RU = { clear: "ясно", overcast: "пасмурно", rain: "дождь", snow: "снег", fog: "туман" } as const;
const KIND_RU: Record<PlaceKind, string> = { mine: "шахта", village: "деревня", town: "город", road: "дорога", ford: "брод", bridge: "мост", inn: "трактир", hall: "зал",
  temple: "храм", market: "рынок", gate: "ворота", tower: "башня", ruin: "руины", cave: "пещера", forest: "лес", camp: "лагерь", farm: "ферма", harbour: "гавань",
  cemetery: "кладбище", dungeon: "подземелье", other: "другое" };

/** What the records say about the scene, in words: kind, time, weather, light; what is not on screen. */
function SceneFacts({ scene, variant }: { scene: EngineSceneState; variant: SceneVariant }) {
  const ru = scene.language === "ru";
  const none = ru ? "не записано" : "not recorded";
  const unplaced = variant === "b" || !scene.picture ? composeScene(scene, themeOf(scene.placeKind)).unplaced : scene.features.filter((row) => row.x === null).map((row) => row.label);
  return (
    <>
      <span data-place-kind={scene.placeKind ?? ""}>{ru ? "Вид места" : "Kind"}: <b>{scene.placeKind ? (ru ? KIND_RU[scene.placeKind] : scene.placeKind) : none}</b></span>
      <span>{ru ? "Время" : "Time"}: <b>{scene.timeOfDay ? (ru ? TOD_RU[scene.timeOfDay] : scene.timeOfDay) : none}</b></span>
      <span>{ru ? "Погода" : "Weather"}: <b>{scene.weather ? (ru ? WEATHER_RU[scene.weather] : scene.weather) : none}</b></span>
      {scene.light && <span>{ru ? "Свет" : "Light"}: {scene.light}</span>}
      {unplaced.length > 0 && <span>{ru ? "Не на экране" : "Not on screen"}: {unplaced.join(", ")}</span>}
    </>
  );
}
