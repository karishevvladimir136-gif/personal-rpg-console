"use client";

import dynamic from "next/dynamic";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { BookOpen } from "lucide-react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { PlaySnapshot } from "@/lib/gameplay/contracts";
import type { LiveTurnView } from "@/lib/gameplay/live-turn-client";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import { loadMapLayout } from "@/lib/map/placement-client";
import { appendToComposerDraft, draftStorage } from "@/lib/ui/composer-draft";
import { anchorFor, pictureCostUsdMicros, type PublicPicture } from "@/lib/visual-frame/pictures";
import { usd } from "@/lib/visual-frame/fal-image";
import { emptyLive2dBoard, regionMapOf, sceneOf, FEATURE_SHAPES, FEATURE_STATES, MARKER_VISIBILITIES, SCENE_WEATHERS, type FeatureShape, type FeatureState, type Live2dBoard, type MarkerVisibility, type Poi, type SceneSheet, type SceneWeather } from "@/lib/live2d/contracts";
import { defaultLive2dTransport, type Live2dAction, type Live2dTransport } from "@/lib/live2d/client";
import { live2dCrumbs, live2dMapOpening, live2dOpeningLevel, live2dView, parentChain, type Live2dLevel, type Live2dPin } from "@/lib/live2d/hierarchy";
import { markerLabel, trackedPlaceIds, visiblePins } from "@/lib/live2d/markers";
import { placeIntent, poiIntent } from "@/lib/live2d/intents";
import { poiCandidates, scenePois } from "@/lib/live2d/scene";
import { pinnedPois, standsAtOf } from "@/lib/live2d/pins";
import { usePaintingPins } from "../play-surface/use-painting-pins";
import { newPlacesSince, regionDrawInput } from "@/lib/live2d/region";
import { withCanonParents } from "@/lib/live2d/region-prep";
import { regionStateOf } from "../play-surface/surface-states";
import { regionMapMarkers, type MapMarker } from "@/lib/live2d/region-marks";
import { MapMore, PlaceCard } from "./map-more";
import { routePath, startTravel, travelMinutesOf, travelPoint, travelProgress, type Travel } from "@/lib/live2d/travel";
import { usePictures } from "../registry/live-frames";
import { BattleScreen } from "./battle/battle-screen";
import b from "./battle/battle.module.css";
import { useChrome, type CampaignScreenId } from "../registry/shell";
import { Plate, registry as r, useCopy } from "../registry/primitives";
import s from "./live2d.module.css";
import { SceneFrame, ScenePlay } from "./scene-play";
import { SceneMismatches } from "./scene-mismatches";
import { useWorldView, withWorldCrumb, WorldLevel, WorldLine } from "./world/world-level";

// The 2D Live screen (docs/stages/LIVE2D_1.md): the painted region with the party
// marker and travel, the town with its districts, the scene with hotspots. The
// DM and the rules decide what happened; the records remember it; this screen
// only shows it and turns clicks into intents in the action box.
// Fix S3-accept Д1: the map is a tree of places — world → region → settlement → place → scene, each place under its
// parent (the records', else the region prep's). «Карта» opens it at the deepest level with content, «2D» at the
// current scene; down by marker, up by crumb; the scene (SceneLevel below) is the leaf. The old atlas's tools fold
// under one «Ещё» on the map levels (map-more.tsx).

// FIX_FROM_FLAGS_1 Part 2 (flag 7): the town tier's plan on the play screen's town renderer.
const GlRegion = dynamic(() => import("./engine/gl-region"), { ssr: false });
const ignoreReady = () => {};

export type Live2dPreviewInput = {
  board: Live2dBoard;
  placements: MapPlacement[];
  /** Sample art by picture ID. */
  images: Record<string, string>;
  level?: Live2dLevel;
  anchorId?: string | null;
  travel?: { fromId: string; toId: string; minutes: number };
};
type Position = { level: Live2dLevel; focusId: string | null };

const pct = (value: number) => `${(value * 100).toFixed(2)}%`;
/** ENGINE_2D_1: the scene sheet's editable part — the words, the weather, and each feature's state (null = not recorded). */
type SheetDraft = { summary: string; light: string; never: string; weather: SceneWeather | null; states: Record<string, FeatureState | null>; shapes: Record<string, FeatureShape | null> };
/** ENGINE_2D_2: the shape words as the owner reads them. */
const featureShapeWord = (value: FeatureShape, language: "ru" | "en") => (language === "ru"
  ? { tower: "башня", wheel: "колесо", arch: "арка", door: "дверь", gate: "ворота", stairs: "лестница", pit: "яма", fire: "огонь", hearth: "очаг", table: "стол",
    counter: "стойка", barrel: "бочка", crate: "ящик", stone: "камни", post: "столб", well: "колодец", bridge: "мост", ford: "брод", tree: "дерево", wall: "стена",
    cart: "телега", rack: "оружейная стойка", altar: "алтарь", bed: "кровать" } as Record<FeatureShape, string>
  : null)?.[value] ?? value;
const weatherWord = (value: SceneWeather, language: "ru" | "en") => (language === "ru"
  ? { clear: "ясно", overcast: "пасмурно", rain: "дождь", snow: "снег", fog: "туман" } : { clear: "clear", overcast: "overcast", rain: "rain", snow: "snow", fog: "fog" })[value];
const featureStateWord = (value: FeatureState, language: "ru" | "en") => (language === "ru"
  ? { open: "открыто", closed: "закрыто", lit: "горит свет", unlit: "погашено", burning: "в огне", broken: "сломано" }
  : { open: "open", closed: "closed", lit: "lit", unlit: "unlit", burning: "burning", broken: "broken" })[value];
const busy = (board: Live2dBoard) => board.scenes.some((row) => row.status === "drawing") || board.regionMaps.some((row) => row.status === "drawing");

