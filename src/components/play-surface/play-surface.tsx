"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { VisibleCheck } from "@/lib/gameplay/contracts";
import type { LiveTurnView } from "@/lib/gameplay/live-turn-client";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import { isUnresolved } from "@/lib/gameplay/client-state";
import { loadMapLayout } from "@/lib/map/placement-client";
import { emptyLive2dBoard, sceneOf, type Live2dBoard } from "@/lib/live2d/contracts";
import { defaultLive2dTransport } from "@/lib/live2d/client";
import { withCanonParents } from "@/lib/live2d/region-prep";
import { acceptIntent, stateIntents, type EngineState } from "@/lib/live2d/engine/bridge";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import { intentSentence, onlyVerb, thingOfIntent, verbsFor, VERB_WORDS, type SurfaceThing, type Verb } from "@/lib/live2d/engine/intent-sentence";
import { currentSession, heroOf, inCombat, partyOf, questsOf, worldClock } from "@/lib/ui/campaign-view";
import { layoutColumns, useSurfaceLayout, useWorldStylePrefs, type SurfaceLayout } from "@/lib/ui/world-style-prefs";
import { RecordBoundary } from "../persistent-records";
import { useCampaignData } from "../persistence-context";
import { useGameplayRuntime } from "../gameplay-runtime";
import { GameplayTurn } from "../gameplay-turn";
import { currentFrameTurnId, useLiveFrameTrigger, usePictures } from "../registry/live-frames";
import { DrawFrameButton, FramesSwitch, OpeningBatchLine } from "../registry/frames-switch";
import { CampaignCrumbs } from "../registry/shell";
import { MusicControl } from "../registry/music-player";
import { RegistryGame, heroLine, heroSummary } from "../registry/game-screen";
import { useAddressee, useTurnAftermath } from "../registry/turn-aftermath";
import { SessionEnd } from "../registry/session-end";
import { useSessionMemory } from "../session-memory-runtime";
import { useChrome, useDmSettings, type CampaignScreenId } from "../registry/shell";
import { Gauge, registry as r, useCopy } from "../registry/primitives";
import { activeEncounter, battleView } from "../live2d/battle/battle-model";
import { battleStateOf, defaultView, fightTokensOf, initiativeOfFight, mapViewOf, presentPeopleOf, regionStateOf, sceneStateOf, type SurfacePicture, type SurfaceView } from "./surface-states";
import { SEAM_LINE } from "@/lib/pictures/composite";
import { useKindTokenAsk, useKindTokenPictures, usePortraitPictures } from "./use-kind-tokens";
import { usePaintingPins } from "./use-painting-pins";
import { placeTopDown } from "@/lib/live2d-gl/place-top-down";
import { withThingsInSight } from "@/lib/live2d-gl/sight-things";
import { createGameViewModel } from "../persistent-game";
import { addressIntent } from "@/lib/live2d/engine/cell-address";
import { InitiativeCard } from "./initiative-card";
import type { BattleRoom } from "../live2d/engine/gl-battle-views";
import { defaultProjection, roomPeopleOf } from "@/lib/live2d-gl/room-people";
import { sameTimeline, timelineKey } from "@/lib/saves/client-state";
import { SurfaceBox, writeSentence } from "./surface-box";
import { usePlaceLifecycle } from "./use-place-lifecycle";
import { useWalk } from "./use-walk";
import { historyTurns, isBigReply, placeOnPicture, pulseKeysOf, speechLinesOf, topTurnId, turnSignals, turnToastOf, wordCount, type SpeechLine } from "./ribbon-model";
import { turnCards } from "./turn-cards";
import { DEFAULT_ACCENT, SpeechLines, TurnToast } from "./surface-cards";
import { EdgeCards } from "./edge-cards";
import { useTurnChoice } from "./choice-chips";
import { AskCard } from "../dice/ask-card";
import { LevelBar, LevelUpCard } from "../leveling/level-up-card";
import { levelingOf } from "@/lib/leveling/view";
import { arrivedOnPage } from "../dice/die-roll";
import { openAskOf } from "@/lib/gameplay/asked-check";
import { NarrationNamesProvider, StoryFocus, StoryText } from "../narration-names";
import { distinctSceneNames, type SceneEdit } from "@/lib/ui/scene-action";
import { IllustratedStage } from "./illustrated-stage";
import { pinScope } from "./illustrated-targets";
import { SceneJournal } from "./scene-journal";
import { LayoutSlider, Ribbon } from "./ribbon";
import { SceneThumb, StoryPartyCards, StoryTools } from "./story-rail";
import { STORY_SPLIT_FROM, TurnLayoutProvider, useMinWidth } from "../turn-layout";
import { aspectRatio, PictureComposer, type ComposedPicture } from "../registry/picture-composer";
import { useStyleLook } from "./use-style-look";
import { mapRefKey } from "@/lib/live2d/engine/lifecycle";
import { activeStyle, anchorFor } from "@/lib/visual-frame/pictures";
import { foeKindOf } from "@/lib/visual-frame/foe-kinds";
import { sideColorsOf } from "@/lib/visual-frame/palette";
import s from "./play-surface.module.css";
import { useDungeonPainting, useDungeonView } from "../live2d/dungeon/use-dungeon-view";

// TWO_HANDS_1 Part 1 (docs/TWO_HANDS.md §1, «one loop, two hands»): the play screen is the surface — the region or town
// map, the scene, or the battle, mounted by where the records put the party and whether a fight is on; the text box
// docked under the picture; the journal and the sheet as drawers. A click is a sentence that enters the same turn as
// typed text: hover names a thing, a click opens the verbs that fit it, the verb writes the sentence into the box, Enter
// sends it. No state lives here that is not on record: the view tabs and drawers are navigation only.
// MERGE_PLAY_2 contract 3 (amendment 5): the host takes `showAllHotspots`, `pulse`, `quietFocus`, `accent`.
const GlScene = dynamic(() => import("../live2d/engine/gl-scene"), { ssr: false });
const GlRegion = dynamic(() => import("../live2d/engine/gl-region"), { ssr: false });
// VIEWS_1: the Map tab is the place from above (the fight's top-down renderer, discs for the people); the Scene tab, once
// the place is painted, is the painting still — an <img> with DOM rings and tokens, no GL.
const GlPlaceMap = dynamic(() => import("../live2d/engine/gl-place-map"), { ssr: false });
// DUNGEON_1: the dungeon level as far as the torch reaches (canvas 2D, src/components/live2d/dungeon).
const DungeonMap = dynamic(() => import("../live2d/dungeon/dungeon-map"), { ssr: false });
const PaintedScene = dynamic(() => import("../live2d/engine/painted-scene"), { ssr: false });
// MERGE_PLAY_2B: the fight is EFFECTS_1's two views (top-down first; `V` flips to the room; the corner card on wide screens)
const GlBattleViews = dynamic(() => import("../live2d/engine/gl-battle-views").then((module) => module.GlBattleViews), { ssr: false });

/** The «Game» route: the surface in the 2D or hybrid position, or — the slider's classic position, remembered per campaign
 * on this device (MERGE_PLAY_2 amendment 7; TWO_HANDS_1's «Text only» became this stop) — the classic screen. */
export function PlaySurfaceRoute() {
  return <RecordBoundary>{(data) => <SurfaceOrText key={JSON.stringify([data.campaign.id, timelineKey(data.timeline)])} data={data} />}</RecordBoundary>;
}

function SurfaceOrText({ data }: { data: CampaignSnapshot }) {
  const { layout, setLayout } = useSurfaceLayout(data.campaign.id);
  // The surface position the classic stop returns to (this page; 2D after a reload).
  const [back, setBack] = useState<Exclude<SurfaceLayout, "classic">>("2d");
  const choose = (next: SurfaceLayout) => {
    if (layout !== "classic") setBack(layout);
    else if (next !== "classic") setBack(next);
    setLayout(next);
  };
  if (layout === "classic") return (
    <>
      <div className={s.textToggle} data-layout="classic">
        <LayoutSlider layout="classic" onChange={choose} back={back} />
      </div>
      <RegistryGame data={data} />
    </>
  );
  return <PlaySurface data={data} layout={layout} onLayout={choose} />;
}

