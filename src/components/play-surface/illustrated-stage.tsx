"use client";

import { useEffect, useId, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Crosshair, Ear, Eye, Image as SceneIcon, Map as PlanIcon, MapPin, Plus, ScanSearch, Sun, Volume2, X } from "lucide-react";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { PlaceToken } from "@/lib/live2d-gl/place-top-down";
import { COMPASS_ARROW, COMPASS_DEGREES, type PlaceThing } from "@/lib/live2d-gl/sight-things";
import { placeLabels, zoomButtonsBox } from "@/lib/live2d-gl/labels";
import { placeToCss, rectView } from "@/lib/live2d-gl/view";
import { themeOf } from "@/lib/live2d-gl/themes";
import { FIGURE_SHARE_OF_PICTURE } from "@/lib/pictures/figure-size";
import { plateName } from "@/lib/map/plates";
import { usePanZoom } from "../live2d/engine/use-pan-zoom";
import { ZoomControls } from "../live2d/engine/zoom-controls";
import { encodePins, storedPins, pinFromClick, stageTargets, targetAt, type LocalPin, type StageTarget } from "./illustrated-targets";
import s from "./illustrated-stage.module.css";

export type IllustratedStageProps = {
  state: EngineSceneState;
  tokens: readonly PlaceToken[];
  things?: readonly PlaceThing[];
  plan: ReactNode;
  selectedKey?: string | null;
  hoverKey?: string | null;
  onSelect?: (key: string | null) => void;
  onHover?: (key: string | null) => void;
  onInsert?: (word: string) => void;
  pinsChecked?: boolean;
  exactKeys?: readonly string[];
  /** Latest committed turn in this place. */
  eventId?: string | null;
  pinStorage?: string;
};

function Actor({ token }: { token: PlaceToken }) {
  const [badCut, setBadCut] = useState<string | null>(null);
  const [badFace, setBadFace] = useState<string | null>(null);
  const cut = token.cutout, face = token.portrait;
  if (cut && cut !== badCut) {
    // eslint-disable-next-line @next/next/no-img-element -- transparent asset through the campaign's own token route
    return <img src={cut} draggable={false} alt="" onError={() => setBadCut(cut)} className={s.figure} />;
  }
  return (
    <span className={s.disc} data-hero={token.hero} data-side={token.side}>
      {face && face !== badFace
        // eslint-disable-next-line @next/next/no-img-element -- authenticated campaign portrait
        ? <img src={face} alt="" draggable={false} onError={() => setBadFace(face)} />
        : token.initials}
    </span>
  );
}

// Only upon pressing the cue. A quiet abstract earcon indicates stereo direction without
// inventing the character, distance or identity of an unseen source. The arrow remains readable.
function playBearing(direction: NonNullable<PlaceThing["heard"]>) {
  if (typeof window.AudioContext !== "function") return;
  const audio = new AudioContext();
  const tone = audio.createOscillator(), gain = audio.createGain(), pan = audio.createStereoPanner();
  const t = audio.currentTime;
  tone.frequency.value = 470;
  tone.frequency.exponentialRampToValueAtTime(270, t + 0.32);
  pan.pan.value = Math.cos(COMPASS_DEGREES[direction] * Math.PI / 180);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  tone.connect(gain).connect(pan).connect(audio.destination);
  tone.onended = () => { void audio.close(); };
  tone.start(t);
  tone.stop(t + 0.4);
}

type PaintingProps = {
  state: EngineSceneState;
  picture: NonNullable<EngineSceneState["picture"]>;
  targets: StageTarget[];
  active: string | null;
  selected: string | null;
  labels: boolean;
  marking: string | null;
  mark: (pin: LocalPin) => void;
  hover: (key: string | null) => void;
  choose: (key: string | null) => void;
  failed: () => void;
};

