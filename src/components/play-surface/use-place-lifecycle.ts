"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import { readJson } from "@/lib/persistence/client";
import { sceneOf, type Live2dBoard } from "@/lib/live2d/contracts";
import { defaultLive2dTransport } from "@/lib/live2d/client";
import { regionAnchorOf } from "@/lib/live2d/hierarchy";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import type { EngineRegionState, RegionScale } from "@/lib/live2d/engine/region-state";
import { lookAheadTargets, mapLookAhead, mapNextStep, mapRefKey, mapStage, nextStep, placeStage, queueOrder, startNow, type MapRecord, type MapRef, type MapStage, type PlaceStage } from "@/lib/live2d/engine/lifecycle";
import { createSceneRenderer } from "@/lib/live2d-gl/scene-renderer";
import { createRegionRenderer, MAP_ART } from "@/lib/live2d-gl/region-renderer";
import { whenLinked } from "@/lib/live2d-gl/link-guard";
import { mapReady, mapSketchOf, regionBaseOf, sceneStateOf, townOf, type SurfacePainting } from "./surface-states";

// TWO_HANDS_1 Part 2: the place lifecycle on the client — which places to make ready (the place on screen, then the
// look-ahead: where the party is heading and its neighbours, or the places inside the town it entered), each place's stage
// read from the records, and the queue: a sheet asked for, a sketch drawn when the screen is idle and posted, the
// painting landing in the records. At most three requests in flight; nothing new starts while the DM's turn is open.
// The stopwatch: every step is stamped on `window.__twoHands.timeline` for the walk-through to read.
// MERGE_PLAY_2 a6: the maps join the same queue — the map on screen, the region the party is in (from the campaign's
// start), the town it heads for, the town it stands in: their record asked (`map`), the sketch of the (b) map drawn when
// the screen is idle and posted (`map-sketch`), the painting read back every 3 s while it paints. `mapPaintingOf` gives
// the painting for the key the map draws now (regionStateOf's `paintingOf`); a failed painting leaves the (b) render.

export type LifecycleEvent = { at: number; locationId: string;
  event: "ask-sheet" | "sheet" | "ask-sketch" | "sketch" | "stage" | "ask-settle" | "settle" | "patch" | "adopt" | "ask-map" | "map" | "ask-map-sketch" | "map-sketch" | "map-stage"; stage?: PlaceStage | MapStage; detail?: string };
type Stopwatch = { timeline: LifecycleEvent[] };
declare global { interface Window { __twoHands?: Stopwatch } }

/** The sketch of a scene drawn once in the renderer's sketch mode (320 × 192, labels off, flat colours, no light, weather
 * or figures), scaled by whole pixels to 1280 × 720 for the painter; a PNG data URL. HOTFIX: drawn once its program has
 * linked beside the page (link-guard.ts); null when that is slow or fails on this device — the place is not painted. */
export async function drawSketch(state: EngineSceneState): Promise<string | null> {
  const small = document.createElement("canvas");
  small.width = 320; small.height = 192;
  const renderer = createSceneRenderer(small, { sketch: true, preserve: true });
  if (!renderer) return null;
  try {
    renderer.setScene({ ...state, picture: null }, "b");
    renderer.setRect({ width: 320, height: 192, dpr: 1, x: 0, y: 0, w: 320, h: 192 });
    if (!(await whenLinked(renderer.status))) return null;
    renderer.frame(0);
    const big = document.createElement("canvas");
    big.width = 1280; big.height = 720;
    const context = big.getContext("2d");
    if (!context) return null;
    context.imageSmoothingEnabled = false;
    context.drawImage(small, 0, 0, 1280, 720);
    return big.toDataURL("image/png");
  } finally {
    renderer.destroy();
  }
}

/** MERGE_PLAY_2 a6: the sketch of a map drawn once in the region renderer's sketch mode (320 × 192: the land classes, the
 * kind colours, no party), scaled by whole pixels to 1280 × 720 for the painter; a PNG data URL. Only the painter sees it:
 * the player's first frame is the (b) render. HOTFIX: drawn once its program has linked (null when slow or failed). */