type Picked = { thing: SurfaceThing; verbs: Verb[]; destination: string | null };

/** The place a «go» intent leads to: a map mark, a scene's way out, or the way out a scene's exit hotspot stands for. */
function destinationOf(state: EngineState, text: string): string | null {
  if (state.kind === "region") return state.marks.find((row) => row.intent === text)?.locationId ?? null;
  if (state.kind !== "scene") return null;
  const exit = state.exits.find((row) => row.intent === text);
  if (exit) return exit.locationId;
  const hotspot = state.hotspots.find((row) => row.intent === text && row.kind === "exit");
  return hotspot ? state.exits.find((row) => row.poiKey === hotspot.key)?.locationId ?? null : null;
}

const QUIET_KEY = "rpg-surface-quiet-v1";
/** «Quiet» (sketch only, paint on demand): remembered on this device. */
function useQuietPictures() {
  const [value, setValue] = useState(false);
  useEffect(() => { let stored = false; try { stored = window.localStorage.getItem(QUIET_KEY) === "1"; } catch { /* default */ } if (stored) queueMicrotask(() => setValue(true)); }, []);
  const set = (next: boolean) => { setValue(next); try { window.localStorage.setItem(QUIET_KEY, next ? "1" : "0"); } catch { /* this page only */ } };
  return { value, set };
}

/** The picture's box in CSS pixels (for the speech lines by the figures). */
function useBoxSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box) setSize((old) => (old && old.width === Math.round(box.width) && old.height === Math.round(box.height) ? old : { width: Math.round(box.width), height: Math.round(box.height) }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** The renderers' callbacks where nothing listens (the Story layout's scene, opened over the story). */
const ignore = () => {};

/** A key pressed outside any text field (the page flip's key never fights typing). */
const typingTarget = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  return !!element && (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName));
};

