"use client";

import { BookOpen, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PublicTurn } from "@/lib/gameplay/contracts";
import type { PlaceToken } from "@/lib/live2d-gl/place-top-down";
import { memoryScope, newObservations, previousVisit, rememberFrame, visibleFrames, type MemoryFrame } from "@/lib/ui/scene-memory";
import type { SurfacePicture } from "./surface-states";
import s from "./play-surface.module.css";

/** The journal reads committed public narration. A snapshot can only illustrate a turn the tab witnessed.
 * Browsing never switches the live map, restores a save, requests a painting or mounts a second composer. */
export function SceneJournal({ campaignId, timeline, epoch, turns, locationId, title, pictureId, pictureOf, tokens, capture, ru }: {
  campaignId: string; timeline?: string; epoch?: number; turns: readonly PublicTurn[]; locationId: string | null; title: string;
  pictureId: string | null; pictureOf: (id: string) => SurfacePicture; tokens: readonly PlaceToken[]; capture: boolean; ru: boolean;
}) {
  const key = memoryScope(campaignId, timeline ?? "", epoch ?? 0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [missing, setMissing] = useState("");
  const [places, setPlaces] = useState<MemoryFrame[]>([]);
  const frames = useRef<MemoryFrame[]>([]);
  const rows = turns.filter((row) => row.status === "committed" && row.mode === "game" && row.narration?.trim()).reverse();
  const latest = rows[0]?.id;
  const initial = useRef(latest);
  const read = () => {
    const allowed = new Set(rows.map((row) => row.id));
    try { return visibleFrames(window.sessionStorage.getItem(key), allowed); }
    catch { return []; }
  };
  useEffect(() => {
    if (!capture || !latest || !locationId || !pictureId || !timeline || initial.current === latest) return;
    const frame: MemoryFrame = { id: latest, place: locationId, picture: pictureId, title,
      party: tokens.filter((token) => token.side === "party").map(({ point, initials }) => ({ x: point.x, y: point.y, initials })) };
    if (frames.current.some((row) => row.id === latest)) return;
    try {
      const old = window.sessionStorage.getItem(key);
      const ids = new Set(turns.filter((t) => t.mode === "game" && t.status === "committed").map((t) => t.id));
      frames.current = rememberFrame(visibleFrames(old, ids), frame);
      window.sessionStorage.setItem(key, JSON.stringify(frames.current));
    } catch { frames.current = rememberFrame(frames.current, frame); }
  }, [capture, latest, locationId, key, pictureId, title, tokens, turns, timeline]);
  const current = rows.find((row) => row.id === focus) ?? rows[0];
  const memory = places.find((row) => row.id === current?.id);
  const previous = current && memory ? previousVisit(rows, places, current.id) : null;
  const noticed = current && previous ? newObservations(current, previous) : [];
  const name = ru ? "Воспоминания" : "Memories";
  return <>
    <button className={s.viewToggle} type="button" disabled={!latest} title={name} aria-label={name} onClick={() => {
      const saved = read();
      const liveIds = new Set(rows.map((row) => row.id));
      const known = new Map([...saved, ...frames.current].filter((row) => liveIds.has(row.id)).map((row) => [row.id, row]));
      setPlaces([...known.values()]);
      setFocus(latest); setMissing(""); dialog.current?.showModal();
    }}><BookOpen size={17} /><span>{name}</span></button>
    <dialog ref={dialog} aria-label={name} className={s.memories} onClose={() => setFocus(null)}>
      <div className={s.memoryHead}><strong>{name}</strong>
        <button className={s.viewToggle} type="button" onClick={() => dialog.current?.close()}>{ru ? "К игре" : "Return"} <X size={16}/></button>
      </div>
      <div className={s.memoryBody}>
        <nav aria-label={name}>{rows.map((row, index) => <button key={row.id} type="button" aria-pressed={row.id === current?.id}
          onClick={() => setFocus(row.id)}>{rows.length - index} · {row.narration?.slice(0, 82)}</button>)}</nav>
        <article key={current?.id}>
          {memory && <h3>{memory.title}</h3>}
          {memory && missing !== memory.picture && <div className={s.memoryFrame}>
            {/* eslint-disable-next-line @next/next/no-img-element -- immutable asset id through the authenticated campaign route */}
            <img alt={memory.title} src={pictureOf(memory.picture).url} onError={() => setMissing(memory.picture)} />
            {memory.party.map((p, i) => <span key={i} style={{ left: p.x * 100 + "%", top: p.y * 100 + "%" }}>{p.initials}</span>)}
          </div>}
          {previous && <details className={s.pastVisit}>
            <summary>{ru ? "В прошлый раз здесь" : "Last time here"}</summary>
            <p>{previous.narration}</p>
            {noticed.length > 0 && <p><strong>{ru ? "Теперь заметно" : "Now in view"}</strong> · {noticed.join(" · ")}</p>}
            <button type="button" onClick={() => setFocus(previous.id)}>{ru ? "Открыть прошлый ход" : "Visit that turn"}</button>
          </details>}
          {current?.input && <p className={s.memoryAction}>{current.input}</p>}
          <p>{current?.narration}</p>
        </article>
      </div>
    </dialog>
  </>;
}
