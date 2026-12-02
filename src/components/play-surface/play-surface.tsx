"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { LiveTurnView } from "@/lib/gameplay/live-turn-client";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import { isUnresolved } from "@/lib/gameplay/client-state";
import { loadMapLayout } from "@/lib/map/placement-client";
import { emptyLive2dBoard, type Live2dBoard } from "@/lib/live2d/contracts";
import { defaultLive2dTransport } from "@/lib/live2d/client";
import { withCanonParents } from "@/lib/live2d/region-prep";
import { acceptIntent, stateIntents, type EngineState } from "@/lib/live2d/engine/bridge";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import { intentSentence, onlyVerb, thingOfIntent, verbsFor, VERB_WORDS, type SurfaceThing, type Verb } from "@/lib/live2d/engine/intent-sentence";
import { currentSession, heroOf, inCombat, partyOf, questsOf } from "@/lib/ui/campaign-view";
import { RecordBoundary } from "../persistent-records";
import { useCampaignData } from "../persistence-context";
import { useGameplayRuntime } from "../gameplay-runtime";
import { GameplayTurn } from "../gameplay-turn";
import { usePictures } from "../registry/live-frames";
import { RegistryGame, heroLine, heroSummary } from "../registry/game-screen";
import { useAddressee, useTurnAftermath } from "../registry/turn-aftermath";
import { SessionEnd } from "../registry/session-end";
import { useSessionMemory } from "../session-memory-runtime";
import { useChrome, useDmSettings, type CampaignScreenId } from "../registry/shell";
import { Gauge, registry as r, useCopy } from "../registry/primitives";
import { activeEncounter } from "../live2d/battle/battle-model";
import { battleStateOf, defaultView, mapViewOf, regionStateOf, sceneStateOf, type SurfaceView } from "./surface-states";
import { SurfaceBox, writeSentence } from "./surface-box";
import { usePlaceLifecycle } from "./use-place-lifecycle";
import { useWalk } from "./use-walk";
import s from "./play-surface.module.css";

// TWO_HANDS_1 Part 1 (docs/TWO_HANDS.md §1, «one loop, two hands»): the play screen is the surface — the region or town
// map, the scene, or the battle, mounted by where the records put the party and whether a fight is on; the text box
// docked under the picture; the journal and the sheet as drawers. A click is a sentence that enters the same turn as
// typed text: hover names a thing, a click opens the verbs that fit it, the verb writes the sentence into the box, Enter
// sends it. No state lives here that is not on record: the view tabs and drawers are navigation only.
const GlScene = dynamic(() => import("../live2d/engine/gl-scene"), { ssr: false });
const GlRegion = dynamic(() => import("../live2d/engine/gl-region"), { ssr: false });
const GlBattleMap = dynamic(() => import("../live2d/engine/gl-battle-map"), { ssr: false });

const TEXT_ONLY_KEY = "rpg-surface-text-only-v1";

/** The «Game» route: the surface, or — the «text only» toggle, remembered on this device — the classic screen. */
export function PlaySurfaceRoute() {
  return <RecordBoundary>{(data) => <SurfaceOrText key={data.campaign.id} data={data} />}</RecordBoundary>;
}

