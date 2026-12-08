"use client";

import { useEffect, useState } from "react";
import type { EngineRegionState } from "@/lib/live2d/engine/region-state";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { createSceneRenderer, sceneModel, sketchPositions } from "@/lib/live2d-gl/scene-renderer";
import { createRegionRenderer } from "@/lib/live2d-gl/region-renderer";
import { whenLinked } from "@/lib/live2d-gl/link-guard";
import { markThingWords, tickToCentre } from "@/lib/live2d-gl/region-things";

// ENGINE_2D_2 Part 3 (ENGINE_2D_3A: maps carry things and a tick-read copy): the sketches an image model paints over — each scene (b) and
// each map drawn once in the renderer's sketch mode at its art resolution (320 × 192,
// labels off, flat colours, no light, weather or figures), read back as PNG with the
// positions of its things, known by construction. For the session's scripts; the
// preview route only. Nothing is sent anywhere.
export type SketchInput = { id: string; state: EngineSceneState | EngineRegionState };
export type SketchOutput = { id: string; kind: "scene" | "region"; title: string; width: number; height: number; png: string; positions: Record<string, { x: number; y: number }>;
  /** A map's marks: key (the location id), name, place kind — what the painter's prompt and the check read. */
  marks?: { key: string; name: string; kind: string }[];
  /** ENGINE_2D_3A: a map drawn again with each thing's magenta corner tick, and the things found from the ticks alone
   * (art pixels) against the record: how many, and the largest distance. `png` stays tick-free (what the painter gets). */
  pngTicks?: string; readback?: { found: number; of: number; maxErrorPx: number | null } };

const WIDTH = 320, HEIGHT = 192;

// HOTFIX: each sketch is drawn once its program has linked beside the page (link-guard.ts); none when that is slow or fails.
async function draw(input: SketchInput): Promise<SketchOutput | null> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const rect = { width: WIDTH, height: HEIGHT, dpr: 1, x: 0, y: 0, w: WIDTH, h: HEIGHT };
  if (input.state.kind === "scene") {
    const renderer = createSceneRenderer(canvas, { sketch: true, preserve: true });
    if (!renderer) return null;
    try {
      renderer.setScene(input.state, "b");
      renderer.setRect(rect);
      if (!(await whenLinked(renderer.status))) return null;
      renderer.frame(0);
      const composed = sceneModel(input.state, "b").composed!;
      const png = canvas.toDataURL("image/png");
      return { id: input.id, kind: "scene", title: input.state.title, width: WIDTH, height: HEIGHT, png, positions: sketchPositions(composed) };
    } finally {
      renderer.destroy();
    }
  }
  const state = input.state;
  const drawMap = async (ticks: boolean) => {
    const renderer = createRegionRenderer(canvas, { sketch: true, preserve: true, ticks });
    if (!renderer) return null;
    try {
      renderer.setState(state);
      renderer.setRect(rect);
      if (!(await whenLinked(renderer.status))) return null;
      renderer.frame(0);
      const png = canvas.toDataURL("image/png");
      const pixels = ticks ? readPixels(canvas) : null;
      return { png, pixels };
    } finally {
      renderer.destroy();
    }
  };
  const plain = await drawMap(false), ticked = await drawMap(true);
  if (!plain || !ticked) return null;
  return { id: input.id, kind: "region", title: state.title, width: WIDTH, height: HEIGHT, png: plain.png, pngTicks: ticked.png, readback: readBack(ticked.pixels!, state),
    positions: Object.fromEntries(state.marks.map((row) => [row.locationId, { x: row.x, y: row.y }])),
    // MERGE_PLAY_2 a1: `words` — the thing the sketch draws for the mark (a way's signpost, a trade building's house), for the painter
    marks: state.marks.map((row) => ({ key: row.locationId, name: row.name, kind: row.placeKind ?? "other", words: markThingWords(row) })) };
}

function readPixels(canvas: HTMLCanvasElement): ImageData {
  const copy = document.createElement("canvas");
  copy.width = WIDTH; copy.height = HEIGHT;
  const context = copy.getContext("2d")!;
  context.drawImage(canvas, 0, 0);
  return context.getImageData(0, 0, WIDTH, HEIGHT);
}
/** The things found from the ticks alone: each tick's corner (a magenta pixel with magenta right and below it) is matched
 * to the nearest mark of the record, its centre worked out from the thing's box; the largest distance in art pixels. */
function readBack(image: ImageData, state: EngineRegionState) {
  const magenta = (x: number, y: number) => { if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return false; const at = (y * WIDTH + x) * 4; return image.data[at] > 240 && image.data[at + 1] < 16 && image.data[at + 2] > 240; };
  const corners: { x: number; y: number }[] = [];
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++)
    if (magenta(x, y) && magenta(x + 1, y) && magenta(x, y + 1) && !magenta(x - 1, y) && !magenta(x, y - 1)) corners.push({ x, y });
  let found = 0, maxErrorPx: number | null = null;
  for (const mark of state.marks) {
    const want = { x: Math.floor(mark.x * WIDTH), y: Math.floor(mark.y * HEIGHT) };
    const best = corners.map((corner) => tickToCentre(corner, mark)).map((centre) => Math.hypot(centre.x - want.x, centre.y - want.y)).sort((a, b) => a - b)[0];
    if (best !== undefined && best <= 2) { found++; maxErrorPx = Math.max(maxErrorPx ?? 0, best); }
  }
  return { found, of: state.marks.length, maxErrorPx };
}

export function SketchExport({ inputs }: { inputs: SketchInput[] }) {
  const [out, setOut] = useState<SketchOutput[] | null>(null);
  useEffect(() => {
    // one sketch a tick, so a slow software-GL compile does not freeze the page in one go
    let cancelled = false;
    const done: SketchOutput[] = [];
    const next = async (i: number) => {
      if (cancelled) return;
      if (i >= inputs.length) { setOut(done); return; }
      const made = await draw(inputs[i]).catch(() => null);
      if (made) done.push(made);
      setTimeout(() => void next(i + 1), 0);
    };
    void next(0);
    return () => { cancelled = true; };
  }, [inputs]);
  return (
    <main style={{ padding: 12, background: "#111", color: "#ddd", font: "13px sans-serif" }} data-sketches={out ? out.length : ""}>
      <h1 style={{ fontSize: 16 }}>Sketches · ENGINE_2D_2 / 3A</h1>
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
