"use client";

import { useEffect, useMemo, useState } from "react";
import { Clapperboard, X } from "lucide-react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { PlaySnapshot } from "@/lib/gameplay/contracts";
import type { LiveTurnView } from "@/lib/gameplay/live-turn-client";
import { activeStyle, frameStatusText } from "@/lib/visual-frame/pictures";
import {
  COMPOSER_ASPECTS, COMPOSER_LINE_MAX, composerBudget, composerModels, composerPeopleIds, composerRows, composerScene, isComposerAspect, priceLabel,
  type ComposerAspect, type ComposerRow,
} from "@/lib/visual-frame/composer";
import { heroOf, partyOf } from "@/lib/ui/campaign-view";
import { currentFrameTurnId, usePictures } from "./live-frames";
import { registry as r, useCopy } from "./primitives";
import p from "./picture-composer.module.css";

// PICTURE_COMPOSER_1 Part 1: «Compose a picture» — the scene's records with a toggle each (the place, every person present,
// the items the last turn named), each row with its anchor and one line of its record; the campaign's style card (always,
// no upload); the frames' model with its price and a cheaper one beside it; the aspect; one free line for mood or
// composition. «Draw · $0.017» sends the hand's choice (pictures.compose); the picture lands as a frame of the current turn,
// and «Redraw» of that frame keeps these choices (the server reads them back from the frame). Three openers share it: the
// Classic layout's turn tools, the Story layout's toolbar, the picture panel.

export type ComposedPicture = { pictureId: string; turnId: string; aspect: ComposerAspect };
type Prefs = { aspect: ComposerAspect; cheaper: boolean };
const DEFAULT_PREFS: Prefs = { aspect: "16:9", cheaper: false };
const prefsKey = (campaignId: string) => `rpg-picture-composer-v1:${campaignId}`;
function readPrefs(campaignId: string): Prefs {
  try {
    const value = JSON.parse(localStorage.getItem(prefsKey(campaignId)) ?? "null") as Partial<Prefs> | null;
    return { aspect: isComposerAspect(value?.aspect) ? value.aspect : DEFAULT_PREFS.aspect, cheaper: value?.cheaper === true };
  } catch { return DEFAULT_PREFS; }
}
function savePrefs(campaignId: string, prefs: Prefs) {
  try { localStorage.setItem(prefsKey(campaignId), JSON.stringify(prefs)); } catch { /* private mode: the choice lasts for the page */ }
}
/** The width : height of an aspect (the Story overlay frames the picture at it until the file says its own size). */
export const aspectRatio = (aspect: ComposerAspect) => ({ square: 1, "4:3": 4 / 3, "3:4": 3 / 4, "16:9": 16 / 9, "9:16": 9 / 16 })[aspect];