function Painting({ state, picture, targets, active, selected, labels, marking, mark, hover, choose, failed }: PaintingProps) {
  const ru = state.language === "ru";
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [loaded, setLoaded] = useState(false);
  const aspect = picture.width > 0 && picture.height > 0 ? picture.width / picture.height : 16 / 9;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      // The narrow layout folds while editing. Keep a usable projection for the first frame after blur.
      const width = el.clientWidth, height = el.clientHeight;
      if (width > 0 && height > 0) setSize((last) => last.width === width && last.height === height ? last : { width, height });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);
  const fit = rectView(size.width, size.height, 1, aspect);
  const zoom = usePanZoom(box, fit, picture.url);
  const rect = rectView(size.width, size.height, 1, aspect, zoom.view);
  const figureHeight = Math.max(32, rect.h * FIGURE_SHARE_OF_PICTURE);
  const shown = targets.flatMap((target) => {
    if (!target.point) return [];
    const origin = placeToCss(rect, target.point.x, target.point.y);
    const shape = state.features.find((feature) => feature.key === target.key)?.shape;
    const large = shape === "cart" || shape === "table" || shape === "gate" || shape === "arch";
    const height = target.token ? Math.max(40, figureHeight) : Math.max(40, rect.h * (large ? 0.15 : 0.105));
    const width = target.token ? Math.max(34, figureHeight * 0.5) : Math.max(40, rect.w * (large ? 0.13 : 0.08));
    const top = origin.top - (target.token ? height : height / 2);
    return [{ target, key: target.key, origin, height, width, left: origin.left - width / 2, top }];
  });
  const names = placeLabels(shown.filter(({ key }) => labels || key === active).sort((a, b) => Number(b.key === active) - Number(a.key === active))
    .map(({ key, target, origin, top, height }) => ({
      key, text: plateName(target.label, ru ? "ru" : "en"), x: origin.left, y: top + height / 2, r: height / 2,
    })), [...shown, zoomButtonsBox(size)], size);
  const at = (event: MouseEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };
  const hit = (event: MouseEvent<HTMLDivElement>) => {
    const label = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-label-target]") : null;
    if (label?.dataset.labelTarget) return label.dataset.labelTarget;
    const { x, y } = at(event);
    return targetAt(shown, x, y, selected);
  };
  const click = (event: MouseEvent<HTMLDivElement>) => {
    if (zoom.consumeDrag() || !loaded) return;
    if (marking) {
      const { x, y } = at(event);
      const pin = pinFromClick(rect, x, y, picture.url, marking);
      if (pin) mark(pin);
      return;
    }
    // A keyboard activation uses the named control even when several painted regions overlap.
    const key = event.detail === 0 && event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>("[data-target]")?.dataset.target : hit(event);
    choose(key ?? null);
  };
  const framed = shown.find((row) => row.key === selected);
  const focusAction = zoom.view.zoom > 1 ? (ru ? "Общий вид" : "Full scene") : (ru ? "Приблизить выбранное" : "Look closer");
  const weather = themeOf(state.placeKind).layout === "inside" ? null : state.weather;
  return (
    <>
      <div className={s.art} ref={box} data-marking={!!marking} data-zoomed={zoom.view.zoom > 1} {...zoom.handlers}
        onClick={click} onPointerLeave={() => hover(null)} onPointerMove={(event) => {
          zoom.handlers.onPointerMove(event);
          if (event.pointerType === "mouse" && !event.buttons && !marking) hover(hit(event));
        }}>
        <div className={s.field} style={{ width: rect.w, height: rect.h, left: rect.x, top: rect.y }}
          data-time={state.timeOfDay} data-weather={weather} data-loaded={loaded}>
          {/* eslint-disable-next-line @next/next/no-img-element -- existing same-origin illustration at its original aspect */}
          <img className={s.picture} src={picture.url} alt={state.title} draggable={false} onLoad={() => setLoaded(true)} onError={failed} />
          <div className={s.air} aria-hidden="true" />
          {shown.map(({ target: t, key, top, height }) => t.lit && t.point && (
            <span key={key} className={s.glow} aria-hidden="true" data-bearer={t.token ? key : undefined}
              style={{ left: t.point.x * 100 + "%", top: t.token ? top + height * .5 - rect.y : t.point.y * 100 + "%" }} />
          ))}
        </div>
        {loaded && shown.map(({ target, key, left, top, width, height }) => (
          <button key={key} className={s.hit} type="button" aria-label={target.label} aria-pressed={key === selected} data-target={key}
            data-active={key === active} data-mark={labels} tabIndex={marking ? -1 : 0}
            style={{ left, top, width, height }} onFocus={() => hover(key)} onBlur={() => hover(null)}>
            {target.token ? <Actor token={target.token} /> : <span className={s.ring} />}
          </button>
        ))}
        {loaded && names.map((row) => (
          <span key={row.key} className={s.plate} data-label-target={row.key} data-active={row.key === active} aria-hidden="true"
            style={{ left: row.left, top: row.top, width: row.width, height: row.height }}>{row.text}</span>
        ))}
      </div>
      {framed && !marking && loaded && (
        <button type="button" className={s.look} aria-label={focusAction} title={focusAction} aria-pressed={zoom.view.zoom > 1}
          onClick={() => zoom.view.zoom > 1 ? zoom.reset() : zoom.setZoom(1.8, {
            x: framed.origin.left,
            y: framed.top + framed.height / 2,
          })}>
          <ScanSearch size={18} aria-hidden />
        </button>
      )}
      <ZoomControls panZoom={zoom} ru={ru} />
    </>
  );
}


