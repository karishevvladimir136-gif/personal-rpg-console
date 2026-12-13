"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { placeTopDown, type PresentPerson } from "@/lib/live2d-gl/place-top-down";

const GlPlaceMap = dynamic(() => import("./gl-place-map"), { ssr: false });
const ignore = () => {};

/** FIX_FROM_FLAGS_1 Part 2: the place map on a synthetic place (src/app/preview/live2d/place-map). The hero and a companion
 * stand with the sheet's own person; the painting under the grid or the tile board. */
export function PlaceMapPreview({ state, under, rail, cutouts = false }: { state: EngineSceneState; under: boolean; rail: boolean; cutouts?: boolean }) {
  const present: PresentPerson[] = useMemo(() => [
    { entityId: "hero", name: "Ysolde Marr", side: "party", hero: true, portrait: null, cutout: cutouts ? "/preview/live2d/place-map/ysolde-cutout.png" : null },
    { entityId: "wenna", name: "Wenna Hale", side: "party", hero: false, portrait: null, cutout: cutouts ? "/preview/live2d/place-map/wenna-cutout.png" : null },
  ], [cutouts]);
  const sketch = useMemo(() => ({ ...state, picture: null }), [state]);
  const place = useMemo(() => placeTopDown({ scene: sketch, present, language: state.language }), [sketch, present, state.language]);
  const size = rail ? { width: 456, height: 342 } : { width: 1280, height: 820 };
  return (
    <main style={{ padding: 16, background: "#0d0c0b", minHeight: "100vh", boxSizing: "border-box" }} data-testid="place-map-preview" data-under={under ? "1" : "0"}>
      <div style={{ position: "relative", ...size, border: "1px solid #3a3026", borderRadius: 8, overflow: "hidden" }}>
        <GlPlaceMap place={place} sceneKey={state.key} compact={rail} painting={under ? state.picture : null} onReady={ignore} onDrawn={ignore} onIntent={ignore} />
      </div>
    </main>
  );
}