export function PictureComposer({ data, play, live, where, className, onQueued }: {
  data: CampaignSnapshot;
  play: PlaySnapshot | null;
  live: LiveTurnView | null;
  /** Which opener: the Classic layout's turn tools (an icon), the Story toolbar (a chip), the picture panel (a button). */
  where: "tools" | "story" | "panel";
  className?: string;
  /** The picture is on its way (the Story layout opens it over the story). */
  onQueued?: (composed: ComposedPicture) => void;
}) {
  const c = useCopy();
  const pictures = usePictures();
  const campaignId = data.campaign.id;
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  // the hand's toggles and line belong to one turn: a new turn starts from the panel's defaults again
  const [hand, setHand] = useState<{ turnId: string | null; on: Record<string, boolean>; line: string }>({ turnId: null, on: {}, line: "" });
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    queueMicrotask(() => { if (live) setPrefs(readPrefs(campaignId)); });
    return () => { live = false; };
  }, [campaignId]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const turnId = currentFrameTurnId(play, live);
  const writing = !!live && live.operationId === turnId && (live.status === null || live.status === "generating");
  const narration = writing ? live.text : play?.turns.find((turn) => turn.id === turnId)?.narration ?? "";
  const hero = heroOf(data, play);
  const heroId = hero?.id ?? null;
  const peopleIds = useMemo(() => composerPeopleIds(heroId, partyOf(data, play).filter((row) => row.present).map((row) => row.entity.id), play?.configuration?.presentEntityIds ?? null),
    [data, play, heroId]);
  const board = pictures?.board ?? null;
  const settings = board?.settings ?? null;
  // the model first (its budget decides the defaults), then the rows, then the prices with the references counted
  const pickedId = settings ? (() => { const offer = composerModels(settings, prefs.aspect, 0); return prefs.cheaper && offer.cheaper ? offer.cheaper.id : offer.frames.id; })() : null;
  const rows = useMemo(() => (board && pickedId ? composerRows({ snapshot: data, board, peopleIds, heroId, narration, model: pickedId }) : null), [board, pickedId, data, peopleIds, heroId, narration]);
  if (!pictures || !board || !settings || !pickedId || !rows) return null;

  const ownTurn = hand.turnId === turnId;
  const isOn = (row: ComposerRow) => (ownTurn ? hand.on[row.id] : undefined) ?? row.on;
  const line = ownTurn ? hand.line : "";
  const all = [...(rows.place ? [rows.place] : []), ...rows.people, ...rows.items];
  const style = activeStyle(board);
  const budget = composerBudget(board, pickedId);
  const used = all.filter((row) => isOn(row) && row.anchor).length;
  const references = used + (style?.hasReference ? 1 : 0);
  const offer = composerModels(settings, prefs.aspect, references);
  const model = prefs.cheaper && offer.cheaper ? offer.cheaper : offer.frames;
  const peopleOn = rows.people.filter(isOn);
  const chosen = all.some(isOn) || !!line.trim();
  const scene = composerScene({
    narration, line, heroId,
    inFrame: peopleOn.map((row) => ({ id: row.id, name: row.name })),
    people: data.entities.filter((row) => ["player", "companion", "npc"].includes(row.kind) && !row.public_profile?.unmet).map((row) => ({ id: row.id, name: row.name })),
  });
  const outsideNames = scene.outside.map((id) => data.entities.find((row) => row.id === id)?.name ?? "").filter(Boolean);
  const hint = !scene.moment && !line.trim() ? c("Этому ходу пока нечего рисовать.", "This turn has nothing to draw yet.")
    : !line.trim() ? c("Рисуется момент последнего хода, как он написан.", "Draws the last turn's moment as it is written.")
    : scene.replaced ? (outsideNames.length
      ? c(`Твоя строка заменяет момент хода: он называет ${outsideNames.join(", ")} — их нет в кадре.`, `Your line replaces the turn's moment: it names ${outsideNames.join(", ")}, who ${outsideNames.length > 1 ? "are" : "is"} not in the frame.`)
      : c("Твоя строка — это и есть сцена.", "Your line is the scene."))
    : c("Твоя строка направляет момент хода (заметка режиссёра).", "Your line steers the turn's moment (the director's note).");
  const blocked = !turnId ? c("Пока нет рассказанного хода — рисовать нечего.", "No told turn yet — nothing to draw.")
    : writing ? c("Ход ещё пишется — составить кадр можно, когда он рассказан.", "The turn is still being written — compose once it is told.")
    : used > budget ? c(`Модель берёт ${budget} картинок — сними лишнее.`, `The model takes ${budget} pictures — turn one off.`)
    : !chosen ? c("Включи хотя бы одну строку или напиши строку настроения.", "Turn on a row or write a mood line.") : null;

  const setPrefsSaved = (next: Prefs) => { setPrefs(next); savePrefs(campaignId, next); };
  // the openers are separate panels: each reads the remembered aspect and model as it opens
  const openPanel = () => { setPrefs(readPrefs(campaignId)); setOpen(true); };
  const toggle = (row: ComposerRow) => setHand((state) => {
    const base = state.turnId === turnId ? state : { turnId, on: {}, line: "" };
    return { ...base, turnId, on: { ...base.on, [row.id]: !isOn(row) } };
  });
  const setLine = (text: string) => setHand((state) => ({ ...(state.turnId === turnId ? state : { on: {}, line: "" }), turnId, line: text.replace(/[\r\n]+/g, " ").slice(0, COMPOSER_LINE_MAX) }));
  const draw = async () => {
    if (!turnId || blocked || pending || pictures.preview) return;
    setPending(true);
    setNote(null);
    const choice = { operationId: turnId, people: peopleOn.map((row) => row.id), placeId: rows.place && isOn(rows.place) ? rows.place.id : null,
      items: rows.items.filter(isOn).map((row) => row.id), line: line.trim(), aspect: prefs.aspect, model: model.id };
    try {
      const result = await pictures.send("pictures.compose", choice) as { status?: unknown; picture?: { id?: unknown } } | null;
      if (result?.status === "queued" && typeof result.picture?.id === "string") {
        setOpen(false);
        setNote(c("Составленный кадр рисуется — он появится в этом ходе.", "The composed picture is being drawn — it lands in this turn."));
        onQueued?.({ pictureId: result.picture.id, turnId, aspect: prefs.aspect });
        if (where !== "story") document.getElementById(`turn-frame-${turnId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else setNote(frameStatusText(result?.status, c.language === "en" ? "en" : "ru"));
    } catch {
      setNote(c("Сервер не принял выбор — проверь строки и попробуй ещё раз.", "The server did not take the choice — check the rows and try again."));
    } finally { setPending(false); }
  };

  const roleWord = (row: ComposerRow) => !row.anchor ? c("словами", "in words")
    : row.anchor.role === "face" ? c("портрет", "portrait") : row.anchor.role === "figure" ? c("в рост", "full figure")
    : row.anchor.role === "place" ? c("картина места", "the place's painting") : row.anchor.role === "item" ? c("картинка предмета", "the item's picture") : c("фигура", "figure");
  const thumb = (pictureId: string | null) => { const picture = pictureId ? board.pictures.find((row) => row.id === pictureId) : null; return picture ? pictures.urlFor(picture) : null; };
  const rowView = (row: ComposerRow) => {
    const on = isOn(row);
    const url = thumb(row.anchor?.pictureId ?? null);
    const full = !on && !!row.anchor && used >= budget;
    return (
      <label key={row.id} className={p.row} data-testid="compose-row" data-kind={row.kind} data-id={row.id} data-on={on ? "1" : "0"} data-anchor={row.anchor?.role ?? ""}
        title={full ? c(`Модель берёт ${budget} картинок`, `The model takes ${budget} pictures`) : undefined}>
        <input type="checkbox" checked={on} disabled={full || pending} onChange={() => toggle(row)} aria-label={row.name} />
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived authenticated URLs */}
        {url ? <img className={p.thumb} src={url} alt="" /> : <span className={p.thumbBlank} aria-hidden="true">{(row.name.trim()[0] ?? "?").toLocaleUpperCase()}</span>}
        <span className={p.rowText}>
          <span className={p.rowName}><b>{row.name}</b>{row.hero && <span className={p.tag}>{c("герой", "hero")}</span>}<span className={p.role}>{roleWord(row)}</span></span>
          <span className={p.rowLine}>{row.line || c("В записях нет описания.", "No description on record.")}</span>
        </span>
      </label>
    );
  };
  const styleUrl = style ? pictures.styleUrlFor(style) : null;
  const opener = where === "tools" ? (
    <button type="button" className={className ?? r.iconBtn} data-testid="compose-open" data-where={where} aria-expanded={open} aria-haspopup="dialog"
      aria-label={c("Составить кадр", "Compose a picture")} title={c("Составить кадр из записей сцены: кто, где, что, настроение", "Compose a picture from the scene's records: who, where, what, the mood")}
      onClick={openPanel}>
      <Clapperboard size={18} aria-hidden="true" />
    </button>
  ) : (
    <button type="button" className={className ?? r.btnGhost} data-testid="compose-open" data-where={where} aria-expanded={open} aria-haspopup="dialog"
      title={c("Составить кадр из записей сцены: кто, где, что, настроение", "Compose a picture from the scene's records: who, where, what, the mood")} onClick={openPanel}>
      {where === "panel" && <Clapperboard size={16} aria-hidden="true" />}{c("Составить кадр", "Compose a picture")}
    </button>
  );
  return (
    <>
      {opener}
      {note && !open && where !== "story" && <span className={r.note} role="status" data-testid="compose-note">{note}</span>}
      {open && (
        <div className={p.overlay} data-testid="picture-composer-overlay">
          <button type="button" className={p.scrim} aria-label={c("Закрыть", "Close")} tabIndex={-1} onClick={() => setOpen(false)} />
          <section className={p.card} role="dialog" aria-modal="true" aria-label={c("Составить кадр", "Compose a picture")} data-testid="picture-composer"
            data-turn={turnId ?? ""} data-model={model.id} data-aspect={prefs.aspect} data-references={references} data-budget={budget}>
            <header className={p.head}>
              <h2>{c("Составить кадр", "Compose a picture")}</h2>
              <button type="button" className={r.iconBtn} aria-label={c("Закрыть (Esc)", "Close (Esc)")} data-testid="compose-close" onClick={() => setOpen(false)}><X size={18} aria-hidden="true" /></button>
            </header>
            <p className={p.lead}>{c("Кадр текущего хода из записей сцены. Включённая строка идёт в кадр своей картинкой.", "A frame of the current turn from the scene's records. A row that is on goes into the picture by its own anchor.")}</p>
            <div className={p.group} role="group" aria-label={c("Что в кадре", "In the frame")}>
              <span className={r.eyebrow}>{c("В кадре", "In the frame")} <span className={p.count} data-testid="compose-budget">{c(`картинок ${used} из ${budget}`, `pictures ${used} of ${budget}`)}</span></span>
              {rows.place ? rowView(rows.place) : <p className={p.empty}>{c("Место партии не записано.", "The party's place is not on record.")}</p>}
              {rows.people.map(rowView)}
              {rows.items.length ? rows.items.map(rowView) : <p className={p.empty}>{c("Последний ход не называет предметов из записей.", "The last turn names no item on record.")}</p>}
              <div className={p.row} data-testid="compose-style" data-reference={style?.hasReference ? "1" : "0"}>
                <input type="checkbox" checked disabled aria-label={c("Стиль кампании — всегда", "The campaign's style — always")} />
                {/* eslint-disable-next-line @next/next/no-img-element -- the style's reference through its own door */}
                {styleUrl ? <img className={p.thumb} src={styleUrl} alt="" /> : <span className={p.thumbBlank} aria-hidden="true">✦</span>}
                <span className={p.rowText}>
                  <span className={p.rowName}><b>{style?.label || c("Стиль кампании", "The campaign's style")}</b><span className={p.role}>{c("всегда", "always")}</span></span>
                  <span className={p.rowLine}>{style?.styleText || data.settings.values.visualStyle || c("Стиль не задан — модель рисует как умеет.", "No style set — the model draws its own way.")}</span>
                </span>
              </div>
            </div>
            <div className={p.group} role="group" aria-label={c("Модель", "Model")}>
              <span className={r.eyebrow}>{c("Модель", "Model")}</span>
              <div className={p.choices}>
                {[offer.frames, ...(offer.cheaper ? [offer.cheaper] : [])].map((row) => (
                  <button key={row.id} type="button" className={r.chipButton} aria-pressed={row.id === model.id} data-testid="compose-model" data-model={row.id} data-price-micros={row.priceUsdMicros}
                    onClick={() => setPrefsSaved({ ...prefs, cheaper: row.id !== offer.frames.id })}>
                    {row.id === offer.frames.id ? c("Модель кадров", "Frames' model") : c("Дешевле", "Cheaper")}: {row.label} · {priceLabel(row.priceUsdMicros, row.exact)}
                  </button>
                ))}
              </div>
            </div>
            <div className={p.group} role="group" aria-label={c("Формат", "Aspect")}>
              <span className={r.eyebrow}>{c("Формат", "Aspect")}</span>
              <div className={p.choices}>
                {COMPOSER_ASPECTS.map((aspect) => (
                  <button key={aspect} type="button" className={r.chipButton} aria-pressed={aspect === prefs.aspect} data-testid="compose-aspect" data-aspect={aspect}
                    onClick={() => setPrefsSaved({ ...prefs, aspect })}>
                    <span className={p.aspectBox} style={{ aspectRatio: `${aspectRatio(aspect)}` }} aria-hidden="true" />{aspect === "square" ? c("квадрат", "square") : aspect}
                  </button>
                ))}
              </div>
            </div>
            <label className={p.group}>
              <span className={r.eyebrow}>{c("Настроение или композиция", "Mood or composition")}</span>
              <input type="text" className={p.line} value={line} maxLength={COMPOSER_LINE_MAX} data-testid="compose-line" disabled={pending}
                placeholder={c("«напряжённо», «снизу, через стол», «она смотрит на воду»…", "«tense», «low, across the desk», «she watches the water»…")}
                onChange={(event) => setLine(event.target.value)} />
              <span className={p.hint} data-testid="compose-hint" data-replaced={scene.replaced ? "1" : "0"}>{hint}</span>
            </label>
            <footer className={p.foot}>
              {blocked && <span className={p.blocked} role="status">{blocked}</span>}
              {note && <span className={r.note} role="status">{note}</span>}
              <button type="button" className={r.btn} data-testid="compose-draw" data-price-micros={model.priceUsdMicros} disabled={!!blocked || pending || pictures.preview}
                onClick={() => void draw()}>
                {pending ? c("Отправляю…", "Sending…") : c(`Нарисовать · ${priceLabel(model.priceUsdMicros, model.exact)}`, `Draw · ${priceLabel(model.priceUsdMicros, model.exact)}`)}
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
