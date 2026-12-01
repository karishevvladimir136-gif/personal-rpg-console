"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { battlePreview, fightRounds, type Fight } from "@/lib/ui/preview/live2d-battle-fixture";
import { acceptIntent, engineState, parseEngineMessage, type EngineState } from "@/lib/live2d/engine/engine-state";
import { activeEncounter, battleView, hpOf } from "../battle/battle-model";
import s from "./engine.module.css";

// ENGINE_2D_0: the page side of the engine contract. The page builds the battle state from the records (here the
// synthetic fixture), posts it into the Godot iframe as a JSON string, and takes back an intent only when it is one
// of the moves it sent. The intent lands in the action box; nothing is sent to the DM from this preview.

const BUILDS = { godot: "/preview/live2d/engine/build/index.html", summer: "/preview/live2d/engine/summer/index.html" } as const;

export function EnginePreview({ fight, round: initialRound, lang, build, built }: { fight: Fight; round: number; lang: "ru" | "en"; build: keyof typeof BUILDS; built: boolean }) {
  const ru = lang === "ru";
  const [round, setRound] = useState(initialRound);
  const frame = useRef<HTMLIFrameElement>(null);
  const [engine, setEngine] = useState<{ engine: string; renderer: string } | null>(null);
  const [drawn, setDrawn] = useState<{ seq: number; tokens: number; moves: number; layout: { ox: number; oy: number; cell: number; width: number; height: number } } | null>(null);
  const [box, setBox] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const state = useMemo<EngineState | null>(() => {
    const sample = battlePreview(fight, round);
    const encounter = activeEncounter(sample.play);
    if (!encounter) return null;
    const view = battleView(sample.play, sample.snapshot, encounter);
    return engineState({ view, round: encounter.round, seq: (fight === "ford" ? 100 : 200) + round, language: lang, hpOf: (fighter) => hpOf(fighter, sample.snapshot) });
  }, [fight, round, lang]);
  const current = useRef<EngineState | null>(state);
  useEffect(() => { current.current = state; }, [state]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const message = parseEngineMessage(event.data);
      if (!message) return;
      if (message.type === "ready") setEngine({ engine: message.engine, renderer: message.renderer });
      else if (message.type === "drawn") setDrawn(message);
      else if (message.type === "intent") {
        if (!acceptIntent(current.current, message)) { setNote(ru ? "Отклонено: этой клетки нет среди ходов." : "Refused: that cell is not one of the moves."); return; }
        setBox((prior) => (prior ? `${prior}\n${message.text}` : message.text));
        setNote(ru ? `В поле действия: «${message.text}». Ведущий решит.` : `In the action box: “${message.text}”. The DM decides.`);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [ru]);

  useEffect(() => {
    if (!engine) return;
    frame.current?.contentWindow?.postMessage(JSON.stringify({ type: "state", state }), window.location.origin);
  }, [engine, state]);

  const rounds = fightRounds(fight);
  const query = (next: Partial<{ fight: Fight; round: number }>, page: "engine" | "battle" = "engine") => new URLSearchParams({ fight: next.fight ?? fight, round: String(next.round ?? round), lang, ...(page === "engine" && build !== "godot" ? { build } : {}) }).toString();
  return (
    <main className={s.page} data-engine-ready={engine ? "1" : "0"} data-engine-drawn={drawn?.seq ?? ""} data-engine-layout={drawn ? JSON.stringify(drawn.layout) : ""} data-state-seq={state?.seq ?? ""}>
      <header className={s.head}>
        <h1>{ru ? "Карта боя · движок" : "Battle map · engine"}</h1>
        <span className={s.muted}>{engine ? `Godot ${engine.engine} · ${engine.renderer}` : ru ? "движок загружается…" : "the engine is loading…"}</span>
        <nav className={s.nav}>
          <Link href={`/preview/live2d/engine?${query({ fight: "ford", round: 1 })}`} aria-current={fight === "ford" ? "page" : undefined}>{ru ? "Брод" : "Ford"}</Link>
          <Link href={`/preview/live2d/engine?${query({ fight: "lair", round: 1 })}`} aria-current={fight === "lair" ? "page" : undefined}>{ru ? "Логово" : "Lair"}</Link>
          <Link href={`/preview/live2d/battle?${query({}, "battle")}`}>{ru ? "Та же карта на React" : "The same map in React"}</Link>
        </nav>
      </header>
      <div className={s.rounds} role="group" aria-label={ru ? "Раунд" : "Round"}>
        {Array.from({ length: rounds }, (_, index) => index + 1).map((value) => (
          <button key={value} type="button" data-round={value} aria-pressed={value === round} onClick={() => setRound(value)}>{ru ? `Раунд ${value}` : `Round ${value}`}</button>
        ))}
        <span className={s.muted}>{state ? (state.hero ? (ru ? `Ход героя · ${state.moves.length} клеток для хода` : `The hero's turn · ${state.moves.length} cells to move to`) : (ru ? "Не ход героя: клик ничего не пишет" : "Not the hero's turn: a click writes nothing")) : (ru ? "Бой окончен" : "The fight is over")}</span>
      </div>
      {built
        ? <iframe ref={frame} className={s.frame} src={BUILDS[build]} data-build={build} title={ru ? "Карта боя (Godot)" : "Battle map (Godot)"} />
        : <p className={s.missing}>{build === "summer"
          ? (ru ? "Сборки Summer нет (её делает только прогон ENGINE_2D_0, часть B)." : "No Summer build (only the ENGINE_2D_0 run, Part B, makes one).")
          : (ru ? "Сборки движка нет: выполните pnpm engine:export (Godot 4.7.2 рядом с репозиторием)." : "No engine build: run pnpm engine:export (Godot 4.7.2 beside the repo).")}</p>}
      <label className={s.box}>
        <span>{ru ? "Поле действия" : "Action box"}</span>
        <textarea data-action-box value={box} onChange={(event) => setBox(event.target.value)} rows={3} placeholder={ru ? "Клик по подсвеченной клетке впишет сюда ход." : "A click on a lit cell writes the move here."} />
      </label>
      {note && <p className={s.note} role="status">{note}</p>}
    </main>
  );
}
