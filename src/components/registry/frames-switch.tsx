"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { PlaySnapshot } from "@/lib/gameplay/contracts";
import { Image as ImageIcon } from "lucide-react";
import { frameStatusText, openingBatchPlan, openingBatchProgress, openingBatchQuote, openingBatchWords, startingSetPlan, type OpeningBatchEstimate, type OpeningBatchQuote, type PictureSettings } from "@/lib/visual-frame/pictures";
import { registry as r, useCopy } from "./primitives";
import { usePictures } from "./live-frames";
import { useAutopilot } from "./visual-autopilot";

// VIEWS_1 Part 4. Item 9 (fix list E, 23:28 «я нажал один раз, и оно теперь каждый ход генерит»): the frame button draws
// one frame and never touches a setting; the frames setting is this labelled control beside it. The setting was
// «every turn» by default and only the classic screen acted on it, so one press on that screen read as the press that
// switched it on. «On request» is the stored "off": nothing is drawn on its own, the button still draws.
// Item 10: the opening batch's line «drawing the starting set: N of M», the daily cap beside it.
// MERGE_ROUND_1 item 5: the batch stays on; its line shows the count and the cost before it runs — «drawing the
// starting set: N pictures ≈ $X at <model>, M of the daily cap» — then the progress beside it.

export type FramesMode = PictureSettings["frames"];
type BatchResult = { status?: string; keys?: unknown; leftOut?: unknown; quote?: OpeningBatchQuote } | null;
type Batch = { keys: string[]; leftOut: number };

function runningBatch(value: BatchResult): Batch | null {
  return (value?.status === "queued" || value?.status === "busy") && Array.isArray(value.keys)
    ? { keys: value.keys.filter((key): key is string => typeof key === "string"), leftOut: Number(value.leftOut) || 0 } : null;
}

/** The words of the frames setting (the control and the panel's line). */
export function framesModeWords(mode: FramesMode, ru: boolean): string {
  if (mode === "every") return ru ? "на каждом ходу" : "every turn";
  if (mode === "key") return ru ? "только ключевые моменты" : "key moments only";
  return ru ? "по запросу" : "on request";
}

/** «Frames: every turn / on request» — the one place on the game screen that changes the frames setting. */
export function FramesSwitch() {
  const c = useCopy();
  const pictures = usePictures();
  const autopilot = useAutopilot();
  if (!pictures || pictures.preview || !autopilot) return null;
  const mode = pictures.board.settings.frames;
  const ru = c.language !== "en";
  const options: FramesMode[] = mode === "key" ? ["every", "key", "off"] : ["every", "off"];
  return (
    <span role="group" aria-label={c("Кадры", "Frames")} data-testid="frames-switch" data-frames={mode}
      style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span className={r.small}>{c("Кадры:", "Frames:")}</span>
      {options.map((value) => (
        <button key={value} type="button" className={r.chipButton} aria-pressed={mode === value} data-frames-option={value}
          disabled={autopilot.saving} onClick={() => { if (value !== mode) void autopilot.save({ frames: value }); }}>
          {framesModeWords(value, ru)}
        </button>
      ))}
    </span>
  );
}

/** VIEWS_1 item 9, MERGE_ROUND_1 item 4: «Draw a frame» — one frame of the turn shown (the streaming one, else the last
 * narrated one), in every layout; it never touches the setting and works with frames «on request». Every answer but
 * «queued» is said in words; the frame appears in that turn, in place. */
