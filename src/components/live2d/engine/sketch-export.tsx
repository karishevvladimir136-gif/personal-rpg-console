"use client";

import { useEffect, useState } from "react";
import type { EngineRegionState } from "@/lib/live2d/engine/region-state";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { createSceneRenderer, sceneModel, sketchPositions } from "@/lib/live2d-gl/scene-renderer";
import { createRegionRenderer } from "@/lib/live2d-gl/region-renderer";

// ENGINE_2D_2 Part 3: the sketches an image model paints over — each scene (b) and
// each map drawn once in the renderer's sketch mode at its art resolution (320 × 192,
// labels off, flat colours, no light, weather or figures), read back as PNG with the
// positions of its things, known by construction. For the session's scripts; the
// preview route only. Nothing is sent anywhere.
export type SketchInput = { id: string; state: EngineSceneState | EngineRegionState };
export type SketchOutput = { id: string; kind: "scene" | "region"; title: string; width: number; height: number; png: string; positions: Record<string, { x: number; y: number }>;
  /** A map's marks: key (the location id), name, place kind — what the painter's prompt and the check read. */
  marks?: { key: string; name: string; kind: string }[] };

const WIDTH = 320, HEIGHT = 192;

function draw(input: SketchInput): SketchOutput | null {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const rect = { width: WIDTH, height: HEIGHT, dpr: 1, x: 0, y: 0, w: WIDTH, h: HEIGHT };
  if (input.state.kind === "scene") {
    const renderer = createSceneRenderer(canvas, { sketch: true, preserve: true });
    if (!renderer) return null;
    renderer.setScene(input.state, "b");
    renderer.setRect(rect);
    renderer.frame(0);
    const composed = sceneModel(input.state, "b").composed!;
    const png = canvas.toDataURL("image/png");
    renderer.destroy();
    return { id: input.id, kind: "scene", title: input.state.title, width: WIDTH, height: HEIGHT, png, positions: sketchPositions(composed) };
  }
  const renderer = createRegionRenderer(canvas, { sketch: true, preserve: true });
  if (!renderer) return null;
  renderer.setState(input.state);
  renderer.setRect(rect);
  renderer.frame(0);
  const png = canvas.toDataURL("image/png");
  renderer.destroy();
  return { id: input.id, kind: "region", title: input.state.title, width: WIDTH, height: HEIGHT, png, positions: Object.fromEntries(input.state.marks.map((row) => [row.locationId, { x: row.x, y: row.y }])),
    marks: input.state.marks.map((row) => ({ key: row.locationId, name: row.name, kind: row.placeKind ?? "other" })) };
}

export function SketchExport({ inputs }: { inputs: SketchInput[] }) {
  const [out, setOut] = useState<SketchOutput[] | null>(null);
  useEffect(() => {
    // one sketch a tick, so a slow software-GL compile does not freeze the page in one go
    let cancelled = false;
    const done: SketchOutput[] = [];
    const next = (i: number) => {
      if (cancelled) return;
      if (i >= inputs.length) { setOut(done); return; }
      const made = draw(inputs[i]);
      if (made) done.push(made);
      setTimeout(() => next(i + 1), 0);
    };
    next(0);
    return () => { cancelled = true; };
  }, [inputs]);
  return (
    <main style={{ padding: 12, background: "#111", color: "#ddd", font: "13px sans-serif" }} data-sketches={out ? out.length : ""}>
      <h1 style={{ fontSize: 16 }}>Sketches · ENGINE_2D_2</h1>
      {!out && <p>Drawing…</p>}
      {out && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {out.map((row) => (
              <figure key={row.id} style={{ margin: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a data URL read back from the canvas */}
                <img src={row.png} width={WIDTH * 2} height={HEIGHT * 2} alt={row.id} style={{ imageRendering: "pixelated" }} />
                <figcaption>{row.id}</figcaption>
              </figure>
            ))}
          </div>
          <script id="sketch-data" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify(out).replace(/</g, "\\u003c") }} />
        </>
      )}
    </main>
  );
}