/** Story's illustration and tactical plan share an inspected object. Inspection is deliberately
 * local. Only the insert button can edit the draft, and this component has no turn API. */
export function IllustratedStage({
  state, tokens, things, plan, selectedKey, hoverKey, onSelect, onHover, onInsert, pinsChecked, exactKeys, eventId, pinStorage,
}: IllustratedStageProps) {
  const ru = state.language === "ru";
  const c = (russian: string, english: string) => ru ? russian : english;
  const [mode, setMode] = useState<"art" | "plan">("art");
  const [list, setList] = useState(false);
  const [alt, setAlt] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [local, setLocal] = useState<LocalPin[]>(() => {
    if (typeof window === "undefined" || !pinStorage || !state.picture?.url) return [];
    try { return storedPins(window.sessionStorage.getItem(pinStorage), state.picture.url); }
    catch { return []; }
  });
  const [aligning, setAligning] = useState<{ key: string; url: string } | null>(null);
  const [localFocus, setLocalFocus] = useState<string | null>(null);
  const [localHover, setLocalHover] = useState<string | null>(null);
  const view = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const picture = state.picture?.url && failure !== state.picture.url ? state.picture : null;
  const painted = mode === "art" && !!picture;
  const targets = useMemo(() => stageTargets({ state, tokens, things, pinsChecked, exactKeys, local }),
    [state, tokens, things, pinsChecked, exactKeys, local]);
  const selected = targets.find((row) => row.key === (selectedKey === undefined ? localFocus : selectedKey));
  const active = targets.find((row) => row.key === (hoverKey ?? localHover)) ?? selected;
  const marking = aligning && aligning.url === picture?.url && aligning.key === selected?.key && painted ? aligning.key : null;
  const cue = targets.find((row) => row.heard) ?? targets.find((row) => row.source === "observation" && row.lit);
  const sound = active?.heard ? active : cue;
  const hover = (key: string | null) => {
    if (key === localHover) return;
    setLocalHover(key);
    onHover?.(key);
  };
  const choose = (key: string | null) => {
    setLocalFocus(key);
    onSelect?.(key);
    hover(null);
    setAligning(null);
    setList(false);
  };
  const change = (next: "art" | "plan") => {
    setAligning(null);
    setMode(next);
    setList(false);
    hover(null);
  };
  useEffect(() => {
    const clear = () => setAlt(false);
    const keyup = (e: KeyboardEvent) => { if (e.key === "Alt") clear(); };
    const keydown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.shiftKey || !view.current?.getClientRects().length) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest("input,textarea,select,[role=textbox]"))) return;
      if (e.key === "Alt") setAlt(true);
      if (!e.altKey && e.code === "KeyM" && picture) {
        e.preventDefault();
        change(painted ? "plan" : "art");
      }
      if (e.key === "Escape") {
        if (list) { setList(false); hover(null); menu.current?.focus(); }
        else if (marking) setAligning(null);
        else if (selected) choose(null);
      }
    };
    window.addEventListener("blur", clear);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    return () => {
      window.removeEventListener("blur", clear);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
    };
  });
  const keep = (pins: LocalPin[]) => {
    setLocal(pins);
    if (!pinStorage || !picture) return;
    try {
      if (pins.length) window.sessionStorage.setItem(pinStorage, encodePins(pins, picture.url));
      else window.sessionStorage.removeItem(pinStorage);
    } catch { /* In private browsing the current scene can still remember its pins. */ }
  };
  const newPin = (pin: LocalPin) => {
    keep([...local.filter((p) => p.url === pin.url && p.key !== pin.key), pin]);
    setAligning(null);
  };
  const unpin = () => keep(local.filter((p) => p.url !== picture?.url || p.key !== selected?.key));
  const canAlign = !!selected && painted && selected.source !== "observation" && !selected.token;
  const objects = c("Здесь", "Here");
  const help = c("Нажми на предмет. Метка останется на этой картине в текущей вкладке.", "Tap the object. The pin stays on this painting in this tab.");
  const insert = c("В текст хода", "Insert in draft");
  const placePin = c("Указать на картине", "Locate on painting");
  const clearPin = c("Убрать свою метку", "Remove local pin");
  const close = c("Закрыть", "Close");
  const title = marking ? help : selected?.label ?? state.title;
  const cueLabel = sound?.heard ? c("Слышно", "Heard") : c("Свет", "Light");

  return (
    <div ref={view} className={s.stage} data-testid="illustrated-stage" data-mode={painted ? "art" : "plan"} data-inspecting={selected?.key}>
      <div className={s.bar}>
        <div className={s.switch} role="group" aria-label={c("Вид места", "Location view")}>
          <button type="button" onClick={() => change("art")} disabled={!picture} aria-pressed={painted}
            title={picture ? c("Сцена · M", "Scene · M") : c("Пока доступен план", "The plan is available for now")}>
            <SceneIcon size={16} aria-hidden />{c("Сцена", "Scene")}
          </button>
          <button type="button" onClick={() => change("plan")} aria-pressed={!painted} title={c("План · M", "Plan · M")}>
            <PlanIcon size={16} aria-hidden />{c("План", "Plan")}
          </button>
        </div>
        {sound && <button key={eventId + sound.key} type="button" className={s.cue} data-heard={!!sound.heard}
          title={cueLabel + " · " + sound.label} aria-label={cueLabel + " · " + sound.label + (sound.heard ? " " + COMPASS_ARROW[sound.heard] : "")}
          onClick={() => choose(sound.key)}>
          {sound.heard ? <Ear size={17} aria-hidden /> : <Sun size={17} aria-hidden />}
          <span>{sound.label}</span>{sound.heard && <b>{COMPASS_ARROW[sound.heard]}</b>}
        </button>}
        <button ref={menu} type="button" className={s.menu} disabled={!targets.length} aria-controls={listId} aria-expanded={list}
          onClick={() => { setList(!list); setAligning(null); hover(null); }} title={c("Объекты сцены · Alt", "Scene objects · Alt")}>
          <Eye size={16} aria-hidden />{objects}<span>{targets.length}</span>
        </button>
      </div>
      <div className={s.viewport}>
        {/* Remain mounted for the same renderer, turn acknowledgements and existing pan/zoom state. */}
        <div className={s.plan} inert={painted || list} aria-hidden={painted || list} data-hidden={painted}>{plan}</div>
        {picture && <div className={s.illustration} inert={!painted} aria-hidden={!painted} data-hidden={!painted}>
          <Painting key={picture.url} state={state} picture={picture} targets={targets} active={active?.bearerKey ?? active?.key ?? null}
            selected={selected?.bearerKey ?? selected?.key ?? null} hover={hover} choose={choose} labels={alt || list}
            marking={marking} mark={newPin} failed={() => setFailure(picture.url)} />
        </div>}
        <div id={listId} className={s.list} role="group" aria-label={objects} hidden={!list}>
          {targets.map((t) => (
            <button key={t.key} type="button" aria-pressed={t.key === selected?.key} onClick={() => { choose(t.key); menu.current?.focus(); }}
              onFocus={() => hover(t.key)} onBlur={() => hover(null)}
              onPointerEnter={() => hover(t.key)} onPointerLeave={() => hover(null)}>
              {t.heard ? <Ear size={15} aria-hidden /> : t.lit ? <Sun size={15} aria-hidden /> : <MapPin size={15} aria-hidden />}
              <span>{t.label}</span>
              {t.heard ? <b>{COMPASS_ARROW[t.heard]}</b> : t.source === "unlocated" && picture
                ? <small>{c("На плане", "On plan")}</small> : null}
            </button>
          ))}
        </div>
      </div>
      <div className={s.footer} data-picked={!!selected} data-aligning={!!marking}>
        <div className={s.caption} aria-live="polite" title={selected?.note || title}>
          <strong>{title}</strong>
          {!marking && selected?.note && <span>{selected.note}</span>}
          {!selected && failure && state.picture?.url === failure && <span>{c("Картина не загрузилась", "Painting unavailable")}</span>}
        </div>
        {selected && <>
          {canAlign && !marking && <button type="button" title={selected.source === "local" ? clearPin : placePin}
            aria-label={selected.source === "local" ? clearPin : placePin} aria-pressed={selected.source === "local"}
            onClick={() => { if (selected.source === "local") unpin(); else if (picture) setAligning({ key: selected.key, url: picture.url }); }}>
            <Crosshair size={17} aria-hidden />
          </button>}
          {selected.heard && <button type="button" aria-label={c("Услышать направление", "Play directional cue")}
            title={c("Услышать направление", "Play directional cue")} onClick={() => selected.heard && playBearing(selected.heard)}>
            <Volume2 size={16} aria-hidden />{COMPASS_ARROW[selected.heard]}
          </button>}
          {!marking && onInsert && <button type="button" title={insert} aria-label={insert} className={s.insert} onClick={() => onInsert(selected.label)}>
            <Plus size={16} aria-hidden /><span>{insert}</span>
          </button>}
          <button type="button" aria-label={close} title={close} onClick={() => marking ? setAligning(null) : choose(null)}><X size={16} aria-hidden /></button>
        </>}
      </div>
    </div>
  );
}