export function DrawFrameButton({ turnId, disabled = false, className }: { turnId: string | null; disabled?: boolean; className?: string }) {
  const c = useCopy();
  const pictures = usePictures();
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      <button type="button" className={className ?? r.iconBtn} disabled={disabled || !pictures || !turnId} data-testid="draw-frame"
        aria-label={c("Нарисовать кадр", "Draw a frame")} title={c("Нарисовать или перерисовать кадр этой сцены — один раз; настройку не меняет", "Draw or redraw the frame of this scene — once; changes no setting")}
        onClick={() => {
          if (!pictures || !turnId) return;
          const id = turnId;
          setNote(null);
          void pictures.send("pictures.frame", { operationId: id, trigger: "redraw" }).catch(() => ({ status: "error" })).then((result) => {
            setNote(frameStatusText((result as { status?: unknown } | null)?.status, c.language === "en" ? "en" : "ru"));
            document.getElementById(`turn-frame-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          });
        }}>
        <ImageIcon size={18} aria-hidden="true" />
      </button>
      {note && <span className={r.note} role="status" data-testid="draw-frame-note">{note}</span>}
    </>
  );
}

/** Item 10: asks the server for the opening batch once — the game screen of a campaign whose opening shows and whose
 * starting set is undrawn (FIX_FROM_FLAGS_1 Part 4; it was: no story turn yet) — and keeps the board fresh while the batch draws (between two anchors nothing is «in work» for a
 * moment, so the board's own poll would stop). */
export function useOpeningBatch(data: CampaignSnapshot, play: PlaySnapshot | null) {
  const pictures = usePictures();
  const [batch, setBatch] = useState<{ keys: string[]; leftOut: number } | null>(null);
  const [estimate, setEstimate] = useState<OpeningBatchEstimate | null>(null);
  const [changed, setChanged] = useState<OpeningBatchQuote | null>(null);
  const [sending, setSending] = useState(false);
  const [retry, setRetry] = useState(false);
  const asked = useRef(false);
  const autopilot = pictures?.board.settings.autopilot;
  // FIX_FROM_FLAGS_1 Part 4 (flag 4): whenever the starting set is undrawn — its anchors counted, not the committed turns (a
  // campaign whose opening turn ran before the game screen was first opened never got its batch)
  const present = play?.configuration?.presentEntityIds;
  const undrawn = useMemo(() => (pictures?.loaded ? openingBatchPlan(data, pictures.board, present).plan.length : 0), [data, pictures, present]);
  const eligible = !!pictures && pictures.loaded && !pictures.preview && !!play && !play.startupPending && !!autopilot?.enabled && !!autopilot.openingBatch && undrawn > 0;
  const send = pictures?.send;
  const board = pictures?.board;
  useEffect(() => {
    if (!eligible || !send || !board || asked.current) return;
    asked.current = true;
    // item 5: the count and the cost are on the line before the request that starts the batch
    const planned = openingBatchPlan(data, board, present);
    const quote = openingBatchQuote(planned, board, data);
    queueMicrotask(() => setEstimate(quote.estimate));
    void send("pictures.opening", { campaignId: data.campaign.id, accepted: quote.signature }).then((result) => {
      const value = result as BatchResult;
      const running = runningBatch(value);
      if (running) setBatch(running);
      else if (value?.status === "quote" && value.quote) setChanged(value.quote);
      else setEstimate(null);
    }).catch(() => setEstimate(null));
  }, [eligible, send, board, data, present]);
  const confirm = async () => {
    if (!changed || !send || sending) return;
    setSending(true);
    setRetry(false);
    try {
      const value = await send("pictures.opening", { campaignId: data.campaign.id, accepted: changed.signature }) as BatchResult;
      if (value?.status === "quote" && value.quote) { setChanged(value.quote); return; }
      const running = runningBatch(value);
      setBatch(running);
      setEstimate(running ? changed.estimate : null);
      setChanged(null);
    } catch {
      setRetry(true);
    } finally { setSending(false); }
  };
  const progress = useMemo(() => (batch && pictures ? openingBatchProgress(pictures.board, batch.keys) : null), [batch, pictures]);
  const refresh = pictures?.refresh;
  const active = !!progress && progress.done < progress.total;
  useEffect(() => {
    if (!active || !refresh) return;
    const timer = setTimeout(() => void refresh(), 3000);
    return () => clearTimeout(timer);
  }, [active, refresh, progress?.done]);
  if (changed) return { done: 0, total: changed.estimate.count, active: true, estimate: changed.estimate,
    leftOut: changed.estimate.leftOut, drawing: false, approval: { confirm, sending, retry, dismiss: () => { setChanged(null); setEstimate(null); } } };
  if (progress && batch) return { ...progress, leftOut: batch.leftOut, active, estimate };
  return estimate ? { done: 0, total: estimate.count, drawing: false, leftOut: estimate.leftOut, active: true, estimate } : null;
}

/** The panel line of the batch — its count and cost (item 5), the progress, the daily cap; gone once the set is drawn. */
export function OpeningBatchLine({ data, play }: { data: CampaignSnapshot; play: PlaySnapshot | null }) {
  const c = useCopy();
  const pictures = usePictures();
  const batch = useOpeningBatch(data, play);
  if (!batch || !batch.active || !pictures) return null;
  const { today, settings } = pictures.board;
  const ru = c.language !== "en";
  if ("approval" in batch && batch.approval && batch.estimate) {
    const usd = (batch.estimate.usdMicros / 1_000_000).toFixed(2);
    return <div className={r.row} role="status" data-testid="opening-requote">
      {batch.approval.retry ? c("Не удалось начать. Попробуй снова.", "Could not start. Try again.") : c("Состав или цена изменились.", "The set or price changed.")}
      <button type="button" className={r.btn} disabled={batch.approval.sending} onClick={batch.approval.confirm}>
        {c("Подтвердить", "Confirm")} · {batch.total} · {batch.estimate.modelLabel} · ≈ {"$"}{usd}
      </button>
      <button type="button" className={r.btn} disabled={batch.approval.sending} onClick={batch.approval.dismiss}>{c("Позже", "Later")}</button>
    </div>;
  }
  return (
    <p className={r.note} role="status" data-testid="opening-batch" data-done={batch.done} data-total={batch.total}>
      {batch.estimate ? openingBatchWords(batch.estimate, ru) : c(`Рисую стартовый набор`, `Drawing the starting set`)}
      {" · "}{c(`готово ${batch.done} из ${batch.total}`, `${batch.done} of ${batch.total} done`)}
      {batch.estimate ? "" : c(` · за сегодня ${today.count} из ${settings.dailyCap} (дневной лимит)`, ` · today ${today.count} of ${settings.dailyCap} (the daily cap)`)}
      {batch.leftOut > 0 ? c(` · ещё ${batch.leftOut} — после лимита, по ходам`, ` · ${batch.leftOut} more after the cap, turn by turn`) : ""}
    </p>
  );
}

/** FIX_FROM_FLAGS_1 Part 4 (flag 4): «Draw the starting set · N pictures · cost» on the Inventory and the Character pages —
 * when the set is undrawn and no batch is running (the autopilot off included: the owner's explicit ask, at the cost shown
 * before the click); then the batch's progress in its place. */
export function StartingSetButton({ data, play }: { data: CampaignSnapshot; play: PlaySnapshot | null }) {
  const c = useCopy();
  const pictures = usePictures();
  const [batch, setBatch] = useState<{ keys: string[]; leftOut: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [changed, setChanged] = useState<OpeningBatchQuote | null>(null);
  const present = play?.configuration?.presentEntityIds;
  const plan = useMemo(() => (pictures?.loaded && !pictures.preview ? startingSetPlan(data, pictures.board, present) : null), [data, pictures, present]);
  const quote = changed ?? (plan?.plan.length && pictures ? openingBatchQuote(plan, pictures.board, data) : null);
  const estimate = quote?.estimate;
  const progress = useMemo(() => (batch && pictures ? openingBatchProgress(pictures.board, batch.keys) : null), [batch, pictures]);
  const refresh = pictures?.refresh;
  const active = !!progress && progress.done < progress.total;
  useEffect(() => {
    if (!active || !refresh) return;
    const timer = setTimeout(() => void refresh(), 3000);
    return () => clearTimeout(timer);
  }, [active, refresh, progress?.done]);
  if (!pictures || !pictures.loaded || pictures.preview) return null;
  if (active && progress) return (
    <p className={r.note} role="status" data-testid="starting-set-progress">{c(`Рисую стартовый набор · готово ${progress.done} из ${progress.total}`, `Drawing the starting set · ${progress.done} of ${progress.total} done`)}</p>
  );
  if (!estimate || !estimate.count || !quote) return null;
  const usd = (estimate.usdMicros / 1_000_000).toFixed(2);
  const draw = async () => {
    setSending(true); setFailed(null);
    try {
      const value = await pictures.send("pictures.opening", { campaignId: data.campaign.id, force: true, accepted: quote.signature }) as BatchResult;
      if (value?.status === "quote" && value.quote) {
        setChanged(value.quote);
        setFailed(c("Состав или цена изменились. Проверь новую сумму и нажми ещё раз.", "The set or price changed. Check the new estimate and press again to confirm."));
        return;
      }
      setChanged(null);
      const running = runningBatch(value);
      if (running) setBatch(running);
      else setFailed(value?.status === "cap" ? c("Дневной лимит картинок исчерпан.", "The day's picture cap is reached.") : c("Сейчас не рисуется.", "Nothing to draw right now."));
    } catch {
      setFailed(c("Не получилось начать.", "Could not start."));
    } finally { setSending(false); }
  };
  return (
    <div className={r.row} style={{ gap: 10, alignItems: "center", flexWrap: "wrap" }} data-testid="starting-set">
      <button type="button" className={r.btn} disabled={sending} onClick={() => void draw()} data-count={estimate.count} data-usd={usd}>
        {c(`Нарисовать стартовый набор · ${estimate.count} шт. · $${usd}`, `Draw the starting set · ${estimate.count} ${estimate.count === 1 ? "picture" : "pictures"} · $${usd}`)}
      </button>
      <span className={`${r.small} ${r.muted}`}>{c(`${estimate.modelLabel} · сегодня ${estimate.usedToday} из ${estimate.dailyCap}`, `${estimate.modelLabel} · today ${estimate.usedToday} of ${estimate.dailyCap}`)}
        {plan?.profiles.length ? c(" · составление профилей оплачивается отдельно", " · profile drafting costs extra when used") : ""}</span>
      {failed && <span className={r.small} role="status">{failed}</span>}
    </div>
  );
}