export async function drawMapSketch(state: EngineRegionState): Promise<string | null> {
  const small = document.createElement("canvas");
  small.width = MAP_ART.width; small.height = MAP_ART.height;
  const renderer = createRegionRenderer(small, { sketch: true, preserve: true });
  if (!renderer) return null;
  try {
    renderer.setState(state);
    renderer.setRect({ width: MAP_ART.width, height: MAP_ART.height, dpr: 1, x: 0, y: 0, w: MAP_ART.width, h: MAP_ART.height });
    if (!(await whenLinked(renderer.status))) return null;
    renderer.frame(0);
    const big = document.createElement("canvas");
    big.width = 1280; big.height = 720;
    const context = big.getContext("2d");
    if (!context) return null;
    context.imageSmoothingEnabled = false;
    context.drawImage(small, 0, 0, 1280, 720);
    return big.toDataURL("image/png");
  } finally {
    renderer.destroy();
  }
}

/** Part 4: the paste-back — the old painting everywhere, the raw patch only inside its box (a feathered edge), as a JPEG. */
async function pasteBack(campaignId: string, base: string, raw: string, box: { x: number; y: number; w: number; h: number }): Promise<string | null> {
  const load = (id: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image); image.onerror = reject;
    image.src = `/api/place/picture?campaignId=${encodeURIComponent(campaignId)}&pictureId=${encodeURIComponent(id)}`;
  });
  const [old, patch] = await Promise.all([load(base), load(raw)]);
  const w = old.naturalWidth, h = old.naturalHeight;
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const layer = document.createElement("canvas"); layer.width = w; layer.height = h;
  const out = canvas.getContext("2d"), cut = layer.getContext("2d");
  if (!out || !cut) return null;
  out.drawImage(old, 0, 0, w, h);
  cut.drawImage(patch, 0, 0, w, h);
  const x = box.x * w, y = box.y * h, bw = box.w * w, bh = box.h * h, feather = Math.max(2, Math.min(bw, bh) * 0.1);
  cut.globalCompositeOperation = "destination-in";
  cut.filter = `blur(${feather / 2}px)`;
  cut.fillStyle = "#000";
  cut.fillRect(x + feather, y + feather, Math.max(1, bw - 2 * feather), Math.max(1, bh - 2 * feather));
  out.drawImage(layer, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.9);
}

