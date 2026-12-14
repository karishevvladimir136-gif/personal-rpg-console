"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { PlaySnapshot } from "@/lib/gameplay/contracts";
import type { LiveTurnView } from "@/lib/gameplay/live-turn-client";
import { journalKey, journalNeedsTimelineReview, loadJournal, saveJournal } from "@/lib/gameplay/client-state";
import { draftStorage } from "@/lib/ui/composer-draft";
import type { TimelineFence } from "@/lib/saves/contracts";
import { GameplayComposer } from "../gameplay-composer";
import s from "./play-surface.module.css";

// TWO_HANDS_1 Part 1: the text box — the same composer as the text screen (the same draft, the same send, the same
// turn). MERGE_PLAY_2 amendment 7: it lives in the ribbon — its turn at the ribbon's top, its form at the ribbon's foot.
// One line that grows; Enter sends, Shift+Enter breaks the line. A click on the surface writes its sentence into this
// box's draft (replacing an untouched draft); nothing is sent by a click.

/** Put a sentence into the composer's own saved draft (the composer reads it when it remounts). False while a turn is
 * in flight (its words are kept as they are) or when the draft cannot be stored. */
export function writeSentence(input: { campaignId: string; timeline: TimelineFence | undefined; text: string; expectedText: string }): boolean {
  const storage = draftStorage();
  const journal = loadJournal(storage, input.campaignId, "game", null, input.timeline);
  if (journal.attempt || journal.command || journal.text !== input.expectedText || journalNeedsTimelineReview(journal, input.timeline)) return false;
  return saveJournal(storage, journalKey(input.campaignId, "game", null, input.timeline), { ...journal, timeline: input.timeline, text: input.text });
}

export function SurfaceBox({ play, sceneEdit, nonce, onSaved, onLiveView, beforeInput, resolveSend, onDraftText, focusNonce, onSend, companionRolls = "dm", sendRequest = null, consumeSend, inputTools }: {
  play: PlaySnapshot;
  sceneEdit?: import("react").Ref<import("@/lib/ui/scene-action").SceneEdit>;
  nonce: number;
  onSaved: () => Promise<void>;
  onLiveView: (view: LiveTurnView) => void;
  beforeInput?: ReactNode;
  resolveSend?: (text: string) => { mode: "game" | "companion"; companionId: string | null } | null;
  onDraftText?: (text: string) => void;
  /** Changes when a click wrote a sentence: the box takes the focus with the caret at its end. */
  focusNonce: number;
  /** The words in the box as the turn is sent (Enter or Send): the surface starts the walk of a «go» sentence. */
  onSend?: (text: string) => void;
  /** The DM option «Броски спутников», as the text screen passes it. */
  companionRolls?: "dm" | "player";
  /** MERGE_PLAY_2B amendment 11: a sentence to send as soon as the box holds it (the split's Enter or «Send» — a key or a
   * button the player pressed to send, never a click on the picture). */
  sendRequest?: { text: string; revision: number } | null;
  consumeSend?: () => void;
  /** VIEWS_1 Part 5: the «Story» layout's small toolbar, in the input card's send row under the text box. */
  inputTools?: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sendRequest?.text) return;
    const sendText = sendRequest.text;
    if (sendRequest.revision !== play.revision) { consumeSend?.(); return; }
    // the box remounts with the written draft; send once it holds exactly that sentence (a few frames at most)
    let frame = 0, tries = 0;
    const tick = () => {
      const area = wrap.current?.querySelector("textarea");
      if (area && !area.disabled && area.value === sendText) { consumeSend?.(); area.form?.requestSubmit(); return; }
      if (++tries < 40) frame = requestAnimationFrame(tick);
      else consumeSend?.();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [sendRequest, play.revision, consumeSend]);
  useEffect(() => {
    if (!focusNonce) return;
    const frame = requestAnimationFrame(() => {
      const area = wrap.current?.querySelector("textarea");
      if (!area || area.disabled) return;
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusNonce, nonce]);
  return (
    <div ref={wrap} className={s.box} data-testid="surface-box"
      onInputCapture={() => { if (sendRequest) consumeSend?.(); }}
      onSubmitCapture={() => { if (sendRequest) consumeSend?.(); const area = wrap.current?.querySelector("textarea"); if (area && !area.disabled && area.value.trim()) onSend?.(area.value); }}
      onKeyDownCapture={(event) => {
        // Enter sends the sentence as the turn (the composer's own submit); Shift+Enter is a new line.
        const target = event.target as HTMLElement;
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || target.tagName !== "TEXTAREA") return;
        event.preventDefault();
        (target as HTMLTextAreaElement).form?.requestSubmit();
      }}>
      <GameplayComposer sceneEdit={sceneEdit} key={`surface:${nonce}`} play={play} mode="game" companionId={null} compact followLatest onSaved={onSaved}
        onLiveView={onLiveView} showLiveView={false} beforeInput={beforeInput} resolveSend={resolveSend} onDraftText={onDraftText}
        companionRolls={companionRolls} inputTools={inputTools} />
    </div>
  );
}
