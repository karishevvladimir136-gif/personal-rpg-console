"use client";

// TOWN_FILM_1 Part 2 item 4: the bare town of any film world at art resolution (320 × 192) — the sketch the painter is
// given, drawn exactly as the town page draws its own (`?set=town&mode=sketch&bare=1`: the region renderer in sketch
// mode, the layout seeded by the world's name). The town page lists only ENGINE_TOWN_0's worlds and is not changed, so
// TOWN_2's two towns are drawn here. `main[data-drawn]` names the drawn frame for the capture (scripts/town-film/sketch.mjs).
import { useEffect, useRef, useState } from "react";
import { createRegionRenderer, regionRect } from "@/lib/live2d-gl/region-renderer";
import { townViewLayout } from "@/lib/town-view/layout";
import { townRegionState } from "@/lib/town-view/frame";

export function TownSketch({ world }: { world: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState("");
  useEffect(() => {
    if (!canvas.current) return;
    const made = createRegionRenderer(canvas.current, { sketch: true, preserve: true });
    if (!made) return;
    made.setState(townRegionState(townViewLayout(world), world));
    made.setRect(regionRect(320, 192, 1));
    let frame = 0;
    const draw = () => { const key = made.frame(0); if (key) setDrawn(key); else frame = requestAnimationFrame(draw); };
    draw();
    return () => { cancelAnimationFrame(frame); made.destroy(); };
  }, [world]);
  return (
    <main data-world={world} data-drawn={drawn} style={{ margin: 0, width: 320, height: 192, overflow: "hidden" }}>
      <canvas ref={canvas} width={320} height={192} style={{ width: 320, height: 192, display: "block" }} />
    </main>
  );
}