export function Live2dScreen({ snapshot, play, preview, transport = defaultLive2dTransport, onSaved, entry = "live", tools }: {
  snapshot: CampaignSnapshot; play: PlaySnapshot | null; preview?: Live2dPreviewInput; transport?: Live2dTransport;
  /** Fix S3-accept Б4: after a turn sent from the scene (the play runtime's refresh, as on «Игра»). */
  onSaved?: () => Promise<void>;
  /** Fix S3-accept Д1: «Карта» opens the tree at its deepest level with content; «2D» at the current scene. */
  entry?: "map" | "live";
  /** The owner's record tools under the map's «Ещё» («Исправить записи», «что, если»), mounted by the route. */
  tools?: ReactNode;
}) {
  const c = useCopy();
  const chrome = useChrome();
  const pictures = usePictures();
  const campaignId = snapshot.campaign.id;
  const currentId = snapshot.publicState.current_location_id;
  const href = (screen: CampaignScreenId) => chrome?.href?.(screen) ?? `/campaigns/${encodeURIComponent(campaignId)}/${screen}`;
  const [placements, setPlacements] = useState<MapPlacement[]>(preview?.placements ?? []);
  const [board, setBoard] = useState<Live2dBoard>(preview?.board ?? emptyLive2dBoard(campaignId));
  const [note, setNote] = useState<{ text: string; kind: "ok" | "warn" } | null>(null);
  const [position, setPosition] = useState<Position | null>(preview?.level ? { level: preview.level, focusId: preview.anchorId === undefined ? currentId : preview.anchorId } : null);
  const [editing, setEditing] = useState(false);
  // Part 2: while a fight is on, the screen can switch to the battle map; «К карте мира» returns.
  const fighting = !!play?.encounters.some((row) => row.status === "active");
  const [battle, setBattle] = useState<boolean | null>(null);

  // The board and the placements from the server; polled while something is being drawn.
  const refresh = useCallback(async () => {
    if (preview) return;
    try { setBoard(await transport.board(campaignId)); } catch { /* the last board stays */ }
  }, [preview, transport, campaignId]);
  useEffect(() => {
    if (preview) return;
    let alive = true;
    void loadMapLayout(campaignId).then((layout) => { if (alive) setPlacements(layout.placements); }, () => {});
    queueMicrotask(() => void refresh());
    return () => { alive = false; };
  }, [preview, campaignId, refresh, snapshot.publicState.revision, snapshot.timeline?.epoch]);
  useEffect(() => {
    if (preview || !busy(board)) return;
    const timer = setTimeout(() => void refresh(), 3000);
    return () => clearTimeout(timer);
  }, [preview, board, refresh]);

  const send = useCallback(async (action: Live2dAction, input: unknown) => {
    if (preview) { setNote({ text: c("Синтетический просмотр: ничего не отправляется.", "Synthetic preview: nothing is sent."), kind: "warn" }); return null; }
    try {
      const result = await transport.send(action, campaignId, input);
      await refresh();
      return result;
    } catch {
      setNote({ text: c("Не удалось отправить запрос; попробуй ещё раз.", "The request could not be sent; try again."), kind: "warn" });
      return null;
    }
  }, [preview, transport, campaignId, refresh, c]);
  // A region map request answers in about half a second; the button stays off until then, so a double press
  // never orders two paid pictures before the map says «drawing» (the ref also stops a click before the re-render).
  const [regionSending, setRegionSending] = useState(false);
  const regionSendingNow = useRef(false);
  const drawRegion = useCallback(async (input: ReturnType<typeof regionDrawInput>) => {
    if (regionSendingNow.current) return;
    regionSendingNow.current = true;
    setRegionSending(true);
    try { await send("region.draw", input); }
    finally { regionSendingNow.current = false; setRegionSending(false); }
  }, [send]);

  const urlFor = useCallback((pictureId: string | null): string | null => {
    if (!pictureId) return null;
    if (preview) return preview.images[pictureId] ?? null;
    const picture = pictures?.board.pictures.find((row) => row.id === pictureId) ?? null;
    return picture && pictures ? pictures.urlFor(picture) : null;
  }, [preview, pictures]);
  // Anchors (a place's illustration, a portrait) come from the pictures provider; previews read the sample board the same way.
  const anchorUrl = useCallback((subject: { kind: "entity" | "location"; id: string }, composition: PublicPicture["composition"]) => {
    const picture = anchorFor({ pictures: pictures?.board.pictures ?? [] }, subject, composition).picture;
    return picture ? urlFor(picture.id) : null;
  }, [pictures, urlFor]);

  // Fix S3-accept Д1: the tree the map walks — the records' parents, and the region preps' where the records give none.
  const tree = useMemo(() => withCanonParents(snapshot, board.regionMaps), [snapshot, board.regionMaps]);
  // Where the screen stands: the chosen level and focus, else the deepest level the records open
  // («Карта»: the deepest map level with content; «2D»: the current scene).
  const opening = useMemo(() => (entry === "map" ? live2dMapOpening : live2dOpeningLevel)(tree, placements, currentId), [entry, tree, placements, currentId]);
  const level = position?.level ?? opening.level;
  const focusId = position ? position.focusId : currentId;
  // WORLD_1: with a world sheet the map has a world level — the engine's world and one zoom down from it
  const worldState = useWorldView(campaignId, !!preview, snapshot.publicState.revision);
  const world = worldState.world;
  const crumbs = useMemo(() => withWorldCrumb(live2dCrumbs(tree, placements, focusId), world), [tree, placements, focusId, world]);
  const anchorId = level === "scene" ? focusId : crumbs.find((row) => row.level === level)?.anchorId ?? null;
  const view = useMemo(() => live2dView(tree, placements, level, anchorId, focusId), [tree, placements, level, anchorId, focusId]);
  // FIX_FROM_FLAGS_1 Part 2 (flag 7): the town's plan, as the play surface draws a settlement (surface-states.ts)
  const townPlan = useMemo(() => (level === "town" && view.anchorId ? regionStateOf({ tree, placements, board, scale: "town", anchorId: view.anchorId, language: c.language === "ru" ? "ru" : "en" }) : null),
    [level, view.anchorId, tree, placements, board, c.language]);
  const tracked = useMemo(() => trackedPlaceIds(snapshot), [snapshot]);
  const language = c.language === "ru" ? "ru" : "en";
  const name = (locationId: string | null) => snapshot.locations.find((row) => row.id === locationId)?.name ?? "";
  const names = useMemo(() => new Map(snapshot.locations.map((row) => [row.id, row.name])), [snapshot]);
  const topOf = useCallback((locationId: string | null) => (locationId ? parentChain(tree, locationId).at(-1)?.id ?? locationId : null), [tree]);
  // Fix S3-accept Д3: the region's markers — where the check found each place on the painted map, the places inside a settlement within it.
  const regionAnchor = crumbs.find((row) => row.level === "region")?.anchorId ?? null;
  const regionMarks = useMemo(() => regionMapMarkers(tree, live2dView(tree, placements, "region", regionAnchor, focusId).pins, regionMapOf(board, regionAnchor)),
    [tree, placements, regionAnchor, focusId, board]);
  // A place chosen on the map that has nothing below it yet: its card offers «Идём туда».
  const [chosen, setChosen] = useState<string | null>(null);
  // «Изменить размещение»: the owner drags the region's markers onto their objects.
  const [marking, setMarking] = useState(false);
  const [dragMark, setDragMark] = useState<{ id: string; x: number; y: number } | null>(null);
  const mapStage = useRef<HTMLDivElement>(null);

  // Travel as presentation: the marker glides when the party's place changes.
  const regionPins = regionMarks.pins;
  const pinOf = useCallback((locationId: string | null) => regionPins.find((row) => row.locationId === topOf(locationId)) ?? null, [regionPins, topOf]);
  // A preview may open mid-glide; a live campaign starts still.
  const [travel, setTravel] = useState<Travel | null>(() => {
    const from = preview?.travel ? pinOf(preview.travel.fromId) : null, to = preview?.travel ? pinOf(preview.travel.toId) : null;
    return from && to && preview?.travel ? startTravel(null, { fromId: from.locationId, toId: to.locationId, from, to, minutes: preview.travel.minutes, now: Date.now() }) : null;
  });
  const [now, setNow] = useState(() => Date.now());
  const previousId = useRef<string | null>(currentId);
  const glide = useCallback((fromId: string, toId: string, minutes: number | null) => {
    const from = pinOf(fromId), to = pinOf(toId);
    if (!from || !to || from.locationId === to.locationId) return;
    const at = Date.now();
    setTravel((previous) => startTravel(previous, { fromId: from.locationId, toId: to.locationId, from, to, minutes, now: at }));
    setNow(at);
  }, [pinOf]);
  useEffect(() => {
    if (previousId.current === currentId) return;
    const from = previousId.current;
    previousId.current = currentId;
    if (!from || !currentId) return;
    const latest = play?.turns.filter((turn) => turn.status === "committed" && turn.mode === "game" && turn.changes?.length).at(-1);
    glide(from, currentId, travelMinutesOf(latest?.changes ?? []));
  }, [currentId, play, glide]);
  useEffect(() => {
    if (!travel || travelProgress(travel, now) >= 1 || typeof requestAnimationFrame !== "function") return;
    const frame = requestAnimationFrame(() => setNow(Date.now()));
    return () => cancelAnimationFrame(frame);
  }, [travel, now]);
  const gliding = !!travel && travelProgress(travel, now) < 1;

  // Clicks become words in the action box.
  const [sceneDraft, setSceneDraft] = useState(0);
  const intent = (text: string) => {
    if (preview) { setNote({ text: c(`В поле действия: «${text}»`, `In the action box: “${text}”`), kind: "ok" }); return; }
    const written = appendToComposerDraft(draftStorage(), { campaignId, mode: "game", companionId: null, timeline: snapshot.timeline, text });
    // Fix S3-accept Б4: on the scene the action box stands under the picture — it re-reads the draft; no «Открыть текст».
    if (written && level === "scene") { setSceneDraft((value) => value + 1); setNote(null); return; }
    setNote(written
      ? { text: c(`Записано в поле действия: «${text}». Ведущий решит.`, `Written into the action box: “${text}”. The DM decides.`), kind: "ok" }
      : { text: c("Ход ещё идёт: поле действия занято.", "A turn is in flight: the action box is busy."), kind: "warn" });
  };
  const go = (next: Position) => { setPosition(next); setNote(null); setEditing(false); setChosen(null); setMarking(false); };
  // Fix S3-accept Д1: down by marker — a place with places inside opens as the next map level, a visited place opens
  // its scene (the leaf); a place with nothing below yet is chosen, and its card offers «Идём туда».
  const openPin = (pin: Live2dPin) => {
    const location = snapshot.locations.find((row) => row.id === pin.locationId);
    if (pin.hasChildren) go({ level: level === "region" ? "town" : "district", focusId: pin.locationId });
    else if (location?.status === "visited") go({ level: "scene", focusId: pin.locationId });
    else setChosen(chosen === pin.locationId ? null : pin.locationId);
  };
  // A place inside a settlement on the region: its scene when visited, else its settlement's own map with it chosen.
  const openInner = (pin: MapMarker) => {
    const location = snapshot.locations.find((row) => row.id === pin.locationId);
    if (pin.hasChildren) go({ level: "district", focusId: pin.locationId });
    else if (location?.status === "visited") go({ level: "scene", focusId: pin.locationId });
    else { go({ level: "town", focusId: pin.locationId }); setChosen(pin.locationId); }
  };
  const pointOnMap = (event: ReactPointerEvent) => {
    const bounds = mapStage.current?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return null;
    return { x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)), y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)) };
  };
  const dropMark = (event: ReactPointerEvent) => {
    if (!dragMark) return;
    const point = pointOnMap(event) ?? dragMark;
    const map = regionMapOf(board, regionAnchor);
    setDragMark(null);
    if (!map) return;
    const x = Number(point.x.toFixed(3)), y = Number(point.y.toFixed(3));
    const marker = { locationId: dragMark.id, x, y, confidence: null, source: "owner" as const, approximate: false };
    setBoard((prior) => ({ ...prior, regionMaps: prior.regionMaps.map((row) => (row.anchorId === regionAnchor ? { ...row, markers: [...row.markers.filter((m) => m.locationId !== dragMark.id), marker] } : row)) }));
    void send("region.marker.save", { anchorId: regionAnchor, locationId: dragMark.id, x, y, expectedRevision: map.revision });
  };

  const textLink = <Link className={s.textLink} href={href("game")}><BookOpen size={16} aria-hidden="true" />{c("Текст", "Text")}</Link>;
  const crumbBar = (
    <nav className={s.crumbs} aria-label={c("Уровни", "Levels")}>
      {crumbs.map((crumb, index) => (
        <span key={`${crumb.level}:${crumb.anchorId ?? "known"}`} className={r.row} style={{ gap: 8 }}>
          {index > 0 && <span className={s.sep} aria-hidden="true">›</span>}
          <button type="button" aria-current={crumb.level === level ? "true" : undefined} onClick={() => go({ level: crumb.level, focusId })}>
            {crumb.level === "world" ? (crumb.name || c("Мир", "World")) : crumb.level === "region" ? (crumb.name || c("Известный край", "The known region")) : crumb.name}
          </button>
        </span>
      ))}
      {textLink}
    </nav>
  );

  const markers = board.settings.markers;
  const saveMarkers = (value: MarkerVisibility) => {
    setBoard((prior) => ({ ...prior, settings: { ...prior.settings, markers: value } }));
    void send("settings.save", { expectedRevision: board.settings.revision, markers: value });
  };

  // One marker of a map level: visited bright, known dim, a rumour dashed, «положение примерное» dotted; a place inside a
  // settlement small, within it. Down by marker (openPin / openInner); while «Изменить размещение» is on, a drag.
  const marker = (pin: Live2dPin, options: { isCurrent: boolean; inner?: boolean; draggable?: boolean; onOpen: () => void }) => {
    const at = dragMark?.id === pin.locationId ? dragMark : pin;
    const status = pin.status === "visited" ? s.visitedPin : pin.status === "rumored" ? s.rumoredPin : s.knownPin;
    const id = options.inner ? { "data-pin-inner": pin.locationId } : { "data-pin": pin.locationId };
    return (
      <button key={pin.locationId} type="button" {...id} aria-pressed={chosen === pin.locationId}
        className={[s.pin, status, tracked.has(pin.locationId) ? s.trackedPin : "", pin.approximate ? s.approxPin : "", options.inner ? s.innerPin : "", options.draggable ? s.dragPin : ""].join(" ")}
        style={{ left: pct(at.x), top: pct(at.y) }}
        aria-label={`${pin.name}${options.isCurrent ? ` · ${c("вы здесь", "you are here")}` : ""}${pin.hasChildren ? ` · ${c("можно открыть", "can be opened")}` : ""}${pin.approximate ? ` · ${c("положение примерное", "position approximate")}` : ""}`}
        onPointerDown={(event) => { if (options.draggable) { event.preventDefault(); setDragMark({ id: pin.locationId, x: pin.x, y: pin.y }); } }}
        onClick={() => { if (!options.draggable) options.onOpen(); }}>
        <span className={s.pinMark} aria-hidden="true" />
        <span className={s.pinLabel}>{pin.name}</span>
      </button>
    );
  };
  const prepPlace = (locationId: string) => regionMapOf(board, regionAnchor)?.prep?.places.find((row) => row.locationId === locationId) ?? null;
  const card = (pins: readonly Live2dPin[]) => {
    const pin = pins.find((row) => row.locationId === chosen);
    if (!pin) return null;
    return <PlaceCard key={pin.locationId} pin={pin} where={prepPlace(pin.locationId)?.where ?? snapshot.locations.find((row) => row.id === pin.locationId)?.detail?.whereabouts ?? ""}
      onGo={() => intent(placeIntent(pin.name, language))} onClose={() => setChosen(null)} />;
  };

  let body: React.ReactNode;
  // FIX_FROM_FLAGS_1 Part 6 (the owner's «где наш модуль World»): with a world sheet the page's top tiers — the world, the
  // party's region, its town — are WORLD_1's one zoom, opened at the tier the page is on; the place tier below is Part 2's
  const partyChain = live2dCrumbs(tree, placements, currentId);
  const onPartyChain = level === "world" || partyChain.some((row) => row.level === level && row.anchorId === anchorId);
  const zoomTier = world && onPartyChain && (level === "world" || level === "region" || level === "town") ? level : null;
  if (zoomTier && world) body = <WorldLevel world={world} tree={tree} placements={placements} board={board} currentId={currentId} language={language} onIntent={intent} start={zoomTier} />;
  else if (level === "world" || level === "region") {
    const regionMap = level === "region" ? regionMapOf(board, view.anchorId) : null;
    const art = level === "region" ? urlFor(regionMap?.pictureId ?? null) : view.anchorId ? anchorUrl({ kind: "location", id: view.anchorId }, "location") : null;
    const marks = level === "region" ? regionMarks : { pins: view.pins, inner: [] as MapMarker[] };
    const shown = visiblePins(markers, marks.pins, { currentId: topOf(currentId), destinationId: travel?.toId ?? null, trackedIds: tracked });
    const inner = visiblePins(markers, marks.inner, { currentId, destinationId: null, trackedIds: tracked }).filter((pin) => shown.some((row) => row.locationId === (pin as MapMarker).parentId)) as MapMarker[];
    const party = level === "region" ? (gliding && travel ? travelPoint(travel, now) : pinOf(currentId)) : null;
    const fresh = regionMap ? newPlacesSince(regionMap.signature, view.pins) : [];
    const draggable = marking && level === "region" && !!regionMap?.pictureId;
    body = (
      <>
        <div ref={mapStage} className={s.stage} aria-label={c("Карта региона", "Region map")}
          onPointerMove={(event) => { if (dragMark) { const point = pointOnMap(event); if (point) setDragMark({ ...dragMark, ...point }); } }} onPointerUp={dropMark} onPointerCancel={() => setDragMark(null)}>
          {art && <Art src={art} />}
          <div className={s.grain} aria-hidden="true" />
          <span className={s.artLabel}>{art ? c("Рисованная карта · условный фон", "Painted map · illustrative background") : c("Известные места · по записям", "Known places · from the records")}</span>
          <div className={s.layer}>
            {travel && (
              <svg className={s.route} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={routePath(travel.from, travel.to)} /></svg>
            )}
            {shown.map((pin) => marker(pin, { isCurrent: pin.locationId === topOf(currentId), draggable, onOpen: () => openPin(pin) }))}
            {inner.map((pin) => marker(pin, { isCurrent: pin.locationId === currentId, inner: true, draggable, onOpen: () => openInner(pin) }))}
            {party && <span className={[s.party, gliding ? s.partyGliding : ""].join(" ")} style={{ left: pct(party.x), top: pct(party.y) }} aria-hidden="true" />}
          </div>
        </div>
        {card([...shown, ...inner])}
        <div className={s.strip}>
          {gliding && travel ? <b>{c("в пути", "on the way")}: {name(travel.fromId)} → {name(travel.toId)}</b> : currentId ? <b>{c("Вы", "You")}: {name(currentId)}</b> : null}
          {level === "region" && (
            <span className={r.row} role="group" aria-label={c("Метки на карте", "Map markers")}>
              {MARKER_VISIBILITIES.map((option) => (
                <button key={option} type="button" className={r.chipButton} aria-pressed={markers === option} onClick={() => saveMarkers(option)}>{markerLabel(option, language)}</button>
              ))}
            </span>
          )}
          {level === "region" && (
            <button type="button" className={r.btnGhost} disabled={regionSending || regionMap?.status === "drawing"} aria-busy={regionSending} onClick={() => void drawRegion(regionDrawInput(view.anchorId, regionMap))}>
              {regionMap?.status === "drawing" ? c("Карта рисуется…", "Drawing the map…") : regionMap?.pictureId ? c("Перерисовать карту региона", "Redraw the region map") : c("Нарисовать карту региона", "Draw the region map")} · {usd(pictureCostUsdMicros("quality", "region"))}
            </button>
          )}
        </div>
        {regionMap?.status === "drawing" && <p className={s.note} role="status">{c("Карта рисуется: ведущий сначала продумывает край, потом художник рисует его по этому описанию.", "The map is being drawn: the DM designs the region first, then the painter paints from it.")}</p>}
        {regionMap?.status === "flagged" && (
          <p className={`${s.note} ${s.warn}`} role="status">{regionMap.check
            ? c("Картинка не сошлась с подготовкой края: метки стоят там, где места нарисованы, а места внутри поселения — внутри него. Что не так, перечислено ниже.", "The picture did not match the region's prep: the markers sit where the places are drawn, a place inside a settlement within it. What is wrong is listed below.")
            : c("Картинку не удалось проверить: метки стоят по подготовке края, примерно.", "The picture could not be checked: the markers follow the region's prep, approximately.")}</p>
        )}
        {regionMap && regionMap.sideList.length > 0 && (
          <p className={s.sideList}><span style={{ border: 0, padding: 0, color: "var(--muted)" }}>{c("Не сошлось", "Did not match")}:</span>{regionMap.sideList.map((item) => <span key={item}>{item}</span>)}</p>
        )}
        {fresh.length > 0 && <p className={`${s.note} ${s.warn}`}>{c("На карте появилось новое место", "A new place appeared on the map")}: {fresh.map((row) => row.name).join(", ")}. {c("Карту можно перерисовать.", "The map can be redrawn.")}</p>}
        <p className={`${r.small} ${r.muted}`}>{c("Нажатие на место открывает его: поселение — его план с местами, посещённое место — сцену. Вверх — по крошкам. «Идём туда» — в карточке места.", "Tap a place to open it: a settlement opens its plan, a visited place its scene. Up by the crumbs. «We go there» is on the place's card.")}</p>
        <MapMore level={level} regionMap={regionMap} names={names} marking={marking} canMark={level === "region" && !!regionMap?.pictureId} onMarking={setMarking}
          documentHref={regionMap?.prepDocumentId ? `${href("library")}?doc=${encodeURIComponent(regionMap.prepDocumentId)}` : null} tools={tools} />
      </>
    );
  } else if (level === "town" || level === "district") {
    const art = view.anchorId ? anchorUrl({ kind: "location", id: view.anchorId }, "location") : null;
    const shown = visiblePins(markers, view.pins, { currentId, destinationId: null, trackedIds: tracked });
    // FIX_FROM_FLAGS_1 Part 2 (flag 7): the town tier is the town's plan — ENGINE_2D's town scale (streets, the known
    // places inside it, a mark by each), the play screen's own renderer — as soon as one known place lies in the town;
    // the town's illustration is a vista beside it, never a map with pins. With no place inside yet: the vista alone,
    // no pins, and a line saying there is no plan yet. A place the DM put near the town hangs under the region (within.ts).
    const planned = level === "town" && !!townPlan && townPlan.marks.some((row) => !row.way);
    body = (
      <>
        {planned ? (
          <div className={s.townTier} data-testid="town-tier" data-tier="plan" data-vista={art ? "1" : "0"}>
            <div className={`${s.stage} ${s.stageTall} ${s.planStage}`} aria-label={c(`План: ${view.anchorName}`, `Plan of ${view.anchorName}`)} data-testid="town-plan">
              <div className={s.planGl}><GlRegion state={townPlan!} fill onReady={ignoreReady} onDrawn={ignoreReady} onIntent={(message) => intent(message.text)} onOpen={(anchor) => go({ level: "town", focusId: anchor })} /></div>
              <span className={s.artLabel}>{c("План города · по записям", "Town plan · from the records")}</span>
            </div>
            {art && (
              <figure className={s.vista} data-testid="town-vista">
                <Art src={art} className={s.vistaArt} />
                <figcaption>{c(`${view.anchorName} — вид`, `${view.anchorName} — the view`)}</figcaption>
              </figure>
            )}
          </div>
        ) : (
          <div className={`${s.stage} ${s.stageTall}`} aria-label={view.anchorName} data-testid="town-tier" data-tier="vista">
            {art && <Art src={art} />}
            <div className={s.grain} aria-hidden="true" />
            <span className={s.artLabel}>{art ? c("Вид места", "The view of the place") : c("Известные части · по записям", "Known parts · from the records")}</span>
            {/* no pins on a picture: a picture is not a plan */}
            {!art && (
              <div className={s.layer}>
                {shown.map((pin) => marker(pin, { isCurrent: pin.locationId === currentId, onOpen: () => openPin(pin) }))}
              </div>
            )}
            {art && level === "town" && <p className={s.noPlan} data-testid="no-plan">{c(`Плана «${view.anchorName}» пока нет`, `No plan of ${view.anchorName} yet`)}</p>}
          </div>
        )}
        {card(shown)}
        <div className={s.strip}><b>{view.anchorName}</b>{!shown.length && <span>{c("Известных частей пока нет.", "No known parts yet.")}</span>}</div>
        <MapMore level={level} regionMap={null} names={names} marking={false} canMark={false} onMarking={setMarking} documentHref={null} tools={tools} />
      </>
    );
  } else {
    body = (
      <SceneLevel snapshot={snapshot} play={play} board={board} locationId={focusId} urlFor={urlFor} anchorUrl={anchorUrl} send={send} intent={intent}
        editing={editing} setEditing={setEditing} preview={!!preview} setBoard={setBoard} onSaved={onSaved} draftNonce={sceneDraft} />
    );
  }

  if (fighting && (battle ?? preview?.level === undefined))
    return <BattleScreen snapshot={snapshot} play={play} board={board} images={preview?.images} preview={!!preview} onBack={() => setBattle(false)} />;
  return (
    <div className={s.screen}>
      {fighting && (
        <div className={b.banner} role="status">
          <span>{c("Идёт бой", "A fight is on")}</span>
          <button type="button" onClick={() => setBattle(true)}>{c("Открыть карту боя", "Open the battle map")}</button>
        </div>
      )}
      <Plate eyebrow={entry === "map" ? c("Карта", "MAP") : c("2D", "2D LIVE")} title={level === "scene" ? name(focusId) : level === "region" ? (view.anchorName || c("Известный край", "The known region")) : view.anchorName || c("Мир", "World")}
        sub={c("Ведущий решает, что случилось; записи помнят; экран только показывает.", "The DM decides what happened; the records remember; the screen only shows.")} />
      {crumbBar}
      {entry === "map" && <WorldLine campaignId={campaignId} view={worldState.view} hasPremise={snapshot.documents.some((doc) => doc.status === "canon" && !!doc.body?.trim())} labHref={href("world")} onBuilt={worldState.again} preview={!!preview} />}
      {body}
      {note && <p className={`${s.note} ${note.kind === "warn" ? s.warn : ""}`} role="status">{note.text} {note.kind === "ok" && !preview && <Link href={href("game")} style={{ color: "var(--brass)" }}>{c("Открыть текст", "Open the text")}</Link>}</p>}
    </div>
  );
}