function PlaySurface({ data, layout, onLayout }: { data: CampaignSnapshot; layout: Exclude<SurfaceLayout, "classic">; onLayout: (next: SurfaceLayout) => void }) {
  const c = useCopy();
  const chrome = useChrome();
  const runtime = useGameplayRuntime();
  const play = runtime.play;
  const pictures = usePictures();
  const campaignId = data.campaign.id;
  const language: EngineLanguage = c.language === "ru" ? "ru" : "en";
  // VIEWS_1 Part 5: «Story» — the story column in the middle; the rail at the right holds the place from above, the scene's
  // thumbnail (it opens the scene over the story) and the party's cards; nothing else on the screen.
  const story = layout === "story";
  // FIX_FROM_FLAGS_1 Part 1 (flag 2): Story takes the window's width — two columns from 1800 px (the picture and the card
  // beside the prose), one column with the picture above the prose below that.
  const [reading, setReading] = useState(false);
  const [tableTools, setTableTools] = useState(false);
  const toolsFit = useMinWidth(530);
  useEffect(() => {
    try { if (window.localStorage.getItem("rpg-story-reading") === "1") queueMicrotask(() => setReading(true)); } catch { /* local preference */ }
  }, []);
  const turnPage = () => {
    setReading(!reading);
    try { window.localStorage.setItem("rpg-story-reading", reading ? "0" : "1"); } catch { /* this session */ }
  };
  const theatre = story && !reading;
  const storyWide = useMinWidth(STORY_SPLIT_FROM) && story && !theatre;
  const turnLayout = useMemo(() => ({ split: storyWide, pictureFirst: story && !storyWide }), [story, storyWide]);
  const href = (screen: CampaignScreenId) => chrome?.href?.(screen) ?? `/campaigns/${encodeURIComponent(campaignId)}/${screen}`;
  // MERGE_PLAY_2 contract 4: Settings → World style on this device (the grade's strength, «Show all hotspots», N).
  const prefs = useWorldStylePrefs(campaignId);
  // Contract 5: the state builders fill the painting's grade from the campaign's reference at this strength.
  // The look (the style reference's palette and mean saturation/value; amendment 4) is read once per campaign and style.
  const look = useStyleLook(campaignId, pictures ? activeStyle(pictures.board)?.id ?? null : null);
  const grade = useMemo(() => ({ gradeStrength: prefs.gradeStrength, look }), [prefs.gradeStrength, look]);

  // The records the screens are drawn from: the 2D board (sheets, hotspots, the region prep) and the atlas placements.
  const [board, setBoard] = useState<Live2dBoard>(() => emptyLive2dBoard(campaignId));
  const [placements, setPlacements] = useState<MapPlacement[]>([]);
  const [boardLoaded, setBoardLoaded] = useState(false);
  const [boardRevision, setBoardRevision] = useState<number | null>(null);
  const requestId = useRef(0);
  const revision = data.publicState.revision;
  const refreshBoard = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const next = await defaultLive2dTransport.board(campaignId);
      if (id !== requestId.current) return;
      setBoard(next);
      setBoardLoaded(true);
      setBoardRevision(revision);
    } catch { /* keep the last board on screen, but don't save it as a new visit */ }
  }, [campaignId, revision]);
  useEffect(() => {
    let alive = true;
    void loadMapLayout(campaignId).then((layout) => { if (alive) setPlacements(layout.placements); }, () => {});
    queueMicrotask(() => { if (alive) void refreshBoard(); });
    return () => { alive = false; };
  }, [campaignId, refreshBoard, data.publicState.revision, data.timeline?.epoch]);

  const tree = useMemo(() => withCanonParents(data, board.regionMaps), [data, board.regionMaps]);
  const fighting = !!activeEncounter(play);
  const currentId = data.publicState.current_location_id ?? null;
  const presentIds = play?.configuration?.presentEntityIds ?? null;
  const auto = useMemo(() => defaultView({ tree, placements, fighting }), [tree, placements, fighting]);
  // A view the player chose (a tab, a settlement's map, a crumb) lasts until the records move the party or a fight starts.
  const basis = `${currentId}:${fighting}`;
  const [chosen, setChosen] = useState<{ view: SurfaceView; basis: string } | null>(null);
  // Part 3: while the party walks, the map that holds both places is the view (the walk decides when the place opens).
  // MAPS_2 Part 2: every disc carries its portrait — the hero's and the companions' in the fight too — and a foe with none
  // takes their kind's token (asked for once when a kind has none yet)
  const portraitPictureOf = usePortraitPictures(pictures);
  const kindTokenOf = useKindTokenPictures(pictures);
  const fightTokens = useMemo(() => (fighting ? fightTokensOf({ play, snapshot: data, portraitOf: portraitPictureOf, kindTokenOf }) : null), [fighting, play, data, portraitPictureOf, kindTokenOf]);
  useKindTokenAsk(pictures, fightTokens?.missingKinds ?? []);
  const fight = useMemo(() => (fighting ? battleStateOf({ ...grade, play, snapshot: data, board, language, tokens: fightTokens?.tokens ?? null }) : null), [fighting, play, data, board, language, grade, fightTokens]);
  const [heading, setHeading] = useState<{ id: string; basis: string } | null>(null);
  const toward = heading && heading.basis === basis ? heading.id : null;
  const busy = !!play?.turns.some(isUnresolved);
  const committed = play?.turns.filter((turn) => turn.status === "committed").length ?? 0;
  const walk = useWalk({ tree, placements, currentId, busy, committed, battle: fight });
  // A turn committed that this page did not watch open (another tab, a mechanic step): the records are read again, so
  // the surface follows where the record puts the party.
  const { refresh: refreshRecords } = useCampaignData();
  const lastCommitted = useRef(committed);
  useEffect(() => {
    if (committed > lastCommitted.current) void refreshRecords?.().catch(() => {});
    lastCommitted.current = committed;
  }, [committed, refreshRecords]);
  // VIEWS_1 Part 5: the Story rail's map is the place from above (in a fight, the fight; on a walk, the walk's map)
  const storyPlace = useMemo((): SurfaceView | null => (story && !fighting && currentId ? { kind: "place", locationId: currentId } : null), [story, fighting, currentId]);
  const view = walk.view ?? storyPlace ?? (chosen && chosen.basis === basis ? chosen.view : auto);
  const choose = (next: SurfaceView) => { setChosen({ view: next, basis }); setPicked(null); };
  const mapView = useMemo(() => mapViewOf({ tree, placements }), [tree, placements]);
  // VIEWS_1 Part 3: the third tab is «Town» in a settlement, «Region» outside one
  const townWord = mapView.kind === "map" && mapView.scale === "town" ? c("Город", "Town") : c("Край", "Region");

  // MAPS_2 Part 1: the pins pass of the place's painting — from the painting's row when the board has it, else asked once
  const viewPlaceId = view.kind === "scene" || view.kind === "place" ? view.locationId : null;
  const viewPictureId = viewPlaceId ? sceneOf(board, viewPlaceId)?.pictureId ?? null : null;
  const viewPictureRow = viewPictureId ? pictures?.board.pictures.find((row) => row.id === viewPictureId) ?? null : null;
  const askedPins = usePaintingPins({ campaignId, locationId: viewPlaceId, pictureId: viewPictureId, known: !!viewPictureRow?.review?.pins || (!!viewPictureRow && viewPictureRow.status !== "ready") });
  const pictureOf = useCallback((pictureId: string): SurfacePicture => {
    // Same origin (the renderer draws it as a texture): the place's painting through the lifecycle's own door. The scene
    // record's picture id is enough (the server sets it only on a ready painting); the pictures board, read on its own
    // schedule, only gives the exact size when it already has the row (Nano Banana Pro's 16:9 1K otherwise).
    const picture = pictures?.board.pictures.find((row) => row.id === pictureId && row.status === "ready");
    return { url: `/api/place/picture?campaignId=${encodeURIComponent(campaignId)}&pictureId=${encodeURIComponent(pictureId)}`, width: picture?.width ?? 1376, height: picture?.height ?? 768,
      pins: picture?.review?.pins ?? askedPins(pictureId) };
  }, [pictures, campaignId, askedPins]);
  const scene = useMemo(() => (view.kind === "scene" || view.kind === "place" ? sceneStateOf({ ...grade, snapshot: data, board, locationId: view.locationId, presentIds, language, picture: pictureOf }) : null),
    [view, data, board, presentIds, language, pictureOf, grade]);
  // VIEWS_1 Part 1: everyone present — the hero, the companions present, the others the turn names — with their portraits
  const portraitOf = useCallback((entityId: string) => portraitPictureOf(entityId)?.url ?? null, [portraitPictureOf]);
  const heroId = heroOf(data, play)?.id ?? null;
  const companionIds = useMemo(() => partyOf(data, play).filter((row) => row.present).map((row) => row.entity.id), [data, play]);
  // FIX_FROM_FLAGS_1 Part 2 (flag 1b): a person with a cut-out — their own token picture (a keyed figure the app cut), or
  // for a stranger their kind's — stands as a painted figure on the painting and the maps; the ring with the face else
  const cutoutOf = useCallback((entity: { id: string; name: string; kind: string }) => {
    if (!pictures) return null;
    const own = anchorFor(pictures.board, { kind: "entity", id: entity.id }, "token").picture;
    const url = own ? pictures.tokenUrlFor(own) : null;
    if (url) return url;
    const kind = entity.kind === "npc" ? foeKindOf({ kind: null, name: entity.name }) : null;
    return kind ? kindTokenOf(kind)?.url ?? null : null;
  }, [pictures, kindTokenOf]);
  const presentPeople = useMemo(() => presentPeopleOf({ snapshot: data, heroId, companionIds, presentIds, portraitOf, cutoutOf }), [data, heroId, companionIds, presentIds, portraitOf, cutoutOf]);
  // the place from above (the Map tab), and the same cells as points on the painting (the Scene tab's tokens)
  const topDown = useMemo(() => (scene ? placeTopDown({ scene: scene.sketch, present: presentPeople, language }) : null), [scene, presentPeople, language]);
  // MAPS_2 Part 3: the things in sight — the latest committed game turn's list, on the party's own place from above; a new
  // turn's list replaces it, so a thing leaves when the narration says so or the beat ends without it
  const sightList = useMemo(() => play?.turns.filter((turn) => turn.mode === "game" && turn.status === "committed").at(-1)?.inSight ?? null, [play]);
  const placeThings = useMemo(() => (topDown && view.kind === "place" && view.locationId === currentId ? withThingsInSight(topDown, sightList).things : []), [topDown, view, currentId, sightList]);
  const sceneTokens = useMemo(() => {
    if (!topDown || !scene) return [];
    // a person with their own hotspot stands where the painting's hotspot is (the records, the ruler's), the rest by their cell
    return topDown.tokens.map((row) => { const own = row.hotspot ? scene.state.hotspots.find((item) => item.key === row.hotspot) : undefined; return own ? { ...row, point: { x: own.x, y: own.y } } : row; });
  }, [topDown, scene]);

  // The box: the same composer, the same draft, the same turn as the text screen.
  const dmSettings = useDmSettings(campaignId);
  const present = partyOf(data, play).filter((row) => row.present);
  const { resolveSend, chip: addresseeChip, setDraft } = useAddressee({ present: present.map((row) => row.entity), combat: inCombat(play) });
  // MERGE_PLAY_2B: the words in the box — «go to (7, 3)» names a cell, marked on the grid as a click would mark it
  const [draftText, setDraftText] = useState("");
  const editor = useRef<SceneEdit | null>(null);
  const [focus, setFocus] = useState<{ scope: string; key: string | null; hover: string | null } | null>(null);
  const onDraftText = useCallback((text: string) => { setDraft(text); setDraftText(text); }, [setDraft]);
  const [liveView, setLiveView] = useState<LiveTurnView | null>(null);
  const { liveBlock, moment } = useTurnAftermath({ play, live: liveView, mode: "game", dmSettings });
  // MERGE_ROUND_1 item 4: the frames setting applies on this surface too (it was Classic's panel alone): «every turn»
  // draws each turn's frame, «on request» nothing on its own; the button draws one; the frame shows in its turn.
  useLiveFrameTrigger(liveView, play, pictures);
  const frameTurnId = currentFrameTurnId(play, liveView);
  const [nonce, setNonce] = useState(0);
  // The «go» sentence the surface wrote and the place it names: when that sentence is sent, the figure sets out.
  const sentFor = useRef<{ id: string; text: string } | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  // VIEWS_1 Part 5: the scene opened from the Story rail's thumbnail (over the story; Esc or × closes it)
  const [sceneOpen, setSceneOpen] = useState(false);
  useEffect(() => {
    if (!sceneOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setSceneOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sceneOpen]);
  // PICTURE_COMPOSER_1: a composed picture opens over the story as the scene does (Esc or × closes it; it stays in its turn)
  const [composed, setComposed] = useState<ComposedPicture | null>(null);
  useEffect(() => {
    if (!composed) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setComposed(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [composed]);
  const storyComposer = story
    ? <PictureComposer data={data} play={play} live={liveView} where="story" className={s.toolChip} onQueued={(next) => { setSceneOpen(false); setComposed(next); }} /> : null;
  const [drawer, setDrawer] = useState<"journal" | "sheet" | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const [ready, setReady] = useState<string | null>(null);
  // Part 2: where the party is heading (`heading` above: the place a «go» sentence names), until the records move the party.
  const quiet = useQuietPictures();
  // MERGE_PLAY_2 amendment 6: the region and town maps enter the same lifecycle (the map on screen, the region, the town ahead).
  const mapOnScreen = useMemo(() => (view.kind === "map" ? { scale: view.scale, anchorId: view.anchorId } : null), [view]);
  const lifecycle = usePlaceLifecycle({ campaignId, snapshot: data, tree, board, refreshBoard, turnOpen: busy, onScreen: view.kind === "scene" || view.kind === "place" ? view.locationId : null,
    toward, quiet: quiet.value, presentIds, language, loaded: boardLoaded, placements, mapOnScreen });
  const travel = walk.view ? walk.travel : null;
  // VIEWS_1 Part 3: the hero's token on the town or region map (the portrait, else the initial)
  const heroEntity = heroOf(data, play);
  const heroPortrait = heroEntity ? portraitOf(heroEntity.id) : null;
  const heroDisc = useMemo(() => (heroEntity ? { name: heroEntity.name, initials: (heroEntity.name.trim()[0] ?? "?").toLocaleUpperCase(), portrait: heroPortrait } : null), [heroEntity, heroPortrait]);
  // MAPS_2 Part 2 item 6: the companions present stand on the stop beside the hero (their portraits, else the initial)
  const companionDiscs = useMemo(() => partyOf(data, play).filter((row) => row.present && row.entity.id !== heroEntity?.id)
    .map((row) => ({ name: row.entity.name, initials: (row.entity.name.trim()[0] ?? "?").toLocaleUpperCase(), portrait: portraitOf(row.entity.id) })), [data, play, heroEntity, portraitOf]);
  const paintingOf = lifecycle.mapPaintingOf;
  const region = useMemo(() => (view.kind === "map" ? regionStateOf({ ...grade, tree, placements, board, scale: view.scale, anchorId: view.anchorId, language, travel, paintingOf }) : null),
    [view, tree, placements, board, language, travel, grade, paintingOf]);
  const battle = view.kind === "battle" ? walk.walkedBattle : null;
  const markedCell = useMemo(() => (battle ? addressIntent(battle.reach, draftText)?.cell ?? null : null), [battle, draftText]);
  // MERGE_PLAY_2B: the room the fight stands in — the place's own scene (its sheet, its painting) with the fight's people
  // matched by record; none while the place has no sheet (the grid alone, no flip)
  const fightScene = useMemo(() => (battle && currentId ? sceneStateOf({ ...grade, snapshot: data, board, locationId: currentId, presentIds, language, picture: pictureOf }) : null),
    [battle, currentId, data, board, presentIds, language, pictureOf, grade]);
  const room = useMemo((): BattleRoom | null => {
    if (!battle || !fightScene) return null;
    const projection = defaultProjection(battle.grid);
    return { scene: fightScene.state, people: roomPeopleOf(battle, fightScene.state, projection), projection };
  }, [battle, fightScene]);
  const current: EngineState | null = scene?.state ?? region ?? battle;
  const currentRef = useRef(current);
  useEffect(() => { currentRef.current = current; }, [current]);

  const placeStage = view.kind === "scene" || view.kind === "place" ? lifecycle.stages.get(view.locationId) ?? null : null;
  // a6: the stage of the map on screen (unknown → unpainted → painting → painted → detailed), for the checks and the walk.
  const mapStage = mapOnScreen ? lifecycle.mapStages.get(mapRefKey(mapOnScreen))?.stage ?? "" : "";
  // Part 2 item 5: the painting fades in over the sketch (≈ 1 s; reduced motion: a cut); hotspots live throughout.
  const [fading, setFading] = useState<{ sketch: EngineSceneState; until: number } | null>(null);
  const shownRef = useRef<EngineSceneState | null>(null);
  useEffect(() => {
    const previous = shownRef.current;
    shownRef.current = scene?.state ?? null;
    if (!previous || !scene || previous.picture || !scene.state.picture || previous.title !== scene.state.title) return;
    const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    queueMicrotask(() => setFading({ sketch: previous, until: Date.now() + 1100 }));
    const timer = setTimeout(() => setFading(null), 1100);
    return () => clearTimeout(timer);
  }, [scene]);

  const insertNoun = (word: string) => {
    const edited = editor.current?.insert(word);
    setNote(edited ? null : c("Не удалось вставить слово. Черновик сохранён.", "Could not insert the word. Your draft is unchanged."));
  };
  const write = useCallback((text: string, submit = false) => {
    if (draftText.trim() && draftText.trim() !== text.trim()) {
      if (!submit) {
        const edited = editor.current?.insert(text);
        setNote(edited ? null : c("Черновик оставлен без изменений.", "Draft left unchanged."));
        if (edited) { setPicked(null); setSceneOpen(false); }
        return false;
      }
      if (!window.confirm(c("Заменить черновик и отправить это действие?", "Replace your draft and submit this action?"))) return false;
    }
    setPicked(null);
    // a sentence written from the opened scene goes to the box under the story: the scene closes to show it
    setSceneOpen(false);
    if (busy || !play || !sameTimeline(data.timeline, play.timeline) || !writeSentence({ campaignId, timeline: data.timeline, text, expectedText: draftText })) {
      setNote(c("Не удалось вставить фразу. Проверь текущий ход и черновик.", "Could not insert the sentence. Check the current turn and draft."));
      return false;
    }
    setNote(null);
    setNonce((value) => value + 1);
    setFocusNonce((value) => value + 1);
    return true;
  }, [busy, campaignId, data.timeline, play, c, draftText]);
  const onIntent = useCallback((message: { key: string; text: string }) => {
    const state = currentRef.current;
    const text = state ? acceptIntent(state, message) : null;
    if (!state || !text) return;
    const thing = thingOfIntent(state, text);
    if (!thing) { write(text); return; } // a battle cell: the legal move as it is
    const only = onlyVerb(thing);
    const destination = destinationOf(state, text);
    if (only) { const text = intentSentence(thing, only, language).text; write(text); if (only === "go" && destination) { setHeading({ id: destination, basis }); sentFor.current = { id: destination, text }; } }
    else setPicked({ thing, verbs: verbsFor(thing), destination });
  }, [write, language, basis]);
  const onDrawn = useCallback((key: string) => setDrawn(key), []);

  const memory = useSessionMemory();
  const session = currentSession(data);
  const boundary = memory.snapshot?.currentBoundary;
  const loopRuntime = !dmSettings || dmSettings.runtime === "dm-loop-v1";
  const sessionClosed = loopRuntime && !!session && (session.status === "closed" || (boundary?.sessionId === session.id && boundary.state !== "continued"));
  const title = scene?.state.title ?? region?.title ?? battle?.title ?? data.locations.find((row) => row.id === currentId)?.name ?? data.campaign.title;
  const viewName = view.kind === "battle" ? "battle" : view.kind === "scene" ? "scene" : view.kind === "place" ? "place" : view.scale;
  // VIEWS_1: what the screen draws and acknowledges — the place's grid on the Map tab, else the state itself
  const stateKey = view.kind === "place" ? topDown?.state.key ?? "" : current?.key ?? "";
  const painted = view.kind === "scene" && !!scene?.state.picture;

  // ---- MERGE_PLAY_2 amendment 7: the ribbon, the big reply, the cards, the speech lines, the pulse ----
  const hero = heroOf(data, play);
  const turns = useMemo(() => play?.turns ?? [], [play]);
  const topId = topTurnId(turns, liveView?.operationId ?? null);
  const topTurn = turns.find((turn) => turn.id === topId) ?? null;
  const liveTop = liveView && liveView.operationId === topId ? liveView : null;
  // The saved story turn of the top (its narration names things and people; its record holds the rolls and changes).
  const savedTop = topTurn?.status === "committed" ? topTurn : null;
  const dungeon = useDungeonView(campaignId, currentId, language, savedTop?.id ?? null);
  const dungeonPainting = useDungeonPainting(campaignId, dungeon.here ? currentId : null, savedTop?.id ?? null);
  const narration = savedTop?.narration ?? null;
  // MERGE_PLAY_2B amendment 11: the choice the top turn ends on — chips in the ribbon; a split is also clicked on the grid,
  // and Enter (or «Send») sends it as the sentence.
  const [sendRequest, setSendRequest] = useState<{ text: string; revision: number } | null>(null);
  const consumeSend = useCallback(() => setSendRequest(null), []);
  const sendSentence = useCallback((text: string) => {
    if (play && write(text, true)) setSendRequest({ text, revision: play.revision });
  }, [play, write]);
  const turnChoice = useTurnChoice(savedTop, write, sendSentence, c.language === "ru");
  // CHECK_TURN_1 Part 1: the turn ended on the hero's check — its card waits in the ribbon for the player's Roll.
  const openAsk = useMemo(() => openAskOf(turns), [turns]);
  const rollHere = (line: string) => {
    if (!openAsk || openAsk.state !== "open") return;
    if (!editor.current) {
      setNote(c("Бросок пока недоступен. Проверка и черновик сохранены.", "Roll unavailable. The check and draft are still here."));
      return;
    }
    return editor.current.roll(openAsk.ask.id, line);
  };
  const askCard = openAsk ? <AskCard key={openAsk.ask.id} ask={openAsk.ask} busy={busy || sessionClosed || !!play?.startupPending} rolling={openAsk.state === "rolling"} onRoll={rollHere} /> : null;
  // LEVELING_1 Part 2: the level bar, and the «Level up» card waiting for the player's moment (never mid-turn).
  const level = useMemo(() => levelingOf(turns), [turns]);
  const levelCard = level ? <>{level.leveling.card && <LevelUpCard key={`${level.leveling.heroId}:${level.leveling.card.level}`} leveling={level.leveling} busy={busy} taking={level.taking} onTake={sendSentence} />}<LevelBar leveling={level.leveling} /></> : null;
  // §6 item 3: a big reply this page watched arrive (never one only read back after a reload) opens the page until
  // the next turn; the key or the head's button flips it by hand.
  const signals = savedTop ? turnSignals(savedTop.changes) : turnSignals(liveTop?.changes);
  const fightStarted = signals.fightStarted;
  const bigAuto = !!liveTop && isBigReply({ words: wordCount(liveTop.text || topTurn?.narration || ""), threshold: prefs.bigReplyWords, ...signals });
  const [flip, setFlip] = useState<{ turnId: string | null; open: boolean } | null>(null);
  // (the Story layout has no picture to fold away: the page is its normal state)
  const pageOpen = !story && (flip && flip.turnId === topId ? flip.open : bigAuto);
  const flipPage = useCallback(() => setFlip({ turnId: topId, open: !pageOpen }), [topId, pageOpen]);
  const flipRef = useRef(flipPage);
  useEffect(() => { flipRef.current = flipPage; }, [flipPage]);
  useEffect(() => {
    // «F» (by its key position, any layout) flips picture ↔ page — only while no text field has the focus.
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyF" || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || typingTarget(event.target)) return;
      event.preventDefault();
      flipRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // §6 item 5: while the box has the focus the hotspots go quiet (contract 3), and on a phone the picture folds to a strip.
  const [typing, setTyping] = useState(false);
  // The cards of the top turn at the picture's edge (amendment 9), put away by the reader for that turn.
  const cardWords = useMemo(() => ({ sheet: c("лист и снаряжение", "sheet and gear"), formula: c("формула", "formula"), cap: c("предел бонусов", "bonus cap") }), [c]);
  const cards = useMemo(() => (topTurn ? turnCards(topTurn, { heroId: hero?.id ?? null, words: cardWords }) : []), [topTurn, hero?.id, cardWords]);
  const [cardsGone, setCardsGone] = useState<string | null>(null);
  // CHECK_TURN_1 Part 2: the dice of a turn this page watched arrive tumble once; a turn read back after a reload is settled.
  const freshTop = !!topTurn && arrivedOnPage(topTurn.created_at);
  const shownCards = useMemo(() => (topTurn && cardsGone !== topTurn.id ? cards.map((card) => (freshTop && (card.kind === "roll" || card.kind === "damage") ? { ...card, fresh: true } : card)) : []),
    [topTurn, cardsGone, cards, freshTop]);
  // §6 item 2: the things the narration names pulse once; the people's lines go by their figures.
  const hotspots = scene?.state.hotspots;
  const pulseList = useMemo(() => (hotspots ? pulseKeysOf(narration, hotspots) : []), [narration, hotspots]);
  const pulseKey = `${savedTop?.id ?? ""}|${pulseList.join(",")}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the same names for the same turn are the same pulse (one array)
  const pulse = useMemo(() => pulseList, [pulseKey]);
  const people = scene?.state.people;
  const speech = useMemo(() => (people && view.kind === "scene" ? speechLinesOf(narration, people.map((row) => ({ key: row.poiKey ?? row.name, name: row.name, side: row.side, x: row.x, y: row.y }))) : []), [narration, people, view.kind]);
  const pictureRef = useRef<HTMLDivElement>(null);
  const box = useBoxSize(pictureRef);
  const aspect = scene?.state.picture ? scene.state.picture.width / scene.state.picture.height : 16 / 9;
  const placeLine = useCallback((line: SpeechLine) => (box ? placeOnPicture(line, box, aspect) : null), [box, aspect]);
  // Amendment 9: «Your turn, Bren» when the initiative reaches a character the player controls.
  const encounter = activeEncounter(play);
  const toast = useMemo(() => {
    if (!play || !encounter) return null;
    const fightView = battleView(play, data, encounter);
    const active = fightView.active;
    return turnToastOf({ encounterId: encounter.id, round: encounter.round, active: active ? { participantId: active.participantId, entityId: active.entityId, name: active.name } : null,
      controlledIds: play.configuration?.controlledEntityIds?.length ? play.configuration.controlledEntityIds : hero ? [hero.id] : [] });
  }, [play, encounter, data, hero]);
  // MERGE_PLAY_2B Part 2 item 4: the initiative card, once, on the turn that opened the fight; folded, the order stays as
  // the turn-order row along the picture's top
  const encounterId = encounter?.id ?? null;
  // (initiativeShowKey's rule, written inline: a call taking topId would cost the React Compiler the memos above)
  const initiativeKey = fightStarted && encounterId && topId ? `${encounterId}:${topId}` : null;
  const initiativeCard = initiativeKey ? <FightInitiative key={initiativeKey} play={play} data={data} fight={fight} topTurn={topTurn} ru={c.language === "ru"} /> : null;
  // Contract 6: the one status-line helper, in the ribbon's head.
  const clock = worldClock(play?.worldMinutes, c.language === "ru" ? "ru" : "en", play?.restRecords, { hour: true });
  const history = useMemo(() => historyTurns(turns, topId), [turns, topId]);
  // VIEWS_1 (bug 8): the approved opening is the ribbon's first entry, as Classic shows it above the story
  const gameView = useMemo(() => createGameViewModel(data, play), [data, play]);
  const openingText = gameView.showOpening && gameView.story ? gameView.story : null;
  // The campaign's accent (amendment 5: «a small warm dot … the campaign's accent»): the palette's warm side colour
  // (legible on the charcoal, sideColorsOf), bronze when the campaign has no look yet.
  const sides = useMemo(() => sideColorsOf(look?.palette), [look]);
  const accent = sides?.foe ?? DEFAULT_ACCENT;
  const companionRolls = dmSettings?.options?.companionRolls ?? "dm";
  const quietProps = { showAllHotspots: prefs.showAllHotspots, quietFocus: typing, accent };
  // the clicked thing's verbs: on the picture, or over the scene opened from the Story rail
  const actionRow = picked && (
    <div className={s.row} role="group" aria-label={picked.thing.label} data-testid="action-row">
      <b>{picked.thing.label}</b>
      {picked.verbs.map((verb) => (
        <button key={verb} type="button" data-verb={verb} onClick={() => { const text = intentSentence(picked.thing, verb, language).text; write(text); if (verb === "go" && picked.destination) { setHeading({ id: picked.destination, basis }); sentFor.current = { id: picked.destination, text }; } }}>{VERB_WORDS[language][verb]}</button>
      ))}
      <button type="button" className={s.close} aria-label={c("Закрыть", "Close")} onClick={() => setPicked(null)}>×</button>
    </div>
  );
  const illustrated = theatre && view.kind === "place" && !dungeon.here && !!scene && !!topDown;
  const pinStorage = viewPictureId && viewPlaceId && data.timeline?.timelineId
    ? pinScope(campaignId, data.timeline.timelineId, data.timeline.epoch, viewPlaceId, viewPictureId) : undefined;
  const focusScope = JSON.stringify([campaignId, data.timeline?.timelineId, data.timeline?.epoch, viewPlaceId, scene?.revision]);
  const selection = focus?.scope === focusScope ? focus : null;
  const select = (key: string | null) => setFocus({ scope: focusScope, key, hover: null });
  const hover = (key: string | null) => setFocus((old) => ({
    scope: focusScope, key: old?.scope === focusScope ? old.key : null, hover: key,
  }));
  const focused = selection?.hover ?? selection?.key ?? null;
  const names = useMemo(() => distinctSceneNames([
    ...(scene?.state.hotspots ?? []).map((t) => ({ key: t.key, name: t.label })),
    ...sceneTokens.map((t) => ({ key: t.hotspot ?? t.entityId ?? t.ref, name: t.name, entityId: t.entityId })),
    ...placeThings.map((t) => ({ key: t.key, name: t.name })),
  ]), [scene, sceneTokens, placeThings]);
  const ownedKeys = useMemo(() => board.pois.filter((p) => p.locationId === currentId && p.source === "owner" && !p.hidden).map((p) => p.key), [board, currentId]);
  const pictureBox = (
    <div className={s.picture} ref={pictureRef} data-testid="surface-picture">
      {scene && view.kind === "scene" && fading && <div className={s.gl} aria-hidden="true" inert><GlScene state={fading.sketch} variant="b" onReady={() => {}} onDrawn={() => {}} onIntent={() => {}} {...quietProps} /></div>}
      {/* VIEWS_1 Part 2: a painted place is its painting, still — no GL pass over it; before the painting lands, the sketch */}
      {scene && view.kind === "scene" && (scene.state.picture
        ? <div className={`${s.gl} ${fading ? s.fadeIn : ""}`}><PaintedScene state={{ ...scene.state, picture: scene.state.picture }} tokens={sceneTokens} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} pulse={pulse} {...quietProps} /></div>
        : <div className={s.gl}><GlScene state={scene.state} variant="b" onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} pulse={pulse} {...quietProps} /></div>)}
      {/* VIEWS_1 Part 1: the Map tab — the place from above, everyone present on their cells */}
      {view.kind === "place" && dungeon.here && <div className={s.gl}><DungeonMap levels={dungeon} onDraft={write} onReady={setReady} onDrawn={onDrawn} paintingUrl={dungeonPainting} /></div>}
      {scene && topDown && view.kind === "place" && !dungeon.here && <div className={s.gl}><GlPlaceMap place={topDown} sceneKey={scene.state.key} compact={story && !theatre} painting={illustrated ? null : scene.state.picture ?? null}
        inspect={illustrated ? select : undefined} highlight={illustrated ? focused : null} onFocusCell={illustrated ? hover : undefined} things={placeThings} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} /></div>}
      {region && <div className={s.gl}><GlRegion state={region} fill hero={heroDisc} companions={companionDiscs} sideColor={sides?.party ?? null} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} onOpen={(anchorId) => choose({ kind: "map", scale: "town", anchorId })} /></div>}
      {battle && <div className={s.gl}><GlBattleViews battle={battle} room={room} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} onDraft={write} markedCell={markedCell} split={turnChoice.split} /></div>}
      {scene && view.kind === "scene" && !pageOpen && <SpeechLines lines={speech} place={placeLine} turnKey={savedTop?.id ?? ""} />}
      {!current && (
        <div className={s.notice} role="status" data-testid="surface-empty">
          <div>
            <p>{view.kind === "scene" || view.kind === "place"
              ? c("Ведущий описывает это место; набросок появится, как только лист сцены будет записан. Ход можно писать как обычно.", "The DM is setting this place down; the sketch appears as soon as its scene sheet is written. Write your turn as usual.")
              : view.kind === "battle" ? c("Бой ещё не разложен на клетки.", "The fight is not on a grid yet.")
                : c("Записи ещё не дают карты.", "The records do not give a map yet.")}</p>
            {view.kind !== "map" && !story && <button type="button" className={r.btnGhost} onClick={() => choose(mapView)}>{townWord}</button>}
          </div>
        </div>
      )}
      {!story && <div className={s.bar}>
        <div className={s.tabs} role="group" aria-label={c("Вид", "View")}>
          <button type="button" data-view-tab="map" aria-pressed={view.kind === "place"} disabled={!currentId} onClick={() => currentId && choose({ kind: "place", locationId: currentId })}
            title={c("Это место сверху, по клеткам", "This place from above, on the grid")}>{c("Карта", "Map")}</button>
          <button type="button" data-view-tab="scene" aria-pressed={view.kind === "scene"} disabled={!currentId} onClick={() => currentId && choose({ kind: "scene", locationId: currentId })}
            title={c("Картина этого места", "The painting of this place")}>{c("Сцена", "Scene")}</button>
          <button type="button" data-view-tab="town" aria-pressed={view.kind === "map"} onClick={() => choose(mapView)}
            title={mapView.kind === "map" && mapView.scale === "town" ? c("Поселение, где вы сейчас", "The settlement you are in") : c("Край вокруг", "The region around")}>{townWord}</button>
          {fighting && <button type="button" data-view-tab="battle" aria-pressed={view.kind === "battle"} onClick={() => choose({ kind: "battle" })}>{c("Бой", "Battle")}</button>}
        </div>
        <span className={s.title}>{title}</span>
        {placeStage && placeStage.painting === "asked" && <span className={s.stageBadge}>{c("рисуется…", "painting…")}</span>}
        {/* MASK_COMPOSITE_1 Part 2: a map edited by mask whose model repainted what it was to keep — one small line */}
        {region?.painting?.seam && <span className={s.stageBadge} data-seam="1">{c(SEAM_LINE.ru, SEAM_LINE.en)}</span>}
        {region && region.crumbs.length > 1 && (
          <nav className={s.crumbs} aria-label={c("Уровни карты", "Map levels")}>
            {region.crumbs.map((row, i) => (i < region.crumbs.length - 1
              ? <span key={`${row.scale}-${row.anchorId}`}><button type="button" data-crumb={row.scale} onClick={() => choose({ kind: "map", scale: row.scale, anchorId: row.anchorId })}>{row.name}</button> ›</span>
              : <b key={`${row.scale}-${row.anchorId}`}>{row.name}</b>))}
          </nav>
        )}
        <span className={s.spacer} />
        <button type="button" className={s.barButton} aria-pressed={drawer === "journal"} data-drawer-button="journal" onClick={() => setDrawer((open) => (open === "journal" ? null : "journal"))}>{c("Журнал", "Journal")}</button>
        <button type="button" className={s.barButton} aria-pressed={drawer === "sheet"} data-drawer-button="sheet" onClick={() => setDrawer((open) => (open === "sheet" ? null : "sheet"))}>{c("Лист", "Sheet")}</button>
      </div>}
      <TurnToast toast={toast} />
      {!story && scene && (view.kind === "scene" || view.kind === "place") && scene.state.exits.length > 0 && !picked && (
        <div className={s.exits} aria-label={c("Выходы", "Ways out")}>
          {scene.state.exits.map((row) => <button key={row.locationId} type="button" data-exit={row.locationId} onClick={() => onIntent({ key: scene.state.key, text: row.intent })}>→ {row.name}</button>)}
        </div>
      )}
      {!(story && sceneOpen) && actionRow}
      {pageOpen && (
        // The picture as a corner card while the page is open: a click brings it back.
        <button type="button" className={s.cornerBack} data-testid="corner-card" onClick={flipPage} aria-label={c("Вернуть картину", "Bring the picture back")}>
          <span>{c("Картина ⤢", "Picture ⤢")}</span>
        </button>
      )}
    </div>
  );

  return (
    <div className={s.surface} data-drawer={drawer ? "open" : "closed"} data-testid="play-surface" data-view={viewName} data-layout={layout}
      data-page={pageOpen ? "open" : "closed"} data-typing={typing ? "yes" : "no"}
      data-state-key={stateKey} data-drawn-key={drawn ?? ""} data-still={painted ? "1" : "0"} data-renderer={ready ?? ""} data-intents={current ? stateIntents(current).length : 0}
      data-location={view.kind === "scene" || view.kind === "place" ? view.locationId : view.kind === "map" ? view.anchorId ?? "" : ""} data-place-stage={placeStage?.stage ?? ""} data-painting={placeStage?.painting ?? ""}
      data-picture={scene?.state.picture ? "yes" : "no"} data-map-stage={mapStage} data-map-painting={region?.painting ? "yes" : "no"} data-toward={toward ?? ""} data-lookahead={lifecycle.targets.join(",")}
      data-walk={walk.phase ?? ""} data-walk-share={walk.share === null ? "" : walk.share.toFixed(3)} data-walk-to={walk.destination ?? ""} data-scene-open={story && sceneOpen ? "1" : "0"}
      data-split={storyWide ? "1" : "0"} data-table={theatre ? "1" : "0"}>
      <section className={s.stage} aria-label={c("Поверхность игры", "Play surface")} style={{ "--surface-columns": layoutColumns(layout), "--card-accent": accent } as CSSProperties}>
        {!story && pictureBox}
        {!story && (
        <div className={s.edge}>
          <EdgeCards cards={shownCards} accent={accent} sides={sides} onClose={topTurn ? () => setCardsGone(topTurn.id) : undefined} data={data} worldMinutes={play?.worldMinutes ?? 0} />
        </div>
        )}
        <StoryFocus.Provider value={illustrated ? { names, active: focused, hover, select } : null}>
        <TurnLayoutProvider value={turnLayout}>
        <NarrationNamesProvider data={data} heroId={hero?.id ?? null} companionIds={play?.configuration?.controlledEntityIds ?? []}>
        <Ribbon clock={clock} history={history} campaignId={campaignId} companionRolls={companionRolls} topKey={topId} lead={<>{initiativeCard}{askCard}{levelCard}{turnChoice.chips}</>}
          opening={openingText ? <StoryText text={openingText} /> : null}
          head={(
            <>
              {!story && (
                <button type="button" className={s.headButton} data-testid="page-flip" aria-pressed={pageOpen} onClick={flipPage}
                  title={c("Страница ↔ картина (клавиша F, когда поле ввода не выбрано)", "Page ↔ picture (the F key, when the text box is not focused)")}>
                  {pageOpen ? c("Картина", "Picture") : c("Страница", "Page")} <kbd>F</kbd>
                </button>
              )}
              {story && <button type="button" className={s.viewToggle} onClick={turnPage} aria-pressed={theatre} data-testid="story-reading-mode">
                {reading ? c("Сцена", "Scene") : c("Читать", "Read")}
              </button>}
              <LayoutSlider layout={layout} onChange={onLayout} />
            </>
          )}>
          <div className={s.boxWrap} onFocus={(event) => { if ((event.target as HTMLElement).tagName === "TEXTAREA") setTyping(true); }}
            onBlur={(event) => {
              if ((event.target as HTMLElement).tagName !== "TEXTAREA") return;
              // MERGE_PLAY_2: on a phone the picture is a strip while typing; it unfolds a moment after the box loses focus,
              // so a tap that blurred the box (the slider, «Page», a card) lands on what was under the finger
              window.setTimeout(() => setTyping(document.activeElement?.tagName === "TEXTAREA"), 350);
            }}>
            {note && <p className={r.note} role="status">{note}</p>}
            {/* VIEWS_1 item 10: the starting set's batch line (and its one ask) on this screen too. */}
            <OpeningBatchLine data={data} play={play} />
            {runtime.error && <p role="alert" className={r.error}>{c.t(runtime.error)}</p>}
            {play?.startupPending && (
              <div role="status" className={r.later}>
                <span>{c("Перед первым ходом закончи вступление приключения и настройку ведущего.", "Finish the adventure opening and DM setup before the first action.")}</span>
                <Link className={r.btn} href={href("adventures")}>{c("Проверить вступление", "Review Adventure opening")}</Link>
              </div>
            )}
            {play && !play.startupPending && sessionClosed && <SessionEnd sessionId={session?.id ?? null} />}
            {play && !play.startupPending && !sessionClosed && (
              <SurfaceBox play={play} sceneEdit={editor} nonce={nonce} focusNonce={focusNonce} onSaved={runtime.afterMutation} onLiveView={setLiveView} onSend={(text) => { if (toward && sentFor.current?.id === toward && text.trim() === sentFor.current.text.trim()) walk.start(toward); }}
                beforeInput={<><div className={s.afterTurn}>{liveBlock}{moment}</div>{addresseeChip}</>} resolveSend={resolveSend} onDraftText={onDraftText} companionRolls={companionRolls}
                sendRequest={sendRequest} consumeSend={consumeSend}
                inputTools={<>
                  {theatre && <>
                    {(toolsFit || tableTools) && storyComposer}
                    <button type="button" className={s.toolChip} aria-expanded={tableTools} onClick={() => setTableTools(!tableTools)}>
                      {c("За столом", "Table tools")} {tableTools ? "−" : "+"}
                    </button>
                  </>}
                  {(!theatre || tableTools) && <>
                  {story && <StoryTools campaignId={campaignId} dmSettings={dmSettings} settingsHref={href("settings")} savesHref={href("saves")} composer={theatre ? undefined : storyComposer} canSend={!busy} onContinue={() => sendSentence(c("Продолжай.", "Continue."))} />}
                  <span className={s.frameTools} data-testid="surface-frame-tools"><DrawFrameButton turnId={frameTurnId} className={s.toolChip} /><FramesSwitch /></span>
                  </>}
                </>} />
            )}
          </div>
        </Ribbon>
        </NarrationNamesProvider>
        </TurnLayoutProvider>
        </StoryFocus.Provider>
        {story && (
          <aside className={s.rail} data-testid="story-rail" aria-label={c("Карта, сцена и отряд", "Map, scene and party")}>
            {/* MERGE_ROUND_1 item 7: the shell's header is gone in Story — its breadcrumb (and the music) head the rail */}
            <div className={s.railTop} data-testid="story-rail-top">
              <CampaignCrumbs data={data} gameHref={href("game")} />
              <MusicControl campaignId={campaignId} compact />
            </div>
            <h3 className={s.railHead}>
              <span>{c("Карта", "Map")}</span> <span className={s.railTitle}>{title}</span>
              {placeStage && placeStage.painting === "asked" && <span className={s.stageBadge}>{c("рисуется…", "painting…")}</span>}
              {region?.painting?.seam && <span className={s.stageBadge} data-seam="1">{c(SEAM_LINE.ru, SEAM_LINE.en)}</span>}
            </h3>
            {illustrated && scene
              ? <div className={s.illustration}><IllustratedStage key={pinStorage ?? focusScope} pinStorage={pinStorage}
                  state={scene.state} tokens={sceneTokens} things={placeThings} plan={pictureBox}
                  selectedKey={selection?.key ?? null} hoverKey={selection?.hover ?? null} onSelect={select} onHover={hover}
                  onInsert={insertNoun} eventId={savedTop?.id ?? null} pinsChecked={!!scene.pins} exactKeys={ownedKeys} /></div>
              : pictureBox}
            {scene && !theatre && <SceneThumb picture={scene.state.picture ?? null} title={scene.state.title} painting={placeStage?.painting === "asked"} disabled={false} onOpen={() => setSceneOpen(true)}
              markers={scene.state.picture ? scene.state.hotspots.filter((row) => row.kind !== "person").map((row) => ({ key: row.key, label: row.label, x: row.x, y: row.y, approximate: row.approximate })) : []} />}
            <StoryPartyCards data={data} play={play} portraitOf={portraitOf}
              onFocusPerson={illustrated ? (id) => select(sceneTokens.find((t) => t.entityId === id)?.hotspot ?? id) : undefined} />
            {theatre && play && <SceneJournal key={JSON.stringify([campaignId, data.timeline?.timelineId, data.timeline?.epoch])} campaignId={campaignId} timeline={data.timeline?.timelineId}
              epoch={data.timeline?.epoch} turns={turns} locationId={currentId} title={data.locations.find((row) => row.id === currentId)?.name ?? title}
              pictureId={illustrated && scene?.state.picture && boardRevision === revision ? viewPictureId : null} pictureOf={pictureOf} tokens={illustrated ? sceneTokens : []}
              capture={viewPlaceId === currentId && !!savedTop && savedTop.mode === "game" && !busy && !!savedTop.narration?.trim() &&
                sameTimeline(play.timeline, data.timeline) && play.revision === revision && savedTop.committedRevision === revision &&
                (!!dungeon.here || boardRevision === revision)} ru={language === "ru"} />}
          </aside>
        )}
      </section>
      {story && sceneOpen && scene && (
        <div className={s.sceneOverlay} role="dialog" aria-modal="true" aria-label={c(`Сцена: ${scene.state.title}`, `Scene: ${scene.state.title}`)} data-testid="story-scene"
          data-still={scene.state.picture ? "1" : "0"} onClick={(event) => { if (event.target === event.currentTarget) setSceneOpen(false); }}>
          <div className={s.sceneFrame} style={{ aspectRatio: `${aspect}` }}>
            {scene.state.picture
              ? <div className={s.gl}><PaintedScene state={{ ...scene.state, picture: scene.state.picture }} tokens={sceneTokens} onReady={ignore} onDrawn={ignore} onIntent={onIntent} pulse={pulse} {...quietProps} /></div>
              : <div className={s.gl}><GlScene state={scene.state} variant="b" onReady={ignore} onDrawn={ignore} onIntent={onIntent} pulse={pulse} {...quietProps} /></div>}
            {actionRow}
            <span className={s.sceneTitle}>{scene.state.title}</span>
            <button type="button" className={s.sceneClose} data-testid="story-scene-close" autoFocus onClick={() => setSceneOpen(false)} aria-label={c("Закрыть сцену (Esc)", "Close the scene (Esc)")}>×</button>
          </div>
        </div>
      )}
      {story && composed && <ComposedOverlay composed={composed} onClose={() => setComposed(null)} />}
      {drawer && (
        <aside className={s.drawer} aria-label={drawer === "journal" ? c("Журнал", "Journal") : c("Лист героя", "Hero sheet")} data-testid={`drawer-${drawer}`}>
          <div className={s.drawerHead}>
            <h2>{drawer === "journal" ? c("Журнал", "Journal") : c("Лист героя", "Hero sheet")}</h2>
            <button type="button" className={r.btnGhost} onClick={() => setDrawer(null)}>{c("Закрыть", "Close")}</button>
          </div>
          {drawer === "journal" ? <JournalDrawer data={data} /> : (
            <>
              <SheetDrawer data={data} />
              <label className={r.small} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14 }}>
                <input type="checkbox" checked={!quiet.value} onChange={(event) => quiet.set(!event.target.checked)} data-testid="paint-places" />
                {c("Рисовать места красками (около $0.15 за место); иначе только наброски", "Paint the places (about $0.15 a place); otherwise sketches only")}
              </label>
            </>
          )}
        </aside>
      )}
    </div>
  );
}

/** PICTURE_COMPOSER_1: the composed picture over the story, as the scene opens — drawing, then the picture at its own size,
 * its caption; × or Esc or a click beside it closes it (the frame stays in its turn). */
function ComposedOverlay({ composed, onClose }: { composed: ComposedPicture; onClose: () => void }) {
  const c = useCopy();
  const pictures = usePictures();
  const picture = pictures?.board.pictures.find((row) => row.id === composed.pictureId) ?? null;
  const url = picture?.status === "ready" && pictures ? pictures.urlFor(picture) : null;
  const ratio = picture?.width && picture.height ? picture.width / picture.height : aspectRatio(composed.aspect);
  return (
    <div className={s.sceneOverlay} role="dialog" aria-modal="true" aria-label={c("Составленный кадр", "The composed picture")} data-testid="story-composed"
      data-status={picture?.status ?? "queued"} data-ready={url ? "1" : "0"} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={s.sceneFrame} style={{ aspectRatio: `${ratio}`, width: `min(100%, calc((100dvh - 180px) * ${ratio}))` }}>
        {url
          // eslint-disable-next-line @next/next/no-img-element -- short-lived authenticated URLs
          ? <img className={s.composedImage} src={url} alt={picture?.caption ?? c("Составленный кадр", "The composed picture")} />
          : <div className={r.drawing} style={{ width: "100%", height: "100%" }} role="img" aria-label={c("Кадр рисуется", "The picture is being drawn")}>
            {picture?.status === "failed" ? c("Кадр не вышел — можно нарисовать снова.", "The picture failed — you can draw it again.") : c("кадр рисуется…", "drawing the picture…")}
          </div>}
        {picture?.caption && url && <span className={s.composedCaption}>{picture.caption}</span>}
        <button type="button" className={s.sceneClose} data-testid="story-composed-close" autoFocus onClick={onClose} aria-label={c("Закрыть кадр (Esc)", "Close the picture (Esc)")}>×</button>
      </div>
    </div>
  );
}

/** MERGE_PLAY_2B Part 2 item 4: the fight's initiative card in the ribbon, on the turn that opened the fight, until folded
 * (keyed by that fight and turn: it shows once). */
function FightInitiative({ play, data, fight, topTurn, ru }: { play: ReturnType<typeof useGameplayRuntime>["play"]; data: CampaignSnapshot; fight: ReturnType<typeof battleStateOf>; topTurn: { checks: readonly VisibleCheck[] } | null; ru: boolean }) {
  const [folded, setFolded] = useState(false);
  const entries = useMemo(() => initiativeOfFight({ play, snapshot: data, battle: fight, checks: topTurn?.checks }), [play, data, fight, topTurn]);
  if (folded || !entries.length) return null;
  return <InitiativeCard entries={entries} sideColors={fight?.sideColors ?? null} ru={ru} onFold={() => setFolded(true)} />;
}

/** The journal drawer: the story so far (the saved turns, newest last) and the current goal. */
function JournalDrawer({ data }: { data: CampaignSnapshot }) {
  const c = useCopy();
  const runtime = useGameplayRuntime();
  const turns = runtime.play?.turns.filter((turn) => turn.mode === "game" && turn.status === "committed").slice(-12) ?? [];
  const goal = questsOf(data).goal;
  return (
    <div className={r.stack}>
      {goal && <p className={r.small}><b>{c("Цель", "Goal")}:</b> {goal.title}</p>}
      {turns.length ? turns.map((turn) => (
        <div key={turn.id} className="session-saved-turn"><GameplayTurn turn={turn} busy onCommand={() => {}} onSaved={async () => {}} frame={false} /></div>
      )) : <p className={r.empty}>{c("Ходов пока нет.", "No turns yet.")}</p>}
      <Link className={r.small} href={`/campaigns/${encodeURIComponent(data.campaign.id)}/journal`} style={{ color: "var(--brass)" }}>{c("Весь журнал", "The whole journal")}</Link>
    </div>
  );
}

/** The sheet drawer: the hero at a glance and the party. */
function SheetDrawer({ data }: { data: CampaignSnapshot }) {
  const c = useCopy();
  const runtime = useGameplayRuntime();
  const hero = heroOf(data, runtime.play);
  const party = partyOf(data, runtime.play).filter((row) => row.present && row.entity.id !== hero?.id);
  if (!hero) return <p className={r.empty}>{c("Героя пока нет.", "No hero yet.")}</p>;
  return (
    <div className={r.stack}>
      <b>{hero.name}</b>
      {heroSummary(data, hero, c) && <span className={`${r.small} ${r.muted}`}>{heroSummary(data, hero, c)}</span>}
      {heroLine(data, hero, c) && <span className={r.small} style={{ color: "var(--brass)" }}>{heroLine(data, hero, c)}</span>}
      {hero.hp !== null && <Gauge label={c("Хиты", "Hit points")} value={hero.hp} max={hero.max_hp} />}
      {party.length > 0 && <p className={r.small}>{c("Рядом", "With you")}: {party.map((row) => row.entity.name).join(", ")}</p>}
      <Link className={r.small} href={`/campaigns/${encodeURIComponent(data.campaign.id)}/character`} style={{ color: "var(--brass)" }}>{c("Лист персонажа", "Character sheet")}</Link>
    </div>
  );
}
