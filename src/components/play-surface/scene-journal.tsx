"use client";

import { BookOpen, Bookmark, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicTurn } from "@/lib/gameplay/contracts";
import type { PlaceToken } from "@/lib/live2d-gl/place-top-down";
import {
  editNote, journalTurns, markTurn, matchingMemories, maxNote, memoryScope, newObservations,
  noteScope, previousVisit, readNotes, rememberFrame, visibleFrames, type Margin, type MemoryFrame,
} from "@/lib/ui/scene-memory";
import type { SurfacePicture } from "./surface-states";
import s from "./play-surface.module.css";
import b from "./memory-book.module.css";

/** A tab can only illustrate turns it witnessed. Reading is independent of the live map,
 * the composer, saved games, campaign pins, and the DM's memory. Remount on activation. */
export function SceneJournal({ campaignId, timeline, epoch, turns, locationId, title, pictureId, pictureOf, tokens, capture, ru }: {
  campaignId: string; timeline?: string; epoch?: number; turns: readonly PublicTurn[]; locationId: string | null; title: string;
  pictureId: string | null; pictureOf: (id: string) => SurfacePicture; tokens: readonly PlaceToken[]; capture: boolean; ru: boolean;
}) {
  const key = memoryScope(campaignId, timeline ?? "", epoch ?? 0);
  const marginKey = noteScope(campaignId, timeline ?? "", epoch ?? 0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [missing, setMissing] = useState("");
  const [places, setPlaces] = useState<MemoryFrame[]>([]);
  const frames = useRef<MemoryFrame[]>([]);
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState(false);
  const [notes, setNotes] = useState<Margin[]>([]);
  const [temporary, setTemporary] = useState(false);
  const rows = useMemo(() => journalTurns(turns), [turns]);
  const latest = rows[0]?.id;
  const initial = useRef(latest);
  const allowed = useMemo(() => new Set(rows.map((t) => t.id)), [rows]);
  const order = useMemo(() => new Map(rows.map((t,i) => [t.id, rows.length - i])), [rows]);

  useEffect(() => {
    if (!capture || !latest || !locationId || !timeline || initial.current === latest) return;
    const frame: MemoryFrame = { id: latest, place: locationId, picture: pictureId, title,
      party: pictureId ? tokens.filter((token) => token.side === "party").map(({ point, initials }) => ({ x: point.x, y: point.y, initials })) : [] };
    if (frames.current.some((row) => row.id === latest)) return;
    try {
      const old = visibleFrames(window.sessionStorage.getItem(key), allowed);
      const known = new Map([...old, ...frames.current].filter((row) => allowed.has(row.id)).map((row) => [row.id, row]));
      frames.current = rememberFrame([...known.values()], frame);
      window.sessionStorage.setItem(key, JSON.stringify(frames.current));
    } catch { frames.current = rememberFrame(frames.current, frame); }
  }, [capture, latest, locationId, key, pictureId, title, tokens, allowed, timeline]);

  function open() {
    if (!latest) return;
    let saved: MemoryFrame[] = [];
    try {
      saved = visibleFrames(window.sessionStorage.getItem(key), allowed);
      if (!temporary) setNotes(readNotes(window.sessionStorage.getItem(marginKey), allowed));
    } catch { setTemporary(true); }
    const known = new Map([...saved, ...frames.current].filter((row) => allowed.has(row.id)).map((row) => [row.id, row]));
    setPlaces([...known.values()]);
    setQuery(""); setOnly(false); setMissing(""); setFocus(latest);
    dialog.current?.showModal();
  }
  function save(next: Margin[]) {
    setNotes(next);
    try {
      window.sessionStorage.setItem(marginKey, JSON.stringify(next));
      setTemporary(false);
    } catch { setTemporary(true); }
  }
  const results = useMemo(() => focus ? matchingMemories(rows, places, notes, query, only) : [], [focus, rows, places, notes, query, only]);
  const margins = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);
  // Editing the note that matched a search must never switch the editor under a moving caret.
  const current = focus ? rows.find((row) => row.id === focus) : undefined;
  const margin = current && margins.get(current.id);
  const memory = places.find((row) => row.id === current?.id);
  const picture = memory?.picture;
  const previous = current && memory ? previousVisit(rows, places, current.id) : null;
  const noticed = current && previous ? newObservations(current, previous) : [];
  const name = ru ? "Воспоминания" : "Memories";
  const search = ru ? "Имя, место, фраза…" : "Name, place, phrase…";
  const turn = ru ? "Ход" : "Turn";
  const savedOnly = ru ? "С пометками" : "Annotated";
  function find(q: string, annotated: boolean) {
    const next = matchingMemories(rows, places, notes, q, annotated);
    setQuery(q); setOnly(annotated); setFocus(next[0]?.id ?? "");
  }
  return <>
    <button className={s.viewToggle} type="button" disabled={!latest} title={name} aria-label={name} onClick={open}>
      <BookOpen size={17} /><span>{name}</span>
    </button>
    <dialog ref={dialog} aria-label={name} className={s.memories + " " + b.book} onClose={() => setFocus(null)}>
      <div className={s.memoryHead}><strong>{name}</strong>
        <button className={s.viewToggle} type="button" onClick={() => dialog.current?.close()}>{ru ? "К игре" : "Return"} <X size={16}/></button>
      </div>
      <div className={b.finder}>
        <label><Search size={16} aria-hidden /><input type="search" maxLength={160} value={query} aria-label={search}
          placeholder={search} onChange={(e) => find(e.target.value, only)} /></label>
        <button type="button" aria-pressed={only} onClick={() => find(query,!only)}>{savedOnly}</button>
      </div>
      {!results.length && !current ? <div className={b.empty} role="status">
        {only && !query ? (ru ? "Отметь ход закладкой или запиши свою версию." : "Bookmark a turn or write your own theory.") :
          (ru ? "В этих записях совпадений нет." : "No matches in these entries.")}
        <button type="button" onClick={() => find("",false)}>{ru ? "Все ходы" : "All turns"}</button>
      </div> : <div className={s.memoryBody + " " + b.pages}>
        <nav aria-label={name}>{results.map((row) => <button key={row.id} type="button" aria-pressed={row.id === current?.id}
          onClick={() => setFocus(row.id)}>
          <small>{margins.has(row.id) && <Bookmark size={12} fill="currentColor" />} {turn} {order.get(row.id)}</small>
          <span>{row.narration?.slice(0, 110)}</span>
        </button>)}</nav>
        {current && <article key={current.id}>
          <header className={b.heading}><strong>{turn} {order.get(current.id)}{memory && " · " + memory.title}</strong>
            <button type="button" aria-pressed={!!margin?.marked} onClick={() => save(markTurn(notes,current.id))}>
              <Bookmark size={15} fill={margin?.marked ? "currentColor" : "none"}/>{ru ? "Закладка" : "Bookmark"}
            </button>
          </header>
          {memory && picture && missing !== picture && <div className={s.memoryFrame}>
            {/* eslint-disable-next-line @next/next/no-img-element -- immutable asset id through the authenticated campaign route */}
            <img alt={memory.title} src={pictureOf(picture).url} onError={() => setMissing(picture)} />
            {memory.party.map((p, i) => <span key={i} style={{ left: p.x * 100 + "%", top: p.y * 100 + "%" }}>{p.initials}</span>)}
          </div>}
          {current.input && <p className={s.memoryAction}>{current.input}</p>}
          <p>{current.narration}</p>
          {previous && <details className={s.pastVisit}>
            <summary>{ru ? "В прошлый раз здесь" : "Last time here"}</summary>
            <p>{previous.narration}</p>
            {noticed.length > 0 && <p><strong>{ru ? "Теперь заметно" : "Now in view"}</strong> · {noticed.join(" · ")}</p>}
            <button type="button" onClick={() => { setQuery(""); setOnly(false); setFocus(previous.id); }}>{ru ? "Открыть прошлый ход" : "Visit that turn"}</button>
          </details>}
          <div className={b.note}>
            <label>{ru ? "Моя версия" : "My theory"}
              <textarea rows={2} maxLength={maxNote} value={margin?.text ?? ""} onChange={(e) => save(editNote(notes,current.id,e.target.value))}
                placeholder={ru ? "Что я хочу проверить?" : "What do I want to check?"} />
            </label>
            <small role={temporary ? "alert" : undefined}>{temporary
              ? (ru ? "Сохранить не удалось. Скопируй записи перед выходом." : "Storage unavailable. Copy notes before leaving.")
              : (ru ? "Только в этой вкладке до смены ветки или загрузки. Мастер не читает." : "This tab only, until a restore or branch change. Hidden from the DM.")}</small>
          </div>
        </article>}
      </div>}
    </dialog>
  </>;
}
