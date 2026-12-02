"use client";

import { useEffect, useState } from "react";
import { battleFieldKey, type EngineBattleState } from "@/lib/live2d/engine/battle-state";
import { BATTLE_SHAPES } from "@/lib/live2d-gl/battle-shapes";
import { battleSketch, paintFrame, sketchReadback, SKETCH_PX, type SketchReadback, type SketchThing } from "@/lib/live2d-gl/battle-sketch";

// ENGINE_2D_3B Part 1: the battle sketches an image model paints over — each field drawn
// once in the battle map's sketch mode (battle-sketch.ts: flat colours per material, every
// feature a plain top-down shape; no grid, no tokens, no labels, no light) at 64 pixels a
// cell, 4 × the art cell, read back as PNG with every feature's cell list as the pixels
// show it. For the session's scripts; the preview route only. Nothing is sent anywhere.
export type BattleSketchInput = { id: string; ambient: string; state: EngineBattleState; labelsEn: Record<string, string> };
export type BattleSketchOutput = {
  id: string; kind: "battle"; title: string; ambient: string; width: number; height: number; px: number; cols: number; rows: number; fieldKey: string; ground: string;
  /** where the field sits in the padded picture a painter is sent (battle-sketch.ts paintFrame) */
  frame: ReturnType<typeof paintFrame>;
  png: string; things: (SketchThing & { labelEn: string; ask: string; paint: string })[]; features: SketchReadback[]; readbackOk: boolean;
};

function draw(input: BattleSketchInput): BattleSketchOutput {
  const sketch = battleSketch(input.state, SKETCH_PX);
  const canvas = document.createElement("canvas");
  canvas.width = sketch.width; canvas.height = sketch.height;
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(sketch.data), sketch.width, sketch.height), 0, 0);
  // the readback runs on the pixels of the PNG's own canvas, not on the array they came from
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, sketch.width, sketch.height);
  const features = sketchReadback(input.state, { width: sketch.width, height: sketch.height, px: sketch.px, data: pixels.data });
  return {
    id: input.id, kind: "battle", title: input.state.title, ambient: input.ambient, width: sketch.width, height: sketch.height, px: sketch.px, cols: input.state.grid.cols, rows: input.state.grid.rows,
    fieldKey: battleFieldKey(input.state), ground: input.state.theme.ground, frame: paintFrame(sketch.width, sketch.height), png: canvas.toDataURL("image/png"),
    things: sketch.things.map((row) => ({ ...row, labelEn: input.labelsEn[row.feature] ?? row.label, ask: BATTLE_SHAPES[row.shape].ask, paint: BATTLE_SHAPES[row.shape].paint })),
    features, readbackOk: features.every((row) => row.ok),
  };
}

export function GlBattleSketch({ inputs }: { inputs: BattleSketchInput[] }) {
  const [out, setOut] = useState<BattleSketchOutput[] | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setOut(inputs.map(draw)), 0);
    return () => clearTimeout(timer);
  }, [inputs]);
  return (
    <main style={{ padding: 12, background: "#111", color: "#ddd", font: "13px sans-serif" }} data-sketches={out ? out.length : ""}>
      <h1 style={{ fontSize: 16 }}>Battle sketches · ENGINE_2D_3B</h1>
      {!out && <p>Drawing…</p>}
      {out && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {out.map((row) => (
              <figure key={row.id} style={{ margin: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a data URL read back from the canvas */}
                <img src={row.png} width={row.width / 2} height={row.height / 2} alt={row.id} />
                <figcaption>{row.id} · {row.cols} × {row.rows} · {row.things.length} things · readback {row.readbackOk ? "ok" : "differs"}</figcaption>
              </figure>
            ))}
          </div>
          <script id="sketch-data" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify(out).replace(/</g, "\\u003c") }} />
        </>
      )}
    </main>
  );
}