const post = (action: string, campaignId: string, input: unknown) =>
  readJson(`/api/place/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ campaignId, input }) });
const idle = (work: () => void) => {
  const w = window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(work, { timeout: 800 }); else setTimeout(work, 50);
};

export function usePlaceLifecycle(input: {
  campaignId: string; snapshot: CampaignSnapshot; tree: CampaignSnapshot; board: Live2dBoard; refreshBoard: () => Promise<void>;
  turnOpen: boolean; onScreen: string | null; toward: string | null; quiet: boolean; presentIds: readonly string[] | null; language: EngineLanguage;
  /** The board was read from the server at least once (before that, every place looks unvisited). */
  loaded: boolean;
  /** MERGE_PLAY_2 a6: the atlas placements (the maps' layout; absent: no map is prepared) and the map on screen. */
  placements?: readonly MapPlacement[];
  mapOnScreen?: { scale: RegionScale; anchorId: string | null } | null;
}) {
  const { campaignId, snapshot, tree, board, refreshBoard, turnOpen, onScreen, toward, quiet, presentIds, language, loaded, placements } = input;
  const mapOnScreen = input.mapOnScreen ?? null;
  const at = snapshot.publicState.current_location_id ?? null;
  const regionPrep = useMemo(() => board.regionMaps.map((row) => row.prep).filter(Boolean), [board.regionMaps]);
  // The places to make ready, nearest first: the one on screen, then the look-ahead's.
  const targets = useMemo(() => {
    const places = tree.locations.filter((row) => row.campaign_id === campaignId).map((row) => ({ id: row.id, status: row.status, parentId: row.detail?.parentId ?? null }));
    const routes = regionPrep.flatMap((prep) => prep!.routes);
    const ahead = lookAheadTargets({ places, routes, at, toward, cap: 6 });
    return [...new Set([...(onScreen ? [onScreen] : []), ...ahead])];
  }, [tree, campaignId, regionPrep, at, toward, onScreen]);
  const stages = useMemo(() => new Map(targets.map((id) => {
    const location = snapshot.locations.find((row) => row.id === id);
    const scene = sceneOf(board, id);
    return [id, placeStage({ status: location?.status ?? "known", scene: scene ? { revision: scene.revision, status: scene.status, pictureId: scene.pictureId } : null, pois: board.pois.filter((row) => row.locationId === id) })];
  })), [targets, snapshot.locations, board]);

  // MERGE_PLAY_2 a6: the maps to make ready, nearest first (lifecycle.ts mapLookAhead), each with the state its sketch
  // draws now, that state's key and whether it may be painted yet (places and the region's prep).
  const screenMapKey = mapOnScreen ? mapRefKey(mapOnScreen) : null;
  const maps = useMemo(() => {
    if (!placements) return new Map<string, { ref: MapRef; state: EngineRegionState | null; key: string | null; ready: boolean }>();
    const town = (id: string | null) => { const anchorId = townOf({ tree, placements }, id); return anchorId ? { scale: "town" as const, anchorId } : null; };
    const refs = mapLookAhead({ onScreen: mapOnScreen ? { scale: mapOnScreen.scale, anchorId: mapOnScreen.anchorId } : null,
      region: { scale: "region", anchorId: regionAnchorOf(tree, placements, at) }, towardTown: town(toward), atTown: town(at) });
    return new Map(refs.map((ref) => {
      const state = regionBaseOf({ tree, placements, board, scale: ref.scale, anchorId: ref.anchorId, language });
      const sketch = state ? mapSketchOf(state) : null;
      return [mapRefKey(ref), { ref, state, key: sketch?.key ?? null, ready: !!state && mapReady({ tree, placements, board, state }) }];
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map on screen by its key, not by the object's identity
  }, [placements, tree, board, language, at, toward, screenMapKey]);
  // MERGE_PLAY_2 a10 (f): the region's prep (its kinds and routes) is written when a map first needs it — the DM worker's
  // `region.prep` action (one DM text call, no picture), asked once per region and set of known places, never while the
  // DM's turn is open; the board is read again when it has had time to land.
  const prepAsked = useRef(new Set<string>());
  useEffect(() => {
    if (!loaded || turnOpen || !placements) return;
    for (const row of maps.values()) {
      if (!row.state || row.ready || !row.state.marks.some((mark) => !mark.way)) continue;
      const anchorId = row.ref.scale === "region" ? row.ref.anchorId : regionAnchorOf(tree, placements, row.ref.anchorId);
      const ask = `${anchorId ?? "flat"}:${row.state.marks.map((mark) => mark.locationId).sort().join(",")}`;
      if (prepAsked.current.has(ask)) continue;
      prepAsked.current.add(ask);
      void defaultLive2dTransport.send("region.prep", campaignId, { anchorId: anchorId ?? null }).then(() => {
        for (const wait of [20000, 45000, 90000]) setTimeout(() => void refreshBoard(), wait);
      }, () => { /* no prep: the map stays its (b) render, unpainted */ });
    }
  }, [maps, loaded, turnOpen, placements, tree, campaignId, refreshBoard]);
  const [mapRecords, setMapRecords] = useState<ReadonlyMap<string, MapRecord>>(() => new Map());
  const mapStages = useMemo(() => new Map([...maps].map(([id, row]) => {
    const record = mapRecords.get(id);
    const stage = row.key ? mapStage(record, row.key, row.ref.scale) : "unknown";
    return [id, { stage, step: row.key ? mapNextStep(stage, { quiet, ready: row.ready, scale: row.ref.scale, detail: record?.detail }) : "none" as const, key: row.key, detail: record?.detail ?? "none" }];
  })), [maps, mapRecords, quiet]);
  // While a map paints (or a town's detail pass runs), its record is asked again every 3 s.
  const [pollTick, setPollTick] = useState(0);
  const mapsPainting = [...mapStages.values()].some((row) => row.step === "status" && row.stage !== "unknown");
  useEffect(() => {
    if (!mapsPainting) return;
    const timer = setInterval(() => setPollTick((value) => value + 1), 3000);
    return () => clearInterval(timer);
  }, [mapsPainting]);

  const inFlight = useRef(new Set<string>());
  // A step asked for one record state is not asked again until the records move (a new stage, revision or painting).
  const asked = useRef(new Map<string, string>());
  const [, setTick] = useState(0);
  const stamp = useCallback((event: Omit<LifecycleEvent, "at">) => {
    const watch = (window.__twoHands ??= { timeline: [] });
    watch.timeline.push({ at: Date.now(), ...event });
    if (watch.timeline.length > 2000) watch.timeline.splice(0, 500);
  }, []);
  // Every stage a place (and a map) passes through, once.
  const seen = useRef(new Map<string, string>());
  useEffect(() => {
    for (const [id, stage] of stages) {
      const mark = `${stage.stage}:${stage.revision}:${stage.painting}`;
      if (seen.current.get(id) !== mark) { seen.current.set(id, mark); stamp({ locationId: id, event: "stage", stage: stage.stage, detail: `r${stage.revision ?? 0} ${stage.painting}` }); }
    }
    for (const [id, row] of mapStages) {
      const mark = `${row.stage}:${row.key}:${row.detail}`;
      if (seen.current.get(id) !== mark) { seen.current.set(id, mark); stamp({ locationId: id, event: "map-stage", stage: row.stage, detail: `${row.key ?? "-"} ${row.detail}` }); }
    }
  }, [stages, mapStages, stamp]);

  // a6: a map's step — its record asked, or its sketch drawn when the screen is idle and posted (the painting asked for
  // unless quiet). The answer is the map's record for that key.
  const runMap = useCallback((id: string, step: "status" | "sketch") => {
    const entry = maps.get(id);
    if (!entry?.state || !entry.key) return;
    const { ref, key, state } = entry;
    inFlight.current.add(id);
    setTick((value) => value + 1);
    const done = () => { inFlight.current.delete(id); setTick((value) => value + 1); };
    const remember = (result: unknown) => {
      const record = result as MapRecord | null;
      if (record && record.key === key) setMapRecords((previous) => new Map(previous).set(id, record));
      return record;
    };
    if (step === "status") {
      stamp({ locationId: id, event: "ask-map", detail: key });
      void post("map", campaignId, { scale: ref.scale, anchorId: ref.anchorId, key }).then(remember)
        .then((record) => stamp({ locationId: id, event: "map", detail: `${record?.status ?? ""} ${record?.detail ?? ""}` }), () => stamp({ locationId: id, event: "map", detail: "failed" })).finally(done);
      return;
    }
    // HOTFIX: whatever happens inside (a sketch that cannot be drawn, a throw), the step ends: done() once, never stuck
    idle(() => void (async () => {
      const made = mapSketchOf(state);
      const png = await drawMapSketch(made.sketch);
      if (!png) return;
      stamp({ locationId: id, event: "ask-map-sketch", detail: key });
      await post("map-sketch", campaignId, { scale: ref.scale, anchorId: ref.anchorId, key, png, marks: made.marks, water: made.water, paint: !quiet }).then(remember)
        .then((record) => stamp({ locationId: id, event: "map-sketch", detail: record?.status ?? "" }), () => stamp({ locationId: id, event: "map-sketch", detail: "failed" }));
    })().catch(() => stamp({ locationId: id, event: "map-sketch", detail: "failed" })).finally(done));
  }, [maps, campaignId, quiet, stamp]);

  /** The painting of a map for the key it draws now (regionStateOf's `paintingOf`): the town's detail pass when it is
   * ready, else the base painting; null while there is none (the (b) render). Same origin, so the texture is clean. */
  const mapPaintingOf = useCallback((scale: RegionScale, anchorId: string | null, key: string): SurfacePainting | null => {
    const record = mapRecords.get(mapRefKey({ scale, anchorId }));
    if (!record || record.key !== key || record.status !== "ready" || !record.pictureId) return null;
    return { url: `/api/place/picture?campaignId=${encodeURIComponent(campaignId)}&pictureId=${encodeURIComponent(record.pictureId)}`, width: record.width ?? 1376, height: record.height ?? 768,
      ...(record.seam ? { seam: true } : {}) };
  }, [mapRecords, campaignId]);

  const sketchOf = useCallback((locationId: string) => sceneStateOf({ snapshot, board, locationId, presentIds, language, picture: () => null }), [snapshot, board, presentIds, language]);
  const run = useCallback((locationId: string, step: "sheet" | "sketch" | "settle") => {
    inFlight.current.add(locationId);
    setTick((value) => value + 1);
    const done = () => { void refreshBoard().finally(() => { inFlight.current.delete(locationId); setTick((value) => value + 1); }); };
    if (step === "sheet") {
      stamp({ locationId, event: "ask-sheet" });
      void post("prepare", campaignId, { locationId }).then((result) => stamp({ locationId, event: "sheet", detail: (result as { status?: string })?.status ?? "" }), () => stamp({ locationId, event: "sheet", detail: "failed" })).finally(done);
      return;
    }
    if (step === "settle") {
      // Part 4: the sheet moved on after its painting — the repaint rule decides (server); a patch is pasted back here.
      stamp({ locationId, event: "ask-settle" });
      void (async () => {
        const result = await post("settle", campaignId, { locationId, revision: stages.get(locationId)?.revision ?? 0 }) as { status?: string; revision?: number; decision?: { action: string; features?: string[] } };
        stamp({ locationId, event: "settle", detail: `${result?.status ?? ""} ${result?.decision?.action ?? ""}` });
        if (result?.status !== "patch" || !result.decision?.features?.length) return;
        const scene = sketchOf(locationId);
        const png = scene ? await drawSketch(scene.sketch) : null;
        if (!scene || !png) return;
        const patch = await post("patch", campaignId, { locationId, revision: scene.revision, png, positions: scene.positions, features: result.decision.features }) as { status?: string; base?: string; raw?: string; box?: { x: number; y: number; w: number; h: number } };
        stamp({ locationId, event: "patch", detail: patch?.status ?? "" });
        if (patch?.status !== "patched" || !patch.base || !patch.raw || !patch.box) return;
        const jpeg = await pasteBack(campaignId, patch.base, patch.raw, patch.box);
        if (!jpeg) return;
        const adopted = await post("adopt", campaignId, { locationId, revision: scene.revision, base: patch.base, raw: patch.raw, jpeg }) as { status?: string };
        stamp({ locationId, event: "adopt", detail: adopted?.status ?? "" });
      })().catch(() => stamp({ locationId, event: "settle", detail: "failed" })).finally(done);
      return;
    }
    // The sketch is drawn when the screen is next idle, then posted with the points its things stand at.
    // HOTFIX: whatever happens inside (a sketch that cannot be drawn on this device, a throw), the step ends: done() once
    // — the place stays unpainted and is not asked again until its records move.
    idle(() => void (async () => {
      const scene = sketchOf(locationId);
      const png = scene ? await drawSketch(scene.sketch) : null;
      if (!scene || !png) return;
      stamp({ locationId, event: "ask-sketch", detail: `r${scene.revision}` });
      await post("sketch", campaignId, { locationId, revision: scene.revision, png, positions: scene.positions, paint: !quiet })
        .then((result) => stamp({ locationId, event: "sketch", detail: (result as { status?: string })?.status ?? "" }), () => stamp({ locationId, event: "sketch", detail: "failed" }));
    })().catch(() => stamp({ locationId, event: "sketch", detail: "failed" })).finally(done));
  }, [campaignId, quiet, refreshBoard, sketchOf, stamp, stages]);

  // The queue: what is on screen first, then the maps ahead, then the places ahead (lifecycle.ts queueOrder); at most
  // three in flight, the DM's turn first — places and maps alike (a6).
  useEffect(() => {
    if (!loaded) return;
    const placeMark = (id: string) => { const stage = stages.get(id)!; return `${nextStep(stage, quiet)}:${stage.stage}:${stage.revision}:${stage.painting}`; };
    // a map asked again while it paints: once per poll tick
    const mapMark = (id: string) => { const row = mapStages.get(id)!; return `${row.step}:${row.stage}:${row.key}:${row.detail}:${row.step === "status" && row.stage !== "unknown" ? pollTick : ""}`; };
    const markOf = (id: string) => (mapStages.has(id) ? mapMark(id) : placeMark(id));
    const order = queueOrder({ screen: screenMapKey ?? onScreen, maps: [...mapStages.keys()], places: targets });
    const waiting = order.filter((id) => {
      if (mapStages.has(id)) return mapStages.get(id)!.step !== "none" && asked.current.get(id) !== markOf(id);
      const stage = stages.get(id);
      if (!stage) return false;
      const step = nextStep(stage, quiet);
      return (step === "sheet" || step === "sketch" || step === "settle") && asked.current.get(id) !== markOf(id);
    });
    for (const id of startNow(waiting, [...inFlight.current], turnOpen, 3)) {
      asked.current.set(id, markOf(id));
      if (mapStages.has(id)) runMap(id, mapStages.get(id)!.step as "status" | "sketch");
      else run(id, nextStep(stages.get(id)!, quiet) as "sheet" | "sketch" | "settle");
    }
  });
  // While a painting is on its way (or a request runs), the records are read again every few seconds.
  const waitingForPaint = [...stages.values()].some((row) => row.painting === "asked");
  useEffect(() => {
    if (!waitingForPaint && !inFlight.current.size) return;
    const timer = setInterval(() => void refreshBoard(), 3000);
    return () => clearInterval(timer);
  }, [waitingForPaint, refreshBoard]);
  return { stages, targets, mapStages, mapPaintingOf };
}
