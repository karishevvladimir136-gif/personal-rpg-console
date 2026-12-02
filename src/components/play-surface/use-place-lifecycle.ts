"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import { readJson } from "@/lib/persistence/client";
import { sceneOf, type Live2dBoard } from "@/lib/live2d/contracts";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { lookAheadTargets, nextStep, placeStage, startNow, type PlaceStage } from "@/lib/live2d/engine/lifecycle";
import { createSceneRenderer } from "@/lib/live2d-gl/scene-renderer";
import { sceneStateOf } from "./surface-states";

// TWO_HANDS_1 Part 2: the place lifecycle on the client — which places to make ready (the place on screen, then the
// look-ahead: where the party is heading and its neighbours, or the places inside the town it entered), each place's stage
// read from the records, and the queue: a sheet asked for, a sketch drawn when the screen is idle and posted, the
// painting landing in the records. At most three requests in flight; nothing new starts while the DM's turn is open.
// The stopwatch: every step is stamped on `window.__twoHands.timeline` for the walk-through to read.

export type LifecycleEvent = { at: number; locationId: string; event: "ask-sheet" | "sheet" | "ask-sketch" | "sketch" | "stage"; stage?: PlaceStage; detail?: string };
type Stopwatch = { timeline: LifecycleEvent[] };
declare global { interface Window { __twoHands?: Stopwatch } }

/** The sketch of a scene drawn once in the renderer's sketch mode (320 × 192, labels off, flat colours, no light, weather
 * or figures), scaled by whole pixels to 1280 × 720 for the painter; a PNG data URL. */
export function drawSketch(state: EngineSceneState): string | null {
  const small = document.createElement("canvas");
  small.width = 320; small.height = 192;
  const renderer = createSceneRenderer(small, { sketch: true, preserve: true });
  if (!renderer) return null;
  try {
    renderer.setScene({ ...state, picture: null }, "b");
    renderer.setRect({ width: 320, height: 192, dpr: 1, x: 0, y: 0, w: 320, h: 192 });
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
}) {
  const { campaignId, snapshot, tree, board, refreshBoard, turnOpen, onScreen, toward, quiet, presentIds, language, loaded } = input;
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

  const inFlight = useRef(new Set<string>());
  // A step asked for one record state is not asked again until the records move (a new stage, revision or painting).
  const asked = useRef(new Map<string, string>());
  const [, setTick] = useState(0);
  const stamp = useCallback((event: Omit<LifecycleEvent, "at">) => {
    const watch = (window.__twoHands ??= { timeline: [] });
    watch.timeline.push({ at: Date.now(), ...event });
    if (watch.timeline.length > 2000) watch.timeline.splice(0, 500);
  }, []);
  // Every stage a place passes through, once.
  const seen = useRef(new Map<string, string>());
  useEffect(() => {
    for (const [id, stage] of stages) {
      const mark = `${stage.stage}:${stage.revision}:${stage.painting}`;
      if (seen.current.get(id) !== mark) { seen.current.set(id, mark); stamp({ locationId: id, event: "stage", stage: stage.stage, detail: `r${stage.revision ?? 0} ${stage.painting}` }); }
    }
  }, [stages, stamp]);

  const sketchOf = useCallback((locationId: string) => sceneStateOf({ snapshot, board, locationId, presentIds, language, picture: () => null }), [snapshot, board, presentIds, language]);
  const run = useCallback((locationId: string, step: "sheet" | "sketch") => {
    inFlight.current.add(locationId);
    setTick((value) => value + 1);
    const done = () => { void refreshBoard().finally(() => { inFlight.current.delete(locationId); setTick((value) => value + 1); }); };
    if (step === "sheet") {
      stamp({ locationId, event: "ask-sheet" });
      void post("prepare", campaignId, { locationId }).then((result) => stamp({ locationId, event: "sheet", detail: (result as { status?: string })?.status ?? "" }), () => stamp({ locationId, event: "sheet", detail: "failed" })).finally(done);
      return;
    }
    // The sketch is drawn when the screen is next idle, then posted with the points its things stand at.
    idle(() => {
      const scene = sketchOf(locationId);
      const png = scene ? drawSketch(scene.sketch) : null;
      if (!scene || !png) { done(); return; }
      stamp({ locationId, event: "ask-sketch", detail: `r${scene.revision}` });
      void post("sketch", campaignId, { locationId, revision: scene.revision, png, positions: scene.positions, paint: !quiet })
        .then((result) => stamp({ locationId, event: "sketch", detail: (result as { status?: string })?.status ?? "" }), () => stamp({ locationId, event: "sketch", detail: "failed" })).finally(done);
    });
  }, [campaignId, quiet, refreshBoard, sketchOf, stamp]);

  // The queue: the waiting places in the look-ahead's order, at most three in flight, the DM's turn first.
  useEffect(() => {
    if (!loaded) return;
    const markOf = (id: string) => { const stage = stages.get(id)!; return `${nextStep(stage, quiet)}:${stage.stage}:${stage.revision}:${stage.painting}`; };
    const waiting = targets.filter((id) => { const step = nextStep(stages.get(id)!, quiet); return (step === "sheet" || step === "sketch") && asked.current.get(id) !== markOf(id); });
    for (const id of startNow(waiting, [...inFlight.current], turnOpen, 3)) { asked.current.set(id, markOf(id)); run(id, nextStep(stages.get(id)!, quiet) as "sheet" | "sketch"); }
  });
  // While a painting is on its way (or a request runs), the records are read again every few seconds.
  const waitingForPaint = [...stages.values()].some((row) => row.painting === "asked");
  useEffect(() => {
    if (!waitingForPaint && !inFlight.current.size) return;
    const timer = setInterval(() => void refreshBoard(), 3000);
    return () => clearInterval(timer);
  }, [waitingForPaint, refreshBoard]);
  return { stages, targets };
}