/** A picture of the board: short-lived authenticated URLs, which next/image cannot proxy. */
function Art({ src, className = s.art }: { src: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={src} alt="" />;
}

function SceneLevel({ snapshot, play, board, locationId, urlFor, anchorUrl, send, intent, editing, setEditing, preview, setBoard, onSaved, draftNonce }: {
  snapshot: CampaignSnapshot; play: PlaySnapshot | null; board: Live2dBoard; locationId: string | null;
  urlFor: (pictureId: string | null) => string | null;
  anchorUrl: (subject: { kind: "entity" | "location"; id: string }, composition: PublicPicture["composition"]) => string | null;
  send: (action: Live2dAction, input: unknown) => Promise<unknown>; intent: (text: string) => void;
  editing: boolean; setEditing: (value: boolean) => void; preview: boolean; setBoard: (update: (prior: Live2dBoard) => Live2dBoard) => void;
  onSaved?: () => Promise<void>; draftNonce: number;
}) {
  const c = useCopy();
  const pictures = usePictures();
  const language = c.language === "ru" ? "ru" : "en";
  const location = snapshot.locations.find((row) => row.id === locationId) ?? null;
  const scene = locationId ? sceneOf(board, locationId) : null;
  const presentIds = play?.configuration?.presentEntityIds ?? null;
  // MAPS_2 Part 1: over the place's painting, the pins where the pins pass found each thing (the sketch's point and
  // «approx.» where it did not); while the owner edits the markers, his records as they are
  const paintingRow = scene?.pictureId ? pictures?.board.pictures.find((row) => row.id === scene.pictureId) ?? null : null;
  const askedPins = usePaintingPins({ campaignId: snapshot.campaign.id, locationId: scene?.pictureId ? locationId : null, pictureId: scene?.pictureId ?? null,
    known: !!paintingRow?.review?.pins || (!!paintingRow && paintingRow.status !== "ready") });
  const pass = scene?.pictureId ? paintingRow?.review?.pins ?? askedPins(scene.pictureId) : null;
  const pois = useMemo(() => {
    if (!locationId) return [];
    const shown = scenePois(board.pois, snapshot, locationId, { presentIds, includeHidden: editing });
    if (!pass || editing || !scene) return shown;
    return pinnedPois(shown, pass, standsAtOf(poiCandidates(scene.sheet, snapshot, locationId, presentIds))).pois;
  }, [board.pois, snapshot, locationId, presentIds, editing, pass, scene]);
  const art = urlFor(scene?.pictureId ?? null) ?? (locationId ? anchorUrl({ kind: "location", id: locationId }, "location") : null);
  const [comment, setComment] = useState("");
  const [sheetDraft, setSheetDraft] = useState<SheetDraft | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  // Fix S3-accept Б4: the turn streaming from the action box under the scene (its frame lands in the picture).
  const [live, setLive] = useState<LiveTurnView | null>(null);
  // «Подготовить сцену» answers only after the sheet (several seconds), so the button stays off until then;
  // the ref also stops a double click that lands before the re-render.
  const [preparing, setPreparing] = useState(false);
  const preparingNow = useRef(false);
  const prepare = useCallback(async (id: string) => {
    if (preparingNow.current) return;
    preparingNow.current = true;
    setPreparing(true);
    try { await send("scene.prepare", { locationId: id }); }
    finally { preparingNow.current = false; setPreparing(false); }
  }, [send]);

  const pointAt = (event: ReactPointerEvent) => {
    const bounds = stage.current?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return null;
    return { x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)), y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)) };
  };
  const endDrag = (event: ReactPointerEvent) => {
    if (!drag) return;
    const point = pointAt(event) ?? { x: drag.x, y: drag.y };
    const poi = board.pois.find((row) => row.id === drag.id);
    setDrag(null);
    if (!poi) return;
    const x = Number(point.x.toFixed(3)), y = Number(point.y.toFixed(3));
    setBoard((prior) => ({ ...prior, pois: prior.pois.map((row) => (row.id === poi.id ? { ...row, x, y, approximate: false, source: "owner" } : row)) }));
    void send("poi.save", { id: poi.id, expectedRevision: poi.revision, x, y, hidden: poi.hidden });
  };
  const hide = (poi: Poi, hidden: boolean) => {
    setBoard((prior) => ({ ...prior, pois: prior.pois.map((row) => (row.id === poi.id ? { ...row, hidden } : row)) }));
    void send("poi.save", { id: poi.id, expectedRevision: poi.revision, x: poi.x, y: poi.y, hidden });
  };

  if (!location) return <p className={s.note}>{c("Место не найдено в записях.", "The place is not in the records.")}</p>;
  if (location.status !== "visited")
    return <div className={`${s.stage} ${s.empty}`}><p>{c("Место ещё не посещали: сцена появится после первого визита.", "Not visited yet: the scene appears after the first visit.")}</p></div>;

  const status = !scene ? null
    : scene.status === "drawing" ? { text: c("Сцена рисуется…", "The scene is being drawn…"), warn: false }
    : scene.status === "flagged" ? { text: c("Картинка не сошлась с записями — проверь сцену. Что не сошлось, перечислено в «Ещё».", "The picture did not match the records — check the scene. What did not match is listed under «More»."), warn: true }
    : scene.status === "failed" ? { text: `${c("Сцену нарисовать не удалось", "The scene could not be drawn")}${scene.error ? `: ${scene.error}` : "."}`, warn: true }
    : scene.status === "draft" ? { text: c("Лист сцены готов; картинка ещё не нарисована.", "The scene sheet is ready; the picture is not drawn yet."), warn: false } : null;
  const price = usd(pictureCostUsdMicros("quality", "scene"));
  const draft: SheetDraft = sheetDraft ?? (scene
    ? { summary: scene.sheet.summary, light: scene.sheet.light, never: scene.sheet.never.join("\n"), weather: scene.sheet.weather ?? null, states: Object.fromEntries(scene.sheet.features.map((row) => [row.key, row.state ?? null])),
      shapes: Object.fromEntries(scene.sheet.features.map((row) => [row.key, row.shape ?? null])) }
    : { summary: "", light: "", never: "", weather: null, states: {}, shapes: {} });
  const saveSheet = () => {
    if (!scene) return;
    // ENGINE_2D_1/2: the weather and each feature's state and shape are the owner's to set (absent = not recorded); the
    // server marks what the owner changed so a later sheet from the model keeps it.
    const sheet: SceneSheet = { ...scene.sheet, summary: draft.summary.trim(), light: draft.light.trim(), never: draft.never.split(/\n/).map((row) => row.trim()).filter(Boolean),
      weather: draft.weather, features: scene.sheet.features.map((row) => ({ ...row, state: draft.states[row.key] ?? null, shape: draft.shapes[row.key] ?? null })) };
    void send("scene.sheet.save", { locationId: scene.locationId, expectedRevision: scene.revision, sheet });
  };
  const token = (poi: Poi) => {
    if (poi.kind !== "person" || !poi.entityId) return <span className={[s.ring, poi.kind === "exit" ? s.ringExit : "", poi.approximate ? s.ringApprox : ""].join(" ")} aria-hidden="true" />;
    const url = anchorUrl({ kind: "entity", id: poi.entityId }, "portrait");
    const initials = poi.label.split(/\s+/).map((word) => word[0] ?? "").join("").slice(0, 2);
    return url ? <Art src={url} className={s.token} /> : <span className={s.token} aria-hidden="true">{initials}</span>;
  };

  return (
    <>
      <div ref={stage} className={s.stage} aria-label={c("Сцена", "Scene")} onPointerMove={(event) => { if (drag) { const point = pointAt(event); if (point) setDrag({ ...drag, ...point }); } }} onPointerUp={endDrag} onPointerCancel={() => setDrag(null)}>
        {art && <Art src={art} />}
        <div className={s.grain} aria-hidden="true" />
        <span className={s.artLabel}>{scene?.pictureId ? c("Сцена · условный фон", "Scene · illustrative background") : c("Сцена не нарисована", "Scene not drawn")}</span>
        <div className={s.layer}>
          {pois.map((poi) => {
            const live = drag?.id === poi.id ? drag : poi;
            const label = `${poi.label}${poi.approximate ? ` · ${c("примерно", "approximate")}` : ""}${poi.hidden ? ` · ${c("скрыто", "hidden")}` : ""}`;
            return (
              <button key={poi.id} type="button" className={[s.hotspot, drag?.id === poi.id ? s.hotspotDragging : ""].join(" ")} data-poi={poi.key} data-kind={poi.kind}
                style={{ left: pct(live.x!), top: pct(live.y!), opacity: poi.hidden ? 0.45 : 1 }} aria-label={label} aria-pressed={selected === poi.id}
                onPointerDown={(event) => { if (editing) { event.preventDefault(); setDrag({ id: poi.id, x: poi.x!, y: poi.y! }); } }}
                onClick={() => (editing ? setSelected(selected === poi.id ? null : poi.id) : intent(poiIntent(poi, language)))}
                onFocus={() => setSelected(poi.id)} onMouseEnter={() => setSelected(poi.id)} onMouseLeave={() => { if (!editing) setSelected(null); }}>
                {token(poi)}
                {selected === poi.id && <span className={s.tip} role="tooltip"><b>{poi.label}</b>{poi.note || (poi.kind === "exit" ? c("Выход", "An exit") : "")}{poi.approximate && <i> · {c("положение примерное", "position approximate")}</i>}</span>}
              </button>
            );
          })}
        </div>
        {location.id === snapshot.publicState.current_location_id && <SceneFrame play={play} live={live} />}
      </div>
      {status && <p className={`${s.note} ${status.warn ? s.warn : ""}`} role="status">{status.text}</p>}
      {scene && scene.sideList.length > 0 && (
        <p className={s.sideList}><span style={{ border: 0, padding: 0, color: "var(--muted)" }}>{c("Здесь также", "Also here")}:</span>{scene.sideList.map((item) => <span key={item}>{item}</span>)}</p>
      )}
      {!scene && (
        <div className={s.strip}>
          <span>{c("Сцена этого места ещё не подготовлена: лист из записей, картинка, проверка.", "This place's scene is not prepared yet: a sheet from the records, the picture, the check.")}</span>
          <button type="button" className={r.btnMain} disabled={preparing} aria-busy={preparing} onClick={() => void prepare(location.id)}>{c("Подготовить сцену", "Prepare the scene")} · {price}</button>
        </div>
      )}
      {pois.length === 0 && scene && scene.status !== "drawing" && <p className={`${r.small} ${r.muted}`}>{c("Точек пока нет: ничего из записей не найдено на картинке.", "No hotspots yet: nothing from the records was found in the picture.")}</p>}
      <ScenePlay snapshot={snapshot} play={play} onSaved={onSaved} nonce={draftNonce} live={live} onLiveView={setLive} preview={preview} />
      {scene && (
        <details className={s.tools}>
          <summary>{c("Ещё", "More")}</summary>
          <div className={s.toolsBody}>
            <SceneMismatches scene={scene} />
            <label className={s.field}>{c("Перерисовать с замечанием", "Redraw with a comment")}
              <input value={comment} onChange={(event) => setComment(event.target.value.slice(0, 300))} placeholder={c("Например: колодец ближе к центру", "For example: the well nearer the centre")} />
            </label>
            <div className={r.row}>
              <button type="button" className={r.btn} disabled={scene.status === "drawing"} onClick={() => void send("scene.redraw", { locationId: scene.locationId, comment: comment.trim() || null })}>{c("Перерисовать", "Redraw")} · {price}</button>
              <button type="button" className={r.btnGhost} aria-pressed={editing} onClick={() => { setEditing(!editing); setSelected(null); }}>{editing ? c("Готово", "Done") : c("Править точки", "Edit hotspots")}</button>
              {editing && selected && (() => { const poi = board.pois.find((row) => row.id === selected); return poi ? <button type="button" className={r.btnGhost} onClick={() => hide(poi, !poi.hidden)}>{poi.hidden ? c("Показать", "Show") : c("Скрыть", "Hide")}: {poi.label}</button> : null; })()}
            </div>
            {editing && <p className={`${r.small} ${r.muted}`}>{c("Перетащи точку на её место; нажатие выбирает точку.", "Drag a hotspot to its place; a tap selects it.")}</p>}
            <label className={s.field}>{c("Лист сцены: что здесь есть", "Scene sheet: what is here")}
              <textarea value={draft.summary} onChange={(event) => setSheetDraft({ ...draft, summary: event.target.value.slice(0, 1200) })} />
            </label>
            <label className={s.field}>{c("Свет", "Light")}
              <input value={draft.light} onChange={(event) => setSheetDraft({ ...draft, light: event.target.value.slice(0, 240) })} />
            </label>
            <label className={s.field}>{c("Чего здесь никогда нет (по строке)", "What is never here (one per line)")}
              <textarea value={draft.never} onChange={(event) => setSheetDraft({ ...draft, never: event.target.value.slice(0, 1500) })} />
            </label>
            <label className={s.field}>{c("Погода", "Weather")}
              <select value={draft.weather ?? ""} onChange={(event) => setSheetDraft({ ...draft, weather: (event.target.value || null) as SceneWeather | null })}>
                <option value="">{c("не записана", "not recorded")}</option>
                {SCENE_WEATHERS.map((row) => <option key={row} value={row}>{weatherWord(row, language)}</option>)}
              </select>
            </label>
            {scene.sheet.features.length > 0 && (
              <fieldset className={s.field} style={{ border: 0, padding: 0, margin: 0 }}>
                <legend>{c("Вид и состояние вещей", "What each thing looks like and is doing")}</legend>
                {scene.sheet.features.map((row) => (
                  <label key={row.key} className={r.row} style={{ justifyContent: "space-between" }}>
                    <span>{row.label}</span>
                    <span className={r.row}>
                      <select aria-label={c("Вид", "Shape")} value={draft.shapes[row.key] ?? ""} onChange={(event) => setSheetDraft({ ...draft, shapes: { ...draft.shapes, [row.key]: (event.target.value || null) as FeatureShape | null } })}>
                        <option value="">{c("вид не записан", "shape not recorded")}</option>
                        {FEATURE_SHAPES.map((shape) => <option key={shape} value={shape}>{featureShapeWord(shape, language)}</option>)}
                      </select>
                      <select aria-label={c("Состояние", "State")} value={draft.states[row.key] ?? ""} onChange={(event) => setSheetDraft({ ...draft, states: { ...draft.states, [row.key]: (event.target.value || null) as FeatureState | null } })}>
                        <option value="">{c("не записано", "not recorded")}</option>
                        {FEATURE_STATES.map((state) => <option key={state} value={state}>{featureStateWord(state, language)}</option>)}
                      </select>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            <div className={r.row}>
              <button type="button" className={r.btn} disabled={!sheetDraft} onClick={saveSheet}>{c("Сохранить лист", "Save the sheet")}</button>
              {scene.check && <span className={`${r.small} ${r.muted}`}>{c("Проверка", "Check")}: {scene.check.items.filter((row) => row.visible).length}/{scene.check.items.length} {c("найдено", "found")}{scene.check.contradictions.length ? ` · ${c("лишнее", "extra")}: ${scene.check.contradictions.map((row) => row.what).join(", ")}` : ""}</span>}
              {preview && pictures?.preview && <span className={`${r.small} ${r.muted}`}>{c("Просмотр", "Preview")}</span>}
            </div>
          </div>
        </details>
      )}
    </>
  );
}