function SurfaceOrText({ data }: { data: CampaignSnapshot }) {
  const c = useCopy();
  const [textOnly, setTextOnly] = useState(false);
  useEffect(() => {
    let stored = false;
    try { stored = window.localStorage.getItem(TEXT_ONLY_KEY) === "1"; } catch { /* the default stays */ }
    if (stored) queueMicrotask(() => setTextOnly(true));
  }, []);
  const choose = (value: boolean) => {
    setTextOnly(value);
    try { window.localStorage.setItem(TEXT_ONLY_KEY, value ? "1" : "0"); } catch { /* the choice lasts this page only */ }
  };
  if (textOnly) return (
    <>
      <div className={s.textToggle}>
        <button type="button" className={r.btnGhost} data-testid="surface-toggle" aria-pressed="true" onClick={() => choose(false)}>
          {c("Карта и сцена", "Map and scene")}
        </button>
      </div>
      <RegistryGame data={data} />
    </>
  );
  return <PlaySurface data={data} onTextOnly={() => choose(true)} />;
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

function PlaySurface({ data, onTextOnly }: { data: CampaignSnapshot; onTextOnly: () => void }) {
  const c = useCopy();
  const chrome = useChrome();
  const runtime = useGameplayRuntime();
  const play = runtime.play;
  const pictures = usePictures();
  const campaignId = data.campaign.id;
  const language: EngineLanguage = c.language === "ru" ? "ru" : "en";
  const href = (screen: CampaignScreenId) => chrome?.href?.(screen) ?? `/campaigns/${encodeURIComponent(campaignId)}/${screen}`;

  // The records the screens are drawn from: the 2D board (sheets, hotspots, the region prep) and the atlas placements.
  const [board, setBoard] = useState<Live2dBoard>(() => emptyLive2dBoard(campaignId));
  const [placements, setPlacements] = useState<MapPlacement[]>([]);
  const [boardLoaded, setBoardLoaded] = useState(false);
  const refreshBoard = useCallback(async () => {
    try { setBoard(await defaultLive2dTransport.board(campaignId)); setBoardLoaded(true); } catch { /* the last board stays */ }
  }, [campaignId]);
  useEffect(() => {
    let alive = true;
    void loadMapLayout(campaignId).then((layout) => { if (alive) setPlacements(layout.placements); }, () => {});
    queueMicrotask(() => void refreshBoard());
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
  const fight = useMemo(() => (fighting ? battleStateOf({ play, snapshot: data, board, language }) : null), [fighting, play, data, board, language]);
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
  const view = walk.view ?? (chosen && chosen.basis === basis ? chosen.view : auto);
  const choose = (next: SurfaceView) => { setChosen({ view: next, basis }); setPicked(null); };
  const mapView = useMemo(() => mapViewOf({ tree, placements }), [tree, placements]);

  const pictureOf = useCallback((pictureId: string) => {
    // Same origin (the renderer draws it as a texture): the place's painting through the lifecycle's own door. The scene
    // record's picture id is enough (the server sets it only on a ready painting); the pictures board, read on its own
    // schedule, only gives the exact size when it already has the row (Nano Banana Pro's 16:9 1K otherwise).
    const picture = pictures?.board.pictures.find((row) => row.id === pictureId && row.status === "ready");
    return { url: `/api/place/picture?campaignId=${encodeURIComponent(campaignId)}&pictureId=${encodeURIComponent(pictureId)}`, width: picture?.width ?? 1376, height: picture?.height ?? 768 };
  }, [pictures, campaignId]);
  const scene = useMemo(() => (view.kind === "scene" ? sceneStateOf({ snapshot: data, board, locationId: view.locationId, presentIds, language, picture: pictureOf }) : null),
    [view, data, board, presentIds, language, pictureOf]);
  const travel = walk.view ? walk.travel : null;
  const region = useMemo(() => (view.kind === "map" ? regionStateOf({ tree, placements, board, scale: view.scale, anchorId: view.anchorId, language, travel }) : null),
    [view, tree, placements, board, language, travel]);
  const battle = view.kind === "battle" ? walk.walkedBattle : null;
  const current: EngineState | null = scene?.state ?? region ?? battle;
  const currentRef = useRef(current);
  useEffect(() => { currentRef.current = current; }, [current]);

  // The box: the same composer, the same draft, the same turn as the text screen.
  const dmSettings = useDmSettings(campaignId);
  const present = partyOf(data, play).filter((row) => row.present);
  const { resolveSend, chip: addresseeChip, setDraft } = useAddressee({ present: present.map((row) => row.entity), combat: inCombat(play) });
  const [liveView, setLiveView] = useState<LiveTurnView | null>(null);
  const { liveBlock, moment } = useTurnAftermath({ play, live: liveView, mode: "game", dmSettings });
  const [nonce, setNonce] = useState(0);
  // The «go» sentence the surface wrote and the place it names: when that sentence is sent, the figure sets out.
  const sentFor = useRef<{ id: string; text: string } | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [drawer, setDrawer] = useState<"journal" | "sheet" | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const [ready, setReady] = useState<string | null>(null);
  // Part 2: where the party is heading (`heading` above: the place a «go» sentence names), until the records move the party.
  const quiet = useQuietPictures();
  const lifecycle = usePlaceLifecycle({ campaignId, snapshot: data, tree, board, refreshBoard, turnOpen: busy, onScreen: view.kind === "scene" ? view.locationId : null,
    toward, quiet: quiet.value, presentIds, language, loaded: boardLoaded });
  const placeStage = view.kind === "scene" ? lifecycle.stages.get(view.locationId) ?? null : null;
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

  const write = useCallback((text: string) => {
    setPicked(null);
    if (busy || !writeSentence({ campaignId, timeline: data.timeline, text })) {
      setNote(c("Ведущий ещё пишет: фраза не вставлена, нажми ещё раз, когда ход закончится.", "The DM is still writing: the sentence was not put in; click again when the turn is done."));
      return;
    }
    setNote(null);
    setNonce((value) => value + 1);
    setFocusNonce((value) => value + 1);
  }, [busy, campaignId, data.timeline, c]);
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
  const viewName = view.kind === "battle" ? "battle" : view.kind === "scene" ? "scene" : view.scale;

  return (
    <div className={s.surface} data-drawer={drawer ? "open" : "closed"} data-testid="play-surface" data-view={viewName}
      data-state-key={current?.key ?? ""} data-drawn-key={drawn ?? ""} data-renderer={ready ?? ""} data-intents={current ? stateIntents(current).length : 0}
      data-location={view.kind === "scene" ? view.locationId : view.kind === "map" ? view.anchorId ?? "" : ""} data-place-stage={placeStage?.stage ?? ""} data-painting={placeStage?.painting ?? ""}
      data-picture={scene?.state.picture ? "yes" : "no"} data-toward={toward ?? ""} data-lookahead={lifecycle.targets.join(",")}
      data-walk={walk.phase ?? ""} data-walk-share={walk.share === null ? "" : walk.share.toFixed(3)} data-walk-to={walk.destination ?? ""}>
      <section className={s.stage} aria-label={c("Поверхность игры", "Play surface")}>
        <div className={s.picture}>
          {scene && fading && <div className={s.gl} aria-hidden="true"><GlScene state={fading.sketch} variant="b" onReady={() => {}} onDrawn={() => {}} onIntent={() => {}} /></div>}
          {scene && <div className={`${s.gl} ${fading ? s.fadeIn : ""}`}><GlScene state={scene.state} variant={scene.state.picture ? "a" : "b"} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} /></div>}
          {region && <div className={s.gl}><GlRegion state={region} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} onOpen={(anchorId) => choose({ kind: "map", scale: "town", anchorId })} /></div>}
          {battle && <div className={s.gl}><GlBattleMap state={battle} onReady={setReady} onDrawn={onDrawn} onIntent={onIntent} /></div>}
          {!current && (
            <div className={s.notice} role="status" data-testid="surface-empty">
              <div>
                <p>{view.kind === "scene"
                  ? c("Ведущий описывает это место; набросок появится, как только лист сцены будет записан. Ход можно писать как обычно.", "The DM is setting this place down; the sketch appears as soon as its scene sheet is written. Write your turn as usual.")
                  : view.kind === "battle" ? c("Бой ещё не разложен на клетки.", "The fight is not on a grid yet.")
                    : c("Записи ещё не дают карты.", "The records do not give a map yet.")}</p>
                {view.kind !== "map" && <button type="button" className={r.btnGhost} onClick={() => choose(mapView)}>{c("Карта", "Map")}</button>}
              </div>
            </div>
          )}
          <div className={s.bar}>
            <div className={s.tabs} role="group" aria-label={c("Вид", "View")}>
              <button type="button" data-view-tab="map" aria-pressed={view.kind === "map"} onClick={() => choose(mapView)}>{c("Карта", "Map")}</button>
              <button type="button" data-view-tab="scene" aria-pressed={view.kind === "scene"} disabled={!currentId} onClick={() => currentId && choose({ kind: "scene", locationId: currentId })}>{c("Сцена", "Scene")}</button>
              {fighting && <button type="button" data-view-tab="battle" aria-pressed={view.kind === "battle"} onClick={() => choose({ kind: "battle" })}>{c("Бой", "Battle")}</button>}
            </div>
            <span className={s.title}>{title}</span>
            {placeStage && placeStage.painting === "asked" && <span className={s.stageBadge}>{c("рисуется…", "painting…")}</span>}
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
            <button type="button" className={s.barButton} data-testid="surface-toggle" aria-pressed="false" onClick={onTextOnly}>{c("Только текст", "Text only")}</button>
          </div>
          {scene && scene.state.exits.length > 0 && !picked && (
            <div className={s.exits} aria-label={c("Выходы", "Ways out")}>
              {scene.state.exits.map((row) => <button key={row.locationId} type="button" data-exit={row.locationId} onClick={() => onIntent({ key: scene.state.key, text: row.intent })}>→ {row.name}</button>)}
            </div>
          )}
          {picked && (
            <div className={s.row} role="group" aria-label={picked.thing.label} data-testid="action-row">
              <b>{picked.thing.label}</b>
              {picked.verbs.map((verb) => (
                <button key={verb} type="button" data-verb={verb} onClick={() => { const text = intentSentence(picked.thing, verb, language).text; write(text); if (verb === "go" && picked.destination) { setHeading({ id: picked.destination, basis }); sentFor.current = { id: picked.destination, text }; } }}>{VERB_WORDS[language][verb]}</button>
              ))}
              <button type="button" className={s.close} aria-label={c("Закрыть", "Close")} onClick={() => setPicked(null)}>×</button>
            </div>
          )}
        </div>
        <div className={s.boxWrap}>
          {note && <p className={r.note} role="status">{note}</p>}
          {runtime.error && <p role="alert" className={r.error}>{c.t(runtime.error)}</p>}
          {play?.startupPending && (
            <div role="status" className={r.later}>
              <span>{c("Перед первым ходом закончи вступление приключения и настройку ведущего.", "Finish the adventure opening and DM setup before the first action.")}</span>
              <Link className={r.btn} href={href("adventures")}>{c("Проверить вступление", "Review Adventure opening")}</Link>
            </div>
          )}
          {play && !play.startupPending && sessionClosed && <SessionEnd sessionId={session?.id ?? null} />}
          {play && !play.startupPending && !sessionClosed && (
            <SurfaceBox play={play} nonce={nonce} focusNonce={focusNonce} onSaved={runtime.afterMutation} onLiveView={setLiveView} onSend={(text) => { if (toward && sentFor.current?.id === toward && text.trim() === sentFor.current.text.trim()) walk.start(toward); }}
              beforeInput={<>{liveBlock}{moment}{addresseeChip}</>} resolveSend={resolveSend} onDraftText={setDraft} />
          )}
        </div>
      </section>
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
