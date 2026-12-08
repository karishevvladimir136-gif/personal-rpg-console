"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { PlaySnapshot } from "@/lib/gameplay/contracts";
import { openingBatchProgress, type PictureSettings } from "@/lib/visual-frame/pictures";
import { registry as r, useCopy } from "./primitives";
import { usePictures } from "./live-frames";
import { useAutopilot } from "./visual-autopilot";

// VIEWS_1 Part 4. Item 9 (fix list E, 23:28 «я нажал один раз, и оно теперь каждый ход генерит»): the frame button draws
// one frame and never touches a setting; the frames setting is this labelled control beside it. The setting was
// «every turn» by default and only the classic screen acted on it, so one press on that screen read as the press that
// switched it on. «On request» is the stored "off": nothing is drawn on its own, the button still draws.
// Item 10: the opening batch's line «drawing the starting set: N of M», the daily cap beside it.

export type FramesMode = PictureSettings["frames"];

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

/** Item 10: asks the server for the opening batch once — the game screen of a campaign whose opening shows and that has
 * no story turn yet — and keeps the board fresh while the batch draws (between two anchors nothing is «in work» for a
 * moment, so the board's own poll would stop). */
export function useOpeningBatch(data: CampaignSnapshot, play: PlaySnapshot | null) {
  const pictures = usePictures();
  const [batch, setBatch] = useState<{ keys: string[]; leftOut: number } | null>(null);
  const asked = useRef(false);
  const autopilot = pictures?.board.settings.autopilot;
  const eligible = !!pictures && pictures.loaded && !pictures.preview && !!play && !play.startupPending && !!autopilot?.enabled && !!autopilot.openingBatch &&
    !play.turns.some((turn) => turn.mode === "game" && turn.status === "committed");
  const send = pictures?.send;
  useEffect(() => {
    if (!eligible || !send || asked.current) return;
    asked.current = true;
    void send("pictures.opening", { campaignId: data.campaign.id }).then((result) => {
      const value = result as { status?: string; keys?: unknown; leftOut?: unknown } | null;
      if ((value?.status === "queued" || value?.status === "busy") && Array.isArray(value.keys))
        setBatch({ keys: value.keys.filter((key): key is string => typeof key === "string"), leftOut: Number(value.leftOut) || 0 });
    }).catch(() => {});
  }, [eligible, send, data.campaign.id]);
  const progress = useMemo(() => (batch && pictures ? openingBatchProgress(pictures.board, batch.keys) : null), [batch, pictures]);
  const refresh = pictures?.refresh;
  const active = !!progress && progress.done < progress.total;
  useEffect(() => {
    if (!active || !refresh) return;
    const timer = setTimeout(() => void refresh(), 3000);
    return () => clearTimeout(timer);
  }, [active, refresh, progress?.done]);
  return progress && batch ? { ...progress, leftOut: batch.leftOut, active } : null;
}

/** The panel line of the batch, with the daily cap beside it; gone once the set is drawn. */
export function OpeningBatchLine({ data, play }: { data: CampaignSnapshot; play: PlaySnapshot | null }) {
  const c = useCopy();
  const pictures = usePictures();
  const batch = useOpeningBatch(data, play);
  if (!batch || !batch.active || !pictures) return null;
  const { today, settings } = pictures.board;
  return (
    <p className={r.note} role="status" data-testid="opening-batch" data-done={batch.done} data-total={batch.total}>
      {c(`Рисую стартовый набор: ${batch.done} из ${batch.total}`, `Drawing the starting set: ${batch.done} of ${batch.total}`)}
      {" · "}{c(`за сегодня ${today.count} из ${settings.dailyCap} (дневной лимит)`, `today ${today.count} of ${settings.dailyCap} (the daily cap)`)}
      {batch.leftOut > 0 ? c(` · ещё ${batch.leftOut} — после лимита, по ходам`, ` · ${batch.leftOut} more after the cap, turn by turn`) : ""}
    </p>
  );
}
