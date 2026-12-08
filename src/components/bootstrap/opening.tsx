"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { hourFromWords, hourLine, type HourReading } from "../../lib/adventures/opening-hour";
import { guardEnter } from "../../lib/ui/enter-guard";
import type {
  BootstrapTransport,
  OpeningDraft,
  OpeningReview,
  StartCommand,
} from "../../lib/adventures/bootstrap-contracts";
import { initialOpeningReview, parseOpeningReview } from "../../lib/adventures/bootstrap-validation";
import { applyOpeningAnswers } from "../../lib/adventures/opening-answers";
import { bootstrapText, normalizeLines, OpeningReviewFields } from "./review";
import { useBootstrap } from "./use-bootstrap";
import styles from "../adventures/adventures.module.css";
export function OpeningBootstrap({
  campaignId,
  start,
  language,
  persistPending = true,
  transport,
  onDirty,
  onStarted,
  onCancel,
  wizard = false,
  autoPropose = false,
  previewDraft,
}: {
  /** A synthetic preview's opening, shown as proposed (nothing is sent). */
  previewDraft?: OpeningDraft | null;
  /** Fix run F (item 21): the wizard's last step — «Играть», plain words. */
  wizard?: boolean;
  /** Propose at once (the owner already pressed the wizard's button). */
  autoPropose?: boolean;
  campaignId: string;
  start: StartCommand | null;
  language: "en" | "ru";
  persistPending?: boolean;
  transport?: BootstrapTransport;
  onDirty: (v: boolean) => void;
  onStarted: () => Promise<void>;
  onCancel: () => void;
}) {
  const w = useBootstrap(
      `rpg:bootstrap:opening:${campaignId}`,
      persistPending,
      transport,
      previewDraft ? { draft: previewDraft, review: initialOpeningReview(previewDraft.proposal) } : undefined,
    ),
    c = bootstrapText(language);
  const draft = w.draft?.kind === "opening" ? w.draft : null,
    review = w.review as OpeningReview | null;
  // Polish group 10: the scene's clock, read from the proposal's words once per draft; the
  // owner's correction is kept per draft and sent next to the review.
  // WIZARD_POLISH_1 item 5: the word table first (EN and RU); only when no word names a time of day, one Haiku pass on the
  // server — its reading kept in this tab per draft (no second call on coming back). Shown as the hour line to confirm.
  const openingText = draft ? `${draft.proposal.narration ?? ""}\n${draft.proposal.situation ?? ""}` : "";
  const fromWords = useMemo(() => hourFromWords(openingText), [openingText]);
  const [modelHour, setModelHour] = useState<{ draftId: string; reading: HourReading } | null>(null);
  const reading: HourReading = draft && modelHour?.draftId === draft.draftId ? modelHour.reading : fromWords;
  const askModel = persistPending && !previewDraft && !!draft && fromWords.source === "none";
  useEffect(() => {
    if (!askModel || !draft) return;
    const key = `rpg:opening-hour:${draft.draftId}`;
    let cancelled = false;
    try {
      const kept = JSON.parse(sessionStorage.getItem(key) ?? "null") as HourReading | null;
      if (kept && (kept.source === "model" || kept.source === "none")) { queueMicrotask(() => { if (!cancelled) setModelHour({ draftId: draft.draftId, reading: kept }); }); return () => { cancelled = true; }; }
    } catch { /* ask again */ }
    void fetch(`/api/campaigns/${encodeURIComponent(campaignId)}/opening-hour`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: openingText.slice(0, 40_000) }) })
      .then((response) => (response.ok ? response.json() : null))
      .then((value: (HourReading & { costUsdMicros?: number }) | null) => {
        if (cancelled || !value || (value.source !== "model" && value.source !== "none")) return;
        const kept: HourReading = value.source === "model" && typeof value.minutes === "number" ? { source: "model", minutes: value.minutes, cue: value.cue ?? "" } : { source: "none", minutes: null, cue: null };
        try { sessionStorage.setItem(key, JSON.stringify(kept)); } catch { /* kept in memory */ }
        setModelHour({ draftId: draft.draftId, reading: kept });
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [askModel, draft, campaignId, openingText]);
  const [chosen, setChosen] = useState<{ draftId: string; minutes: number | null } | null>(null);
  const startMinutes = draft && chosen?.draftId === draft.draftId ? chosen.minutes : reading.minutes;
  // Fix run F (item 25): the proposal and its review are kept in this tab's storage, so only a request in flight or a
  // review the owner actually edited is unsaved — a saved adventure's start or an untouched proposal never asks
  // «Покинуть страницу…».
  const [edited, setEdited] = useState<string | null>(null);
  const dirty = !!w.pending || w.busy || (!!draft && edited === draft.draftId);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);
  // The wizard's «Предложить первую сцену» is the owner's click: the proposal starts once, without a second button.
  const proposed = useRef(false);
  useEffect(() => {
    // WIZARD_POLISH_1: a step mounted again (the wizard's «←» and «→») finds its proposal restored — that counts as
    // proposed, so the commit clearing the draft never starts a second, paid proposal.
    if (draft || w.pending) { proposed.current = true; return; }
    if (!autoPropose || proposed.current || !start || !w.ready || w.busy) return;
    proposed.current = true;
    void w.execute({ action: "opening.propose", input: start }, onStarted);
  }, [autoPropose, start, draft, w, onStarted]);
  if (!start && !draft && !w.pending) return null;
  // Item 34: the owner's answers reach the opening's people (a name answer renames the person) before play;
  // the server also pins every answer for the DM.
  const corrected = review && draft
    ? applyOpeningAnswers({
        ...review,
        actors: review.actors.map((a) => ({
          ...a,
          capabilities: normalizeLines(a.capabilities),
          limitations: normalizeLines(a.limitations),
        })),
      }, draft.proposal.questions, language)
    : null;
  let allowed = false;
  try {
    if (draft && corrected) {
      parseOpeningReview(corrected, draft.proposal);
      allowed = true;
    }
  } catch {
    /* Required public fields and consequential answers remain unresolved. */
  }
  return (
    <section className={styles.setup}>
      {!wizard && <h2>{c.opening}</h2>}
      {!wizard && <p className={styles.intro}>{c.openingHelp}</p>}
      {draft && review ? (
        <form
          className={styles.form}
          onKeyDown={guardEnter}
          onSubmit={(e) => {
            e.preventDefault();
            if (allowed && corrected)
              void w.execute(
                {
                  action: "opening.commit",
                  input: {
                    requestId: crypto.randomUUID(),
                    campaignId,
                    draftId: draft.draftId,
                    review: corrected,
                    startMinutes,
                  },
                },
                onStarted,
              );
          }}
        >
          <fieldset disabled={w.busy || !!w.pending}>
            <OpeningReviewFields
              value={review}
              onChange={(value) => {
                setEdited(draft.draftId);
                w.setReview(value);
              }}
              language={language}
              questions={draft.proposal.questions}
              startMinutes={startMinutes}
              onStartMinutes={(minutes) => setChosen({ draftId: draft.draftId, minutes })}
              hourText={hourLine(reading, startMinutes, language)}
            />
          </fieldset>
          <div className={styles.actions}>
            <button
              className={styles.primary}
              disabled={!allowed || w.busy || !!w.pending}
            >
              {wizard ? (language === "ru" ? "Играть" : "Play") : c.start}
            </button>
            <button
              type="button"
              disabled={w.busy || !!w.pending}
              onClick={() => {
                w.resetProposal();
                onCancel();
              }}
            >
              {c.cancel}
            </button>
          </div>
        </form>
      ) : !w.pending && start ? (
        <>
          <p className={styles.muted}>{wizard ? (language === "ru" ? "Ведущий кампании напишет первую сцену; это платный запрос к модели, обычно меньше минуты." : "The campaign's DM writes the first scene; a paid model request, usually under a minute.") : c.cost}</p>
          <div className={styles.actions}>
            <button
              className={styles.primary}
              disabled={!w.ready || w.busy}
              onClick={() =>
                void w.execute(
                  { action: "opening.propose", input: start },
                  onStarted,
                )
              }
            >
              {wizard ? (language === "ru" ? "Предложить первую сцену" : "Propose the first scene") : c.prepare}
            </button>
            <button disabled={w.busy} onClick={onCancel}>
              {c.cancel}
            </button>
          </div>
        </>
      ) : null}
      {w.busy && (
        <p role="status" className={styles.notice}>
          {w.pending?.action === "opening.commit" ? c.starting : c.preparing}
        </p>
      )}
      {w.pending && !w.busy && (
        <div role="status" className={styles.notice}>
          <p>{c.pending}</p>
          <div className={styles.actions}>
            <button
              disabled={w.busy}
              onClick={() => void w.execute(w.pending!, onStarted)}
            >
              {c.recover}
            </button>
            {w.error && w.pending.action === "opening.propose" && (
              <button
                disabled={w.busy}
                onClick={() => {
                  w.resetProposal();
                  onCancel();
                }}
              >
                {c.newProposal}
              </button>
            )}
          </div>
        </div>
      )}
      {w.error && (
        <p role="alert" className={styles.notice}>
          {c.unavailable}
        </p>
      )}
    </section>
  );
}
